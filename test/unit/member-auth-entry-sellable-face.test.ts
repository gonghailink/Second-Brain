import { describe, expect, it } from "vitest";
import {
  currentAuthEntryClaim,
  planCockpitAuthEntry,
  validateAuthEntryClaim,
} from "../../src/lib/cockpit-auth-entry-core";

describe("member auth entry sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentAuthEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateAuthEntryClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitAuthEntry();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.sellable).toBe(0);
      expect(plan.claim.sellable).toBe(0);
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
    }
    const badPlan = planCockpitAuthEntry({ columns: 9 });
    expect(badPlan.ok).toBe(false);
    expect(badPlan.sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed", () => {
    for (const bad of [1, true, "0", null]) {
      const c = structuredClone(currentAuthEntryClaim()) as unknown as Record<string, unknown>;
      c.sellable = bad;
      const v = validateAuthEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.sellable).toBe(0);
      expect(v.defects).toContain("sellable-claimed");
    }
    const missing = structuredClone(currentAuthEntryClaim()) as unknown as Record<string, unknown>;
    delete missing.sellable;
    const v = validateAuthEntryClaim(missing);
    expect(v.ok).toBe(false);
    expect(v.sellable).toBe(0);
    expect(v.defects).toContain("missing:sellable");
    expect(validateAuthEntryClaim(null).sellable).toBe(0);
  });
});
