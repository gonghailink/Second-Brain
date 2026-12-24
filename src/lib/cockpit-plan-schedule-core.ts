// Cockpit plan-schedule core — 计划日程日程面层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 同意复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real plan-schedule/notice/aggregate/payment.
// 与 reminder-plan 分工: 那核管提醒计划本身, 本核管计划日程/日历面; 与 review-reminder 分工: 那核管复核到期提醒面.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PLAN_SCHEDULE_SECTION_IDS = [
  "schedule-overview", "plan-schedule", "schedule-calendar",
  "confirm-schedule",
] as const;
export type PlanScheduleSectionId = (typeof PLAN_SCHEDULE_SECTION_IDS)[number];
export const PLAN_SCHEDULE_SECTION_LABELS_ZH: Record<PlanScheduleSectionId, string> = {
  "schedule-overview": "日程总览",
  "plan-schedule": "计划日程",
  "schedule-calendar": "日程日历",
  "confirm-schedule": "确认日程",
};
export const PLAN_SCHEDULE_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PLAN_SCHEDULE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PLAN_SCHEDULE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface PlanScheduleSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface PlanScheduleClaim {
  enabled: boolean; active_section: string;
  sections: PlanScheduleSectionEntry[];
  selected_tier: string; billing_cycle: string;
  schedule_count: number; notice_schedule_count: number;
  aggregate_schedule_count: number;
  pending_schedule_count: number; completed_schedule_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  schedule_visible: boolean; reminder_before_review: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_schedule: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  schedule_opened: boolean; schedule_applied: boolean;
  notice_schedule_applied: boolean; aggregate_schedule_applied: boolean;
  external_schedule_sent: boolean; email_schedule_sent: boolean;
  sms_schedule_sent: boolean; push_schedule_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  schedule_bypass_enabled: boolean; auto_schedule_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface PlanScheduleVerdict {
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
  "billing_cycle", "schedule_count", "notice_schedule_count",
  "aggregate_schedule_count",
  "pending_schedule_count", "completed_schedule_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "schedule_visible", "reminder_before_review", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_schedule",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "settings_opened", "settings_saved", "settings_applied",
  "schedule_opened", "schedule_applied", "notice_schedule_applied",
  "aggregate_schedule_applied", "external_schedule_sent",
  "email_schedule_sent", "sms_schedule_sent", "push_schedule_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "schedule_bypass_enabled", "auto_schedule_enabled",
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
/** 严格校验计划日程声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认日程恒不可用 (计划日程未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入同意复核/已完成/同意复核总天数/同意复核剩余/
 *  同意复核/宽限天数拒), 无计划日程 active 恒日程总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/schedule_visible/reminder_before_review/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_schedule/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/schedule_opened/applied/
 *  notice/aggregate 已同意复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validatePlanScheduleClaim(input: unknown): PlanScheduleVerdict {
  const defects: string[] = [];
  const done = (): PlanScheduleVerdict => ({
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
    (PLAN_SCHEDULE_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PLAN_SCHEDULE_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PLAN_SCHEDULE_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`schedule-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("schedule_count",
    PLAN_SCHEDULE_LIMITS.count_min, PLAN_SCHEDULE_LIMITS.count_max, "schedule-count");
  const notice = zeroInt("notice_schedule_count",
    PLAN_SCHEDULE_LIMITS.count_min, PLAN_SCHEDULE_LIMITS.count_max,
    "notice-schedule-count");
  const aggregate = zeroInt("aggregate_schedule_count",
    PLAN_SCHEDULE_LIMITS.count_min, PLAN_SCHEDULE_LIMITS.count_max,
    "aggregate-schedule-count");
  const pending = zeroInt("pending_schedule_count",
    PLAN_SCHEDULE_LIMITS.count_min, PLAN_SCHEDULE_LIMITS.count_max,
    "pending-schedule-count");
  const completed = zeroInt("completed_schedule_count",
    PLAN_SCHEDULE_LIMITS.count_min, PLAN_SCHEDULE_LIMITS.count_max,
    "completed-schedule-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("schedule-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-schedules-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-schedules-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PLAN_SCHEDULE_LIMITS.reminder_lead_days_min,
    PLAN_SCHEDULE_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PLAN_SCHEDULE_LIMITS.reminder_interval_days_min,
    PLAN_SCHEDULE_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PLAN_SCHEDULE_LIMITS.grace_days_min,
    PLAN_SCHEDULE_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "schedule-overview") {
    defects.push("empty-schedule-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["schedule_visible", "schedule-not-visible"],
    ["reminder_before_review", "reminder-not-before-review"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_schedule", "penalty-on-schedule-allowed"],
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
    ["schedule_opened", "schedule-claimed-opened"],
    ["schedule_applied", "schedule-claimed-applied"],
    ["notice_schedule_applied", "notice-schedule-claimed-applied"],
    ["aggregate_schedule_applied", "aggregate-schedule-claimed-applied"],
    ["external_schedule_sent", "external-schedule-claimed-sent"],
    ["email_schedule_sent", "email-schedule-claimed-sent"],
    ["sms_schedule_sent", "sms-schedule-claimed-sent"],
    ["push_schedule_sent", "push-schedule-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["schedule_bypass_enabled", "plan-bypass-claimed-enabled"],
    ["auto_schedule_enabled", "auto-schedule-claimed-enabled"],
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
        v < PLAN_SCHEDULE_LIMITS.columns_min ||
        v > PLAN_SCHEDULE_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PLAN_SCHEDULE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PLAN_SCHEDULE_SECTION_IDS[i];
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
            e.label_zh !== PLAN_SCHEDULE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PLAN_SCHEDULE_LIMITS.badge_count_min ||
              v > PLAN_SCHEDULE_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-schedule" && e.available === true) {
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
/** 当前默认声明: 总览/计划日程/计划日程可看、确认日程灰置、
 *  免费档、年付、计数与延迟同意复核宽限恒 0、恢复 30 天、两列. */
export function currentPlanScheduleClaim(): PlanScheduleClaim {
  return {
    enabled: true, active_section: "schedule-overview",
    sections: PLAN_SCHEDULE_SECTION_IDS.map((id) => ({
      id, label_zh: PLAN_SCHEDULE_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-schedule",
    })),
    selected_tier: "free", billing_cycle: "annual",
    schedule_count: 0, notice_schedule_count: 0,
    aggregate_schedule_count: 0,
    pending_schedule_count: 0, completed_schedule_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    schedule_visible: true, reminder_before_review: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_schedule: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    schedule_opened: false, schedule_applied: false,
    notice_schedule_applied: false, aggregate_schedule_applied: false,
    external_schedule_sent: false, email_schedule_sent: false,
    sms_schedule_sent: false, push_schedule_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    schedule_bypass_enabled: false, auto_schedule_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function planScheduleLayout(claim: unknown): string[][] {
  if (!validatePlanScheduleClaim(claim).ok) return [];
  const c = claim as PlanScheduleClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无计划日程明标暂无计划日程记录. */
export function planScheduleSummary(claim: unknown): string {
  if (!validatePlanScheduleClaim(claim).ok) return "";
  const c = claim as PlanScheduleClaim;
  if (!c.enabled) return "";
  const total = c.schedule_count === 0
    ? "暂无计划日程记录" : `${c.schedule_count}项计划日程`;
  return `计划日程 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通计划须提前提醒不罚不静默续期 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitPlanSchedule(opts: {
  selectedTier?: string; billingCycle?: string;
  scheduleCount?: number; noticePlanScheduleCount?: number;
  aggregatePlanScheduleCount?: number;
  pendingPlanScheduleCount?: number; completedPlanScheduleCount?: number;
  reminderLeadDays?: number; reminderIntervalDays?: number;
  graceDays?: number; recoveryWindowDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "scheduleCount", "noticePlanScheduleCount",
    "aggregatePlanScheduleCount",
    "pendingPlanScheduleCount", "completedPlanScheduleCount", "reminderLeadDays",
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
  const claim: PlanScheduleClaim = {
    ...currentPlanScheduleClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.scheduleCount !== undefined
      ? { schedule_count: opts.scheduleCount } : {}),
    ...(opts.noticePlanScheduleCount !== undefined
      ? { notice_schedule_count: opts.noticePlanScheduleCount } : {}),
    ...(opts.aggregatePlanScheduleCount !== undefined
      ? { aggregate_schedule_count: opts.aggregatePlanScheduleCount } : {}),
    ...(opts.pendingPlanScheduleCount !== undefined
      ? { pending_schedule_count: opts.pendingPlanScheduleCount } : {}),
    ...(opts.completedPlanScheduleCount !== undefined
      ? { completed_schedule_count: opts.completedPlanScheduleCount } : {}),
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
  const verdict = validatePlanScheduleClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: planScheduleLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? planScheduleSummary(claim) : "计划日程静止（减少动态）",
  };
}
