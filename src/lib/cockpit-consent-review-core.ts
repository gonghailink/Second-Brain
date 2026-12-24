// Cockpit consent-review core — 同意复核层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 同意须定期复核且复核不作惩罚/
// 非一揽子/默认关/不自动绕过同意复核/同意复核不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real consent-review/notice/aggregate/payment.
// 与 cooldown-entry 分工: 那核管退出后冷却面, 本核管同意复核面; 与 consent-entry 分工: 那核管同意本身.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const CONSENT_REVIEW_SECTION_IDS = [
  "review-overview", "review-notice", "review-aggregate",
  "confirm-review",
] as const;
export type ConsentReviewSectionId = (typeof CONSENT_REVIEW_SECTION_IDS)[number];
export const CONSENT_REVIEW_SECTION_LABELS_ZH: Record<ConsentReviewSectionId, string> = {
  "review-overview": "复核总览",
  "review-notice": "提醒同意复核",
  "review-aggregate": "聚合同意复核",
  "confirm-review": "确认复核",
};
export const CONSENT_REVIEW_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const CONSENT_REVIEW_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const CONSENT_REVIEW_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  review_remaining_days_min: 0, review_remaining_days_max: 90,
  review_interval_days_min: 0, review_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ConsentReviewSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ConsentReviewClaim {
  enabled: boolean; active_section: string;
  sections: ConsentReviewSectionEntry[];
  selected_tier: string; billing_cycle: string;
  review_count: number; notice_review_count: number;
  aggregate_review_count: number;
  pending_review_count: number; completed_review_count: number;
  review_remaining_days: number; review_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  review_visible: boolean; consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_review: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  review_opened: boolean; review_applied: boolean;
  notice_review_applied: boolean; aggregate_review_applied: boolean;
  external_review_sent: boolean; email_review_sent: boolean;
  sms_review_sent: boolean; push_review_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  review_bypass_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ConsentReviewVerdict {
  ok: boolean; facade_ready: false; defects: string[];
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
  "billing_cycle", "review_count", "notice_review_count",
  "aggregate_review_count",
  "pending_review_count", "completed_review_count",
  "review_remaining_days", "review_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "review_visible", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_review",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "settings_opened", "settings_saved", "settings_applied",
  "review_opened", "review_applied", "notice_review_applied",
  "aggregate_review_applied", "external_review_sent",
  "email_review_sent", "sms_review_sent", "push_review_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "review_bypass_enabled",
  "silent_consent_renewal_enabled", "inapp_delivery_opened",
  "checkout_open", "payment_opened", "auto_renew",
  "card_details_in_chat",
  "columns", "facade_ready", "accepted", "purchasable", "price",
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
  if (Object.getOwnPropertySymbols(rec).length > 0) {
    defects.push(`${prefix}symbol-key`);
  }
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
/** 严格校验同意复核声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认复核恒不可用 (同意复核未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 review_interval_days/review_remaining_days/
 *  grace_days 恒 0 (没开通冒充已进入同意复核/已完成/同意复核总天数/同意复核剩余/
 *  同意复核/宽限天数拒), 无同意复核 active 恒复核总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/review_visible/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_review/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (同意复核明示可撤销、复核须重新明确同意不沿用旧同意不静默续期、复核不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/review_opened/applied/
 *  notice/aggregate 已同意复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过同意复核/同意复核惩罚延长/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateConsentReviewClaim(input: unknown): ConsentReviewVerdict {
  const defects: string[] = [];
  const done = (): ConsentReviewVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects,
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
    (CONSENT_REVIEW_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(CONSENT_REVIEW_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(CONSENT_REVIEW_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`review-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("review_count",
    CONSENT_REVIEW_LIMITS.count_min, CONSENT_REVIEW_LIMITS.count_max, "review-count");
  const notice = zeroInt("notice_review_count",
    CONSENT_REVIEW_LIMITS.count_min, CONSENT_REVIEW_LIMITS.count_max,
    "notice-review-count");
  const aggregate = zeroInt("aggregate_review_count",
    CONSENT_REVIEW_LIMITS.count_min, CONSENT_REVIEW_LIMITS.count_max,
    "aggregate-review-count");
  const pending = zeroInt("pending_review_count",
    CONSENT_REVIEW_LIMITS.count_min, CONSENT_REVIEW_LIMITS.count_max,
    "pending-review-count");
  const completed = zeroInt("completed_review_count",
    CONSENT_REVIEW_LIMITS.count_min, CONSENT_REVIEW_LIMITS.count_max,
    "completed-review-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("review-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-reviews-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-reviews-exceed-total");
  }
  const reviewRemaining = zeroInt("review_remaining_days",
    CONSENT_REVIEW_LIMITS.review_remaining_days_min,
    CONSENT_REVIEW_LIMITS.review_remaining_days_max, "review-remaining-days");
  const reviewInterval = zeroInt("review_interval_days",
    CONSENT_REVIEW_LIMITS.review_interval_days_min,
    CONSENT_REVIEW_LIMITS.review_interval_days_max, "review-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("review-remaining-exceeds-interval");
  }
  zeroInt("grace_days", CONSENT_REVIEW_LIMITS.grace_days_min,
    CONSENT_REVIEW_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "review-overview") {
    defects.push("empty-review-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["review_visible", "review-not-visible"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_review", "penalty-on-review-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["review_opened", "review-claimed-opened"],
    ["review_applied", "review-claimed-applied"],
    ["notice_review_applied", "notice-review-claimed-applied"],
    ["aggregate_review_applied", "aggregate-review-claimed-applied"],
    ["external_review_sent", "external-review-claimed-sent"],
    ["email_review_sent", "email-review-claimed-sent"],
    ["sms_review_sent", "sms-review-claimed-sent"],
    ["push_review_sent", "push-review-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["review_bypass_enabled", "review-bypass-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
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
        v < CONSENT_REVIEW_LIMITS.columns_min ||
        v > CONSENT_REVIEW_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== CONSENT_REVIEW_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = CONSENT_REVIEW_SECTION_IDS[i];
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
            e.label_zh !== CONSENT_REVIEW_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < CONSENT_REVIEW_LIMITS.badge_count_min ||
              v > CONSENT_REVIEW_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-review" && e.available === true) {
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
  return done();
}
/** 当前默认声明: 总览/提醒/聚合可看、确认复核灰置、
 *  免费档、年付、计数与延迟同意复核宽限恒 0、恢复 30 天、两列. */
export function currentConsentReviewClaim(): ConsentReviewClaim {
  return {
    enabled: true, active_section: "review-overview",
    sections: CONSENT_REVIEW_SECTION_IDS.map((id) => ({
      id, label_zh: CONSENT_REVIEW_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-review",
    })),
    selected_tier: "free", billing_cycle: "annual",
    review_count: 0, notice_review_count: 0,
    aggregate_review_count: 0,
    pending_review_count: 0, completed_review_count: 0,
    review_remaining_days: 0, review_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    review_visible: true, consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_review: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    review_opened: false, review_applied: false,
    notice_review_applied: false, aggregate_review_applied: false,
    external_review_sent: false, email_review_sent: false,
    sms_review_sent: false, push_review_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    review_bypass_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function consentReviewLayout(claim: unknown): string[][] {
  if (!validateConsentReviewClaim(claim).ok) return [];
  const c = claim as ConsentReviewClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无同意复核明标暂无同意复核记录. */
export function consentReviewSummary(claim: unknown): string {
  if (!validateConsentReviewClaim(claim).ok) return "";
  const c = claim as ConsentReviewClaim;
  if (!c.enabled) return "";
  const total = c.review_count === 0
    ? "暂无同意复核记录" : `${c.review_count}项同意复核`;
  return `同意复核 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通复核不罚不静默续期 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitConsentReview(opts: {
  selectedTier?: string; billingCycle?: string;
  reviewCount?: number; noticeConsentReviewCount?: number;
  aggregateConsentReviewCount?: number;
  pendingConsentReviewCount?: number; completedConsentReviewCount?: number;
  reviewRemainingDays?: number; reviewIntervalDays?: number;
  graceDays?: number; recoveryWindowDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "reviewCount", "noticeConsentReviewCount",
    "aggregateConsentReviewCount",
    "pendingConsentReviewCount", "completedConsentReviewCount", "reviewRemainingDays",
    "reviewIntervalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ConsentReviewClaim = {
    ...currentConsentReviewClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.reviewCount !== undefined
      ? { review_count: opts.reviewCount } : {}),
    ...(opts.noticeConsentReviewCount !== undefined
      ? { notice_review_count: opts.noticeConsentReviewCount } : {}),
    ...(opts.aggregateConsentReviewCount !== undefined
      ? { aggregate_review_count: opts.aggregateConsentReviewCount } : {}),
    ...(opts.pendingConsentReviewCount !== undefined
      ? { pending_review_count: opts.pendingConsentReviewCount } : {}),
    ...(opts.completedConsentReviewCount !== undefined
      ? { completed_review_count: opts.completedConsentReviewCount } : {}),
    ...(opts.reviewRemainingDays !== undefined
      ? { review_remaining_days: opts.reviewRemainingDays } : {}),
    ...(opts.reviewIntervalDays !== undefined
      ? { review_interval_days: opts.reviewIntervalDays } : {}),
    ...(opts.graceDays !== undefined
      ? { grace_days: opts.graceDays } : {}),
    ...(opts.recoveryWindowDays !== undefined
      ? { recovery_window_days: opts.recoveryWindowDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateConsentReviewClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: consentReviewLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? consentReviewSummary(claim) : "同意复核静止（减少动态）",
  };
}
