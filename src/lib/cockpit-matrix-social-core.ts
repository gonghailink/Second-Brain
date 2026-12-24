// Cockpit matrix social core — 矩阵社交面 + 严格校验 (James
// 2026-12-24 16:18: 矩阵社交藏在输入框左侧 + 里, 点开选群/类型,
// 主界面不平铺; 最新界面 + 号灰锁, 弹窗在输入框上方不遮输入/按钮).
// 与 cockpit-matrix-plus-core 区分: 那核管 + 号入口按钮本身, 本核管
// 点开后的矩阵社交面声明 (群/AI 成员/真人成员/类型选择). Pure
// logic, no bindings. Facade is NOT finished: facade_ready pinned
// strictly false, purchasable pinned strictly false — 未完成/未开卖
// 不冒充. accepted=false, price=null until Commander acceptance /
// James pricing. Not deployed.
export const MATRIX_SOCIAL_ENTRY_POSITIONS = ["left-of-input"] as const;
export type MatrixSocialEntryPosition =
  (typeof MATRIX_SOCIAL_ENTRY_POSITIONS)[number];

export const MATRIX_SOCIAL_LAYOUTS = ["hidden-in-plus"] as const;
export type MatrixSocialLayout = (typeof MATRIX_SOCIAL_LAYOUTS)[number];

export const MATRIX_SOCIAL_LOCK_STATES = ["grey-locked", "locked"] as const;
export type MatrixSocialLockState =
  (typeof MATRIX_SOCIAL_LOCK_STATES)[number];

export const MATRIX_SOCIAL_SELECTION_MODES = [
  "choose-group-and-type",
] as const;
export type MatrixSocialSelectionMode =
  (typeof MATRIX_SOCIAL_SELECTION_MODES)[number];

export const MATRIX_SOCIAL_POPUP_ANCHORS = ["above-input"] as const;
export type MatrixSocialPopupAnchor =
  (typeof MATRIX_SOCIAL_POPUP_ANCHORS)[number];

/** 五段类型钉死 (与 + 号 segment_count=5 对版): 群/AI 成员/真人
 *  成员/频道/私聊, 顺序不可改. */
export const MATRIX_SOCIAL_SEGMENTS = [
  "group", "ai-member", "human-member", "channel", "direct",
] as const;
export type MatrixSocialSegment = (typeof MATRIX_SOCIAL_SEGMENTS)[number];

export const MATRIX_SOCIAL_LIMITS = {
  group_count_min: 0, group_count_max: 10,
  ai_member_count_min: 0, ai_member_count_max: 999,
  human_member_count_min: 0, human_member_count_max: 9999,
  badge_count_min: 0, badge_count_max: 999,
} as const;

