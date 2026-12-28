import { describe, expect, it } from "vitest";
import {
  currentChartDataClaim,
  planCockpitChartData,
  validateChartDataClaim,
} from "../../src/lib/cockpit-chart-data-core";

describe("chart-data sellable face", () => {
  it("claim/verdict/plan 全带 sellable=0", () => {
    const claim = currentChartDataClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateChartDataClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const bad = validateChartDataClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    const plan = planCockpitChartData({ chartType: "bar", pointCount: 3 });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const fail = planCockpitChartData({ chartType: "nope" });
    expect(fail.ok).toBe(false);
    expect(fail.sellable).toBe(0);
  });

  it("sellable 翻转/缺失具名拒 fail-closed", () => {
    const base = { ...currentChartDataClaim() } as unknown as
      Record<string, unknown>;
    for (const v of [1, true, "0", null]) {
      const verdict = validateChartDataClaim({ ...base, sellable: v });
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = { ...base };
    delete missing.sellable;
    const verdict = validateChartDataClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
