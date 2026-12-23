import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

type Order = {
  id: string; user_id: string; feature_key: string; sku: string;
  status: string; created_at: number;
};

function fakeEnv(seed: Order[]) {
  const orders = seed.map((o) => ({ ...o }));
  const events: { event: string; payload: string; target: string }[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          if (sql.startsWith("UPDATE membership_orders SET status = 'refunded'")) {
            const o = orders.find(
              (x) => x.id === call.binds[0]
                && (x.status === "paid" || x.status === "fulfilled"),
            );
            if (o) o.status = "refunded";
            return { success: true, meta: { changes: o ? 1 : 0 } };
          }
          if (sql.includes("INSERT INTO admin_events")) {
            events.push({
              target: String(call.binds[1]),
              event: String(call.binds[4]),
              payload: String(call.binds[5]),
            });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 0 } };
        },
        async first() {
          if (sql.includes("FROM membership_orders"))
            return orders.find((x) => x.id === call.binds[0]) ?? null;
          if (sql.includes("membership_entitlement_set")) {
            const feature = String(call.binds[1]);
            const rows = events.filter(
              (e) => e.event === "membership_entitlement_set"
                && e.target === call.binds[0]
                && JSON.parse(e.payload).feature === feature,
            );
            const last = rows[rows.length - 1];
            return last
              ? { id: "ev", actor_id: "usr-a", target_user_id: last.target, workspace_id: "", event: last.event, payload: last.payload, created_at: Date.now() }
              : null;
          }
          return null;
        },
        async all() { return { results: [] }; },
      };
    },
  };
  return { env: { DB } as never, orders, events };
}

const order = (id: string, status: string, sku = "data_sale"): Order => ({
  id, user_id: "usr-m", feature_key: sku, sku, status,
  created_at: Date.now() - 1000,
});

describe("membership refund fulfilment skeleton (price=null)", () => {
  it("fulfilled refund: status refunded, entitlement revoked, audit, can_use off", async () => {
    const { env, orders, events } = fakeEnv([order("ord-f", "fulfilled")]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.payment_event("ord-f", "refunded", { session: admin })) as any;
    expect(r.ok).toBe(true);
    expect(r.duplicate).toBe(false);
    expect(r.status).toBe("refunded");
    expect(r.entitlement_revoked).toBe(true);
    expect(r.price).toBeNull();
    expect(orders[0]!.status).toBe("refunded");
    expect(events.map((e) => e.event)).toEqual([
      "membership_entitlement_set",
      "membership_order_refunded",
    ]);
    const revoke = JSON.parse(events[0]!.payload);
    expect(revoke.action).toBe("revoke");
    expect(revoke.feature).toBe("data_sale");
    expect(revoke.source).toBe("refund");
    const verdict = (await b.can_use("data_sale", { session: member })) as any;
    expect(verdict.allowed).toBe(false);
  });

  it("paid refund works; repeat refunded callback idempotent, no second audit", async () => {
    const { env, orders, events } = fakeEnv([order("ord-p", "paid")]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.payment_event("ord-p", "refunded", { session: admin })) as any;
    expect(r.ok).toBe(true);
    expect(orders[0]!.status).toBe("refunded");
    const again = (await b.payment_event("ord-p", "refunded", { session: admin })) as any;
    expect(again.ok).toBe(true);
    expect(again.duplicate).toBe(true);
    expect(events).toHaveLength(2);
  });

  it("pending/cancelled/expired refuse refund, zero writes", async () => {
    const { env, orders, events } = fakeEnv([
      order("ord-pend", "pending"),
      order("ord-can", "cancelled"),
      order("ord-exp", "expired"),
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    for (const id of ["ord-pend", "ord-can", "ord-exp"]) {
      const r = (await b.payment_event(id, "refunded", { session: admin })) as any;
      expect(r.ok).toBe(false);
      expect(r.code).toBe("ORDER_NOT_REFUNDABLE");
      expect(r.price).toBeNull();
    }
    expect(orders.map((o) => o.status)).toEqual(["pending", "cancelled", "expired"]);
    expect(events).toHaveLength(0);
  });

  it("member refund callback admin_only, order untouched", async () => {
    const { env, orders, events } = fakeEnv([order("ord-f", "fulfilled")]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.payment_event("ord-f", "refunded", { session: member })) as any;
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("admin_only");
    expect(orders[0]!.status).toBe("fulfilled");
    expect(events).toHaveLength(0);
  });
});
