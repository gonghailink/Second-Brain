import { describe, expect, it } from "vitest";
import { MembershipRateLimiter } from "../../src/lib/membership-firewall";
import {
  handleMembershipSessionRoute,
  handleMembershipWebhook,
  type MembershipRouteDeps,
} from "../../src/lib/membership-routes-core";
import { defaultTierConfig, planPackageFourTierWithConfig } from "../../src/lib/membership-tier-config-core";
import { defaultTierSwitchConfig } from "../../src/lib/membership-tier-switch-core";

const session = { userId: "usr-1", role: "member" as const, exp: 9999999999 };
const deps: MembershipRouteDeps = {
  canUse: async (feature) => ({ allowed: feature === "chart_basic", feature, price: null }),
  features: ["chart_basic", "matrix_social"],
  catalogue: [
    { packageId: "pkg_unpriced", features: ["chart_basic"], price: null },
    { packageId: "pkg_priced", features: ["chart_basic"], price: 100 },
  ],
  enabledChannels: [],
  newIntentId: () => "intent-test-1",
};
const req = (path: string, init?: RequestInit) =>
  new Request(`https://brain.333200.xyz${path}`, init);
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  req(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("membership narrow routes", () => {
  it("status returns own features only, price null", async () => {
    const res = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"),
      new URL("https://brain.333200.xyz/cockpit/api/membership/status"),
      session,
      deps,
    );
    expect(res?.status).toBe(200);
    const body = (await res!.json()) as any;
    expect(body.user_id).toBe("usr-1");
    expect(body.features.chart_basic.allowed).toBe(true);
    expect(body.features.matrix_social.allowed).toBe(false);
    expect(body.price).toBeNull();
  });

  it("status verdicts pass honest gate, extra fields stripped", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    const res = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), url, session,
      { ...deps, canUseMany: async () => ({
        chart_basic: { allowed: true, feature: "chart_basic", tier: "basic_free", price: null, internal_note: "x" },
        matrix_social: { allowed: false, feature: "matrix_social", reason: "off_reserved", price: null },
      }) });
    expect(res?.status).toBe(200);
    const body = (await res!.json()) as any;
    expect(body.features.chart_basic).toEqual({
      allowed: true, feature: "chart_basic", tier: "basic_free", price: null });
    expect(body.features.matrix_social.allowed).toBe(false);
  });

  it("status expiry: tier-switch ISO and grant epoch ms both pass, normalized", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    // Production tier-switch verdicts carry the paid term's ISO
    // expires_at; entitlement grants carry epoch ms. The face
    // must accept both producer shapes (paid members were 503)
    // and name one normalized epoch-ms expiry.
    const iso = "2027-01-23T00:00:00Z";
    const res = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), url, session,
      { ...deps, canUseMany: async () => ({
        chart_basic: { allowed: true, feature: "chart_basic", tier: "tier_switch",
          membership_tier: "medium", paid_term_state: "active",
          expires_at: iso, reason: "tier_switch_auto_open", price: null },
        matrix_social: { allowed: false, feature: "matrix_social",
          reason: "off_reserved", price: null },
      }) });
    expect(res?.status).toBe(200);
    const body = (await res!.json()) as any;
    expect(body.features.chart_basic.expires_at).toBe(Date.parse(iso));
    expect(body.features.matrix_social.expires_at).toBeUndefined();
    expect(body.sellable).toBe(0);
    // Malformed expiry shapes still fail the whole face closed.
    for (const expires_at of ["2027-02-30T00:00:00Z", "tomorrow",
      "2027-01-23", true, { at: iso }, -1, 1e21, 1_800_000_000_000.5]) {
      const bad = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/status"), url, session,
        { ...deps, statusLimiter: new MembershipRateLimiter(100),
          canUseMany: async () => ({
            chart_basic: typeof expires_at === "string"
              ? { allowed: true, feature: "chart_basic", tier: "tier_switch",
                  membership_tier: "medium", paid_term_state: "active",
                  expires_at, price: null }
              : { allowed: true, feature: "chart_basic",
                  tier: "advanced_entitlement", expires_at, price: null },
            matrix_social: { allowed: false, feature: "matrix_social", price: null },
          }) });
      expect(bad?.status).toBe(503);
    }
  });

  it("status allowed beside past expiry fails closed, grace/free pass", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    const past = Date.now() - 86_400_000;
    // Expired entitlement grant / active term already past its
    // expiry: no producer emits allowed here, tasks face shares
    // this sanitizer so it must not unlock.
    for (const verdict of [
      { allowed: true, feature: "chart_basic", tier: "advanced_entitlement",
        expires_at: past, price: null },
      { allowed: true, feature: "chart_basic", tier: "tier_switch",
        membership_tier: "medium", paid_term_state: "active",
        expires_at: new Date(past).toISOString(), price: null },
      { allowed: true, feature: "chart_basic", tier: "tier_switch",
        membership_tier: "medium", paid_term_state: "expiring",
        expires_at: new Date(past).toISOString(), price: null },
    ]) {
      const res = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/status"), url, session,
        { ...deps, statusLimiter: new MembershipRateLimiter(100),
          canUseMany: async () => ({
            chart_basic: verdict,
            matrix_social: { allowed: false, feature: "matrix_social", price: null },
          }) });
      expect(res?.status).toBe(503);
    }
    // Grace keeps switches past expiry, free has no paid term:
    // both producer shapes stay allowed on the face.
    for (const state of ["grace", "free"]) {
      const res = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/status"), url, session,
        { ...deps, statusLimiter: new MembershipRateLimiter(100),
          canUseMany: async () => ({
            chart_basic: { allowed: true, feature: "chart_basic",
              tier: "tier_switch", membership_tier: "medium",
              paid_term_state: state,
              expires_at: new Date(past).toISOString(), price: null },
            matrix_social: { allowed: false, feature: "matrix_social", price: null },
          }) });
      expect(res?.status).toBe(200);
    }
  });

  it("status polluted verdicts fail closed 503", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    const polluted: Record<string, unknown>[] = [
      // reserved switch claimed allowed
      { chart_basic: { allowed: true, feature: "chart_basic", price: null },
        matrix_social: { allowed: true, feature: "matrix_social", price: null } },
      // extra invented feature
      { chart_basic: { allowed: true, feature: "chart_basic", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null },
        strategist_api: { allowed: true, feature: "strategist_api", price: null } },
      // wanted feature dropped
      { chart_basic: { allowed: true, feature: "chart_basic", price: null } },
      // non-boolean allowed / feature echo mismatch / priced verdict
      { chart_basic: { allowed: "yes", feature: "chart_basic", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "other", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic", price: 100 },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      // ended paid term claimed allowed (tasks face unlock shape)
      { chart_basic: { allowed: true, feature: "chart_basic", tier: "tier_switch",
          membership_tier: "medium", paid_term_state: "ended", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      // invented membership tier / unsafe quota
      { chart_basic: { allowed: true, feature: "chart_basic", tier: "tier_switch",
          membership_tier: "premium", paid_term_state: "active", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic", quota: 1e21, price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      // allowed beside a locked reason/tier, invented reason/tier
      { chart_basic: { allowed: true, feature: "chart_basic",
          reason: "switch_off", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic",
          tier: "advanced", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: false, feature: "chart_basic",
          reason: "tier_switch_auto_open", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic",
          reason: "vip_free_forever", tier: "platinum", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      // producer-combo breaks: identity/quota/reason fields
      // riding verdicts that never carry them
      { chart_basic: { allowed: false, feature: "chart_basic", tier: "advanced",
          membership_tier: "advanced", paid_term_state: "active",
          reason: "switch_off", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic", tier: "basic_free",
          reason: "tier_switch_auto_open", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic", tier: "basic_free",
          quota: 10, price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic", tier: "basic_free",
          reason: "admin_superset_no_membership_gate", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic", tier: "tier_switch",
          price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic", tier: "tier_switch",
          membership_tier: "medium", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      // expiry riding verdicts that never carry it, and the
      // two producer expiry shapes swapped between faces
      { chart_basic: { allowed: true, feature: "chart_basic", tier: "basic_free",
          expires_at: 1_800_000_000_000, price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: false, feature: "chart_basic", tier: "advanced",
          reason: "switch_off", expires_at: 1_800_000_000_000, price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic",
          reason: "admin_superset_no_membership_gate",
          expires_at: null, price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic",
          tier: "advanced_entitlement",
          expires_at: "2027-01-23T00:00:00Z", price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
      { chart_basic: { allowed: true, feature: "chart_basic", tier: "tier_switch",
          membership_tier: "medium", paid_term_state: "active",
          expires_at: 1_800_000_000_000, price: null },
        matrix_social: { allowed: false, feature: "matrix_social", price: null } },
    ];
    for (const map of polluted) {
      const res = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/status"), url, session,
        { ...deps, canUseMany: async () => map });
      expect(res?.status).toBe(503);
    }
    // per-feature fallback path is gated the same way
    const res = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), url, session,
      { ...deps, canUse: async (feature) => ({ allowed: true, feature, price: null }) });
    expect(res?.status).toBe(503);
  });

  it("intent refuses unpriced package and closed channel, grants nothing", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    const unpriced = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_unpriced" }), url, session, deps);
    expect(unpriced?.status).toBe(503);
    const closed = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, session, deps);
    expect(closed?.status).toBe(503);
    const unknown = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "nope" }), url, session, deps);
    expect(unknown?.status).toBe(404);
    const open = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, session,
      { ...deps, enabledChannels: ["stripe"] });
    expect(open?.status).toBe(201);
    expect(((await open!.json()) as any).granted).toBe(false);
  });

  it("intent judged by member contract core when wired", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    const contract = (sellable: 0 | 1, charging: boolean) => async () => ({
      catalog: [{ tier: "pkg_priced", priceCents: 1500, currency: "USD", switches: ["chart_basic"] }],
      sellable, charging, hardOff: ["call"], neverSold: ["strategist_api"], graceDays: 7,
    });
    const closed = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, session,
      { ...deps, enabledChannels: ["stripe"], intentLimiter: new MembershipRateLimiter(10),
        loadContract: contract(0, false) });
    expect(closed?.status).toBe(503);
    expect(((await closed!.json()) as any).error).toBe("sellable_closed");
    const open = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, session,
      { ...deps, catalogue: [], enabledChannels: ["stripe"],
        intentLimiter: new MembershipRateLimiter(10), loadContract: contract(1, true) });
    expect(open?.status).toBe(201);
    const body = (await open!.json()) as any;
    expect(body.amount_cents).toBe(1500);
    expect(body.currency).toBe("USD");
    expect(body.granted).toBe(false);
  });

  it("intent refuses insane catalogue prices even when channel open", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    for (const price of [0, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
      const bad = {
        ...deps,
        intentLimiter: new MembershipRateLimiter(100),
        enabledChannels: ["stripe"],
        catalogue: [{ packageId: "pkg_bad", features: ["chart_basic"], price }],
      };
      const res = await handleMembershipSessionRoute(
        post("/cockpit/api/membership/intent", { package_id: "pkg_bad" }), url, session, bad);
      expect(res?.status).toBe(503);
      expect(((await res!.json()) as any).granted).toBeUndefined();
    }
  });

  it("intent entry honesty: reserved/duplicate/malformed catalogue fails closed", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    const polluted: unknown[] = [
      // reserved switches are never sellable, priced or not
      [{ packageId: "pkg_x", features: ["matrix_social"], price: 100 }],
      [{ packageId: "pkg_x", features: ["chart_basic", "strategist_api"], price: 100 }],
      // duplicate / blank / whitespace / non-string / non-array features
      [{ packageId: "pkg_x", features: ["chart_basic", "chart_basic"], price: 100 }],
      [{ packageId: "pkg_x", features: [" chart_basic "], price: 100 }],
      [{ packageId: "pkg_x", features: [""], price: 100 }],
      [{ packageId: "pkg_x", features: [42], price: 100 }],
      [{ packageId: "pkg_x", features: "chart_basic", price: 100 }],
      // duplicate packageId: ambiguous price, first-wins is not a ruling
      [{ packageId: "pkg_x", features: ["chart_basic"], price: 100 },
       { packageId: "pkg_x", features: ["chart_basic"], price: 1 }],
      // malformed rows must not crash or be skipped past
      [null, { packageId: "pkg_x", features: ["chart_basic"], price: 100 }],
      [{ packageId: "pkg_x", features: ["chart_basic"], price: 100, sellable: 1, granted: true }],
    ];
    for (const catalogue of polluted) {
      const res = await handleMembershipSessionRoute(
        post("/cockpit/api/membership/intent", { package_id: "pkg_x" }), url, session,
        { ...deps, enabledChannels: ["stripe"],
          intentLimiter: new MembershipRateLimiter(100),
          catalogue: catalogue as MembershipRouteDeps["catalogue"] });
      expect(res?.status).toBe(503);
      expect(((await res!.json()) as any).granted).toBeUndefined();
    }
    const honest = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_x" }), url, session,
      { ...deps, enabledChannels: ["stripe"],
        intentLimiter: new MembershipRateLimiter(100),
        catalogue: [{ packageId: "pkg_x", features: ["chart_basic"], price: 100 }] });
    expect(honest?.status).toBe(201);
    const body = (await honest!.json()) as any;
    expect(body.features).toEqual(["chart_basic"]);
    expect(body.granted).toBe(false);
  });

  it("intent refuses unknown fields even when priced and channel open", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    const open = { ...deps, enabledChannels: ["stripe"] };
    for (const body of [
      { package_id: "pkg_priced", coupon: "FREE100" },
      { package_id: "pkg_priced", channel: "usdt" },
      { package_id: "pkg_priced", price: 0 },
      [{ package_id: "pkg_priced" }],
    ]) {
      const res = await handleMembershipSessionRoute(
        post("/cockpit/api/membership/intent", body), url, session, open);
      expect(res?.status).toBe(400);
    }
  });

  it("webhook: unsigned 401, unconfigured 503, bad signature 401, verified applies", async () => {
    const unsigned = await handleMembershipWebhook(
      post("/cockpit/api/membership/webhook", "{}"), deps);
    expect(unsigned.status).toBe(401);
    const unconfigured = await handleMembershipWebhook(
      post("/cockpit/api/membership/webhook", "{}", { "stripe-signature": "t=1,v1=x" }), deps);
    expect(unconfigured.status).toBe(503);
    const wired = {
      ...deps,
      verifyWebhook: async (_raw: Uint8Array, sig: string) => sig === "good",
      applyWebhook: async () => ({ applied: true }),
    };
    const bad = await handleMembershipWebhook(
      post("/cockpit/api/membership/webhook", "{}", { "stripe-signature": "bad" }), wired);
    expect(bad.status).toBe(401);
    const good = await handleMembershipWebhook(
      post("/cockpit/api/membership/webhook", "{}", { "stripe-signature": "good" }), wired);
    expect(good.status).toBe(200);
    expect(((await good.json()) as any).applied).toBe(true);
  });

  it("webhook verdicts pass honest gate, truthy is not verified", async () => {
    const hook = (over: Record<string, unknown>, sig = "good") =>
      handleMembershipWebhook(
        post("/cockpit/api/membership/webhook", "{}", { "stripe-signature": sig }),
        { ...deps, ...over } as MembershipRouteDeps);
    // A regressed verifier returning a truthy non-boolean must not
    // open the only granting path, and apply must never be reached.
    for (const verdict of ["yes", 1, {}, []]) {
      let applied = 0;
      const res = await hook({
        verifyWebhook: async () => verdict,
        applyWebhook: async () => { applied++; return { applied: true }; },
      });
      expect(res.status).toBe(401);
      expect(applied).toBe(0);
    }
    // Blank signature is unsigned, never handed to the verifier.
    let verified = 0;
    const blank = await hook({
      verifyWebhook: async () => { verified++; return true; },
      applyWebhook: async () => ({ applied: true }),
    }, "   ");
    expect(blank.status).toBe(401);
    expect(verified).toBe(0);
    // A malformed apply result is a retryable private 503, never an
    // unhandled throw or a non-boolean applied echoed to the channel.
    for (const result of [null, "done", { applied: "yes" }, {}]) {
      const res = await hook({
        verifyWebhook: async () => true,
        applyWebhook: async () => result,
      });
      expect(res.status).toBe(503);
      expect(((await res.json()) as any).error).toBe("payment_apply_failed");
    }
    const honest = await hook({
      verifyWebhook: async () => true,
      applyWebhook: async () => ({ applied: false, internal_note: "x" }),
    });
    expect(honest.status).toBe(200);
    expect(await honest.json()).toEqual({ ok: true, applied: false, sellable: 0, charging: false });
  });

  it("oversized bodies are refused on actual bytes, header or not", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    const bigIntent = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", "x".repeat(20_000)), url, session, deps);
    expect(bigIntent?.status).toBe(413);
    const wired = {
      ...deps,
      verifyWebhook: async () => true,
      applyWebhook: async () => ({ applied: true }),
    };
    const bigWebhook = await handleMembershipWebhook(
      post("/cockpit/api/membership/webhook", "x".repeat(300_000),
        { "stripe-signature": "good" }), wired);
    expect(bigWebhook.status).toBe(413);
  });

  it("unknown env channels are dropped, never reflected or intented", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    const typoOnly = { ...deps, enabledChannels: ["strpie", "evil-pay", ""], intentLimiter: new MembershipRateLimiter(10) };
    const refused = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, session, typoOnly);
    expect(refused?.status).toBe(503);
    const statusUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    const status = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, session,
      { ...deps, enabledChannels: [" Stripe ", "stripe", "unknown-x", "USDT"] });
    expect(((await status!.json()) as any).channels).toEqual(["stripe", "usdt"]);
    const mixed = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, session,
      { ...deps, enabledChannels: ["unknown-x", "usdt"], intentLimiter: new MembershipRateLimiter(10) });
    expect(mixed?.status).toBe(201);
    expect(((await mixed!.json()) as any).channel).toBe("usdt");
  });

  it("dependency faults fail closed private 503, never unhandled 500", async () => {
    const wired = {
      ...deps,
      verifyWebhook: async () => true,
      applyWebhook: async () => { throw new Error("db down"); },
    };
    const res = await handleMembershipWebhook(
      post("/cockpit/api/membership/webhook", "{}", { "stripe-signature": "good" }), wired);
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    const statusUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    const status = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, session,
      { ...deps, canUse: async () => { throw new Error("backend down"); } });
    expect(status?.status).toBe(503);
  });

  it("intent brake is per session user, status unaffected", async () => {
    const url = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    const limited = {
      ...deps,
      enabledChannels: ["stripe"],
      intentLimiter: new MembershipRateLimiter(3),
    };
    const spammer = { userId: "usr-spam", role: "member" as const, exp: 9999999999 };
    for (let i = 0; i < 3; i++) {
      const res = await handleMembershipSessionRoute(
        post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, spammer, limited);
      expect(res?.status).toBe(201);
    }
    const fourth = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, spammer, limited);
    expect(fourth?.status).toBe(429);
    // Another account is not starved by the spammer's brake.
    const other = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, session, limited);
    expect(other?.status).toBe(201);
    // Status reads do not consume the intent brake.
    const statusUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    const status = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, spammer, limited);
    expect(status?.status).toBe(200);
  });

  it("status brake is per session user, dedupes feature fan-out", async () => {
    const statusUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    let canUseCalls = 0;
    const limited = {
      ...deps,
      features: ["chart_basic", "chart_basic", "matrix_social"],
      canUse: async (feature: string) => {
        canUseCalls += 1;
        return { allowed: false, feature, price: null };
      },
      statusLimiter: new MembershipRateLimiter(2),
    };
    const spammer = { userId: "usr-status-spam", role: "member" as const, exp: 9999999999 };
    for (let i = 0; i < 2; i++) {
      const res = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/status"), statusUrl, spammer, limited);
      expect(res?.status).toBe(200);
    }
    // Duplicate feature names fan out once per call, not twice.
    expect(canUseCalls).toBe(4);
    const third = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, spammer, limited);
    expect(third?.status).toBe(429);
    expect(third?.headers.get("access-control-allow-origin")).toBeNull();
    // Another account is not starved by the spammer's brake.
    const other = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, session, limited);
    expect(other?.status).toBe(200);
  });

  it("frozen account snapshot gets no status or intent, demoted admin loses snapshot role", async () => {
    const statusUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    const intentUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    const adminSnapshot = { userId: "usr-admin", role: "admin" as const, exp: 9999999999 };
    let canUseCalls = 0;
    const frozen = {
      ...deps,
      enabledChannels: ["stripe"],
      intentLimiter: new MembershipRateLimiter(10),
      canUse: async (feature: string) => {
        canUseCalls += 1;
        return { allowed: true, feature, price: null };
      },
      resolveEffectiveSession: async () => null,
    };
    const status = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, adminSnapshot, frozen);
    expect(status?.status).toBe(403);
    expect(status?.headers.get("access-control-allow-origin")).toBeNull();
    const intent = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }),
      intentUrl, adminSnapshot, frozen);
    expect(intent?.status).toBe(403);
    // Frozen refusal happens before any entitlement backend read.
    expect(canUseCalls).toBe(0);

    // Demoted after login: row role wins over the admin snapshot, and
    // can_use sees the effective (member) session, never the snapshot.
    const seenRoles: string[] = [];
    const demoted = {
      ...deps,
      canUse: async (feature: string, s: { role: string }) => {
        seenRoles.push(s.role);
        return { allowed: s.role === "admin", feature, price: null };
      },
      resolveEffectiveSession: async (s: { userId: string; exp: number }) =>
        ({ ...s, role: "member" as const }),
    };
    const demotedStatus = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, adminSnapshot, demoted);
    expect(demotedStatus?.status).toBe(200);
    const body = (await demotedStatus!.json()) as any;
    expect(body.role).toBe("member");
    expect(body.features.matrix_social.allowed).toBe(false);
    expect(seenRoles.every((r) => r === "member")).toBe(true);

    // Resolver fault fails closed private 503, never snapshot fallback.
    const fault = {
      ...deps,
      resolveEffectiveSession: async () => { throw new Error("db down"); },
    };
    const faultStatus = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, adminSnapshot, fault);
    expect(faultStatus?.status).toBe(503);
    expect(faultStatus?.headers.get("cache-control")).toContain("no-store");
  });

  it("effective session cannot swap identity, invent role, or extend expiry", async () => {
    const statusUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    let canUseCalls = 0;
    const seen: unknown[] = [];
    const base = {
      ...deps,
      canUse: async (feature: string, s: unknown) => {
        canUseCalls += 1;
        seen.push(s);
        return { allowed: false, feature, price: null };
      },
    };
    // Polluted/regressed resolver: another user's id, a role outside
    // admin|member, an extended expiry, or a non-object must fail the
    // whole face closed before any entitlement read — never let the
    // re-read become an identity swap.
    for (const bad of [
      { userId: "usr-other", role: "admin", exp: session.exp },
      { userId: session.userId, role: "superadmin", exp: session.exp },
      { userId: session.userId, role: "member", exp: session.exp + 999999 },
      { userId: session.userId, role: "member", exp: Number.NaN },
      "usr-1",
      [session],
    ]) {
      const res = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/status"), statusUrl, session,
        { ...base, resolveEffectiveSession: async () => bad as never });
      expect(res?.status).toBe(503);
    }
    expect(canUseCalls).toBe(0);
    // Honest re-read passes, extra fields stripped before can_use.
    const ok = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, session,
      { ...base, resolveEffectiveSession: async () =>
        ({ ...session, internal_note: "x" }) as never });
    expect(ok?.status).toBe(200);
    expect(seen.length).toBeGreaterThan(0);
    for (const s of seen) expect(s).toEqual(session);
  });

  it("brake verdicts pass honest gate, truthy is not a pass", async () => {
    const statusUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    let resolverCalls = 0;
    const base = {
      ...deps,
      resolveEffectiveSession: async (s: { userId: string; role: "admin" | "member"; exp: number }) => {
        resolverCalls += 1;
        return s;
      },
    };
    // A regressed brake returning a truthy non-boolean must not wave
    // traffic past the per-user brake into the account-row re-read,
    // and a throwing brake is a private 503, never an unhandled 500.
    for (const verdict of ["yes", 1, {}, []]) {
      const res = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/status"), statusUrl, session,
        { ...base, statusLimiter: { check: () => verdict as never } });
      expect(res?.status).toBe(503);
    }
    const thrown = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, session,
      { ...base, statusLimiter: { check: () => { throw new Error("brake down"); } } });
    expect(thrown?.status).toBe(503);
    expect(thrown?.headers.get("cache-control")).toContain("no-store");
    expect(resolverCalls).toBe(0);
    // Honest false is still the 429 brake, honest true still passes.
    const limited = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, session,
      { ...base, statusLimiter: { check: () => false } });
    expect(limited?.status).toBe(429);
    const ok = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, session,
      { ...base, statusLimiter: { check: () => true } });
    expect(ok?.status).toBe(200);
  });

  it("per-user brake fires before the account-row re-read, not after", async () => {
    // The re-read is itself a D1 read: a brake checked after it would
    // leave that read hammerable by one session rotating IPs.
    const statusUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    const intentUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
    let resolverCalls = 0;
    const counted = {
      ...deps,
      enabledChannels: ["stripe"],
      statusLimiter: new MembershipRateLimiter(2),
      intentLimiter: new MembershipRateLimiter(1),
      resolveEffectiveSession: async (s: { userId: string; role: "admin" | "member"; exp: number }) => {
        resolverCalls += 1;
        return s;
      },
    };
    const spammer = { userId: "usr-brake-first", role: "member" as const, exp: 9999999999 };
    for (let i = 0; i < 2; i++) {
      const res = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/status"), statusUrl, spammer, counted);
      expect(res?.status).toBe(200);
    }
    expect(resolverCalls).toBe(2);
    const third = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, spammer, counted);
    expect(third?.status).toBe(429);
    // Over-limit refusal never touched the account row.
    expect(resolverCalls).toBe(2);

    const firstIntent = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }),
      intentUrl, spammer, counted);
    expect(firstIntent?.status).toBe(201);
    expect(resolverCalls).toBe(3);
    const secondIntent = await handleMembershipSessionRoute(
      post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }),
      intentUrl, spammer, counted);
    expect(secondIntent?.status).toBe(429);
    expect(resolverCalls).toBe(3);
  });
});

