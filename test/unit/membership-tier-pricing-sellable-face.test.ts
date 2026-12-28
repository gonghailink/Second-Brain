import { describe, expect, it } from "vitest";
import { planTencentTierFusion } from "../../src/lib/tencent-tier-fusion-core";
import { planDataSourceTier } from "../../src/lib/data-source-tier-core";
import {
  evaluatePriceAdjustment,
  planPriceAdjustment,
} from "../../src/lib/price-adjustment-core";
import { planPriceAnchor } from "../../src/lib/price-anchor-core";
import { planPriceFeel } from "../../src/lib/price-feel-core";
import { planRegionPricing } from "../../src/lib/region-pricing-core";
// @ts-ignore plain JS client validators
import priceAdjustmentClient from "../../public/js/membership-price-adjustment.js";
// @ts-ignore plain JS client validators
import priceAnchorClient from "../../public/js/membership-price-anchor.js";
// @ts-ignore plain JS client validators
import priceFeelClient from "../../public/js/membership-price-feel.js";
// @ts-ignore plain JS client validators
import regionPricingClient from "../../public/js/membership-region-pricing.js";
// @ts-ignore plain JS client validators
import tencentTierClient from "../../public/js/membership-tencent-tier-fusion.js";
// @ts-ignore plain JS client validators
import dataSourceTierClient from "../../public/js/membership-data-source-tier.js";

const gate = { price: null, sellable: 0, purchasable: false };
const clone = (v: unknown) => JSON.parse(JSON.stringify(v));

describe("member tier/pricing sellable face", () => {
  it("all shapes and priced rows carry the hard gate, zero U+FFFD", () => {
    const tencent = planTencentTierFusion({ entitlements: { iot_connect: true } });
    const source = planDataSourceTier({ iot_connect: true, data_interface: true });
    const anchor = planPriceAnchor();
    const feel = planPriceFeel();
    const region = planRegionPricing({ country: "US" });
    const shapes: any[] = [
      tencent, ...tencent.tiers, ...tencent.switches,
      source, ...source.tiers, source.current,
      planPriceAdjustment(),
      evaluatePriceAdjustment({ rooted: true, scale_reached: true }),
      evaluatePriceAdjustment({ rooted: false, scale_reached: false }),
      anchor, ...anchor.tiers, ...anchor.entry_tiers, ...anchor.advanced_tiers,
      feel, ...feel.plans,
      region, ...(region.ok ? region.tiers : []),
      planRegionPricing({ country: "ß" }),
      planRegionPricing({ country: "US", coefficients: { developed: 9 } }),
    ];
    for (const s of shapes) {
      expect(s).toMatchObject(gate);
      expect(JSON.stringify(s)).not.toContain("�");
    }
  });

  it("client validators reject a flipped or missing sellable gate", () => {
    const cases: Array<[any, any]> = [
      [priceAdjustmentClient.validatePriceAdjustment, planPriceAdjustment()],
      [priceAnchorClient.validatePriceAnchor, planPriceAnchor()],
      [priceFeelClient.validatePriceFeel, planPriceFeel()],
      [regionPricingClient.validateRegionPricing, planRegionPricing({ country: "US" })],
      [tencentTierClient.validateTencentTierFusion, planTencentTierFusion({})],
      [dataSourceTierClient.validateDataSourceTier, planDataSourceTier({})],
    ];
    for (const [validate, good] of cases) {
      expect(validate(clone(good))).toBeTruthy();
      expect(() => validate({ ...clone(good), sellable: 1 })).toThrow();
      const missing = clone(good);
      delete missing.sellable;
      expect(() => validate(missing)).toThrow();
    }
    // Row-level flip also fails closed.
    const anchor = clone(planPriceAnchor());
    anchor.tiers[0].sellable = 1;
    expect(() => priceAnchorClient.validatePriceAnchor(anchor)).toThrow();
    const tencent = clone(planTencentTierFusion({}));
    tencent.tiers[0].sellable = 1;
    expect(() => tencentTierClient.validateTencentTierFusion(tencent)).toThrow();
  });
});
