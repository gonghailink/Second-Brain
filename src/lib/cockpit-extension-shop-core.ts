// Cockpit extension shop core — 扩展商店 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 最新界面: 扩展商店展开
// 商店/市场两页签). Pure logic, no bindings. Facade is NOT
// finished: facade_ready pinned strictly false — 未完成不冒充.
// purchasable pinned false, price=null: 商店未开卖不冒充可买.
// accepted=false until Commander acceptance / James pricing.
// Not deployed.
export const EXTENSION_SHOP_TAB_IDS = ["shop", "market"] as const;
export type ExtensionShopTabId = (typeof EXTENSION_SHOP_TAB_IDS)[number];

export const EXTENSION_SHOP_TAB_LABELS_ZH: Record<ExtensionShopTabId, string> = {
  "shop": "商店",
  "market": "市场",
};

export const EXTENSION_SHOP_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  item_count_min: 0, item_count_max: 9999,
} as const;

export interface ExtensionShopTab {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface ExtensionShopClaim {
  enabled: boolean;
  active_tab: string;
  tabs: ExtensionShopTab[];
  columns: number;
  item_count: number;
  purchasable: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ExtensionShopVerdict {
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
  "enabled", "active_tab", "tabs", "columns", "item_count",
  "purchasable", "facade_ready", "accepted", "price",
]);
const TAB_KEYS = new Set(["id", "label_zh", "badge_count", "locked"]);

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

/** 严格校验一份扩展商店声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒); enabled 严格 boolean; active_tab
 *  须在商店/市场白名单; tabs 恰两项且顺序/中文标签钉死, 每项
 *  精确键集, badge_count 整数 0..999, locked 严格 boolean;
 *  columns 整数 1..4, item_count 整数 0..9999 (示例数不冒充真数);
 *  字符串数/NaN/Infinity/boolean 冒充数一律拒; purchasable/
 *  facade_ready/accepted 恒严格 false (未开卖/未完成不冒充);
 *  price 恒 null. Fail-closed, 不抛错. */
export function validateExtensionShopClaim(
  input: unknown,
): ExtensionShopVerdict {
  const defects: string[] = [];
  const done = (): ExtensionShopVerdict => ({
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
  if ("active_tab" in rec &&
      !(EXTENSION_SHOP_TAB_IDS as readonly string[]).includes(
        rec.active_tab as string)) {
    defects.push("active-tab-not-allowed");
  }
  checkIntRange(rec, "columns",
    EXTENSION_SHOP_LIMITS.columns_min, EXTENSION_SHOP_LIMITS.columns_max,
    defects);
  checkIntRange(rec, "item_count",
    EXTENSION_SHOP_LIMITS.item_count_min,
    EXTENSION_SHOP_LIMITS.item_count_max, defects);
  if ("tabs" in rec) {
    const tabs = rec.tabs;
    if (!Array.isArray(tabs) || tabs.length !== EXTENSION_SHOP_TAB_IDS.length) {
      defects.push("tabs-not-two");
    } else {
      tabs.forEach((entry, i) => {
        const wantId = EXTENSION_SHOP_TAB_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`tab-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, TAB_KEYS, defects, `tab${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`tab-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== EXTENSION_SHOP_TAB_LABELS_ZH[wantId]) {
          defects.push(`tab-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < EXTENSION_SHOP_LIMITS.badge_count_min ||
              v > EXTENSION_SHOP_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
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

/** 当前实盘默认声明: 商店/市场两页签无徽章未锁定、两列、零商品,
 *  供组装后过 validateExtensionShopClaim. 示例数字不冒充真数. */
export function currentExtensionShopClaim(): ExtensionShopClaim {
  return {
    enabled: true,
    active_tab: "shop",
    tabs: EXTENSION_SHOP_TAB_IDS.map((id) => ({
      id,
      label_zh: EXTENSION_SHOP_TAB_LABELS_ZH[id],
      badge_count: 0,
      locked: false,
    })),
    columns: 2,
    item_count: 0,
    purchasable: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 商店页签布局: 合法且 enabled 时返回页签 id 顺序; 不合法或
 *  disabled 返回空数组 fail-closed, 不假装开店. */
export function extensionShopTabLayout(claim: unknown): string[] {
  if (!validateExtensionShopClaim(claim).ok) return [];
  const c = claim as ExtensionShopClaim;
  if (!c.enabled) return [];
  return c.tabs.map((t) => t.id);
}

/** 规划扩展商店: opts 精确键集严格校验, reducedMotion 关商店.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null,
 *  purchasable 恒 false. */
export function planCockpitExtensionShop(opts: {
  activeTab?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activeTab", "columns", "reducedMotion"]);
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
  const claim: ExtensionShopClaim = {
    ...currentExtensionShopClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeTab !== undefined ? { active_tab: opts.activeTab } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateExtensionShopClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: extensionShopTabLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `扩展商店 · 当前${EXTENSION_SHOP_TAB_LABELS_ZH[claim.active_tab as ExtensionShopTabId]} · ${claim.columns}列 · 未开卖`
      : "扩展商店静止（减少动态）",
  };
}
