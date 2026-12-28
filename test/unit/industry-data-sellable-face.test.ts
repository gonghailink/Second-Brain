import { describe, expect, it } from "vitest";
import {
  currentIndustryDataClaim,
  planCockpitIndustryData,
  validateIndustryDataClaim,
} from "../../src/lib/cockpit-industry-data-core";

describe("industry data sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentIndustryDataClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateIndustryDataClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    expect(planCockpitIndustryData().sellable).toBe(0);
    expect(planCockpitIndustryData({ signedIn: true }).sellable).toBe(0);
    expect(validateIndustryDataClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable named rejected fail-closed", () => {
    for (const bad of [1, true, "0", null]) {
      const c = structuredClone(currentIndustryDataClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = bad;
      const v = validateIndustryDataClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
      expect(v.sellable).toBe(0);
    }
    const c = structuredClone(currentIndustryDataClaim()) as unknown as
      Record<string, unknown>;
    delete c.sellable;
    const v = validateIndustryDataClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing-key:sellable");
  });
});
