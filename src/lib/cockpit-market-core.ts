// Cockpit market core — 市场页 + 严格校验 (James 2026-12-24
// 最新界面: 扩展商店展开商店/市场两页签; 数据源代理售卖是开关,
// 平台分成最少百分之六十、必要时可到百分之七十). Pure logic,
// no bindings. Facade is NOT finished: facade_ready pinned
// strictly false — 未完成不冒充. resale_open/purchasable pinned
// false, price=null: 市场未开卖/未开转售不冒充可买可卖.
// accepted=false until Commander acceptance / James pricing.
// Not deployed.
export const MARKET_CATEGORY_IDS = [
  "data", "skills", "extensions", "tools",
] as const;
export type MarketCategoryId = (typeof MARKET_CATEGORY_IDS)[number];

export const MARKET_CATEGORY_LABELS_ZH: Record<MarketCategoryId, string> = {
  "data": "数据",
  "skills": "技能",
  "extensions": "扩展",
  "tools": "工具",
};

export const MARKET_SORT_MODES = ["featured", "newest", "popular"] as const;

export const MARKET_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  listing_count_min: 0, listing_count_max: 99999,
  seller_count_min: 0, seller_count_max: 9999,
  platform_share_pct_min: 60, platform_share_pct_max: 70,
} as const;

export interface MarketCategory {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface MarketClaim {
  enabled: boolean;
  active_category: string;
  categories: MarketCategory[];
  columns: number;
  listing_count: number;
  seller_count: number;
  sort_mode: string;
  show_locked: boolean;
  platform_share_pct: number;
  resale_open: boolean;
  purchasable: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface MarketVerdict {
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
  "enabled", "active_category", "categories", "columns",
  "listing_count", "seller_count", "sort_mode", "show_locked",
  "platform_share_pct", "resale_open", "purchasable",
  "facade_ready", "accepted", "price",
]);
const CATEGORY_KEYS = new Set(["id", "label_zh", "badge_count", "locked"]);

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
): boolean {
  if (!(key in rec)) return false;
  const v = rec[key];
  if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
    defects.push(`${key.replace(/_/g, "-")}-out-of-range`);
    return false;
  }
  return true;
}

/** 严格校验一份市场声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒); enabled/show_locked 严格
 *  boolean; active_category 须在四分类白名单且未锁定 (锁着的
 *  分类不冒充正在逛); categories 恰四项且顺序/中文标签钉死,
 *  每项精确键集, badge_count 整数 0..999, locked 严格 boolean;
 *  columns 整数 1..4; listing_count 整数 0..99999, seller_count
 *  整数 0..9999 且有上架必有卖家、卖家不多于上架 (示例数不
 *  冒充真数); sort_mode 三值白名单; platform_share_pct 整数
 *  60..70 (平台分成下限六成、上限七成, 代理留四成保生存);
 *  字符串数/NaN/Infinity/boolean 冒充数一律拒; resale_open/
 *  purchasable/facade_ready/accepted 恒严格 false (未开转售/
 *  未开卖/未完成不冒充); price 恒 null. Fail-closed, 不抛错. */
export function validateMarketClaim(input: unknown): MarketVerdict {
  const defects: string[] = [];
  const done = (): MarketVerdict => ({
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
  const activeOk = "active_category" in rec &&
    (MARKET_CATEGORY_IDS as readonly string[]).includes(
      rec.active_category as string);
  if ("active_category" in rec && !activeOk) {
    defects.push("active-category-not-allowed");
  }
  if ("sort_mode" in rec &&
      !(MARKET_SORT_MODES as readonly string[]).includes(
        rec.sort_mode as string)) {
    defects.push("sort-mode-not-allowed");
  }
  checkIntRange(rec, "columns",
    MARKET_LIMITS.columns_min, MARKET_LIMITS.columns_max, defects);
  const listingOk = checkIntRange(rec, "listing_count",
    MARKET_LIMITS.listing_count_min, MARKET_LIMITS.listing_count_max,
    defects);
  const sellerOk = checkIntRange(rec, "seller_count",
    MARKET_LIMITS.seller_count_min, MARKET_LIMITS.seller_count_max,
    defects);
  if (listingOk && sellerOk) {
    const listing = rec.listing_count as number;
    const seller = rec.seller_count as number;
    if (listing > 0 && seller === 0) defects.push("listing-without-seller");
    if (seller > listing) defects.push("seller-exceeds-listing");
  }
  checkIntRange(rec, "platform_share_pct",
    MARKET_LIMITS.platform_share_pct_min,
    MARKET_LIMITS.platform_share_pct_max, defects);
  if ("categories" in rec) {
    const categories = rec.categories;
    if (!Array.isArray(categories) ||
        categories.length !== MARKET_CATEGORY_IDS.length) {
      defects.push("categories-not-four");
    } else {
      categories.forEach((entry, i) => {
        const wantId = MARKET_CATEGORY_IDS[i];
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
            e.label_zh !== MARKET_CATEGORY_LABELS_ZH[wantId]) {
          defects.push(`category-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < MARKET_LIMITS.badge_count_min ||
              v > MARKET_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (activeOk && wantId === rec.active_category &&
            e.locked === true) {
          defects.push("active-category-locked");
        }
      });
    }
  }
  if ("resale_open" in rec && rec.resale_open !== false) {
    defects.push("resale-claimed-open");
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

/** 当前实盘默认声明: 四分类无徽章、数据/技能开放、扩展/工具
 *  会员锁定、两列、零上架零卖家、平台分成六成, 供组装后过
 *  validateMarketClaim. 示例数字不冒充真数. */
export function currentMarketClaim(): MarketClaim {
  return {
    enabled: true,
    active_category: "data",
    categories: MARKET_CATEGORY_IDS.map((id, i) => ({
      id,
      label_zh: MARKET_CATEGORY_LABELS_ZH[id],
      badge_count: 0,
      locked: i >= 2,
    })),
    columns: 2,
    listing_count: 0,
    seller_count: 0,
    sort_mode: "featured",
    show_locked: true,
    platform_share_pct: 60,
    resale_open: false,
    purchasable: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 市场分类布局: 合法且 enabled 时返回分类 id 顺序
 *  (show_locked=false 滤锁定); 不合法或 disabled 返回空数组
 *  fail-closed, 不假装开市. */
export function marketCategoryLayout(claim: unknown): string[] {
  if (!validateMarketClaim(claim).ok) return [];
  const c = claim as MarketClaim;
  if (!c.enabled) return [];
  return c.categories
    .filter((cat) => c.show_locked || !cat.locked)
    .map((cat) => cat.id);
}

/** 规划市场页: opts 精确键集严格校验, reducedMotion 关市场.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null,
 *  purchasable/resale_open 恒 false. */
export function planCockpitMarket(opts: {
  activeCategory?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activeCategory", "columns", "reducedMotion"]);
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
  const claim: MarketClaim = {
    ...currentMarketClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeCategory !== undefined
      ? { active_category: opts.activeCategory } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateMarketClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: marketCategoryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    resale_open: false,
    summary_zh: claim.enabled
      ? `市场 · 当前${MARKET_CATEGORY_LABELS_ZH[claim.active_category as MarketCategoryId]} · ${claim.columns}列 · 平台分成${claim.platform_share_pct}% · 未开卖`
      : "市场静止（减少动态）",
  };
}
