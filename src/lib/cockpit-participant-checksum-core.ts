// Cockpit participant-checksum core — 参与人校验和层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人校验和复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-checksum/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那八核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单; 本核管参与人校验和本身(校验和须钉算法须重算核对不许跳过校验)(校验和总览/参与人校验和/校验和权限, 仅掩码预览校验和不可篡改只追加不改删校验和分页查看保留护栏须引用原记录校验和不等于删除校验和可检索找回源数据保留校验和须带哈希核对条目数须与参与人数对版不符须阻断不自动生成校验和校验和须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_CHECKSUM_SECTION_IDS = [
  "checksum-overview", "participant-checksum", "checksum-permission",
  "confirm-checksum",
] as const;
export type ParticipantChecksumSectionId = (typeof PARTICIPANT_CHECKSUM_SECTION_IDS)[number];
export const PARTICIPANT_CHECKSUM_SECTION_LABELS_ZH: Record<ParticipantChecksumSectionId, string> = {
  "checksum-overview": "校验和总览",
  "participant-checksum": "参与人校验和",
  "checksum-permission": "校验和权限",
  "confirm-checksum": "确认校验和",
};
export const PARTICIPANT_CHECKSUM_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_CHECKSUM_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_CHECKSUM_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantChecksumSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantChecksumClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantChecksumSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_checksum_count: number; notice_participant_checksum_count: number;
  aggregate_participant_checksum_count: number;
  pending_participant_checksum_count: number; completed_participant_checksum_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_checksum_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_checksum: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_checksum_notice_required: boolean;
  checksum_immutable_required: boolean;
  checksum_append_only_required: boolean;
  checksum_confirmation_required: boolean;
  checksum_pagination_required: boolean;
  checksum_retention_guardrail_required: boolean;
  checksum_reference_required: boolean;
  checksum_not_delete_required: boolean;
  checksum_retrievable_required: boolean;
  checksum_source_retained_required: boolean;
  checksum_hash_required: boolean;
  checksum_count_match_required: boolean;
  checksum_mismatch_blocks_required: boolean;
  checksum_algorithm_required: boolean;
  checksum_recompute_required: boolean;
  full_participant_details_shown: boolean;
  clear_checksum_opened: boolean;
  delete_checksum_opened: boolean;
  export_checksum_enabled: boolean;
  edit_checksum_opened: boolean;
  auto_checksum_opened: boolean;
  delete_on_checksum_opened: boolean;
  permanent_delete_on_checksum_opened: boolean;
  checksum_mismatch_ignored_opened: boolean;
  checksum_skip_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_checksum_opened: boolean; participant_checksum_applied: boolean;
  notice_participant_checksum_applied: boolean; aggregate_participant_checksum_applied: boolean;
  external_participant_checksum_sent: boolean; email_participant_checksum_sent: boolean;
  sms_participant_checksum_sent: boolean; push_participant_checksum_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_checksum_bypass_enabled: boolean; auto_participant_checksum_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantChecksumVerdict {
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
  "billing_cycle", "participant_checksum_count", "notice_participant_checksum_count",
  "aggregate_participant_checksum_count",
  "pending_participant_checksum_count", "completed_participant_checksum_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_checksum_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_checksum",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_checksum_notice_required", "checksum_immutable_required",
  "checksum_append_only_required", "checksum_confirmation_required",
  "checksum_pagination_required", "checksum_retention_guardrail_required",
  "checksum_reference_required", "checksum_not_delete_required",
  "checksum_retrievable_required", "checksum_source_retained_required",
  "checksum_hash_required", "checksum_count_match_required",
  "checksum_mismatch_blocks_required", "checksum_algorithm_required",
  "checksum_recompute_required",
  "full_participant_details_shown",
  "clear_checksum_opened", "delete_checksum_opened",
  "export_checksum_enabled", "edit_checksum_opened",
  "auto_checksum_opened", "delete_on_checksum_opened",
  "checksum_mismatch_ignored_opened", "checksum_skip_opened",
  "permanent_delete_on_checksum_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_checksum_opened", "participant_checksum_applied", "notice_participant_checksum_applied",
  "aggregate_participant_checksum_applied", "external_participant_checksum_sent",
  "email_participant_checksum_sent", "sms_participant_checksum_sent", "push_participant_checksum_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_checksum_bypass_enabled", "auto_participant_checksum_enabled",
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
/** 严格校验参与人校验和声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人校验和未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人校验和复核/已完成/参与人校验和复核总天数/参与人校验和复核剩余/
 *  参与人校验和复核/宽限天数拒), 无参与人校验和 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_checksum_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_checksum/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_checksum_opened/applied/
 *  notice/aggregate 已参与人校验和复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantChecksumClaim(input: unknown): ParticipantChecksumVerdict {
  const defects: string[] = [];
  const done = (): ParticipantChecksumVerdict => ({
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
    (PARTICIPANT_CHECKSUM_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_CHECKSUM_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_CHECKSUM_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-checksum-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_checksum_count",
    PARTICIPANT_CHECKSUM_LIMITS.count_min, PARTICIPANT_CHECKSUM_LIMITS.count_max, "participant-checksum-count");
  const notice = zeroInt("notice_participant_checksum_count",
    PARTICIPANT_CHECKSUM_LIMITS.count_min, PARTICIPANT_CHECKSUM_LIMITS.count_max,
    "notice-participant-checksum-count");
  const aggregate = zeroInt("aggregate_participant_checksum_count",
    PARTICIPANT_CHECKSUM_LIMITS.count_min, PARTICIPANT_CHECKSUM_LIMITS.count_max,
    "aggregate-participant-checksum-count");
  const pending = zeroInt("pending_participant_checksum_count",
    PARTICIPANT_CHECKSUM_LIMITS.count_min, PARTICIPANT_CHECKSUM_LIMITS.count_max,
    "pending-participant-checksum-count");
  const completed = zeroInt("completed_participant_checksum_count",
    PARTICIPANT_CHECKSUM_LIMITS.count_min, PARTICIPANT_CHECKSUM_LIMITS.count_max,
    "completed-participant-checksum-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-checksum-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-checksums-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-checksums-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_CHECKSUM_LIMITS.reminder_lead_days_min,
    PARTICIPANT_CHECKSUM_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_CHECKSUM_LIMITS.reminder_interval_days_min,
    PARTICIPANT_CHECKSUM_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_CHECKSUM_LIMITS.grace_days_min,
    PARTICIPANT_CHECKSUM_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "checksum-overview") {
    defects.push("empty-participant-checksum-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_checksum_visible", "participant-checksum-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_checksum", "penalty-on-participant-checksum-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_checksum_notice_required",
      "participant-checksum-notice-not-required"],
    ["checksum_immutable_required",
      "checksum-not-immutable"],
    ["checksum_append_only_required", "checksum-not-append-only"],
    ["checksum_confirmation_required", "checksum-confirmation-not-required"],
    ["checksum_pagination_required", "checksum-pagination-not-required"],
    ["checksum_retention_guardrail_required", "checksum-retention-guardrail-not-required"],
    ["checksum_reference_required",
      "checksum-reference-not-required"],
    ["checksum_not_delete_required", "checksum-is-delete-allowed"],
    ["checksum_retrievable_required", "checksum-not-retrievable"],
    ["checksum_source_retained_required", "checksum-source-not-retained"],
    ["checksum_hash_required", "checksum-hash-not-required"],
    ["checksum_count_match_required", "checksum-count-not-matched"],
    ["checksum_mismatch_blocks_required", "checksum-mismatch-not-blocking"],
    ["checksum_algorithm_required", "checksum-algorithm-not-required"],
    ["checksum_recompute_required", "checksum-recompute-not-required"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_checksum_opened", "participant-checksum-claimed-opened"],
    ["participant_checksum_applied", "participant-checksum-claimed-applied"],
    ["notice_participant_checksum_applied", "notice-participant-checksum-claimed-applied"],
    ["aggregate_participant_checksum_applied", "aggregate-participant-checksum-claimed-applied"],
    ["external_participant_checksum_sent", "external-participant-checksum-claimed-sent"],
    ["email_participant_checksum_sent", "email-participant-checksum-claimed-sent"],
    ["sms_participant_checksum_sent", "sms-participant-checksum-claimed-sent"],
    ["push_participant_checksum_sent", "push-participant-checksum-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_checksum_bypass_enabled", "participant-checksum-bypass-claimed-enabled"],
    ["auto_participant_checksum_enabled", "auto-participant-checksum-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_checksum_opened", "clear-checksum-claimed-opened"],
    ["delete_checksum_opened", "delete-checksum-claimed-opened"],
    ["export_checksum_enabled", "export-checksum-claimed-enabled"],
    ["edit_checksum_opened", "edit-checksum-claimed-opened"],
    ["auto_checksum_opened", "auto-checksum-claimed-opened"],
    ["delete_on_checksum_opened", "delete-on-checksum-claimed-opened"],
    ["permanent_delete_on_checksum_opened",
      "permanent-delete-on-checksum-claimed-opened"],
    ["checksum_mismatch_ignored_opened",
      "checksum-mismatch-ignored-claimed-opened"],
    ["checksum_skip_opened", "checksum-skip-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_CHECKSUM_LIMITS.columns_min ||
        v > PARTICIPANT_CHECKSUM_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_CHECKSUM_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_CHECKSUM_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_CHECKSUM_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_CHECKSUM_LIMITS.badge_count_min ||
              v > PARTICIPANT_CHECKSUM_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-checksum" && e.available === true) {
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
/** 当前默认声明: 总览/参与人校验和/参与人校验和可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人校验和复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantChecksumClaim(): ParticipantChecksumClaim {
  return {
    enabled: true, active_section: "checksum-overview",
    sections: PARTICIPANT_CHECKSUM_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_CHECKSUM_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-checksum",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_checksum_count: 0, notice_participant_checksum_count: 0,
    aggregate_participant_checksum_count: 0,
    pending_participant_checksum_count: 0, completed_participant_checksum_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_checksum_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_checksum: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_checksum_notice_required: true,
    checksum_immutable_required: true,
    checksum_append_only_required: true,
    checksum_confirmation_required: true,
    checksum_pagination_required: true,
    checksum_retention_guardrail_required: true,
    checksum_reference_required: true,
    checksum_not_delete_required: true,
    checksum_retrievable_required: true,
    checksum_source_retained_required: true,
    checksum_hash_required: true,
    checksum_count_match_required: true,
    checksum_mismatch_blocks_required: true,
    checksum_algorithm_required: true,
    checksum_recompute_required: true,
    full_participant_details_shown: false,
    clear_checksum_opened: false,
    delete_checksum_opened: false,
    export_checksum_enabled: false,
    edit_checksum_opened: false,
    auto_checksum_opened: false,
    delete_on_checksum_opened: false,
    permanent_delete_on_checksum_opened: false,
    checksum_mismatch_ignored_opened: false,
    checksum_skip_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_checksum_opened: false, participant_checksum_applied: false,
    notice_participant_checksum_applied: false, aggregate_participant_checksum_applied: false,
    external_participant_checksum_sent: false, email_participant_checksum_sent: false,
    sms_participant_checksum_sent: false, push_participant_checksum_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_checksum_bypass_enabled: false, auto_participant_checksum_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantChecksumLayout(claim: unknown): string[][] {
  if (!validateParticipantChecksumClaim(claim).ok) return [];
  const c = claim as ParticipantChecksumClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人校验和明标暂无参与人校验和记录. */
export function participantChecksumSummary(claim: unknown): string {
  if (!validateParticipantChecksumClaim(claim).ok) return "";
  const c = claim as ParticipantChecksumClaim;
  if (!c.enabled) return "";
  const total = c.participant_checksum_count === 0
    ? "暂无参与人校验和记录" : `${c.participant_checksum_count}项参与人校验和`;
  return `参与人校验和 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人校验和须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证校验和不可篡改只追加不改删校验和分页查看保留护栏防误删对账证据须引用原记录校验和须提前通知校验和须确认不清空不编辑不删校验和不导出名单校验和不等于删除校验和可检索找回源数据保留不自动校验和不永久删除校验和须带哈希核对条目数须与参与人数对版不符须阻断不自动生成校验和校验和须钉算法须重算核对不许跳过校验 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantChecksum(opts: {
  selectedTier?: string; billingCycle?: string;
  participantChecksumCount?: number; noticeParticipantChecksumCount?: number;
  aggregateParticipantChecksumCount?: number;
  pendingParticipantChecksumCount?: number; completedParticipantChecksumCount?: number;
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
    "selectedTier", "billingCycle", "participantChecksumCount", "noticeParticipantChecksumCount",
    "aggregateParticipantChecksumCount",
    "pendingParticipantChecksumCount", "completedParticipantChecksumCount", "reminderLeadDays",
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
  const claim: ParticipantChecksumClaim = {
    ...currentParticipantChecksumClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantChecksumCount !== undefined
      ? { participant_checksum_count: opts.participantChecksumCount } : {}),
    ...(opts.noticeParticipantChecksumCount !== undefined
      ? { notice_participant_checksum_count: opts.noticeParticipantChecksumCount } : {}),
    ...(opts.aggregateParticipantChecksumCount !== undefined
      ? { aggregate_participant_checksum_count: opts.aggregateParticipantChecksumCount } : {}),
    ...(opts.pendingParticipantChecksumCount !== undefined
      ? { pending_participant_checksum_count: opts.pendingParticipantChecksumCount } : {}),
    ...(opts.completedParticipantChecksumCount !== undefined
      ? { completed_participant_checksum_count: opts.completedParticipantChecksumCount } : {}),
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
  const verdict = validateParticipantChecksumClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantChecksumLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantChecksumSummary(claim) : "参与人校验和静止（减少动态）",
  };
}
