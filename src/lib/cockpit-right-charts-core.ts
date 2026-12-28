// Cockpit right charts core — 右栏 CHARTS 六图面板 + 严格校验
// (2026-12-24 最新桌面界面: 右栏 CHARTS 六图、知识节点/链接数、
// 其余 upgrade 锁定). Pure logic, no bindings. 示例数字必须明标
// example, 不冒充大脑真数. Facade NOT finished: facade_ready
// pinned strictly false. accepted=false, price=null until
// Commander acceptance / James pricing. Not deployed.
export const RIGHT_CHARTS_TOTAL = 6;
export const RIGHT_CHARTS_TITLE = "CHARTS";
export const RIGHT_CHARTS_DATA_SOURCES = ["example", "brain", "none"] as const;
export type RightChartsDataSource =
  (typeof RIGHT_CHARTS_DATA_SOURCES)[number];

export interface RightChartsClaim {
  enabled: boolean;
  panel_title: string;
  total_charts: number;
  real_charts: number;
  locked_charts: number;
  knowledge_nodes: number;
  knowledge_links: number;
  data_source: string;
  example_data: boolean;
  width_px: number;
  gap_px: number;
  show_upgrade_hint: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface RightChartsVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
  "ο": "o", "α": "a",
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
  "enabled", "panel_title", "total_charts", "real_charts",
  "locked_charts", "knowledge_nodes", "knowledge_links",
  "data_source", "example_data", "width_px", "gap_px",
  "show_upgrade_hint", "facade_ready", "accepted", "price",
]);

// Own-face snapshot: only own enumerable data descriptors
// count, read once. Inherited fields read absent (never
// impersonate a declared charts claim), accessors are never
// invoked, and hidden/symbol/ghost keys reject by name.
type OwnSnap = {
  fields: Map<string, unknown>;
  defects: string[];
};
function ownSnapshot(
  input: unknown, allowed: ReadonlySet<string>,
  exactCase = true,
): OwnSnap | null {
  if (typeof input !== "object" || input === null ||
      Array.isArray(input)) return null;
  const fields = new Map<string, unknown>();
  const defects: string[] = [];
  const seen = new Set<string>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") {
      defects.push("symbol-key");
      continue;
    }
    const f = foldKey(k);
    if (seen.has(f)) defects.push(`duplicate-key:${k}`);
    seen.add(f);
    const canonical = exactCase ? k === f
      : k.toLowerCase() === f;
    if (!canonical || !allowed.has(k)) {
      defects.push(`unknown-key:${k}`);
    }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable) {
      defects.push(`hidden-key:${k}`);
      continue;
    }
    if (!("value" in d)) {
      defects.push(`accessor-key:${k}`);
      continue;
    }
    if (allowed.has(k) && canonical) fields.set(k, d.value);
  }
  return { fields, defects };
}

function isIntIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
}
function isFiniteIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
}

/** 严格校验右栏六图声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键拒, 折叠查重); panel_title 恒 "CHARTS";
 *  total 恒 6, real+locked=6; 知识节点/链接非负安全整数且
 *  links>=nodes-1 或同为 0 的连通下限不强求——只查 data_source
 *  对版: example 必须 example_data=true, brain 必须
 *  example_data=false, none 必须两数同 0; width 280..520,
 *  gap 0..32; facade_ready/accepted 恒严格 false, price 恒
 *  null. Fail-closed, 不抛错. */
