import { describe, expect, it } from "vitest";
import {
  currentCouponEntryClaim,
  planCockpitCouponEntry,
  validateCouponEntryClaim,
} from "../../src/lib/cockpit-coupon-entry-core";

describe("member coupon-entry sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCouponEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateCouponEntryClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitCouponEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const badPlan = planCockpitCouponEntry({ columns: 99 });
    expect(badPlan.ok).toBe(false);
    expect(badPlan.sellable).toBe(0);
    expect(validateCouponEntryClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentCouponEntryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = v;
      const verdict = validateCouponEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = structuredClone(currentCouponEntryClaim()) as unknown as
      Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateCouponEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
