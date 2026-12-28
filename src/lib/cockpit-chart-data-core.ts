// Cockpit chart-data core — 图表数据层 + 严格校验
// (2026-12-24 最新界面: 右栏 CHARTS 六图 2 真实/4 锁定,
// 知识节点/链接示例数须标示例不冒充真数; 中栏图表数据/类型).
// Pure logic, no bindings: chart-data claim the cockpit client
// applies. Facade is NOT finished: facade_ready pinned strictly
// false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null, sellable=0 until Commander acceptance /
// James pricing. Not deployed, no real brain data wired yet.
export const CHART_DATA_TYPES = [
  "line", "bar", "area", "pie", "radar", "scatter",
] as const;
export type ChartDataType = (typeof CHART_DATA_TYPES)[number];

// 真数未接线: 数据源只许 example/locked, 声称 real-brain
// 冒充真数一律拒 (接线验收后才扩白名单).
export const CHART_DATA_SOURCES = ["example", "locked"] as const;
export type ChartDataSource = (typeof CHART_DATA_SOURCES)[number];

export const CHART_DATA_UNITS = [
  "count", "percent", "bytes", "none",
] as const;
export type ChartDataUnit = (typeof CHART_DATA_UNITS)[number];

export interface ChartDataClaim {
  enabled: boolean;
  chart_type: string;
  data_source: string;
  series_count: number;
  point_count: number;
  example_data: boolean;
  show_example_label: boolean;
  locked: boolean;
  refresh_ms: number;
  unit: string;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface ChartDataVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名一律规范化后比对.
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "chart_type", "data_source", "series_count",
  "point_count", "example_data", "show_example_label", "locked",
  "refresh_ms", "unit", "facade_ready", "accepted",
  "purchasable", "price", "sellable",
]);

function intIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isInteger(v) &&
    v >= lo && v <= hi;
}

/** 严格校验一份图表数据声明. 精确键集 (多余/缺失/同形字/
 *  零宽/全角伪装键一律拒, 折叠查重); enabled/example_data/
 *  show_example_label/locked 严格 boolean; chart_type 六值/
 *  data_source 两值/unit 四值白名单大小写敏感 (real-brain
 *  未接线冒充真数拒); series_count 整数 0..12, point_count
 *  整数 0..100000 (默认 0, 示例不冒充真数), refresh_ms 整数
 *  0..60000; 示例数据恒 example_data=true 且恒显示例标签
 *  (藏标签冒充真数拒), 示例恒 refresh_ms=0 (静态示例冒充
 *  实时刷新拒); locked 恒 data_source=locked 且 series/
 *  point 恒 0 (灰锁还带数据冒充开放拒), data_source=locked
 *  时 locked 恒 true; percent 单位 point_count 恒 ≤100;
 *  字符串数/NaN/Infinity/boolean/小数冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price
 *  恒 null; sellable 恒严格 0 (翻转/缺失具名拒). Fail-closed, 不抛错. */
export function validateChartDataClaim(input: unknown): ChartDataVerdict {
  const defects: string[] = [];
  const done = (): ChartDataVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!(k in rec)) defects.push(`missing:${k}`);
  }
  for (const k of ["enabled", "example_data", "show_example_label", "locked"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("chart_type" in rec &&
      !(typeof rec.chart_type === "string" &&
        (CHART_DATA_TYPES as readonly string[]).includes(rec.chart_type))) {
    defects.push("chart_type-not-allowed");
  }
  const sourceOk = typeof rec.data_source === "string" &&
    (CHART_DATA_SOURCES as readonly string[]).includes(rec.data_source);
  if ("data_source" in rec && !sourceOk) {
    defects.push("data_source-not-allowed");
  }
  if ("unit" in rec &&
      !(typeof rec.unit === "string" &&
        (CHART_DATA_UNITS as readonly string[]).includes(rec.unit))) {
    defects.push("unit-not-allowed");
  }
  if ("series_count" in rec && !intIn(rec.series_count, 0, 12)) {
    defects.push("series_count-out-of-range");
  }
  if ("point_count" in rec && !intIn(rec.point_count, 0, 100000)) {
    defects.push("point_count-out-of-range");
  }
  if ("refresh_ms" in rec && !intIn(rec.refresh_ms, 0, 60000)) {
    defects.push("refresh_ms-out-of-range");
  }
  if (rec.data_source === "example") {
    if (rec.example_data !== true) defects.push("example-not-labelled");
    if (rec.show_example_label !== true) {
      defects.push("example-label-hidden");
    }
    if (typeof rec.refresh_ms === "number" && rec.refresh_ms !== 0) {
      defects.push("example-claimed-live");
    }
  }
  if (rec.locked === true) {
    if (rec.data_source !== "locked") defects.push("locked-source-mismatch");
    if ((typeof rec.series_count === "number" && rec.series_count !== 0) ||
        (typeof rec.point_count === "number" && rec.point_count !== 0)) {
      defects.push("locked-with-data");
    }
  }
  if (rec.data_source === "locked" && rec.locked !== true) {
    defects.push("locked-source-unlocked");
  }
  if (rec.unit === "percent" &&
      typeof rec.point_count === "number" && rec.point_count > 100) {
    defects.push("percent-point-overflow");
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

/** 当前实盘默认声明: 示例折线、无系列无点数、示例标签常显、
 *  不刷新未锁定, 供组装后过严格校验. 示例不冒充真数. */
export function currentChartDataClaim(): ChartDataClaim {
  return {
    enabled: true,
    chart_type: "line",
    data_source: "example",
    series_count: 0,
    point_count: 0,
    example_data: true,
    show_example_label: true,
    locked: false,
    refresh_ms: 0,
    unit: "count",
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 图表数据摘要: 声明先过严格校验, 不合法/disabled 返回空串
 *  (fail-closed, 不假装有数据); 示例恒带「示例」字样, 锁定
 *  恒显灰锁字样不带计数. */
export function chartDataSummary(claim: unknown): string {
  if (!validateChartDataClaim(claim).ok) return "";
  const c = claim as ChartDataClaim;
  if (!c.enabled) return "";
  if (c.locked) return `${c.chart_type}:locked`;
  return `${c.chart_type}:示例 ${c.series_count}系列/${c.point_count}点`;
}

/** 规范化数据点: 只收有限数数组 (字符串数/NaN/Infinity/
 *  boolean 混入整批拒返空, 不挑拣冒充完整数据), 上限
 *  100000 点, 非数组返空. Fail-closed, 不抛错. */
export function normalizeChartPoints(values: unknown): number[] {
  if (!Array.isArray(values) || values.length > 100000) return [];
  for (const v of values) {
    if (typeof v !== "number" || !Number.isFinite(v)) return [];
  }
  return [...values];
}

/** 规划图表数据: opts 精确键集严格校验, chartType 决定类型
 *  (六值白名单), pointCount 决定点数 (整数 0..100000, 有点
 *  恒一例系列). 非法输入返回 ok=false + reason, 不抛错,
 *  price 恒 null, purchasable 恒 false, sellable 恒 0. */
export function planCockpitChartData(opts: {
  chartType?: string; pointCount?: number;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["chartType", "pointCount"]);
  for (const k of Object.keys(opts)) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const pointCount = opts.pointCount ?? 0;
  const claim: ChartDataClaim = {
    ...currentChartDataClaim(),
    chart_type: opts.chartType ?? "line",
    series_count: typeof pointCount === "number" && pointCount > 0 ? 1 : 0,
    point_count: pointCount,
  };
  const verdict = validateChartDataClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    summary: chartDataSummary(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}
