// Cockpit redeem coupon core — 兑换优惠券层 + 严格校验 (James
// 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real coupon/redeem/payment.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false, sellable=0. Not deployed.
export const REDEEM_COUPON_SECTION_IDS = [
  "redeemable-coupons", "redeem-rules", "confirm-redeem", "redeem-records",
] as const;
export type RedeemCouponSectionId =
  (typeof REDEEM_COUPON_SECTION_IDS)[number];
export const REDEEM_COUPON_SECTION_LABELS_ZH:
  Record<RedeemCouponSectionId, string> = {
  "redeemable-coupons": "可兑换优惠券",
  "redeem-rules": "兑换规则",
  "confirm-redeem": "确认兑换",
  "redeem-records": "兑换记录",
};
export const REDEEM_COUPON_TIER_IDS =
  ["free", "entry", "mid", "high"] as const;
export const REDEEM_COUPON_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const REDEEM_COUPON_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  redeem_limit_min: 0, redeem_limit_max: 99,
  face_pct_min: 0, face_pct_max: 100,
  validity_days_min: 0, validity_days_max: 365,
  columns_min: 1, columns_max: 4,
} as const;
export interface RedeemCouponSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface RedeemCouponClaim {
  enabled: boolean; active_section: string;
  sections: RedeemCouponSectionEntry[];
  selected_tier: string; billing_cycle: string;
  redeemable_count: number; redeemed_count: number; pending_count: number;
  redeem_limit: number; face_pct: number; validity_days: number;
  membership_in_payment: boolean; configurable: boolean;
  requires_checkout: boolean;
  redeem_open: boolean; coupon_issued: boolean; coupon_claimed: boolean;
  coupon_redeemed: boolean; auto_redeem: boolean; transferable: boolean;
  stackable: boolean; checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface RedeemCouponVerdict {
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
  "billing_cycle", "redeemable_count", "redeemed_count", "pending_count",
  "redeem_limit", "face_pct", "validity_days",
  "membership_in_payment", "configurable", "requires_checkout",
  "redeem_open",
  "coupon_issued", "coupon_claimed", "coupon_redeemed", "auto_redeem",
  "transferable", "stackable", "checkout_open", "payment_opened",
  "auto_renew", "card_details_in_chat", "columns", "facade_ready",
  "accepted", "purchasable", "price", "sellable",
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
/** 严格校验兑换优惠券声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认兑换/兑换记录恒不可用
 *  (未开卖不冒充能兑券/已有记录); selected_tier 四档;
 *  billing_cycle 四周期; redeemable/redeemed/pending 整数
 *  0..9999, 未开卖期三计数与 redeem_limit/face_pct/
 *  validity_days 恒 0 (没开通冒充可领/已领/待确认/限额/
 *  面额率/有效期拒), 空兑换 active 恒可兑换优惠券;
 *  membership_in_payment/configurable/requires_checkout
 *  恒严格 true (兑换须结账核销);
 *  redeem_open/coupon_issued/coupon_claimed/coupon_redeemed/
 *  auto_redeem/transferable/stackable/checkout_open/
 *  payment_opened/auto_renew/card_details_in_chat 恒严格
 *  false; columns 整数 1..4; 字符串数/NaN/Infinity/boolean
 *  冒充数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null; sellable 恒严格 0. Fail-closed. */
export function validateRedeemCouponClaim(
  input: unknown,
): RedeemCouponVerdict {
  const defects: string[] = [];
  const done = (): RedeemCouponVerdict => ({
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
    (REDEEM_COUPON_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(REDEEM_COUPON_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(REDEEM_COUPON_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`redeem-coupon-claimed-before-open:${key}`);
    return v;
  };
  const redeemable = zeroInt("redeemable_count",
    REDEEM_COUPON_LIMITS.count_min, REDEEM_COUPON_LIMITS.count_max,
    "redeemable-count");
  zeroInt("redeemed_count", REDEEM_COUPON_LIMITS.count_min,
    REDEEM_COUPON_LIMITS.count_max, "redeemed-count");
  zeroInt("pending_count", REDEEM_COUPON_LIMITS.count_min,
    REDEEM_COUPON_LIMITS.count_max, "pending-count");
  zeroInt("redeem_limit", REDEEM_COUPON_LIMITS.redeem_limit_min,
    REDEEM_COUPON_LIMITS.redeem_limit_max, "redeem-limit");
  zeroInt("face_pct", REDEEM_COUPON_LIMITS.face_pct_min,
    REDEEM_COUPON_LIMITS.face_pct_max, "face-pct");
  zeroInt("validity_days", REDEEM_COUPON_LIMITS.validity_days_min,
    REDEEM_COUPON_LIMITS.validity_days_max, "validity-days");
  if (redeemable === 0 && activeOk &&
      rec.active_section !== "redeemable-coupons") {
    defects.push("empty-redeem-coupon-active-section");
  }
  if ("membership_in_payment" in rec && rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("not-configurable");
  }
  if ("requires_checkout" in rec && rec.requires_checkout !== true) {
    defects.push("redeem-not-at-checkout");
  }
  const falseKeys: Array<[string, string]> = [
    ["redeem_open", "redeem-claimed-open"],
    ["coupon_issued", "coupon-claimed-issued"],
    ["coupon_claimed", "coupon-claimed-claimed"],
    ["coupon_redeemed", "coupon-claimed-redeemed"],
    ["auto_redeem", "auto-redeem-claimed"],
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
        v < REDEEM_COUPON_LIMITS.columns_min ||
        v > REDEEM_COUPON_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== REDEEM_COUPON_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = REDEEM_COUPON_SECTION_IDS[i];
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
            e.label_zh !== REDEEM_COUPON_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < REDEEM_COUPON_LIMITS.badge_count_min ||
              v > REDEEM_COUPON_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if ((wantId === "confirm-redeem" || wantId === "redeem-records") &&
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
/** 当前默认声明: 可兑换/规则可看、确认/记录灰置、免费档、
 *  年付、计数限额面额率有效期恒 0、两列, badge 恒 0. */
export function currentRedeemCouponClaim(): RedeemCouponClaim {
  return {
    enabled: true, active_section: "redeemable-coupons",
    sections: REDEEM_COUPON_SECTION_IDS.map((id) => ({
      id, label_zh: REDEEM_COUPON_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id === "redeemable-coupons" || id === "redeem-rules",
    })),
    selected_tier: "free", billing_cycle: "annual",
    redeemable_count: 0, redeemed_count: 0, pending_count: 0,
    redeem_limit: 0, face_pct: 0, validity_days: 0,
    membership_in_payment: true, configurable: true,
    requires_checkout: true,
    redeem_open: false, coupon_issued: false, coupon_claimed: false,
    coupon_redeemed: false, auto_redeem: false, transferable: false,
    stackable: false, checkout_open: false, payment_opened: false,
    auto_renew: false, card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function redeemCouponLayout(claim: unknown): string[][] {
  if (!validateRedeemCouponClaim(claim).ok) return [];
  const c = claim as RedeemCouponClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 空兑换明标暂无可兑换. */
export function redeemCouponSummary(claim: unknown): string {
  if (!validateRedeemCouponClaim(claim).ok) return "";
  const c = claim as RedeemCouponClaim;
  if (!c.enabled) return "";
  const coupons = c.redeemable_count === 0
    ? "暂无可兑换优惠券" : `${c.redeemable_count}张可兑换`;
  return `兑换优惠券 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${coupons} · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitRedeemCoupon(opts: {
  selectedTier?: string; billingCycle?: string;
  redeemableCount?: number; redeemLimit?: number; facePct?: number;
  validityDays?: number; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
       price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "redeemableCount", "redeemLimit",
    "facePct", "validityDays", "columns", "reducedMotion",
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
  const claim: RedeemCouponClaim = {
    ...currentRedeemCouponClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.redeemableCount !== undefined
      ? { redeemable_count: opts.redeemableCount } : {}),
    ...(opts.redeemLimit !== undefined
      ? { redeem_limit: opts.redeemLimit } : {}),
    ...(opts.facePct !== undefined ? { face_pct: opts.facePct } : {}),
    ...(opts.validityDays !== undefined
      ? { validity_days: opts.validityDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateRedeemCouponClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: redeemCouponLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? redeemCouponSummary(claim) : "兑换优惠券静止（减少动态）",
  };
}
