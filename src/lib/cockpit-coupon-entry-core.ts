// Cockpit coupon entry core — 优惠券入口层 + 严格校验 (James
// 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real coupon/claim/payment.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const COUPON_SECTION_IDS = [
  "all-coupons", "usable-coupons", "expired-coupons", "claim-coupon",
] as const;
export type CouponSectionId = (typeof COUPON_SECTION_IDS)[number];
export const COUPON_SECTION_LABELS_ZH: Record<CouponSectionId, string> = {
  "all-coupons": "全部优惠券",
  "usable-coupons": "可用优惠券",
  "expired-coupons": "已过期",
  "claim-coupon": "领取优惠券",
};
export const COUPON_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const COUPON_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const COUPON_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_count_min: 0, total_count_max: 9999,
  max_face_pct_min: 0, max_face_pct_max: 100,
  expiry_days_min: 0, expiry_days_max: 365,
  columns_min: 1, columns_max: 4,
} as const;
export interface CouponSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface CouponEntryClaim {
  enabled: boolean; active_section: string;
  sections: CouponSectionEntry[];
  selected_tier: string; billing_cycle: string;
  total_count: number; usable_count: number; used_count: number;
  expired_count: number; max_face_pct: number; expiry_days: number;
  membership_in_payment: boolean; configurable: boolean;
  coupon_open: boolean; coupon_issued: boolean;
  coupon_claimed: boolean; coupon_redeemed: boolean;
  transferable: boolean; stackable: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface CouponEntryVerdict {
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
  "billing_cycle", "total_count", "usable_count", "used_count",
  "expired_count", "max_face_pct", "expiry_days",
  "membership_in_payment", "configurable",
  "coupon_open", "coupon_issued", "coupon_claimed",
  "coupon_redeemed", "transferable", "stackable",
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
/** 严格校验优惠券入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled 严格
 *  boolean; active_section 四节白名单且恒可用; sections 恰四项
 *  顺序/中文标签钉死, badge 整数 0..999, available 严格 boolean,
 *  领取优惠券节恒不可用 (未开卖不冒充能领券); selected_tier
 *  四档; billing_cycle 四周期; coupon/usable/used 计数整数
 *  0..9999 且 usable+used 不超 coupon, 未开卖期三计数与
 *  max_face_pct 恒 0, 空券包 active 恒优惠券;
 *  membership_in_payment/configurable 恒严格 true; coupon_open/
 *  coupon_issued/coupon_claimed/coupon_redeemed/transferable/
 *  stackable/checkout_open/
 *  payment_opened/auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4; 字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price 恒 null.
 *  Fail-closed. */
export function validateCouponEntryClaim(
  input: unknown,
): CouponEntryVerdict {
  const defects: string[] = [];
  const done = (): CouponEntryVerdict => ({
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
    (COUPON_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(COUPON_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(COUPON_BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const countKeys = [
    "total_count", "usable_count", "used_count", "expired_count",
  ] as const;
  const counts: Record<string, number> = {};
  let countsOk = true;
  for (const key of countKeys) {
    if (!(key in rec)) { countsOk = false; continue; }
    const v = rec[key];
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < COUPON_ENTRY_LIMITS.total_count_min ||
        v > COUPON_ENTRY_LIMITS.total_count_max) {
      defects.push(`${key.replaceAll("_", "-")}-out-of-range`);
      countsOk = false;
    } else {
      counts[key] = v;
      if (v !== 0) defects.push(`coupon-claimed-before-open:${key}`);
    }
  }
  if (countsOk &&
      counts.usable_count + counts.used_count + counts.expired_count !==
      counts.total_count) {
    defects.push("coupon-count-mismatch");
  }
  if (countsOk && counts.total_count === 0 && activeOk &&
      rec.active_section !== "all-coupons") {
    defects.push("empty-coupon-active-section");
  }
  if ("max_face_pct" in rec) {
    const v = rec.max_face_pct;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < COUPON_ENTRY_LIMITS.max_face_pct_min ||
        v > COUPON_ENTRY_LIMITS.max_face_pct_max) {
      defects.push("max-face-pct-out-of-range");
    } else if (v !== 0) {
      defects.push("coupon-claimed-before-open:max_face_pct");
    }
  }
  if ("expiry_days" in rec) {
    const v = rec.expiry_days;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < COUPON_ENTRY_LIMITS.expiry_days_min ||
        v > COUPON_ENTRY_LIMITS.expiry_days_max) {
      defects.push("expiry-days-out-of-range");
    } else if (v !== 0) {
      defects.push("coupon-claimed-before-open:expiry_days");
    }
  }
  if ("membership_in_payment" in rec && rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("not-configurable");
  }
  const falseKeys: Array<[string, string]> = [
    ["coupon_open", "coupon-claimed-open"],
    ["coupon_issued", "coupon-claimed-issued"],
    ["coupon_claimed", "coupon-claimed-claimed"],
    ["coupon_redeemed", "coupon-claimed-redeemed"],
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
        v < COUPON_ENTRY_LIMITS.columns_min ||
        v > COUPON_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== COUPON_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = COUPON_SECTION_IDS[i];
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
            e.label_zh !== COUPON_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < COUPON_ENTRY_LIMITS.badge_count_min ||
              v > COUPON_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "claim-coupon" && e.available === true) {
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
/** 当前默认声明: 全部/可用/已过期可看、领取灰置、
 *  免费档、年付、计数与面额率恒 0、三列, badge 恒 0,
 *  price 恒 null. */
export function currentCouponEntryClaim(): CouponEntryClaim {
  return {
    enabled: true, active_section: "all-coupons",
    sections: COUPON_SECTION_IDS.map((id) => ({
      id, label_zh: COUPON_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "claim-coupon",
    })),
    selected_tier: "free", billing_cycle: "annual",
    total_count: 0, usable_count: 0, used_count: 0, expired_count: 0,
    max_face_pct: 0, expiry_days: 0,
    membership_in_payment: true, configurable: true,
    coupon_open: false, coupon_issued: false, coupon_claimed: false,
    coupon_redeemed: false, transferable: false, stackable: false,
    checkout_open: false, payment_opened: false,
    auto_renew: false, card_details_in_chat: false, columns: 3,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function couponEntryLayout(claim: unknown): string[][] {
  if (!validateCouponEntryClaim(claim).ok) return [];
  const c = claim as CouponEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 空券包明标暂无优惠券. */
export function couponEntrySummary(claim: unknown): string {
  if (!validateCouponEntryClaim(claim).ok) return "";
  const c = claim as CouponEntryClaim;
  if (!c.enabled) return "";
  const coupons = c.total_count === 0
    ? "暂无优惠券" : `${c.total_count}张`;
  return `优惠券入口 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${coupons} · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitCouponEntry(opts: {
  selectedTier?: string; billingCycle?: string; totalCount?: number;
  maxFacePct?: number; expiryDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null,
      sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "totalCount", "maxFacePct",
    "expiryDays", "columns", "reducedMotion",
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
  const claim: CouponEntryClaim = {
    ...currentCouponEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.totalCount !== undefined
      ? { total_count: opts.totalCount } : {}),
    ...(opts.maxFacePct !== undefined
      ? { max_face_pct: opts.maxFacePct } : {}),
    ...(opts.expiryDays !== undefined
      ? { expiry_days: opts.expiryDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCouponEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: couponEntryLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? couponEntrySummary(claim) : "优惠券入口静止（减少动态）",
  };
}
