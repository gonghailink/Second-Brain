// Cockpit participant-timing core — 参与人时序层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人时序复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-timing/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/时序核验/完整性/全量扫描/链条/锚点; 本核管参与人时序本身(时序规则须钉死/不许短路截断/工作量须恒等/只比对规范形式/非规范形式须拒仅掩码预览/时序须唯一/不匹配须阻断/大小写分隔符字段顺序须钉死/不许跳过核对/撤销后不复用/不许替代形式)(时序须从一开始/时序须唯一/时序须单调递增/时序须连续无缺口/删除后时序不许复用/缺口重排重复不许忽略放行/不自动编排时序时序须在范围内时序不许重复时序不许有缺口时序以一为基且同形字须拒不许插队不许随机倒序)(时序总览/参与人时序/时序权限, 仅掩码预览时序不可篡改只追加不改删时序分页查看保留护栏须引用原记录时序不等于删除时序可检索找回源数据保留时序须带时序核对条目数须与参与人数对版不符须阻断不自动生成时序时序须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_TIMING_SECTION_IDS = [
  "timing-overview", "participant-timing", "timing-permission",
  "confirm-timing",
] as const;
export type ParticipantTimingSectionId = (typeof PARTICIPANT_TIMING_SECTION_IDS)[number];
export const PARTICIPANT_TIMING_SECTION_LABELS_ZH: Record<ParticipantTimingSectionId, string> = {
  "timing-overview": "时序总览",
  "participant-timing": "参与人时序",
  "timing-permission": "时序权限",
  "confirm-timing": "确认时序",
};
export const PARTICIPANT_TIMING_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_TIMING_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_TIMING_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantTimingSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantTimingClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantTimingSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_timing_count: number; notice_participant_timing_count: number;
  aggregate_participant_timing_count: number;
  pending_participant_timing_count: number; completed_participant_timing_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_timing_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_timing: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_timing_notice_required: boolean;
  timing_immutable_required: boolean;
  timing_append_only_required: boolean;
  timing_confirmation_required: boolean;
  timing_pagination_required: boolean;
  timing_retention_guardrail_required: boolean;
  timing_reference_required: boolean;
  timing_not_delete_required: boolean;
  timing_retrievable_required: boolean;
  timing_source_retained_required: boolean;
  timing_full_scan_required: boolean;
  timing_count_match_required: boolean;
  timing_mismatch_blocks_required: boolean;
  timing_constant_time_required: boolean;
  timing_dummy_compare_required: boolean;
  timing_branchless_required: boolean;
  timing_length_independent_required: boolean;
  timing_no_position_leak_required: boolean;
  timing_homoglyph_rejected_required: boolean;
  timing_unique_required: boolean;
  timing_case_sensitive_required: boolean;
  timing_full_length_required: boolean;
  timing_not_secret_required: boolean;
  timing_one_based_required: boolean;
  timing_canonical_only_required: boolean;
  timing_branchless_required: boolean;
  timing_length_independent_required: boolean;
  timing_no_position_leak_required: boolean;
  timing_case_separator_order_pinned_required: boolean;
  timing_no_short_circuit_required: boolean;
  timing_no_reuse_after_revoke_required: boolean;
  timing_equal_work_required: boolean;
  timing_source_bound_required: boolean;
  timing_original_preserved_required: boolean;
  timing_not_secret_required: boolean;
  timing_monotonic_required: boolean;
  timing_contiguous_required: boolean;
  timing_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_timing_opened: boolean;
  delete_timing_opened: boolean;
  export_timing_enabled: boolean;
  edit_timing_opened: boolean;
  auto_timing_opened: boolean;
  delete_on_timing_opened: boolean;
  permanent_delete_on_timing_opened: boolean;
  timing_mismatch_ignored_opened: boolean;
  timing_skip_opened: boolean;
  timing_gap_ignored_opened: boolean;
  timing_early_exit_opened: boolean;
  timing_leak_opened: boolean;
  timing_position_leak_opened: boolean;
  timing_secret_branch_opened: boolean;
  timing_duplicate_opened: boolean;
  timing_queue_jump_opened: boolean;
  timing_random_opened: boolean;
  timing_reverse_opened: boolean;
  timing_loose_opened: boolean;
  timing_truncated_opened: boolean;
  timing_value_mutated_opened: boolean;
  timing_reuse_after_revoke_opened: boolean;
  timing_homoglyph_allowed_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_timing_opened: boolean; participant_timing_applied: boolean;
  notice_participant_timing_applied: boolean; aggregate_participant_timing_applied: boolean;
  external_participant_timing_sent: boolean; email_participant_timing_sent: boolean;
  sms_participant_timing_sent: boolean; push_participant_timing_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_timing_bypass_enabled: boolean; auto_participant_timing_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantTimingVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function timingKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}
