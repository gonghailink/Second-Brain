// Cockpit participant-leak core — 参与人防泄漏层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人防泄漏复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-leak/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/泄漏核验/完整性/全量扫描/链条/锚点; 本核管参与人信息防泄漏本身(错误信息不泄漏存在性/日志须脱敏/缓存须隔离不跨参与人共享/仅掩码预览/泄漏规则须钉死/不许短路截断/工作量须恒等/只比对规范形式/非规范形式须拒仅掩码预览/泄漏须唯一/不匹配须阻断/大小写分隔符字段顺序须钉死/不许跳过核对/撤销后不复用/不许替代形式)(泄漏须从一开始/泄漏须唯一/泄漏须单调递增/泄漏须连续无缺口/删除后泄漏不许复用/缺口重排重复不许忽略放行/不自动编排泄漏须在范围内泄漏不许重复泄漏不许有缺口泄漏以一为基且同形字须拒不许插队不许随机倒序)(防泄漏总览/参与人防泄漏/防泄漏权限, 仅掩码预览泄漏不可篡改只追加不改删泄漏分页查看保留护栏须引用原记录泄漏不等于删除泄漏可检索找回源数据保留泄漏须带泄漏核对条目数须与参与人数对版不符须阻断不自动生成泄漏须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_LEAK_SECTION_IDS = [
  "leak-overview", "participant-leak", "leak-permission",
  "confirm-leak",
] as const;
export type ParticipantLeakSectionId = (typeof PARTICIPANT_LEAK_SECTION_IDS)[number];
export const PARTICIPANT_LEAK_SECTION_LABELS_ZH: Record<ParticipantLeakSectionId, string> = {
  "leak-overview": "防泄漏总览",
  "participant-leak": "参与人防泄漏",
  "leak-permission": "防泄漏权限",
  "confirm-leak": "确认防泄漏",
};
export const PARTICIPANT_LEAK_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_LEAK_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_LEAK_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantLeakSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantLeakClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantLeakSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_leak_count: number; notice_participant_leak_count: number;
  aggregate_participant_leak_count: number;
  pending_participant_leak_count: number; completed_participant_leak_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_leak_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_leak: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_leak_notice_required: boolean;
  leak_immutable_required: boolean;
  leak_append_only_required: boolean;
  leak_confirmation_required: boolean;
  leak_pagination_required: boolean;
  leak_retention_guardrail_required: boolean;
  leak_reference_required: boolean;
  leak_not_delete_required: boolean;
  leak_retrievable_required: boolean;
  leak_source_retained_required: boolean;
  leak_full_scan_required: boolean;
  leak_count_match_required: boolean;
  leak_mismatch_blocks_required: boolean;
  leak_constant_time_required: boolean;
  leak_dummy_compare_required: boolean;
  leak_branchless_required: boolean;
  leak_length_independent_required: boolean;
  leak_no_position_disclosure_required: boolean;
  leak_homoglyph_rejected_required: boolean;
  leak_unique_required: boolean;
  leak_case_sensitive_required: boolean;
  leak_full_length_required: boolean;
  leak_not_secret_required: boolean;
  leak_one_based_required: boolean;
  leak_canonical_only_required: boolean;
  leak_branchless_required: boolean;
  leak_length_independent_required: boolean;
  leak_no_position_disclosure_required: boolean;
  leak_case_separator_order_pinned_required: boolean;
  leak_no_short_circuit_required: boolean;
  leak_no_reuse_after_revoke_required: boolean;
  leak_equal_work_required: boolean;
  leak_source_bound_required: boolean;
  leak_original_preserved_required: boolean;
  leak_not_secret_required: boolean;
  leak_monotonic_required: boolean;
  leak_contiguous_required: boolean;
  leak_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_leak_opened: boolean;
  delete_leak_opened: boolean;
  export_leak_enabled: boolean;
  edit_leak_opened: boolean;
  auto_leak_opened: boolean;
  delete_on_leak_opened: boolean;
  permanent_delete_on_leak_opened: boolean;
  leak_mismatch_ignored_opened: boolean;
  leak_skip_opened: boolean;
  leak_gap_ignored_opened: boolean;
  leak_early_exit_opened: boolean;
  leak_disclosure_opened: boolean;
  leak_position_disclosure_opened: boolean;
  leak_secret_branch_opened: boolean;
  leak_duplicate_opened: boolean;
  leak_queue_jump_opened: boolean;
  leak_random_opened: boolean;
  leak_reverse_opened: boolean;
  leak_loose_opened: boolean;
  leak_truncated_opened: boolean;
  leak_value_mutated_opened: boolean;
  leak_reuse_after_revoke_opened: boolean;
  leak_homoglyph_allowed_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_leak_opened: boolean; participant_leak_applied: boolean;
  notice_participant_leak_applied: boolean; aggregate_participant_leak_applied: boolean;
  external_participant_leak_sent: boolean; email_participant_leak_sent: boolean;
  sms_participant_leak_sent: boolean; push_participant_leak_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_leak_bypass_enabled: boolean; auto_participant_leak_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantLeakVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function leakKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}
