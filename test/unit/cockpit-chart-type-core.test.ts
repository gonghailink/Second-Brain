import { describe, expect, it } from "vitest";
import {
  CHART_TIERS,
  CHART_TYPES,
  chartTypeInteractive,
  chartTypeLabel,
  currentChartTypeClaim,
  planCockpitChartType,
  validateChartTypeClaim,
} from "../../src/lib/cockpit-chart-type-core";

const good = () => ({ ...currentChartTypeClaim() });

describe("cockpit-chart-type-core 严格校验", () => {
  it("当前声明过校验, 标签折线图可交互", () => {
    expect(validateChartTypeClaim(good()).ok).toBe(true);
    expect(chartTypeLabel(good())).toBe("折线图");
    expect(chartTypeInteractive(good())).toBe(true);
  });

  it("六类型逐一合法 (对版平滑/网格), 大小写敏感", () => {
    for (const chart_type of CHART_TYPES) {
      const claim = {
        ...good(), chart_type,
        smooth: !["pie", "scatter", "bar"].includes(chart_type),
        show_grid: chart_type !== "pie",
      };
      expect(validateChartTypeClaim(claim).ok).toBe(true);
      expect(chartTypeLabel(claim)).not.toBe("");
    }
    expect(validateChartTypeClaim({ ...good(), chart_type: "Line" }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), chart_type: "donut" }).ok).toBe(false);
  });

  it("边界与越界/非整数/非有限", () => {
    expect(validateChartTypeClaim({ ...good(), series_count: 12 }).ok).toBe(true);
    expect(validateChartTypeClaim({ ...good(), series_count: 13 }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), series_count: 0 }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), point_count: 99999 }).ok).toBe(true);
    expect(validateChartTypeClaim({ ...good(), point_count: 100000 }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), point_count: -1 }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), point_count: 1.5 }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), point_count: Number.NaN }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), series_count: Infinity }).ok).toBe(false);
  });

  it("字符串数/boolean 冒充数与非 boolean 拒", () => {
    expect(validateChartTypeClaim({ ...good(), series_count: "2" }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), point_count: true }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), enabled: 1 }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), smooth: "true" }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), locked: 0 }).ok).toBe(false);
  });

  it("饼图单系列/无网格, 散点柱状不平滑", () => {
    const pie = { ...good(), chart_type: "pie", smooth: false, show_grid: false };
    expect(validateChartTypeClaim(pie).ok).toBe(true);
    expect(validateChartTypeClaim({ ...pie, series_count: 2 }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...pie, show_grid: true }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...pie, smooth: true }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), chart_type: "scatter" }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), chart_type: "bar" }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), chart_type: "area" }).ok).toBe(true);
    expect(validateChartTypeClaim({ ...good(), chart_type: "radar" }).ok).toBe(true);
  });

  it("锁定灰锁与档位对版, 标签带升级解锁不可交互", () => {
    for (const tier_required of CHART_TIERS) {
      expect(validateChartTypeClaim({ ...good(), tier_required }).ok).toBe(true);
    }
    expect(validateChartTypeClaim({ ...good(), tier_required: "vip" }).ok).toBe(false);
    const lockedClaim = { ...good(), locked: true, tier_required: "entry" };
    expect(validateChartTypeClaim(lockedClaim).ok).toBe(true);
    expect(chartTypeLabel(lockedClaim)).toBe("折线图·升级解锁");
    expect(chartTypeInteractive(lockedClaim)).toBe(false);
    expect(validateChartTypeClaim({ ...good(), locked: true }).ok).toBe(false);
  });

  it("facade/accepted/price 冒充拒", () => {
    expect(validateChartTypeClaim({ ...good(), facade_ready: true }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), accepted: true }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), price: 9 }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), price: 0 }).ok).toBe(false);
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const missing: Record<string, unknown> = { ...good() };
    delete missing.chart_type;
    expect(validateChartTypeClaim(missing).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), extra: 1 }).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 chart_type 的 t
    expect(validateChartTypeClaim({ ...good(), "charт_type": "line" }).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 伪装 enabled 的 d 尾
    expect(validateChartTypeClaim({ ...good(), "enableԁ": true }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), "​locked": false }).ok).toBe(false);
    expect(validateChartTypeClaim({ ...good(), "ｌocked": false }).ok).toBe(false);
  });

  it("非对象 fail-closed 与 disabled 空标签", () => {
    for (const bad of [null, undefined, 42, "line", [], true]) {
      expect(validateChartTypeClaim(bad).ok).toBe(false);
      expect(chartTypeLabel(bad)).toBe("");
      expect(chartTypeInteractive(bad)).toBe(false);
    }
    const off = { ...good(), enabled: false };
    expect(validateChartTypeClaim(off).ok).toBe(true);
    expect(chartTypeLabel(off)).toBe("");
    expect(chartTypeInteractive(off)).toBe(false);
  });

  it("plan 严格: 类型/锁定自动对版, 坏键坏值拒", () => {
    const pie = planCockpitChartType({ chartType: "pie" });
    expect(pie.ok).toBe(true);
    if (pie.ok) {
      expect(pie.claim.smooth).toBe(false);
      expect(pie.claim.show_grid).toBe(false);
      expect(pie.label).toBe("饼图");
      expect(pie.purchasable).toBe(false);
      expect(pie.price).toBeNull();
    }
    const lockedPlan = planCockpitChartType({ chartType: "radar", locked: true });
    expect(lockedPlan.ok).toBe(true);
    if (lockedPlan.ok) {
      expect(lockedPlan.claim.tier_required).toBe("entry");
      expect(lockedPlan.interactive).toBe(false);
    }
    expect(planCockpitChartType().ok).toBe(true);
    expect(planCockpitChartType({ chartType: "donut" }).ok).toBe(false);
    expect(planCockpitChartType({ locked: "yes" as never }).ok).toBe(false);
    expect(planCockpitChartType({ chartType: "line", extra: 1 } as never).ok).toBe(false);
    expect(planCockpitChartType(null as never).ok).toBe(false);
  });
});
