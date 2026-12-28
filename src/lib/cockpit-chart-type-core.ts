// Cockpit chart-type core — 图表类型层 + 严格校验
// (2026-12-24 最新界面: 中栏设置显示图表数据/图表类型自设,
// 右栏 CHARTS 六图 2 真实/4 会员锁定灰锁). Pure logic, no
// bindings: chart-type claim the cockpit client applies. Facade
// is NOT finished: facade_ready pinned strictly false, any claim
// otherwise rejected — 未完成不冒充. accepted=false, price=null
// until Commander acceptance / James pricing. Not deployed.
export const CHART_TYPES = [
  "line", "bar", "area", "pie", "radar", "scatter",
] as const;
export type ChartType = (typeof CHART_TYPES)[number];

export const CHART_TYPE_LABELS_ZH: Record<ChartType, string> = {
  line: "折线图",
  bar: "柱状图",
  area: "面积图",
  pie: "饼图",
  radar: "雷达图",
  scatter: "散点图",
};

export const CHART_TIERS = ["free", "entry", "mid", "high"] as const;
export type ChartTier = (typeof CHART_TIERS)[number];

export interface ChartTypeClaim {
  enabled: boolean;
  chart_type: string;
  series_count: number;
  point_count: number;
  smooth: boolean;
  show_legend: boolean;
  show_grid: boolean;
  locked: boolean;
  tier_required: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
  sellable: 0;
}

export interface ChartTypeVerdict {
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
  "enabled", "chart_type", "series_count", "point_count", "smooth",
  "show_legend", "show_grid", "locked", "tier_required",
  "facade_ready", "accepted", "price", "sellable",
]);

type OwnSnap =
  | { ok: true; fields: Map<string, unknown> }
  | { ok: false; bad: string[] };
/** own-enumerable data-descriptor 快照: 只认自有可枚举数据键,
 *  继承/hidden/accessor/symbol/ghost 键整单具名拒, getter 零调用
 *  (原型链冒充声明/锁定档位无路). 值只读一次进 Map. */
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false, bad: ["not-object"] };
  const fields = new Map<string, unknown>();
  const bad: string[] = [];
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { bad.push("ghost-key:symbol"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) {
      bad.push(`bad-key:${k}`); continue;
    }
    if (!allowed.has(k)) { bad.push(`bad-key:${k}`); continue; }
    fields.set(k, d.value);
  }
  return bad.length ? { ok: false, bad } : { ok: true, fields };
}

function intIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isInteger(v) &&
    v >= lo && v <= hi;
}

/** 严格校验一份图表类型声明. 精确键集 (多余/缺失/同形字/零宽/
 *  全角伪装键一律拒, 折叠查重); enabled/smooth/show_legend/
 *  show_grid/locked 严格 boolean; chart_type 六值白名单大小写
 *  敏感; series_count 整数 1..12, point_count 整数 0..99999
 *  (默认 0, 示例点数不冒充真数); 饼图恒单系列 (多系列饼图
 *  冒充拒); 散点/柱状/饼图恒不平滑 (平滑冒充趋势线拒);
 *  饼图恒无网格 (饼图网格冒充坐标轴拒); locked 时 tier_required
 *  恒非 free (免费档冒充升级门拒), tier_required 四档白名单;
 *  字符串数/NaN/Infinity/boolean/小数冒充数拒; facade_ready/
 *  accepted 恒严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateChartTypeClaim(input: unknown): ChartTypeVerdict {
  const defects: string[] = [];
  const done = (): ChartTypeVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  const snap = ownSnapshot(input, ALLOWED_KEYS);
  if (!snap.ok) {
    defects.push(...snap.bad);
    return done();
  }
  const rec = Object.fromEntries(snap.fields) as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of snap.fields.keys()) {
    const folded = foldKey(k);
    if (k !== folded) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!snap.fields.has(k)) defects.push(`missing:${k}`);
  }
  for (const k of ["enabled", "smooth", "show_legend", "show_grid", "locked"]) {
    if (snap.fields.has(k) && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  const typeOk = typeof rec.chart_type === "string" &&
    (CHART_TYPES as readonly string[]).includes(rec.chart_type);
  if (snap.fields.has("chart_type") && !typeOk) defects.push("chart_type-not-allowed");
  if (snap.fields.has("series_count") && !intIn(rec.series_count, 1, 12)) {
    defects.push("series_count-out-of-range");
  }
  if (snap.fields.has("point_count") && !intIn(rec.point_count, 0, 99999)) {
    defects.push("point_count-out-of-range");
  }
  if (rec.chart_type === "pie" &&
      intIn(rec.series_count, 1, 12) && rec.series_count !== 1) {
    defects.push("pie-must-be-single-series");
  }
  if (rec.smooth === true &&
      (rec.chart_type === "scatter" || rec.chart_type === "bar" ||
       rec.chart_type === "pie")) {
    defects.push("smooth-not-allowed-for-type");
  }
  if (rec.chart_type === "pie" && rec.show_grid === true) {
    defects.push("pie-grid-not-allowed");
  }
  const tierOk = typeof rec.tier_required === "string" &&
    (CHART_TIERS as readonly string[]).includes(rec.tier_required);
  if (snap.fields.has("tier_required") && !tierOk) {
    defects.push("tier_required-not-allowed");
  }
  if (rec.locked === true && rec.tier_required === "free") {
    defects.push("locked-free-tier");
  }
  if (snap.fields.has("facade_ready") && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if (snap.fields.has("accepted") && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if (snap.fields.has("price") && rec.price !== null) {
    defects.push("price-claimed");
  }
  if (snap.fields.has("sellable") && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

/** 当前实盘默认声明: 折线图单系列、无数据点不冒充真数、平滑开、
 *  图例/网格开、未锁定免费档, 供组装后过严格校验. */
