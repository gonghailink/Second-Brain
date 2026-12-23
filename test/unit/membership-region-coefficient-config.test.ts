import { describe, expect, it } from "vitest";
import { planRegionPricing } from "../../src/lib/region-pricing-core";
import client from "../../public/js/membership-region-pricing.js";

// 地区系数跟随管理员灵活定价配置 (掌舵人 2026-12-23 数值不写死):
// region face must not keep showing hardcoded defaults after the
// admin sets region_coefficient in flexible pricing; bad config
// fails closed with no stale numbers. Equal coefficients are
// allowed by the flexible-pricing core (non-increasing), so the
// frontend must not reject them.
describe("region coefficient follows admin config", () => {
  it("configured coefficients replace defaults, source marked", () => {
    const r = planRegionPricing({
      country: "CN",
      coefficients: { developed: 1, upper_middle: 0.5, lower_middle: 0.5, low: 0.1 },
    }) as any;
    expect(r.ok).toBe(true);
    expect(r.coefficient_source).toBe("configured");
    expect(r.tiers.map((t: any) => t.relative_coefficient)).toEqual([1, 0.5, 0.5, 0.1]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    // frontend accepts equal coefficients (core allows non-increasing)
    expect(() => client.validateRegionPricing(r)).not.toThrow();
    expect(client.renderRegionPricing(r)).toContain("价格待定");
  });

  it("no coefficients = defaults, source default", () => {
    const r = planRegionPricing({ country: "US" }) as any;
    expect(r.ok).toBe(true);
    expect(r.coefficient_source).toBe("default");
    expect(r.tiers.map((t: any) => t.relative_coefficient)).toEqual([1, 0.6, 0.35, 0.2]);
    expect(() => client.validateRegionPricing(r)).not.toThrow();
  });

  it("bad coefficients fail closed, no stale numbers exposed", () => {
    const bads = [
      { developed: 0.2, upper_middle: 0.6, lower_middle: 0.35, low: 0.2 }, // increasing
      { developed: 1, upper_middle: 0.6, lower_middle: 0.35 }, // missing tier
      { developed: 1, upper_middle: 0.6, lower_middle: 0.35, low: 0.2, ghost: 1 },
      { developed: 1, upper_middle: "0.6", lower_middle: 0.35, low: 0.2 },
      { developed: 1, upper_middle: 0.605, lower_middle: 0.35, low: 0.2 }, // not hundredth
      { developed: 2.01, upper_middle: 0.6, lower_middle: 0.35, low: 0.2 },
      { developed: 1, upper_middle: 0.6, lower_middle: 0.35, low: 0 },
      null, [], "x", 42,
    ];
    for (const coefficients of bads) {
      const r = planRegionPricing({ country: "US", coefficients }) as any;
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("region_coefficient_invalid");
      expect(r.price).toBeNull();
      expect(r.purchasable).toBe(false);
      expect(r.tiers).toBeUndefined();
    }
  });

  it("frontend pins order/label/source/bounds fail-closed", () => {
    const r = planRegionPricing({ country: "BR" }) as any;
    const swap = { ...r, tiers: [r.tiers[1], r.tiers[0], r.tiers[2], r.tiers[3]] };
    const badLabel = { ...r, tiers: r.tiers.map((t: any, i: number) => i ? t : { ...t, label_zh: "低收入" }) };
    const badSource = { ...r, coefficient_source: "ghost" };
    const overBound = { ...r, tiers: r.tiers.map((t: any, i: number) => i ? t : { ...t, relative_coefficient: 2.5 }) };
    const twoSelected = { ...r, tiers: r.tiers.map((t: any) => ({ ...t, selected: true })) };
    for (const bad of [swap, badLabel, badSource, overBound, twoSelected])
      expect(() => client.validateRegionPricing(bad)).toThrow("bad_region_pricing_response");
  });
});
