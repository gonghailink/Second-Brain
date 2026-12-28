import { describe, expect, it } from "vitest";
import {
  currentCouponRulesClaim, planCockpitCouponRules,
  validateCouponRulesClaim,
} from "../../src/lib/cockpit-coupon-rules-core";

describe("member coupon-rules entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCouponRulesClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateCouponRulesClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitCouponRules();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const bad = planCockpitCouponRules({ columns: 99 });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    expect(validateCouponRulesClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = { ...currentCouponRulesClaim(), sellable: v };
      const verdict = validateCouponRulesClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const { sellable: _drop, ...missing } = currentCouponRulesClaim();
    const verdict = validateCouponRulesClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
