// Cockpit chart grid core — 六格图表网格严格校验 (James 2026-12-24
// 最新界面: 右侧 CHARTS 六图/六格自设置/六模板/浓度; 会员锁定图灰锁).
// Pure logic, no bindings: validates a chart-grid claim the cockpit
// renders. Facade is NOT finished: facade_ready pinned strictly false,
// any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const CHART_GRID_TEMPLATES = [
  "crystal", "clear", "glass", "nebula", "aurora", "solid",
] as const;
export type ChartGridTemplate = (typeof CHART_GRID_TEMPLATES)[number];

export const CHART_GRID_LIMITS = {
  cells_exact: 6,
  columns_min: 1, columns_max: 6,
  rows_min: 1, rows_max: 6,
  gap_px_min: 0, gap_px_max: 32,
  cell_min_px_min: 80, cell_min_px_max: 480,
  concentration_min: 0, concentration_max: 100,
  span_min: 1, span_max: 3,
  chart_id_max_len: 64,
} as const;

export interface ChartGridCell {
  chart_id: string;
  locked: boolean;
  span: number;
}

export interface ChartGridClaim {
  enabled: boolean;
  columns: number;
  rows: number;
  gap_px: number;
  cell_min_px: number;
  template: ChartGridTemplate;
  concentration: number;
  cells: ChartGridCell[];
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
  sellable: 0;
}

export interface ChartGridVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// 同形字折叠: 西里尔/全角/零宽伪装键名一律规范化后比对.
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
  "enabled", "columns", "rows", "gap_px", "cell_min_px", "template",
  "concentration", "cells", "facade_ready", "accepted", "price", "sellable",
]);
const CELL_KEYS = new Set(["chart_id", "locked", "span"]);
const CHART_ID_RE = /^[a-z][a-z0-9_-]*$/;

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
}

/** 严格校验一份六格图表网格声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重); enabled 严格 boolean;
 *  columns/rows 整数 1..6 且 columns*rows>=6 (六格放得下);
 *  gap_px 有限数 0..32; cell_min_px 整数 80..480;
 *  template 六模板白名单; concentration 整数 0..100;
 *  cells 恰 6 格, 每格精确键集 {chart_id,locked,span},
 *  chart_id 小写模式且不重复, locked 严格 boolean (会员锁定灰锁),
 *  span 整数 1..3 且不超 columns; 字符串数/NaN/Infinity/boolean
 *  冒充数一律拒; facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateChartGridClaim(input: unknown): ChartGridVerdict {
  const defects: string[] = [];
  const done = (): ChartGridVerdict => ({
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
    if (!Object.prototype.hasOwnProperty.call(rec, k)) {
      defects.push(`missing-key:${k}`);
    }
  }
  if (typeof rec.enabled !== "boolean") defects.push("enabled-not-boolean");
  const colsOk = isIntIn(
    rec.columns, CHART_GRID_LIMITS.columns_min, CHART_GRID_LIMITS.columns_max);
  const rowsOk = isIntIn(
    rec.rows, CHART_GRID_LIMITS.rows_min, CHART_GRID_LIMITS.rows_max);
  if (!colsOk) defects.push("columns-out-of-range");
  if (!rowsOk) defects.push("rows-out-of-range");
  if (colsOk && rowsOk &&
      (rec.columns as number) * (rec.rows as number) <
        CHART_GRID_LIMITS.cells_exact) {
    defects.push("grid-too-small-for-six-cells");
  }
  if (!isFiniteNumber(rec.gap_px) ||
      rec.gap_px < CHART_GRID_LIMITS.gap_px_min ||
      rec.gap_px > CHART_GRID_LIMITS.gap_px_max) {
    defects.push("gap-px-out-of-range");
  }
  if (!isIntIn(rec.cell_min_px,
      CHART_GRID_LIMITS.cell_min_px_min, CHART_GRID_LIMITS.cell_min_px_max)) {
    defects.push("cell-min-px-out-of-range");
  }
  if (typeof rec.template !== "string" ||
      !(CHART_GRID_TEMPLATES as readonly string[]).includes(rec.template)) {
    defects.push("template-not-whitelisted");
  }
  if (!isIntIn(rec.concentration,
      CHART_GRID_LIMITS.concentration_min,
      CHART_GRID_LIMITS.concentration_max)) {
    defects.push("concentration-out-of-range");
  }

  if (!Array.isArray(rec.cells)) {
    defects.push("cells-not-array");
  } else {
    if (rec.cells.length !== CHART_GRID_LIMITS.cells_exact) {
      defects.push("cells-not-exactly-six");
    }
    const ids = new Set<string>();
    rec.cells.forEach((c, i) => {
      if (typeof c !== "object" || c === null || Array.isArray(c)) {
        defects.push(`cell-${i}-not-object`);
        return;
      }
      const cell = c as Record<string, unknown>;
      const cellSeen = new Set<string>();
      for (const k of Object.keys(cell)) {
        const folded = foldKey(k);
        if (k !== folded || !CELL_KEYS.has(k)) {
          defects.push(`cell-${i}-bad-key:${k}`);
        }
        if (cellSeen.has(folded)) defects.push(`cell-${i}-dup-key:${folded}`);
        cellSeen.add(folded);
      }
      for (const k of CELL_KEYS) {
        if (!Object.prototype.hasOwnProperty.call(cell, k)) {
          defects.push(`cell-${i}-missing-key:${k}`);
        }
      }
      if (typeof cell.chart_id !== "string" ||
          cell.chart_id.length > CHART_GRID_LIMITS.chart_id_max_len ||
          !CHART_ID_RE.test(cell.chart_id)) {
        defects.push(`cell-${i}-bad-chart-id`);
      } else if (ids.has(cell.chart_id)) {
        defects.push(`cell-${i}-dup-chart-id:${cell.chart_id}`);
      } else {
        ids.add(cell.chart_id);
      }
      if (typeof cell.locked !== "boolean") {
        defects.push(`cell-${i}-locked-not-boolean`);
      }
      if (!isIntIn(cell.span,
          CHART_GRID_LIMITS.span_min, CHART_GRID_LIMITS.span_max)) {
        defects.push(`cell-${i}-span-out-of-range`);
      } else if (colsOk && (cell.span as number) > (rec.columns as number)) {
        defects.push(`cell-${i}-span-exceeds-columns`);
      }
    });
  }

  if (rec.facade_ready !== false) defects.push("facade-ready-not-false");
  if (rec.accepted !== false) defects.push("accepted-not-false");
  if (rec.price !== null) defects.push("price-not-null");
  if (rec.sellable !== 0) defects.push("sellable-claimed");
  return done();
}

/** 当前默认六格声明: 2列x3行, Crystal 模板, 浓度100, 前两图开后四图
 *  会员锁定灰锁 (与 2026-12-24 最新界面手机版 2真/4锁对齐). */
