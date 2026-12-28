// Cockpit chat history core — 驾驶舱对话历史列表 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 最新界面聊天气泡/输入已成形,
// 历史列表为对话栏配套面). Pure logic, no bindings: history-list
// geometry/grouping the client renders beside the conversation column.
// Facade is NOT finished: facade_ready pinned strictly false, any claim
// otherwise rejected — 未完成不冒充. accepted=false, price=null until
// Commander acceptance / James pricing. Not deployed.
export const CHAT_HISTORY_SORTS = ["recent", "oldest", "title"] as const;
export type ChatHistorySort = (typeof CHAT_HISTORY_SORTS)[number];

export const CHAT_HISTORY_GROUPS = ["none", "day", "week"] as const;
export type ChatHistoryGroup = (typeof CHAT_HISTORY_GROUPS)[number];

export const CHAT_HISTORY_LIMITS = {
  max_items_min: 1, max_items_max: 500,
  visible_count_min: 0, visible_count_max: 500,
  pinned_count_min: 0, pinned_count_max: 50,
  item_height_px_min: 36, item_height_px_max: 96,
  gap_px_min: 0, gap_px_max: 24,
  retention_days_min: 1, retention_days_max: 3650,
} as const;

export interface ChatHistoryClaim {
  enabled: boolean;
  show_search: boolean;
  show_timestamps: boolean;
  max_items: number;
  visible_count: number;
  pinned_count: number;
  item_height_px: number;
  gap_px: number;
  retention_days: number;
  sort_mode: string;
  group_mode: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ChatHistoryVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// own-face 快照: 只认自有可枚举数据描述符, 单次读值. 继承字段读
// 缺席 (不能冒充声明), accessor 具名拒且零调用, hidden/symbol 键
// 整单拒. 校验/summary/css/plan 共用同一快照, 不再回读原对象.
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
  "enabled", "show_search", "show_timestamps", "max_items",
  "visible_count", "pinned_count", "item_height_px", "gap_px",
  "retention_days", "sort_mode", "group_mode",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): v is number {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
}

/** 严格校验一份对话历史声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键一律拒, 折叠查重); 三开关严格
 *  boolean; max_items 整数 1..500, visible_count 整数 0..500 且
 *  不超过 max_items, pinned_count 整数 0..50 且不超过 visible_count
 *  (置顶数冒充超过可见数拒); item_height_px 整数 36..96;
 *  gap_px 有限数 0..24; retention_days 整数 1..3650 (字符串数/
 *  NaN/Infinity/boolean/小数冒充数一律拒); sort_mode/group_mode
 *  白名单大小写敏感; facade_ready/accepted 恒严格 false;
 *  price 恒 null. 示例计数不冒充真数. Fail-closed, 不抛错. */
