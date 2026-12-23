import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv(grants: string[] = []) {
  const writes: unknown[] = [];
  const events = grants.map((feature, i) => ({
    id: `ev-${i}`, actor_id: "usr-a", target_user_id: "usr-m", workspace_id: "",
    event: "membership_entitlement_set",
    payload: JSON.stringify({ feature, action: "grant", expires_at: null }),
    created_at: Date.now(),
  }));
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() { writes.push(sql); return { success: true }; },
        async first() {
          return events.find((e) => e.target_user_id === call.binds[0]
            && JSON.parse(e.payload).feature === call.binds[1]) ?? null;
        },
        async all() {
          if (sql.includes("event = 'membership_entitlement_set'"))
            return { results: events.filter((e) => e.target_user_id === call.binds[0]) };
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, writes };
}

describe("membership place_order backend gate (docs skeleton into mother)", () => {
  it("whitelist admits place_order on membership-switch", () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("place_order");
  });

  it("price=null: member order rejected price_pending, no write, no order", async () => {
    const { env, writes } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.place_order("data_sale", { session: member })) as any;
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_PRICE_PENDING");
    expect(r.reason).toBe("price_null_not_purchasable");
    expect(r.purchasable).toBe(false);
    expect(r.price).toBeNull();
    expect(r.order_id ?? null).toBeNull();
    expect(writes).toHaveLength(0);
  });

  it("unknown sku and bundle sku rejected with docs codes, no write", async () => {
    const { env, writes } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const unk = (await b.place_order("nope", { session: member })) as any;
    expect(unk.code).toBe("ORDER_UNKNOWN_SKU");
    const bundle = (await b.place_order("bundle_data_semantic", { session: member })) as any;
    expect(bundle.code).toBe("ORDER_NOT_SELLABLE");
    expect(bundle.reason).toBe("sellable_off");
    const basic = (await b.place_order("chart_basic", { session: member })) as any;
    expect(basic.code).toBe("ORDER_NOT_SELLABLE");
    expect(writes).toHaveLength(0);
  });

  it("already owned member rejected already_owned; admin direct-through still price_pending", async () => {
    const { env, writes } = fakeEnv(["matrix_social"]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const owned = (await b.place_order("matrix_social", { session: member })) as any;
    expect(owned.code).toBe("ORDER_ALREADY_OWNED");
    const adm = (await b.place_order("matrix_social", { session: admin })) as any;
    expect(adm.code).toBe("ORDER_PRICE_PENDING");
    expect(writes).toHaveLength(0);
  });

  it("junk sku types rejected unknown without D1 write", async () => {
    const { env, writes } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    for (const junk of [123, null, { sku: "data_sale" }, ["data_sale"]]) {
      const r = (await b.place_order(junk, { session: member })) as any;
      expect(r.ok).toBe(false);
      expect(r.code).toBe("ORDER_UNKNOWN_SKU");
    }
    expect(writes).toHaveLength(0);
  });
});
