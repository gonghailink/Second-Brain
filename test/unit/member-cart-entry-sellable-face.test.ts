import { describe, expect, it } from "vitest";
import {
  currentCartEntryClaim,
  planCockpitCartEntry,
  validateCartEntryClaim,
} from "../../src/lib/cockpit-cart-entry-core";

describe("member cart entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCartEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateCartEntryClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const bad = validateCartEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    const plan = planCockpitCartEntry({});
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.sellable).toBe(0);
      expect(plan.claim.sellable).toBe(0);
      expect(plan.purchasable).toBe(false);
      expect(plan.price).toBeNull();
    }
    const fail = planCockpitCartEntry({ columns: 99 });
    expect(fail.ok).toBe(false);
    expect(fail.sellable).toBe(0);
  });

  it("flipped or missing sellable rejected named fail-closed", () => {
    for (const bad of [1, true, "0", null]) {
      const claim = structuredClone(currentCartEntryClaim()) as
        unknown as Record<string, unknown>;
      claim.sellable = bad;
      const verdict = validateCartEntryClaim(claim);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = structuredClone(currentCartEntryClaim()) as
      unknown as Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateCartEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
