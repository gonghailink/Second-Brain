import { describe, expect, it } from "vitest";
import {
  currentDataCenterClaim,
  planCockpitDataCenter,
  validateDataCenterClaim,
} from "../../src/lib/cockpit-data-center-core";

describe("data center sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentDataCenterClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateDataCenterClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitDataCenter();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.sellable).toBe(0);
      expect(plan.claim.sellable).toBe(0);
    }
    const bad = planCockpitDataCenter({ columns: 9 });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    expect(validateDataCenterClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable named rejected fail-closed", () => {
    for (const bad of [1, true, "0", null]) {
      const c = structuredClone(currentDataCenterClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = bad;
      const v = validateDataCenterClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
      expect(v.sellable).toBe(0);
    }
    const c = structuredClone(currentDataCenterClaim()) as unknown as
      Record<string, unknown>;
    delete c.sellable;
    const v = validateDataCenterClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:sellable");
  });
});
