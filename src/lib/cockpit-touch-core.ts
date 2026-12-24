// Cockpit touch core — 全息触摸层 + 严格校验 (James 2026-12-23
// 奢侈又强大: 边框/主界面全息触摸动感互动, 手机按钮可全息点击;
// 2026-12-24 最新界面手机/桌面双端). Pure logic, no bindings.
// Facade is NOT finished: facade_ready pinned strictly false, any
// claim otherwise rejected — 未完成不冒充. accepted=false,
// price=null until Commander acceptance / James pricing. Not deployed.
export const TOUCH_GESTURES = [
  "tap", "long-press", "swipe", "pinch", "drag",
] as const;
export type TouchGesture = (typeof TOUCH_GESTURES)[number];

export const TOUCH_FEEDBACK = [
  "none", "ripple", "glow", "ripple-glow",
] as const;

export const TOUCH_LIMITS = {
  target_min_px_min: 44, target_min_px_max: 96,
  tap_slop_px_min: 0, tap_slop_px_max: 32,
  long_press_ms_min: 200, long_press_ms_max: 1200,
  swipe_threshold_px_min: 12, swipe_threshold_px_max: 160,
  ripple_ms_min: 0, ripple_ms_max: 1200,
} as const;

export interface TouchClaim {
  enabled: boolean;
  target_min_px: number;
  tap_slop_px: number;
  long_press_ms: number;
  swipe_threshold_px: number;
  ripple_ms: number;
  feedback: string;
  gestures: string[];
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface TouchVerdict {
  ok: boolean;
  facade_ready: false;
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
  "enabled", "target_min_px", "tap_slop_px", "long_press_ms",
  "swipe_threshold_px", "ripple_ms", "feedback", "gestures",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份全息触摸声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒); enabled 严格 boolean; target_min_px 44..96 (触摸
 *  目标不许小于 44px, 小按钮冒充可点拒); tap_slop_px 0..32;
 *  long_press_ms 200..1200; swipe_threshold_px 12..160; ripple_ms
 *  0..1200 (字符串数/NaN/Infinity/boolean 冒充数一律拒); feedback
 *  白名单, none 时 ripple_ms 恒 0 不冒充有反馈; gestures 1..5 项
 *  白名单无重复; facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateTouchClaim(input: unknown): TouchVerdict {
  const defects: string[] = [];
  const done = (): TouchVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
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
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const ranged: Array<[string, number, number]> = [
    ["target_min_px", TOUCH_LIMITS.target_min_px_min,
      TOUCH_LIMITS.target_min_px_max],
    ["tap_slop_px", TOUCH_LIMITS.tap_slop_px_min,
      TOUCH_LIMITS.tap_slop_px_max],
    ["long_press_ms", TOUCH_LIMITS.long_press_ms_min,
      TOUCH_LIMITS.long_press_ms_max],
    ["swipe_threshold_px", TOUCH_LIMITS.swipe_threshold_px_min,
      TOUCH_LIMITS.swipe_threshold_px_max],
    ["ripple_ms", TOUCH_LIMITS.ripple_ms_min, TOUCH_LIMITS.ripple_ms_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("feedback" in rec &&
      !(TOUCH_FEEDBACK as readonly string[]).includes(
        rec.feedback as string)) {
    defects.push("feedback-not-allowed");
  }
  if (rec.feedback === "none" && isFiniteNumber(rec.ripple_ms) &&
      rec.ripple_ms !== 0) {
    defects.push("none-feedback-with-ripple");
  }
  if ("gestures" in rec) {
    const g = rec.gestures;
    if (!Array.isArray(g) || g.length < 1 || g.length > 5 ||
        g.some((x) => !(TOUCH_GESTURES as readonly string[]).includes(
          x as string)) ||
        new Set(g).size !== g.length) {
      defects.push("gestures-not-allowed");
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 触摸开, 目标 48px, 五手势全开, 水波+辉光反馈. */
export function currentTouchClaim(): TouchClaim {
  return {
    enabled: true,
    target_min_px: 48,
    tap_slop_px: 10,
    long_press_ms: 500,
    swipe_threshold_px: 48,
    ripple_ms: 420,
    feedback: "ripple-glow",
    gestures: [...TOUCH_GESTURES],
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 触摸目标 CSS: 合法且 enabled 才出 min 尺寸+touch-action 串,
 *  非法/禁用返回空串 (fail-closed, 不假装可点). */
export function touchTargetCss(claim: unknown): string {
  if (!validateTouchClaim(claim).ok) return "";
  const c = claim as TouchClaim;
  if (!c.enabled) return "";
  return `min-width:${c.target_min_px}px;min-height:${c.target_min_px}px;` +
    `touch-action:manipulation;-webkit-tap-highlight-color:transparent;`;
}

/** 手势判定: 位移/时长先过声明校验; 未启用/手势未开通返回 "none".
 *  长按须时长达标且位移在 slop 内; 滑动须位移达阈值; 其余 tap. */
export function classifyTouchGesture(
  claim: unknown, dx: unknown, dy: unknown, durationMs: unknown,
): string {
  if (!validateTouchClaim(claim).ok) return "none";
  const c = claim as TouchClaim;
  if (!c.enabled) return "none";
  if (!isFiniteNumber(dx) || !isFiniteNumber(dy) ||
      !isFiniteNumber(durationMs) || durationMs < 0) return "none";
  const dist = Math.hypot(dx, dy);
  if (dist >= c.swipe_threshold_px) {
    return c.gestures.includes("swipe") ? "swipe" : "none";
  }
  if (dist <= c.tap_slop_px && durationMs >= c.long_press_ms) {
    return c.gestures.includes("long-press") ? "long-press" : "none";
  }
  if (dist <= c.tap_slop_px) {
    return c.gestures.includes("tap") ? "tap" : "none";
  }
  return "none";
}

/** 规划触摸: opts 精确键集严格校验; reducedMotion 关水波反馈
 *  (ripple_ms=0, feedback 降 glow/none), 非法返回 ok=false+reason,
 *  不抛错, price 恒 null. */
export function planCockpitTouch(opts: {
  enabled?: boolean; targetMinPx?: number; feedback?: string;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "enabled", "targetMinPx", "feedback", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.enabled !== undefined && typeof opts.enabled !== "boolean") {
    return fail("enabled-must-be-boolean");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: TouchClaim = {
    ...currentTouchClaim(),
    ...(opts.enabled !== undefined ? { enabled: opts.enabled } : {}),
    ...(opts.targetMinPx !== undefined
      ? { target_min_px: opts.targetMinPx } : {}),
    ...(opts.feedback !== undefined ? { feedback: opts.feedback } : {}),
  };
  if (opts.reducedMotion === true) {
    claim.ripple_ms = 0;
    if (claim.feedback === "ripple") claim.feedback = "none";
    if (claim.feedback === "ripple-glow") claim.feedback = "glow";
  }
  const verdict = validateTouchClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: touchTargetCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `全息触摸开 · 目标${claim.target_min_px}px · ${claim.feedback}`
      : "全息触摸关",
  };
}
