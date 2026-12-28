// Cockpit browse core — 左栏「浏览」分类面 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 最新界面左栏六分类之首「浏览」,
// 中栏内容网格/列表浏览, 会员锁定项灰锁展示不冒充开放).
// Pure logic, no bindings. Facade is NOT finished: facade_ready pinned
// strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const BROWSE_VIEW_MODES = ["grid", "list"] as const;
export type BrowseViewMode = (typeof BROWSE_VIEW_MODES)[number];

export const BROWSE_SORT_MODES = ["recent", "name", "popular"] as const;
export type BrowseSortMode = (typeof BROWSE_SORT_MODES)[number];

export const BROWSE_LIMITS = {
  columns_min: 1, columns_max: 6,
  page_size_min: 1, page_size_max: 100,
  item_count_min: 0, item_count_max: 99999,
} as const;

export interface BrowseClaim {
  enabled: boolean;
  view_mode: string;
  sort_mode: string;
  columns: number;
  page_size: number;
  item_count: number;
  show_locked: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BrowseVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// own-face 快照: 只认自有可枚举数据描述符, 单次读值. 继承字段读
// 缺席 (不能冒充声明), accessor 具名拒且零调用, hidden/symbol 键
// 整单拒. 校验/pageCount/plan 共用同一快照, 不再回读原对象.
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
  "enabled", "view_mode", "sort_mode", "columns", "page_size",
  "item_count", "show_locked", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkInt(
  rec: Record<string, unknown>, fields: Map<string, unknown>, key: string,
  min: number, max: number, defects: string[],
): void {
  if (!fields.has(key)) return;
  const v = rec[key];
  if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
    defects.push(`${key}-out-of-range`);
  }
}

/** 严格校验一份浏览面声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重); enabled/show_locked 严格
 *  boolean; view_mode/sort_mode 白名单大小写敏感; columns 整数 1..6,
 *  page_size 整数 1..100, item_count 整数 0..99999 (示例不冒充真数
 *  默认 0); list 视图恒一列, 多列冒充列表拒; 字符串数/NaN/Infinity/
 *  boolean/小数冒充数一律拒; facade_ready/accepted 恒严格 false;
 *  price 恒 null. Fail-closed, 不抛错. */
function snapshotBrowseClaim(input: unknown): {
  verdict: BrowseVerdict; claim: BrowseClaim | null;
} {
  const defects: string[] = [];
  const done = (claim: BrowseClaim | null = null) => ({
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
  if (snap.fields.has("enabled") && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if (snap.fields.has("show_locked") && typeof rec.show_locked !== "boolean") {
    defects.push("show-locked-not-boolean");
  }
  if (snap.fields.has("view_mode") &&
      !(BROWSE_VIEW_MODES as readonly string[]).includes(
        rec.view_mode as string)) {
    defects.push("view-mode-not-allowed");
  }
  if (snap.fields.has("sort_mode") &&
      !(BROWSE_SORT_MODES as readonly string[]).includes(
        rec.sort_mode as string)) {
    defects.push("sort-mode-not-allowed");
  }
  checkInt(rec, snap.fields, "columns",
    BROWSE_LIMITS.columns_min, BROWSE_LIMITS.columns_max, defects);
  checkInt(rec, snap.fields, "page_size",
    BROWSE_LIMITS.page_size_min, BROWSE_LIMITS.page_size_max, defects);
  checkInt(rec, snap.fields, "item_count",
    BROWSE_LIMITS.item_count_min, BROWSE_LIMITS.item_count_max, defects);
  if (rec.view_mode === "list" && isFiniteNumber(rec.columns) &&
      rec.columns !== 1) {
    defects.push("list-view-must-be-one-column");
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
  return done(rec as unknown as BrowseClaim);
}

export function validateBrowseClaim(input: unknown): BrowseVerdict {
  return snapshotBrowseClaim(input).verdict;
}

/** 当前默认声明: 网格浏览、最近排序、三列、每页 24、空目录
 *  (item_count=0, 示例不冒充真数)、锁定项灰锁展示. */
export function currentBrowseClaim(): BrowseClaim {
  return {
    enabled: true,
    view_mode: "grid",
    sort_mode: "recent",
    columns: 3,
    page_size: 24,
    item_count: 0,
    show_locked: true,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 浏览分页数: 合法且 enabled 时 ceil(item_count/page_size),
 *  空目录 0 页; 不合法或 disabled 返回 0 fail-closed. */
export function browsePageCount(claim: unknown): number {
  const c = snapshotBrowseClaim(claim).claim;
  if (!c) return 0;
  if (!c.enabled || c.item_count === 0) return 0;
  return Math.ceil(c.item_count / c.page_size);
}

/** 规划浏览面: opts 精确键集严格校验, reducedMotion 关浏览面.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBrowse(opts: {
  viewMode?: string; sortMode?: string; columns?: number;
  pageSize?: number; itemCount?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) => ({
    ok: false as const, reason, facade_ready: false as const,
    sellable: 0 as const, price: null,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "viewMode", "sortMode", "columns", "pageSize", "itemCount",
    "reducedMotion",
  ]);
  const snap = ownSnapshot(opts);
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  for (const k of snap.fields.keys()) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const o = Object.fromEntries(snap.fields) as typeof opts;
  if (o.reducedMotion !== undefined &&
      typeof o.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: BrowseClaim = {
    ...currentBrowseClaim(),
    enabled: !(o.reducedMotion ?? false),
    ...(o.viewMode !== undefined ? { view_mode: o.viewMode } : {}),
    ...(o.sortMode !== undefined ? { sort_mode: o.sortMode } : {}),
    ...(o.columns !== undefined ? { columns: o.columns } : {}),
    ...(o.pageSize !== undefined ? { page_size: o.pageSize } : {}),
    ...(o.itemCount !== undefined ? { item_count: o.itemCount } : {}),
  };
  const verdict = validateBrowseClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    page_count: browsePageCount(claim),
    facade_ready: false as const,
    accepted: false as const,
    sellable: 0 as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `浏览${claim.view_mode === "grid" ? "网格" : "列表"} · ${claim.columns}列 · 每页${claim.page_size} · 共${claim.item_count}项`
      : "浏览面静止（减少动态）",
  };
}
