import { describe, expect, it } from "vitest";
import { handleMembershipSessionRoute, type MembershipCatalogueEntry } from "./membership-routes-core";

const session = { userId: "u1", role: "member" as const, exp: 9999999999 };
const contract = (sellable: 0 | 1, charging: boolean) => ({
  catalog: [{ tier: "entry", priceCents: 1500, currency: "USD", switches: ["data_basic"] }],
  sellable, charging, hardOff: [], neverSold: [], graceDays: 7,
});
const deps = (sellable: 0 | 1, charging: boolean, catalogue: MembershipCatalogueEntry[] = []) => ({
  canUse: async () => ({ allowed: false }),
  features: ["data_basic"],
  catalogue,
  loadContract: async () => contract(sellable, charging),
  enabledChannels: ["stripe"],
  intentLimiter: { check: () => true },
  newIntentId: () => "intent-1",
});
const call = (sellable: 0 | 1, charging: boolean, period?: string, catalogue?: MembershipCatalogueEntry[]) =>
  handleMembershipSessionRoute(
    new Request("https://x/cockpit/api/membership/intent", {
      method: "POST",
      body: JSON.stringify({ package_id: "entry", ...(period ? { period } : {}) }),
    }),
    new URL("https://x/cockpit/api/membership/intent"),
    session,
    deps(sellable, charging, catalogue),
  );

