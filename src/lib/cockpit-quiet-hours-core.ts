// Cockpit quiet hours core — 静默时段层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real quiet-hours/notice/payment.
// 与 notice-settings 分工: 那核管提醒设置面, 本核管静默时段面.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const QUIET_HOURS_SECTION_IDS = [
  "quiet-overview", "quiet-window", "quiet-exceptions",
  "save-quiet",
] as const;
export type QuietHoursSectionId =
  (typeof QUIET_HOURS_SECTION_IDS)[number];
export const QUIET_HOURS_SECTION_LABELS_ZH:
  Record<QuietHoursSectionId, string> = {
  "quiet-overview": "静默总览",
  "quiet-window": "静默时段",
  "quiet-exceptions": "例外规则",
  "save-quiet": "保存静默",
};
export const QUIET_HOURS_TIER_IDS =
  ["free", "entry", "mid", "high"] as const;
export const QUIET_HOURS_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const QUIET_HOURS_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  start_hour_min: 0, start_hour_max: 23,
  end_hour_min: 0, end_hour_max: 23,
  duration_hours_min: 0, duration_hours_max: 24,
  columns_min: 1, columns_max: 4,
} as const;
export interface QuietHoursSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface QuietHoursClaim {
  enabled: boolean; active_section: string;
  sections: QuietHoursSectionEntry[];
  selected_tier: string; billing_cycle: string;
  window_count: number; exception_count: number;
  active_window_count: number;
  pending_window_count: number; saved_window_count: number;
  start_hour: number; end_hour: number;
  duration_hours: number;
  membership_in_payment: boolean; configurable: boolean;
  expiry_notice_required: boolean; user_override_available: boolean;
  quiet_hours_respected: boolean; opt_out_available: boolean;
  consent_revocable: boolean; urgent_bypass_requires_consent: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  quiet_hours_opened: boolean; notice_suppressed: boolean;
  external_notice_suppressed: boolean; email_notice_suppressed: boolean;
  sms_notice_suppressed: boolean; push_notice_suppressed: boolean;
  quiet_hours_applied: boolean; auto_suppress_enabled: boolean;
  exception_applied: boolean; inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface QuietHoursVerdict {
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
  "billing_cycle", "window_count", "exception_count",
  "active_window_count",
  "pending_window_count", "saved_window_count",
  "start_hour", "end_hour", "duration_hours",
  "membership_in_payment", "configurable",
  "expiry_notice_required", "user_override_available",
  "quiet_hours_respected", "opt_out_available",
  "consent_revocable", "urgent_bypass_requires_consent",
  "settings_opened", "settings_saved", "settings_applied",
  "quiet_hours_opened", "notice_suppressed", "external_notice_suppressed",
  "email_notice_suppressed", "sms_notice_suppressed", "push_notice_suppressed",
  "quiet_hours_applied", "auto_suppress_enabled",
  "exception_applied", "inapp_delivery_opened",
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
/** 严格校验静默时段声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 保存静默恒不可用 (静默未开通
 *  不冒充可保存/已生效); selected_tier 四档;
 *  billing_cycle 四周期; window/exception/active_window/
 *  pending/saved 整数 0..9999 且 pending+saved 恒等于
 *  window、active_window 不超 window, 未开卖期
 *  五计数与 start_hour/end_hour/
 *  duration_hours 恒 0 (没开通冒充有时段/例外已启用/
 *  时段已保存/开始小时/结束小时/持续小时拒),
 *  无时段 active 恒静默总览;
 *  membership_in_payment/configurable/
 *  expiry_notice_required/user_override_available/
 *  quiet_hours_respected/opt_out_available/
 *  consent_revocable/urgent_bypass_requires_consent 恒严格 true
 *  (过期须提前提醒、用户可随时覆盖、静默时段须尊重、
 *  可退出可撤销同意、紧急绕过须同意);
 *  settings_opened/saved/applied/quiet_hours_opened/applied/
 *  notice 已抑制与 external/email/sms/push 抑制/自动抑制/例外已应用/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateQuietHoursClaim(
  input: unknown,
): QuietHoursVerdict {
  const defects: string[] = [];
  const done = (): QuietHoursVerdict => ({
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
    (QUIET_HOURS_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(QUIET_HOURS_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(QUIET_HOURS_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`quiet-hours-claimed-before-open:${key}`);
    return v;
  };
  const windows = zeroInt("window_count",
    QUIET_HOURS_LIMITS.count_min, QUIET_HOURS_LIMITS.count_max,
    "window-count");
  const exceptions = zeroInt("exception_count",
    QUIET_HOURS_LIMITS.count_min, QUIET_HOURS_LIMITS.count_max,
    "exception-count");
  const activeWindows = zeroInt("active_window_count",
    QUIET_HOURS_LIMITS.count_min, QUIET_HOURS_LIMITS.count_max,
    "active-window-count");
  const pending = zeroInt("pending_window_count",
    QUIET_HOURS_LIMITS.count_min, QUIET_HOURS_LIMITS.count_max,
    "pending-window-count");
  const saved = zeroInt("saved_window_count",
    QUIET_HOURS_LIMITS.count_min, QUIET_HOURS_LIMITS.count_max,
    "saved-window-count");
  if (windows !== undefined && pending !== undefined &&
      saved !== undefined && pending + saved !== windows) {
    defects.push("window-counts-not-sum");
  }
  if (windows !== undefined && activeWindows !== undefined &&
      activeWindows > windows) {
    defects.push("active-windows-exceed-windows");
  }
  if (windows !== undefined && exceptions !== undefined &&
      exceptions > windows) {
    defects.push("exceptions-exceed-windows");
  }
  zeroInt("start_hour", QUIET_HOURS_LIMITS.start_hour_min,
    QUIET_HOURS_LIMITS.start_hour_max, "start-hour");
  zeroInt("end_hour", QUIET_HOURS_LIMITS.end_hour_min,
    QUIET_HOURS_LIMITS.end_hour_max, "end-hour");
  zeroInt("duration_hours", QUIET_HOURS_LIMITS.duration_hours_min,
    QUIET_HOURS_LIMITS.duration_hours_max, "duration-hours");
  if (windows === 0 && activeOk &&
      rec.active_section !== "quiet-overview") {
    defects.push("empty-quiet-hours-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["expiry_notice_required", "expiry-notice-not-required"],
    ["user_override_available", "user-override-not-available"],
    ["quiet_hours_respected", "quiet-hours-not-respected"],
    ["opt_out_available", "opt-out-not-available"],
    ["consent_revocable", "consent-not-revocable"],
    ["urgent_bypass_requires_consent", "urgent-bypass-without-consent"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["quiet_hours_opened", "quiet-hours-claimed-opened"],
    ["notice_suppressed", "notice-claimed-suppressed"],
    ["external_notice_suppressed", "external-notice-claimed-suppressed"],
    ["email_notice_suppressed", "email-notice-claimed-suppressed"],
    ["sms_notice_suppressed", "sms-notice-claimed-suppressed"],
    ["push_notice_suppressed", "push-notice-claimed-suppressed"],
    ["quiet_hours_applied", "quiet-hours-claimed-applied"],
    ["auto_suppress_enabled", "auto-suppress-claimed-enabled"],
    ["exception_applied", "exception-claimed-applied"],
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
        v < QUIET_HOURS_LIMITS.columns_min ||
        v > QUIET_HOURS_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== QUIET_HOURS_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = QUIET_HOURS_SECTION_IDS[i];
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
            e.label_zh !== QUIET_HOURS_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < QUIET_HOURS_LIMITS.badge_count_min ||
              v > QUIET_HOURS_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "save-quiet" && e.available === true) {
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
/** 当前默认声明: 总览/时段/例外可看、保存静默灰置、
 *  免费档、年付、计数与开始结束持续恒 0、两列. */
export function currentQuietHoursClaim(): QuietHoursClaim {
  return {
    enabled: true, active_section: "quiet-overview",
    sections: QUIET_HOURS_SECTION_IDS.map((id) => ({
      id, label_zh: QUIET_HOURS_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "save-quiet",
    })),
    selected_tier: "free", billing_cycle: "annual",
    window_count: 0, exception_count: 0, active_window_count: 0,
    pending_window_count: 0, saved_window_count: 0,
    start_hour: 0, end_hour: 0, duration_hours: 0,
    membership_in_payment: true, configurable: true,
    expiry_notice_required: true, user_override_available: true,
    quiet_hours_respected: true, opt_out_available: true,
    consent_revocable: true, urgent_bypass_requires_consent: true,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    quiet_hours_opened: false, notice_suppressed: false,
    external_notice_suppressed: false, email_notice_suppressed: false,
    sms_notice_suppressed: false, push_notice_suppressed: false,
    quiet_hours_applied: false, auto_suppress_enabled: false,
    exception_applied: false, inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function quietHoursLayout(claim: unknown): string[][] {
  if (!validateQuietHoursClaim(claim).ok) return [];
  const c = claim as QuietHoursClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无时段明标暂无静默时段. */
export function quietHoursSummary(claim: unknown): string {
  if (!validateQuietHoursClaim(claim).ok) return "";
  const c = claim as QuietHoursClaim;
  if (!c.enabled) return "";
  const windows = c.window_count === 0
    ? "暂无静默时段" : `${c.window_count}项静默时段`;
  return `静默时段 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${windows} · 保存未开通可退出 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitQuietHours(opts: {
  selectedTier?: string; billingCycle?: string;
  windowCount?: number; exceptionCount?: number;
  activeWindowCount?: number;
  pendingWindowCount?: number; savedWindowCount?: number;
  startHour?: number; endHour?: number;
  durationHours?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "windowCount", "exceptionCount",
    "activeWindowCount",
    "pendingWindowCount", "savedWindowCount", "startHour",
    "endHour", "durationHours", "columns", "reducedMotion",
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
  const claim: QuietHoursClaim = {
    ...currentQuietHoursClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.windowCount !== undefined
      ? { window_count: opts.windowCount } : {}),
    ...(opts.exceptionCount !== undefined
      ? { exception_count: opts.exceptionCount } : {}),
    ...(opts.activeWindowCount !== undefined
      ? { active_window_count: opts.activeWindowCount } : {}),
    ...(opts.pendingWindowCount !== undefined
      ? { pending_window_count: opts.pendingWindowCount } : {}),
    ...(opts.savedWindowCount !== undefined
      ? { saved_window_count: opts.savedWindowCount } : {}),
    ...(opts.startHour !== undefined
      ? { start_hour: opts.startHour } : {}),
    ...(opts.endHour !== undefined
      ? { end_hour: opts.endHour } : {}),
    ...(opts.durationHours !== undefined
      ? { duration_hours: opts.durationHours } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateQuietHoursClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: quietHoursLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? quietHoursSummary(claim) : "静默时段静止（减少动态）",
  };
}