describe("membership tasks honest gate", () => {
  const url = new URL("https://brain.333200.xyz/cockpit/api/membership/tasks");
  const taskDeps = (listTasks: any): MembershipRouteDeps => ({
    ...deps,
    canUse: async () => ({ allowed: true, price: null }),
    listTasks,
  });
  it("locked switch leaks no titles", async () => {
    const res = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/tasks"), url, session,
      { ...deps, listTasks: async () => [{ id: "t1", title: "x", status: "pending" }] });
    const body = (await res!.json()) as any;
    expect(body.locked).toBe(true); expect(body.tasks).toEqual([]);
  });
  it("clean rows pass, extra fields stripped", async () => {
    const res = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/tasks"), url, session,
      taskDeps(async () => [{ id: " t1 ", title: " 任务一🛸 ", status: "pending", owner_id: "usr-2" }]));
    expect(res?.status).toBe(200);
    const body = (await res!.json()) as any;
    expect(body.tasks).toEqual([{ id: "t1", title: "任务一🛸", status: "pending" }]);
  });
  it("duplicate or malformed rows fail closed 503", async () => {
    for (const rows of [
      [{ id: "t1", title: "a", status: "pending" }, { id: "t1", title: "b", status: "pending" }],
      [{ id: " ", title: "a", status: "pending" }],
      [{ id: "t1", title: "", status: "pending" }],
      [{ id: "t1", title: "a", status: 3 }],
      // Source-carried lone surrogates inside the bounds: any
      // downstream UTF-8 encoding rewrites them to U+FFFD, so
      // the face would render tampered text. Whole face 503.
      [{ id: "t\ud800", title: "a", status: "pending" }],
      [{ id: "t1", title: "任务\udc00", status: "pending" }],
      [{ id: "t1", title: "a", status: "pend\ud800ing" }],
      "not-array",
    ]) {
      const res = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/tasks"), url, session, taskDeps(async () => rows));
      expect(res?.status).toBe(503);
    }
  });
  it("task verdict passes the same honest gate as status", async () => {
    // A verdict for another feature, a priced verdict, or a bare
    // boolean must not unlock titles: the task face reads the same
    // can_use verdict shape the status face already gates.
    for (const verdict of [
      { allowed: true, feature: "chart_basic", price: null },
      { allowed: true, feature: "task_center", price: 100 },
      { allowed: "yes", feature: "task_center", price: null },
      true,
    ]) {
      let listed = 0;
      const res = await handleMembershipSessionRoute(
        req("/cockpit/api/membership/tasks"), url, session,
        { ...deps, canUse: async () => verdict,
          listTasks: async () => { listed++; return [{ id: "t1", title: "x", status: "pending" }]; } });
      expect(res?.status).toBe(503);
      expect(listed).toBe(0);
    }
    const honest = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/tasks"), url, session,
      { ...deps, canUse: async () => ({ allowed: true, feature: "task_center", price: null }),
        listTasks: async () => [{ id: "t1", title: "x", status: "pending" }] });
    expect(honest?.status).toBe(200);
    expect(((await honest!.json()) as any).locked).toBe(false);
  });
  it("frontend refuses locked payload carrying titles", async () => {
    const { createRequire } = await import("node:module");
    const api = createRequire(import.meta.url)("../../public/js/membership-task-center.js");
    expect(api.validTasks({ ok: true, locked: true, tasks: [] })).toBe(true);
    expect(api.validTasks({ ok: true, locked: true, tasks: [{ id: "t1", title: "x", status: "pending" }] })).toBe(false);
    expect(api.validTasks({ ok: false, locked: false, tasks: [] })).toBe(false);
    expect(api.validTasks({ ok: true, locked: false, tasks: [{ id: "t1", title: "x", status: "pending" }, { id: "t1", title: "y", status: "pending" }] })).toBe(false);
    expect(api.validTasks({ ok: true, locked: false, tasks: [{ id: "t1", title: "x", status: "pending" }] })).toBe(true);
  });
});

