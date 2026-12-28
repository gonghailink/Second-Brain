import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  PENDING_ORDER_TTL_MS,
} from "../../src/lib/cockpit-ui-backends-batch10";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

type Order = {
  id: unknown; user_id: string; feature_key: unknown; sku: unknown;
  status: unknown; created_at: unknown;
};

function fakeEnv(seed: Order[]) {
  const orders = seed.map((o) => ({ ...o }));
  const events: string[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          if (sql.startsWith("UPDATE membership_orders SET status = 'expired'")) {
            const o = orders.find(
              (x) => x.id === call.binds[0] && x.status === "pending");
            if (o) o.status = "expired";
            return { success: true, meta: { changes: o ? 1 : 0 } };
          }
          if (sql.includes("INSERT INTO admin_events")) {
            events.push(String(call.binds[4]));
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 0 } };
        },
        async first() {
          if (sql.includes("FROM membership_orders WHERE id = ?")) {
            return orders.find((x) => x.id === call.binds[0]) ?? null;
          }
          return null;
        },
        async all() {
          if (sql.includes("FROM membership_orders")) {
            // Honour the fresh-pending window binds when present.
            const fresh = sql.includes("status = 'pending'");
            const rows = orders.filter((x) =>
              (fresh
                ? x.user_id === call.binds[0] && x.status === "pending"
                  && typeof x.created_at === "number"
                  && x.created_at > Number(call.binds[1])
                  && x.created_at <= Number(call.binds[2])
                : x.user_id === call.binds[0]));
            return {
              results: rows.sort(
                (a, b) => Number(b.created_at) - Number(a.created_at)),
            };
          }
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, orders, events };
}

const base = (over: Partial<Order>): Order => ({
  id: "ord-ok", user_id: "usr-m", feature_key: "data_sale",
  sku: "data_sale", status: "pending", created_at: Date.now() - 60_000,
  ...over,
});

describe("pending order stored face (producer-shape rebuild)", () => {
  it("my_orders skips polluted rows whole, true row kept, no U+FFFD", async () => {
    const now = Date.now();
    const { env, events } = fakeEnv([
      base({ id: "ord-future", created_at: now + 365 * 86_400_000 }),
      base({ id: "ord-\ud800", created_at: now - 1_000 }),
      base({ id: "ord-badsku", sku: "x\ud800", feature_key: "x\ud800" }),
      base({ id: "ord-status", status: "paid_forever" }),
      base({ id: "ord-nan", created_at: Number.NaN }),
      base({ id: "ord-strtime", created_at: String(now - 1_000) }),
      base({ id: "o".repeat(200) }),
      // Stale but polluted: must not auto-expire or audit.
      base({
        id: "ord-stale-bad", sku: "y\ud800", feature_key: "y\ud800",
        created_at: now - PENDING_ORDER_TTL_MS - 60_000,
      }),
      base({ id: "ord-true", sku: "data_sale😀", feature_key: "data_sale" }),
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.my_orders(50, { session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.orders.map((o: any) => o.order_id)).toEqual(["ord-true"]);
    expect(r.orders[0].sku).toBe("data_sale😀");
    expect(r.orders[0].price).toBeNull();
    expect(r.auto_expired).toBe(0);
    expect(events).toEqual([]);
    expect(JSON.stringify(r)).not.toContain("�");
  });

  it("future-dated pending no longer blocks the package face", async () => {
    const now = Date.now();
    const future = fakeEnv([
      base({ id: "ord-future", created_at: now + 365 * 86_400_000 }),
    ]);
    const b1 = buildCockpitBackendsBatch10(future.env)["membership-switch"]!;
    const r1 = (await b1.package_area(50, { session: member })) as any;
    const pkg1 = r1.packages.find((p: any) => p.sku === "data_sale");
    expect(pkg1.has_pending).toBe(false);
    expect(pkg1.pending_order_id).toBeNull();

    const fresh = fakeEnv([base({ id: "ord-fresh" })]);
    const b2 = buildCockpitBackendsBatch10(fresh.env)["membership-switch"]!;
    const r2 = (await b2.package_area(50, { session: member })) as any;
    const pkg2 = r2.packages.find((p: any) => p.sku === "data_sale");
    expect(pkg2.has_pending).toBe(true);
    expect(pkg2.pending_order_id).toBe("ord-fresh");
  });

  it("cancel never echoes an unknown stored status raw", async () => {
    const { env } = fakeEnv([
      base({ id: "ord-weird", status: "x".repeat(500) }),
      base({ id: "ord-done", status: "fulfilled" }),
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const weird = (await b.cancel_order("ord-weird", { session: member })) as any;
    expect(weird.ok).toBe(false);
    expect(weird.reason).toBe("order_unknown");
    expect(weird.status).toBe("unknown");
    expect(JSON.stringify(weird)).not.toContain("x".repeat(50));
    const done = (await b.cancel_order("ord-done", { session: member })) as any;
    expect(done.reason).toBe("order_fulfilled");
    expect(done.price).toBeNull();
  });
});
