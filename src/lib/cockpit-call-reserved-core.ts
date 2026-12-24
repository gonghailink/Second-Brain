// Cockpit call reserved core — 通话功能开关预留 + 严格校验
// (James 2026-12-20 20:54: 通话暂时变成一个功能开关、预留的开发
// 功能, 暂时不搞 VM; 不建账号、不买号码、不部署真通话, 待条件成熟
// 再开开关施工; 2026-12-21 会员定版: 通话预留不卖; 通话与实时有
// 状态一起融合, 供矩阵社交与内部团队). Pure logic, no bindings.
// Facade is NOT finished: facade_ready pinned strictly false,
// purchasable pinned strictly false — 未开通/未开卖不冒充.
// accepted=false, price=null until Commander acceptance / James
// pricing. Not deployed.
export const CALL_SWITCH_STATES = ["off-reserved"] as const;
export type CallSwitchState = (typeof CALL_SWITCH_STATES)[number];

/** 预留模式钉死: 语音/视频两模式, 顺序不可改 (仅预留声明,
 *  开关未开时任何模式都不许声称可用). */
export const CALL_MODES = ["voice", "video"] as const;
export type CallMode = (typeof CALL_MODES)[number];

/** 预留入口语境钉死: 矩阵社交/内部团队, 顺序不可改. */
export const CALL_ENTRY_CONTEXTS = ["matrix-social", "team"] as const;
export type CallEntryContext = (typeof CALL_ENTRY_CONTEXTS)[number];

export const CALL_RESERVED_LIMITS = {
  active_call_count_min: 0, active_call_count_max: 999,
  missed_call_count_min: 0, missed_call_count_max: 999,
  badge_count_min: 0, badge_count_max: 999,
} as const;

export interface CallReservedClaim {
  enabled: boolean;
  switch_state: string;
  label_zh: string;
  modes: string[];
  entry_contexts: string[];
  active_call_count: number;
  missed_call_count: number;
  badge_count: number;
  account_created: boolean;
  number_purchased: boolean;
  deployed: boolean;
  purchasable: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface CallReservedVerdict {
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
  "enabled", "switch_state", "label_zh", "modes", "entry_contexts",
  "active_call_count", "missed_call_count", "badge_count",
  "account_created", "number_purchased", "deployed", "purchasable",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
}

/** 严格校验一份通话预留开关声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 折叠后查重); enabled 严格
 *  boolean 且恒 false (预留未开通不冒充已开通), switch_state 只许
 *  "off-reserved" (on/open 冒充开放拒), label_zh 恒「通话」钉死;
 *  modes 恰语音/视频两项顺序钉死, entry_contexts 恰矩阵社交/内部
 *  团队两项顺序钉死; active_call_count/missed_call_count/badge_count
 *  整数 0..999 (示例数不冒充真数; 字符串数/NaN/Infinity/boolean/
 *  小数冒充整数一律拒) 且预留期恒 0 (没开通冒充有通话/未接/徽章
 *  拒); account_created/number_purchased/deployed 恒严格 false
 *  (不建账号/不买号码/不部署真通话); purchasable/facade_ready/
 *  accepted 恒严格 false (通话预留不卖/未完成不冒充); price 恒
 *  null. Fail-closed, 不抛错. */
export function validateCallReservedClaim(
  input: unknown,
): CallReservedVerdict {
  const defects: string[] = [];
  const done = (): CallReservedVerdict => ({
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
  else if (rec.enabled !== false) {
    defects.push("call-enabled-while-reserved");
  }
  if (!(CALL_SWITCH_STATES as readonly string[]).includes(
    rec.switch_state as string)) defects.push("bad-switch_state");
  if (rec.label_zh !== "通话") defects.push("bad-label_zh");
  const modes = rec.modes;
  if (!Array.isArray(modes) || modes.length !== CALL_MODES.length ||
    modes.some((m, i) => m !== CALL_MODES[i])) {
    defects.push("bad-modes");
  }
  const contexts = rec.entry_contexts;
  if (!Array.isArray(contexts) ||
    contexts.length !== CALL_ENTRY_CONTEXTS.length ||
    contexts.some((c, i) => c !== CALL_ENTRY_CONTEXTS[i])) {
    defects.push("bad-entry_contexts");
  }
  const activeOk = isIntIn(rec.active_call_count,
    CALL_RESERVED_LIMITS.active_call_count_min,
    CALL_RESERVED_LIMITS.active_call_count_max);
  if (!activeOk) defects.push("bad-active_call_count");
  else if (rec.active_call_count !== 0) {
    defects.push("active-calls-while-reserved");
  }
  const missedOk = isIntIn(rec.missed_call_count,
    CALL_RESERVED_LIMITS.missed_call_count_min,
    CALL_RESERVED_LIMITS.missed_call_count_max);
  if (!missedOk) defects.push("bad-missed_call_count");
  else if (rec.missed_call_count !== 0) {
    defects.push("missed-calls-while-reserved");
  }
  const badgeOk = isIntIn(rec.badge_count,
    CALL_RESERVED_LIMITS.badge_count_min,
    CALL_RESERVED_LIMITS.badge_count_max);
  if (!badgeOk) defects.push("bad-badge_count");
  else if (rec.badge_count !== 0) defects.push("badge-while-reserved");
  if (rec.account_created !== false) {
    defects.push("account_created-not-false");
  }
  if (rec.number_purchased !== false) {
    defects.push("number_purchased-not-false");
  }
  if (rec.deployed !== false) defects.push("deployed-not-false");
  if (rec.purchasable !== false) defects.push("purchasable-not-false");
  if (rec.facade_ready !== false) defects.push("facade_ready-not-false");
  if (rec.accepted !== false) defects.push("accepted-not-false");
  if (rec.price !== null) defects.push("price-not-null");
  return done();
}

export function currentCallReservedClaim(): CallReservedClaim {
  return {
    enabled: false,
    switch_state: "off-reserved",
    label_zh: "通话",
    modes: [...CALL_MODES],
    entry_contexts: [...CALL_ENTRY_CONTEXTS],
    active_call_count: 0,
    missed_call_count: 0,
    badge_count: 0,
    account_created: false,
    number_purchased: false,
    deployed: false,
    purchasable: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 通话预留摘要: 合法声明才出预留摘要串 (明标未开通), 非法返回
 *  空串, 不假装已开通/可拨打. */
export function callReservedSummary(claim: unknown): string {
  if (!validateCallReservedClaim(claim).ok) return "";
  return "通话·预留开关·未开通";
}

export interface CallReservedPlan {
  ok: boolean;
  facade_ready: false;
  purchasable: false;
  summary: string;
  defects: string[];
}

/** 规划一次通话预留面: opts 精确键集 {reducedMotion};
 *  reducedMotion 只关动效不开通话开关; 非法返回 ok=false+defects. */
export function planCockpitCallReserved(
  claim: unknown,
  opts: unknown,
): CallReservedPlan {
  const defects: string[] = [];
  const done = (summary: string): CallReservedPlan => ({
    ok: defects.length === 0,
    facade_ready: false,
    purchasable: false,
    summary: defects.length === 0 ? summary : "",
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
  const verdict = validateCallReservedClaim(claim);
  defects.push(...verdict.defects);
  if (defects.length > 0) return done("");
  return done(callReservedSummary(claim));
}
