// Cockpit chat input core — 驾驶舱聊天输入框 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 矩阵社交藏在输入框左侧 + 号里,
// 弹窗在输入框上方不遮输入框/按钮). Pure logic, no bindings.
// Facade is NOT finished: facade_ready pinned strictly false, any
// claim otherwise rejected — 未完成不冒充. accepted=false,
// price=null until Commander acceptance / James pricing. Not deployed.
export const CHAT_INPUT_SUBMIT_MODES = [
  "enter", "ctrl-enter", "button-only",
] as const;
export type ChatInputSubmitMode = (typeof CHAT_INPUT_SUBMIT_MODES)[number];

export const CHAT_INPUT_LIMITS = {
  max_chars_min: 1, max_chars_max: 8000,
  rows_min: 1, rows_max: 8,
} as const;

export interface ChatInputClaim {
  enabled: boolean;
  max_chars: number;
  rows: number;
  submit_mode: string;
  matrix_plus_visible: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ChatInputVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// own-face 快照: 只认自有可枚举数据描述符, 单次读值. 继承字段读
// 缺席 (不能冒充声明), accessor 具名拒且零调用, hidden/symbol 键
// 整单拒. 校验/draft/plan 共用同一快照, 不再回读原对象.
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
  "enabled", "max_chars", "rows", "submit_mode", "matrix_plus_visible",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份聊天输入框声明. 精确键集 (多余/缺失/同形字/零宽/
 *  全角伪装键一律拒); enabled/matrix_plus_visible 严格 boolean;
 *  max_chars 整数 1..8000; rows 整数 1..8 (字符串数/NaN/Infinity/
 *  boolean 冒充数一律拒); submit_mode 须在白名单;
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
function snapshotChatInputClaim(input: unknown): {
  verdict: ChatInputVerdict; claim: ChatInputClaim | null;
} {
  const defects: string[] = [];
  const done = (claim: ChatInputClaim | null = null) => ({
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
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!snap.fields.has(k)) defects.push(`missing:${k}`);
  }
  for (const k of ["enabled", "matrix_plus_visible"]) {
    if (snap.fields.has(k) && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  const ranged: Array<[string, number, number]> = [
    ["max_chars", CHAT_INPUT_LIMITS.max_chars_min,
      CHAT_INPUT_LIMITS.max_chars_max],
    ["rows", CHAT_INPUT_LIMITS.rows_min, CHAT_INPUT_LIMITS.rows_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (snap.fields.has(k) && (!isFiniteNumber(rec[k]) ||
        !Number.isInteger(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (snap.fields.has("submit_mode") &&
      !(CHAT_INPUT_SUBMIT_MODES as readonly string[]).includes(
        rec.submit_mode as string)) {
    defects.push("submit_mode-not-allowed");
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
  return done(rec as unknown as ChatInputClaim);
}

export function validateChatInputClaim(input: unknown): ChatInputVerdict {
  return snapshotChatInputClaim(input).verdict;
}

/** 当前默认声明: 输入框开, 矩阵 + 号在左侧可见 (灰锁态由会员层管,
 *  本核只管形状), Enter 发送 / Shift+Enter 换行. */
export function currentChatInputClaim(): ChatInputClaim {
  return {
    enabled: true,
    max_chars: 4000,
    rows: 1,
    submit_mode: "enter",
    matrix_plus_visible: true,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

export interface ChatDraftVerdict {
  ok: boolean;
  reason: string | null;
  char_count: number;
  remaining: number;
  sellable: 0;
}

/** 草稿校验: 输入先过严格校验; 未启用/非字符串/空草稿 (纯空白)/
 *  超 max_chars 一律 fail-closed, 不假装可发. 字符数按码点计. */
export function validateChatDraft(
  claim: unknown, text: unknown,
): ChatDraftVerdict {
  const fail = (reason: string, char_count = 0, remaining = 0) =>
    ({ ok: false, reason, char_count, remaining, sellable: 0 as const });
  const { claim: c } = snapshotChatInputClaim(claim);
  if (!c) return fail("claim-invalid");
  if (!c.enabled) return fail("input-disabled", 0, c.max_chars);
  if (typeof text !== "string") return fail("text-not-string", 0, c.max_chars);
  const char_count = [...text].length;
  const remaining = c.max_chars - char_count;
  if (text.trim().length === 0) return fail("draft-empty", char_count, remaining);
  if (char_count > c.max_chars) {
    return fail("draft-too-long", char_count, remaining);
  }
  return { ok: true, reason: null, char_count, remaining, sellable: 0 };
}

/** 规划聊天输入框: opts 精确键集严格校验; 非法输入返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitChatInput(opts: {
  enabled?: boolean; maxChars?: number; rows?: number;
  submitMode?: string; matrixPlusVisible?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
      sellable: 0 as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const snap = ownSnapshot(opts);
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  const o = Object.fromEntries(snap.fields) as Record<string, unknown>;
  const allowed = new Set([
    "enabled", "maxChars", "rows", "submitMode", "matrixPlusVisible",
  ]);
  for (const k of snap.fields.keys()) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["enabled", "matrixPlusVisible"] as const) {
    if (o[k] !== undefined && typeof o[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: ChatInputClaim = {
    ...currentChatInputClaim(),
    ...(o.enabled !== undefined
      ? { enabled: o.enabled as boolean } : {}),
    ...(o.maxChars !== undefined
      ? { max_chars: o.maxChars as number } : {}),
    ...(o.rows !== undefined ? { rows: o.rows as number } : {}),
    ...(o.submitMode !== undefined
      ? { submit_mode: o.submitMode as string } : {}),
    ...(o.matrixPlusVisible !== undefined
      ? { matrix_plus_visible: o.matrixPlusVisible as boolean } : {}),
  };
  const verdict = validateChatInputClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    facade_ready: false as const,
    sellable: 0 as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `聊天输入开 · 上限 ${claim.max_chars} 字 · ${claim.rows} 行 · ${claim.submit_mode} 发送`
      : "聊天输入关",
  };
}
