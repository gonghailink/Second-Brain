import { describe, expect, it } from "vitest";
import {
  currentCouponExpiryClaim,
  planCockpitCouponExpiry,
  validateCouponExpiryClaim,
} from "../../src/lib/cockpit-coupon-expiry-core";

describe("member coupon-expiry sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCouponExpiryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateCouponExpiryClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitCouponExpiry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const badPlan = planCockpitCouponExpiry({ columns: 99 });
    expect(badPlan.ok).toBe(false);
    expect(badPlan.sellable).toBe(0);
    expect(validateCouponExpiryClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentCouponExpiryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = v;
      const verdict = validateCouponExpiryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = structuredClone(currentCouponExpiryClaim()) as unknown as
      Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateCouponExpiryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