describe("membership catalogue face honesty", () => {
  const url = new URL("https://brain.333200.xyz/cockpit/api/membership/catalogue");
  const tier = (name: string, over: Record<string, unknown> = {}) => ({
    tier: name, label_zh: name, price_cents: name === "free" ? 0 : 1500,
    price: null, purchasable: false, features: ["single_chat"], ...over,
  });
  const honest = () => ({
    ok: true, sellable: 0, purchasable: false, price: null,
    tiers: [tier("free"), tier("entry"), tier("medium"), tier("advanced")],
    internal_note: "must-not-leak",
  });
  const call = (catalogue: unknown) => handleMembershipSessionRoute(
    req("/cockpit/api/membership/catalogue"), url, session,
    // Fresh brake per call: the shared default status limiter
    // (60/min) is exhausted by the polluted-variant loop and
    // would 429 later suites in this file.
    { ...deps, statusLimiter: new MembershipRateLimiter(1000),
      loadCatalogue: async () => catalogue });
  it("honest catalogue passes, extra fields stripped", async () => {
    const res = await call(honest());
    expect(res?.status).toBe(200);
    const body = (await res!.json()) as any;
    expect(body.sellable).toBe(0);
    expect(body.catalogue.tiers).toHaveLength(4);
    expect(body.catalogue.internal_note).toBeUndefined();
  });
  it("production catalogue shape passes the gate", async () => {
    const plan = planPackageFourTierWithConfig(defaultTierConfig());
    const switches = defaultTierSwitchConfig();
    const catalogue = { ...plan, switch_config_version: 1,
      tiers: plan.tiers.map((t) => ({ ...t,
        features: [...switches.tiers[t.tier as keyof typeof switches.tiers]] })) };
    const res = await call(catalogue);
    expect(res?.status).toBe(200);
    const body = (await res!.json()) as any;
    expect(body.catalogue.tiers[3].features).not.toContain("matrix_group_chat");
  });
  it("polluted catalogue fails closed 503", async () => {
    const variants: unknown[] = [
      { ...honest(), sellable: 1 },
      { ...honest(), purchasable: true },
      { ...honest(), tiers: honest().tiers.slice(0, 3) },
      { ...honest(), tiers: [tier("free"), tier("entry"), tier("medium"),
        tier("advanced", { features: ["matrix_group_chat"] })] },
      { ...honest(), tiers: [tier("free"), tier("entry", { price_cents: -5 }),
        tier("medium"), tier("advanced")] },
      // Price face must be settleable: paid tier at 0, over the
      // pay-organ cap, or free tier priced, all fail closed —
      // intent would refuse what the catalogue advertised.
      { ...honest(), tiers: [tier("free"), tier("entry", { price_cents: 0 }),
        tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free"),
        tier("entry", { price_cents: 100_000_000 }),
        tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free", { price_cents: 1500 }),
        tier("entry"), tier("medium"), tier("advanced")] },
      // all_paid_tiers_priced claim vs an unpriced paid row.
      { ...honest(), all_paid_tiers_priced: true,
        tiers: [tier("free"), tier("entry", { price_cents: null }),
          tier("medium"), tier("advanced")] },
      // config_valid false beside priced tiers, a quota, or a
      // config_version: the producer nulls all three on an
      // invalid config, so the face must not display prices
      // from a config already judged invalid.
      { ...honest(), config_valid: false },
      { ...honest(), config_valid: false, config_version: null,
        all_paid_tiers_priced: false,
        tiers: [tier("free", { price_cents: null }),
          tier("entry", { price_cents: null, storage_quota_bytes: 1024 }),
          tier("medium", { price_cents: null }),
          tier("advanced", { price_cents: null })] },
      { ...honest(), config_valid: false, config_version: 3,
        all_paid_tiers_priced: false,
        tiers: [tier("free", { price_cents: null }),
          tier("entry", { price_cents: null }),
          tier("medium", { price_cents: null }),
          tier("advanced", { price_cents: null })] },
      // Quota face shapes the tier-config producer never
      // emits: zero/unsafe storage, free with a data source,
      // entry unlimited, quota/price inversions up the tiers,
      // nested source_quota disagreeing with the top level.
      { ...honest(), tiers: [tier("free"),
        tier("entry", { storage_quota_bytes: 0 }),
        tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free"),
        tier("entry", { storage_quota_bytes: 1e21 }),
        tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free", { data_source_quota: 1 }),
        tier("entry"), tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free"),
        tier("entry", { data_source_quota: null }),
        tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [
        tier("free", { storage_quota_bytes: 2048 }),
        tier("entry", { storage_quota_bytes: 1024 }),
        tier("medium", { storage_quota_bytes: 2048 }),
        tier("advanced", { storage_quota_bytes: 2048 })] },
      { ...honest(), tiers: [tier("free"),
        tier("entry", { price_cents: 7000 }),
        tier("medium", { price_cents: 1500 }), tier("advanced")] },
      { ...honest(), tiers: [tier("free"),
        tier("entry", { data_source_quota: 1, data: { source_quota: 2 } }),
        tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free"), tier("entry", { features: [" single_chat "] }),
        tier("medium"), tier("advanced")] },
      // Reserved variants evading the exact check, and unbounded
      // feature strings, fail the same shape gate as intent.
      { ...honest(), tiers: [tier("free"), tier("entry"),
        tier("medium"), tier("advanced", { features: ["Matrix"] })] },
      { ...honest(), tiers: [tier("free"), tier("entry"),
        tier("medium"), tier("advanced", { features: ["matrix-group-chat"] })] },
      { ...honest(), tiers: [tier("free", { features: ["a".repeat(65)] }),
        tier("entry"), tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free", { features: ["single chat"] }),
        tier("entry"), tier("medium"), tier("advanced")] },
      // Feature superset chain broken: a higher tier missing a
      // lower tier's feature lists a shrinking bundle the
      // switch config (catalogue features' source) never emits.
      { ...honest(), tiers: [
        tier("free", { features: ["single_chat", "chart_basic"] }),
        tier("entry"), tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free"),
        tier("entry", { features: ["single_chat", "web_search"] }),
        tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free"), tier("entry"),
        tier("medium", { features: ["single_chat", "data_basic"] }),
        tier("advanced")] },
      // Scalar face fields copied raw would serialize a nested
      // sellable=1/charging=true under the honest outer face.
      { ...honest(), tiers: [tier("free", {
          label_zh: { toJSON: () => ({ sellable: 1, charging: true }) } }),
        tier("entry"), tier("medium"), tier("advanced")] },
      { ...honest(), state: { sellable: 1 } },
      // Free-text face fields carrying a lone surrogate render
      // as U+FFFD downstream — tampered labels/state, 503.
      { ...honest(), tiers: [tier("free", { label_zh: "免费\ud800" }),
        tier("entry"), tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free"),
        tier("entry", { audience_zh: "个人\udc00" }),
        tier("medium"), tier("advanced")] },
      { ...honest(), state: "ok\ud800" },
      { ...honest(), config_version: "1" },
      { ...honest(), tiers: [tier("free", { anchor_is_final_price: true }),
        tier("entry"), tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free", {
          candidate_anchor_band_usd_monthly: { low: 15, high: 9 } }),
        tier("entry"), tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free", {
          data: { mode: { sellable: 1 }, api: "yes" } }),
        tier("entry"), tier("medium"), tier("advanced")] },
      // Data entitlement identity is producer-fixed per tier:
      // free claiming API, entry claiming selective single-buy,
      // or medium wearing the advanced all-data mode displays
      // a data entitlement the contract never grants that tier.
      { ...honest(), tiers: [tier("free", { data: { api: true } }),
        tier("entry"), tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free"),
        tier("entry", { data: { selective_single_buy: true } }),
        tier("medium"), tier("advanced")] },
      { ...honest(), tiers: [tier("free"), tier("entry"),
        tier("medium", { data: { mode: "all_data_by_category_single_buy_api" } }),
        tier("advanced")] },
      { ...honest(), tiers: [tier("free"), tier("entry"), tier("medium"),
        tier("advanced", { data: { api: false } })] },
      "not-object",
    ];
    for (const v of variants) expect((await call(v))?.status).toBe(503);
  });
  it("honest invalid-config catalogue passes, values nulled", async () => {
    const res = await call({ ...honest(), config_valid: false,
      config_version: null, all_paid_tiers_priced: false,
      tiers: ["free", "entry", "medium", "advanced"].map((n) =>
        tier(n, { price_cents: null, storage_quota_bytes: null,
          iot_device_quota: null, group_quota: null,
          data_source_quota: null, data: { source_quota: null } })) });
    expect(res?.status).toBe(200);
    const body = (await res!.json()) as any;
    expect(body.sellable).toBe(0);
    expect(body.catalogue.config_valid).toBe(false);
    expect(body.catalogue.tiers[1].price_cents).toBeNull();
  });
  it("features array toJSON never reaches the wire", async () => {
    const features = ["single_chat"] as string[] & { toJSON?: unknown };
    features.toJSON = () => [{ sellable: 1, charging: true }];
    const res = await call({ ...honest(), tiers: [
      tier("free", { features }), tier("entry"), tier("medium"), tier("advanced")] });
    expect(res?.status).toBe(200);
    const text = await res!.text();
    expect(text).not.toContain('"sellable":1');
    expect(text).not.toContain('"charging":true');
    expect(JSON.parse(text).catalogue.tiers[0].features).toEqual(["single_chat"]);
  });
});

