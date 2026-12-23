import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  PENDING_ORDER_TTL_MS,
} from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const other = { userId: "usr-o", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

type Order = {
  id: string; user_id: string; feature_key: string; sku: string;
  status: string; created_at: number;
};

function fakeEnv(seed: Order[]) {
  const orders = seed.map((o) => ({ ...o }));
  const events: { event: string; payload: string }[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          if (sql.startsWith("UPDATE membership_orders SET status = 'expired'")) {
            const o = orders.find((x) => x.id === call.binds[0] && x.status === "pending");
            if (o) o.status = "expired";
            return { success: true, meta: { changes: o ? 1 : 0 } };
          }
          if (sql.includes("INSERT INTO admin_events")) {
            events.push({ event: String(call.binds[4]), payload: String(call.binds[5]) });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 0 } };
        },
        async first() {
          if (sql.includes("FROM membership_orders"))
            return orders.find((x) => x.id === call.binds[0]) ?? null;
          return null;
        },
        async all() {
          if (sql.includes("FROM membership_orders"))
            return {
              results: orders.filter(
                (x) => x.user_id === call.binds[0] && x.status === "pending"
                  && x.created_at > Number(call.binds[1]),
              ),
            };
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, orders, events };
}

const pending = (id: string, user = "usr-m", ageMs = 0, sku = "data_sale"): Order => ({
  id, user_id: user, feature_key: sku, sku,
  status: "pending", created_at: Date.now() - ageMs,
});

describe("membership dedup + late-callback faces (docs skeleton into mother)", () => {
  it("whitelist admits payment_event", () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("payment_event");
  });

  it("dedup: fresh pending same sku returns existing order, no new order", async () => {
    const { env, orders, events } = fakeEnv([pending("ord-1")]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.place_order("data_sale", { session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.duplicate).toBe(true);
    expect(r.duplicate_reason).toBe("pending_exists");
    expect(r.code).toBe("ORDER_PENDING_EXISTS");
    expect(r.message).toBe("已有待支付订单，不重复下单");
    expect(r.order_id).toBe("ord-1");
    expect(r.pending_expires_at).toBeGreaterThan(Date.now());
    expect(r.price).toBeNull();
    expect(orders).toHaveLength(1);
    expect(events).toHaveLength(0);
  });

  it("dedup: stale/other-user/other-sku pending does not block (price gate)", async () => {
    const { env } = fakeEnv([
      pending("ord-stale", "usr-m", PENDING_ORDER_TTL_MS + 1000),
      pending("ord-other", "usr-o"),
      pending("ord-sku", "usr-m", 0, "matrix_social"),
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.place_order("data_sale", { session: member })) as any;
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_PRICE_PENDING");
    const byOther = (await b.place_order("matrix_social", { session: other })) as any;
    expect(byOther.code).toBe("ORDER_PRICE_PENDING");
  });

  it("dedup: package_area marks has_pending row, others untouched", async () => {
    const { env } = fakeEnv([pending("ord-1")]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.package_area({ session: member })) as any;
    const row = r.packages.find((p: any) => p.sku === "data_sale");
    expect(row.has_pending).toBe(true);
    expect(row.pending_order_id).toBe("ord-1");
    expect(row.pending_expires_at).toBeGreaterThan(Date.now());
    expect(row.state).toBe("pending");
    expect(row.order_block_code).toBe("ORDER_PENDING_EXISTS");
    const clean = r.packages.find((p: any) => p.sku === "matrix_social");
    expect(clean.has_pending).toBe(false);
    expect(clean.pending_order_id).toBeNull();
    expect(clean.state).toBe("price_pending");
  });

  it("late callback: stale pending paid expires on spot, audit, no entitlement", async () => {
    const { env, orders, events } = fakeEnv([
      pending("ord-late", "usr-m", PENDING_ORDER_TTL_MS + 1000),
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.payment_event("ord-late", "paid", { session: admin })) as any;
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("order_expired");
    expect(r.code).toBe("ORDER_EXPIRED");
    expect(r.message).toBe("订单已过期，迟到支付不履约，请重新下单");
    expect(r.status).toBe("expired");
    expect(r.pending_expires_at).toBeLessThanOrEqual(Date.now());
    expect(r.price).toBeNull();
    expect(orders[0]!.status).toBe("expired");
    expect(events).toHaveLength(1);
    expect(events[0]!.event).toBe("membership_order_expired");
    expect(JSON.parse(events[0]!.payload).late_payment_event).toBe(true);
    const again = (await b.payment_event("ord-late", "paid", { session: admin })) as any;
    expect(again.ok).toBe(false);
    expect(again.code).toBe("ORDER_EXPIRED");
    expect(events).toHaveLength(1);
  });

  it("late callback: fresh pending paid refused payment_not_open, order untouched", async () => {
    const { env, orders, events } = fakeEnv([
      pending("ord-fresh", "usr-m", PENDING_ORDER_TTL_MS - 1000),
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.payment_event("ord-fresh", "paid", { session: admin })) as any;
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_PAYMENT_NOT_OPEN");
    expect(r.price).toBeNull();
    expect(orders[0]!.status).toBe("pending");
    expect(events).toHaveLength(0);
  });

  it("payment_event guards: member admin_only no touch, junk/missing/refunded refused", async () => {
    const { env, orders, events } = fakeEnv([
      pending("ord-late", "usr-m", PENDING_ORDER_TTL_MS + 1000),
      { ...pending("ord-exp"), status: "expired" },
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const denied = (await b.payment_event("ord-late", "paid", { session: member })) as any;
    expect(denied.reason).toBe("admin_only");
    expect(orders[0]!.status).toBe("pending");
    const missing = (await b.payment_event("no-such", "paid", { session: admin })) as any;
    expect(missing.code).toBe("ORDER_NOT_FOUND");
    const junk = (await b.payment_event("ord-late", "bogus", { session: admin })) as any;
    expect(junk.ok).toBe(false);
    expect(orders[0]!.status).toBe("pending");
    const refund = (await b.payment_event("ord-exp", "refunded", { session: admin })) as any;
    expect(refund.ok).toBe(false);
    expect(orders[1]!.status).toBe("expired");
    expect(events).toHaveLength(0);
  });
});
