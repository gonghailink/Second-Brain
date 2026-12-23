import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";

// place_order 落单写入: 订单表此前无人 INSERT, 设定价后仍只
// 拒绝不落单, 去重/过期/my_orders 全对着空表。设定价后须落
// 待付单 (pending, 30分钟过期), sellable=0 支付仍不开
// (purchasable=false, price=null); 未定价不落单; 二次下单
// 去重回既有单不重复落。
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

function pricedJson(cents: number): string {
  const r = adminSetTierValue(defaultTierConfig(), {
    actor_is_admin: true, actor: "usr-a",
    field: "entry:monthly_cents", value: cents,
    at: new Date().toISOString(), reason: "定价",
  });
  if (!r.ok) throw new Error(r.reason);
  return JSON.stringify(r.config);
}

type Order = Record<string, unknown>;
function fakeEnv(configJson: string | null) {
  const orders: Order[] = [];
  const events: Order[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          if (sql.includes("INSERT INTO membership_orders")) {
            const [id, user_id, feature_key, period, channel, sku,
              idempotency_key, created_at, expires_at,
              dupUser, dupSku, cutoff] = call.binds as any[];
            const dup = orders.some((o) => o.user_id === dupUser
              && o.sku === dupSku && o.status === "pending"
              && (o.created_at as number) > cutoff);
            if (dup) return { success: true, meta: { changes: 0 } };
            orders.push({ id, user_id, feature_key, period, channel,
              status: "pending", price_cents: null, sku, provider: "",
              idempotency_key, created_at, expires_at });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes("INSERT INTO admin_events")) {
            events.push({ id: call.binds[0], event: call.binds[4],
              payload: call.binds[5] });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("membership_tier_config")) {
            if (configJson === null) return null;
            return { config_json: configJson,
              version: JSON.parse(configJson).version,
              updated_at: Date.now() };
          }
          return null;
        },
        async all() {
          if (sql.includes("FROM membership_orders")) {
            const [userId, cutoff] = call.binds as any[];
            return { results: orders.filter((o) => o.user_id === userId
              && o.status === "pending"
              && (o.created_at as number) > cutoff) };
          }
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, orders, events };
}

describe("place_order 落单写入", () => {
  it("price set: lands pending order, sellable gate keeps payment closed", async () => {
    const f = fakeEnv(pricedJson(1200));
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const r: any = await b.place_order("tier:entry", { session: member });
    expect(r.ok).toBe(true);
    expect(r.status).toBe("pending");
    expect(r.order_id).toBeTruthy();
    expect(r.tier).toBe("entry");
    expect(r.configured_monthly_cents).toBe(1200);
    expect(r.sellable).toBe(0);
    expect(r.purchasable).toBe(false);
    expect(r.price).toBeNull();
    expect(f.orders).toHaveLength(1);
    expect(f.orders[0]).toMatchObject({
      id: r.order_id, user_id: "usr-m", sku: "tier:entry",
      status: "pending", price_cents: null, period: "month",
    });
    expect((f.orders[0].expires_at as number)
      - (f.orders[0].created_at as number)).toBe(30 * 60e3);
    expect(r.pending_expires_at).toBe(f.orders[0].expires_at);
    expect(f.events.some((e) => e.event === "membership_order_created"))
      .toBe(true);
  });

  it("second order dedups to existing pending, no second row", async () => {
    const f = fakeEnv(pricedJson(1200));
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const first: any = await b.place_order("tier:entry", { session: member });
    const second: any = await b.place_order("tier:entry", { session: member });
    expect(second.duplicate).toBe(true);
    expect(second.order_id).toBe(first.order_id);
    expect(f.orders).toHaveLength(1);
  });

  it("price unset: no order row", async () => {
    const f = fakeEnv(null);
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const r: any = await b.place_order("tier:entry", { session: member });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_PRICE_PENDING");
    expect(f.orders).toHaveLength(0);
  });
});
