import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  membershipCanUseMany,
} from "../../src/lib/cockpit-ui-backends-batch10";

// Batch10 latest-state reads (entitlement single/batch, trial,
// shop-ads split, referral share/bound/prior) had no SQL time
// window: a future-dated grant/revoke/config/bound row topped
// ORDER BY created_at DESC/ASC LIMIT 1 and decided today's
// switch, split, commission rate and referrer. SQL now carries
// created_at > 0 AND <= now+60s and JS re-checks producer time.
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const FUTURE = Date.now() + 86_400_000;
const NOW = Date.now();

type Call = { sql: string; binds: unknown[] };

function fakeEnv(opts: {
  entitlementAll?: unknown[];
  entitlementFirst?: unknown;
  trial?: unknown[];
  shopSplit?: unknown;
  referralShare?: unknown;
  bound?: unknown[];
  prior?: unknown[];
  order?: unknown;
}) {
  const calls: Call[] = [];
  const inserted: unknown[][] = [];
  const DB = {
    prepare(sql: string) {
      const call: Call = { sql, binds: [] };
      calls.push(call);
      const stmt: any = {
        bind(...b: unknown[]) { call.binds = b; return stmt; },
        async first() {
          if (sql.includes("shop_ads_split_set")) return opts.shopSplit ?? null;
          if (sql.includes("referral_share_set")) return opts.referralShare ?? null;
          if (sql.includes("membership_entitlement_set")) {
            return opts.entitlementFirst ?? null;
          }
          if (sql.includes("membership_orders")) return opts.order ?? null;
          return null;
        },
        async all() {
          if (sql.includes("membership_trial_grant")) {
            return { results: opts.trial ?? [] };
          }
          if (sql.includes("referrer_bound")) {
            return { results: opts.bound ?? [] };
          }
          if (sql.includes("referral_commission_recorded")) {
            return { results: opts.prior ?? [] };
          }
          if (sql.includes("membership_entitlement_set")) {
            return { results: opts.entitlementAll ?? [] };
          }
          return { results: [] };
        },
        async run() {
          inserted.push(call.binds);
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };
  return { env: { DB } as never, calls, inserted };
}

const entRow = (action: string, created_at: unknown) => ({
  id: `e-${action}-${String(created_at)}`, actor_id: "usr-a",
  target_user_id: "usr-m", workspace_id: "",
  event: "membership_entitlement_set",
  payload: JSON.stringify({
    feature: "iot_connect", action, expires_at: null, quota: null,
  }),
  created_at,
});

function expectWindow(calls: Call[], marker: string) {
  const hit = calls.filter((c) => c.sql.includes(marker));
  expect(hit.length).toBeGreaterThan(0);
  for (const c of hit) {
    expect(c.sql).toContain("created_at > 0 AND created_at <= ?");
    const ceiling = c.binds[c.binds.length - 1];
    expect(typeof ceiling).toBe("number");
    expect(ceiling as number).toBeGreaterThan(NOW);
    expect(ceiling as number).toBeLessThanOrEqual(Date.now() + 60_000);
  }
}

describe("cockpit batch10 latest-state future window face", () => {
  it("future revoke never tops the true grant (batch + single)", async () => {
    const f = fakeEnv({
      entitlementAll: [entRow("revoke", FUTURE), entRow("grant", NOW - 1000)],
      entitlementFirst: entRow("grant", NOW - 1000),
    });
    const many = await membershipCanUseMany(f.env, member, ["iot_connect"]);
    expect(many["iot_connect"]).toMatchObject({ allowed: true, price: null });
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const single = await b.can_use("iot_connect", { session: member });
    expect(single.allowed).toBe(true);
    expectWindow(f.calls, "membership_entitlement_set");

    // Unwindowed reader handing only the future grant: absent,
    // never a grant from tomorrow.
    const g = fakeEnv({ entitlementFirst: entRow("grant", FUTURE) });
    const bg: any = buildCockpitBackendsBatch10(g.env)["membership-switch"];
    expect((await bg.can_use("iot_connect", { session: member })).allowed)
      .toBe(false);
  });

  it("future trial row does not burn the one trial; future split/share/bound/prior do not act", async () => {
    const f = fakeEnv({
      trial: [{
        id: "t-future", payload: JSON.stringify({ tier: "advanced" }),
        created_at: FUTURE,
      }],
    });
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const trial = await b.trial_apply({ session: member });
    expect(trial).toMatchObject({ ok: true, state: "active", sellable: 0 });
    expectWindow(f.calls, "membership_trial_grant");

    // Future shop split {65,65} ignored: default 60/70 applies.
    const shop = fakeEnv({
      entitlementAll: [{
        ...entRow("grant", NOW - 1000),
        payload: JSON.stringify({ feature: "virtual_shop", action: "grant" }),
      }],
      shopSplit: {
        payload: JSON.stringify({ low: 65, high: 65 }), created_at: FUTURE,
      },
    });
    const bs: any = buildCockpitBackendsBatch10(shop.env)["membership-switch"];
    const opened = await bs.open_shop("shop-1", { session: member });
    expect(opened).toMatchObject({
      ok: true, platform_share_pct: { low: 60, high: 70 }, price: null,
    });
    expectWindow(shop.calls, "shop_ads_split_set");

    // Future bound referrer + future share 35 + future prior
    // commission: bind is free to land, commission uses the
    // default 40 and is not a duplicate.
    const ref = fakeEnv({
      bound: [{
        payload: JSON.stringify({ referrer_id: "usr-future" }),
        created_at: FUTURE,
      }],
      referralShare: {
        payload: JSON.stringify({ agent_share_pct: 35 }),
        created_at: FUTURE,
      },
      prior: [{
        payload: JSON.stringify({ order_id: "o1" }), created_at: FUTURE,
      }],
      order: { id: "o1", user_id: "usr-m", status: "fulfilled", price_cents: 2000 },
    });
    const br: any = buildCockpitBackendsBatch10(ref.env)["membership-switch"];
    const bound = await br.bind_referrer("usr-real", undefined, undefined,
      { session: member });
    expect(bound).toMatchObject({ ok: true, duplicate: false, price: null });

    const ref2 = fakeEnv({
      bound: [{
        payload: JSON.stringify({ referrer_id: "usr-real" }),
        created_at: NOW - 1000,
      }],
      referralShare: {
        payload: JSON.stringify({ agent_share_pct: 35 }),
        created_at: FUTURE,
      },
      prior: [{
        payload: JSON.stringify({ order_id: "o1" }), created_at: FUTURE,
      }],
      order: { id: "o1", user_id: "usr-m", status: "fulfilled", price_cents: 2000 },
    });
    const br2: any = buildCockpitBackendsBatch10(ref2.env)["membership-switch"];
    const commission = await br2.referral_commission("o1", { session: member });
    expect(commission).toMatchObject({
      ok: true, agent_share_pct: 40, commission_cents: 800, price: null,
    });
    expectWindow(ref.calls, "referrer_bound");
    expectWindow(ref2.calls, "referral_share_set");
    expectWindow(ref2.calls, "referral_commission_recorded");
  });
});