function snapshotChatHistoryClaim(input: unknown): {
  verdict: ChatHistoryVerdict; claim: ChatHistoryClaim | null;
} {
  const defects: string[] = [];
  const done = (claim: ChatHistoryClaim | null = null) => ({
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
  for (const k of ["enabled", "show_search", "show_timestamps"]) {
    if (snap.fields.has(k) && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  const L = CHAT_HISTORY_LIMITS;
  const ints: Array<[string, number, number]> = [
    ["max_items", L.max_items_min, L.max_items_max],
    ["visible_count", L.visible_count_min, L.visible_count_max],
    ["pinned_count", L.pinned_count_min, L.pinned_count_max],
    ["item_height_px", L.item_height_px_min, L.item_height_px_max],
    ["retention_days", L.retention_days_min, L.retention_days_max],
  ];
  for (const [k, lo, hi] of ints) {
    if (snap.fields.has(k) && !isIntIn(rec[k], lo, hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (snap.fields.has("gap_px") &&
      (!isFiniteNumber(rec.gap_px) ||
       rec.gap_px < L.gap_px_min || rec.gap_px > L.gap_px_max)) {
    defects.push("gap_px-out-of-range");
  }
  if (isIntIn(rec.max_items, L.max_items_min, L.max_items_max) &&
      isIntIn(rec.visible_count, L.visible_count_min, L.visible_count_max) &&
      rec.visible_count > rec.max_items) {
    defects.push("visible-exceeds-max");
  }
  if (isIntIn(rec.visible_count, L.visible_count_min, L.visible_count_max) &&
      isIntIn(rec.pinned_count, L.pinned_count_min, L.pinned_count_max) &&
      rec.pinned_count > rec.visible_count) {
    defects.push("pinned-exceeds-visible");
  }
  if (snap.fields.has("sort_mode") &&
      !(CHAT_HISTORY_SORTS as readonly string[]).includes(rec.sort_mode as string)) {
    defects.push("sort_mode-not-allowed");
  }
  if (snap.fields.has("group_mode") &&
      !(CHAT_HISTORY_GROUPS as readonly string[]).includes(rec.group_mode as string)) {
    defects.push("group_mode-not-allowed");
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
  return done(rec as unknown as ChatHistoryClaim);
}

export function validateChatHistoryClaim(input: unknown): ChatHistoryVerdict {
  return snapshotChatHistoryClaim(input).verdict;
}

/** 当前实盘默认声明: 空历史占位 (visible/pinned 恒 0, 示例不冒充
 *  真数), 供组装后过 validateChatHistoryClaim. */
export function currentChatHistoryClaim(): ChatHistoryClaim {
  return {
    enabled: true,
    show_search: true,
    show_timestamps: true,
    max_items: 100,
    visible_count: 0,
    pinned_count: 0,
    item_height_px: 56,
    gap_px: 6,
    retention_days: 365,
    sort_mode: "recent",
    group_mode: "day",
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 历史列表摘要: 合法启用才出计数串, 非法/disabled 返空串
 *  (fail-closed). 空历史明标暂无, 不冒充有记录. */
export function chatHistorySummary(claim: unknown): string {
  const { claim: c } = snapshotChatHistoryClaim(claim);
  if (!c) return "";
  if (!c.enabled) return "";
  if (c.visible_count === 0) return "对话历史 · 暂无记录";
  return `对话历史 · ${c.visible_count} 条 · 置顶 ${c.pinned_count} · ${c.sort_mode}`;
}

/** 历史列表 CSS: 条目高 + 间距, 合法启用有记录才出, 否则空串. */
export function chatHistoryCss(claim: unknown): string {
  const { claim: c } = snapshotChatHistoryClaim(claim);
  if (!c) return "";
  if (!c.enabled || c.visible_count === 0) return "";
  return [
    `grid-auto-rows:${c.item_height_px}px`,
    `row-gap:${c.gap_px}px`,
  ].join(";");
}

/** 规划对话历史: opts 精确键集严格校验, reducedMotion 关历史面.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null,
 *  purchasable 恒 false. */
export function planCockpitChatHistory(opts: {
  showSearch?: boolean; showTimestamps?: boolean;
  maxItems?: number; visibleCount?: number; pinnedCount?: number;
  itemHeightPx?: number; gapPx?: number; retentionDays?: number;
  sortMode?: string; groupMode?: string;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
      sellable: 0 as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "showSearch", "showTimestamps", "maxItems", "visibleCount",
    "pinnedCount", "itemHeightPx", "gapPx", "retentionDays",
    "sortMode", "groupMode", "reducedMotion",
  ]);
  const snap = ownSnapshot(opts);
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  const o = Object.fromEntries(snap.fields) as Record<string, unknown>;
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
  const claim: ChatHistoryClaim = {
    ...currentChatHistoryClaim(),
    enabled: !((o.reducedMotion as boolean | undefined) ?? false),
    ...(o.showSearch !== undefined ? { show_search: o.showSearch as boolean } : {}),
    ...(o.showTimestamps !== undefined
      ? { show_timestamps: o.showTimestamps as boolean } : {}),
    ...(o.maxItems !== undefined ? { max_items: o.maxItems as number } : {}),
    ...(o.visibleCount !== undefined
      ? { visible_count: o.visibleCount as number } : {}),
    ...(o.pinnedCount !== undefined
      ? { pinned_count: o.pinnedCount as number } : {}),
    ...(o.itemHeightPx !== undefined
      ? { item_height_px: o.itemHeightPx as number } : {}),
    ...(o.gapPx !== undefined ? { gap_px: o.gapPx as number } : {}),
    ...(o.retentionDays !== undefined
      ? { retention_days: o.retentionDays as number } : {}),
    ...(o.sortMode !== undefined ? { sort_mode: o.sortMode as string } : {}),
    ...(o.groupMode !== undefined ? { group_mode: o.groupMode as string } : {}),
  };
  const verdict = validateChatHistoryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    summary: chatHistorySummary(claim),
    css: chatHistoryCss(claim),
    facade_ready: false as const,
    sellable: 0 as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `对话历史 上限 ${claim.max_items} 条 · 保留 ${claim.retention_days} 天 · ${claim.group_mode} 分组`
      : "历史面静止（减少动态）",
  };
}
