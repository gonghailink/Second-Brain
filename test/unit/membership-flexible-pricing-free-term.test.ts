import { describe, expect, it } from "vitest";
import {
  defaultFlexiblePricing,
  quoteFlexiblePrice,
} from "../../src/lib/flexible-pricing-core";

// Free tier is fixed zero, not price-pending: quarterly/semiannual
// term discounts default null (pending for paid tiers), but
// 0 x any term x any region is still honest 0. Quoting
// price_pending for a free term contradicts free_tier_fixed_zero
// and the register path, which quotes free at 0. Paid tiers with
// a pending term discount must stay price_pending (price=null).
describe("flexible pricing free tier term quote (price=null, not deployed)", () => {
  it("free quotes 0 on pending-discount terms, breakdown honest null months_paid", () => {
    const c = defaultFlexiblePricing();
    expect(c.term_months_paid.quarterly).toBeNull();
    expect(c.term_months_paid.semiannual).toBeNull();
    for (const term of ["quarterly", "semiannual"] as const) {
      const q = quoteFlexiblePrice(c, {
        tier: "free", term, region_tier: "low", data_packs: [],
      });
      expect(q.price_cents).toBe(0);
      expect(q.purchasable).toBe(false);
      expect(q.reason).toBe("payment_not_opened");
      expect(q.breakdown).toMatchObject({
        tier_monthly_cents: 0,
        packs_monthly_cents: 0,
        distinct_packs: [],
        months_paid: null,
      });
    }
  });

  it("free monthly/annual still 0; paid pending term stays price_pending", () => {
    const c = defaultFlexiblePricing();
    for (const term of ["monthly", "annual"] as const) {
      const q = quoteFlexiblePrice(c, {
        tier: "free", term, region_tier: "developed", data_packs: [],
      });
      expect(q.price_cents).toBe(0);
    }
    const paid = quoteFlexiblePrice(c, {
      tier: "entry", term: "quarterly", region_tier: "developed", data_packs: [],
    });
    expect(paid.price_cents).toBeNull();
    expect(paid.purchasable).toBe(false);
  });

  it("free with packs still ineligible, not free-quoted", () => {
    const c = defaultFlexiblePricing();
    const q = quoteFlexiblePrice(c, {
      tier: "free", term: "quarterly", region_tier: "developed", data_packs: ["trade"],
    });
    expect(q.price_cents).toBeNull();
    expect(q.reason).toBe("free_tier_no_data_packs");
  });
});
