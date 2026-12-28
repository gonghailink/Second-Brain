// Cockpit display-total core — 显示设置总入口 + 严格校验
// (2026-12-24 最新界面中栏: 设置显示为显示设置总入口, 下辖
// 主题/星云/光流/控制-设置四节与六格自设定). Pure logic, no
// bindings: display-total claim the settings client applies.
// Facade is NOT finished: facade_ready pinned strictly false, any
// claim otherwise rejected — 未完成不冒充. accepted=false,
// price=null until Commander acceptance / James pricing. Not deployed.
export const DISPLAY_TOTAL_SECTIONS = [
  "theme", "nebula", "light-flow", "control",
] as const;
export type DisplayTotalSection =
  (typeof DISPLAY_TOTAL_SECTIONS)[number];

export const DISPLAY_TOTAL_POSITIONS = [
  "center-panel", "left-nav", "right-charts",
] as const;
export type DisplayTotalPosition =
  (typeof DISPLAY_TOTAL_POSITIONS)[number];

export interface DisplayTotalClaim {
  enabled: boolean;
  entry_label_zh: string;
  entry_position: string;
  sections: string[];
  total_items: number;
  visible_items: number;
  hidden_items: number;
  badge_count: number;
  show_badge: boolean;
  self_setting_enabled: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface DisplayTotalVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// own-face 快照: 只认自有可枚举数据描述符, 单次读值. 继承字段读
// 缺席 (不能冒充声明), accessor 具名拒且零调用, hidden/symbol 键
// 整单拒. 校验/summary/plan 共用同一快照, 不再回读原对象.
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

// sections 列表同口径: 只认自有可枚举数据元素, hidden/accessor/
// 稀疏/ghost/symbol 键整单拒, getter 零调用; length 为数组固有
// 非枚举数据描述符, 单独核值.
function snapshotSections(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const len = Object.getOwnPropertyDescriptor(v, "length");
  if (!len || !("value" in len) ||
      len.value !== DISPLAY_TOTAL_SECTIONS.length) return null;
  const out: string[] = [];
  for (const k of Reflect.ownKeys(v)) {
    if (k === "length") continue;
    if (typeof k === "symbol") return null;
    const d = Object.getOwnPropertyDescriptor(v, k);
    if (!d || !d.enumerable || !("value" in d)) return null;
    const i = Number(k);
    if (!Number.isInteger(i) || String(i) !== k ||
        i < 0 || i >= DISPLAY_TOTAL_SECTIONS.length) return null;
    if (d.value !== DISPLAY_TOTAL_SECTIONS[i]) return null;
    out[i] = d.value as string;
  }
  return out.length === DISPLAY_TOTAL_SECTIONS.length &&
    DISPLAY_TOTAL_SECTIONS.every((_, i) => i in out) ? out : null;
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
  "enabled", "entry_label_zh", "entry_position", "sections",
  "total_items", "visible_items", "hidden_items", "badge_count",
  "show_badge", "self_setting_enabled", "facade_ready", "accepted",
  "price",
]);

function isPosition(v: unknown): v is DisplayTotalPosition {
  return typeof v === "string" &&
    (DISPLAY_TOTAL_POSITIONS as readonly string[]).includes(v);
}

function intIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isInteger(v) &&
    v >= lo && v <= hi;
}