describe("membership intent pay-organ shadow wire", () => {
  it("sellable=0 refuses on the true chain, grants nothing", async () => {
    const r = await call(0, true);
    expect(r?.status).toBe(503);
    expect(await r?.json()).toMatchObject({ ok: false, error: "sellable_closed", granted: false });
  });
  it("charging=false refuses", async () => {
    const r = await call(1, false);
    expect(r?.status).toBe(503);
    expect(await r?.json()).toMatchObject({ ok: false, error: "charging_closed", granted: false });
  });
  it("open contract mints intent with reconciled shadow organ, never charges", async () => {
    const r = await call(1, true);
    expect(r?.status).toBe(201);
    expect(await r?.json()).toMatchObject({
      ok: true, granted: false, amount_cents: 1500,
      pay_organ: "stripeflare.checkout", pay_shadow: true,
      pay_reconciled: true, sellable: 0, charging: false,
    });
    });
  it("period ladder reaches contract+shadow, default month", async () => {
    const y = await call(1, true, "year");
    expect(y?.status).toBe(201);
    expect(await y?.json()).toMatchObject({ period: "year", sellable: 0, charging: false });
    const m = await call(1, true);
    expect(await m?.json()).toMatchObject({ period: "month" });
  });
  it("bad period refused, never silently month", async () => {
    const r = await call(1, true, "weekly");
    expect(r?.status).toBe(400);
    expect(await r?.json()).toMatchObject({ ok: false, error: "bad_period" });
  });
  it("catalogue price drift vs contract refuses, grants nothing", async () => {
    const r = await call(1, true, undefined,
      [{ packageId: "entry", features: ["data_basic"], price: 999 }]);
    expect(r?.status).toBe(503);
    expect(await r?.json()).toMatchObject({
      ok: false, error: "price_mismatch", granted: false,
      sellable: 0, charging: false,
    });
  });
  it("no-contract catalogue mint still carries sellable=0 charging=false face", async () => {
    const r = await handleMembershipSessionRoute(
      new Request("https://x/cockpit/api/membership/intent", {
        method: "POST", body: JSON.stringify({ package_id: "entry" }),
      }),
      new URL("https://x/cockpit/api/membership/intent"),
      session,
      { ...deps(0, false, [{ packageId: "entry", features: [], price: 1500 }]),
        loadContract: undefined },
    );
    expect(r?.status).toBe(201);
    expect(await r?.json()).toMatchObject({
      ok: true, granted: false, amount_cents: 1500,
      sellable: 0, charging: false,
    });
  });
  it("mint carries idempotency key and expiry for reconciliation", async () => {
    const r = await handleMembershipSessionRoute(
      new Request("https://x/cockpit/api/membership/intent", {
        method: "POST", body: JSON.stringify({ package_id: "entry" }),
      }),
      new URL("https://x/cockpit/api/membership/intent"),
      session,
      { ...deps(1, true), nowMs: () => 1_700_000_000_000, intentTtlMs: 60_000 },
    );
    expect(r?.status).toBe(201);
    expect(await r?.json()).toMatchObject({
      idempotency_key: "intent:u1:entry:month",
      expires_at: new Date(1_700_000_060_000).toISOString(),
      sellable: 0, charging: false,
    });
  });
  it("broken clock or TTL fails closed, never a 201 without expiry", async () => {
    for (const extra of [
      { nowMs: () => NaN }, { intentTtlMs: 0 },
      { intentTtlMs: 1e20 }, { intentTtlMs: 25 * 60 * 60 * 1000 },
      // Far-future clock overflows Date (RangeError 500, no face);
      // stale epoch clock mints an already-expired intent.
      { nowMs: () => 1e16 }, { nowMs: () => 1 },
    ]) {
      const r = await handleMembershipSessionRoute(
        new Request("https://x/cockpit/api/membership/intent", {
          method: "POST", body: JSON.stringify({ package_id: "entry" }),
        }),
        new URL("https://x/cockpit/api/membership/intent"),
        session,
        { ...deps(1, true), ...extra },
      );
      expect(r?.status).toBe(503);
      expect(await r?.json()).toMatchObject({
        ok: false, granted: false, sellable: 0, charging: false,
      });
    }
  });
  it("catalogue price matching contract mints reconciled intent", async () => {
    const r = await call(1, true, undefined,
      [{ packageId: "entry", features: ["data_basic"], price: 1500 }]);
    expect(r?.status).toBe(201);
    expect(await r?.json()).toMatchObject({
      ok: true, amount_cents: 1500, pay_reconciled: true,
      sellable: 0, charging: false,
    });
  });
  it("colon userId cannot collide or misparse in idempotency key", async () => {
    const callAs = (userId: string) => handleMembershipSessionRoute(
      new Request("https://x/cockpit/api/membership/intent", {
        method: "POST", body: JSON.stringify({ package_id: "entry" }),
      }),
      new URL("https://x/cockpit/api/membership/intent"),
      { ...session, userId },
      deps(1, true),
    );
    const a = await (await callAs("u1:entry"))?.json() as { idempotency_key: string };
    const b = await (await callAs("u1%3Aentry"))?.json() as { idempotency_key: string };
    expect(a.idempotency_key).toBe("intent:u1%3Aentry:entry:month");
    expect(b.idempotency_key).toBe("intent:u1%253Aentry:entry:month");
    expect(a.idempotency_key).not.toBe(b.idempotency_key);
  });
  it("empty catalogue intent names contract switches, never buys-nothing", async () => {
    const r = await call(1, true);
    expect(r?.status).toBe(201);
    expect(await r?.json()).toMatchObject({
      features: ["data_basic"], sellable: 0, charging: false,
    });
  });
  it("catalogue features drift vs contract switches refuses", async () => {
    const r = await call(1, true, undefined,
      [{ packageId: "entry", features: ["other_switch"], price: 1500 }]);
    expect(r?.status).toBe(503);
    expect(await r?.json()).toMatchObject({
      ok: false, error: "features_mismatch", granted: false,
      sellable: 0, charging: false,
    });
  });
  it("fractional or over-cap catalogue price never mints, sellable stays 0", async () => {
    for (const price of [1500.5, 100_000_000]) {
      const r = await handleMembershipSessionRoute(
        new Request("https://x/cockpit/api/membership/intent", {
          method: "POST", body: JSON.stringify({ package_id: "entry" }),
        }),
        new URL("https://x/cockpit/api/membership/intent"),
        session,
        { ...deps(0, false, [{ packageId: "entry", features: [], price }]),
          loadContract: undefined },
      );
      expect(r?.status).toBe(503);
      expect(await r?.json()).toMatchObject({
        ok: false, error: "pricing_not_set", price: null,
      });
    }
  });
  it("lone-surrogate package_id refused 400, never URIError 500", async () => {
    for (const package_id of ["entry\ud800", "\udc00entry"]) {
      const r = await handleMembershipSessionRoute(
        new Request("https://x/cockpit/api/membership/intent", {
          method: "POST", body: JSON.stringify({ package_id }),
        }),
        new URL("https://x/cockpit/api/membership/intent"),
        session,
        deps(1, true),
      );
      expect(r?.status).toBe(400);
      expect(await r?.json()).toMatchObject({
        ok: false, error: "bad_package_id", sellable: 0, charging: false,
      });
    }
    // Complete astral character passes the gate (unknown package,
    // not bad_package_id).
    const ok = await handleMembershipSessionRoute(
      new Request("https://x/cockpit/api/membership/intent", {
        method: "POST", body: JSON.stringify({ package_id: "entry😀" }),
      }),
      new URL("https://x/cockpit/api/membership/intent"),
      session,
      { ...deps(1, true), loadContract: undefined },
    );
    expect(ok?.status).toBe(404);
  });
  it("invalid UTF-8 intent bytes refused, never collapse to U+FFFD package", async () => {
    const catalogue = [{ packageId: "�", features: [], price: 1500 }];
    for (const bad of [0xff, 0xfe, 0xc3]) {
      const bytes = new Uint8Array([
        ...new TextEncoder().encode('{"package_id":"'), bad,
        ...new TextEncoder().encode('"}'),
      ]);
      const r = await handleMembershipSessionRoute(
        new Request("https://x/cockpit/api/membership/intent", {
          method: "POST", body: bytes,
        }),
        new URL("https://x/cockpit/api/membership/intent"),
        session,
        { ...deps(0, false, catalogue), loadContract: undefined },
      );
      expect(r?.status).toBe(400);
      expect(await r?.json()).toMatchObject({
        ok: false, error: "bad_json", sellable: 0, charging: false,
      });
    }
    // The same package named in valid UTF-8 still mints.
    const ok = await handleMembershipSessionRoute(
      new Request("https://x/cockpit/api/membership/intent", {
        method: "POST", body: JSON.stringify({ package_id: "�" }),
      }),
      new URL("https://x/cockpit/api/membership/intent"),
      session,
      { ...deps(0, false, catalogue), loadContract: undefined },
    );
    expect(ok?.status).toBe(201);
  });
  it("oversized encoded idempotency key fails closed, sellable stays 0", async () => {
    const r = await handleMembershipSessionRoute(
      new Request("https://x/cockpit/api/membership/intent", {
        method: "POST", body: JSON.stringify({ package_id: "entry" }),
      }),
      new URL("https://x/cockpit/api/membership/intent"),
      { ...session, userId: ":".repeat(80) },
      deps(1, true),
    );
    expect(r?.status).toBe(503);
    expect(await r?.json()).toMatchObject({
      ok: false, granted: false, sellable: 0, charging: false,
    });
  });
});
