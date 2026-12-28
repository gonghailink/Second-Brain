// Cockpit claim coupon core — 领取优惠券层 + 严格校验 (James
// 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real coupon/claim/payment.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const CLAIM_COUPON_SECTION_IDS = [
  "claimable-coupons", "claim-rules", "confirm-claim", "claim-records",
] as const;
export type ClaimCouponSectionId =
  (typeof CLAIM_COUPON_SECTION_IDS)[number];
export const CLAIM_COUPON_SECTION_LABELS_ZH:
  Record<ClaimCouponSectionId, string> = {
  "claimable-coupons": "可领取优惠券",
  "claim-rules": "领取规则",
  "confirm-claim": "确认领取",
  "claim-records": "领取记录",
};
export const CLAIM_COUPON_TIER_IDS =
  ["free", "entry", "mid", "high"] as const;
export const CLAIM_COUPON_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const CLAIM_COUPON_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  claim_limit_min: 0, claim_limit_max: 99,
  face_pct_min: 0, face_pct_max: 100,
  validity_days_min: 0, validity_days_max: 365,
  columns_min: 1, columns_max: 4,
} as const;
export interface ClaimCouponSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ClaimCouponClaim {
  enabled: boolean; active_section: string;
  sections: ClaimCouponSectionEntry[];
  selected_tier: string; billing_cycle: string;
  claimable_count: number; claimed_count: number; pending_count: number;
  claim_limit: number; face_pct: number; validity_days: number;
  membership_in_payment: boolean; configurable: boolean;
  claim_open: boolean; coupon_issued: boolean; coupon_claimed: boolean;
  coupon_redeemed: boolean; auto_claim: boolean; transferable: boolean;
  stackable: boolean; checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface ClaimCouponVerdict {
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
  "billing_cycle", "claimable_count", "claimed_count", "pending_count",
  "claim_limit", "face_pct", "validity_days",
  "membership_in_payment", "configurable", "claim_open",
  "coupon_issued", "coupon_claimed", "coupon_redeemed", "auto_claim",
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
/** 严格校验领取优惠券声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认领取/领取记录恒不可用
 *  (未开卖不冒充能领券/已有记录); selected_tier 四档;
 *  billing_cycle 四周期; claimable/claimed/pending 整数
 *  0..9999, 未开卖期三计数与 claim_limit/face_pct/
 *  validity_days 恒 0 (没开通冒充可领/已领/待确认/限额/
 *  面额率/有效期拒), 空领取 active 恒可领取优惠券;
 *  membership_in_payment/configurable 恒严格 true;
 *  claim_open/coupon_issued/coupon_claimed/coupon_redeemed/
 *  auto_claim/transferable/stackable/checkout_open/
 *  payment_opened/auto_renew/card_details_in_chat 恒严格
 *  false; columns 整数 1..4; 字符串数/NaN/Infinity/boolean
 *  冒充数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed. */
export function validateClaimCouponClaim(
  input: unknown,
): ClaimCouponVerdict {
  const defects: string[] = [];
  const done = (): ClaimCouponVerdict => ({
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
    (CLAIM_COUPON_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(CLAIM_COUPON_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(CLAIM_COUPON_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`claim-coupon-claimed-before-open:${key}`);
    return v;
  };
  const claimable = zeroInt("claimable_count",
    CLAIM_COUPON_LIMITS.count_min, CLAIM_COUPON_LIMITS.count_max,
    "claimable-count");
  zeroInt("claimed_count", CLAIM_COUPON_LIMITS.count_min,
    CLAIM_COUPON_LIMITS.count_max, "claimed-count");
  zeroInt("pending_count", CLAIM_COUPON_LIMITS.count_min,
    CLAIM_COUPON_LIMITS.count_max, "pending-count");
  zeroInt("claim_limit", CLAIM_COUPON_LIMITS.claim_limit_min,
    CLAIM_COUPON_LIMITS.claim_limit_max, "claim-limit");
  zeroInt("face_pct", CLAIM_COUPON_LIMITS.face_pct_min,
    CLAIM_COUPON_LIMITS.face_pct_max, "face-pct");
  zeroInt("validity_days", CLAIM_COUPON_LIMITS.validity_days_min,
    CLAIM_COUPON_LIMITS.validity_days_max, "validity-days");
  if (claimable === 0 && activeOk &&
      rec.active_section !== "claimable-coupons") {
    defects.push("empty-claim-coupon-active-section");
  }
  if ("membership_in_payment" in rec && rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("not-configurable");
  }
  const falseKeys: Array<[string, string]> = [
    ["claim_open", "claim-claimed-open"],
    ["coupon_issued", "coupon-claimed-issued"],
    ["coupon_claimed", "coupon-claimed-claimed"],
    ["coupon_redeemed", "coupon-claimed-redeemed"],
    ["auto_claim", "auto-claim-claimed"],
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
        v < CLAIM_COUPON_LIMITS.columns_min ||
        v > CLAIM_COUPON_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== CLAIM_COUPON_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = CLAIM_COUPON_SECTION_IDS[i];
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
            e.label_zh !== CLAIM_COUPON_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < CLAIM_COUPON_LIMITS.badge_count_min ||
              v > CLAIM_COUPON_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if ((wantId === "confirm-claim" || wantId === "claim-records") &&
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
/** 当前默认声明: 可领取/规则可看、确认/记录灰置、免费档、
 *  年付、计数限额面额率有效期恒 0、两列, badge 恒 0. */
export function currentClaimCouponClaim(): ClaimCouponClaim {
  return {
    enabled: true, active_section: "claimable-coupons",
    sections: CLAIM_COUPON_SECTION_IDS.map((id) => ({
      id, label_zh: CLAIM_COUPON_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id === "claimable-coupons" || id === "claim-rules",
    })),
    selected_tier: "free", billing_cycle: "annual",
    claimable_count: 0, claimed_count: 0, pending_count: 0,
    claim_limit: 0, face_pct: 0, validity_days: 0,
    membership_in_payment: true, configurable: true,
    claim_open: false, coupon_issued: false, coupon_claimed: false,
    coupon_redeemed: false, auto_claim: false, transferable: false,
    stackable: false, checkout_open: false, payment_opened: false,
    auto_renew: false, card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function claimCouponLayout(claim: unknown): string[][] {
  if (!validateClaimCouponClaim(claim).ok) return [];
  const c = claim as ClaimCouponClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 空领取明标暂无可领取. */
export function claimCouponSummary(claim: unknown): string {
  if (!validateClaimCouponClaim(claim).ok) return "";
  const c = claim as ClaimCouponClaim;
  if (!c.enabled) return "";
  const coupons = c.claimable_count === 0
    ? "暂无可领取优惠券" : `${c.claimable_count}张可领取`;
  return `领取优惠券 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${coupons} · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitClaimCoupon(opts: {
  selectedTier?: string; billingCycle?: string;
  claimableCount?: number; claimLimit?: number; facePct?: number;
  validityDays?: number; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null,
      sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "claimableCount", "claimLimit",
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
  const claim: ClaimCouponClaim = {
    ...currentClaimCouponClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.claimableCount !== undefined
      ? { claimable_count: opts.claimableCount } : {}),
    ...(opts.claimLimit !== undefined
      ? { claim_limit: opts.claimLimit } : {}),
    ...(opts.facePct !== undefined ? { face_pct: opts.facePct } : {}),
    ...(opts.validityDays !== undefined
      ? { validity_days: opts.validityDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateClaimCouponClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: claimCouponLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? claimCouponSummary(claim) : "领取优惠券静止（减少动态）",
  };
}
