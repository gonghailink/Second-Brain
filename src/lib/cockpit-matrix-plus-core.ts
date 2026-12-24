// Cockpit matrix plus core — 矩阵社交 + 号入口 + 严格校验 (James
// 2026-12-24 16:18: 矩阵社交藏在输入框左侧 + 里, 点开选群/类型,
// 主界面不平铺; 最新界面 + 号灰锁). Pure logic, no bindings: the
// matrix-plus entry claim the canvas/CSS client renders left of the
// chat input. Facade is NOT finished: facade_ready pinned strictly
// false, purchasable pinned strictly false — 未完成/未开卖不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const MATRIX_PLUS_POSITIONS = ["left-of-input"] as const;
export type MatrixPlusPosition = (typeof MATRIX_PLUS_POSITIONS)[number];

export const MATRIX_PLUS_LOCK_STATES = ["grey-locked", "locked"] as const;
export type MatrixPlusLockState = (typeof MATRIX_PLUS_LOCK_STATES)[number];

export const MATRIX_PLUS_SEGMENTS = 5;

export const MATRIX_PLUS_LIMITS = {
  max_groups_min: 0, max_groups_max: 10,
  size_px_min: 24, size_px_max: 64,
  badge_count_min: 0, badge_count_max: 999,
} as const;

export interface MatrixPlusClaim {
  enabled: boolean;
  position: string;
  lock_state: string;
  segment_count: number;
  max_groups: number;
  size_px: number;
  badge_count: number;
  purchasable: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface MatrixPlusVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名一律规范化后比对.
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
  "α": "a", "ο": "o", "ρ": "p", "τ": "t",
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
  "enabled", "position", "lock_state", "segment_count", "max_groups",
  "size_px", "badge_count", "purchasable", "facade_ready", "accepted",
  "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
}

/** 严格校验一份矩阵 + 号声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠后查重); enabled 严格 boolean;
 *  position 只许 "left-of-input" (+ 号恒在输入框左侧, 主界面不平铺);
 *  lock_state 白名单 grey-locked/locked (未开通不冒充开放);
 *  segment_count 恒 5; max_groups 整数 0..10; size_px 有限数
 *  24..64; badge_count 整数 0..999 (示例数不冒充真数; 字符串数/
 *  NaN/Infinity/boolean/小数冒充整数一律拒); purchasable/
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateMatrixPlusClaim(input: unknown): MatrixPlusVerdict {
  const defects: string[] = [];
  const done = (): MatrixPlusVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) {
    defects.push("not-plain-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) {
      defects.push(`unknown-key:${k}`);
      continue;
    }
    if (seen.has(folded)) defects.push(`duplicate-key:${k}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!seen.has(k)) defects.push(`missing-key:${k}`);
  }
  if (defects.length > 0) return done();

  if (typeof rec.enabled !== "boolean") defects.push("bad-enabled");
  if (rec.position !== "left-of-input") defects.push("bad-position");
  if (!(MATRIX_PLUS_LOCK_STATES as readonly string[]).includes(
    rec.lock_state as string)) defects.push("bad-lock_state");
  if (rec.segment_count !== MATRIX_PLUS_SEGMENTS) {
    defects.push("bad-segment_count");
  }
  if (!isIntIn(rec.max_groups, MATRIX_PLUS_LIMITS.max_groups_min,
    MATRIX_PLUS_LIMITS.max_groups_max)) defects.push("bad-max_groups");
  if (!isFiniteNumber(rec.size_px) ||
    rec.size_px < MATRIX_PLUS_LIMITS.size_px_min ||
    rec.size_px > MATRIX_PLUS_LIMITS.size_px_max) {
    defects.push("bad-size_px");
  }
  if (!isIntIn(rec.badge_count, MATRIX_PLUS_LIMITS.badge_count_min,
    MATRIX_PLUS_LIMITS.badge_count_max)) defects.push("bad-badge_count");
  if (rec.purchasable !== false) defects.push("purchasable-not-false");
  if (rec.facade_ready !== false) defects.push("facade_ready-not-false");
  if (rec.accepted !== false) defects.push("accepted-not-false");
  if (rec.price !== null) defects.push("price-not-null");
  return done();
}

export function currentMatrixPlusClaim(): MatrixPlusClaim {
  return {
    enabled: true,
    position: "left-of-input",
    lock_state: "grey-locked",
    segment_count: MATRIX_PLUS_SEGMENTS,
    max_groups: 0,
    size_px: 40,
    badge_count: 0,
    purchasable: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** + 号入口 CSS: 输入框左侧圆形按钮, 灰锁态灰阶半透明不可点开矩阵.
 *  非法/禁用返回空串, 不假装能开. */
export function matrixPlusCss(claim: unknown): string {
  if (!validateMatrixPlusClaim(claim).ok) return "";
  const c = claim as MatrixPlusClaim;
  if (!c.enabled) return "";
  const size = Math.round(c.size_px);
  const grey = c.lock_state === "grey-locked";
  return [
    `width:${size}px`,
    `height:${size}px`,
    "border-radius:50%",
    grey ? "filter:grayscale(1)" : "filter:grayscale(0.6)",
    grey ? "opacity:0.45" : "opacity:0.6",
    "cursor:not-allowed",
  ].join(";");
}

export interface MatrixPlusPlan {
  ok: boolean;
  facade_ready: false;
  purchasable: false;
  css: string;
  defects: string[];
}

/** 规划一次 + 号入口: opts 精确键集 {reducedMotion}; reducedMotion
 *  只去灰阶滤镜不解锁; 非法返回 ok=false+defects. */
export function planCockpitMatrixPlus(
  claim: unknown,
  opts: unknown,
): MatrixPlusPlan {
  const defects: string[] = [];
  const done = (css: string): MatrixPlusPlan => ({
    ok: defects.length === 0,
    facade_ready: false,
    purchasable: false,
    css: defects.length === 0 ? css : "",
    defects,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    defects.push("opts-not-object");
    return done("");
  }
  const o = opts as Record<string, unknown>;
  for (const k of Object.keys(o)) {
    if (k !== "reducedMotion") defects.push(`unknown-opt:${k}`);
  }
  if ("reducedMotion" in o && typeof o.reducedMotion !== "boolean") {
    defects.push("bad-reducedMotion");
  }
  const verdict = validateMatrixPlusClaim(claim);
  defects.push(...verdict.defects);
  if (defects.length > 0) return done("");
  let css = matrixPlusCss(claim);
  if (o.reducedMotion === true && css !== "") {
    css = css.replace(/filter:grayscale\([^)]*\)/, "filter:none");
  }
  return done(css);
}
