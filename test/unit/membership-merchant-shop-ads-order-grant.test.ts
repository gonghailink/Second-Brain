import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { planMerchantGrant } from "../../src/lib/virtual-shop-ads-core";
import { adminSetPrice, defaultFlexiblePricing, validateFlexiblePricingConfig } from "../../src/lib/flexible-pricing-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const AT = "2026-12-23T20:27:00+08:00";

function pricingRow(addons: [string, number | null][]) {
  let c = defaultFlexiblePricing();
  for (const [k, v] of addons) {
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "owner", field: `addon:${k}`, price_cents: v, at: AT, reason: "商家开关定价" });
    if (!r.ok) throw new Error(r.reason);
    c = r.config;
  }
  return { config_json: JSON.stringify(c), version: c.version, updated_at: Date.now() };
}

function fakeEnv(addons: [string, number | null][]) {
  const orders = [{ id: "ord-s", user_id: "usr-m", feature_key: "virtual_shop", sku: "virtual_shop", status: "pending", created_at: Date.now() - 1000 }];
  const events: any[] = [];
  const row = pricingRow(addons);
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          const m = sql.match(/UPDATE membership_orders SET status = '(\w+)'/);
          if (m) {
            const o = orders.find((x) => x.id === call.binds[0] && (sql.includes("'pending'") ? x.status === "pending" : ["paid", "fulfilled"].includes(x.status)));
            if (o) o.status = m[1];
            return { success: true, meta: { changes: o ? 1 : 0 } };
          }
          if (sql.includes("INSERT INTO admin_events")) {
            events.push({ target: String(call.binds[2]), event: String(call.binds[4]), payload: String(call.binds[5]) });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 0 } };
        },
        async first() {
          if (sql.includes("membership_flexible_pricing")) return row;
          if (sql.includes("FROM membership_orders")) return orders.find((x) => x.id === call.binds[0]) ?? null;
          if (sql.includes("membership_entitlement_set")) {
            const rows = events.filter((e) => e.event === "membership_entitlement_set" && e.target === call.binds[0] && JSON.parse(e.payload).feature === call.binds[1]);
            const last = rows[rows.length - 1];
            return last ? { id: "ev", actor_id: "usr-a", target_user_id: last.target, workspace_id: "", event: last.event, payload: last.payload, created_at: Date.now() } : null;
          }
          return null;
        },
        async all() {
          const rows = events.filter((e) => e.event === "membership_entitlement_set" && e.target === call.binds[0]);
          const latest = new Map();
          for (const e of rows) latest.set(JSON.parse(e.payload).feature, e);
          return { results: [...latest.values()].map((e) => ({ id: "ev", actor_id: "usr-a", target_user_id: e.target, workspace_id: "", event: e.event, payload: e.payload, created_at: Date.now() })) };
        },
      };
    },
  };
  return { env: { DB } as never, orders, events };
}

describe("merchant shop/ads addon pricing + order gate + grant", () => {
  it("addon price leg admin-settable, defaults null, unknown addon refused", () => {
    const c = defaultFlexiblePricing() as any;
    expect(c.addon_monthly_cents).toEqual({ virtual_shop: null, virtual_ads: null });
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "owner", field: "addon:virtual_shop", price_cents: 2000, at: AT, reason: "开店定价" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect((r.config as any).addon_monthly_cents.virtual_shop).toBe(2000);
      expect(validateFlexiblePricingConfig(r.config).ok).toBe(true);
    }
    expect(adminSetPrice(c, { actor_is_admin: true, actor: "owner", field: "addon:gold", price_cents: 1, at: AT, reason: "x" }).ok).toBe(false);
  });
  it("grant core price gate + renewal extends", () => {
    const now = Date.UTC(2026, 11, 23);
    expect(planMerchantGrant({ sku: "virtual_ads", configuredMonthlyCents: null, nowMs: now }))
      .toEqual({ ok: false, reason: "price_pending_no_grant" });
    expect(planMerchantGrant({ sku: "virtual_buy", configuredMonthlyCents: 100, nowMs: now }).ok).toBe(false);
    const g: any = planMerchantGrant({ sku: "virtual_shop", configuredMonthlyCents: 2000, termMonths: 12, nowMs: now });
    expect(g.feature).toBe("virtual_shop");
    expect(g.expires_at).toBe(Date.UTC(2027, 11, 23));
  });
  it("place_order: price unset honest pending; priced still sellable=0 no fake sale", async () => {
    const unset = fakeEnv([]);
    const b1 = buildCockpitBackendsBatch10(unset.env)["membership-switch"]!;
    const r1: any = await b1.place_order("virtual_shop", { session: member });
    expect(r1.ok).toBe(false);
    expect(r1.code).toBe("ORDER_PRICE_PENDING");
    expect(r1.configured_monthly_cents).toBeNull();
    const priced = fakeEnv([["virtual_shop", 2000]]);
    const b2 = buildCockpitBackendsBatch10(priced.env)["membership-switch"]!;
    const r2: any = await b2.place_order("virtual_shop", { session: member });
    expect(r2.ok).toBe(false);
    expect(r2.code).toBe("ORDER_NOT_SELLABLE");
    expect(r2.configured_monthly_cents).toBe(2000);
    expect(r2.sellable).toBe(0);
  });
  it("paid fulfilment grants shop switch, repeat duplicate, refund revokes; ads stays off", async () => {
    const { env, orders, events } = fakeEnv([["virtual_shop", 2000]]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.payment_event("ord-s", "paid", 12, { session: admin });
    expect(r.ok).toBe(true);
    expect(r.status).toBe("fulfilled");
    expect(r.grant.feature).toBe("virtual_shop");
    expect(orders[0].status).toBe("fulfilled");
    const face: any = await b.virtual_shop_ads({ session: member });
    expect(face.shop.allowed).toBe(true);
    expect(face.ads.allowed).toBe(false);
    expect(face.buy.allowed).toBe(true);
    const dup: any = await b.payment_event("ord-s", "paid", 12, { session: admin });
    expect(dup.duplicate).toBe(true);
    expect(events.filter((e) => e.event === "membership_entitlement_set")).toHaveLength(1);
    const refund: any = await b.payment_event("ord-s", "refunded", undefined, { session: admin });
    expect(refund.entitlement_revoked).toBe(true);
    const after: any = await b.virtual_shop_ads({ session: member });
    expect(after.shop.allowed).toBe(false);
  });
  it("paid with price unset refuses, no grant, order pending", async () => {
    const { env, orders, events } = fakeEnv([["virtual_shop", 2000], ["virtual_shop", null]]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.payment_event("ord-s", "paid", undefined, { session: admin });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_PRICE_PENDING");
    expect(orders[0].status).toBe("pending");
    expect(events).toEqual([]);
  });
});
