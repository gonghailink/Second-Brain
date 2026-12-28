import { describe, expect, it } from "vitest";
import {
  currentCitationEntryClaim, planCockpitCitationEntry,
  validateCitationEntryClaim,
} from "../../src/lib/cockpit-citation-entry-core";

describe("member citation entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCitationEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateCitationEntryClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitCitationEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const bad = planCockpitCitationEntry({ columns: 99 });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    expect(validateCitationEntryClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = { ...currentCitationEntryClaim(), sellable: v };
      const verdict = validateCitationEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const { sellable: _drop, ...missing } = currentCitationEntryClaim();
    const verdict = validateCitationEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