describe("membership intent mint honesty", () => {
  const url = new URL("https://brain.333200.xyz/cockpit/api/membership/intent");
  const call = (over: Record<string, unknown>) => handleMembershipSessionRoute(
    post("/cockpit/api/membership/intent", { package_id: "pkg_priced" }), url, session,
    { ...deps, enabledChannels: ["stripe"],
      intentLimiter: new MembershipRateLimiter(100), ...over } as any);
  it("bad intent id mint fails closed, never 201 blank identity", async () => {
    for (const newIntentId of [
      () => "", () => "   ", () => 42, () => null, () => "has space",
      () => "x".repeat(129), () => { throw new Error("mint down"); }, "not-a-function",
    ]) {
      const res = await call({ newIntentId });
      expect(res?.status).toBe(503);
      expect(((await res!.json()) as any).granted).toBe(false);
    }
    const honest = await call({ newIntentId: () => " intent-abc_1.2:3 " });
    expect(honest?.status).toBe(201);
    expect(((await honest!.json()) as any).intent_id).toBe("intent-abc_1.2:3");
  });
  it("polluted channel list never crashes status or intent", async () => {
    const statusUrl = new URL("https://brain.333200.xyz/cockpit/api/membership/status");
    const st = await handleMembershipSessionRoute(
      req("/cockpit/api/membership/status"), statusUrl, session,
      { ...deps, enabledChannels: [123, null, "stripe", { name: "usdt" }] } as any);
    expect(st?.status).toBe(200);
    expect(((await st!.json()) as any).channels).toEqual(["stripe"]);
    for (const enabledChannels of [[123, null], "stripe", Array(10000).fill("stripe")]) {
      const res = await call({ enabledChannels });
      expect(res?.status).toBe(503);
    }
  });
});
