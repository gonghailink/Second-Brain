// Cockpit notice settings core — 提醒设置层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头). Pure logic, no real notice/settings/payment.
// 与 coupon-notice 分工: 那核管提醒面, 本核管设置面.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const NOTICE_SETTINGS_SECTION_IDS = [
  "settings-overview", "notice-channels", "notice-timing",
  "save-settings",
] as const;
export type NoticeSettingsSectionId =
  (typeof NOTICE_SETTINGS_SECTION_IDS)[number];
export const NOTICE_SETTINGS_SECTION_LABELS_ZH:
  Record<NoticeSettingsSectionId, string> = {
  "settings-overview": "设置总览",
  "notice-channels": "通知渠道",
  "notice-timing": "提醒时间",
  "save-settings": "保存设置",
};
export const NOTICE_SETTINGS_TIER_IDS =
  ["free", "entry", "mid", "high"] as const;
export const NOTICE_SETTINGS_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const NOTICE_SETTINGS_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  lead_days_min: 0, lead_days_max: 90,
  repeat_days_min: 0, repeat_days_max: 30,
  max_notice_min: 0, max_notice_max: 99,
  columns_min: 1, columns_max: 4,
} as const;
export interface NoticeSettingsSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface NoticeSettingsClaim {
  enabled: boolean; active_section: string;
  sections: NoticeSettingsSectionEntry[];
  selected_tier: string; billing_cycle: string;
  setting_count: number; channel_count: number;
  enabled_channel_count: number;
  pending_setting_count: number; saved_setting_count: number;
  notice_lead_days: number; repeat_interval_days: number;
  max_notice_count: number;
  membership_in_payment: boolean; configurable: boolean;
  expiry_notice_required: boolean; notice_before_expiry: boolean;
  quiet_hours_respected: boolean; opt_out_available: boolean;
  consent_revocable: boolean; expired_not_redeemable: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  notice_open: boolean; notice_sent: boolean;
  external_notice_sent: boolean; email_notice_sent: boolean;
  sms_notice_sent: boolean; push_notice_sent: boolean;
  email_channel_enabled: boolean; sms_channel_enabled: boolean;
  push_channel_enabled: boolean; inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface NoticeSettingsVerdict {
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
  "billing_cycle", "setting_count", "channel_count",
  "enabled_channel_count",
  "pending_setting_count", "saved_setting_count",
  "notice_lead_days", "repeat_interval_days", "max_notice_count",
  "membership_in_payment", "configurable",
  "expiry_notice_required", "notice_before_expiry",
  "quiet_hours_respected", "opt_out_available",
  "consent_revocable", "expired_not_redeemable",
  "settings_opened", "settings_saved", "settings_applied",
  "notice_open", "notice_sent", "external_notice_sent",
  "email_notice_sent", "sms_notice_sent", "push_notice_sent",
  "email_channel_enabled", "sms_channel_enabled",
  "push_channel_enabled", "inapp_delivery_opened",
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
/** 严格校验提醒设置声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 保存设置恒不可用 (设置未开通
 *  不冒充可保存/已生效); selected_tier 四档;
 *  billing_cycle 四周期; setting/channel/enabled_channel/
 *  pending/saved 整数 0..9999 且 pending+saved 恒等于
 *  setting、enabled_channel 不超 channel, 未开卖期
 *  五计数与 notice_lead_days/repeat_interval_days/
 *  max_notice_count 恒 0 (没开通冒充有设置/渠道已启用/
 *  设置已保存/提前天数/重复间隔/提醒上限拒),
 *  无设置 active 恒设置总览;
 *  membership_in_payment/configurable/
 *  expiry_notice_required/notice_before_expiry/
 *  quiet_hours_respected/opt_out_available/
 *  consent_revocable/expired_not_redeemable 恒严格 true
 *  (过期须提前提醒、静默时段须尊重、可退出可撤销同意、
 *  过期后不可兑换);
 *  settings_opened/saved/applied/notice_open/sent/
 *  external/email/sms/push 发送与渠道启用/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateNoticeSettingsClaim(
  input: unknown,
): NoticeSettingsVerdict {
  const defects: string[] = [];
  const done = (): NoticeSettingsVerdict => ({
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
    (NOTICE_SETTINGS_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(NOTICE_SETTINGS_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(NOTICE_SETTINGS_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`notice-settings-claimed-before-open:${key}`);
    return v;
  };
  const settings = zeroInt("setting_count",
    NOTICE_SETTINGS_LIMITS.count_min, NOTICE_SETTINGS_LIMITS.count_max,
    "setting-count");
  const channels = zeroInt("channel_count",
    NOTICE_SETTINGS_LIMITS.count_min, NOTICE_SETTINGS_LIMITS.count_max,
    "channel-count");
  const enabledChannels = zeroInt("enabled_channel_count",
    NOTICE_SETTINGS_LIMITS.count_min, NOTICE_SETTINGS_LIMITS.count_max,
    "enabled-channel-count");
  const pending = zeroInt("pending_setting_count",
    NOTICE_SETTINGS_LIMITS.count_min, NOTICE_SETTINGS_LIMITS.count_max,
    "pending-setting-count");
  const saved = zeroInt("saved_setting_count",
    NOTICE_SETTINGS_LIMITS.count_min, NOTICE_SETTINGS_LIMITS.count_max,
    "saved-setting-count");
  if (settings !== undefined && pending !== undefined &&
      saved !== undefined && pending + saved !== settings) {
    defects.push("setting-counts-not-sum");
  }
  if (channels !== undefined && enabledChannels !== undefined &&
      enabledChannels > channels) {
    defects.push("enabled-channels-exceed-channels");
  }
  zeroInt("notice_lead_days", NOTICE_SETTINGS_LIMITS.lead_days_min,
    NOTICE_SETTINGS_LIMITS.lead_days_max, "notice-lead-days");
  zeroInt("repeat_interval_days", NOTICE_SETTINGS_LIMITS.repeat_days_min,
    NOTICE_SETTINGS_LIMITS.repeat_days_max, "repeat-interval-days");
  zeroInt("max_notice_count", NOTICE_SETTINGS_LIMITS.max_notice_min,
    NOTICE_SETTINGS_LIMITS.max_notice_max, "max-notice-count");
  if (settings === 0 && activeOk &&
      rec.active_section !== "settings-overview") {
    defects.push("empty-notice-settings-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["expiry_notice_required", "expiry-notice-not-required"],
    ["notice_before_expiry", "notice-not-before-expiry"],
    ["quiet_hours_respected", "quiet-hours-not-respected"],
    ["opt_out_available", "opt-out-not-available"],
    ["consent_revocable", "consent-not-revocable"],
    ["expired_not_redeemable", "expired-still-redeemable"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["notice_open", "notice-claimed-open"],
    ["notice_sent", "notice-claimed-sent"],
    ["external_notice_sent", "external-notice-claimed-sent"],
    ["email_notice_sent", "email-notice-claimed-sent"],
    ["sms_notice_sent", "sms-notice-claimed-sent"],
    ["push_notice_sent", "push-notice-claimed-sent"],
    ["email_channel_enabled", "email-channel-claimed-enabled"],
    ["sms_channel_enabled", "sms-channel-claimed-enabled"],
    ["push_channel_enabled", "push-channel-claimed-enabled"],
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
        v < NOTICE_SETTINGS_LIMITS.columns_min ||
        v > NOTICE_SETTINGS_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== NOTICE_SETTINGS_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = NOTICE_SETTINGS_SECTION_IDS[i];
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
            e.label_zh !== NOTICE_SETTINGS_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < NOTICE_SETTINGS_LIMITS.badge_count_min ||
              v > NOTICE_SETTINGS_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "save-settings" && e.available === true) {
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
/** 当前默认声明: 总览/渠道/时间可看、保存设置灰置、
 *  免费档、年付、计数提前重复上限恒 0、两列. */
export function currentNoticeSettingsClaim(): NoticeSettingsClaim {
  return {
    enabled: true, active_section: "settings-overview",
    sections: NOTICE_SETTINGS_SECTION_IDS.map((id) => ({
      id, label_zh: NOTICE_SETTINGS_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "save-settings",
    })),
    selected_tier: "free", billing_cycle: "annual",
    setting_count: 0, channel_count: 0, enabled_channel_count: 0,
    pending_setting_count: 0, saved_setting_count: 0,
    notice_lead_days: 0, repeat_interval_days: 0, max_notice_count: 0,
    membership_in_payment: true, configurable: true,
    expiry_notice_required: true, notice_before_expiry: true,
    quiet_hours_respected: true, opt_out_available: true,
    consent_revocable: true, expired_not_redeemable: true,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    notice_open: false, notice_sent: false,
    external_notice_sent: false, email_notice_sent: false,
    sms_notice_sent: false, push_notice_sent: false,
    email_channel_enabled: false, sms_channel_enabled: false,
    push_channel_enabled: false, inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function noticeSettingsLayout(claim: unknown): string[][] {
  if (!validateNoticeSettingsClaim(claim).ok) return [];
  const c = claim as NoticeSettingsClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无设置明标暂无提醒设置. */
export function noticeSettingsSummary(claim: unknown): string {
  if (!validateNoticeSettingsClaim(claim).ok) return "";
  const c = claim as NoticeSettingsClaim;
  if (!c.enabled) return "";
  const settings = c.setting_count === 0
    ? "暂无提醒设置" : `${c.setting_count}项提醒设置`;
  return `提醒设置 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${settings} · 保存未开通可退出 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitNoticeSettings(opts: {
  selectedTier?: string; billingCycle?: string;
  settingCount?: number; channelCount?: number;
  enabledChannelCount?: number;
  pendingSettingCount?: number; savedSettingCount?: number;
  noticeLeadDays?: number; repeatIntervalDays?: number;
  maxNoticeCount?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "settingCount", "channelCount",
    "enabledChannelCount",
    "pendingSettingCount", "savedSettingCount", "noticeLeadDays",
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
  const claim: NoticeSettingsClaim = {
    ...currentNoticeSettingsClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.settingCount !== undefined
      ? { setting_count: opts.settingCount } : {}),
    ...(opts.channelCount !== undefined
      ? { channel_count: opts.channelCount } : {}),
    ...(opts.enabledChannelCount !== undefined
      ? { enabled_channel_count: opts.enabledChannelCount } : {}),
    ...(opts.pendingSettingCount !== undefined
      ? { pending_setting_count: opts.pendingSettingCount } : {}),
    ...(opts.savedSettingCount !== undefined
      ? { saved_setting_count: opts.savedSettingCount } : {}),
    ...(opts.noticeLeadDays !== undefined
      ? { notice_lead_days: opts.noticeLeadDays } : {}),
    ...(opts.repeatIntervalDays !== undefined
      ? { repeat_interval_days: opts.repeatIntervalDays } : {}),
    ...(opts.maxNoticeCount !== undefined
      ? { max_notice_count: opts.maxNoticeCount } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateNoticeSettingsClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: noticeSettingsLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? noticeSettingsSummary(claim) : "提醒设置静止（减少动态）",
  };
}