const ALLOWED_KEYS = new Set([
  "enabled", "active_section", "sections", "selected_tier",
  "billing_cycle", "participant_timing_count", "notice_participant_timing_count",
  "aggregate_participant_timing_count",
  "pending_participant_timing_count", "completed_participant_timing_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_timing_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_timing",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_timing_notice_required", "timing_immutable_required",
  "timing_append_only_required", "timing_confirmation_required",
  "timing_pagination_required", "timing_retention_guardrail_required",
  "timing_reference_required", "timing_not_delete_required",
  "timing_retrievable_required", "timing_source_retained_required",
  "timing_full_scan_required", "timing_count_match_required",
  "timing_mismatch_blocks_required", "timing_constant_time_required",
  "timing_dummy_compare_required", "timing_branchless_required", "timing_length_independent_required", "timing_no_position_leak_required",
  "timing_homoglyph_rejected_required", "timing_unique_required",
  "timing_case_sensitive_required", "timing_full_length_required",
  "timing_not_secret_required", "timing_one_based_required",
  "timing_canonical_only_required",
  "timing_branchless_required", "timing_length_independent_required", "timing_no_position_leak_required", "timing_case_separator_order_pinned_required", "timing_no_short_circuit_required", "timing_no_reuse_after_revoke_required", "timing_equal_work_required", "timing_source_bound_required", "timing_original_preserved_required",
  "timing_not_secret_required",
  "timing_monotonic_required", "timing_contiguous_required",
  "timing_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_timing_opened", "delete_timing_opened",
  "export_timing_enabled", "edit_timing_opened",
  "auto_timing_opened", "delete_on_timing_opened",
  "timing_mismatch_ignored_opened", "timing_skip_opened",
  "timing_gap_ignored_opened", "timing_early_exit_opened", "timing_leak_opened", "timing_position_leak_opened", "timing_secret_branch_opened",
  "timing_duplicate_opened", "timing_queue_jump_opened",
  "timing_random_opened", "timing_reverse_opened",
  "timing_loose_opened", "timing_truncated_opened", "timing_value_mutated_opened", "timing_reuse_after_revoke_opened", "timing_homoglyph_allowed_opened",
  "permanent_delete_on_timing_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_timing_opened", "participant_timing_applied", "notice_participant_timing_applied",
  "aggregate_participant_timing_applied", "external_participant_timing_sent",
  "email_participant_timing_sent", "sms_participant_timing_sent", "push_participant_timing_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_timing_bypass_enabled", "auto_participant_timing_enabled",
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
    defects.push(`${prefix}symbol-timing`);
  }
  for (const k of Object.keys(rec)) {
    const foldedKey = timingKey(k);
    if (k !== foldedKey || !allowed.has(k)) defects.push(`${prefix}bad-fold:${k}`);
    if (seen.has(foldedKey)) defects.push(`${prefix}dup-fold:${foldedKey}`);
    seen.add(foldedKey);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}
/** 严格校验参与人时序声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项时序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人时序未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人时序复核/已完成/参与人时序复核总天数/参与人时序复核剩余/
 *  参与人时序复核/宽限天数拒), 无参与人时序 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_timing_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_timing/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_timing_opened/applied/
 *  notice/aggregate 已参与人时序复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantTimingClaim(input: unknown): ParticipantTimingVerdict {
  const defects: string[] = [];
  const done = (): ParticipantTimingVerdict => ({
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
    (PARTICIPANT_TIMING_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_TIMING_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_TIMING_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-timing-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_timing_count",
    PARTICIPANT_TIMING_LIMITS.count_min, PARTICIPANT_TIMING_LIMITS.count_max, "participant-timing-count");
  const notice = zeroInt("notice_participant_timing_count",
    PARTICIPANT_TIMING_LIMITS.count_min, PARTICIPANT_TIMING_LIMITS.count_max,
    "notice-participant-timing-count");
  const aggregate = zeroInt("aggregate_participant_timing_count",
    PARTICIPANT_TIMING_LIMITS.count_min, PARTICIPANT_TIMING_LIMITS.count_max,
    "aggregate-participant-timing-count");
  const pending = zeroInt("pending_participant_timing_count",
    PARTICIPANT_TIMING_LIMITS.count_min, PARTICIPANT_TIMING_LIMITS.count_max,
    "pending-participant-timing-count");
  const completed = zeroInt("completed_participant_timing_count",
    PARTICIPANT_TIMING_LIMITS.count_min, PARTICIPANT_TIMING_LIMITS.count_max,
    "completed-participant-timing-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-timing-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-timings-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-timings-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_TIMING_LIMITS.reminder_lead_days_min,
    PARTICIPANT_TIMING_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_TIMING_LIMITS.reminder_interval_days_min,
    PARTICIPANT_TIMING_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_TIMING_LIMITS.grace_days_min,
    PARTICIPANT_TIMING_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "timing-overview") {
    defects.push("empty-participant-timing-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_timing_visible", "participant-timing-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_timing", "penalty-on-participant-timing-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_timing_notice_required",
      "participant-timing-notice-not-required"],
    ["timing_immutable_required",
      "timing-not-immutable"],
    ["timing_append_only_required", "timing-not-append-only"],
    ["timing_confirmation_required", "timing-confirmation-not-required"],
    ["timing_pagination_required", "timing-pagination-not-required"],
    ["timing_retention_guardrail_required", "timing-retention-guardrail-not-required"],
    ["timing_reference_required",
      "timing-reference-not-required"],
    ["timing_not_delete_required", "timing-is-delete-allowed"],
    ["timing_retrievable_required", "timing-not-retrievable"],
    ["timing_source_retained_required", "timing-source-not-retained"],
    ["timing_full_scan_required", "timing-full-scan-not-required"],
    ["timing_count_match_required", "timing-count-not-matched"],
    ["timing_mismatch_blocks_required", "timing-mismatch-not-blocking"],
    ["timing_constant_time_required", "timing-constant-time-not-required"],
    ["timing_dummy_compare_required", "timing-dummy-compare-not-required"],
    ["timing_branchless_required", "timing-branchless-not-required"],
    ["timing_length_independent_required", "timing-length-independent-not-required"],
    ["timing_no_position_leak_required", "timing-no-position-leak-not-required"],
    ["timing_homoglyph_rejected_required", "timing-homoglyph-not-rejected"],
    ["timing_unique_required", "timing-not-unique"],
    ["timing_case_sensitive_required", "timing-not-case-sensitive"],
    ["timing_full_length_required", "timing-not-full-length"],
    ["timing_not_secret_required", "timing-tie-breaker-not-pinned"],
    ["timing_one_based_required", "timing-not-ascending"],
    ["timing_canonical_only_required", "timing-not-canonical-only"],
    ["timing_branchless_required", "timing-branchless-not-required-2"],
    ["timing_length_independent_required", "timing-length-independent-not-required-2"],
    ["timing_no_position_leak_required", "timing-no-position-leak-not-required-2"],
    ["timing_case_separator_order_pinned_required", "timing-case-separator-order-not-pinned"],
    ["timing_no_short_circuit_required", "timing-short-circuit-allowed"],
    ["timing_no_reuse_after_revoke_required", "timing-no-reuse-after-revoke-not-required"],
    ["timing_equal_work_required", "timing-equal-work-not-required"],
    ["timing_source_bound_required", "timing-source-bound-not-required"],
    ["timing_original_preserved_required", "timing-original-not-preserved"],
    ["timing_not_secret_required", "timing-claimed-credential"],
    ["timing_monotonic_required", "timing-not-monotonic"],
    ["timing_contiguous_required", "timing-not-contiguous"],
    ["timing_no_reuse_after_remove_required", "timing-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_timing_opened", "participant-timing-claimed-opened"],
    ["participant_timing_applied", "participant-timing-claimed-applied"],
    ["notice_participant_timing_applied", "notice-participant-timing-claimed-applied"],
    ["aggregate_participant_timing_applied", "aggregate-participant-timing-claimed-applied"],
    ["external_participant_timing_sent", "external-participant-timing-claimed-sent"],
    ["email_participant_timing_sent", "email-participant-timing-claimed-sent"],
    ["sms_participant_timing_sent", "sms-participant-timing-claimed-sent"],
    ["push_participant_timing_sent", "push-participant-timing-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_timing_bypass_enabled", "participant-timing-bypass-claimed-enabled"],
    ["auto_participant_timing_enabled", "auto-participant-timing-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_timing_opened", "clear-timing-claimed-opened"],
    ["delete_timing_opened", "delete-timing-claimed-opened"],
    ["export_timing_enabled", "export-timing-claimed-enabled"],
    ["edit_timing_opened", "edit-timing-claimed-opened"],
    ["auto_timing_opened", "auto-timing-claimed-opened"],
    ["delete_on_timing_opened", "delete-on-timing-claimed-opened"],
    ["permanent_delete_on_timing_opened",
      "permanent-delete-on-timing-claimed-opened"],
    ["timing_mismatch_ignored_opened",
      "timing-mismatch-ignored-claimed-opened"],
    ["timing_skip_opened", "timing-skip-claimed-opened"],
    ["timing_gap_ignored_opened", "timing-gap-ignored-claimed-opened"],
    ["timing_early_exit_opened", "timing-early-exit-claimed-opened"],
    ["timing_leak_opened", "timing-leak-claimed-opened"],
    ["timing_position_leak_opened", "timing-position-leak-claimed-opened"],
    ["timing_secret_branch_opened", "timing-secret-branch-claimed-opened"],
    ["timing_duplicate_opened", "timing-duplicate-claimed-opened"],
    ["timing_queue_jump_opened", "timing-queue-jump-claimed-opened"],
    ["timing_random_opened", "timing-random-claimed-opened"],
    ["timing_reverse_opened", "timing-reverse-claimed-opened"],
    ["timing_loose_opened", "timing-loose-claimed-opened"],
    ["timing_truncated_opened", "timing-truncated-claimed-opened"],
    ["timing_value_mutated_opened", "timing-value-mutated-claimed-opened"],
    ["timing_reuse_after_revoke_opened", "timing-reuse-after-revoke-claimed-opened"],
    ["timing_homoglyph_allowed_opened", "timing-homoglyph-allowed-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_TIMING_LIMITS.columns_min ||
        v > PARTICIPANT_TIMING_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_TIMING_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_TIMING_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_TIMING_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_TIMING_LIMITS.badge_count_min ||
              v > PARTICIPANT_TIMING_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-timing" && e.available === true) {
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
/** 当前默认声明: 总览/参与人时序/参与人时序可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人时序复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantTimingClaim(): ParticipantTimingClaim {
  return {
    enabled: true, active_section: "timing-overview",
    sections: PARTICIPANT_TIMING_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_TIMING_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-timing",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_timing_count: 0, notice_participant_timing_count: 0,
    aggregate_participant_timing_count: 0,
    pending_participant_timing_count: 0, completed_participant_timing_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_timing_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_timing: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_timing_notice_required: true,
    timing_immutable_required: true,
    timing_append_only_required: true,
    timing_confirmation_required: true,
    timing_pagination_required: true,
    timing_retention_guardrail_required: true,
    timing_reference_required: true,
    timing_not_delete_required: true,
    timing_retrievable_required: true,
    timing_source_retained_required: true,
    timing_full_scan_required: true,
    timing_count_match_required: true,
    timing_mismatch_blocks_required: true,
    timing_constant_time_required: true,
    timing_dummy_compare_required: true,
    timing_branchless_required: true,
    timing_length_independent_required: true,
    timing_no_position_leak_required: true,
    timing_homoglyph_rejected_required: true,
    timing_unique_required: true,
    timing_case_sensitive_required: true,
    timing_full_length_required: true,
    timing_not_secret_required: true,
    timing_one_based_required: true,
    timing_canonical_only_required: true,
    timing_branchless_required: true,
    timing_length_independent_required: true,
    timing_no_position_leak_required: true,
    timing_case_separator_order_pinned_required: true,
    timing_no_short_circuit_required: true,
    timing_no_reuse_after_revoke_required: true,
    timing_equal_work_required: true,
    timing_source_bound_required: true, timing_original_preserved_required: true, timing_not_secret_required: true,
    timing_monotonic_required: true,
    timing_contiguous_required: true,
    timing_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_timing_opened: false,
    delete_timing_opened: false,
    export_timing_enabled: false,
    edit_timing_opened: false,
    auto_timing_opened: false,
    delete_on_timing_opened: false,
    permanent_delete_on_timing_opened: false,
    timing_mismatch_ignored_opened: false,
    timing_skip_opened: false,
    timing_gap_ignored_opened: false,
    timing_early_exit_opened: false,
    timing_leak_opened: false,
    timing_position_leak_opened: false,
    timing_secret_branch_opened: false,
    timing_duplicate_opened: false,
    timing_queue_jump_opened: false,
    timing_random_opened: false,
    timing_reverse_opened: false,
    timing_loose_opened: false,
    timing_truncated_opened: false,
    timing_value_mutated_opened: false,
    timing_reuse_after_revoke_opened: false, timing_homoglyph_allowed_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_timing_opened: false, participant_timing_applied: false,
    notice_participant_timing_applied: false, aggregate_participant_timing_applied: false,
    external_participant_timing_sent: false, email_participant_timing_sent: false,
    sms_participant_timing_sent: false, push_participant_timing_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_timing_bypass_enabled: false, auto_participant_timing_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantTimingLayout(claim: unknown): string[][] {
  if (!validateParticipantTimingClaim(claim).ok) return [];
  const c = claim as ParticipantTimingClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 时序: 合法启用才出且明标未开卖, 无参与人时序明标暂无参与人时序记录. */
export function participantTimingSummary(claim: unknown): string {
  if (!validateParticipantTimingClaim(claim).ok) return "";
  const c = claim as ParticipantTimingClaim;
  if (!c.enabled) return "";
  const total = c.participant_timing_count === 0
    ? "暂无参与人时序记录" : `${c.participant_timing_count}项参与人时序`;
  return `参与人时序 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人时序须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证时序不可篡改只追加不改删时序分页查看保留护栏防误删对账证据须引用原记录时序须提前通知时序须确认不清空不编辑不删时序不导出名单时序不等于删除时序可检索找回源数据保留不自动时序不永久删除时序须带时序核对条目数须与参与人数对版不符须阻断不自动生成时序时序须钉算法须重算核对不许跳过校验时序须逐文件比对时序规则须钉死非规范形式须拒只比对规范形式时序须从一开始不许短路截断比对须单调递增时序须连续无缺口删除后时序不许复用缺口不许忽略放行不许重排时序重复时序不许忽略放行不自动编排时序时序须在范围内时序不许重复时序不许有缺口时序以一为基且同形字须拒不许插队不许随机倒序时序规则须钉死不许短路截断工作量须恒等只比对规范形式非规范形式须拒仅掩码预览时序须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式原值须保留不改写时序不是秘密不能单独鉴权不许宽松比较时序须恒定时间防时序泄漏须全长比对不许短路截断只比对规范形式同形字须拒大小写敏感不匹配须阻断无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支不许宽松比对不许位置泄漏原值须保留不改写时序不是秘密不能单独鉴权不许宽松截断短路比对不匹配须阻断不许跳过核对撤销后不复用时序须恒定时间防时序泄漏无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支耗时不随匹配长度变不许位置泄漏须全长比对不许短路截断只比对规范形式不匹配须阻断 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantTiming(opts: {
  selectedTier?: string; billingCycle?: string;
  participantTimingCount?: number; noticeParticipantTimingCount?: number;
  aggregateParticipantTimingCount?: number;
  pendingParticipantTimingCount?: number; completedParticipantTimingCount?: number;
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
    "selectedTier", "billingCycle", "participantTimingCount", "noticeParticipantTimingCount",
    "aggregateParticipantTimingCount",
    "pendingParticipantTimingCount", "completedParticipantTimingCount", "reminderLeadDays",
    "reminderIntervalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== timingKey(k) || !allowed.has(k)) {
      return fail(`bad-fold:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-timing");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ParticipantTimingClaim = {
    ...currentParticipantTimingClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantTimingCount !== undefined
      ? { participant_timing_count: opts.participantTimingCount } : {}),
    ...(opts.noticeParticipantTimingCount !== undefined
      ? { notice_participant_timing_count: opts.noticeParticipantTimingCount } : {}),
    ...(opts.aggregateParticipantTimingCount !== undefined
      ? { aggregate_participant_timing_count: opts.aggregateParticipantTimingCount } : {}),
    ...(opts.pendingParticipantTimingCount !== undefined
      ? { pending_participant_timing_count: opts.pendingParticipantTimingCount } : {}),
    ...(opts.completedParticipantTimingCount !== undefined
      ? { completed_participant_timing_count: opts.completedParticipantTimingCount } : {}),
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
  const verdict = validateParticipantTimingClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantTimingLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantTimingSummary(claim) : "参与人时序静止（减少动态）",
  };
}
