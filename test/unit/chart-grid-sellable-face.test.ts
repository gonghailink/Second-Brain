import { describe, expect, it } from "vitest";
import {
  currentChartGridClaim,
  planCockpitChartGrid,
  validateChartGridClaim,
} from "../../src/lib/cockpit-chart-grid-core";

describe("chart-grid sellable hard gate", () => {
  it("claim, verdict and plan all carry sellable=0", () => {
    const claim = currentChartGridClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateChartGridClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitChartGrid({ claim });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    expect(planCockpitChartGrid(null).sellable).toBe(0);
    expect(validateChartGridClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected fail-closed", () => {
    for (const v of [1, true, "0", null] as const) {
      const c = JSON.parse(JSON.stringify(currentChartGridClaim())) as unknown as Record<string, unknown>;
      c.sellable = v;
      const verdict = validateChartGridClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
      expect(planCockpitChartGrid({ claim: c }).ok).toBe(false);
    }
    const missing = JSON.parse(JSON.stringify(currentChartGridClaim())) as unknown as Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateChartGridClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing-key:sellable");
    expect(verdict.sellable).toBe(0);
  });
});
