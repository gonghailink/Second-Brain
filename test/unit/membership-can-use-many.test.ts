/**
 * Membership status/ticket entitlement batch read
 * (registry: docs/firewall-registry/README.md).
 *
 * The status face looped can_use over seven features; each advanced
 * feature paid its own latest-entitlement D1 query (five per status
 * call, braked at 60/min). Ticket minting paid two more. One batch
 * read now resolves the latest entitlement per advanced feature;
 * admin/basic/unknown verdicts pay no query at all.
 */
import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  MEMBERSHIP_ADVANCED_FEATURES,
  MEMBERSHIP_BASIC_FEATURES,
  membershipCanUseMany,
} from "../../src/lib/cockpit-ui-backends-batch10";
import { handleMembershipSessionRoute } from "../../src/lib/membership-routes-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv() {
  // Newest first, as the SQL ORDER BY returns them.
  const events = [
    { target_user_id: "usr-m", event: "membership_entitlement_set", payload: JSON.stringify({ feature: "data_sale", action: "revoke", expires_at: null, quota: null }), created_at: 300 },
    { target_user_id: "usr-m", event: "membership_entitlement_set", payload: JSON.stringify({ feature: "matrix_social", action: "grant", expires_at: null, quota: 7 }), created_at: 200 },
    { target_user_id: "usr-m", event: "membership_entitlement_set", payload: JSON.stringify({ feature: "data_sale", action: "grant", expires_at: null, quota: null }), created_at: 100 },
  ];
  let entitlementQueries = 0;
  const DB = {
    prepare(sql: string) {
      const isEntitlement = sql.includes("membership_entitlement_set");
      if (isEntitlement) entitlementQueries++;
      let binds: unknown[] = [];
      return {
        bind(...b: unknown[]) { binds = b; return this; },
        async first() {
          return events.find(
            (e) => e.target_user_id === binds[0] && JSON.parse(e.payload).feature === binds[1],
          ) ?? null;
        },
        async all() {
          const wanted = new Set(binds.slice(1));
          const seen = new Set<string>();
          const results = events.filter((e) => {
            const feature = JSON.parse(e.payload).feature;
            if (e.target_user_id !== binds[0] || !wanted.has(feature) || seen.has(feature)) return false;
            seen.add(feature);
            return true;
          });
          return { results };
        },
      };
    },
  };
  return { env: { DB } as never, queries: () => entitlementQueries };
}

describe("membership can_use batch read", () => {
  it("status feature set resolves in one entitlement query", async () => {
    const { env, queries } = fakeEnv();
    const out = await membershipCanUseMany(env, member, [
      ...MEMBERSHIP_BASIC_FEATURES,
      ...MEMBERSHIP_ADVANCED_FEATURES,
    ]) as Record<string, any>;
    expect(queries()).toBe(1);
    expect(out.chart_basic.allowed).toBe(true);
    // Reserved gate: a grant never opens matrix_social.
    expect(out.matrix_social.allowed).toBe(false);
    expect(out.matrix_social.reason).toBe("off_reserved");
    // Latest data_sale row is the revoke, not the older grant.
    expect(out.data_sale.allowed).toBe(false);
    expect(out.byo_key_ai.allowed).toBe(false);
    expect(out.byo_key_ai.reason).toBe("switch_off");
  });

  it("admin and basic/unknown-only sets pay no query", async () => {
    const { env, queries } = fakeEnv();
    const a = await membershipCanUseMany(env, admin, [...MEMBERSHIP_ADVANCED_FEATURES]) as Record<string, any>;
    expect(a.matrix_social.allowed).toBe(false);
    expect(a.matrix_social.reason).toBe("off_reserved");
    const m = await membershipCanUseMany(env, member, ["chart_basic", "nope"]) as Record<string, any>;
    expect(m.chart_basic.allowed).toBe(true);
    expect(m.nope.allowed).toBe(false);
    expect(m.nope.reason).toBe("unknown_feature");
    expect(queries()).toBe(0);
  });

  it("status route uses the batch read once, never the per-feature loop", async () => {
    let manyCalls = 0;
    const res = await handleMembershipSessionRoute(
      new Request("https://brain.333200.xyz/cockpit/api/membership/status"),
      new URL("https://brain.333200.xyz/cockpit/api/membership/status"),
      member,
      {
        canUse: async () => { throw new Error("per-feature loop must not run"); },
        canUseMany: async (features) => {
          manyCalls++;
          return Object.fromEntries(features.map((f) => [f, { allowed: f === "chart_basic", feature: f, price: null }]));
        },
        features: ["chart_basic", "matrix_social", "matrix_social"],
        catalogue: [],
        enabledChannels: [],
      },
    );
    expect(res?.status).toBe(200);
    expect(manyCalls).toBe(1);
    const body = (await res!.json()) as any;
    expect(body.features.chart_basic.allowed).toBe(true);
    expect(body.features.matrix_social.allowed).toBe(false);
    expect(body.price).toBeNull();
  });
});

import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

