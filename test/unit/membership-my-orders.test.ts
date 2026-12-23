import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  PENDING_ORDER_TTL_MS,
} from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

type Order = {
  id: string; user_id: string; feature_key: string; sku: string;
  status: string; created_at: number;
  provider_order_id?: string; idempotency_key?: string;
};

function fakeEnv(seed: Order[]) {
  const orders = seed.map((o) => ({ ...o }));
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() { return { success: true, meta: { changes: 0 } }; },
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
  return { env: { DB } as never, orders };
}

const ord = (id: string, user: string, status: string, ageMs: number): Order => ({
  id, user_id: user, feature_key: "data_sale", sku: "data_sale",
  status, created_at: Date.now() - ageMs,
  provider_order_id: "prov-secret-ref", idempotency_key: "idem-secret",
});

describe("membership my_orders face (public membership gap)", () => {
  it("whitelist admits my_orders", () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("my_orders");
  });

  it("member sees only own orders, newest first, no provider refs leak", async () => {
    const { env } = fakeEnv([
      ord("ord-old", "usr-m", "cancelled", 60_000),
      ord("ord-new", "usr-m", "pending", 1_000),
      ord("ord-other", "usr-o", "pending", 500),
    ]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.my_orders(50, { session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.orders.map((o: any) => o.order_id)).toEqual(["ord-new", "ord-old"]);
    expect(r.orders[0].pending_expires_at).toBe(
      r.orders[0].created_at + PENDING_ORDER_TTL_MS,
    );
    expect(r.orders[1].pending_expires_at).toBeNull();
    expect(r.orders[0].price).toBeNull();
    expect(JSON.stringify(r)).not.toContain("prov-secret-ref");
    expect(JSON.stringify(r)).not.toContain("idem-secret");
  });

  it("member cannot read another user's orders; admin can", async () => {
    const { env } = fakeEnv([ord("ord-o", "usr-o", "pending", 1_000)]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const denied = (await b.my_orders(50, "usr-o", { session: member })) as any;
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe("cannot_read_other_user");
    const allowed = (await b.my_orders(50, "usr-o", { session: admin })) as any;
    expect(allowed.ok).toBe(true);
    expect(allowed.orders).toHaveLength(1);
    expect(allowed.scope).toBe("admin_panel");
  });

  it("limit clamps to 200 and defaults sanely", async () => {
    const seed = Array.from({ length: 5 }, (_, i) =>
      ord(`ord-${i}`, "usr-m", "expired", i * 1000));
    const { env } = fakeEnv(seed);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.my_orders(9999, { session: member })) as any;
    expect(r.limit).toBe(200);
    expect(r.orders).toHaveLength(5);
    const r2 = (await b.my_orders("junk", { session: member })) as any;
    expect(r2.limit).toBe(50);
  });
});
