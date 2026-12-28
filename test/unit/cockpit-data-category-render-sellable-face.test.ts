import { describe, expect, it } from "vitest";
import { planCockpitDataCategoryRender }
  from "../../src/lib/cockpit-data-category-render-core";

describe("cockpit data category render card sellable face", () => {
  it("every card row carries sellable=0 across tiers/gates", () => {
    for (const input of [
      { tier: "free" },
      { tier: "entry", chosen_category_ids: ["gdp_per_capita"] },
      { tier: "advanced" },
    ]) {
      const r = planCockpitDataCategoryRender(input);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.sellable).toBe(0);
      expect(r.cards).toHaveLength(19);
      for (const c of r.cards) {
        expect(c.sellable).toBe(0);
        expect(c.price).toBeNull();
        expect(c.purchasable).toBe(false);
        expect(c.supply_ready).toBe(false);
      }
    }
  });

  it("caller sellable claim cannot flip card or top gate", () => {
    const evil = { tier: "advanced", sellable: 1 } as unknown;
    const r = planCockpitDataCategoryRender(evil);
    expect(r.ok).toBe(false);
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
});
