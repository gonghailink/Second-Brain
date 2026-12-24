// Cockpit shop core — 商店货架 + 严格校验 (James 2026-12-23
// 奢侈又强大; 会员/开关售卖定版: 只卖数据不卖军师, 基础免费
// 高级默认关, price=null 未定价未开卖). Pure logic, no bindings.
// Facade is NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. purchasable pinned false, price=null: 商店未开卖
// 不冒充可买. accepted=false until Commander acceptance / James
// pricing. Not deployed.
export const SHOP_CATEGORY_IDS = [
  "data", "skill", "theme", "extension",
] as const;
export type ShopCategoryId = (typeof SHOP_CATEGORY_IDS)[number];

export const SHOP_CATEGORY_LABELS_ZH: Record<ShopCategoryId, string> = {
  "data": "数据商品",
  "skill": "技能商品",
  "theme": "主题商品",
  "extension": "扩展商品",
};

export const SHOP_TIERS = ["free", "entry", "mid", "high"] as const;
export const SHOP_SORT_MODES = ["featured", "newest", "name"] as const;

export const SHOP_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  item_count_min: 0, item_count_max: 9999,
} as const;

export interface ShopCategory {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  tier_required: string;
}

export interface ShopClaim {
  enabled: boolean;
  active_category: string;
  categories: ShopCategory[];
  columns: number;
  item_count: number;
  sort_mode: string;
  show_locked: boolean;
  purchasable: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ShopVerdict {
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
  "enabled", "active_category", "categories", "columns", "item_count",
  "sort_mode", "show_locked",
  "purchasable", "facade_ready", "accepted", "price",
]);
const CATEGORY_KEYS = new Set([
  "id", "label_zh", "badge_count", "locked", "tier_required",
]);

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

function checkIntRange(
  rec: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  defects: string[],
): void {
  if (!(key in rec)) return;
  const v = rec[key];
  if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
    defects.push(`${key.replace(/_/g, "-")}-out-of-range`);
  }
}

/** 严格校验一份商店货架声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒); enabled/show_locked 严格 boolean;
 *  active_category 须在四类白名单且未锁定 (锁着的类不冒充正在逛);
 *  categories 恰四项且顺序/中文标签钉死, 每项精确键集,
 *  badge_count 整数 0..999, locked 严格 boolean, tier_required
 *  四档白名单且 locked 时不许 free (不冒充升级门); columns 整数
 *  1..4, item_count 整数 0..9999 (示例数不冒充真数); sort_mode
 *  三值白名单; 字符串数/NaN/Infinity/boolean 冒充数一律拒;
 *  purchasable/facade_ready/accepted 恒严格 false (未开卖/未完成
 *  不冒充); price 恒 null. Fail-closed, 不抛错. */
export function validateShopClaim(input: unknown): ShopVerdict {
  const defects: string[] = [];
  const done = (): ShopVerdict => ({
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
  for (const key of ["enabled", "show_locked"]) {
    if (key in rec && typeof rec[key] !== "boolean") {
      defects.push(`${key.replace(/_/g, "-")}-not-boolean`);
    }
  }
  if ("active_category" in rec &&
      !(SHOP_CATEGORY_IDS as readonly string[]).includes(
        rec.active_category as string)) {
    defects.push("active-category-not-allowed");
  }
  if ("sort_mode" in rec &&
      !(SHOP_SORT_MODES as readonly string[]).includes(
        rec.sort_mode as string)) {
    defects.push("sort-mode-not-allowed");
  }
  checkIntRange(rec, "columns",
    SHOP_LIMITS.columns_min, SHOP_LIMITS.columns_max, defects);
  checkIntRange(rec, "item_count",
    SHOP_LIMITS.item_count_min, SHOP_LIMITS.item_count_max, defects);
  if ("categories" in rec) {
    const categories = rec.categories;
    if (!Array.isArray(categories) ||
        categories.length !== SHOP_CATEGORY_IDS.length) {
      defects.push("categories-not-four");
    } else {
      categories.forEach((entry, i) => {
        const wantId = SHOP_CATEGORY_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`category-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, CATEGORY_KEYS, defects, `category${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`category-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== SHOP_CATEGORY_LABELS_ZH[wantId]) {
          defects.push(`category-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < SHOP_LIMITS.badge_count_min ||
              v > SHOP_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if ("tier_required" in e &&
            !(SHOP_TIERS as readonly string[]).includes(
              e.tier_required as string)) {
          defects.push(`tier-not-allowed:${i}`);
        }
        if (e.locked === true && e.tier_required === "free") {
          defects.push(`locked-free-tier:${i}`);
        }
        if (rec.active_category === wantId && e.locked === true) {
          defects.push("active-category-locked");
        }
      });
    }
  }
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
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

/** 当前实盘默认声明: 四类货架无徽章、数据商品免费开放其余会员
 *  锁定、两列、零商品、精选排序, 供组装后过 validateShopClaim.
 *  示例数字不冒充真数. */
export function currentShopClaim(): ShopClaim {
  return {
    enabled: true,
    active_category: "data",
    categories: SHOP_CATEGORY_IDS.map((id, i) => ({
      id,
      label_zh: SHOP_CATEGORY_LABELS_ZH[id],
      badge_count: 0,
      locked: i !== 0,
      tier_required: i === 0 ? "free" : "entry",
    })),
    columns: 2,
    item_count: 0,
    sort_mode: "featured",
    show_locked: true,
    purchasable: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 商店货架布局: 合法且 enabled 时按列切分类 id (show_locked=false
 *  滤锁定类); 不合法或 disabled 返回空数组 fail-closed, 不假装开店. */
export function shopLayout(claim: unknown): string[][] {
  if (!validateShopClaim(claim).ok) return [];
  const c = claim as ShopClaim;
  if (!c.enabled) return [];
  const ids = c.categories
    .filter((cat) => c.show_locked || !cat.locked)
    .map((cat) => cat.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 规划商店货架: opts 精确键集严格校验, reducedMotion 关商店.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null,
 *  purchasable 恒 false. */
export function planCockpitShop(opts: {
  activeCategory?: string; columns?: number; sortMode?: string;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "activeCategory", "columns", "sortMode", "reducedMotion",
  ]);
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
  const claim: ShopClaim = {
    ...currentShopClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeCategory !== undefined
      ? { active_category: opts.activeCategory } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.sortMode !== undefined ? { sort_mode: opts.sortMode } : {}),
  };
  const verdict = validateShopClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: shopLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `商店货架 · 当前${SHOP_CATEGORY_LABELS_ZH[claim.active_category as ShopCategoryId]} · ${claim.columns}列 · 未开卖`
      : "商店货架静止（减少动态）",
  };
}
