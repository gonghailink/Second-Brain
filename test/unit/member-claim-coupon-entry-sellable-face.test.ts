import { describe, expect, it } from "vitest";
import {
  currentClaimCouponClaim,
  planCockpitClaimCoupon,
  validateClaimCouponClaim,
} from "../../src/lib/cockpit-claim-coupon-core";

describe("member claim-coupon sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentClaimCouponClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateClaimCouponClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitClaimCoupon();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const badPlan = planCockpitClaimCoupon({ columns: 99 });
    expect(badPlan.ok).toBe(false);
    expect(badPlan.sellable).toBe(0);
    expect(validateClaimCouponClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentClaimCouponClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = v;
      const verdict = validateClaimCouponClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = structuredClone(currentClaimCouponClaim()) as unknown as
      Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateClaimCouponClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