export interface MatrixSocialClaim {
  enabled: boolean;
  entry_position: string;
  layout: string;
  lock_state: string;
  selection_mode: string;
  popup_anchor: string;
  segments: string[];
  group_count: number;
  ai_member_count: number;
  human_member_count: number;
  badge_count: number;
  active_group_id: string | null;
  show_on_main: boolean;
  purchasable: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface MatrixSocialVerdict {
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
  "enabled", "entry_position", "layout", "lock_state", "selection_mode",
  "popup_anchor", "segments", "group_count", "ai_member_count",
  "human_member_count", "badge_count", "active_group_id", "show_on_main",
  "purchasable", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
}

/** 严格校验一份矩阵社交面声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠后查重); enabled/show_on_main
 *  严格 boolean 且 show_on_main 恒 false (主界面不平铺矩阵);
 *  entry_position 只许 "left-of-input", layout 只许 "hidden-in-plus"
 *  (藏 + 里), selection_mode 只许 "choose-group-and-type" (点开选
 *  群/类型), popup_anchor 只许 "above-input" (弹窗不遮输入/按钮);
 *  lock_state 白名单 grey-locked/locked (未开通不冒充开放);
 *  segments 恰五段顺序钉死; group_count 整数 0..10 (高级档 10 群
 *  上限), ai_member_count 整数 0..999, human_member_count 整数
 *  0..9999, badge_count 整数 0..999 (示例数不冒充真数; 字符串数/
 *  NaN/Infinity/boolean/小数冒充整数一律拒); 有群才许有成员计数
 *  (无群冒充有成员拒), active_group_id 恒 null 或小写模式 id 且
 *  无群/灰锁时恒 null (锁着不冒充正在聊某群); purchasable/
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateMatrixSocialClaim(
  input: unknown,
): MatrixSocialVerdict {
  const defects: string[] = [];
  const done = (): MatrixSocialVerdict => ({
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
  if (rec.entry_position !== "left-of-input") {
    defects.push("bad-entry_position");
  }
  if (rec.layout !== "hidden-in-plus") defects.push("bad-layout");
  if (!(MATRIX_SOCIAL_LOCK_STATES as readonly string[]).includes(
    rec.lock_state as string)) defects.push("bad-lock_state");
  if (rec.selection_mode !== "choose-group-and-type") {
    defects.push("bad-selection_mode");
  }
  if (rec.popup_anchor !== "above-input") defects.push("bad-popup_anchor");
  const seg = rec.segments;
  if (!Array.isArray(seg) || seg.length !== MATRIX_SOCIAL_SEGMENTS.length ||
    seg.some((s, i) => s !== MATRIX_SOCIAL_SEGMENTS[i])) {
    defects.push("bad-segments");
  }
  const groupOk = isIntIn(rec.group_count,
    MATRIX_SOCIAL_LIMITS.group_count_min,
    MATRIX_SOCIAL_LIMITS.group_count_max);
  if (!groupOk) defects.push("bad-group_count");
  const aiOk = isIntIn(rec.ai_member_count,
    MATRIX_SOCIAL_LIMITS.ai_member_count_min,
    MATRIX_SOCIAL_LIMITS.ai_member_count_max);
  if (!aiOk) defects.push("bad-ai_member_count");
  const humanOk = isIntIn(rec.human_member_count,
    MATRIX_SOCIAL_LIMITS.human_member_count_min,
    MATRIX_SOCIAL_LIMITS.human_member_count_max);
  if (!humanOk) defects.push("bad-human_member_count");
  if (!isIntIn(rec.badge_count, MATRIX_SOCIAL_LIMITS.badge_count_min,
    MATRIX_SOCIAL_LIMITS.badge_count_max)) defects.push("bad-badge_count");
  if (groupOk && aiOk && humanOk && rec.group_count === 0 &&
    ((rec.ai_member_count as number) > 0 ||
      (rec.human_member_count as number) > 0)) {
    defects.push("members-without-group");
  }
  const active = rec.active_group_id;
  if (active !== null &&
    (typeof active !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(active))) {
    defects.push("bad-active_group_id");
  } else if (active !== null &&
    (rec.group_count === 0 || rec.lock_state === "grey-locked" ||
      rec.lock_state === "locked")) {
    // 灰锁/无群时不冒充正在聊某群.
    defects.push("active-group-while-locked-or-empty");
  }
  if (rec.show_on_main !== false) defects.push("show_on_main-not-false");
  if (rec.purchasable !== false) defects.push("purchasable-not-false");
  if (rec.facade_ready !== false) defects.push("facade_ready-not-false");
  if (rec.accepted !== false) defects.push("accepted-not-false");
  if (rec.price !== null) defects.push("price-not-null");
  return done();
}

export function currentMatrixSocialClaim(): MatrixSocialClaim {
  return {
    enabled: true,
    entry_position: "left-of-input",
    layout: "hidden-in-plus",
    lock_state: "grey-locked",
    selection_mode: "choose-group-and-type",
    popup_anchor: "above-input",
    segments: [...MATRIX_SOCIAL_SEGMENTS],
    group_count: 0,
    ai_member_count: 0,
    human_member_count: 0,
    badge_count: 0,
    active_group_id: null,
    show_on_main: false,
    purchasable: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 矩阵社交摘要: 合法启用才出灰锁摘要串 (藏 + 里/选群类型/群数),
 *  非法/禁用返回空串, 不假装已开通. */
export function matrixSocialSummary(claim: unknown): string {
  if (!validateMatrixSocialClaim(claim).ok) return "";
  const c = claim as MatrixSocialClaim;
  if (!c.enabled) return "";
  return `矩阵社交·${c.lock_state === "grey-locked" ? "灰锁" : "锁定"}` +
    `·藏+号·群${c.group_count}`;
}

export interface MatrixSocialPlan {
  ok: boolean;
  facade_ready: false;
  purchasable: false;
  summary: string;
  defects: string[];
}

/** 规划一次矩阵社交面: opts 精确键集 {reducedMotion}; reducedMotion
 *  只关动效不解锁/不平铺; 非法返回 ok=false+defects. */
export function planCockpitMatrixSocial(
  claim: unknown,
  opts: unknown,
): MatrixSocialPlan {
  const defects: string[] = [];
  const done = (summary: string): MatrixSocialPlan => ({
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
  const verdict = validateMatrixSocialClaim(claim);
  defects.push(...verdict.defects);
  if (defects.length > 0) return done("");
  return done(matrixSocialSummary(claim));
}
