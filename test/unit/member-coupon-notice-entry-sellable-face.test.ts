import { describe, expect, it } from "vitest";
import {
  currentCouponNoticeClaim,
  planCockpitCouponNotice,
  validateCouponNoticeClaim,
} from "../../src/lib/cockpit-coupon-notice-core";

describe("member coupon-notice entry sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCouponNoticeClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateCouponNoticeClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitCouponNotice();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.sellable).toBe(0);
      expect(plan.claim.sellable).toBe(0);
      expect(plan.purchasable).toBe(false);
      expect(plan.price).toBeNull();
    }
    const bad = planCockpitCouponNotice({ couponCount: 1 });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    expect(validateCouponNoticeClaim(null).sellable).toBe(0);
  });

  it("flipped/missing/string/null/true sellable rejected named", () => {
    for (const bad of [1, true, "0", null]) {
      const c = structuredClone(currentCouponNoticeClaim()) as
        unknown as Record<string, unknown>;
      c.sellable = bad;
      const v = validateCouponNoticeClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
      expect(v.sellable).toBe(0);
    }
    const missing = structuredClone(currentCouponNoticeClaim()) as
      unknown as Record<string, unknown>;
    delete missing.sellable;
    const v = validateCouponNoticeClaim(missing);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("sellable-claimed");
    expect(v.defects).toContain("missing:sellable");
  });
});
