// Cockpit rejoin-entry core — 重新加入入口层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 退出后重新加入须重新明确同意不沿用旧同意/
// 非一揽子/默认关/不自动重新加入/重新加入不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real rejoin-entry/notice/aggregate/payment.
// 与 opt-out 分工: 那核管退出动作面, 本核管退出后重新加入入口面.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const REJOIN_ENTRY_SECTION_IDS = [
  "rejoin-overview", "rejoin-notice", "rejoin-aggregate",
  "confirm-rejoin",
] as const;
export type RejoinEntrySectionId = (typeof REJOIN_ENTRY_SECTION_IDS)[number];
export const REJOIN_ENTRY_SECTION_LABELS_ZH: Record<RejoinEntrySectionId, string> = {
  "rejoin-overview": "重新加入总览",
  "rejoin-notice": "重新加入提醒",
  "rejoin-aggregate": "重新加入聚合",
  "confirm-rejoin": "确认重新加入",
};
export const REJOIN_ENTRY_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const REJOIN_ENTRY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const REJOIN_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  cooldown_remaining_days_min: 0, cooldown_remaining_days_max: 90,
  consent_review_days_min: 0, consent_review_days_max: 30,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface RejoinEntrySectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface RejoinEntryClaim {
  enabled: boolean; active_section: string;
  sections: RejoinEntrySectionEntry[];
  selected_tier: string; billing_cycle: string;
  rejoin_count: number; notice_rejoin_count: number;
  aggregate_rejoin_count: number;
  pending_rejoin_count: number; confirmed_rejoin_count: number;
  cooldown_remaining_days: number; consent_review_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  rejoin_available: boolean; consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_rejoin: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  rejoin_opened: boolean; rejoin_applied: boolean;
  notice_rejoin_applied: boolean; aggregate_rejoin_applied: boolean;
  external_rejoin_sent: boolean; email_rejoin_sent: boolean;
  sms_rejoin_sent: boolean; push_rejoin_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  auto_rejoin_enabled: boolean;
  old_consent_reused: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface RejoinEntryVerdict {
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
  "billing_cycle", "rejoin_count", "notice_rejoin_count",
  "aggregate_rejoin_count",
  "pending_rejoin_count", "confirmed_rejoin_count",
  "cooldown_remaining_days", "consent_review_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "rejoin_available", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_rejoin",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "settings_opened", "settings_saved", "settings_applied",
  "rejoin_opened", "rejoin_applied", "notice_rejoin_applied",
  "aggregate_rejoin_applied", "external_rejoin_sent",
  "email_rejoin_sent", "sms_rejoin_sent", "push_rejoin_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "auto_rejoin_enabled",
  "old_consent_reused", "inapp_delivery_opened",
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
/** 严格校验重新加入声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认重新加入恒不可用 (重新加入未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; rejoin/notice/aggregate/pending/
 *  confirmed 整数 0..9999 且 pending+confirmed 恒等于
 *  rejoin、notice/aggregate 不超 rejoin, 未开卖期
 *  五计数与 cooldown_remaining_days/consent_review_days/
 *  grace_days 恒 0 (没开通冒充已重新加入/已确认/冷却剩余/
 *  同意复核/宽限天数拒), 无重新加入 active 恒重新加入总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/rejoin_available/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_rejoin/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (可重新加入可撤销同意、须重新明确同意不沿用旧同意、重新加入不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/rejoin_opened/applied/
 *  notice/aggregate 已重新加入与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/自动重新加入/沿用旧同意/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateRejoinEntryClaim(input: unknown): RejoinEntryVerdict {
  const defects: string[] = [];
  const done = (): RejoinEntryVerdict => ({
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
    (REJOIN_ENTRY_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(REJOIN_ENTRY_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(REJOIN_ENTRY_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`rejoin-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("rejoin_count",
    REJOIN_ENTRY_LIMITS.count_min, REJOIN_ENTRY_LIMITS.count_max, "rejoin-count");
  const notice = zeroInt("notice_rejoin_count",
    REJOIN_ENTRY_LIMITS.count_min, REJOIN_ENTRY_LIMITS.count_max,
    "notice-rejoin-count");
  const aggregate = zeroInt("aggregate_rejoin_count",
    REJOIN_ENTRY_LIMITS.count_min, REJOIN_ENTRY_LIMITS.count_max,
    "aggregate-rejoin-count");
  const pending = zeroInt("pending_rejoin_count",
    REJOIN_ENTRY_LIMITS.count_min, REJOIN_ENTRY_LIMITS.count_max,
    "pending-rejoin-count");
  const confirmed = zeroInt("confirmed_rejoin_count",
    REJOIN_ENTRY_LIMITS.count_min, REJOIN_ENTRY_LIMITS.count_max,
    "confirmed-rejoin-count");
  if (total !== undefined && pending !== undefined &&
      confirmed !== undefined && pending + confirmed !== total) {
    defects.push("rejoin-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-rejoins-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-rejoins-exceed-total");
  }
  zeroInt("cooldown_remaining_days", REJOIN_ENTRY_LIMITS.cooldown_remaining_days_min,
    REJOIN_ENTRY_LIMITS.cooldown_remaining_days_max, "cooldown-remaining-days");
  zeroInt("consent_review_days", REJOIN_ENTRY_LIMITS.consent_review_days_min,
    REJOIN_ENTRY_LIMITS.consent_review_days_max, "consent-review-days");
  zeroInt("grace_days", REJOIN_ENTRY_LIMITS.grace_days_min,
    REJOIN_ENTRY_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "rejoin-overview") {
    defects.push("empty-rejoin-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["rejoin_available", "rejoin-not-available"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_rejoin", "penalty-on-rejoin"],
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
    ["rejoin_opened", "rejoin-claimed-opened"],
    ["rejoin_applied", "rejoin-claimed-applied"],
    ["notice_rejoin_applied", "notice-rejoin-claimed-applied"],
    ["aggregate_rejoin_applied", "aggregate-rejoin-claimed-applied"],
    ["external_rejoin_sent", "external-rejoin-claimed-sent"],
    ["email_rejoin_sent", "email-rejoin-claimed-sent"],
    ["sms_rejoin_sent", "sms-rejoin-claimed-sent"],
    ["push_rejoin_sent", "push-rejoin-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["auto_rejoin_enabled", "auto-rejoin-claimed-enabled"],
    ["old_consent_reused", "old-consent-claimed-reused"],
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
        v < REJOIN_ENTRY_LIMITS.columns_min ||
        v > REJOIN_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== REJOIN_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = REJOIN_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== REJOIN_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < REJOIN_ENTRY_LIMITS.badge_count_min ||
              v > REJOIN_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-rejoin" && e.available === true) {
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
/** 当前默认声明: 总览/提醒/聚合可看、确认重新加入灰置、
 *  免费档、年付、计数与延迟冷却宽限恒 0、恢复 30 天、两列. */
export function currentRejoinEntryClaim(): RejoinEntryClaim {
  return {
    enabled: true, active_section: "rejoin-overview",
    sections: REJOIN_ENTRY_SECTION_IDS.map((id) => ({
      id, label_zh: REJOIN_ENTRY_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-rejoin",
    })),
    selected_tier: "free", billing_cycle: "annual",
    rejoin_count: 0, notice_rejoin_count: 0,
    aggregate_rejoin_count: 0,
    pending_rejoin_count: 0, confirmed_rejoin_count: 0,
    cooldown_remaining_days: 0, consent_review_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    rejoin_available: true, consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_rejoin: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    rejoin_opened: false, rejoin_applied: false,
    notice_rejoin_applied: false, aggregate_rejoin_applied: false,
    external_rejoin_sent: false, email_rejoin_sent: false,
    sms_rejoin_sent: false, push_rejoin_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    auto_rejoin_enabled: false,
    old_consent_reused: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function rejoinEntryLayout(claim: unknown): string[][] {
  if (!validateRejoinEntryClaim(claim).ok) return [];
  const c = claim as RejoinEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无重新加入明标暂无重新加入记录. */
export function rejoinEntrySummary(claim: unknown): string {
  if (!validateRejoinEntryClaim(claim).ok) return "";
  const c = claim as RejoinEntryClaim;
  if (!c.enabled) return "";
  const total = c.rejoin_count === 0
    ? "暂无重新加入记录" : `${c.rejoin_count}项重新加入`;
  return `重新加入 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通须重新明确同意不罚 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitRejoinEntry(opts: {
  selectedTier?: string; billingCycle?: string;
  rejoinCount?: number; noticeRejoinCount?: number;
  aggregateRejoinCount?: number;
  pendingRejoinCount?: number; confirmedRejoinCount?: number;
  cooldownRemainingDays?: number; consentReviewDays?: number;
  graceDays?: number; recoveryWindowDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "rejoinCount", "noticeRejoinCount",
    "aggregateRejoinCount",
    "pendingRejoinCount", "confirmedRejoinCount", "cooldownRemainingDays",
    "consentReviewDays", "graceDays", "recoveryWindowDays",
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
  const claim: RejoinEntryClaim = {
    ...currentRejoinEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.rejoinCount !== undefined
      ? { rejoin_count: opts.rejoinCount } : {}),
    ...(opts.noticeRejoinCount !== undefined
      ? { notice_rejoin_count: opts.noticeRejoinCount } : {}),
    ...(opts.aggregateRejoinCount !== undefined
      ? { aggregate_rejoin_count: opts.aggregateRejoinCount } : {}),
    ...(opts.pendingRejoinCount !== undefined
      ? { pending_rejoin_count: opts.pendingRejoinCount } : {}),
    ...(opts.confirmedRejoinCount !== undefined
      ? { confirmed_rejoin_count: opts.confirmedRejoinCount } : {}),
    ...(opts.cooldownRemainingDays !== undefined
      ? { cooldown_remaining_days: opts.cooldownRemainingDays } : {}),
    ...(opts.consentReviewDays !== undefined
      ? { consent_review_days: opts.consentReviewDays } : {}),
    ...(opts.graceDays !== undefined
      ? { grace_days: opts.graceDays } : {}),
    ...(opts.recoveryWindowDays !== undefined
      ? { recovery_window_days: opts.recoveryWindowDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateRejoinEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: rejoinEntryLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? rejoinEntrySummary(claim) : "重新加入静止（减少动态）",
  };
}
