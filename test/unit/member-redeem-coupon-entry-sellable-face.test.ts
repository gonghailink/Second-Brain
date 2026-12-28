import { describe, expect, it } from "vitest";
import {
  currentRedeemCouponClaim,
  planCockpitRedeemCoupon,
  validateRedeemCouponClaim,
} from "../../src/lib/cockpit-redeem-coupon-core";

const good = () => structuredClone(currentRedeemCouponClaim());

describe("member redeem-coupon entry sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    expect(currentRedeemCouponClaim().sellable).toBe(0);
    const verdict = validateRedeemCouponClaim(good());
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitRedeemCoupon({ selectedTier: "mid" });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.sellable).toBe(0);
      expect(plan.claim.sellable).toBe(0);
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
    }
    const failed = planCockpitRedeemCoupon({ redeemableCount: 1 });
    expect(failed.ok).toBe(false);
    expect(failed.sellable).toBe(0);
    expect(validateRedeemCouponClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed named", () => {
    for (const bad of [1, true, "0", null]) {
      const c = good() as unknown as Record<string, unknown>;
      c.sellable = bad;
      const verdict = validateRedeemCouponClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateRedeemCouponClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
