import { describe, expect, it } from "vitest";
import {
  currentCancelEntryClaim, planCockpitCancelEntry,
  validateCancelEntryClaim,
} from "../../src/lib/cockpit-cancel-entry-core";

describe("member cancel entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCancelEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateCancelEntryClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitCancelEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const bad = planCockpitCancelEntry({ columns: 99 });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    expect(validateCancelEntryClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = { ...currentCancelEntryClaim(), sellable: v };
      const verdict = validateCancelEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const { sellable: _drop, ...missing } = currentCancelEntryClaim();
    const verdict = validateCancelEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