const ALLOWED_KEYS = new Set([
  "enabled", "active_section", "sections", "selected_tier",
  "billing_cycle", "participant_leak_count", "notice_participant_leak_count",
  "aggregate_participant_leak_count",
  "pending_participant_leak_count", "completed_participant_leak_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_leak_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_leak",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_leak_notice_required", "leak_immutable_required",
  "leak_append_only_required", "leak_confirmation_required",
  "leak_pagination_required", "leak_retention_guardrail_required",
  "leak_reference_required", "leak_not_delete_required",
  "leak_retrievable_required", "leak_source_retained_required",
  "leak_full_scan_required", "leak_count_match_required",
  "leak_mismatch_blocks_required", "leak_constant_time_required",
  "leak_dummy_compare_required", "leak_branchless_required", "leak_length_independent_required", "leak_no_position_disclosure_required",
  "leak_homoglyph_rejected_required", "leak_unique_required",
  "leak_case_sensitive_required", "leak_full_length_required",
  "leak_not_secret_required", "leak_one_based_required",
  "leak_canonical_only_required",
  "leak_branchless_required", "leak_length_independent_required", "leak_no_position_disclosure_required", "leak_case_separator_order_pinned_required", "leak_no_short_circuit_required", "leak_no_reuse_after_revoke_required", "leak_equal_work_required", "leak_source_bound_required", "leak_original_preserved_required",
  "leak_not_secret_required",
  "leak_monotonic_required", "leak_contiguous_required",
  "leak_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_leak_opened", "delete_leak_opened",
  "export_leak_enabled", "edit_leak_opened",
  "auto_leak_opened", "delete_on_leak_opened",
  "leak_mismatch_ignored_opened", "leak_skip_opened",
  "leak_gap_ignored_opened", "leak_early_exit_opened", "leak_disclosure_opened", "leak_position_disclosure_opened", "leak_secret_branch_opened",
  "leak_duplicate_opened", "leak_queue_jump_opened",
  "leak_random_opened", "leak_reverse_opened",
  "leak_loose_opened", "leak_truncated_opened", "leak_value_mutated_opened", "leak_reuse_after_revoke_opened", "leak_homoglyph_allowed_opened",
  "permanent_delete_on_leak_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_leak_opened", "participant_leak_applied", "notice_participant_leak_applied",
  "aggregate_participant_leak_applied", "external_participant_leak_sent",
  "email_participant_leak_sent", "sms_participant_leak_sent", "push_participant_leak_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_leak_bypass_enabled", "auto_participant_leak_enabled",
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
    defects.push(`${prefix}symbol-leak`);
  }
  for (const k of Object.keys(rec)) {
    const foldedKey = leakKey(k);
    if (k !== foldedKey || !allowed.has(k)) defects.push(`${prefix}bad-fold:${k}`);
    if (seen.has(foldedKey)) defects.push(`${prefix}dup-fold:${foldedKey}`);
    seen.add(foldedKey);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}
/** 严格校验参与人防泄漏声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项泄漏/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人防泄漏未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人防泄漏复核/已完成/参与人防泄漏复核总天数/参与人防泄漏复核剩余/
 *  参与人防泄漏复核/宽限天数拒), 无参与人防泄漏 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_leak_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_leak/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_leak_opened/applied/
 *  notice/aggregate 已参与人防泄漏复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantLeakClaim(input: unknown): ParticipantLeakVerdict {
  const defects: string[] = [];
  const done = (): ParticipantLeakVerdict => ({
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
    (PARTICIPANT_LEAK_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_LEAK_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_LEAK_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-leak-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_leak_count",
    PARTICIPANT_LEAK_LIMITS.count_min, PARTICIPANT_LEAK_LIMITS.count_max, "participant-leak-count");
  const notice = zeroInt("notice_participant_leak_count",
    PARTICIPANT_LEAK_LIMITS.count_min, PARTICIPANT_LEAK_LIMITS.count_max,
    "notice-participant-leak-count");
  const aggregate = zeroInt("aggregate_participant_leak_count",
    PARTICIPANT_LEAK_LIMITS.count_min, PARTICIPANT_LEAK_LIMITS.count_max,
    "aggregate-participant-leak-count");
  const pending = zeroInt("pending_participant_leak_count",
    PARTICIPANT_LEAK_LIMITS.count_min, PARTICIPANT_LEAK_LIMITS.count_max,
    "pending-participant-leak-count");
  const completed = zeroInt("completed_participant_leak_count",
    PARTICIPANT_LEAK_LIMITS.count_min, PARTICIPANT_LEAK_LIMITS.count_max,
    "completed-participant-leak-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-leak-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-leaks-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-leaks-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_LEAK_LIMITS.reminder_lead_days_min,
    PARTICIPANT_LEAK_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_LEAK_LIMITS.reminder_interval_days_min,
    PARTICIPANT_LEAK_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_LEAK_LIMITS.grace_days_min,
    PARTICIPANT_LEAK_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "leak-overview") {
    defects.push("empty-participant-leak-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_leak_visible", "participant-leak-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_leak", "penalty-on-participant-leak-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_leak_notice_required",
      "participant-leak-notice-not-required"],
    ["leak_immutable_required",
      "leak-not-immutable"],
    ["leak_append_only_required", "leak-not-append-only"],
    ["leak_confirmation_required", "leak-confirmation-not-required"],
    ["leak_pagination_required", "leak-pagination-not-required"],
    ["leak_retention_guardrail_required", "leak-retention-guardrail-not-required"],
    ["leak_reference_required",
      "leak-reference-not-required"],
    ["leak_not_delete_required", "leak-is-delete-allowed"],
    ["leak_retrievable_required", "leak-not-retrievable"],
    ["leak_source_retained_required", "leak-source-not-retained"],
    ["leak_full_scan_required", "leak-full-scan-not-required"],
    ["leak_count_match_required", "leak-count-not-matched"],
    ["leak_mismatch_blocks_required", "leak-mismatch-not-blocking"],
    ["leak_constant_time_required", "leak-constant-time-not-required"],
    ["leak_dummy_compare_required", "leak-dummy-compare-not-required"],
    ["leak_branchless_required", "leak-branchless-not-required"],
    ["leak_length_independent_required", "leak-length-independent-not-required"],
    ["leak_no_position_disclosure_required", "leak-no-position-leak-not-required"],
    ["leak_homoglyph_rejected_required", "leak-homoglyph-not-rejected"],
    ["leak_unique_required", "leak-not-unique"],
    ["leak_case_sensitive_required", "leak-not-case-sensitive"],
    ["leak_full_length_required", "leak-not-full-length"],
    ["leak_not_secret_required", "leak-tie-breaker-not-pinned"],
    ["leak_one_based_required", "leak-not-ascending"],
    ["leak_canonical_only_required", "leak-not-canonical-only"],
    ["leak_branchless_required", "leak-branchless-not-required-2"],
    ["leak_length_independent_required", "leak-length-independent-not-required-2"],
    ["leak_no_position_disclosure_required", "leak-no-position-leak-not-required-2"],
    ["leak_case_separator_order_pinned_required", "leak-case-separator-order-not-pinned"],
    ["leak_no_short_circuit_required", "leak-short-circuit-allowed"],
    ["leak_no_reuse_after_revoke_required", "leak-no-reuse-after-revoke-not-required"],
    ["leak_equal_work_required", "leak-equal-work-not-required"],
    ["leak_source_bound_required", "leak-source-bound-not-required"],
    ["leak_original_preserved_required", "leak-original-not-preserved"],
    ["leak_not_secret_required", "leak-claimed-credential"],
    ["leak_monotonic_required", "leak-not-monotonic"],
    ["leak_contiguous_required", "leak-not-contiguous"],
    ["leak_no_reuse_after_remove_required", "leak-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_leak_opened", "participant-leak-claimed-opened"],
    ["participant_leak_applied", "participant-leak-claimed-applied"],
    ["notice_participant_leak_applied", "notice-participant-leak-claimed-applied"],
    ["aggregate_participant_leak_applied", "aggregate-participant-leak-claimed-applied"],
    ["external_participant_leak_sent", "external-participant-leak-claimed-sent"],
    ["email_participant_leak_sent", "email-participant-leak-claimed-sent"],
    ["sms_participant_leak_sent", "sms-participant-leak-claimed-sent"],
    ["push_participant_leak_sent", "push-participant-leak-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_leak_bypass_enabled", "participant-leak-bypass-claimed-enabled"],
    ["auto_participant_leak_enabled", "auto-participant-leak-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_leak_opened", "clear-leak-claimed-opened"],
    ["delete_leak_opened", "delete-leak-claimed-opened"],
    ["export_leak_enabled", "export-leak-claimed-enabled"],
    ["edit_leak_opened", "edit-leak-claimed-opened"],
    ["auto_leak_opened", "auto-leak-claimed-opened"],
    ["delete_on_leak_opened", "delete-on-leak-claimed-opened"],
    ["permanent_delete_on_leak_opened",
      "permanent-delete-on-leak-claimed-opened"],
    ["leak_mismatch_ignored_opened",
      "leak-mismatch-ignored-claimed-opened"],
    ["leak_skip_opened", "leak-skip-claimed-opened"],
    ["leak_gap_ignored_opened", "leak-gap-ignored-claimed-opened"],
    ["leak_early_exit_opened", "leak-early-exit-claimed-opened"],
    ["leak_disclosure_opened", "leak-leak-claimed-opened"],
    ["leak_position_disclosure_opened", "leak-position-leak-claimed-opened"],
    ["leak_secret_branch_opened", "leak-secret-branch-claimed-opened"],
    ["leak_duplicate_opened", "leak-duplicate-claimed-opened"],
    ["leak_queue_jump_opened", "leak-queue-jump-claimed-opened"],
    ["leak_random_opened", "leak-random-claimed-opened"],
    ["leak_reverse_opened", "leak-reverse-claimed-opened"],
    ["leak_loose_opened", "leak-loose-claimed-opened"],
    ["leak_truncated_opened", "leak-truncated-claimed-opened"],
    ["leak_value_mutated_opened", "leak-value-mutated-claimed-opened"],
    ["leak_reuse_after_revoke_opened", "leak-reuse-after-revoke-claimed-opened"],
    ["leak_homoglyph_allowed_opened", "leak-homoglyph-allowed-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_LEAK_LIMITS.columns_min ||
        v > PARTICIPANT_LEAK_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_LEAK_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_LEAK_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_LEAK_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_LEAK_LIMITS.badge_count_min ||
              v > PARTICIPANT_LEAK_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-leak" && e.available === true) {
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
/** 当前默认声明: 总览/参与人防泄漏/参与人防泄漏可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人防泄漏复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantLeakClaim(): ParticipantLeakClaim {
  return {
    enabled: true, active_section: "leak-overview",
    sections: PARTICIPANT_LEAK_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_LEAK_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-leak",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_leak_count: 0, notice_participant_leak_count: 0,
    aggregate_participant_leak_count: 0,
    pending_participant_leak_count: 0, completed_participant_leak_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_leak_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_leak: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_leak_notice_required: true,
    leak_immutable_required: true,
    leak_append_only_required: true,
    leak_confirmation_required: true,
    leak_pagination_required: true,
    leak_retention_guardrail_required: true,
    leak_reference_required: true,
    leak_not_delete_required: true,
    leak_retrievable_required: true,
    leak_source_retained_required: true,
    leak_full_scan_required: true,
    leak_count_match_required: true,
    leak_mismatch_blocks_required: true,
    leak_constant_time_required: true,
    leak_dummy_compare_required: true,
    leak_branchless_required: true,
    leak_length_independent_required: true,
    leak_no_position_disclosure_required: true,
    leak_homoglyph_rejected_required: true,
    leak_unique_required: true,
    leak_case_sensitive_required: true,
    leak_full_length_required: true,
    leak_not_secret_required: true,
    leak_one_based_required: true,
    leak_canonical_only_required: true,
    leak_branchless_required: true,
    leak_length_independent_required: true,
    leak_no_position_disclosure_required: true,
    leak_case_separator_order_pinned_required: true,
    leak_no_short_circuit_required: true,
    leak_no_reuse_after_revoke_required: true,
    leak_equal_work_required: true,
    leak_source_bound_required: true, leak_original_preserved_required: true, leak_not_secret_required: true,
    leak_monotonic_required: true,
    leak_contiguous_required: true,
    leak_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_leak_opened: false,
    delete_leak_opened: false,
    export_leak_enabled: false,
    edit_leak_opened: false,
    auto_leak_opened: false,
    delete_on_leak_opened: false,
    permanent_delete_on_leak_opened: false,
    leak_mismatch_ignored_opened: false,
    leak_skip_opened: false,
    leak_gap_ignored_opened: false,
    leak_early_exit_opened: false,
    leak_disclosure_opened: false,
    leak_position_disclosure_opened: false,
    leak_secret_branch_opened: false,
    leak_duplicate_opened: false,
    leak_queue_jump_opened: false,
    leak_random_opened: false,
    leak_reverse_opened: false,
    leak_loose_opened: false,
    leak_truncated_opened: false,
    leak_value_mutated_opened: false,
    leak_reuse_after_revoke_opened: false, leak_homoglyph_allowed_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_leak_opened: false, participant_leak_applied: false,
    notice_participant_leak_applied: false, aggregate_participant_leak_applied: false,
    external_participant_leak_sent: false, email_participant_leak_sent: false,
    sms_participant_leak_sent: false, push_participant_leak_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_leak_bypass_enabled: false, auto_participant_leak_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantLeakLayout(claim: unknown): string[][] {
  if (!validateParticipantLeakClaim(claim).ok) return [];
  const c = claim as ParticipantLeakClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 泄漏: 合法启用才出且明标未开卖, 无参与人防泄漏明标暂无参与人防泄漏记录. */
export function participantLeakSummary(claim: unknown): string {
  if (!validateParticipantLeakClaim(claim).ok) return "";
  const c = claim as ParticipantLeakClaim;
  if (!c.enabled) return "";
  const total = c.participant_leak_count === 0
    ? "暂无参与人防泄漏记录" : `${c.participant_leak_count}项参与人防泄漏`;
  return `参与人防泄漏 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人防泄漏须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证泄漏不可篡改只追加不改删泄漏分页查看保留护栏防误删对账证据须引用原记录泄漏须提前通知泄漏须确认不清空不编辑不删泄漏不导出名单泄漏不等于删除泄漏可检索找回源数据保留不自动泄漏不永久删除泄漏须带泄漏核对条目数须与参与人数对版不符须阻断不自动生成泄漏须钉算法须重算核对不许跳过校验泄漏须逐文件比对泄漏规则须钉死非规范形式须拒只比对规范形式泄漏须从一开始不许短路截断比对须单调递增泄漏须连续无缺口删除后泄漏不许复用缺口不许忽略放行不许重排泄漏重复泄漏不许忽略放行不自动编排泄漏须在范围内泄漏不许重复泄漏不许有缺口泄漏以一为基且同形字须拒不许插队不许随机倒序泄漏规则须钉死不许短路截断工作量须恒等只比对规范形式非规范形式须拒仅掩码预览泄漏须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式原值须保留不改写泄漏不是秘密不能单独鉴权不许宽松比较泄漏须恒定时间防泄漏须全长比对不许短路截断只比对规范形式同形字须拒大小写敏感不匹配须阻断无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支不许宽松比对不许位置泄漏原值须保留不改写泄漏不是秘密不能单独鉴权不许宽松截断短路比对不匹配须阻断不许跳过核对撤销后不复用泄漏须恒定时间防泄漏无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支耗时不随匹配长度变不许位置泄漏须全长比对不许短路截断只比对规范形式不匹配须阻断错误信息不泄漏存在性日志须脱敏缓存须隔离不跨参与人共享 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantLeak(opts: {
  selectedTier?: string; billingCycle?: string;
  participantLeakCount?: number; noticeParticipantLeakCount?: number;
  aggregateParticipantLeakCount?: number;
  pendingParticipantLeakCount?: number; completedParticipantLeakCount?: number;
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
    "selectedTier", "billingCycle", "participantLeakCount", "noticeParticipantLeakCount",
    "aggregateParticipantLeakCount",
    "pendingParticipantLeakCount", "completedParticipantLeakCount", "reminderLeadDays",
    "reminderIntervalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== leakKey(k) || !allowed.has(k)) {
      return fail(`bad-fold:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-leak");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ParticipantLeakClaim = {
    ...currentParticipantLeakClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantLeakCount !== undefined
      ? { participant_leak_count: opts.participantLeakCount } : {}),
    ...(opts.noticeParticipantLeakCount !== undefined
      ? { notice_participant_leak_count: opts.noticeParticipantLeakCount } : {}),
    ...(opts.aggregateParticipantLeakCount !== undefined
      ? { aggregate_participant_leak_count: opts.aggregateParticipantLeakCount } : {}),
    ...(opts.pendingParticipantLeakCount !== undefined
      ? { pending_participant_leak_count: opts.pendingParticipantLeakCount } : {}),
    ...(opts.completedParticipantLeakCount !== undefined
      ? { completed_participant_leak_count: opts.completedParticipantLeakCount } : {}),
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
  const verdict = validateParticipantLeakClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantLeakLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantLeakSummary(claim) : "参与人防泄漏静止（减少动态）",
  };
}
