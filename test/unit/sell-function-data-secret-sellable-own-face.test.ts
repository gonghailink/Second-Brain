import { describe, expect, it } from "vitest";
import { planSellFunctionDataSecret } from "../../src/lib/sell-function-data-secret-core";
// @ts-expect-error plain JS client without types
import client from "../../public/js/membership-sell-function-data-secret.js";

describe("sell-function data-secret sellable own face", () => {
  it("root and every tier carry sellable=0; clean admin/entitlement still work", () => {
    const r = planSellFunctionDataSecret({ entitlements: { data_interface: true } });
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.current.can_access_our_data).toBe(true);
    for (const t of r.tiers) {
      expect(t.sellable).toBe(0);
      expect(t.price).toBeNull();
      expect(t.purchasable).toBe(false);
    }
    expect(planSellFunctionDataSecret({ admin: true }).current.can_access_our_data).toBe(true);
    expect(planSellFunctionDataSecret({}).current.can_access_our_data).toBe(false);
  });

  it("inherited admin/entitlement read absent; accessor/hidden named fail-closed, getter zero calls", () => {
    const inherited = Object.create({ admin: true, entitlements: { data_interface: true } });
    expect(planSellFunctionDataSecret(inherited).current.can_access_our_data).toBe(false);
    const inheritedDi = { entitlements: Object.create({ data_interface: true }) };
    expect(planSellFunctionDataSecret(inheritedDi).current.can_access_our_data).toBe(false);

    let calls = 0;
    const accessor = {};
    Object.defineProperty(accessor, "admin", {
      enumerable: true,
      get() { calls++; return true; },
    });
    expect(() => planSellFunctionDataSecret(accessor as never)).toThrow("bad_entitlement");
    expect(calls).toBe(0);

    const accessorDi = { entitlements: {} };
    Object.defineProperty(accessorDi.entitlements, "data_interface", {
      enumerable: true,
      get() { calls++; return true; },
    });
    expect(() => planSellFunctionDataSecret(accessorDi as never)).toThrow("bad_entitlement");
    expect(calls).toBe(0);

    const hidden = {};
    Object.defineProperty(hidden, "admin", { enumerable: false, value: true });
    expect(() => planSellFunctionDataSecret(hidden as never)).toThrow("bad_entitlement");
    expect(() => planSellFunctionDataSecret({ admin: "yes" as never })).toThrow("bad_entitlement");
  });

  it("frontend validator rejects flipped or missing sellable", () => {
    const good = planSellFunctionDataSecret({}) as unknown as Record<string, unknown>;
    expect(() => client.validateSellFunctionDataSecret(structuredClone(good))).not.toThrow();
    const flipped = structuredClone(good) as { sellable: unknown };
    flipped.sellable = 1;
    expect(() => client.validateSellFunctionDataSecret(flipped)).toThrow();
    const tierFlipped = structuredClone(good) as { tiers: { sellable: unknown }[] };
    tierFlipped.tiers[2]!.sellable = true;
    expect(() => client.validateSellFunctionDataSecret(tierFlipped)).toThrow();
    const missing = structuredClone(good) as Record<string, unknown>;
    delete missing.sellable;
    expect(() => client.validateSellFunctionDataSecret(missing)).toThrow();
  });
});
