import { describe, expect, it } from "vitest";
import {
  defaultFlexiblePricing,
  quoteFlexiblePrice,
  validateFlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";

// A string clock before the 2020 system epoch is refused by
// parseAuditTime; a numeric clock must not be the loose side
// door that validates/quotes as of before the system existed.
describe("flexible pricing numeric clock epoch gate", () => {
  const EPOCH = Date.UTC(2020, 0, 1);

  it("numeric now before the epoch is invalid, like the string form", () => {
    expect(validateFlexiblePricingConfig(defaultFlexiblePricing(), 0).ok).toBe(false);
    expect(validateFlexiblePricingConfig(defaultFlexiblePricing(), -1).ok).toBe(false);
    expect(validateFlexiblePricingConfig(defaultFlexiblePricing(), EPOCH - 1).ok).toBe(false);
    expect(validateFlexiblePricingConfig(defaultFlexiblePricing(), "2019-12-31T23:59:59Z").ok).toBe(false);
  });

  it("quote under a pre-epoch numeric clock fails closed", () => {
    const q = quoteFlexiblePrice(defaultFlexiblePricing(), {
      tier: "medium", term: "monthly", region_tier: "developed", data_packs: [], now: 0,
    });
    expect(q.price_cents).toBeNull();
    expect(q.reason).toBe("config_invalid");
  });

  it("epoch and honest past numeric clocks still validate", () => {
    expect(validateFlexiblePricingConfig(defaultFlexiblePricing(), EPOCH).ok).toBe(true);
    expect(validateFlexiblePricingConfig(defaultFlexiblePricing(), Date.parse("2026-12-23T16:30:00+08:00")).ok).toBe(true);
  });
});
