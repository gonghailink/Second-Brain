import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";

// 套餐页下单入口接 place_order: backend place_order only knew
// feature skus, tier cards carried no order sku and the button
// was dead-disabled — a tier order could never reach the gate.
// Tier sku = tier:<tier> (flexible-pricing leg naming). Price
// unset (monthly_cents null) rejects ORDER_PRICE_PENDING with
// no order row; admin-set price walks the order gate (owned /
// dedup) and lands a pending order row — sellable=0 keeps the
// real payment channel closed, price=null, purchasable=false.
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function pricedJson(cents: number): string {
  const r = adminSetTierValue(defaultTierConfig(), {
    actor_is_admin: true, actor: "usr-a",
    field: "entry:monthly_cents", value: cents,
    at: new Date().toISOString(), reason: "定价",
  });
  if (!r.ok) throw new Error(r.reason);
  return JSON.stringify(r.config);
}

function fakeEnv(configJson: string | null, grants: string[] = []) {
  const writes: string[] = [];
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
        async run() { writes.push(sql); return { success: true, meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("membership_tier_config")) {
            if (configJson === null) return null;
            let version: unknown = null;
            try { version = JSON.parse(configJson).version; } catch { /* corrupt */ }
            return { config_json: configJson, version, updated_at: Date.now() };
          }
          return events.find((e) => e.target_user_id === call.binds[0]
            && JSON.parse(e.payload).feature === call.binds[1]) ?? null;
        },
        async all() {
          if (sql.includes("membership_entitlement_set"))
            return { results: events.filter((e) => e.target_user_id === call.binds[0]) };
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, writes };
}

const backend = (configJson: string | null, grants: string[] = []) => {
  const f = fakeEnv(configJson, grants);
  return { b: buildCockpitBackendsBatch10(f.env)["membership-switch"]!, writes: f.writes };
};

describe("package page order entry -> place_order gate", () => {
  it("price unset: tier order rejected price_pending, no write, no order", async () => {
    const { b, writes } = backend(null);
    const r: any = await b.place_order("tier:entry", { session: member });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_PRICE_PENDING");
    expect(r.reason).toBe("price_null_not_purchasable");
    expect(r.tier).toBe("entry");
    expect(r.configured_monthly_cents).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.price).toBeNull();
    expect(r.order_id).toBeNull();
    expect(writes).toHaveLength(0);
  });

  it("price set: lands pending order, sellable=0 keeps payment closed", async () => {
    const { b, writes } = backend(pricedJson(1200));
    const r: any = await b.place_order("tier:entry", { session: member });
    expect(r.ok).toBe(true);
    expect(r.code).toBe("ORDER_PENDING_CREATED");
    expect(r.status).toBe("pending");
    expect(r.tier).toBe("entry");
    expect(r.configured_monthly_cents).toBe(1200);
    expect(r.sellable).toBe(0);
    expect(r.purchasable).toBe(false);
    expect(r.price).toBeNull();
    expect(r.order_id).toBeTruthy();
    expect(writes.some((w) => w.includes("INSERT INTO membership_orders"))).toBe(true);
  });

  it("already at/above tier rejected already_owned even when priced; free/unknown tier sku rejected", async () => {
    const { b, writes } = backend(pricedJson(1200), ["iot_connect"]);
    const owned: any = await b.place_order("tier:entry", { session: member });
    expect(owned.code).toBe("ORDER_ALREADY_OWNED");
    const free: any = await b.place_order("tier:free", { session: member });
    expect(free.code).toBe("ORDER_NOT_SELLABLE");
    const unk: any = await b.place_order("tier:nope", { session: member });
    expect(unk.code).toBe("ORDER_UNKNOWN_SKU");
    expect(writes).toHaveLength(0);
  });

  it("corrupt tier config fails closed, never invents a price", async () => {
    const { b, writes } = backend("{not json");
    const r: any = await b.place_order("tier:medium", { session: member });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_CONFIG_INVALID");
    expect(r.configured_monthly_cents).toBeNull();
    expect(r.order_id).toBeNull();
    expect(writes).toHaveLength(0);
  });

  it("prototype term never lands an order; real term still walks", async () => {
    for (const term of ["toString", "constructor", "__proto__", "hasOwnProperty"]) {
      const { b, writes } = backend(pricedJson(1200));
      const r: any = await b.place_order("tier:entry", term, { session: member });
      expect(r.ok).toBe(false);
      expect(r.code).toBe("ORDER_TERM_INVALID");
      expect(r.reason).toBe("term_invalid");
      expect(r.order_id).toBeNull();
      expect(r.sellable).toBe(0);
      expect(writes).toHaveLength(0);
    }
    const { b } = backend(pricedJson(1200));
    const annual: any = await b.place_order("tier:entry", "annual", { session: member });
    expect(annual.ok).toBe(true);
    expect(annual.term).toBe("annual");
    expect(annual.months_granted).toBe(12);
    expect(Number.isFinite(annual.term_due_cents)).toBe(true);
    expect(annual.sellable).toBe(0);
  });

  it("cards carry order_sku and frontend button wires place_order", async () => {
    const { b } = backend(null);
    const page: any = await b.package_page({ session: member });
    expect(page.cards.map((c: any) => c.order_sku)).toEqual(
      [null, "tier:entry", "tier:medium", "tier:advanced"]);
    const js = readFileSync("public/js/membership-package-page.js", "utf8");
    expect(js).toContain("data-order-sku");
    expect(js).toContain('method: "place_order"');
    // tampered order_sku fails frontend validation closed
    const client = require("../../public/js/membership-package-page.js");
    const bad = JSON.parse(JSON.stringify(page));
    bad.cards[1].order_sku = "tier:advanced";
    expect(() => client.validatePackagePage(bad)).toThrow();
    expect(() => client.validatePackagePage(page)).not.toThrow();
    expect(client.renderPackagePage(page)).toContain('data-order-sku="tier:entry"');
  });
});
