// Cockpit mobile layout core — 手机单栏布局 + 严格校验 (James
// 2026-12-23 奢侈又强大/适应手机; 2026-12-24 最新手机界面: 顶部六图
// 2真实/4锁定、分类两列、聊天区、底部输入框, 矩阵 + 号在输入框左侧
// 灰锁, 弹窗在输入框上方). Pure logic, no bindings.
// Facade is NOT finished: facade_ready pinned strictly false, any claim
// otherwise rejected — 未完成不冒充. accepted=false, price=null until
// Commander acceptance / James pricing. Not deployed.
export const MOBILE_LAYOUT_MODES = ["single-column"] as const;
export type MobileLayoutMode = (typeof MOBILE_LAYOUT_MODES)[number];

export const MOBILE_LAYOUT_LIMITS = {
  breakpoint_px_min: 320, breakpoint_px_max: 1024,
  chart_columns_min: 1, chart_columns_max: 3,
  category_columns_min: 1, category_columns_max: 2,
  gap_px_min: 0, gap_px_max: 24,
  padding_px_min: 8, padding_px_max: 32,
  input_height_px_min: 40, input_height_px_max: 96,
} as const;

export interface MobileLayoutClaim {
  enabled: boolean;
  layout_mode: string;
  breakpoint_px: number;
  chart_columns: number;
  category_columns: number;
  gap_px: number;
  padding_px: number;
  input_height_px: number;
  matrix_plus_position: string;
  popup_anchor: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface MobileLayoutVerdict {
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
  "enabled", "layout_mode", "breakpoint_px", "chart_columns",
  "category_columns", "gap_px", "padding_px", "input_height_px",
  "matrix_plus_position", "popup_anchor",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

// Own-face snapshot: only own enumerable data descriptors count,
// read once. Inherited fields read absent (never impersonate a
// declared mobile-layout claim), accessors are never invoked,
// and hidden/symbol/ghost keys reject by name.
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
  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(input);
  } catch {
    return { fields, defects: ["snapshot-failed"] };
  }
  for (const k of keys) {
    if (typeof k !== "string") {
      defects.push(`bad-key:${String(k)}`);
      continue;
    }
    const folded = foldKey(k);
    const canonical = exactCase ? k === folded
      : k.toLowerCase() === folded;
    if (!canonical || !allowed.has(k)) {
      defects.push(`bad-key:${k}`);
    }
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
    let d: PropertyDescriptor | undefined;
    try {
      d = Object.getOwnPropertyDescriptor(input, k);
    } catch {
      defects.push(`bad-key:${k}`);
      continue;
    }
    if (!d || !d.enumerable) {
      defects.push(`bad-key:${k}`);
      continue;
    }
    if (!("value" in d)) {
      defects.push(`accessor:${k}`);
      continue;
    }
    if (allowed.has(k) && canonical) fields.set(k, d.value);
  }
  return { fields, defects };
}

function checkIntRange(
  rec: Map<string, unknown>, key: string,
  min: number, max: number, defects: string[],
): void {
  if (!rec.has(key)) return;
  const v = rec.get(key);
  if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
    defects.push(`${key}-out-of-range`);
  }
}

/** 严格校验一份手机布局声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重); enabled 严格 boolean;
 *  layout_mode 白名单 single-column (顶部六图/分类两列/聊天/底部输入
 *  单栏钉死); breakpoint 320..1024 / chart_columns 1..3 /
 *  category_columns 1..2 / gap 0..24 / padding 8..32 /
 *  input_height 40..96 整数, 且每图表列净宽不得低于 96px
 *  (断点-两边padding-列间隙 >= 列数*96, 内容区不被挤没); matrix_plus_position 恒 left-of-input
 *  (James 2026-12-24: 矩阵藏 + 号在输入框左侧, 主界面不平铺);
 *  popup_anchor 恒 above-input (弹窗在输入框上方不遮输入/按钮);
 *  字符串数/NaN/Infinity/boolean 冒充数一律拒; facade_ready/accepted
 *  恒严格 false; price 恒 null. Fail-closed, 不抛错. */
