// Cockpit calendar-entry core — 日历入口日历面层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 日历复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real calendar-entry/notice/aggregate/payment.
// 与 plan-schedule 分工: 那核管计划日程/日历面, 本核管日历入口本身(月/周视图); 与 reminder-plan 分工: 那核管提醒计划.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const CALENDAR_ENTRY_SECTION_IDS = [
  "calendar-overview", "calendar-month", "calendar-week",
  "confirm-calendar",
] as const;
export type CalendarEntrySectionId = (typeof CALENDAR_ENTRY_SECTION_IDS)[number];
export const CALENDAR_ENTRY_SECTION_LABELS_ZH: Record<CalendarEntrySectionId, string> = {
  "calendar-overview": "日历总览",
  "calendar-month": "月历视图",
  "calendar-week": "周历视图",
  "confirm-calendar": "确认日历",
};
export const CALENDAR_ENTRY_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const CALENDAR_ENTRY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const CALENDAR_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface CalendarEntrySectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface CalendarEntryClaim {
  enabled: boolean; active_section: string;
  sections: CalendarEntrySectionEntry[];
  selected_tier: string; billing_cycle: string;
  calendar_count: number; notice_calendar_count: number;
  aggregate_calendar_count: number;
  pending_calendar_count: number; completed_calendar_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  calendar_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_calendar: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  calendar_opened: boolean; calendar_applied: boolean;
  notice_calendar_applied: boolean; aggregate_calendar_applied: boolean;
  external_calendar_sent: boolean; email_calendar_sent: boolean;
  sms_calendar_sent: boolean; push_calendar_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  calendar_bypass_enabled: boolean; auto_calendar_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface CalendarEntryVerdict {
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
  "billing_cycle", "calendar_count", "notice_calendar_count",
  "aggregate_calendar_count",
  "pending_calendar_count", "completed_calendar_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "calendar_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_calendar",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "settings_opened", "settings_saved", "settings_applied",
  "calendar_opened", "calendar_applied", "notice_calendar_applied",
  "aggregate_calendar_applied", "external_calendar_sent",
  "email_calendar_sent", "sms_calendar_sent", "push_calendar_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "calendar_bypass_enabled", "auto_calendar_enabled",
  "silent_consent_renewal_enabled", "inapp_delivery_opened",
  "checkout_open", "payment_opened", "auto_renew",
  "card_details_in_chat",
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
/** 严格校验日历入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认日历恒不可用 (日历入口未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入日历复核/已完成/日历复核总天数/日历复核剩余/
 *  日历复核/宽限天数拒), 无日历入口 active 恒日历总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/calendar_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_calendar/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/calendar_opened/applied/
 *  notice/aggregate 已日历复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateCalendarEntryClaim(input: unknown): CalendarEntryVerdict {
  const defects: string[] = [];
  const done = (): CalendarEntryVerdict => ({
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
    (CALENDAR_ENTRY_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(CALENDAR_ENTRY_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(CALENDAR_ENTRY_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`calendar-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("calendar_count",
    CALENDAR_ENTRY_LIMITS.count_min, CALENDAR_ENTRY_LIMITS.count_max, "calendar-count");
  const notice = zeroInt("notice_calendar_count",
    CALENDAR_ENTRY_LIMITS.count_min, CALENDAR_ENTRY_LIMITS.count_max,
    "notice-calendar-count");
  const aggregate = zeroInt("aggregate_calendar_count",
    CALENDAR_ENTRY_LIMITS.count_min, CALENDAR_ENTRY_LIMITS.count_max,
    "aggregate-calendar-count");
  const pending = zeroInt("pending_calendar_count",
    CALENDAR_ENTRY_LIMITS.count_min, CALENDAR_ENTRY_LIMITS.count_max,
    "pending-calendar-count");
  const completed = zeroInt("completed_calendar_count",
    CALENDAR_ENTRY_LIMITS.count_min, CALENDAR_ENTRY_LIMITS.count_max,
    "completed-calendar-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("calendar-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-calendars-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-calendars-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    CALENDAR_ENTRY_LIMITS.reminder_lead_days_min,
    CALENDAR_ENTRY_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    CALENDAR_ENTRY_LIMITS.reminder_interval_days_min,
    CALENDAR_ENTRY_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", CALENDAR_ENTRY_LIMITS.grace_days_min,
    CALENDAR_ENTRY_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "calendar-overview") {
    defects.push("empty-calendar-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["calendar_visible", "calendar-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_calendar", "penalty-on-calendar-allowed"],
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
    ["calendar_opened", "calendar-claimed-opened"],
    ["calendar_applied", "calendar-claimed-applied"],
    ["notice_calendar_applied", "notice-calendar-claimed-applied"],
    ["aggregate_calendar_applied", "aggregate-calendar-claimed-applied"],
    ["external_calendar_sent", "external-calendar-claimed-sent"],
    ["email_calendar_sent", "email-calendar-claimed-sent"],
    ["sms_calendar_sent", "sms-calendar-claimed-sent"],
    ["push_calendar_sent", "push-calendar-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["calendar_bypass_enabled", "calendar-bypass-claimed-enabled"],
    ["auto_calendar_enabled", "auto-calendar-claimed-enabled"],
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
        v < CALENDAR_ENTRY_LIMITS.columns_min ||
        v > CALENDAR_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== CALENDAR_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = CALENDAR_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== CALENDAR_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < CALENDAR_ENTRY_LIMITS.badge_count_min ||
              v > CALENDAR_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-calendar" && e.available === true) {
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
/** 当前默认声明: 总览/日历入口/日历入口可看、确认日历灰置、
 *  免费档、年付、计数与延迟日历复核宽限恒 0、恢复 30 天、两列. */
export function currentCalendarEntryClaim(): CalendarEntryClaim {
  return {
    enabled: true, active_section: "calendar-overview",
    sections: CALENDAR_ENTRY_SECTION_IDS.map((id) => ({
      id, label_zh: CALENDAR_ENTRY_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-calendar",
    })),
    selected_tier: "free", billing_cycle: "annual",
    calendar_count: 0, notice_calendar_count: 0,
    aggregate_calendar_count: 0,
    pending_calendar_count: 0, completed_calendar_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    calendar_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_calendar: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    calendar_opened: false, calendar_applied: false,
    notice_calendar_applied: false, aggregate_calendar_applied: false,
    external_calendar_sent: false, email_calendar_sent: false,
    sms_calendar_sent: false, push_calendar_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    calendar_bypass_enabled: false, auto_calendar_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function calendarEntryLayout(claim: unknown): string[][] {
  if (!validateCalendarEntryClaim(claim).ok) return [];
  const c = claim as CalendarEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无日历入口明标暂无日历记录. */
export function calendarEntrySummary(claim: unknown): string {
  if (!validateCalendarEntryClaim(claim).ok) return "";
  const c = claim as CalendarEntryClaim;
  if (!c.enabled) return "";
  const total = c.calendar_count === 0
    ? "暂无日历记录" : `${c.calendar_count}项日历`;
  return `日历 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通日历须提前提醒不罚不静默续期 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitCalendarEntry(opts: {
  selectedTier?: string; billingCycle?: string;
  calendarCount?: number; noticeCalendarEntryCount?: number;
  aggregateCalendarEntryCount?: number;
  pendingCalendarEntryCount?: number; completedCalendarEntryCount?: number;
  reminderLeadDays?: number; reminderIntervalDays?: number;
  graceDays?: number; recoveryWindowDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null,
      sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "calendarCount", "noticeCalendarEntryCount",
    "aggregateCalendarEntryCount",
    "pendingCalendarEntryCount", "completedCalendarEntryCount", "reminderLeadDays",
    "reminderIntervalDays", "graceDays", "recoveryWindowDays",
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
  const claim: CalendarEntryClaim = {
    ...currentCalendarEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.calendarCount !== undefined
      ? { calendar_count: opts.calendarCount } : {}),
    ...(opts.noticeCalendarEntryCount !== undefined
      ? { notice_calendar_count: opts.noticeCalendarEntryCount } : {}),
    ...(opts.aggregateCalendarEntryCount !== undefined
      ? { aggregate_calendar_count: opts.aggregateCalendarEntryCount } : {}),
    ...(opts.pendingCalendarEntryCount !== undefined
      ? { pending_calendar_count: opts.pendingCalendarEntryCount } : {}),
    ...(opts.completedCalendarEntryCount !== undefined
      ? { completed_calendar_count: opts.completedCalendarEntryCount } : {}),
    ...(opts.reminderLeadDays !== undefined
      ? { reminder_lead_days: opts.reminderLeadDays } : {}),
    ...(opts.reminderIntervalDays !== undefined
      ? { reminder_interval_days: opts.reminderIntervalDays } : {}),
    ...(opts.graceDays !== undefined
      ? { grace_days: opts.graceDays } : {}),
    ...(opts.recoveryWindowDays !== undefined
      ? { recovery_window_days: opts.recoveryWindowDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCalendarEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: calendarEntryLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? calendarEntrySummary(claim) : "日历静止（减少动态）",
  };
}
