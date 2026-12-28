import { describe, expect, it } from "vitest";
import { planSellFunctionDataSecret } from "../../src/lib/sell-function-data-secret-core";

describe("sell-function data-secret sellable hard gate", () => {
  it("top face and every tier carry sellable=0 with price=null", () => {
    const r = planSellFunctionDataSecret({});
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.tiers).toHaveLength(3);
    for (const t of r.tiers) {
      expect(t.sellable).toBe(0);
      expect(t.price).toBeNull();
      expect(t.purchasable).toBe(false);
    }
  });

  it("caller sellable claim cannot flip the gate, admin/entitlement included", () => {
    const claimed = planSellFunctionDataSecret({
      admin: true,
      entitlements: { data_interface: true },
      sellable: 1,
    } as never);
    expect(claimed.sellable).toBe(0);
    for (const t of claimed.tiers) expect(t.sellable).toBe(0);
    expect(claimed.current.can_access_our_data).toBe(true);
  });
});
