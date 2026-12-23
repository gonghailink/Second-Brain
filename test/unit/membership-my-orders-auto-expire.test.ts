import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  PENDING_ORDER_TTL_MS,
} from "../../src/lib/cockpit-ui-backends-batch10";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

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
        async first() { return null; },
        async all() {
          if (sql.includes("FROM membership_orders")) {
            const limit = Number(call.binds[call.binds.length - 1]);
            return {
              results: orders
                .filter((x) => x.user_id === call.binds[0])
                .sort((a, b) => b.created_at - a.created_at)
                .slice(0, limit),
            };
          }
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, orders, events };
}

const ord = (id: string, user: string, ageMs: number): Order => ({
  id, user_id: user, feature_key: "data_sale", sku: "data_sale",
  status: "pending", created_at: Date.now() - ageMs,
});

describe("my_orders auto-expire stale pending (过期自动具名)", () => {
  it("stale own pending expires on read with audit; fresh stays; other user untouched", async () => {
    const { env, orders, events } = fakeEnv([
      ord("ord-stale", "usr-m", PENDING_ORDER_TTL_MS + 60_000),
      ord("ord-fresh", "usr-m", 60_000),
      ord("ord-other-stale", "usr-o", PENDING_ORDER_TTL_MS + 60_000),
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.my_orders(50, { session: member })) as any;
    expect(r.ok).toBe(true);
    const byId = Object.fromEntries(r.orders.map((o: any) => [o.order_id, o]));
    expect(byId["ord-stale"].status).toBe("expired");
    expect(byId["ord-stale"].pending_expires_at).toBeNull();
    expect(byId["ord-stale"].price).toBeNull();
    expect(byId["ord-fresh"].status).toBe("pending");
    expect(byId["ord-fresh"].pending_expires_at).toBe(
      byId["ord-fresh"].created_at + PENDING_ORDER_TTL_MS,
    );
    expect(orders.find((o) => o.id === "ord-stale")!.status).toBe("expired");
    expect(orders.find((o) => o.id === "ord-other-stale")!.status).toBe("pending");
    expect(events.map((e) => e.event)).toEqual(["membership_order_expired"]);
    expect(r.auto_expired).toBe(1);
    // Idempotent: second read expires nothing more, no extra audit.
    const again = (await b.my_orders(50, { session: member })) as any;
    expect(again.auto_expired).toBe(0);
    expect(events).toHaveLength(1);
  });
});
