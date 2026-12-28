import { describe, expect, it } from "vitest";
import {
  decideReferrerBind, decideReferralCommission, normaliseEmail, validateReferralShare,
} from "../../src/lib/referral-commission-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

describe("referral commission enforcement", () => {
  it("bind once: self/alias/rebind refused, replay idempotent", () => {
    expect(decideReferrerBind({ buyer_id: "u1", referrer_id: "u1" }).reason).toBe("self_referral");
    expect(normaliseEmail("A.B+x@googlemail.com")).toBe("ab@gmail.com");
    expect(decideReferrerBind({
      buyer_id: "u1", referrer_id: "u2",
      buyer_email: "a.b+shop@gmail.com", referrer_email: "ab@googlemail.com",
    }).reason).toBe("self_referral_alias");
    expect(decideReferrerBind({ buyer_id: "u1", referrer_id: "u3", bound_referrer_id: "u2" }).reason)
      .toBe("referrer_already_bound");
    expect(decideReferrerBind({ buyer_id: "u1", referrer_id: "u2", bound_referrer_id: "u2" }))
      .toMatchObject({ allowed: true, duplicate: true });
    expect(decideReferrerBind({ buyer_id: "u1", referrer_id: "u2" }))
      .toMatchObject({ allowed: true, duplicate: false, price: null });
  });
  it("commission only paid order, once, config numeric, null amount no invented money", () => {
    const base = { buyer_id: "u1", referrer_id: "u2", order_id: "o1" };
    expect(decideReferralCommission({ ...base, order_status: "pending", amount_cents: 1000 }).reason).toBe("order_not_paid");
    expect(decideReferralCommission({ ...base, order_status: "fulfilled", amount_cents: 1000 }))
      .toMatchObject({ allowed: true, agent_share_pct: 40, platform_share_pct: 60, commission_cents: 400, price: null });
    expect(decideReferralCommission({ ...base, order_status: "paid", amount_cents: null }))
      .toMatchObject({ allowed: true, commission_cents: null });
    expect(decideReferralCommission({ ...base, order_status: "paid", amount_cents: 999, config: { agent_share_pct: 35 } }))
      .toMatchObject({ agent_share_pct: 35, commission_cents: 349 });
    expect(decideReferralCommission({ ...base, order_status: "paid", amount_cents: 100, already_recorded: true }))
      .toMatchObject({ allowed: true, duplicate: true });
    expect(decideReferralCommission({ buyer_id: "u1", referrer_id: "u1", order_id: "o1", order_status: "paid", amount_cents: 100 }).reason)
      .toBe("self_referral");
    for (const bad of [{ agent_share_pct: 51 }, { agent_share_pct: -1 }, { agent_share_pct: 40.5 }, null, "40"]) {
      expect(validateReferralShare(bad)).toBeNull();
      expect(decideReferralCommission({ ...base, order_status: "paid", amount_cents: 100, config: bad }).reason)
        .toBe("referral_share_invalid");
    }
  });
});

function fakeEnv(opts: {
  bound?: string; order?: Record<string, unknown> | null;
  config?: unknown; prior?: boolean;
} = {}) {
  const inserted: unknown[][] = [];
  const db = {
    prepare(sql: string) {
      return {
        async first() {
          if (sql.includes("referral_share_set") && opts.config !== undefined)
            return { payload: JSON.stringify(opts.config), created_at: Date.now() };
          return null;
        },
        bind(...args: unknown[]) {
          return {
            async all() {
              if (sql.includes("referrer_bound") && opts.bound)
                return { results: [{ payload: JSON.stringify({ referrer_id: opts.bound }), created_at: Date.now() }] };
              if (sql.includes("referral_commission_recorded") && opts.prior)
                return { results: [{ payload: JSON.stringify({ order_id: args[0] }), created_at: Date.now() }] };
              return { results: [] };
            },
            async first() {
              if (sql.includes("referral_share_set") && opts.config !== undefined)
                return { payload: JSON.stringify(opts.config), created_at: Date.now() };
              if (sql.includes("membership_orders")) return opts.order ?? null;
              return null;
            },
            async run() { inserted.push(args); return { meta: { changes: 1 } }; },
          };
        },
      };
    },
  };
  return { env: { DB: db } as never, inserted };
}
const ctx = (userId: string, role = "member") => ({ session: { userId, role, exp: 9999999999 } });

describe("referral ledger wiring", () => {
  it("whitelist carries the three actions", () => {
    for (const a of ["bind_referrer", "set_referral_share", "referral_commission"])
      expect(UI_WHITELIST["membership-switch"]).toContain(a);
  });
  it("bind writes once; self writes nothing", async () => {
    const { env, inserted } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    expect(await b.bind_referrer("u1", undefined, undefined, ctx("u1"))).toMatchObject({ ok: false, reason: "self_referral" });
    expect(inserted.length).toBe(0);
    expect(await b.bind_referrer("u2", undefined, undefined, ctx("u1"))).toMatchObject({ ok: true, duplicate: false });
    expect(inserted.length).toBe(1);
    expect(String(inserted[0][4])).toBe("referrer_bound");
  });
  it("commission records on fulfilled order at config rate; pending/prior/other's order refused", async () => {
    const order = { id: "o1", user_id: "u1", status: "fulfilled", price_cents: 2000 };
    const { env, inserted } = fakeEnv({ bound: "u2", order, config: { agent_share_pct: 35 } });
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    expect(await b.referral_commission("o1", ctx("u1")))
      .toMatchObject({ ok: true, agent_share_pct: 35, commission_cents: 700, price: null });
    expect(String(inserted[0][4])).toBe("referral_commission_recorded");

    const p = fakeEnv({ bound: "u2", order: { ...order, status: "pending" } });
    expect(await buildCockpitBackendsBatch10(p.env)["membership-switch"]!.referral_commission("o1", ctx("u1")))
      .toMatchObject({ ok: false, reason: "order_not_paid" });
    expect(p.inserted.length).toBe(0);

    const d = fakeEnv({ bound: "u2", order, prior: true });
    expect(await buildCockpitBackendsBatch10(d.env)["membership-switch"]!.referral_commission("o1", ctx("u1")))
      .toMatchObject({ ok: true, duplicate: true });
    expect(d.inserted.length).toBe(0);

    const o = fakeEnv({ bound: "u2", order });
    expect(await buildCockpitBackendsBatch10(o.env)["membership-switch"]!.referral_commission("o1", ctx("u9")))
      .toMatchObject({ ok: false, reason: "not_own_order" });
  });
  it("share config admin-only and band-checked", async () => {
    const { env, inserted } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    expect(await b.set_referral_share(35, ctx("u1"))).toMatchObject({ ok: false, reason: "admin_only" });
    expect(await b.set_referral_share(80, ctx("admin", "admin"))).toMatchObject({ ok: false, reason: "referral_share_invalid" });
    expect(await b.set_referral_share(35, ctx("admin", "admin"))).toMatchObject({ ok: true, agent_share_pct: 35 });
    expect(inserted.length).toBe(1);
  });
});
