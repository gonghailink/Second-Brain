// Cockpit coupon rules core — 优惠券规则层 + 严格校验 (James
// 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real coupon/rule/payment.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const COUPON_RULES_SECTION_IDS = [
  "rules-overview", "claim-rules", "redeem-rules", "expiry-rules",
] as const;
export type CouponRulesSectionId =
  (typeof COUPON_RULES_SECTION_IDS)[number];
export const COUPON_RULES_SECTION_LABELS_ZH:
  Record<CouponRulesSectionId, string> = {
  "rules-overview": "规则总览",
  "claim-rules": "领取规则",
  "redeem-rules": "兑换规则",
  "expiry-rules": "过期规则",
};
export const COUPON_RULES_TIER_IDS =
  ["free", "entry", "mid", "high"] as const;
export const COUPON_RULES_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const COUPON_RULES_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  limit_min: 0, limit_max: 99,
  face_pct_min: 0, face_pct_max: 100,
  validity_days_min: 0, validity_days_max: 365,
  expiry_notice_days_min: 0, expiry_notice_days_max: 90,
  columns_min: 1, columns_max: 4,
} as const;
export interface CouponRulesSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface CouponRulesClaim {
  enabled: boolean; active_section: string;
  sections: CouponRulesSectionEntry[];
  selected_tier: string; billing_cycle: string;
  rule_count: number; published_count: number; pending_count: number;
  claim_limit: number; redeem_limit: number;
  max_coupons_per_order: number;
  face_pct: number; validity_days: number; expiry_notice_days: number;
  membership_in_payment: boolean; configurable: boolean;
  requires_checkout: boolean; stacking_forbidden: boolean;
  transfer_forbidden: boolean;
  rules_open: boolean; rules_published: boolean;
  coupon_issued: boolean; coupon_claimed: boolean;
  coupon_redeemed: boolean; auto_claim: boolean; auto_redeem: boolean;
  transferable: boolean; stackable: boolean; checkout_open: boolean;
  payment_opened: boolean; auto_renew: boolean;
  card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface CouponRulesVerdict {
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
  "billing_cycle", "rule_count", "published_count", "pending_count",
  "claim_limit", "redeem_limit", "max_coupons_per_order",
  "face_pct", "validity_days", "expiry_notice_days",
  "membership_in_payment", "configurable", "requires_checkout",
  "stacking_forbidden", "transfer_forbidden",
  "rules_open", "rules_published",
  "coupon_issued", "coupon_claimed", "coupon_redeemed",
  "auto_claim", "auto_redeem",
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
/** 严格校验优惠券规则声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 过期规则恒不可用 (规则未发布
 *  不冒充过期口径已定); selected_tier 四档;
 *  billing_cycle 四周期; rule/published/pending 整数
 *  0..9999, 未开卖期三计数与 claim_limit/redeem_limit/
 *  max_coupons_per_order/face_pct/validity_days/
 *  expiry_notice_days 恒 0 (没开通冒充规则已发布/限额/
 *  面额率/有效期/过期提醒拒), 无规则 active 恒规则总览;
 *  membership_in_payment/configurable/requires_checkout/
 *  stacking_forbidden/transfer_forbidden 恒严格 true
 *  (兑换须结账核销、不可叠加、不可转让);
 *  rules_open/rules_published/coupon_issued/coupon_claimed/
 *  coupon_redeemed/auto_claim/auto_redeem/transferable/
 *  stackable/checkout_open/payment_opened/auto_renew/
 *  card_details_in_chat 恒严格 false; columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateCouponRulesClaim(
  input: unknown,
): CouponRulesVerdict {
  const defects: string[] = [];
  const done = (): CouponRulesVerdict => ({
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
    (COUPON_RULES_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(COUPON_RULES_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(COUPON_RULES_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`coupon-rules-claimed-before-open:${key}`);
    return v;
  };
  const rules = zeroInt("rule_count",
    COUPON_RULES_LIMITS.count_min, COUPON_RULES_LIMITS.count_max,
    "rule-count");
  zeroInt("published_count", COUPON_RULES_LIMITS.count_min,
    COUPON_RULES_LIMITS.count_max, "published-count");
  zeroInt("pending_count", COUPON_RULES_LIMITS.count_min,
    COUPON_RULES_LIMITS.count_max, "pending-count");
  zeroInt("claim_limit", COUPON_RULES_LIMITS.limit_min,
    COUPON_RULES_LIMITS.limit_max, "claim-limit");
  zeroInt("redeem_limit", COUPON_RULES_LIMITS.limit_min,
    COUPON_RULES_LIMITS.limit_max, "redeem-limit");
  zeroInt("max_coupons_per_order", COUPON_RULES_LIMITS.limit_min,
    COUPON_RULES_LIMITS.limit_max, "max-coupons-per-order");
  zeroInt("face_pct", COUPON_RULES_LIMITS.face_pct_min,
    COUPON_RULES_LIMITS.face_pct_max, "face-pct");
  zeroInt("validity_days", COUPON_RULES_LIMITS.validity_days_min,
    COUPON_RULES_LIMITS.validity_days_max, "validity-days");
  zeroInt("expiry_notice_days",
    COUPON_RULES_LIMITS.expiry_notice_days_min,
    COUPON_RULES_LIMITS.expiry_notice_days_max, "expiry-notice-days");
  if (rules === 0 && activeOk &&
      rec.active_section !== "rules-overview") {
    defects.push("empty-coupon-rules-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["requires_checkout", "redeem-not-at-checkout"],
    ["stacking_forbidden", "stacking-not-forbidden"],
    ["transfer_forbidden", "transfer-not-forbidden"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["rules_open", "rules-claimed-open"],
    ["rules_published", "rules-claimed-published"],
    ["coupon_issued", "coupon-claimed-issued"],
    ["coupon_claimed", "coupon-claimed-claimed"],
    ["coupon_redeemed", "coupon-claimed-redeemed"],
    ["auto_claim", "auto-claim-claimed"],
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
        v < COUPON_RULES_LIMITS.columns_min ||
        v > COUPON_RULES_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== COUPON_RULES_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = COUPON_RULES_SECTION_IDS[i];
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
            e.label_zh !== COUPON_RULES_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < COUPON_RULES_LIMITS.badge_count_min ||
              v > COUPON_RULES_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "expiry-rules" && e.available === true) {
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
/** 当前默认声明: 总览/领取/兑换规则可看、过期规则灰置、
 *  免费档、年付、计数限额面额率有效期提醒恒 0、两列. */
export function currentCouponRulesClaim(): CouponRulesClaim {
  return {
    enabled: true, active_section: "rules-overview",
    sections: COUPON_RULES_SECTION_IDS.map((id) => ({
      id, label_zh: COUPON_RULES_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "expiry-rules",
    })),
    selected_tier: "free", billing_cycle: "annual",
    rule_count: 0, published_count: 0, pending_count: 0,
    claim_limit: 0, redeem_limit: 0, max_coupons_per_order: 0,
    face_pct: 0, validity_days: 0, expiry_notice_days: 0,
    membership_in_payment: true, configurable: true,
    requires_checkout: true, stacking_forbidden: true,
    transfer_forbidden: true,
    rules_open: false, rules_published: false,
    coupon_issued: false, coupon_claimed: false,
    coupon_redeemed: false, auto_claim: false, auto_redeem: false,
    transferable: false, stackable: false, checkout_open: false,
    payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function couponRulesLayout(claim: unknown): string[][] {
  if (!validateCouponRulesClaim(claim).ok) return [];
  const c = claim as CouponRulesClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无规则明标暂无已发布. */
export function couponRulesSummary(claim: unknown): string {
  if (!validateCouponRulesClaim(claim).ok) return "";
  const c = claim as CouponRulesClaim;
  if (!c.enabled) return "";
  const rules = c.published_count === 0
    ? "暂无已发布规则" : `${c.published_count}条已发布`;
  return `优惠券规则 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${rules} · 不可叠加不可转让 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitCouponRules(opts: {
  selectedTier?: string; billingCycle?: string;
  ruleCount?: number; claimLimit?: number; redeemLimit?: number;
  maxCouponsPerOrder?: number; facePct?: number;
  validityDays?: number; expiryNoticeDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null,
      sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "ruleCount", "claimLimit",
    "redeemLimit", "maxCouponsPerOrder", "facePct", "validityDays",
    "expiryNoticeDays", "columns", "reducedMotion",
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
  const claim: CouponRulesClaim = {
    ...currentCouponRulesClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.ruleCount !== undefined
      ? { rule_count: opts.ruleCount } : {}),
    ...(opts.claimLimit !== undefined
      ? { claim_limit: opts.claimLimit } : {}),
    ...(opts.redeemLimit !== undefined
      ? { redeem_limit: opts.redeemLimit } : {}),
    ...(opts.maxCouponsPerOrder !== undefined
      ? { max_coupons_per_order: opts.maxCouponsPerOrder } : {}),
    ...(opts.facePct !== undefined ? { face_pct: opts.facePct } : {}),
    ...(opts.validityDays !== undefined
      ? { validity_days: opts.validityDays } : {}),
    ...(opts.expiryNoticeDays !== undefined
      ? { expiry_notice_days: opts.expiryNoticeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCouponRulesClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: couponRulesLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? couponRulesSummary(claim) : "优惠券规则静止（减少动态）",
  };
}
