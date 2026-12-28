// Cockpit coupon expiry core — 优惠券过期层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real coupon/expiry/payment.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const COUPON_EXPIRY_SECTION_IDS = [
  "expiry-overview", "expiring-soon", "expired-list", "expiry-notice",
] as const;
export type CouponExpirySectionId =
  (typeof COUPON_EXPIRY_SECTION_IDS)[number];
export const COUPON_EXPIRY_SECTION_LABELS_ZH:
  Record<CouponExpirySectionId, string> = {
  "expiry-overview": "过期总览",
  "expiring-soon": "即将过期",
  "expired-list": "已过期",
  "expiry-notice": "过期提醒",
};
export const COUPON_EXPIRY_TIER_IDS =
  ["free", "entry", "mid", "high"] as const;
export const COUPON_EXPIRY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const COUPON_EXPIRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  validity_days_min: 0, validity_days_max: 365,
  notice_days_min: 0, notice_days_max: 90,
  extension_days_min: 0, extension_days_max: 90,
  columns_min: 1, columns_max: 4,
} as const;
export interface CouponExpirySectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface CouponExpiryClaim {
  enabled: boolean; active_section: string;
  sections: CouponExpirySectionEntry[];
  selected_tier: string; billing_cycle: string;
  coupon_count: number; expiring_count: number; expired_count: number;
  validity_days: number; expiry_notice_days: number;
  extension_days: number;
  membership_in_payment: boolean; configurable: boolean;
  requires_checkout: boolean; stacking_forbidden: boolean;
  transfer_forbidden: boolean; expiry_notice_required: boolean;
  expired_not_redeemable: boolean;
  expiry_open: boolean; coupon_issued: boolean;
  coupon_claimed: boolean; coupon_redeemed: boolean;
  coupon_expired: boolean; auto_extend: boolean;
  extension_open: boolean; transferable: boolean; stackable: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface CouponExpiryVerdict {
  ok: boolean; facade_ready: false; defects: string[]; sellable: 0;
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
  "billing_cycle", "coupon_count", "expiring_count", "expired_count",
  "validity_days", "expiry_notice_days", "extension_days",
  "membership_in_payment", "configurable", "requires_checkout",
  "stacking_forbidden", "transfer_forbidden",
  "expiry_notice_required", "expired_not_redeemable",
  "expiry_open", "coupon_issued", "coupon_claimed",
  "coupon_redeemed", "coupon_expired", "auto_extend",
  "extension_open", "transferable", "stackable", "checkout_open",
  "payment_opened", "auto_renew", "card_details_in_chat",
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
/** 严格校验优惠券过期声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 过期提醒恒不可用 (提醒未开通
 *  不冒充会发过期提醒); selected_tier 四档;
 *  billing_cycle 四周期; coupon/expiring/expired 整数
 *  0..9999 且 expiring+expired 不超 coupon, 未开卖期
 *  三计数与 validity_days/expiry_notice_days/
 *  extension_days 恒 0 (没开通冒充有券将过期/已过期/
 *  有效期/提醒天数/延期天数拒), 无券 active 恒过期总览;
 *  membership_in_payment/configurable/requires_checkout/
 *  stacking_forbidden/transfer_forbidden/
 *  expiry_notice_required/expired_not_redeemable 恒严格
 *  true (兑换须结账、不可叠加转让、过期须提醒、
 *  过期后不可兑换);
 *  expiry_open/coupon_issued/coupon_claimed/
 *  coupon_redeemed/coupon_expired/auto_extend/
 *  extension_open/transferable/stackable/checkout_open/
 *  payment_opened/auto_renew/card_details_in_chat
 *  恒严格 false; columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateCouponExpiryClaim(
  input: unknown,
): CouponExpiryVerdict {
  const defects: string[] = [];
  const done = (): CouponExpiryVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects, sellable: 0,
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
    (COUPON_EXPIRY_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(COUPON_EXPIRY_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(COUPON_EXPIRY_BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const zeroInt = (
    key: string, min: number, max: number, defectKey: string,
  ): number | undefined => {
    if (!(key in rec)) return undefined;
    const v = rec[key];
    if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
      defects.push(`${defectKey}-out-of-range`);
      return undefined;
    }
    if (v !== 0) defects.push(`coupon-expiry-claimed-before-open:${key}`);
    return v;
  };
  const coupons = zeroInt("coupon_count",
    COUPON_EXPIRY_LIMITS.count_min, COUPON_EXPIRY_LIMITS.count_max,
    "coupon-count");
  const expiring = zeroInt("expiring_count",
    COUPON_EXPIRY_LIMITS.count_min, COUPON_EXPIRY_LIMITS.count_max,
    "expiring-count");
  const expired = zeroInt("expired_count",
    COUPON_EXPIRY_LIMITS.count_min, COUPON_EXPIRY_LIMITS.count_max,
    "expired-count");
  if (coupons !== undefined && expiring !== undefined &&
      expired !== undefined && expiring + expired > coupons) {
    defects.push("expiry-counts-exceed-coupon-count");
  }
  zeroInt("validity_days", COUPON_EXPIRY_LIMITS.validity_days_min,
    COUPON_EXPIRY_LIMITS.validity_days_max, "validity-days");
  zeroInt("expiry_notice_days", COUPON_EXPIRY_LIMITS.notice_days_min,
    COUPON_EXPIRY_LIMITS.notice_days_max, "expiry-notice-days");
  zeroInt("extension_days", COUPON_EXPIRY_LIMITS.extension_days_min,
    COUPON_EXPIRY_LIMITS.extension_days_max, "extension-days");
  if (coupons === 0 && activeOk &&
      rec.active_section !== "expiry-overview") {
    defects.push("empty-coupon-expiry-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["requires_checkout", "redeem-not-at-checkout"],
    ["stacking_forbidden", "stacking-not-forbidden"],
    ["transfer_forbidden", "transfer-not-forbidden"],
    ["expiry_notice_required", "expiry-notice-not-required"],
    ["expired_not_redeemable", "expired-still-redeemable"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["expiry_open", "expiry-claimed-open"],
    ["coupon_issued", "coupon-claimed-issued"],
    ["coupon_claimed", "coupon-claimed-claimed"],
    ["coupon_redeemed", "coupon-claimed-redeemed"],
    ["coupon_expired", "coupon-claimed-expired"],
    ["auto_extend", "auto-extend-claimed"],
    ["extension_open", "extension-claimed-open"],
    ["transferable", "coupon-claimed-transferable"],
    ["stackable", "coupon-claimed-stackable"],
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
        v < COUPON_EXPIRY_LIMITS.columns_min ||
        v > COUPON_EXPIRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== COUPON_EXPIRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = COUPON_EXPIRY_SECTION_IDS[i];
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
            e.label_zh !== COUPON_EXPIRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < COUPON_EXPIRY_LIMITS.badge_count_min ||
              v > COUPON_EXPIRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "expiry-notice" && e.available === true) {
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
/** 当前默认声明: 总览/即将过期/已过期可看、过期提醒灰置、
 *  免费档、年付、计数有效期提醒延期恒 0、两列. */
export function currentCouponExpiryClaim(): CouponExpiryClaim {
  return {
    enabled: true, active_section: "expiry-overview",
    sections: COUPON_EXPIRY_SECTION_IDS.map((id) => ({
      id, label_zh: COUPON_EXPIRY_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "expiry-notice",
    })),
    selected_tier: "free", billing_cycle: "annual",
    coupon_count: 0, expiring_count: 0, expired_count: 0,
    validity_days: 0, expiry_notice_days: 0, extension_days: 0,
    membership_in_payment: true, configurable: true,
    requires_checkout: true, stacking_forbidden: true,
    transfer_forbidden: true, expiry_notice_required: true,
    expired_not_redeemable: true,
    expiry_open: false, coupon_issued: false,
    coupon_claimed: false, coupon_redeemed: false,
    coupon_expired: false, auto_extend: false,
    extension_open: false, transferable: false, stackable: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function couponExpiryLayout(claim: unknown): string[][] {
  if (!validateCouponExpiryClaim(claim).ok) return [];
  const c = claim as CouponExpiryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无券明标暂无优惠券. */
export function couponExpirySummary(claim: unknown): string {
  if (!validateCouponExpiryClaim(claim).ok) return "";
  const c = claim as CouponExpiryClaim;
  if (!c.enabled) return "";
  const coupons = c.coupon_count === 0
    ? "暂无优惠券" : `${c.coupon_count}张优惠券`;
  return `优惠券过期 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${coupons} · 过期不可兑换不自动延期 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitCouponExpiry(opts: {
  selectedTier?: string; billingCycle?: string;
  couponCount?: number; expiringCount?: number;
  expiredCount?: number; validityDays?: number;
  expiryNoticeDays?: number; extensionDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null,
      sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "couponCount", "expiringCount",
    "expiredCount", "validityDays", "expiryNoticeDays",
    "extensionDays", "columns", "reducedMotion",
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
  const claim: CouponExpiryClaim = {
    ...currentCouponExpiryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.couponCount !== undefined
      ? { coupon_count: opts.couponCount } : {}),
    ...(opts.expiringCount !== undefined
      ? { expiring_count: opts.expiringCount } : {}),
    ...(opts.expiredCount !== undefined
      ? { expired_count: opts.expiredCount } : {}),
    ...(opts.validityDays !== undefined
      ? { validity_days: opts.validityDays } : {}),
    ...(opts.expiryNoticeDays !== undefined
      ? { expiry_notice_days: opts.expiryNoticeDays } : {}),
    ...(opts.extensionDays !== undefined
      ? { extension_days: opts.extensionDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCouponExpiryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: couponExpiryLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? couponExpirySummary(claim) : "优惠券过期静止（减少动态）",
  };
}