export function currentChartGridClaim(): ChartGridClaim {
  return {
    enabled: true,
    columns: 2,
    rows: 3,
    gap_px: 12,
    cell_min_px: 160,
    template: "crystal",
    concentration: 100,
    cells: [
      { chart_id: "knowledge_nodes", locked: false, span: 1 },
      { chart_id: "knowledge_links", locked: false, span: 1 },
      { chart_id: "chart_3", locked: true, span: 1 },
      { chart_id: "chart_4", locked: true, span: 1 },
      { chart_id: "chart_5", locked: true, span: 1 },
      { chart_id: "chart_6", locked: true, span: 1 },
    ],
    facade_ready: false,
    accepted: false,
    price: null,
    sellable: 0,
  };
}

/** 网格 CSS 串: 合法且 enabled 出 grid 模板列/行/间距;
 *  非法/禁用返回空串 (fail-closed 不假装排版). */
export function chartGridCss(claim: unknown): string {
  const v = validateChartGridClaim(claim);
  if (!v.ok) return "";
  const c = claim as ChartGridClaim;
  if (!c.enabled) return "";
  return [
    "display:grid",
    `grid-template-columns:repeat(${c.columns},minmax(${c.cell_min_px}px,1fr))`,
    `grid-template-rows:repeat(${c.rows},1fr)`,
    `gap:${c.gap_px}px`,
  ].join(";");
}

export interface ChartGridPlan {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  reason: string | null;
  css: string;
  unlocked: number;
  locked: number;
}

const PLAN_KEYS = new Set(["claim", "reducedMotion"]);

/** 规划六格网格: opts 精确键集 {claim, reducedMotion?} 严格校验
 *  (同形字键仍挡); reducedMotion 不改网格几何只作标记透传校验;
 *  非法返回 ok=false+reason, 不施工不冒充. */
export function planCockpitChartGrid(opts: unknown): ChartGridPlan {
  const fail = (reason: string): ChartGridPlan => ({
    ok: false, facade_ready: false, sellable: 0, reason, css: "", unlocked: 0, locked: 0,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("not-object");
  }
  const rec = opts as Record<string, unknown>;
  for (const k of Object.keys(rec)) {
    if (!PLAN_KEYS.has(k)) return fail(`bad-key:${k}`);
  }
  if (!Object.prototype.hasOwnProperty.call(rec, "claim")) {
    return fail("missing-key:claim");
  }
  if ("reducedMotion" in rec && typeof rec.reducedMotion !== "boolean") {
    return fail("reducedMotion-not-boolean");
  }
  const v = validateChartGridClaim(rec.claim);
  if (!v.ok) return fail(v.defects[0] ?? "invalid-claim");
  const c = rec.claim as ChartGridClaim;
  const locked = c.cells.filter((cell) => cell.locked).length;
  return {
    ok: true,
    facade_ready: false,
    sellable: 0,
    reason: null,
    css: chartGridCss(c),
    unlocked: c.cells.length - locked,
    locked,
  };
}