function validateWithFields(input: unknown): {
  verdict: RightChartsVerdict;
  fields: Map<string, unknown>;
} {
  const defects: string[] = [];
  const done = (fields: Map<string, unknown>) => ({
    verdict: {
      ok: defects.length === 0,
      facade_ready: false as const,
      sellable: 0 as const,
      defects,
    },
    fields,
  });
  const snap = ownSnapshot(input, ALLOWED_KEYS);
  if (!snap) {
    defects.push("not-object");
    return done(new Map());
  }
  const proto = Object.getPrototypeOf(input as object);
  if (proto !== Object.prototype && proto !== null) {
    defects.push("not-plain-object");
    return done(new Map());
  }
  defects.push(...snap.defects);
  const obj: Record<string, unknown> =
    Object.fromEntries(snap.fields);
  for (const k of ALLOWED_KEYS) {
    if (!snap.fields.has(k)) {
      defects.push(`missing-key:${k}`);
    }
  }
  if (typeof obj.enabled !== "boolean") defects.push("enabled-not-boolean");
  if (obj.panel_title !== RIGHT_CHARTS_TITLE) defects.push("panel-title");
  if (obj.total_charts !== RIGHT_CHARTS_TOTAL) defects.push("total-charts");
  if (!isIntIn(obj.real_charts, 0, 6)) defects.push("real-charts");
  if (!isIntIn(obj.locked_charts, 0, 6)) defects.push("locked-charts");
  if (
    isIntIn(obj.real_charts, 0, 6) && isIntIn(obj.locked_charts, 0, 6) &&
    obj.real_charts + obj.locked_charts !== RIGHT_CHARTS_TOTAL
  ) defects.push("charts-sum");
  if (!isIntIn(obj.knowledge_nodes, 0, Number.MAX_SAFE_INTEGER)) {
    defects.push("knowledge-nodes");
  }
  if (!isIntIn(obj.knowledge_links, 0, Number.MAX_SAFE_INTEGER)) {
    defects.push("knowledge-links");
  }
  const src = obj.data_source;
  if (
    typeof src !== "string" ||
    !(RIGHT_CHARTS_DATA_SOURCES as readonly string[]).includes(src)
  ) defects.push("data-source");
  if (typeof obj.example_data !== "boolean") {
    defects.push("example-data-not-boolean");
  }
  if (src === "example" && obj.example_data !== true) {
    defects.push("example-unlabelled");
  }
  if (src === "brain" && obj.example_data !== false) {
    defects.push("brain-labelled-example");
  }
  if (
    src === "none" &&
    (obj.knowledge_nodes !== 0 || obj.knowledge_links !== 0 ||
      obj.example_data !== false)
  ) defects.push("none-with-counts");
  if (!isFiniteIn(obj.width_px, 280, 520)) defects.push("width-px");
  if (!isFiniteIn(obj.gap_px, 0, 32)) defects.push("gap-px");
  if (typeof obj.show_upgrade_hint !== "boolean") {
    defects.push("show-upgrade-hint-not-boolean");
  }
  if (obj.facade_ready !== false) defects.push("facade-ready-not-false");
  if (obj.accepted !== false) defects.push("accepted-not-false");
  if (obj.price !== null) defects.push("price-not-null");
  return done(snap.fields);
}

export function validateRightChartsClaim(
  input: unknown,
): RightChartsVerdict {
  return validateWithFields(input).verdict;
}

/** 当前声明: 对齐 2026-12-24 设计稿右栏 2 真实/4 锁定,
 *  节点1284/链接3517 为示例数明标 example, 不冒充真数. */
export function currentRightChartsClaim(): RightChartsClaim {
  return {
    enabled: true,
    panel_title: RIGHT_CHARTS_TITLE,
    total_charts: 6,
    real_charts: 2,
    locked_charts: 4,
    knowledge_nodes: 1284,
    knowledge_links: 3517,
    data_source: "example",
    example_data: true,
    width_px: 360,
    gap_px: 12,
    show_upgrade_hint: true,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

export interface RightChartCell {
  index: number;
  locked: boolean;
  show_upgrade_hint: boolean;
}

function cellsFromFields(
  fields: Map<string, unknown>,
): RightChartCell[] {
  if (fields.get("enabled") !== true) return [];
  const real = fields.get("real_charts") as number;
  const hint = fields.get("show_upgrade_hint") === true;
  return Array.from({ length: RIGHT_CHARTS_TOTAL }, (_, i) => ({
    index: i,
    locked: i >= real,
    show_upgrade_hint: i >= real && hint,
  }));
}

/** 六格排布: 前 real 格开放, 其余锁定; 非法/disabled 返空.
 *  只吃校验同一快照, 不回读原对象 (无 TOCTOU). */
export function rightChartsCells(claim: unknown): RightChartCell[] {
  const { verdict, fields } = validateWithFields(claim);
  if (!verdict.ok) return [];
  return cellsFromFields(fields);
}

const PLAN_KEYS = new Set(["reducedMotion"]);

export function planCockpitRightCharts(
  claim: unknown,
  opts: unknown,
): { ok: boolean; reason?: string; sellable: 0;
  cells: RightChartCell[] } {
  const { verdict: v, fields } = validateWithFields(claim);
  if (!v.ok) {
    return { ok: false, reason: v.defects[0],
      sellable: 0, cells: [] };
  }
  const snap = ownSnapshot(opts, PLAN_KEYS, false);
  if (!snap) {
    return { ok: false, reason: "opts-not-object",
      sellable: 0, cells: [] };
  }
  if (snap.defects.length > 0) {
    const d = snap.defects[0];
    const reason = d.startsWith("unknown-key:")
      ? `unknown-opts-key:${d.slice("unknown-key:".length)}`
      : d;
    return { ok: false, reason, sellable: 0, cells: [] };
  }
  if (snap.fields.has("reducedMotion") &&
      typeof snap.fields.get("reducedMotion") !== "boolean") {
    return { ok: false, reason: "reduced-motion-not-boolean",
      sellable: 0, cells: [] };
  }
  return { ok: true, sellable: 0, cells: cellsFromFields(fields) };
}
