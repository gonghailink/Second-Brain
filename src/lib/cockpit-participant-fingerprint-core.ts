// Cockpit participant-fingerprint core — 参与人指纹层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人指纹复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-fingerprint/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/哈希核验/完整性/全量扫描/链条/锚点; 本核管参与人指纹本身(指纹算法须钉死/须重算比对/指纹值不显仅掩码预览/指纹须唯一/不匹配须阻断/碰撞不许忽略放行/不许跳过核对/撤销后不复用/不导出指纹值)(指纹须从一开始/指纹须唯一/指纹须单调递增/指纹须连续无缺口/删除后指纹不许复用/缺口重排重复不许忽略放行/不自动编排指纹指纹须在范围内指纹不许重复指纹不许有缺口指纹以一为基且须精确不许插队不许随机倒序)(指纹总览/参与人指纹/指纹权限, 仅掩码预览指纹不可篡改只追加不改删指纹分页查看保留护栏须引用原记录指纹不等于删除指纹可检索找回源数据保留指纹须带哈希核对条目数须与参与人数对版不符须阻断不自动生成指纹指纹须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_FINGERPRINT_SECTION_IDS = [
  "fingerprint-overview", "participant-fingerprint", "fingerprint-permission",
  "confirm-fingerprint",
] as const;
export type ParticipantFingerprintSectionId = (typeof PARTICIPANT_FINGERPRINT_SECTION_IDS)[number];
export const PARTICIPANT_FINGERPRINT_SECTION_LABELS_ZH: Record<ParticipantFingerprintSectionId, string> = {
  "fingerprint-overview": "指纹总览",
  "participant-fingerprint": "参与人指纹",
  "fingerprint-permission": "指纹权限",
  "confirm-fingerprint": "确认指纹",
};
export const PARTICIPANT_FINGERPRINT_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_FINGERPRINT_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_FINGERPRINT_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantFingerprintSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantFingerprintClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantFingerprintSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_fingerprint_count: number; notice_participant_fingerprint_count: number;
  aggregate_participant_fingerprint_count: number;
  pending_participant_fingerprint_count: number; completed_participant_fingerprint_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_fingerprint_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_fingerprint: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_fingerprint_notice_required: boolean;
  fingerprint_immutable_required: boolean;
  fingerprint_append_only_required: boolean;
  fingerprint_confirmation_required: boolean;
  fingerprint_pagination_required: boolean;
  fingerprint_retention_guardrail_required: boolean;
  fingerprint_reference_required: boolean;
  fingerprint_not_delete_required: boolean;
  fingerprint_retrievable_required: boolean;
  fingerprint_source_retained_required: boolean;
  fingerprint_compare_required: boolean;
  fingerprint_count_match_required: boolean;
  fingerprint_mismatch_blocks_required: boolean;
  fingerprint_algorithm_pinned_required: boolean;
  fingerprint_recompute_required: boolean;
  hash_value_not_shown_required: boolean;
  fingerprint_start_one_required: boolean;
  fingerprint_unique_required: boolean;
  fingerprint_within_range_required: boolean;
  fingerprint_no_duplicate_required: boolean;
  fingerprint_no_gap_required: boolean;
  fingerprint_one_based_required: boolean;
  fingerprint_exact_required: boolean;
  fingerprint_value_not_shown_required: boolean;
  fingerprint_collision_not_ignored_required: boolean;
  fingerprint_masked_only_required: boolean;
  fingerprint_no_reuse_after_revoke_required: boolean;
  fingerprint_full_compare_required: boolean;
  fingerprint_source_bound_required: boolean;
  fingerprint_monotonic_required: boolean;
  fingerprint_contiguous_required: boolean;
  fingerprint_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_fingerprint_opened: boolean;
  delete_fingerprint_opened: boolean;
  export_fingerprint_enabled: boolean;
  edit_fingerprint_opened: boolean;
  auto_fingerprint_opened: boolean;
  delete_on_fingerprint_opened: boolean;
  permanent_delete_on_fingerprint_opened: boolean;
  fingerprint_mismatch_ignored_opened: boolean;
  fingerprint_skip_opened: boolean;
  fingerprint_gap_ignored_opened: boolean;
  fingerprint_refingerprint_opened: boolean;
  fingerprint_duplicate_opened: boolean;
  fingerprint_queue_jump_opened: boolean;
  fingerprint_random_opened: boolean;
  fingerprint_reverse_opened: boolean;
  fingerprint_collision_ignored_opened: boolean;
  fingerprint_value_export_opened: boolean;
  fingerprint_truncated_compare_opened: boolean;
  fingerprint_reuse_after_revoke_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_fingerprint_opened: boolean; participant_fingerprint_applied: boolean;
  notice_participant_fingerprint_applied: boolean; aggregate_participant_fingerprint_applied: boolean;
  external_participant_fingerprint_sent: boolean; email_participant_fingerprint_sent: boolean;
  sms_participant_fingerprint_sent: boolean; push_participant_fingerprint_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_fingerprint_bypass_enabled: boolean; auto_participant_fingerprint_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantFingerprintVerdict {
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
  "billing_cycle", "participant_fingerprint_count", "notice_participant_fingerprint_count",
  "aggregate_participant_fingerprint_count",
  "pending_participant_fingerprint_count", "completed_participant_fingerprint_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_fingerprint_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_fingerprint",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_fingerprint_notice_required", "fingerprint_immutable_required",
  "fingerprint_append_only_required", "fingerprint_confirmation_required",
  "fingerprint_pagination_required", "fingerprint_retention_guardrail_required",
  "fingerprint_reference_required", "fingerprint_not_delete_required",
  "fingerprint_retrievable_required", "fingerprint_source_retained_required",
  "fingerprint_compare_required", "fingerprint_count_match_required",
  "fingerprint_mismatch_blocks_required", "fingerprint_algorithm_pinned_required",
  "fingerprint_recompute_required", "hash_value_not_shown_required",
  "fingerprint_start_one_required", "fingerprint_unique_required",
  "fingerprint_within_range_required", "fingerprint_no_duplicate_required",
  "fingerprint_no_gap_required", "fingerprint_one_based_required",
  "fingerprint_exact_required",
  "fingerprint_value_not_shown_required", "fingerprint_collision_not_ignored_required", "fingerprint_masked_only_required", "fingerprint_no_reuse_after_revoke_required", "fingerprint_full_compare_required", "fingerprint_source_bound_required",
  "fingerprint_monotonic_required", "fingerprint_contiguous_required",
  "fingerprint_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_fingerprint_opened", "delete_fingerprint_opened",
  "export_fingerprint_enabled", "edit_fingerprint_opened",
  "auto_fingerprint_opened", "delete_on_fingerprint_opened",
  "fingerprint_mismatch_ignored_opened", "fingerprint_skip_opened",
  "fingerprint_gap_ignored_opened", "fingerprint_refingerprint_opened",
  "fingerprint_duplicate_opened", "fingerprint_queue_jump_opened",
  "fingerprint_random_opened", "fingerprint_reverse_opened",
  "fingerprint_collision_ignored_opened", "fingerprint_value_export_opened", "fingerprint_truncated_compare_opened", "fingerprint_reuse_after_revoke_opened",
  "permanent_delete_on_fingerprint_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_fingerprint_opened", "participant_fingerprint_applied", "notice_participant_fingerprint_applied",
  "aggregate_participant_fingerprint_applied", "external_participant_fingerprint_sent",
  "email_participant_fingerprint_sent", "sms_participant_fingerprint_sent", "push_participant_fingerprint_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_fingerprint_bypass_enabled", "auto_participant_fingerprint_enabled",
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
    defects.push(`${prefix}symbol-fingerprint`);
  }
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-fingerprint:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-fingerprint:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}
/** 严格校验参与人指纹声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项指纹/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人指纹未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人指纹复核/已完成/参与人指纹复核总天数/参与人指纹复核剩余/
 *  参与人指纹复核/宽限天数拒), 无参与人指纹 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_fingerprint_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_fingerprint/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_fingerprint_opened/applied/
 *  notice/aggregate 已参与人指纹复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantFingerprintClaim(input: unknown): ParticipantFingerprintVerdict {
  const defects: string[] = [];
  const done = (): ParticipantFingerprintVerdict => ({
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
    (PARTICIPANT_FINGERPRINT_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_FINGERPRINT_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_FINGERPRINT_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-fingerprint-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_fingerprint_count",
    PARTICIPANT_FINGERPRINT_LIMITS.count_min, PARTICIPANT_FINGERPRINT_LIMITS.count_max, "participant-fingerprint-count");
  const notice = zeroInt("notice_participant_fingerprint_count",
    PARTICIPANT_FINGERPRINT_LIMITS.count_min, PARTICIPANT_FINGERPRINT_LIMITS.count_max,
    "notice-participant-fingerprint-count");
  const aggregate = zeroInt("aggregate_participant_fingerprint_count",
    PARTICIPANT_FINGERPRINT_LIMITS.count_min, PARTICIPANT_FINGERPRINT_LIMITS.count_max,
    "aggregate-participant-fingerprint-count");
  const pending = zeroInt("pending_participant_fingerprint_count",
    PARTICIPANT_FINGERPRINT_LIMITS.count_min, PARTICIPANT_FINGERPRINT_LIMITS.count_max,
    "pending-participant-fingerprint-count");
  const completed = zeroInt("completed_participant_fingerprint_count",
    PARTICIPANT_FINGERPRINT_LIMITS.count_min, PARTICIPANT_FINGERPRINT_LIMITS.count_max,
    "completed-participant-fingerprint-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-fingerprint-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-fingerprints-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-fingerprints-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_FINGERPRINT_LIMITS.reminder_lead_days_min,
    PARTICIPANT_FINGERPRINT_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_FINGERPRINT_LIMITS.reminder_interval_days_min,
    PARTICIPANT_FINGERPRINT_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_FINGERPRINT_LIMITS.grace_days_min,
    PARTICIPANT_FINGERPRINT_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "fingerprint-overview") {
    defects.push("empty-participant-fingerprint-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_fingerprint_visible", "participant-fingerprint-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_fingerprint", "penalty-on-participant-fingerprint-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_fingerprint_notice_required",
      "participant-fingerprint-notice-not-required"],
    ["fingerprint_immutable_required",
      "fingerprint-not-immutable"],
    ["fingerprint_append_only_required", "fingerprint-not-append-only"],
    ["fingerprint_confirmation_required", "fingerprint-confirmation-not-required"],
    ["fingerprint_pagination_required", "fingerprint-pagination-not-required"],
    ["fingerprint_retention_guardrail_required", "fingerprint-retention-guardrail-not-required"],
    ["fingerprint_reference_required",
      "fingerprint-reference-not-required"],
    ["fingerprint_not_delete_required", "fingerprint-is-delete-allowed"],
    ["fingerprint_retrievable_required", "fingerprint-not-retrievable"],
    ["fingerprint_source_retained_required", "fingerprint-source-not-retained"],
    ["fingerprint_compare_required", "fingerprint-compare-not-required"],
    ["fingerprint_count_match_required", "fingerprint-count-not-matched"],
    ["fingerprint_mismatch_blocks_required", "fingerprint-mismatch-not-blocking"],
    ["fingerprint_algorithm_pinned_required", "fingerprint-algorithm-not-pinned"],
    ["fingerprint_recompute_required", "fingerprint-recompute-not-required"],
    ["hash_value_not_shown_required", "hash-value-claimed-shown"],
    ["fingerprint_start_one_required", "fingerprint-not-start-one"],
    ["fingerprint_unique_required", "fingerprint-not-unique"],
    ["fingerprint_within_range_required", "fingerprint-not-stable"],
    ["fingerprint_no_duplicate_required", "fingerprint-not-total"],
    ["fingerprint_no_gap_required", "fingerprint-tie-breaker-not-pinned"],
    ["fingerprint_one_based_required", "fingerprint-not-ascending"],
    ["fingerprint_exact_required", "fingerprint-not-deterministic"],
    ["fingerprint_value_not_shown_required", "fingerprint-value-not-shown-not-required"],
    ["fingerprint_collision_not_ignored_required", "fingerprint-collision-not-ignored-not-required"],
    ["fingerprint_masked_only_required", "fingerprint-masked-only-not-required"],
    ["fingerprint_no_reuse_after_revoke_required", "fingerprint-no-reuse-after-revoke-not-required"],
    ["fingerprint_full_compare_required", "fingerprint-full-compare-not-required"],
    ["fingerprint_source_bound_required", "fingerprint-source-bound-not-required"],
    ["fingerprint_monotonic_required", "fingerprint-not-monotonic"],
    ["fingerprint_contiguous_required", "fingerprint-not-contiguous"],
    ["fingerprint_no_reuse_after_remove_required", "fingerprint-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_fingerprint_opened", "participant-fingerprint-claimed-opened"],
    ["participant_fingerprint_applied", "participant-fingerprint-claimed-applied"],
    ["notice_participant_fingerprint_applied", "notice-participant-fingerprint-claimed-applied"],
    ["aggregate_participant_fingerprint_applied", "aggregate-participant-fingerprint-claimed-applied"],
    ["external_participant_fingerprint_sent", "external-participant-fingerprint-claimed-sent"],
    ["email_participant_fingerprint_sent", "email-participant-fingerprint-claimed-sent"],
    ["sms_participant_fingerprint_sent", "sms-participant-fingerprint-claimed-sent"],
    ["push_participant_fingerprint_sent", "push-participant-fingerprint-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_fingerprint_bypass_enabled", "participant-fingerprint-bypass-claimed-enabled"],
    ["auto_participant_fingerprint_enabled", "auto-participant-fingerprint-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_fingerprint_opened", "clear-fingerprint-claimed-opened"],
    ["delete_fingerprint_opened", "delete-fingerprint-claimed-opened"],
    ["export_fingerprint_enabled", "export-fingerprint-claimed-enabled"],
    ["edit_fingerprint_opened", "edit-fingerprint-claimed-opened"],
    ["auto_fingerprint_opened", "auto-fingerprint-claimed-opened"],
    ["delete_on_fingerprint_opened", "delete-on-fingerprint-claimed-opened"],
    ["permanent_delete_on_fingerprint_opened",
      "permanent-delete-on-fingerprint-claimed-opened"],
    ["fingerprint_mismatch_ignored_opened",
      "fingerprint-mismatch-ignored-claimed-opened"],
    ["fingerprint_skip_opened", "fingerprint-skip-claimed-opened"],
    ["fingerprint_gap_ignored_opened", "fingerprint-gap-ignored-claimed-opened"],
    ["fingerprint_refingerprint_opened", "fingerprint-refingerprint-claimed-opened"],
    ["fingerprint_duplicate_opened", "fingerprint-duplicate-claimed-opened"],
    ["fingerprint_queue_jump_opened", "fingerprint-queue-jump-claimed-opened"],
    ["fingerprint_random_opened", "fingerprint-random-claimed-opened"],
    ["fingerprint_reverse_opened", "fingerprint-reverse-claimed-opened"],
    ["fingerprint_collision_ignored_opened", "fingerprint-collision-ignored-claimed-opened"],
    ["fingerprint_value_export_opened", "fingerprint-value-export-claimed-opened"],
    ["fingerprint_truncated_compare_opened", "fingerprint-truncated-compare-claimed-opened"],
    ["fingerprint_reuse_after_revoke_opened", "fingerprint-reuse-after-revoke-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_FINGERPRINT_LIMITS.columns_min ||
        v > PARTICIPANT_FINGERPRINT_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_FINGERPRINT_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_FINGERPRINT_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_FINGERPRINT_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_FINGERPRINT_LIMITS.badge_count_min ||
              v > PARTICIPANT_FINGERPRINT_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-fingerprint" && e.available === true) {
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
/** 当前默认声明: 总览/参与人指纹/参与人指纹可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人指纹复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantFingerprintClaim(): ParticipantFingerprintClaim {
  return {
    enabled: true, active_section: "fingerprint-overview",
    sections: PARTICIPANT_FINGERPRINT_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_FINGERPRINT_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-fingerprint",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_fingerprint_count: 0, notice_participant_fingerprint_count: 0,
    aggregate_participant_fingerprint_count: 0,
    pending_participant_fingerprint_count: 0, completed_participant_fingerprint_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_fingerprint_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_fingerprint: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_fingerprint_notice_required: true,
    fingerprint_immutable_required: true,
    fingerprint_append_only_required: true,
    fingerprint_confirmation_required: true,
    fingerprint_pagination_required: true,
    fingerprint_retention_guardrail_required: true,
    fingerprint_reference_required: true,
    fingerprint_not_delete_required: true,
    fingerprint_retrievable_required: true,
    fingerprint_source_retained_required: true,
    fingerprint_compare_required: true,
    fingerprint_count_match_required: true,
    fingerprint_mismatch_blocks_required: true,
    fingerprint_algorithm_pinned_required: true,
    fingerprint_recompute_required: true,
    hash_value_not_shown_required: true,
    fingerprint_start_one_required: true,
    fingerprint_unique_required: true,
    fingerprint_within_range_required: true,
    fingerprint_no_duplicate_required: true,
    fingerprint_no_gap_required: true,
    fingerprint_one_based_required: true,
    fingerprint_exact_required: true,
    fingerprint_value_not_shown_required: true,
    fingerprint_collision_not_ignored_required: true,
    fingerprint_masked_only_required: true,
    fingerprint_no_reuse_after_revoke_required: true,
    fingerprint_full_compare_required: true,
    fingerprint_source_bound_required: true,
    fingerprint_monotonic_required: true,
    fingerprint_contiguous_required: true,
    fingerprint_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_fingerprint_opened: false,
    delete_fingerprint_opened: false,
    export_fingerprint_enabled: false,
    edit_fingerprint_opened: false,
    auto_fingerprint_opened: false,
    delete_on_fingerprint_opened: false,
    permanent_delete_on_fingerprint_opened: false,
    fingerprint_mismatch_ignored_opened: false,
    fingerprint_skip_opened: false,
    fingerprint_gap_ignored_opened: false,
    fingerprint_refingerprint_opened: false,
    fingerprint_duplicate_opened: false,
    fingerprint_queue_jump_opened: false,
    fingerprint_random_opened: false,
    fingerprint_reverse_opened: false,
    fingerprint_collision_ignored_opened: false,
    fingerprint_value_export_opened: false,
    fingerprint_truncated_compare_opened: false,
    fingerprint_reuse_after_revoke_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_fingerprint_opened: false, participant_fingerprint_applied: false,
    notice_participant_fingerprint_applied: false, aggregate_participant_fingerprint_applied: false,
    external_participant_fingerprint_sent: false, email_participant_fingerprint_sent: false,
    sms_participant_fingerprint_sent: false, push_participant_fingerprint_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_fingerprint_bypass_enabled: false, auto_participant_fingerprint_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantFingerprintLayout(claim: unknown): string[][] {
  if (!validateParticipantFingerprintClaim(claim).ok) return [];
  const c = claim as ParticipantFingerprintClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人指纹明标暂无参与人指纹记录. */
