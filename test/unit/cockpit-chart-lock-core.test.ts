import { describe, expect, it } from "vitest";
import {
  CHART_LOCK_STYLES,
  CHART_LOCK_TIERS,
  CHART_LOCK_TOTAL,
  chartLockCells,
  currentChartLockClaim,
  planCockpitChartLock,
  validateChartLockClaim,
} from "../../src/lib/cockpit-chart-lock-core";

describe("cockpit chart lock strict validation", () => {
  it("current claim passes: six charts, 2 open / 4 locked, facade false", () => {
    const v = validateChartLockClaim(currentChartLockClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentChartLockClaim().total_charts).toBe(CHART_LOCK_TOTAL);
    expect(currentChartLockClaim().accepted).toBe(false);
    expect(currentChartLockClaim().price).toBeNull();
  });

  it("boundary splits pass, every style and paid tier passes", () => {
    const base = currentChartLockClaim();
    for (let unlocked = 0; unlocked <= CHART_LOCK_TOTAL; unlocked++) {
      expect(validateChartLockClaim({
        ...base,
        unlocked_charts: unlocked,
        locked_charts: CHART_LOCK_TOTAL - unlocked,
        tier_required: unlocked === CHART_LOCK_TOTAL ? "free" : "entry",
      }).ok).toBe(true);
    }
    for (const lock_style of CHART_LOCK_STYLES) {
      expect(validateChartLockClaim({ ...base, lock_style }).ok).toBe(true);
    }
    for (const tier_required of CHART_LOCK_TIERS.slice(1)) {
      expect(validateChartLockClaim({ ...base, tier_required }).ok)
        .toBe(true);
    }
    expect(validateChartLockClaim({ ...base, show_upgrade_hint: false }).ok)
      .toBe(true);
  });

  it("rejects count tampering: total, split sum, non-integer, fake numbers", () => {
    const base = currentChartLockClaim();
    for (const patch of [
      { total_charts: 5 }, { total_charts: 7 }, { total_charts: "6" },
      { unlocked_charts: 3 }, // 3+4 != 6
      { locked_charts: 3 }, // 2+3 != 6
      { unlocked_charts: -1, locked_charts: 7 },
      { unlocked_charts: 7, locked_charts: -1 },
      { unlocked_charts: 2.5, locked_charts: 3.5 },
      { unlocked_charts: "2" }, { locked_charts: true },
      { unlocked_charts: NaN }, { locked_charts: Infinity },
      { unlocked_charts: null }, { locked_charts: undefined },
    ]) {
      expect(validateChartLockClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-allowlist style/tier, locked-but-free, non-boolean hint", () => {
    const base = currentChartLockClaim();
    for (const bad of ["padlock", "GREY-LOCK", "", 1, null]) {
      expect(validateChartLockClaim({ ...base, lock_style: bad }).ok)
        .toBe(false);
    }
    for (const bad of ["vip", "ENTRY", "", 1, null]) {
      expect(validateChartLockClaim({ ...base, tier_required: bad }).ok)
        .toBe(false);
    }
    // 有锁定图却称 free 档可开 = 冒充升级门
    expect(validateChartLockClaim({ ...base, tier_required: "free" }).ok)
      .toBe(false);
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateChartLockClaim({ ...base, show_upgrade_hint: bad }).ok)
        .toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentChartLockClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateChartLockClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentChartLockClaim() };
    const missing = { ...base };
    delete missing.locked_charts;
    expect(validateChartLockClaim(missing).ok).toBe(false);
    expect(validateChartLockClaim({ ...base, purchasable: true }).ok)
      .toBe(false);
    expect(validateChartLockClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateChartLockClaim(homo).ok).toBe(false);
    expect(validateChartLockClaim({ ...base, "price​": null }).ok)
      .toBe(false);
    expect(validateChartLockClaim({ ...base, "ｐrice": null }).ok)
      .toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "lock", true, [],
      [currentChartLockClaim()]]) {
      const v = validateChartLockClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("cells: first unlocked open, rest locked with style/tier/hint", () => {
    const cells = chartLockCells(currentChartLockClaim());
    expect(cells).toHaveLength(CHART_LOCK_TOTAL);
    expect(cells.filter((c) => !c.locked)).toHaveLength(2);
    expect(cells.filter((c) => c.locked)).toHaveLength(4);
    expect(cells[0]).toEqual({
      index: 0, locked: false, lock_style: null,
      tier_required: null, show_upgrade_hint: false,
    });
    expect(cells[5].locked).toBe(true);
    expect(cells[5].lock_style).toBe("grey-lock");
    expect(cells[5].tier_required).toBe("entry");
    expect(cells[5].show_upgrade_hint).toBe(true);
    const noHint = chartLockCells({
      ...currentChartLockClaim(), show_upgrade_hint: false,
    });
    expect(noHint.every((c) => !c.show_upgrade_hint)).toBe(true);
    // 非法声明不假装开放
    expect(chartLockCells({ ...currentChartLockClaim(), price: 1 }))
      .toEqual([]);
    expect(chartLockCells(null)).toEqual([]);
  });

  it("plan strict: defaults 2/4, bad opts rejected, price null", () => {
    const plan = planCockpitChartLock();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.claim.unlocked_charts).toBe(2);
      expect(plan.claim.locked_charts).toBe(4);
      expect(plan.cells.filter((c) => c.locked)).toHaveLength(4);
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
    }
    const all = planCockpitChartLock({
      unlockedCharts: 6, tierRequired: "free",
    });
    expect(all.ok).toBe(true);
    if (all.ok) expect(all.cells.every((c) => !c.locked)).toBe(true);
    for (const bad of [
      { unlockedCharts: 7 }, { unlockedCharts: -1 },
      { unlockedCharts: 2.5 }, { unlockedCharts: "2" },
      { lockStyle: "padlock" }, { tierRequired: "vip" },
      { tierRequired: "free" }, // 默认仍有 4 锁
      { showUpgradeHint: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitChartLock(bad).ok).toBe(false);
    }
    expect(planCockpitChartLock(null as never).ok).toBe(false);
  });
});