function validateWithFields(input: unknown): {
  verdict: MobileLayoutVerdict;
  fields: Map<string, unknown>;
} {
  const snap = ownSnapshot(input, ALLOWED_KEYS);
  if (!snap) {
    return {
      verdict: {
        ok: false,
        facade_ready: false,
        sellable: 0,
        defects: ["not-object"],
      },
      fields: new Map(),
    };
  }
  const defects = [...snap.defects];
  const rec = snap.fields;
  const done = () => ({
    verdict: {
      ok: defects.length === 0,
      facade_ready: false as const,
      sellable: 0 as const,
      defects,
    },
    fields: rec,
  });
  for (const k of ALLOWED_KEYS) {
    if (!rec.has(k) && !defects.includes(`accessor:${k}`)) {
      defects.push(`missing:${k}`);
    }
  }
  if (rec.has("enabled") && typeof rec.get("enabled") !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if (rec.has("layout_mode") &&
      !(MOBILE_LAYOUT_MODES as readonly string[]).includes(
        rec.get("layout_mode") as string)) {
    defects.push("layout-mode-not-allowed");
  }
  const L = MOBILE_LAYOUT_LIMITS;
  checkIntRange(rec, "breakpoint_px",
    L.breakpoint_px_min, L.breakpoint_px_max, defects);
  checkIntRange(rec, "chart_columns",
    L.chart_columns_min, L.chart_columns_max, defects);
  checkIntRange(rec, "category_columns",
    L.category_columns_min, L.category_columns_max, defects);
  checkIntRange(rec, "gap_px", L.gap_px_min, L.gap_px_max, defects);
  checkIntRange(rec, "padding_px",
    L.padding_px_min, L.padding_px_max, defects);
  checkIntRange(rec, "input_height_px",
    L.input_height_px_min, L.input_height_px_max, defects);
  const nums = ["breakpoint_px", "chart_columns", "gap_px", "padding_px"]
    .map((k) => rec.get(k));
  if (nums.every(isFiniteNumber)) {
    const [breakpoint, cols, gap, padding] = nums as number[];
    if (breakpoint - 2 * padding - (cols - 1) * gap < cols * 96) {
      defects.push("chart-column-too-narrow");
    }
  }
  if (rec.has("matrix_plus_position") &&
      rec.get("matrix_plus_position") !== "left-of-input") {
    defects.push("matrix-plus-position-not-left-of-input");
  }
  if (rec.has("popup_anchor") && rec.get("popup_anchor") !== "above-input") {
    defects.push("popup-anchor-not-above-input");
  }
  if (rec.has("facade_ready") && rec.get("facade_ready") !== false) {
    defects.push("facade-claimed-ready");
  }
  if (rec.has("accepted") && rec.get("accepted") !== false) {
    defects.push("accepted-claimed");
  }
  if (rec.has("price") && rec.get("price") !== null) {
    defects.push("price-claimed");
  }
  return done();
}

export function validateMobileLayoutClaim(
  input: unknown,
): MobileLayoutVerdict {
  return validateWithFields(input).verdict;
}

/** 当前实盘默认声明: 断点 430 / 图表 2 列 (六图 2真实/4锁定) /
 *  分类 2 列 / 间隙 12 / 边距 16 / 输入高 56, 矩阵 + 号输入框左侧,
 *  弹窗输入框上方. */
export function currentMobileLayoutClaim(): MobileLayoutClaim {
  return {
    enabled: true,
    layout_mode: "single-column",
    breakpoint_px: 430,
    chart_columns: 2,
    category_columns: 2,
    gap_px: 12,
    padding_px: 16,
    input_height_px: 56,
    matrix_plus_position: "left-of-input",
    popup_anchor: "above-input",
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 手机单栏 CSS: 合法且 enabled 时返回单栏+图表列定义串; 不合法或
 *  disabled 返回空串 fail-closed, 不假装排版. */
export function mobileLayoutCss(claim: unknown): string {
  const { verdict, fields } = validateWithFields(claim);
  if (!verdict.ok || fields.get("enabled") !== true) return "";
  return `grid-template-columns:repeat(${fields.get("chart_columns")},1fr);` +
    `gap:${fields.get("gap_px")}px;padding:${fields.get("padding_px")}px;` +
    `--input-height:${fields.get("input_height_px")}px`;
}

/** 规划手机布局: opts 精确键集严格校验 (camelCase 合法, 同形字键
 *  仍挡). 非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitMobileLayout(opts: {
  breakpointPx?: number; chartColumns?: number;
  categoryColumns?: number; gapPx?: number;
  paddingPx?: number; inputHeightPx?: number;
} = {}) {
  const fail = (reason: string) => ({
    ok: false as const,
    reason,
    facade_ready: false as const,
    sellable: 0 as const,
    price: null,
  });
  const allowed = new Set(["breakpointPx", "chartColumns",
    "categoryColumns", "gapPx", "paddingPx", "inputHeightPx"]);
  const snap = ownSnapshot(opts, allowed, false);
  if (!snap) return fail("opts-not-object");
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  const opt = (key: string) => snap.fields.get(key);
  const claim: MobileLayoutClaim = {
    ...currentMobileLayoutClaim(),
    ...(opt("breakpointPx") !== undefined
      ? { breakpoint_px: opt("breakpointPx") as number } : {}),
    ...(opt("chartColumns") !== undefined
      ? { chart_columns: opt("chartColumns") as number } : {}),
    ...(opt("categoryColumns") !== undefined
      ? { category_columns: opt("categoryColumns") as number } : {}),
    ...(opt("gapPx") !== undefined ? { gap_px: opt("gapPx") as number } : {}),
    ...(opt("paddingPx") !== undefined
      ? { padding_px: opt("paddingPx") as number } : {}),
    ...(opt("inputHeightPx") !== undefined
      ? { input_height_px: opt("inputHeightPx") as number } : {}),
  };
  const verdict = validateMobileLayoutClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: mobileLayoutCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    sellable: 0 as const,
    price: null,
    purchasable: false,
    summary_zh: `手机单栏 · 图表${claim.chart_columns}列/分类${claim.category_columns}列` +
      ` · 断点${claim.breakpoint_px}px`,
  };
}
