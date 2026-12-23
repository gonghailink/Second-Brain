import { readFileSync } from "node:fs";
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
          if (sql.startsWith("UPDATE membership_orders SET status = 'cancelled'")) {
            const o = orders.find((x) => x.id === call.binds[0] && x.status === "pending");
            if (o) o.status = "cancelled";
            return { success: true, meta: { changes: o ? 1 : 0 } };
          }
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
              results: orders
                .filter((x) => x.status === "pending" && x.created_at <= Number(call.binds[0]))
                .sort((a, b) => a.created_at - b.created_at),
            };
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, orders, events };
}

const pending = (id: string, user = "usr-m", ageMs = 0): Order => ({
  id, user_id: user, feature_key: "data_sale", sku: "data_sale",
  status: "pending", created_at: Date.now() - ageMs,
});

describe("membership order table + cancel/expire faces (docs skeleton into mother)", () => {
  it("whitelist admits cancel/expire; DDL dual-registered price CHECK NULL", () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("cancel_order");
    expect(UI_WHITELIST["membership-switch"]).toContain("expire_stale_pending_orders");
    const init = readFileSync(new URL("../../src/db/init.ts", import.meta.url), "utf8");
    const schema = readFileSync(new URL("../../db/schema.sql", import.meta.url), "utf8");
    for (const src of [init, schema]) {
      expect(src).toContain("CREATE TABLE IF NOT EXISTS membership_orders");
      expect(src).toContain("price_cents INTEGER CHECK (price_cents IS NULL)");
      expect(src).toContain("idx_orders_user");
      expect(src).toContain("idx_orders_idempotency");
    }
    expect(PENDING_ORDER_TTL_MS).toBe(30 * 60e3);
  });

  it("member cancels own pending, audit written, repeat is idempotent", async () => {
    const { env, orders, events } = fakeEnv([pending("ord-1")]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.cancel_order("ord-1", { session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.status).toBe("cancelled");
    expect(r.price).toBeNull();
    expect(orders[0]!.status).toBe("cancelled");
    expect(events.map((e) => e.event)).toEqual(["membership_order_cancelled"]);
    const again = (await b.cancel_order("ord-1", { session: member })) as any;
    expect(again.ok).toBe(true);
    expect(again.duplicate).toBe(true);
    expect(events).toHaveLength(1);
  });

  it("other-user and missing orders share ORDER_NOT_FOUND, no write", async () => {
    const { env, orders, events } = fakeEnv([pending("ord-1")]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const byOther = (await b.cancel_order("ord-1", { session: other })) as any;
    const missing = (await b.cancel_order("no-such", { session: member })) as any;
    const junk = (await b.cancel_order(123, { session: member })) as any;
    for (const r of [byOther, missing, junk]) {
      expect(r.ok).toBe(false);
      expect(r.code).toBe("ORDER_NOT_FOUND");
    }
    expect(orders[0]!.status).toBe("pending");
    expect(events).toHaveLength(0);
  });

  it("fulfilled/expired orders not cancellable; admin cancels any pending", async () => {
    const { env, orders } = fakeEnv([
      { ...pending("ord-f"), status: "fulfilled" },
      { ...pending("ord-e"), status: "expired" },
      pending("ord-2", "usr-o"),
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    for (const id of ["ord-f", "ord-e"]) {
      const r = (await b.cancel_order(id, { session: member })) as any;
      expect(r.ok).toBe(false);
      expect(r.code).toBe("ORDER_NOT_CANCELLABLE");
    }
    const adm = (await b.cancel_order("ord-2", { session: admin })) as any;
    expect(adm.ok).toBe(true);
    expect(orders.find((o) => o.id === "ord-2")!.status).toBe("cancelled");
  });

  it("expire sweep: stale pending only, audit each, re-sweep 0, member refused", async () => {
    const { env, orders, events } = fakeEnv([
      pending("ord-stale", "usr-m", PENDING_ORDER_TTL_MS + 1000),
      pending("ord-fresh", "usr-m", 1000),
      { ...pending("ord-done", "usr-m", PENDING_ORDER_TTL_MS + 1000), status: "fulfilled" },
      { ...pending("ord-cx", "usr-m", PENDING_ORDER_TTL_MS + 1000), status: "cancelled" },
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const denied = (await b.expire_stale_pending_orders({ session: member })) as any;
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe("admin_only");
    const badNow = (await b.expire_stale_pending_orders("now", { session: admin })) as any;
    expect(badNow.reason).toBe("invalid_now");
    const r = (await b.expire_stale_pending_orders({ session: admin })) as any;
    expect(r.ok).toBe(true);
    expect(r.expired).toBe(1);
    expect(r.order_ids).toEqual(["ord-stale"]);
    expect(r.price).toBeNull();
    expect(orders.find((o) => o.id === "ord-stale")!.status).toBe("expired");
    expect(orders.find((o) => o.id === "ord-fresh")!.status).toBe("pending");
    expect(orders.find((o) => o.id === "ord-done")!.status).toBe("fulfilled");
    expect(events.map((e) => e.event)).toEqual(["membership_order_expired"]);
    const again = (await b.expire_stale_pending_orders({ session: admin })) as any;
    expect(again.expired).toBe(0);
    const lateCancel = (await b.cancel_order("ord-stale", { session: member })) as any;
    expect(lateCancel.code).toBe("ORDER_NOT_CANCELLABLE");
  });
});
