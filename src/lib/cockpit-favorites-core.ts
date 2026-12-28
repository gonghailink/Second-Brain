// Cockpit favorites core — 收藏记忆 + 严格校验 (James 2026-12-23
// 奢侈又强大; 2026-12-24 最新界面左栏「收藏记忆」分类).
// Pure logic, no bindings. Facade is NOT finished: facade_ready pinned
// strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed. Empty default list: 示例条目不冒充真收藏.
export const FAVORITES_SORT_MODES = ["recent", "pinned", "manual"] as const;
export type FavoritesSortMode = (typeof FAVORITES_SORT_MODES)[number];
export const FAVORITE_KINDS = ["note", "chart", "tool", "memory"] as const;
export type FavoriteKind = (typeof FAVORITE_KINDS)[number];

export const FAVORITES_LIMITS = {
  max_items_min: 1, max_items_max: 200,
  title_max: 64, id_max: 64,
} as const;

export interface FavoriteEntry {
  id: string;
  title_zh: string;
  kind: string;
  pinned: boolean;
}

export interface FavoritesClaim {
  enabled: boolean;
  sort_mode: string;
  max_items: number;
  show_memory: boolean;
  items: FavoriteEntry[];
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface FavoritesVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// own-face 快照: 只认自有可枚举数据描述符, 单次读值. 继承字段读
// 缺席 (不能冒充声明), accessor 具名拒且零调用, hidden/symbol 键
// 整单拒. 校验/list/plan 共用同一快照, 不再回读原对象.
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
function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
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
  "enabled", "sort_mode", "max_items", "show_memory", "items",
  "facade_ready", "accepted", "price",
]);
const ENTRY_KEYS = new Set(["id", "title_zh", "kind", "pinned"]);
const ID_RE = /^[a-z][a-z0-9_-]*$/;

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkKeys(
  fields: Map<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Set<string>();
  for (const k of fields.keys()) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!fields.has(k)) defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验一份收藏记忆声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒); enabled/show_memory 严格 boolean;
 *  sort_mode 三值白名单; max_items 整数 1..200 且 items 不得超限;
 *  每项精确键集, id 小写模式不重复, title_zh 非空无首尾空白无控制
 *  字符 ≤64, kind 四值白名单, pinned 严格 boolean; 字符串数/NaN/
 *  Infinity/boolean 冒充数一律拒; facade_ready/accepted 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