export function currentChartTypeClaim(): ChartTypeClaim {
  return {
    enabled: true,
    chart_type: "line",
    series_count: 1,
    point_count: 0,
    smooth: true,
    show_legend: true,
    show_grid: true,
    locked: false,
    tier_required: "free",
    facade_ready: false,
    accepted: false,
    price: null,
    sellable: 0,
  };
}

/** 图表类型中文标签: 声明先过严格校验, 不合法/disabled 返回
 *  空串 (fail-closed, 不假装有图); 锁定图标签带灰锁后缀,
 *  不冒充已开放. */
export function chartTypeLabel(claim: unknown): string {
  if (!validateChartTypeClaim(claim).ok) return "";
  const snap = ownSnapshot(claim, ALLOWED_KEYS);
  if (!snap.ok) return "";
  const c = Object.fromEntries(snap.fields) as unknown as ChartTypeClaim;
  if (!c.enabled) return "";
  const base = CHART_TYPE_LABELS_ZH[c.chart_type as ChartType];
  return c.locked ? `${base}·升级解锁` : base;
}

/** 图表是否可交互: 合法启用且未锁定才可交互, 非法/disabled/
 *  锁定恒不可交互 (灰锁不冒充可点). */
export function chartTypeInteractive(claim: unknown): boolean {
  if (!validateChartTypeClaim(claim).ok) return false;
  const snap = ownSnapshot(claim, ALLOWED_KEYS);
  if (!snap.ok) return false;
  const c = Object.fromEntries(snap.fields) as unknown as ChartTypeClaim;
  return c.enabled && !c.locked;
}

/** 规划图表类型: opts 精确键集严格校验, chartType 决定类型
 *  (六值白名单), locked 决定灰锁 (锁定时自动升 entry 档,
 *  不冒充免费升级门). 非法输入返回 ok=false + reason,
 *  不抛错, price 恒 null, purchasable 恒 false. */
export function planCockpitChartType(opts: {
  chartType?: string; locked?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
       sellable: 0 as const, price: null });
  const allowed = new Set(["chartType", "locked"]);
  const snap = ownSnapshot(opts, allowed);
  if (!snap.ok) return fail(snap.bad[0] ?? "opts-not-object");
  for (const k of snap.fields.keys()) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k)) return fail(`bad-key:${k}`);
  }
  const chartTypeIn = snap.fields.get("chartType") as string | undefined;
  const lockedIn = snap.fields.get("locked");
  if (lockedIn !== undefined && typeof lockedIn !== "boolean") {
    return fail("locked-not-boolean");
  }
  const locked = lockedIn ?? false;
  const claim: ChartTypeClaim = {
    ...currentChartTypeClaim(),
    chart_type: chartTypeIn ?? "line",
    locked,
    tier_required: locked ? "entry" : "free",
    // 饼图/散点/柱状规划时自动关平滑与饼图网格, 不冒充
    smooth: !["pie", "scatter", "bar"].includes(chartTypeIn ?? "line"),
    show_grid: (chartTypeIn ?? "line") !== "pie",
  };
  const verdict = validateChartTypeClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    label: chartTypeLabel(claim),
    interactive: chartTypeInteractive(claim),
    facade_ready: false as const,
    accepted: false as const,
    sellable: 0 as const,
    price: null,
    purchasable: false,
  };
}
