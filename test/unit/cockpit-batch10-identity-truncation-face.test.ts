import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };
const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };
const ORDER128 = "o".repeat(128);
const USER128 = "u".repeat(128);

function fakeEnv() {
  const inserts: unknown[][] = [];
  const updates: unknown[][] = [];
  const db = {
    prepare(sql: string) {
      const stmt = {
        bind(...binds: unknown[]) {
          return {
            async all() {
              if (sql.includes("membership_entitlement_set")) {
                return { results: ["iot_connect", "virtual_shop"].map((f) => ({
                  id: `e-${f}`, actor_id: "admin", target_user_id: binds[0],
                  workspace_id: "", event: "membership_entitlement_set",
                  payload: JSON.stringify({ feature: f, action: "grant" }),
                  created_at: 1,
                })) };
              }
              if (sql.includes("FROM membership_orders")) {
                return { results: binds[0] === USER128 ? [{
                  id: "ord-u", user_id: USER128, feature_key: "data_sale",
                  sku: "data_sale", status: "cancelled",
                  created_at: Date.now() - 1000,
                }] : [] };
              }
              return { results: [] };
            },
            async first() {
              if (sql.includes("FROM membership_orders") && binds[0] === ORDER128) {
                return {
                  id: ORDER128, user_id: "usr-m", feature_key: "data_sale",
                  sku: "data_sale", status: "pending",
                  created_at: Date.now() - 1000, price_cents: 100,
                };
              }
              return null;
            },
            async run() {
              if (sql.startsWith("UPDATE")) updates.push(binds);
              else inserts.push(binds);
              return { success: true, meta: { changes: 1 } };
            },
          };
        },
        first: () => stmt.bind().first(),
        all: () => stmt.bind().all(),
        run: () => stmt.bind().run(),
      };
      return stmt;
    },
  };
  return { env: { DB: db } as never, inserts, updates };
}

describe("cockpit batch10 identity truncation face", () => {
  it("overlong shop/device/source/write-key ids refuse, never prefix-collide or land truncated", async () => {
    const { env, inserts } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]! as any;
    const long = "d".repeat(80) + "x";
    expect(await b.open_shop(long, member))
      .toMatchObject({ ok: false, reason: "invalid_shop_id", price: null });
    expect(await b.place_ad(long, member))
      .toMatchObject({ ok: false, reason: "invalid_ad_id", price: null });
    expect(await b.connect_device(long, member))
      .toMatchObject({ ok: false, reason: "invalid_device_id", price: null });
    expect(await b.select_data_source(long, "own", member))
      .toMatchObject({ ok: false, reason: "invalid_source_id", price: null });
    expect(await b.storage_write(1024, long, member))
      .toMatchObject({ ok: false, reason: "invalid_write_key", price: null });
    expect(await b.connect_device("dev\ud800", member))
      .toMatchObject({ ok: false, reason: "invalid_device_id", price: null });
    expect(inserts).toHaveLength(0);
    // Boundary: exactly-80 device id still connects and lands whole.
    const dev80 = "d".repeat(80);
    expect(await b.connect_device(dev80, member))
      .toMatchObject({ ok: true, device_id: dev80, price: null });
    expect(inserts).toHaveLength(1);
  });

  it("129-char order id never truncates onto the 128-char order; named my_orders target never truncates or falls back", async () => {
    const { env, inserts, updates } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]! as any;
    const longOrder = ORDER128 + "x";
    expect(await b.cancel_order(longOrder, member))
      .toMatchObject({ ok: false, reason: "order_not_found", price: null });
    expect(await b.referral_commission(longOrder, member))
      .toMatchObject({ ok: false, reason: "order_not_found", price: null });
    expect(await b.payment_event(longOrder, "paid", admin))
      .toMatchObject({ ok: false, reason: "order_not_found", price: null });
    expect(updates).toHaveLength(0);
    expect(inserts).toHaveLength(0);
    // Admin naming a 129-char target whose prefix is a real user:
    // refused, not read as that user; malformed named target is
    // not silently replaced by self either.
    expect(await b.my_orders(50, USER128 + "x", admin))
      .toMatchObject({ ok: false, reason: "invalid_target", price: null });
    expect(await b.my_orders(50, "usr\ud800", admin))
      .toMatchObject({ ok: false, reason: "invalid_target", price: null });
    // In-bound: admin reads the exact 128-char user; member cancel
    // of the exact order still works.
    const read = await b.my_orders(50, USER128, admin);
    expect(read.ok).toBe(true);
    expect(read.orders.map((o: any) => o.order_id)).toEqual(["ord-u"]);
    expect(await b.cancel_order(ORDER128, member))
      .toMatchObject({ ok: true, order_id: ORDER128, status: "cancelled", price: null });
    expect(updates).toHaveLength(1);
  });
});