function snapshotFavoritesClaim(input: unknown): {
  verdict: FavoritesVerdict; claim: FavoritesClaim | null;
} {
  const defects: string[] = [];
  const done = (claim: FavoritesClaim | null = null) => ({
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
  if (!isPlainObject(input)) {
    defects.push("not-plain-object");
    return done();
  }
  const snap = ownSnapshot(input);
  defects.push(...snap.defects);
  const rec = Object.fromEntries(snap.fields) as Record<string, unknown>;
  checkKeys(snap.fields, ALLOWED_KEYS, defects, "");
  if (snap.fields.has("enabled") && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if (snap.fields.has("show_memory") && typeof rec.show_memory !== "boolean") {
    defects.push("show-memory-not-boolean");
  }
  if (snap.fields.has("sort_mode") &&
      !(FAVORITES_SORT_MODES as readonly string[]).includes(
        rec.sort_mode as string)) {
    defects.push("sort-mode-not-allowed");
  }
  let maxItems: number | null = null;
  if (snap.fields.has("max_items")) {
    const v = rec.max_items;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < FAVORITES_LIMITS.max_items_min ||
        v > FAVORITES_LIMITS.max_items_max) {
      defects.push("max-items-out-of-range");
    } else {
      maxItems = v;
    }
  }
  const cleanItems: FavoriteEntry[] = [];
  if (snap.fields.has("items")) {
    const items = rec.items;
    if (!Array.isArray(items)) {
      defects.push("items-not-array");
    } else {
      if (maxItems !== null && items.length > maxItems) {
        defects.push("items-over-max");
      }
      for (const k of Reflect.ownKeys(items)) {
        if (k === "length") continue;
        if (typeof k === "symbol") { defects.push("items-symbol-key"); continue; }
        const d = Object.getOwnPropertyDescriptor(items, k);
        if (!d) continue;
        if (!d.enumerable) { defects.push(`items-hidden-key:${k}`); continue; }
        if (!("value" in d)) { defects.push(`items-accessor-key:${k}`); continue; }
        if (!/^(0|[1-9][0-9]*)$/.test(k) || Number(k) >= items.length) {
          defects.push(`items-ghost-key:${k}`);
        }
      }
      const ids = new Set<string>();
      for (let i = 0; i < items.length; i++) {
        const d = Object.getOwnPropertyDescriptor(items, String(i));
        if (!d || !d.enumerable || !("value" in d)) {
          defects.push(`entry-not-object:${i}`);
          continue;
        }
        const entry = d.value;
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`);
          continue;
        }
        const esnap = ownSnapshot(entry);
        for (const x of esnap.defects) defects.push(`entry${i}-${x}`);
        const e = Object.fromEntries(esnap.fields) as Record<string, unknown>;
        checkKeys(esnap.fields, ENTRY_KEYS, defects, `entry${i}-`);
        if (esnap.fields.has("id")) {
          if (typeof e.id !== "string" || e.id.length > FAVORITES_LIMITS.id_max ||
              !ID_RE.test(e.id)) {
            defects.push(`entry-id-bad:${i}`);
          } else if (ids.has(e.id)) {
            defects.push(`entry-id-dup:${i}`);
          } else {
            ids.add(e.id);
          }
        }
        if (esnap.fields.has("title_zh")) {
          const title = e.title_zh;
          if (typeof title !== "string" || title.length === 0 ||
              title.length > FAVORITES_LIMITS.title_max ||
              title.trim() !== title ||
              /[\u0000-\u001f\u007f\u200b-\u200d\ufeff]/.test(title)) {
            defects.push(`entry-title-bad:${i}`);
          }
        }
        if (esnap.fields.has("kind") &&
            !(FAVORITE_KINDS as readonly string[]).includes(e.kind as string)) {
          defects.push(`entry-kind-not-allowed:${i}`);
        }
        if (esnap.fields.has("pinned") && typeof e.pinned !== "boolean") {
          defects.push(`entry-pinned-not-boolean:${i}`);
        }
        cleanItems.push(e as unknown as FavoriteEntry);
      }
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
  return done({ ...(rec as unknown as FavoritesClaim), items: cleanItems });
}

export function validateFavoritesClaim(input: unknown): FavoritesVerdict {
  return snapshotFavoritesClaim(input).verdict;
}

/** 当前实盘默认声明: 空收藏 (示例不冒充真数), 上限 50, 置顶优先. */
export function currentFavoritesClaim(): FavoritesClaim {
  return {
    enabled: true,
    sort_mode: "pinned",
    max_items: 50,
    show_memory: true,
    items: [],
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 收藏列表: 合法且 enabled 时按 sort_mode 排 (pinned 置顶在前,
 *  recent/manual 保序), show_memory=false 时滤掉 memory 类;
 *  不合法或 disabled 返回空数组 fail-closed. */
export function favoritesList(claim: unknown): FavoriteEntry[] {
  const c = snapshotFavoritesClaim(claim).claim;
  if (!c) return [];
  if (!c.enabled) return [];
  const visible = c.show_memory
    ? [...c.items]
    : c.items.filter((e) => e.kind !== "memory");
  if (c.sort_mode === "pinned") {
    return [...visible.filter((e) => e.pinned),
            ...visible.filter((e) => !e.pinned)];
  }
  return visible;
}

/** 规划收藏记忆: opts 精确键集严格校验, reducedMotion 关面板.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitFavorites(opts: {
  sortMode?: string; maxItems?: number; showMemory?: boolean;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) => ({
    ok: false as const, reason, facade_ready: false as const,
    sellable: 0 as const, price: null,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(
    ["sortMode", "maxItems", "showMemory", "reducedMotion"]);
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
  if (o.showMemory !== undefined &&
      typeof o.showMemory !== "boolean") {
    return fail("showMemory-must-be-boolean");
  }
  const claim: FavoritesClaim = {
    ...currentFavoritesClaim(),
    enabled: !(o.reducedMotion ?? false),
    ...(o.sortMode !== undefined ? { sort_mode: o.sortMode } : {}),
    ...(o.maxItems !== undefined ? { max_items: o.maxItems } : {}),
    ...(o.showMemory !== undefined
      ? { show_memory: o.showMemory } : {}),
  };
  const verdict = validateFavoritesClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    list: favoritesList(claim),
    facade_ready: false as const,
    accepted: false as const,
    sellable: 0 as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `收藏记忆 · ${claim.sort_mode}排序 · 上限${claim.max_items}`
      : "收藏记忆静止（减少动态）",
  };
}
