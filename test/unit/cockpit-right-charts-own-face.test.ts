import { describe, expect, it } from "vitest";
import {
  currentRightChartsClaim,
  planCockpitRightCharts,
  rightChartsCells,
  validateRightChartsClaim,
} from "../../src/lib/cockpit-right-charts-core";

const good = () => ({ ...currentRightChartsClaim() });

describe("cockpit-right-charts own face", () => {
  it("clean claim passes with sellable 0 everywhere", () => {
    const v = validateRightChartsClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    expect(v.facade_ready).toBe(false);
    const plan = planCockpitRightCharts(good(), { reducedMotion: true });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    expect(plan.cells).toHaveLength(6);
  });

  it("inherited claim fields never impersonate a declaration", () => {
    const inherited = Object.create(good());
    expect(validateRightChartsClaim(inherited).ok).toBe(false);
    expect(rightChartsCells(inherited)).toEqual([]);
    const partial = Object.assign(Object.create({ real_charts: 6 }), good());
    delete (partial as Record<string, unknown>).real_charts;
    expect(validateRightChartsClaim(partial).ok).toBe(false);
  });

  it("accessor claim field rejected, getter never called", () => {
    let calls = 0;
    const claim: Record<string, unknown> = { ...good() };
    Object.defineProperty(claim, "real_charts", {
      enumerable: true,
      get() { calls++; return 6; },
    });
    const v = validateRightChartsClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:real_charts");
    expect(calls).toBe(0);
    expect(rightChartsCells(claim)).toEqual([]);
    expect(calls).toBe(0);
  });

  it("hidden and symbol keys reject by name", () => {
    const hidden: Record<string, unknown> = { ...good() };
    Object.defineProperty(hidden, "sellable", {
      enumerable: false, value: 1,
    });
    const hv = validateRightChartsClaim(hidden);
    expect(hv.ok).toBe(false);
    expect(hv.defects).toContain("hidden-key:sellable");
    const sym = { ...good(), [Symbol("x")]: 1 };
    const sv = validateRightChartsClaim(sym);
    expect(sv.ok).toBe(false);
    expect(sv.defects).toContain("symbol-key");
  });

  it("plan opts: inherited reads absent, accessor/ghost reject", () => {
    const inheritedOpts = Object.create({ reducedMotion: "yes" });
    expect(planCockpitRightCharts(good(), inheritedOpts).ok).toBe(true);
    let calls = 0;
    const accessorOpts: Record<string, unknown> = {};
    Object.defineProperty(accessorOpts, "reducedMotion", {
      enumerable: true,
      get() { calls++; return true; },
    });
    const bad = planCockpitRightCharts(good(), accessorOpts);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    expect(calls).toBe(0);
    expect(planCockpitRightCharts(good(), { purchasable: true }).reason)
      .toBe("unknown-opts-key:purchasable");
    const hiddenOpts: Record<string, unknown> = {};
    Object.defineProperty(hiddenOpts, "reducedMotion", {
      enumerable: false, value: true,
    });
    expect(planCockpitRightCharts(good(), hiddenOpts).ok).toBe(false);
  });
});
