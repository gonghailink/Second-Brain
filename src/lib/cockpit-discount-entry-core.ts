// Cockpit discount entry core — 优惠入口层 + 严格校验 (James
// 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real coupon/discount/payment.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false, sellable=0. Not deployed.
export const DISCOUNT_SECTION_IDS = [
  "coupons", "usable-discounts", "discount-rules", "apply-discount",
] as const;
export type DiscountSectionId = (typeof DISCOUNT_SECTION_IDS)[number];
export const DISCOUNT_SECTION_LABELS_ZH: Record<DiscountSectionId, string> = {
  "coupons": "优惠券",
  "usable-discounts": "可用优惠",
  "discount-rules": "优惠规则",
  "apply-discount": "使用优惠",
};
export const DISCOUNT_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const DISCOUNT_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const DISCOUNT_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  coupon_count_min: 0, coupon_count_max: 9999,
  max_discount_pct_min: 0, max_discount_pct_max: 100,
  columns_min: 1, columns_max: 4,
} as const;
export interface DiscountSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface DiscountEntryClaim {
  enabled: boolean; active_section: string;
  sections: DiscountSectionEntry[];
  selected_tier: string; billing_cycle: string;
  coupon_count: number; usable_count: number; used_count: number;
  max_discount_pct: number;
  membership_in_payment: boolean; configurable: boolean;
  discount_open: boolean; coupon_issued: boolean;
  discount_applied: boolean; stackable: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface DiscountEntryVerdict {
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
  "billing_cycle", "coupon_count", "usable_count", "used_count",
  "max_discount_pct", "membership_in_payment", "configurable",
  "discount_open", "coupon_issued", "discount_applied", "stackable",
  "checkout_open", "payment_opened", "auto_renew",
  "card_details_in_chat", "columns", "facade_ready", "accepted",
  "purchasable", "price", "sellable",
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
/** 严格校验优惠入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled 严格
 *  boolean; active_section 四节白名单且恒可用; sections 恰四项
 *  顺序/中文标签钉死, badge 整数 0..999, available 严格 boolean,
 *  使用优惠节恒不可用 (未开卖不冒充能用优惠); selected_tier
 *  四档; billing_cycle 四周期; coupon/usable/used 计数整数
 *  0..9999 且 usable+used 不超 coupon, 未开卖期三计数与
 *  max_discount_pct 恒 0, 空优惠 active 恒优惠券;
 *  membership_in_payment/configurable 恒严格 true; discount_open/
 *  coupon_issued/discount_applied/stackable/checkout_open/
 *  payment_opened/auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4; 字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price 恒 null;
 *  sellable 恒严格 0.
 *  Fail-closed. */
export function validateDiscountEntryClaim(
  input: unknown,
): DiscountEntryVerdict {
  const defects: string[] = [];
  const done = (): DiscountEntryVerdict => ({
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
    (DISCOUNT_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(DISCOUNT_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(DISCOUNT_BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const countKeys = ["coupon_count", "usable_count", "used_count"] as const;
  const counts: Record<string, number> = {};
  let countsOk = true;
  for (const key of countKeys) {
    if (!(key in rec)) { countsOk = false; continue; }
    const v = rec[key];
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < DISCOUNT_ENTRY_LIMITS.coupon_count_min ||
        v > DISCOUNT_ENTRY_LIMITS.coupon_count_max) {
      defects.push(`${key.replaceAll("_", "-")}-out-of-range`);
      countsOk = false;
    } else {
      counts[key] = v;
      if (v !== 0) defects.push(`discount-claimed-before-open:${key}`);
    }
  }
  if (countsOk &&
      counts.usable_count + counts.used_count > counts.coupon_count) {
    defects.push("discount-count-mismatch");
  }
  if (countsOk && counts.coupon_count === 0 && activeOk &&
      rec.active_section !== "coupons") {
    defects.push("empty-discount-active-section");
  }
  if ("max_discount_pct" in rec) {
    const v = rec.max_discount_pct;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < DISCOUNT_ENTRY_LIMITS.max_discount_pct_min ||
        v > DISCOUNT_ENTRY_LIMITS.max_discount_pct_max) {
      defects.push("max-discount-pct-out-of-range");
    } else if (v !== 0) {
      defects.push("discount-claimed-before-open:max_discount_pct");
    }
  }
  if ("membership_in_payment" in rec && rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("not-configurable");
  }
  const falseKeys: Array<[string, string]> = [
    ["discount_open", "discount-claimed-open"],
    ["coupon_issued", "coupon-claimed-issued"],
    ["discount_applied", "discount-claimed-applied"],
    ["stackable", "discount-claimed-stackable"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < DISCOUNT_ENTRY_LIMITS.columns_min ||
        v > DISCOUNT_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DISCOUNT_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DISCOUNT_SECTION_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`); return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== DISCOUNT_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < DISCOUNT_ENTRY_LIMITS.badge_count_min ||
              v > DISCOUNT_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "apply-discount" && e.available === true) {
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
  if ("sellable" in rec && rec.sellable !== 0) defects.push("sellable-claimed");
  return done();
}
/** 当前默认声明: 优惠券/可用优惠/优惠规则可看、使用优惠灰置、
 *  免费档、年付、计数与折扣率恒 0、三列, badge 恒 0,
 *  price 恒 null. */
export function currentDiscountEntryClaim(): DiscountEntryClaim {
  return {
    enabled: true, active_section: "coupons",
    sections: DISCOUNT_SECTION_IDS.map((id) => ({
      id, label_zh: DISCOUNT_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "apply-discount",
    })),
    selected_tier: "free", billing_cycle: "annual",
    coupon_count: 0, usable_count: 0, used_count: 0, max_discount_pct: 0,
    membership_in_payment: true, configurable: true,
    discount_open: false, coupon_issued: false, discount_applied: false,
    stackable: false, checkout_open: false, payment_opened: false,
    auto_renew: false, card_details_in_chat: false, columns: 3,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function discountEntryLayout(claim: unknown): string[][] {
  if (!validateDiscountEntryClaim(claim).ok) return [];
  const c = claim as DiscountEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 空优惠明标暂无优惠. */
export function discountEntrySummary(claim: unknown): string {
  if (!validateDiscountEntryClaim(claim).ok) return "";
  const c = claim as DiscountEntryClaim;
  if (!c.enabled) return "";
  const coupons = c.coupon_count === 0
    ? "暂无优惠" : `${c.coupon_count}张`;
  return `优惠入口 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${coupons} · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitDiscountEntry(opts: {
  selectedTier?: string; billingCycle?: string; couponCount?: number;
  maxDiscountPct?: number; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null,
      sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "couponCount", "maxDiscountPct",
    "columns", "reducedMotion",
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
  const claim: DiscountEntryClaim = {
    ...currentDiscountEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.couponCount !== undefined
      ? { coupon_count: opts.couponCount } : {}),
    ...(opts.maxDiscountPct !== undefined
      ? { max_discount_pct: opts.maxDiscountPct } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateDiscountEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: discountEntryLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? discountEntrySummary(claim) : "优惠入口静止（减少动态）",
  };
}
