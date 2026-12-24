import { describe, expect, it } from "vitest";
import {
  CHART_DATA_TYPES,
  chartDataSummary,
  currentChartDataClaim,
  normalizeChartPoints,
  planCockpitChartData,
  validateChartDataClaim,
} from "../../src/lib/cockpit-chart-data-core";

const base = () => ({ ...currentChartDataClaim() });

describe("cockpit-chart-data-core", () => {
  it("当前声明合法, 摘要带示例字样", () => {
    expect(validateChartDataClaim(base()).ok).toBe(true);
    expect(chartDataSummary(base())).toBe("line:示例 0系列/0点");
    expect(base().facade_ready).toBe(false);
    expect(base().price).toBeNull();
  });

  it("六图表类型逐一合法, 大小写敏感", () => {
    for (const t of CHART_DATA_TYPES) {
      expect(validateChartDataClaim({ ...base(), chart_type: t }).ok).toBe(true);
    }
    expect(validateChartDataClaim({ ...base(), chart_type: "Line" }).ok).toBe(false);
    expect(validateChartDataClaim({ ...base(), chart_type: "candlestick" }).ok).toBe(false);
  });

  it("边界值合法, 越界/非整数/非有限拒", () => {
    expect(validateChartDataClaim({
      ...base(), series_count: 12, point_count: 100000,
    }).ok).toBe(true);
    for (const bad of [
      { series_count: 13 }, { series_count: -1 }, { series_count: 1.5 },
      { point_count: 100001 }, { point_count: -1 },
      { refresh_ms: 60001 }, { refresh_ms: -1 }, { refresh_ms: 0.5 },
      { point_count: Number.NaN }, { point_count: Infinity },
    ]) {
      expect(validateChartDataClaim({ ...base(), ...bad }).ok).toBe(false);
    }
  });

  it("冒充数与非 boolean 拒", () => {
    for (const bad of [
      { point_count: "1284" }, { series_count: true },
      { enabled: 1 }, { locked: "false" }, { example_data: 1 },
      { show_example_label: "true" },
    ]) {
      expect(validateChartDataClaim({ ...base(), ...bad }).ok).toBe(false);
    }
  });

  it("示例不标/藏标签/冒充实时拒, real-brain 未接线拒", () => {
    expect(validateChartDataClaim({ ...base(), example_data: false }).ok).toBe(false);
    expect(validateChartDataClaim({ ...base(), show_example_label: false }).ok).toBe(false);
    expect(validateChartDataClaim({ ...base(), refresh_ms: 1000 }).ok).toBe(false);
    expect(validateChartDataClaim({
      ...base(), data_source: "real-brain", example_data: false,
    }).ok).toBe(false);
    expect(validateChartDataClaim({ ...base(), unit: "usd" }).ok).toBe(false);
    expect(validateChartDataClaim({
      ...base(), unit: "percent", point_count: 101,
    }).ok).toBe(false);
    expect(validateChartDataClaim({
      ...base(), unit: "percent", point_count: 100,
    }).ok).toBe(true);
  });

  it("灰锁对版: 锁定带数据/源不符拒, 合法灰锁摘要不带计数", () => {
    const locked = {
      ...base(), locked: true, data_source: "locked",
      example_data: false, show_example_label: false,
    };
    expect(validateChartDataClaim(locked).ok).toBe(true);
    expect(chartDataSummary(locked)).toBe("line:locked");
    expect(validateChartDataClaim({ ...locked, point_count: 5 }).ok).toBe(false);
    expect(validateChartDataClaim({ ...locked, series_count: 1 }).ok).toBe(false);
    expect(validateChartDataClaim({ ...base(), locked: true }).ok).toBe(false);
    expect(validateChartDataClaim({ ...locked, locked: false }).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const bad of [
      { facade_ready: true }, { facade_ready: "false" },
      { accepted: true }, { purchasable: true },
      { price: 0 }, { price: 99 },
    ]) {
      expect(validateChartDataClaim({ ...base(), ...bad }).ok).toBe(false);
    }
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const missing = base() as Record<string, unknown>;
    delete missing.unit;
    expect(validateChartDataClaim(missing).ok).toBe(false);
    expect(validateChartDataClaim({ ...base(), extra: 1 }).ok).toBe(false);
    // 西里尔 т 冒充 t
    expect(validateChartDataClaim({
      ...base(), ["charт_type"]: "line",
    }).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 冒充 d
    expect(validateChartDataClaim({
      ...base(), ["ԁata_source"]: "example",
    }).ok).toBe(false);
    expect(validateChartDataClaim({
      ...base(), ["point​_count"]: 0,
    }).ok).toBe(false);
    expect(validateChartDataClaim({
      ...base(), ["ｕnit"]: "count",
    }).ok).toBe(false);
  });

  it("非对象 fail-closed 不抛错, disabled 空摘要", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      expect(validateChartDataClaim(bad).ok).toBe(false);
      expect(chartDataSummary(bad)).toBe("");
    }
    expect(chartDataSummary({ ...base(), enabled: false })).toBe("");
  });

  it("数据点规范化: 有限数整批收, 混入冒充整批拒", () => {
    expect(normalizeChartPoints([1, 2.5, -3, 0])).toEqual([1, 2.5, -3, 0]);
    expect(normalizeChartPoints([])).toEqual([]);
    for (const bad of [
      [1, "2"], [1, Number.NaN], [Infinity], [true], [null],
      "123", null, 42, { 0: 1 },
    ]) {
      expect(normalizeChartPoints(bad)).toEqual([]);
    }
  });

  it("plan 严格: 合法规划/未知类型/越界/伪装键", () => {
    const ok = planCockpitChartData({ chartType: "bar", pointCount: 1284 });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.claim.series_count).toBe(1);
      expect(ok.summary).toContain("示例");
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
    }
    expect(planCockpitChartData().ok).toBe(true);
    expect(planCockpitChartData({ chartType: "pie" }).ok).toBe(true);
    expect(planCockpitChartData({ chartType: "nope" }).ok).toBe(false);
    expect(planCockpitChartData({ pointCount: -1 }).ok).toBe(false);
    expect(planCockpitChartData({ pointCount: 1.5 }).ok).toBe(false);
    expect(planCockpitChartData(
      { ["charтType"]: "bar" } as never,
    ).ok).toBe(false);
    expect(planCockpitChartData(
      { extra: 1 } as never,
    ).ok).toBe(false);
  });
});
