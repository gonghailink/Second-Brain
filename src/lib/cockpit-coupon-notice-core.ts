// Cockpit coupon notice core — 优惠券提醒层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real coupon/notice/payment.
// 与 coupon-expiry 分工: 那核管过期面, 本核管提醒面.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false, sellable=0. Not deployed.
export const COUPON_NOTICE_SECTION_IDS = [
  "notice-overview", "expiring-notice", "expired-notice",
  "notice-settings",
] as const;
export type CouponNoticeSectionId =
  (typeof COUPON_NOTICE_SECTION_IDS)[number];
export const COUPON_NOTICE_SECTION_LABELS_ZH:
  Record<CouponNoticeSectionId, string> = {
  "notice-overview": "提醒总览",
  "expiring-notice": "到期提醒",
  "expired-notice": "过期提醒",
  "notice-settings": "提醒设置",
};
export const COUPON_NOTICE_TIER_IDS =
  ["free", "entry", "mid", "high"] as const;
export const COUPON_NOTICE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const COUPON_NOTICE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  lead_days_min: 0, lead_days_max: 90,
  repeat_days_min: 0, repeat_days_max: 30,
  max_notice_min: 0, max_notice_max: 99,
  columns_min: 1, columns_max: 4,
} as const;
export interface CouponNoticeSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface CouponNoticeClaim {
  enabled: boolean; active_section: string;
  sections: CouponNoticeSectionEntry[];
  selected_tier: string; billing_cycle: string;
  coupon_count: number; notice_count: number;
  pending_notice_count: number; sent_notice_count: number;
  notice_lead_days: number; repeat_interval_days: number;
  max_notice_count: number;
  membership_in_payment: boolean; configurable: boolean;
  requires_checkout: boolean; stacking_forbidden: boolean;
  transfer_forbidden: boolean; expiry_notice_required: boolean;
  notice_before_expiry: boolean; expired_not_redeemable: boolean;
  notice_open: boolean; notice_sent: boolean;
  external_notice_sent: boolean; email_notice_sent: boolean;
  sms_notice_sent: boolean; push_notice_sent: boolean;
  coupon_issued: boolean; coupon_claimed: boolean;
  coupon_redeemed: boolean; coupon_expired: boolean;
  auto_extend: boolean; transferable: boolean; stackable: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface CouponNoticeVerdict {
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
  "billing_cycle", "coupon_count", "notice_count",
  "pending_notice_count", "sent_notice_count",
  "notice_lead_days", "repeat_interval_days", "max_notice_count",
  "membership_in_payment", "configurable", "requires_checkout",
  "stacking_forbidden", "transfer_forbidden",
  "expiry_notice_required", "notice_before_expiry",
  "expired_not_redeemable",
  "notice_open", "notice_sent", "external_notice_sent",
  "email_notice_sent", "sms_notice_sent", "push_notice_sent",
  "coupon_issued", "coupon_claimed", "coupon_redeemed",
  "coupon_expired", "auto_extend", "transferable", "stackable",
  "checkout_open", "payment_opened", "auto_renew",
  "card_details_in_chat",
  "columns", "facade_ready", "accepted", "purchasable", "price",
  "sellable",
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
/** 严格校验优惠券提醒声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 提醒设置恒不可用 (提醒未开通
 *  不冒充可设置/会发提醒); selected_tier 四档;
 *  billing_cycle 四周期; coupon/notice/pending/sent
 *  整数 0..9999 且 pending+sent 恒等于 notice, 未开卖期
 *  四计数与 notice_lead_days/repeat_interval_days/
 *  max_notice_count 恒 0 (没开通冒充有券/已排提醒/
 *  已发提醒/提前天数/重复间隔/提醒上限拒),
 *  无券 active 恒提醒总览;
 *  membership_in_payment/configurable/requires_checkout/
 *  stacking_forbidden/transfer_forbidden/
 *  expiry_notice_required/notice_before_expiry/
 *  expired_not_redeemable 恒严格 true (兑换须结账、
 *  不可叠加转让、过期须提前提醒、过期后不可兑换);
 *  notice_open/notice_sent/external/email/sms/push
 *  发送/coupon_issued/claimed/redeemed/expired/
 *  auto_extend/transferable/stackable/checkout_open/
 *  payment_opened/auto_renew/card_details_in_chat
 *  恒严格 false; columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null; sellable 恒严格 0. Fail-closed. */
export function validateCouponNoticeClaim(
  input: unknown,
): CouponNoticeVerdict {
  const defects: string[] = [];
  const done = (): CouponNoticeVerdict => ({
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
    (COUPON_NOTICE_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(COUPON_NOTICE_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(COUPON_NOTICE_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`coupon-notice-claimed-before-open:${key}`);
    return v;
  };
  const coupons = zeroInt("coupon_count",
    COUPON_NOTICE_LIMITS.count_min, COUPON_NOTICE_LIMITS.count_max,
    "coupon-count");
  const notices = zeroInt("notice_count",
    COUPON_NOTICE_LIMITS.count_min, COUPON_NOTICE_LIMITS.count_max,
    "notice-count");
  const pending = zeroInt("pending_notice_count",
    COUPON_NOTICE_LIMITS.count_min, COUPON_NOTICE_LIMITS.count_max,
    "pending-notice-count");
  const sent = zeroInt("sent_notice_count",
    COUPON_NOTICE_LIMITS.count_min, COUPON_NOTICE_LIMITS.count_max,
    "sent-notice-count");
  if (notices !== undefined && pending !== undefined &&
      sent !== undefined && pending + sent !== notices) {
    defects.push("notice-counts-not-sum");
  }
  zeroInt("notice_lead_days", COUPON_NOTICE_LIMITS.lead_days_min,
    COUPON_NOTICE_LIMITS.lead_days_max, "notice-lead-days");
  zeroInt("repeat_interval_days", COUPON_NOTICE_LIMITS.repeat_days_min,
    COUPON_NOTICE_LIMITS.repeat_days_max, "repeat-interval-days");
  zeroInt("max_notice_count", COUPON_NOTICE_LIMITS.max_notice_min,
    COUPON_NOTICE_LIMITS.max_notice_max, "max-notice-count");
  if (coupons === 0 && activeOk &&
      rec.active_section !== "notice-overview") {
    defects.push("empty-coupon-notice-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["requires_checkout", "redeem-not-at-checkout"],
    ["stacking_forbidden", "stacking-not-forbidden"],
    ["transfer_forbidden", "transfer-not-forbidden"],
    ["expiry_notice_required", "expiry-notice-not-required"],
    ["notice_before_expiry", "notice-not-before-expiry"],
    ["expired_not_redeemable", "expired-still-redeemable"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["notice_open", "notice-claimed-open"],
    ["notice_sent", "notice-claimed-sent"],
    ["external_notice_sent", "external-notice-claimed-sent"],
    ["email_notice_sent", "email-notice-claimed-sent"],
    ["sms_notice_sent", "sms-notice-claimed-sent"],
    ["push_notice_sent", "push-notice-claimed-sent"],
    ["coupon_issued", "coupon-claimed-issued"],
    ["coupon_claimed", "coupon-claimed-claimed"],
    ["coupon_redeemed", "coupon-claimed-redeemed"],
    ["coupon_expired", "coupon-claimed-expired"],
    ["auto_extend", "auto-extend-claimed"],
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
        v < COUPON_NOTICE_LIMITS.columns_min ||
        v > COUPON_NOTICE_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== COUPON_NOTICE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = COUPON_NOTICE_SECTION_IDS[i];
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
            e.label_zh !== COUPON_NOTICE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < COUPON_NOTICE_LIMITS.badge_count_min ||
              v > COUPON_NOTICE_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "notice-settings" && e.available === true) {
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
  if (rec.sellable !== 0) defects.push("sellable-claimed");
  return done();
}
/** 当前默认声明: 总览/到期/过期提醒可看、提醒设置灰置、
 *  免费档、年付、计数提前重复上限恒 0、两列. */
export function currentCouponNoticeClaim(): CouponNoticeClaim {
  return {
    enabled: true, active_section: "notice-overview",
    sections: COUPON_NOTICE_SECTION_IDS.map((id) => ({
      id, label_zh: COUPON_NOTICE_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "notice-settings",
    })),
    selected_tier: "free", billing_cycle: "annual",
    coupon_count: 0, notice_count: 0,
    pending_notice_count: 0, sent_notice_count: 0,
    notice_lead_days: 0, repeat_interval_days: 0, max_notice_count: 0,
    membership_in_payment: true, configurable: true,
    requires_checkout: true, stacking_forbidden: true,
    transfer_forbidden: true, expiry_notice_required: true,
    notice_before_expiry: true, expired_not_redeemable: true,
    notice_open: false, notice_sent: false,
    external_notice_sent: false, email_notice_sent: false,
    sms_notice_sent: false, push_notice_sent: false,
    coupon_issued: false, coupon_claimed: false,
    coupon_redeemed: false, coupon_expired: false,
    auto_extend: false, transferable: false, stackable: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function couponNoticeLayout(claim: unknown): string[][] {
  if (!validateCouponNoticeClaim(claim).ok) return [];
  const c = claim as CouponNoticeClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无券明标暂无优惠券. */
export function couponNoticeSummary(claim: unknown): string {
  if (!validateCouponNoticeClaim(claim).ok) return "";
  const c = claim as CouponNoticeClaim;
  if (!c.enabled) return "";
  const coupons = c.coupon_count === 0
    ? "暂无优惠券" : `${c.coupon_count}张优惠券`;
  return `优惠券提醒 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${coupons} · 过期须提前提醒不自动延期 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitCouponNotice(opts: {
  selectedTier?: string; billingCycle?: string;
  couponCount?: number; noticeCount?: number;
  pendingNoticeCount?: number; sentNoticeCount?: number;
  noticeLeadDays?: number; repeatIntervalDays?: number;
  maxNoticeCount?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "couponCount", "noticeCount",
    "pendingNoticeCount", "sentNoticeCount", "noticeLeadDays",
    "repeatIntervalDays", "maxNoticeCount", "columns", "reducedMotion",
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
  const claim: CouponNoticeClaim = {
    ...currentCouponNoticeClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.couponCount !== undefined
      ? { coupon_count: opts.couponCount } : {}),
    ...(opts.noticeCount !== undefined
      ? { notice_count: opts.noticeCount } : {}),
    ...(opts.pendingNoticeCount !== undefined
      ? { pending_notice_count: opts.pendingNoticeCount } : {}),
    ...(opts.sentNoticeCount !== undefined
      ? { sent_notice_count: opts.sentNoticeCount } : {}),
    ...(opts.noticeLeadDays !== undefined
      ? { notice_lead_days: opts.noticeLeadDays } : {}),
    ...(opts.repeatIntervalDays !== undefined
      ? { repeat_interval_days: opts.repeatIntervalDays } : {}),
    ...(opts.maxNoticeCount !== undefined
      ? { max_notice_count: opts.maxNoticeCount } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCouponNoticeClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: couponNoticeLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? couponNoticeSummary(claim) : "优惠券提醒静止（减少动态）",
  };
}
