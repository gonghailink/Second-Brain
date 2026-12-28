import { describe, expect, it } from "vitest";
import {
  currentCreditEntryClaim, planCockpitCreditEntry,
  validateCreditEntryClaim,
} from "../../src/lib/cockpit-credit-entry-core";

describe("member credit entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCreditEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateCreditEntryClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitCreditEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const bad = planCockpitCreditEntry({ columns: 99 });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    expect(validateCreditEntryClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = { ...currentCreditEntryClaim(), sellable: v };
      const verdict = validateCreditEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const { sellable: _drop, ...missing } = currentCreditEntryClaim();
    const verdict = validateCreditEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