export function participantFingerprintSummary(claim: unknown): string {
  if (!validateParticipantFingerprintClaim(claim).ok) return "";
  const c = claim as ParticipantFingerprintClaim;
  if (!c.enabled) return "";
  const total = c.participant_fingerprint_count === 0
    ? "暂无参与人指纹记录" : `${c.participant_fingerprint_count}项参与人指纹`;
  return `参与人指纹 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人指纹须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证指纹不可篡改只追加不改删指纹分页查看保留护栏防误删对账证据须引用原记录指纹须提前通知指纹须确认不清空不编辑不删指纹不导出名单指纹不等于删除指纹可检索找回源数据保留不自动指纹不永久删除指纹须带哈希核对条目数须与参与人数对版不符须阻断不自动生成指纹指纹须钉算法须重算核对不许跳过校验指纹须逐文件比对哈希算法须钉死哈希值不显须重算比对指纹须从一开始指纹须唯一指纹须单调递增指纹须连续无缺口删除后指纹不许复用缺口不许忽略放行不许重排指纹重复指纹不许忽略放行不自动编排指纹指纹须在范围内指纹不许重复指纹不许有缺口指纹以一为基且须精确不许插队不许随机倒序指纹算法须钉死须重算比对指纹值不显仅掩码预览指纹须唯一不匹配须阻断碰撞不许忽略放行不许跳过核对撤销后不复用不导出指纹值 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantFingerprint(opts: {
  selectedTier?: string; billingCycle?: string;
  participantFingerprintCount?: number; noticeParticipantFingerprintCount?: number;
  aggregateParticipantFingerprintCount?: number;
  pendingParticipantFingerprintCount?: number; completedParticipantFingerprintCount?: number;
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
    "selectedTier", "billingCycle", "participantFingerprintCount", "noticeParticipantFingerprintCount",
    "aggregateParticipantFingerprintCount",
    "pendingParticipantFingerprintCount", "completedParticipantFingerprintCount", "reminderLeadDays",
    "reminderIntervalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-fingerprint:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-fingerprint");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ParticipantFingerprintClaim = {
    ...currentParticipantFingerprintClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantFingerprintCount !== undefined
      ? { participant_fingerprint_count: opts.participantFingerprintCount } : {}),
    ...(opts.noticeParticipantFingerprintCount !== undefined
      ? { notice_participant_fingerprint_count: opts.noticeParticipantFingerprintCount } : {}),
    ...(opts.aggregateParticipantFingerprintCount !== undefined
      ? { aggregate_participant_fingerprint_count: opts.aggregateParticipantFingerprintCount } : {}),
    ...(opts.pendingParticipantFingerprintCount !== undefined
      ? { pending_participant_fingerprint_count: opts.pendingParticipantFingerprintCount } : {}),
    ...(opts.completedParticipantFingerprintCount !== undefined
      ? { completed_participant_fingerprint_count: opts.completedParticipantFingerprintCount } : {}),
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
  const verdict = validateParticipantFingerprintClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantFingerprintLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantFingerprintSummary(claim) : "参与人指纹静止（减少动态）",
  };
}
