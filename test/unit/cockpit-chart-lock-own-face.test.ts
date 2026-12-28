import { describe, expect, it } from "vitest";
import {
  chartLockCells,
  currentChartLockClaim,
  planCockpitChartLock,
  validateChartLockClaim,
} from "../../src/lib/cockpit-chart-lock-core";

describe("cockpit chart lock own-face", () => {
  it("clean claim/verdict/plan all carry sellable=0", () => {
    const claim = currentChartLockClaim();
    expect(claim.sellable).toBe(0);
    const v = validateChartLockClaim(claim);
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const plan = planCockpitChartLock();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    expect(planCockpitChartLock({ unlockedCharts: 7 }).sellable).toBe(0);
  });

  it("sellable flipped/missing named reject, fail-closed", () => {
    const base = currentChartLockClaim();
    for (const bad of [1, true, "0", null] as unknown[]) {
      const v = validateChartLockClaim({ ...base, sellable: bad });
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
      expect(v.sellable).toBe(0);
    }
    const missing: Record<string, unknown> = { ...base };
    delete missing.sellable;
    const v = validateChartLockClaim(missing);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:sellable");
  });

  it("inherited fields count as missing, never impersonate", () => {
    const claim = Object.create(currentChartLockClaim());
    const v = validateChartLockClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:total_charts");
    expect(chartLockCells(claim)).toEqual([]);
    const partial = Object.assign(
      Object.create({ locked_charts: 4 }),
      currentChartLockClaim(),
    );
    delete (partial as Record<string, unknown>).locked_charts;
    expect(validateChartLockClaim(partial).defects)
      .toContain("missing:locked_charts");
  });

  it("accessor/hidden/symbol/ghost rejected, getter zero calls", () => {
    let calls = 0;
    const accessor = { ...currentChartLockClaim() };
    Object.defineProperty(accessor, "unlocked_charts", {
      enumerable: true,
      get() { calls++; return 6; },
    });
    expect(validateChartLockClaim(accessor).ok).toBe(false);
    expect(chartLockCells(accessor)).toEqual([]);
    expect(calls).toBe(0);

    const hidden = { ...currentChartLockClaim() };
    Object.defineProperty(hidden, "ghost", { value: 1, enumerable: false });
    expect(validateChartLockClaim(hidden).defects).toContain("bad-key:ghost");

    const sym = { ...currentChartLockClaim(), [Symbol("x")]: 1 };
    expect(validateChartLockClaim(sym).defects).toContain("bad-key:symbol");

    const hiddenField = { ...currentChartLockClaim() };
    Object.defineProperty(hiddenField, "price", {
      value: null, enumerable: false,
    });
    const v = validateChartLockClaim(hiddenField);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("bad-key:price");
    expect(v.defects).toContain("missing:price");
  });

  it("plan opts snapshot: inherited/accessor/hidden/symbol refused", () => {
    let calls = 0;
    const accessor = {};
    Object.defineProperty(accessor, "unlockedCharts", {
      enumerable: true,
      get() { calls++; return 6; },
    });
    expect(planCockpitChartLock(accessor as never).ok).toBe(false);
    expect(calls).toBe(0);
    // 继承 opts 视同未传, 走默认 2/4, 不冒充全开
    const inherited = Object.create({ unlockedCharts: 6 });
    const plan = planCockpitChartLock(inherited);
    expect(plan.ok).toBe(true);
    if (plan.ok) expect(plan.claim.unlocked_charts).toBe(2);
    const hidden = {};
    Object.defineProperty(hidden, "unlockedCharts", {
      value: 6, enumerable: false,
    });
    expect(planCockpitChartLock(hidden as never).ok).toBe(false);
    expect(planCockpitChartLock({ [Symbol("x")]: 1 } as never).ok)
      .toBe(false);
  });
});