/** 严格校验一份显示设置总入口声明. 精确键集 (多余/缺失/同形字/
 *  零宽/全角伪装键一律拒, 折叠查重); enabled/show_badge/
 *  self_setting_enabled 严格 boolean; entry_label_zh 恒「显示设置」
 *  钉死 (改名冒充总入口拒); entry_position 三值白名单且恒
 *  center-panel (总入口在中栏, 左栏/右栏冒充拒); sections 恒为
 *  主题/星云/光流/控制-设置四节顺序钉死; total/visible/hidden
 *  整数 0..999 且 visible+hidden 恒等于 total (总数对不上拒,
 *  示例数不冒充真数); badge_count 整数 0..999, 有徽章时
 *  show_badge 恒 true、show_badge 时 badge 恒 >0 (藏徽章/空徽章
 *  冒充拒); enabled 时 visible_items 恒 >0 (开了却全藏冒充
 *  已显示拒); 字符串数/NaN/Infinity/boolean/小数冒充数拒;
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
function snapshotDisplayTotalClaim(input: unknown): {
  verdict: DisplayTotalVerdict; claim: DisplayTotalClaim | null;
} {
  const defects: string[] = [];
  const done = (claim: DisplayTotalClaim | null = null) => ({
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
  for (const k of ["enabled", "show_badge", "self_setting_enabled"]) {
    if (snap.fields.has(k) && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if (snap.fields.has("entry_label_zh") && rec.entry_label_zh !== "显示设置") {
    defects.push("entry-label-not-pinned");
  }
  if (snap.fields.has("entry_position")) {
    if (!isPosition(rec.entry_position)) {
      defects.push("entry-position-not-allowed");
    } else if (rec.entry_position !== "center-panel") {
      defects.push("entry-position-not-center-panel");
    }
  }
  let sections: string[] | null = null;
  if (snap.fields.has("sections")) {
    sections = snapshotSections(rec.sections);
    if (!sections) defects.push("sections-not-pinned");
  }
  const totalOk = intIn(rec.total_items, 0, 999);
  const visibleOk = intIn(rec.visible_items, 0, 999);
  const hiddenOk = intIn(rec.hidden_items, 0, 999);
  if (snap.fields.has("total_items") && !totalOk) {
    defects.push("total_items-out-of-range");
  }
  if (snap.fields.has("visible_items") && !visibleOk) {
    defects.push("visible_items-out-of-range");
  }
  if (snap.fields.has("hidden_items") && !hiddenOk) {
    defects.push("hidden_items-out-of-range");
  }
  if (totalOk && visibleOk && hiddenOk &&
      (rec.visible_items as number) + (rec.hidden_items as number) !==
        rec.total_items) {
    defects.push("items-sum-mismatch");
  }
  if (rec.enabled === true && visibleOk && rec.visible_items === 0) {
    defects.push("visible-zero-while-enabled");
  }
  if (snap.fields.has("badge_count")) {
    if (!intIn(rec.badge_count, 0, 999)) {
      defects.push("badge_count-out-of-range");
    } else if (rec.badge_count > 0 && rec.show_badge !== true) {
      defects.push("badge-hidden");
    } else if (rec.badge_count === 0 && rec.show_badge === true) {
      defects.push("badge-empty-shown");
    }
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
  return done(sections
    ? { ...(rec as unknown as DisplayTotalClaim), sections }
    : null);
}

export function validateDisplayTotalClaim(
  input: unknown,
): DisplayTotalVerdict {
  return snapshotDisplayTotalClaim(input).verdict;
}

/** 当前实盘默认声明: 总入口在中栏、四节齐、条目全可见无徽章、
 *  六格自设定开, 供组装后过严格校验. 条目数示例不冒充真数. */
export function currentDisplayTotalClaim(): DisplayTotalClaim {
  return {
    enabled: true,
    entry_label_zh: "显示设置",
    entry_position: "center-panel",
    sections: [...DISPLAY_TOTAL_SECTIONS],
    total_items: 4,
    visible_items: 4,
    hidden_items: 0,
    badge_count: 0,
    show_badge: false,
    self_setting_enabled: true,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 总入口摘要: 声明先过严格校验, 不合法/disabled 返回空串
 *  (fail-closed, 不假装有总入口); 合法出标签/位置/可见总数串. */
export function displayTotalSummary(claim: unknown): string {
  const c = snapshotDisplayTotalClaim(claim).claim;
  if (!c || !c.enabled) return "";
  const badge = c.show_badge ? ` · 徽章 ${c.badge_count}` : "";
  return `${c.entry_label_zh} · ${c.entry_position} · ` +
    `可见 ${c.visible_items}/${c.total_items}${badge}`;
}

/** 规划显示设置总入口: opts 精确键集严格校验, visibleItems/
 *  hiddenItems 决定可见/隐藏条目 (整数 0..999, 总数重算),
 *  badgeCount 决定徽章 (整数 0..999, show_badge 随之对版).
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitDisplayTotal(opts: {
  visibleItems?: number; hiddenItems?: number; badgeCount?: number;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
      sellable: 0 as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["visibleItems", "hiddenItems", "badgeCount"]);
  const snap = ownSnapshot(opts);
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  for (const k of snap.fields.keys()) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const o = Object.fromEntries(snap.fields) as typeof opts;
  const visible = o.visibleItems ?? 4;
  const hidden = o.hiddenItems ?? 0;
  const badge = o.badgeCount ?? 0;
  const claim: DisplayTotalClaim = {
    ...currentDisplayTotalClaim(),
    visible_items: visible,
    hidden_items: hidden,
    total_items:
      (typeof visible === "number" && typeof hidden === "number")
        ? visible + hidden : -1,
    badge_count: badge,
    show_badge: typeof badge === "number" && badge > 0,
  };
  const verdict = validateDisplayTotalClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    summary_zh: displayTotalSummary(claim),
    facade_ready: false as const,
    accepted: false as const,
    sellable: 0 as const,
    price: null,
    purchasable: false,
  };
}
