// Cockpit category center core — 左栏分类中心 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 最新桌面/手机界面: 左栏六分类
// 浏览/收藏记忆/数据工具/扩展商店/团队账号/设置显示, 手机两列).
// Pure logic, no bindings. Facade is NOT finished: facade_ready pinned
// strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const CATEGORY_CENTER_IDS = [
  "browse", "favorites-memory", "data-tools",
  "extension-shop", "team-account", "settings-display",
] as const;
export type CategoryCenterId = (typeof CATEGORY_CENTER_IDS)[number];

export const CATEGORY_CENTER_LABELS_ZH: Record<CategoryCenterId, string> = {
  "browse": "浏览",
  "favorites-memory": "收藏记忆",
  "data-tools": "数据工具",
  "extension-shop": "扩展商店",
  "team-account": "团队账号",
  "settings-display": "设置显示",
};

export const CATEGORY_CENTER_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 2,
} as const;

export interface CategoryCenterEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface CategoryCenterClaim {
  enabled: boolean;
  active_category: string;
  categories: CategoryCenterEntry[];
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface CategoryCenterVerdict {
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
  "facade_ready", "accepted", "price",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "badge_count", "locked"]);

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

/** 严格校验一份分类中心声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒); enabled 严格 boolean; active_category
 *  须在六分类白名单; categories 恰六项且顺序/中文标签钉死, 每项
 *  精确键集, badge_count 整数 0..999, locked 严格 boolean; columns
 *  整数 1..2 (桌面一列/手机两列); 字符串数/NaN/Infinity/boolean
 *  冒充数一律拒; facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateCategoryCenterClaim(
  input: unknown,
): CategoryCenterVerdict {
  const defects: string[] = [];
  const done = (): CategoryCenterVerdict => ({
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
  if ("active_category" in rec &&
      !(CATEGORY_CENTER_IDS as readonly string[]).includes(
        rec.active_category as string)) {
    defects.push("active-category-not-allowed");
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < CATEGORY_CENTER_LIMITS.columns_min ||
        v > CATEGORY_CENTER_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("categories" in rec) {
    const cats = rec.categories;
    if (!Array.isArray(cats) || cats.length !== CATEGORY_CENTER_IDS.length) {
      defects.push("categories-not-six");
    } else {
      cats.forEach((entry, i) => {
        const wantId = CATEGORY_CENTER_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== CATEGORY_CENTER_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < CATEGORY_CENTER_LIMITS.badge_count_min ||
              v > CATEGORY_CENTER_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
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

/** 当前实盘默认声明: 六分类无徽章、未锁定、桌面一列, 供组装后过
 *  validateCategoryCenterClaim. 示例数字不冒充真数, badge 恒 0 起. */
export function currentCategoryCenterClaim(): CategoryCenterClaim {
  return {
    enabled: true,
    active_category: "browse",
    categories: CATEGORY_CENTER_IDS.map((id) => ({
      id,
      label_zh: CATEGORY_CENTER_LABELS_ZH[id],
      badge_count: 0,
      locked: false,
    })),
    columns: 1,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 分类布局: 合法且 enabled 时返回按列切分的分类 id 行 (桌面一列
 *  六行 / 手机两列三行); 不合法或 disabled 返回空数组 fail-closed. */
export function categoryCenterLayout(claim: unknown): string[][] {
  if (!validateCategoryCenterClaim(claim).ok) return [];
  const c = claim as CategoryCenterClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.categories.length; i += c.columns) {
    rows.push(c.categories.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 规划分类中心: opts 精确键集严格校验, reducedMotion 关中心.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitCategoryCenter(opts: {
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
  const claim: CategoryCenterClaim = {
    ...currentCategoryCenterClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeCategory !== undefined
      ? { active_category: opts.activeCategory } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCategoryCenterClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: categoryCenterLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `分类中心六类 · 当前${CATEGORY_CENTER_LABELS_ZH[claim.active_category as CategoryCenterId]} · ${claim.columns}列`
      : "分类中心静止（减少动态）",
  };
}
