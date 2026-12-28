import { describe, expect, it } from "vitest";
import {
  chartTypeInteractive,
  chartTypeLabel,
  currentChartTypeClaim,
  planCockpitChartType,
  validateChartTypeClaim,
} from "../../src/lib/cockpit-chart-type-core";

const good = () => ({ ...currentChartTypeClaim() });

describe("cockpit-chart-type own face", () => {
  it("干净声明/当前/plan 全带 sellable=0", () => {
    expect(currentChartTypeClaim().sellable).toBe(0);
    const v = validateChartTypeClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const plan = planCockpitChartType({ chartType: "bar" });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const bad = planCockpitChartType({ chartType: "donut" });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
  });

  it("sellable 翻转/缺失具名拒", () => {
    for (const sellable of [1, true, "0", null] as unknown[]) {
      const v = validateChartTypeClaim({ ...good(), sellable });
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
    }
    const missing: Record<string, unknown> = { ...good() };
    delete missing.sellable;
    const v = validateChartTypeClaim(missing);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:sellable");
  });

  it("继承键冒充声明拒 (原型链 locked/tier 无路)", () => {
    const inherited = Object.create({ locked: false, tier_required: "free" });
    Object.assign(inherited, good());
    delete inherited.locked;
    delete inherited.tier_required;
    const v = validateChartTypeClaim(inherited);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:locked");
    expect(chartTypeLabel(inherited)).toBe("");
    expect(chartTypeInteractive(inherited)).toBe(false);
  });

  it("accessor/hidden/symbol/ghost 拒且 getter 零调用", () => {
    let calls = 0;
    const accessor: Record<string, unknown> = { ...good() };
    Object.defineProperty(accessor, "locked", {
      enumerable: true,
      get() { calls++; return false; },
    });
    expect(validateChartTypeClaim(accessor).ok).toBe(false);
    expect(calls).toBe(0);

    const hidden: Record<string, unknown> = { ...good() };
    Object.defineProperty(hidden, "extra", { value: 1, enumerable: false });
    expect(validateChartTypeClaim(hidden).ok).toBe(false);

    const sym = { ...good(), [Symbol("x")]: 1 };
    const v = validateChartTypeClaim(sym);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("ghost-key:symbol");
  });

  it("plan opts 继承/accessor 拒且 getter 零调用", () => {
    const inherited = Object.create({ chartType: "pie" });
    const p1 = planCockpitChartType(inherited);
    // 继承 chartType 不认: 按默认 line 规划, 不冒充饼图
    expect(p1.ok).toBe(true);
    if (p1.ok) expect(p1.claim.chart_type).toBe("line");

    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "locked", {
      enumerable: true,
      get() { calls++; return true; },
    });
    expect(planCockpitChartType(accessor as never).ok).toBe(false);
    expect(calls).toBe(0);
  });
});
