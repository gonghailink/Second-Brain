// Cockpit chat popup core — 聊天弹窗定位 + 严格校验 (James 2026-12-24
// 17:11: 弹窗在输入框上方弹出, 不遮输入框/按钮; 矩阵社交藏在输入框
// 左侧 + 里选群/类型, 主界面不平铺). Pure logic, no bindings: the
// popup geometry claim the canvas/CSS client renders above the chat
// input. Facade is NOT finished: facade_ready pinned strictly false,
// any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const CHAT_POPUP_ANCHORS = ["above-input"] as const;
export type ChatPopupAnchor = (typeof CHAT_POPUP_ANCHORS)[number];

export const CHAT_POPUP_LIMITS = {
  offset_px_min: 0, offset_px_max: 64,
  max_height_px_min: 120, max_height_px_max: 720,
  width_px_min: 240, width_px_max: 640,
  opacity_min: 0, opacity_max: 1,
  blur_px_min: 0, blur_px_max: 48,
} as const;

export interface ChatPopupClaim {
  enabled: boolean;
  anchor: string;
  offset_px: number;
  max_height_px: number;
  width_px: number;
  opacity: number;
  blur_px: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ChatPopupVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// own-face 快照: 只认自有可枚举数据描述符, 单次读值. 继承字段读
// 缺席 (不能冒充声明), accessor 具名拒且零调用, hidden/symbol 键
// 整单拒. 校验/CSS/plan 共用同一快照, 不再回读原对象.
function ownSnapshot(input: object): {
  fields: Map<string, unknown>; defects: string[];
} {
  const fields = new Map<string, unknown>();
  const defects: string[] = [];
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k === "symbol") { defects.push("symbol-key"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d) continue;
    if (!d.enumerable) { defects.push(`hidden-key:${k}`); continue; }
    if (!("value" in d)) { defects.push(`accessor-key:${k}`); continue; }
    fields.set(k, d.value);
  }
  return { fields, defects };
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
  "enabled", "anchor", "offset_px", "max_height_px", "width_px",
  "opacity", "blur_px", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份聊天弹窗声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒, 折叠后查重); enabled 严格 boolean; anchor 只许
 *  "above-input" (弹窗恒在输入框上方, 不遮输入框); offset_px 有限数
 *  0..64; max_height_px 有限数 120..720; width_px 有限数 240..640;
 *  opacity 有限数 0..1; blur_px 有限数 0..48 (字符串数/NaN/Infinity/
 *  boolean 冒充数一律拒); facade_ready/accepted 恒严格 false;
 *  price 恒 null. Fail-closed, 不抛错. */
function snapshotChatPopupClaim(input: unknown): {
  verdict: ChatPopupVerdict; claim: ChatPopupClaim | null;
} {
  const defects: string[] = [];
  const done = (claim: ChatPopupClaim | null = null) => ({
    verdict: {
      ok: defects.length === 0,
      facade_ready: false as const,
      sellable: 0 as const,
      defects,
    },
    claim: defects.length === 0 ? claim : null,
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
  const snap = ownSnapshot(input);
  defects.push(...snap.defects);
  const rec = Object.fromEntries(snap.fields) as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of snap.fields.keys()) {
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
  if (rec.anchor !== "above-input") defects.push("bad-anchor");
  const range = (v: unknown, lo: number, hi: number, name: string) => {
    if (!isFiniteNumber(v) || v < lo || v > hi) defects.push(`bad-${name}`);
  };
  range(rec.offset_px, CHAT_POPUP_LIMITS.offset_px_min,
    CHAT_POPUP_LIMITS.offset_px_max, "offset_px");
  range(rec.max_height_px, CHAT_POPUP_LIMITS.max_height_px_min,
    CHAT_POPUP_LIMITS.max_height_px_max, "max_height_px");
  range(rec.width_px, CHAT_POPUP_LIMITS.width_px_min,
    CHAT_POPUP_LIMITS.width_px_max, "width_px");
  range(rec.opacity, CHAT_POPUP_LIMITS.opacity_min,
    CHAT_POPUP_LIMITS.opacity_max, "opacity");
  range(rec.blur_px, CHAT_POPUP_LIMITS.blur_px_min,
    CHAT_POPUP_LIMITS.blur_px_max, "blur_px");
  if (rec.facade_ready !== false) defects.push("facade_ready-not-false");
  if (rec.accepted !== false) defects.push("accepted-not-false");
  if (rec.price !== null) defects.push("price-not-null");
  return done(rec as unknown as ChatPopupClaim);
}

export function validateChatPopupClaim(input: unknown): ChatPopupVerdict {
  return snapshotChatPopupClaim(input).verdict;
}

export function currentChatPopupClaim(): ChatPopupClaim {
  return {
    enabled: true,
    anchor: "above-input",
    offset_px: 12,
    max_height_px: 420,
    width_px: 360,
    opacity: 0.92,
    blur_px: 18,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 弹窗定位 CSS: 绝对定位于输入框上方 (bottom = 输入框高 + offset),
 *  玻璃模糊一层. 非法/禁用/零不透明返回空串, 不假装能弹. */
function chatPopupCssFromClaim(
  c: ChatPopupClaim, inputHeightPx: unknown,
): string {
  if (!c.enabled || c.opacity === 0) return "";
  if (!isFiniteNumber(inputHeightPx) || inputHeightPx < 0 || inputHeightPx > 400) {
    return "";
  }
  const bottom = Math.round(inputHeightPx + c.offset_px);
  return [
    "position:absolute",
    `bottom:${bottom}px`,
    "left:0",
    `width:${Math.round(c.width_px)}px`,
    `max-height:${Math.round(c.max_height_px)}px`,
    `opacity:${c.opacity}`,
    `backdrop-filter:blur(${Math.round(c.blur_px)}px)`,
  ].join(";");
}

export function chatPopupCss(claim: unknown, inputHeightPx: unknown): string {
  const { claim: c } = snapshotChatPopupClaim(claim);
  if (!c) return "";
  return chatPopupCssFromClaim(c, inputHeightPx);
}

export interface ChatPopupPlan {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  css: string;
  defects: string[];
}

/** 规划一次弹窗: opts 精确键集 {inputHeightPx, reducedMotion};
 *  reducedMotion 只去模糊层不改定位; 非法返回 ok=false+defects. */
export function planCockpitChatPopup(
  claim: unknown,
  opts: unknown,
): ChatPopupPlan {
  const defects: string[] = [];
  const done = (css: string): ChatPopupPlan => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    css: defects.length === 0 ? css : "",
    defects,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    defects.push("opts-not-object");
    return done("");
  }
  const snap = ownSnapshot(opts);
  defects.push(...snap.defects);
  const o = Object.fromEntries(snap.fields) as Record<string, unknown>;
  for (const k of snap.fields.keys()) {
    if (k !== "inputHeightPx" && k !== "reducedMotion") {
      defects.push(`unknown-opt:${k}`);
    }
  }
  if (!snap.fields.has("inputHeightPx")) {
    defects.push("missing-opt:inputHeightPx");
  }
  if (snap.fields.has("reducedMotion") &&
      typeof o.reducedMotion !== "boolean") {
    defects.push("bad-reducedMotion");
  }
  const { verdict, claim: c } = snapshotChatPopupClaim(claim);
  defects.push(...verdict.defects);
  if (defects.length > 0 || !c) return done("");
  const effective = o.reducedMotion === true ? { ...c, blur_px: 0 } : c;
  return done(chatPopupCssFromClaim(effective, o.inputHeightPx));
}
