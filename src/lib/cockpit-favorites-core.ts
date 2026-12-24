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
  "enabled", "sort_mode", "max_items", "show_memory", "items",
  "facade_ready", "accepted", "price",
]);
const ENTRY_KEYS = new Set(["id", "title_zh", "kind", "pinned"]);
const ID_RE = /^[a-z][a-z0-9_-]*$/;

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验一份收藏记忆声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒); enabled/show_memory 严格 boolean;
 *  sort_mode 三值白名单; max_items 整数 1..200 且 items 不得超限;
 *  每项精确键集, id 小写模式不重复, title_zh 非空无首尾空白无控制
 *  字符 ≤64, kind 四值白名单, pinned 严格 boolean; 字符串数/NaN/
 *  Infinity/boolean 冒充数一律拒; facade_ready/accepted 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateFavoritesClaim(input: unknown): FavoritesVerdict {
  const defects: string[] = [];
  const done = (): FavoritesVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if ("show_memory" in rec && typeof rec.show_memory !== "boolean") {
    defects.push("show-memory-not-boolean");
  }
  if ("sort_mode" in rec &&
      !(FAVORITES_SORT_MODES as readonly string[]).includes(
        rec.sort_mode as string)) {
    defects.push("sort-mode-not-allowed");
  }
  let maxItems: number | null = null;
  if ("max_items" in rec) {
    const v = rec.max_items;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < FAVORITES_LIMITS.max_items_min ||
        v > FAVORITES_LIMITS.max_items_max) {
      defects.push("max-items-out-of-range");
    } else {
      maxItems = v;
    }
  }
  if ("items" in rec) {
    const items = rec.items;
    if (!Array.isArray(items)) {
      defects.push("items-not-array");
    } else {
      if (maxItems !== null && items.length > maxItems) {
        defects.push("items-over-max");
      }
      const ids = new Set<string>();
      items.forEach((entry, i) => {
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e) {
          if (typeof e.id !== "string" || e.id.length > FAVORITES_LIMITS.id_max ||
              !ID_RE.test(e.id)) {
            defects.push(`entry-id-bad:${i}`);
          } else if (ids.has(e.id)) {
            defects.push(`entry-id-dup:${i}`);
          } else {
            ids.add(e.id);
          }
        }
        if ("title_zh" in e) {
          const t = e.title_zh;
          if (typeof t !== "string" || t.length === 0 ||
              t.length > FAVORITES_LIMITS.title_max || t.trim() !== t ||
              /[\u0000-\u001f\u007f​-‍﻿]/.test(t)) {
            defects.push(`entry-title-bad:${i}`);
          }
        }
        if ("kind" in e &&
            !(FAVORITE_KINDS as readonly string[]).includes(e.kind as string)) {
          defects.push(`entry-kind-not-allowed:${i}`);
        }
        if ("pinned" in e && typeof e.pinned !== "boolean") {
          defects.push(`entry-pinned-not-boolean:${i}`);
        }
      });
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
  if (!validateFavoritesClaim(claim).ok) return [];
  const c = claim as FavoritesClaim;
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
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(
    ["sortMode", "maxItems", "showMemory", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  if (opts.showMemory !== undefined &&
      typeof opts.showMemory !== "boolean") {
    return fail("showMemory-must-be-boolean");
  }
  const claim: FavoritesClaim = {
    ...currentFavoritesClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.sortMode !== undefined ? { sort_mode: opts.sortMode } : {}),
    ...(opts.maxItems !== undefined ? { max_items: opts.maxItems } : {}),
    ...(opts.showMemory !== undefined
      ? { show_memory: opts.showMemory } : {}),
  };
  const verdict = validateFavoritesClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    list: favoritesList(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `收藏记忆 · ${claim.sort_mode}排序 · 上限${claim.max_items}`
      : "收藏记忆静止（减少动态）",
  };
}
