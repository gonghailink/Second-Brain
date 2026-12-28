// Cockpit cart entry core — 购物车入口层 + 严格校验 (James
// 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real cart/checkout/payment.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const CART_SECTION_IDS = [
  "cart-items", "selected-items", "discounts", "checkout",
] as const;
export type CartSectionId = (typeof CART_SECTION_IDS)[number];
export const CART_SECTION_LABELS_ZH: Record<CartSectionId, string> = {
  "cart-items": "购物车",
  "selected-items": "已选商品",
  "discounts": "优惠",
  "checkout": "结账",
};
export const CART_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const CART_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const CART_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  item_count_min: 0, item_count_max: 9999,
  columns_min: 1, columns_max: 4,
} as const;
export interface CartSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface CartEntryClaim {
  enabled: boolean; active_section: string; sections: CartSectionEntry[];
  selected_tier: string; billing_cycle: string;
  item_count: number; selected_count: number; locked_count: number;
  membership_in_payment: boolean; configurable: boolean;
  cart_open: boolean; checkout_open: boolean; order_placed: boolean;
  payment_opened: boolean; discount_applied: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface CartEntryVerdict {
  ok: boolean; facade_ready: false; sellable: 0; defects: string[];
}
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
  "enabled", "active_section", "sections", "selected_tier",
  "billing_cycle", "item_count", "selected_count", "locked_count",
  "membership_in_payment", "configurable", "cart_open",
  "checkout_open", "order_placed", "payment_opened",
  "discount_applied", "auto_renew", "card_details_in_chat",
  "columns", "facade_ready", "accepted", "purchasable", "price", "sellable",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "badge_count", "available"]);
function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function checkKeys(
  rec: Record<string, unknown>, allowed: Set<string>,
  defects: string[], prefix: string,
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
/** 严格校验购物车入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled 严格
 *  boolean; active_section 四节白名单且恒可用; sections 恰四项
 *  顺序/中文标签钉死, badge 整数 0..999, available 严格 boolean,
 *  优惠/结账两节恒不可用 (未开卖不冒充能优惠/能结账);
 *  selected_tier 四档; billing_cycle 四周期; item/selected/locked
 *  计数整数 0..9999 且 selected+locked 不超 item, 未开卖期三
 *  计数恒 0, 空购物车 active 恒购物车; membership_in_payment/
 *  configurable 恒严格 true; cart_open/checkout_open/order_placed/
 *  payment_opened/discount_applied/auto_renew/card_details_in_chat
 *  恒严格 false; columns 整数 1..4; 字符串数/NaN/Infinity/
 *  boolean 冒充数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed. */
export function validateCartEntryClaim(input: unknown): CartEntryVerdict {
  const defects: string[] = [];
  const done = (): CartEntryVerdict => ({
    ok: defects.length === 0, facade_ready: false, sellable: 0, defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object"); return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const activeOk = "active_section" in rec &&
    (CART_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(CART_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(CART_BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const countKeys = ["item_count", "selected_count", "locked_count"] as const;
  const counts: Record<string, number> = {};
  let countsOk = true;
  for (const key of countKeys) {
    if (!(key in rec)) { countsOk = false; continue; }
    const v = rec[key];
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < CART_ENTRY_LIMITS.item_count_min ||
        v > CART_ENTRY_LIMITS.item_count_max) {
      defects.push(`${key.replaceAll("_", "-")}-out-of-range`);
      countsOk = false;
    } else {
      counts[key] = v;
      if (v !== 0) defects.push(`cart-claimed-before-open:${key}`);
    }
  }
  if (countsOk &&
      counts.selected_count + counts.locked_count > counts.item_count) {
    defects.push("cart-count-mismatch");
  }
  if (countsOk && counts.item_count === 0 && activeOk &&
      rec.active_section !== "cart-items") {
    defects.push("empty-cart-active-section");
  }
  if ("membership_in_payment" in rec && rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("not-configurable");
  }
  const falseKeys: Array<[string, string]> = [
    ["cart_open", "cart-claimed-open"],
    ["checkout_open", "checkout-claimed-open"],
    ["order_placed", "order-claimed-placed"],
    ["payment_opened", "payment-claimed-opened"],
    ["discount_applied", "discount-claimed-applied"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < CART_ENTRY_LIMITS.columns_min ||
        v > CART_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== CART_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = CART_SECTION_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`); return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e && e.label_zh !== CART_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < CART_ENTRY_LIMITS.badge_count_min ||
              v > CART_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if ((wantId === "discounts" || wantId === "checkout") &&
            e.available === true) {
          defects.push(`section-claimed-available:${wantId}`);
        }
        if (activeOk && wantId === rec.active_section &&
            e.available !== true) {
          defects.push("active-section-unavailable");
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
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
  }
  if ("price" in rec && rec.price !== null) defects.push("price-claimed");
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}
/** 当前默认声明: 购物车/已选商品可看、优惠/结账灰置、免费档、
 *  年付、计数恒 0、两列, badge 恒 0, price 恒 null. */
export function currentCartEntryClaim(): CartEntryClaim {
  return {
    enabled: true, active_section: "cart-items",
    sections: CART_SECTION_IDS.map((id) => ({
      id, label_zh: CART_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id === "cart-items" || id === "selected-items",
    })),
    selected_tier: "free", billing_cycle: "annual",
    item_count: 0, selected_count: 0, locked_count: 0,
    membership_in_payment: true, configurable: true,
    cart_open: false, checkout_open: false, order_placed: false,
    payment_opened: false, discount_applied: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function cartEntryLayout(claim: unknown): string[][] {
  if (!validateCartEntryClaim(claim).ok) return [];
  const c = claim as CartEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 空购物车明标暂无商品. */
export function cartEntrySummary(claim: unknown): string {
  if (!validateCartEntryClaim(claim).ok) return "";
  const c = claim as CartEntryClaim;
  if (!c.enabled) return "";
  const items = c.item_count === 0 ? "暂无商品" : `${c.item_count}件`;
  return `购物车入口 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${items} · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitCartEntry(opts: {
  selectedTier?: string; billingCycle?: string; itemCount?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
       price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "itemCount", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: CartEntryClaim = {
    ...currentCartEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.itemCount !== undefined ? { item_count: opts.itemCount } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCartEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: cartEntryLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? cartEntrySummary(claim) : "购物车入口静止（减少动态）",
  };
}
