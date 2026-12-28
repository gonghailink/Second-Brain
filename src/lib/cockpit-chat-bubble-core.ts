// Cockpit chat bubble core — 驾驶舱对话气泡 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 最新界面手机版聊天气泡已成形).
// Pure logic, no bindings: glass chat-bubble geometry/style the client
// renders in the cockpit conversation column. Facade is NOT finished:
// facade_ready pinned strictly false, any claim otherwise rejected —
// 未完成不冒充. accepted=false, price=null until Commander acceptance /
// James pricing. Not deployed.
export const CHAT_BUBBLE_TINTS = [
  "#0b1e3a", "#123a6d", "#1d4ed8", "#312e81", "#134e4a",
] as const;
export type ChatBubbleTint = (typeof CHAT_BUBBLE_TINTS)[number];

export const CHAT_BUBBLE_ALIGNS = ["left", "right", "center"] as const;
export type ChatBubbleAlign = (typeof CHAT_BUBBLE_ALIGNS)[number];

export const CHAT_BUBBLE_LIMITS = {
  max_width_pct_min: 40, max_width_pct_max: 92,
  radius_px_min: 0, radius_px_max: 32,
  padding_px_min: 4, padding_px_max: 24,
  opacity_min: 0, opacity_max: 1,
} as const;

export interface ChatBubbleClaim {
  enabled: boolean;
  max_width_pct: number;
  radius_px: number;
  padding_px: number;
  opacity: number;
  align: string;
  tint: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ChatBubbleVerdict {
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
  "enabled", "max_width_pct", "radius_px", "padding_px", "opacity",
  "align", "tint", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份气泡声明. 精确键集 (多余/缺失/同形字/零宽/全角伪装
 *  键一律拒); enabled 严格 boolean; max_width_pct 有限数 40..92;
 *  radius_px 有限数 0..32; padding_px 有限数 4..24; opacity 有限数
 *  0..1 (字符串数/NaN/Infinity/boolean 冒充数一律拒); align/tint 须
 *  在白名单; facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateChatBubbleClaim(input: unknown): ChatBubbleVerdict {
  const defects: string[] = [];
  const done = (): ChatBubbleVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = ownSnapshot(input);
  defects.push(...snap.defects);
  const rec = Object.fromEntries(snap.fields) as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of snap.fields.keys()) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!snap.fields.has(k)) defects.push(`missing:${k}`);
  }
  if (snap.fields.has("enabled") && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const ranged: Array<[string, number, number]> = [
    ["max_width_pct", CHAT_BUBBLE_LIMITS.max_width_pct_min, CHAT_BUBBLE_LIMITS.max_width_pct_max],
    ["radius_px", CHAT_BUBBLE_LIMITS.radius_px_min, CHAT_BUBBLE_LIMITS.radius_px_max],
    ["padding_px", CHAT_BUBBLE_LIMITS.padding_px_min, CHAT_BUBBLE_LIMITS.padding_px_max],
    ["opacity", CHAT_BUBBLE_LIMITS.opacity_min, CHAT_BUBBLE_LIMITS.opacity_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (snap.fields.has(k) && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (snap.fields.has("align") &&
      !(CHAT_BUBBLE_ALIGNS as readonly string[]).includes(rec.align as string)) {
    defects.push("align-not-allowed");
  }
  if (snap.fields.has("tint") &&
      !(CHAT_BUBBLE_TINTS as readonly string[]).includes(rec.tint as string)) {
    defects.push("tint-not-allowed");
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
  return done();
}

/** 当前实盘默认声明: 唯一合法形状, 供组装后过 validateChatBubbleClaim. */
export function currentChatBubbleClaim(): ChatBubbleClaim {
  return {
    enabled: true,
    max_width_pct: 78,
    radius_px: 18,
    padding_px: 12,
    opacity: 0.92,
    align: "left",
    tint: CHAT_BUBBLE_TINTS[1],
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** 气泡样式: 玻璃底色 + 圆角 + 内边距 + 最大宽 + 对齐边距, 返回 CSS
 *  声明串. 输入先过严格校验, 不合法或 enabled=false 返回空串
 *  (fail-closed). */
export function chatBubbleCss(claim: unknown): string {
  if (!validateChatBubbleClaim(claim).ok) return "";
  const c = Object.fromEntries(
    ownSnapshot(claim as object).fields) as unknown as ChatBubbleClaim;
  if (!c.enabled || c.opacity === 0) return "";
  const [r, g, b] = hexToRgb(c.tint);
  const margin =
    c.align === "right" ? "margin-left:auto"
    : c.align === "center" ? "margin-left:auto;margin-right:auto"
    : "margin-right:auto";
  return [
    `max-width:${c.max_width_pct}%`,
    `border-radius:${c.radius_px}px`,
    `padding:${c.padding_px}px`,
    `background:rgba(${r},${g},${b},${c.opacity.toFixed(4)})`,
    margin,
  ].join(";");
}

/** 规划气泡: opts 精确键集严格校验, reducedMotion 关气泡玻璃层.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitChatBubble(opts: {
  maxWidthPct?: number; radiusPx?: number; paddingPx?: number;
  opacity?: number; align?: string; tint?: string;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
       sellable: 0 as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "maxWidthPct", "radiusPx", "paddingPx", "opacity", "align", "tint",
    "reducedMotion",
  ]);
  const snap = ownSnapshot(opts);
  if (snap.defects.length) return fail(snap.defects[0]);
  const o = Object.fromEntries(snap.fields) as typeof opts;
  for (const k of snap.fields.keys()) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (o.reducedMotion !== undefined &&
      typeof o.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ChatBubbleClaim = {
    ...currentChatBubbleClaim(),
    enabled: !(o.reducedMotion ?? false),
    ...(o.maxWidthPct !== undefined ? { max_width_pct: o.maxWidthPct } : {}),
    ...(o.radiusPx !== undefined ? { radius_px: o.radiusPx } : {}),
    ...(o.paddingPx !== undefined ? { padding_px: o.paddingPx } : {}),
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
    ...(o.align !== undefined ? { align: o.align } : {}),
    ...(o.tint !== undefined ? { tint: o.tint } : {}),
  };
  const verdict = validateChatBubbleClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: chatBubbleCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    sellable: 0 as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `对话气泡 最大宽 ${claim.max_width_pct}% · 圆角 ${claim.radius_px}px · ${claim.align}`
      : "气泡静止（减少动态）",
  };
}