function tierEnv(expiresAt: string, entitlement: any[] = [], switchConfigJson: string | null = null) {
  let ledger: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(ledger, e);
    if (!r.ok) throw new Error(r.reason);
    ledger = r.ledger;
  };
  add({ accountId: "usr-m", kind: "register", at: "2026-11-01T00:00:00Z", tier: "free", detailZh: "注册" });
  add({ accountId: "usr-m", kind: "payment", at: "2026-11-02T00:00:00Z", orderRef: "ord-1", detailZh: "付费成功" });
  add({ accountId: "usr-m", kind: "upgrade", at: "2026-11-02T00:00:01Z", tier: "medium", expiresAt, detailZh: "自动升级中级档" });
  const DB = {
    prepare(sql: string) {
      let binds: unknown[] = [];
      const stmt: any = {
        bind(...b: unknown[]) { binds = b; return stmt; },
        async first() {
          if (sql.includes("membership_tier_switch_config")) {
            if (switchConfigJson === null) return null;
            return { config_json: switchConfigJson,
              version: JSON.parse(switchConfigJson).version,
              updated_at: Date.now() };
          }
          if (sql.includes("membership_entitlement_set")) {
            return entitlement.find(
              (e) => JSON.parse(e.payload).feature === binds[1]) ?? null;
          }
          return null;
        },
        async run() { return { success: true, meta: { changes: 1 } }; },
        async all() {
          if (sql.includes("membership_orders") ||
              sql.includes("learning_lesson")) {
            return { results: [] };
          }
          if (sql.includes("membership_account_record_events")) {
            return { results: ledger.filter((r) => r.account_id === binds[0]) };
          }
          const wanted = new Set(binds.slice(1));
          const seen = new Set<string>();
          return {
            results: entitlement.filter((e) => {
              const f = JSON.parse(e.payload).feature;
              if (!wanted.has(f) || seen.has(f)) return false;
              seen.add(f);
              return true;
            }),
          };
        },
      };
      return stmt;
    },
  };
  return { DB } as never;
}

describe("tier switch auto-open (付款→等级→自动开开关)", () => {
  it("active medium tier opens its switches without grant events", async () => {
    const out = await membershipCanUseMany(
      tierEnv("2027-01-23T00:00:00Z"), member,
      ["group_chat", "data_api", "matrix_group_chat"]) as Record<string, any>;
    expect(out.group_chat.allowed).toBe(true);
    expect(out.group_chat.reason).toBe("tier_switch_auto_open");
    expect(out.group_chat.membership_tier).toBe("medium");
    // Advanced-tier switch stays off for medium; reserved stays shut.
    expect(out.data_api.allowed).toBe(false);
    expect(out.matrix_group_chat.allowed).toBe(false);
    expect(out.matrix_group_chat.reason).toBe("off_reserved");
  });

  it("explicit latest revoke overrides the tier switch", async () => {
    const env = tierEnv("2027-01-23T00:00:00Z", [
      { payload: JSON.stringify({ feature: "group_chat", action: "revoke", expires_at: null, quota: null }), created_at: Date.now() },
    ]);
    const out = await membershipCanUseMany(env, member, ["group_chat"]) as Record<string, any>;
    expect(out.group_chat.allowed).toBe(false);
    expect(out.group_chat.reason).toBe("switch_off");
  });

  it("grace keeps switches, past grace reclaims them", async () => {
    const grace = await membershipCanUseMany(
      tierEnv(new Date(Date.now() - 2 * 86400000).toISOString()),
      member, ["group_chat"]) as Record<string, any>;
    expect(grace.group_chat.allowed).toBe(true);
    expect(grace.group_chat.paid_term_state).toBe("grace");
    const expired = await membershipCanUseMany(
      tierEnv("2026-12-01T00:00:00Z"), member, ["group_chat"]) as Record<string, any>;
    expect(expired.group_chat.allowed).toBe(false);
  });
});

import {
  adminSetTierSwitches,
  defaultTierSwitchConfig,
} from "../../src/lib/membership-tier-switch-core";

describe("tier switch on every internal face (会员本体九)", () => {
  const backend = (env: never) =>
    buildCockpitBackendsBatch10(env)["membership-switch"]! as any;

  it("medium tier sku already owned, no duplicate order gate", async () => {
    const b = backend(tierEnv("2027-01-23T00:00:00Z"));
    const r = await b.place_order("group_chat", { session: member });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_ALREADY_OWNED");
    expect(r.price).toBeNull();
  });

  it("canvas-saved center switch opens the center face by tier", async () => {
    const base = defaultTierSwitchConfig();
    const saved = adminSetTierSwitches(base, {
      actor_is_admin: true, actor: "usr-a",
      changes: [
        { tier: "medium", switches: [...base.tiers.medium, "learning_center"] },
        { tier: "advanced", switches: [...base.tiers.advanced, "learning_center"] },
      ],
      at: new Date().toISOString(), reason: "画布保存学习中心开关",
    });
    if (!saved.ok) throw new Error(saved.reason);
    const b = backend(tierEnv(
      "2027-01-23T00:00:00Z", [], JSON.stringify(saved.config)));
    const face = await b.learning_center_face({ session: member });
    expect(face.ok).toBe(true);
    expect(face.can_learn).toBe(true);
    expect(face.price).toBeNull();
  });

  it("explicit revoke still shuts the center face", async () => {
    const base = defaultTierSwitchConfig();
    const saved = adminSetTierSwitches(base, {
      actor_is_admin: true, actor: "usr-a",
      changes: [
        { tier: "medium", switches: [...base.tiers.medium, "learning_center"] },
        { tier: "advanced", switches: [...base.tiers.advanced, "learning_center"] },
      ],
      at: new Date().toISOString(), reason: "画布保存学习中心开关",
    });
    if (!saved.ok) throw new Error(saved.reason);
    const b = backend(tierEnv("2027-01-23T00:00:00Z", [
      { payload: JSON.stringify({ feature: "learning_center", action: "revoke", expires_at: null, quota: null }), created_at: Date.now() },
    ], JSON.stringify(saved.config)));
    const face = await b.learning_center_face({ session: member });
    expect(face.can_learn).toBe(false);
    expect(face.can_learn_reason).toBe("switch_off");
  });
});
