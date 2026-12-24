// Cockpit participant-canonical core — 参与人规范形式层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人规范形式复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-canonical/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/规范形式核验/完整性/全量扫描/链条/锚点; 本核管参与人规范形式本身(规范化规则须钉死/唯一规范形式/规范化须幂等/比较只认规范形式/非规范形式须拒仅掩码预览/规范形式须唯一/不匹配须阻断/大小写分隔符字段顺序须钉死/不许跳过核对/撤销后不复用/不许替代形式)(规范形式须从一开始/规范形式须唯一/规范形式须单调递增/规范形式须连续无缺口/删除后规范形式不许复用/缺口重排重复不许忽略放行/不自动编排规范形式规范形式须在范围内规范形式不许重复规范形式不许有缺口规范形式以一为基且须精确不许插队不许随机倒序)(规范形式总览/参与人规范形式/规范形式权限, 仅掩码预览规范形式不可篡改只追加不改删规范形式分页查看保留护栏须引用原记录规范形式不等于删除规范形式可检索找回源数据保留规范形式须带规范形式核对条目数须与参与人数对版不符须阻断不自动生成规范形式规范形式须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_CANONICAL_SECTION_IDS = [
  "canonical-overview", "participant-canonical", "canonical-permission",
  "confirm-canonical",
] as const;
export type ParticipantCanonicalSectionId = (typeof PARTICIPANT_CANONICAL_SECTION_IDS)[number];
export const PARTICIPANT_CANONICAL_SECTION_LABELS_ZH: Record<ParticipantCanonicalSectionId, string> = {
  "canonical-overview": "规范形式总览",
  "participant-canonical": "参与人规范形式",
  "canonical-permission": "规范形式权限",
  "confirm-canonical": "确认规范形式",
};
export const PARTICIPANT_CANONICAL_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_CANONICAL_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_CANONICAL_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantCanonicalSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantCanonicalClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantCanonicalSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_canonical_count: number; notice_participant_canonical_count: number;
  aggregate_participant_canonical_count: number;
  pending_participant_canonical_count: number; completed_participant_canonical_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_canonical_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_canonical: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_canonical_notice_required: boolean;
  canonical_immutable_required: boolean;
  canonical_append_only_required: boolean;
  canonical_confirmation_required: boolean;
  canonical_pagination_required: boolean;
  canonical_retention_guardrail_required: boolean;
  canonical_reference_required: boolean;
  canonical_not_delete_required: boolean;
  canonical_retrievable_required: boolean;
  canonical_source_retained_required: boolean;
  canonical_compare_required: boolean;
  canonical_count_match_required: boolean;
  canonical_mismatch_blocks_required: boolean;
  canonical_normalization_pinned_required: boolean;
  canonical_comparison_required: boolean;
  canonical_noncanonical_rejected_required: boolean;
  canonical_start_one_required: boolean;
  canonical_unique_required: boolean;
  canonical_within_range_required: boolean;
  canonical_no_duplicate_required: boolean;
  canonical_no_gap_required: boolean;
  canonical_one_based_required: boolean;
  canonical_exact_required: boolean;
  canonical_noncanonical_rejected_required: boolean;
  canonical_case_separator_order_pinned_required: boolean;
  canonical_single_form_required: boolean;
  canonical_no_reuse_after_revoke_required: boolean;
  canonical_idempotent_required: boolean;
  canonical_source_bound_required: boolean;
  canonical_original_preserved_required: boolean;
  canonical_not_secret_required: boolean;
  canonical_monotonic_required: boolean;
  canonical_contiguous_required: boolean;
  canonical_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_canonical_opened: boolean;
  delete_canonical_opened: boolean;
  export_canonical_enabled: boolean;
  edit_canonical_opened: boolean;
  auto_canonical_opened: boolean;
  delete_on_canonical_opened: boolean;
  permanent_delete_on_canonical_opened: boolean;
  canonical_mismatch_ignored_opened: boolean;
  canonical_skip_opened: boolean;
  canonical_gap_ignored_opened: boolean;
  canonical_recanonical_opened: boolean;
  canonical_duplicate_opened: boolean;
  canonical_queue_jump_opened: boolean;
  canonical_random_opened: boolean;
  canonical_reverse_opened: boolean;
  canonical_loose_compare_opened: boolean;
  canonical_noncanonical_allowed_opened: boolean;
  canonical_value_mutated_opened: boolean;
  canonical_reuse_after_revoke_opened: boolean;
  canonical_case_insensitive_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_canonical_opened: boolean; participant_canonical_applied: boolean;
  notice_participant_canonical_applied: boolean; aggregate_participant_canonical_applied: boolean;
  external_participant_canonical_sent: boolean; email_participant_canonical_sent: boolean;
  sms_participant_canonical_sent: boolean; push_participant_canonical_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_canonical_bypass_enabled: boolean; auto_participant_canonical_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantCanonicalVerdict {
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
  "billing_cycle", "participant_canonical_count", "notice_participant_canonical_count",
  "aggregate_participant_canonical_count",
  "pending_participant_canonical_count", "completed_participant_canonical_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_canonical_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_canonical",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_canonical_notice_required", "canonical_immutable_required",
  "canonical_append_only_required", "canonical_confirmation_required",
  "canonical_pagination_required", "canonical_retention_guardrail_required",
  "canonical_reference_required", "canonical_not_delete_required",
  "canonical_retrievable_required", "canonical_source_retained_required",
  "canonical_compare_required", "canonical_count_match_required",
  "canonical_mismatch_blocks_required", "canonical_normalization_pinned_required",
  "canonical_comparison_required", "canonical_noncanonical_rejected_required",
  "canonical_start_one_required", "canonical_unique_required",
  "canonical_within_range_required", "canonical_no_duplicate_required",
  "canonical_no_gap_required", "canonical_one_based_required",
  "canonical_exact_required",
  "canonical_noncanonical_rejected_required", "canonical_case_separator_order_pinned_required", "canonical_single_form_required", "canonical_no_reuse_after_revoke_required", "canonical_idempotent_required", "canonical_source_bound_required", "canonical_original_preserved_required",
  "canonical_not_secret_required",
  "canonical_monotonic_required", "canonical_contiguous_required",
  "canonical_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_canonical_opened", "delete_canonical_opened",
  "export_canonical_enabled", "edit_canonical_opened",
  "auto_canonical_opened", "delete_on_canonical_opened",
  "canonical_mismatch_ignored_opened", "canonical_skip_opened",
  "canonical_gap_ignored_opened", "canonical_recanonical_opened",
  "canonical_duplicate_opened", "canonical_queue_jump_opened",
  "canonical_random_opened", "canonical_reverse_opened",
  "canonical_loose_compare_opened", "canonical_noncanonical_allowed_opened", "canonical_value_mutated_opened", "canonical_reuse_after_revoke_opened", "canonical_case_insensitive_opened",
  "permanent_delete_on_canonical_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_canonical_opened", "participant_canonical_applied", "notice_participant_canonical_applied",
  "aggregate_participant_canonical_applied", "external_participant_canonical_sent",
  "email_participant_canonical_sent", "sms_participant_canonical_sent", "push_participant_canonical_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_canonical_bypass_enabled", "auto_participant_canonical_enabled",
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
    defects.push(`${prefix}symbol-canonical`);
  }
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-canonical:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-canonical:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}
/** 严格校验参与人规范形式声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项规范形式/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人规范形式未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人规范形式复核/已完成/参与人规范形式复核总天数/参与人规范形式复核剩余/
 *  参与人规范形式复核/宽限天数拒), 无参与人规范形式 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_canonical_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_canonical/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_canonical_opened/applied/
 *  notice/aggregate 已参与人规范形式复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantCanonicalClaim(input: unknown): ParticipantCanonicalVerdict {
  const defects: string[] = [];
  const done = (): ParticipantCanonicalVerdict => ({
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
    (PARTICIPANT_CANONICAL_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_CANONICAL_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_CANONICAL_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-canonical-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_canonical_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max, "participant-canonical-count");
  const notice = zeroInt("notice_participant_canonical_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max,
    "notice-participant-canonical-count");
  const aggregate = zeroInt("aggregate_participant_canonical_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max,
    "aggregate-participant-canonical-count");
  const pending = zeroInt("pending_participant_canonical_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max,
    "pending-participant-canonical-count");
  const completed = zeroInt("completed_participant_canonical_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max,
    "completed-participant-canonical-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-canonical-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-canonicals-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-canonicals-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_CANONICAL_LIMITS.reminder_lead_days_min,
    PARTICIPANT_CANONICAL_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_CANONICAL_LIMITS.reminder_interval_days_min,
    PARTICIPANT_CANONICAL_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_CANONICAL_LIMITS.grace_days_min,
    PARTICIPANT_CANONICAL_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "canonical-overview") {
    defects.push("empty-participant-canonical-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_canonical_visible", "participant-canonical-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_canonical", "penalty-on-participant-canonical-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_canonical_notice_required",
      "participant-canonical-notice-not-required"],
    ["canonical_immutable_required",
      "canonical-not-immutable"],
    ["canonical_append_only_required", "canonical-not-append-only"],
    ["canonical_confirmation_required", "canonical-confirmation-not-required"],
    ["canonical_pagination_required", "canonical-pagination-not-required"],
    ["canonical_retention_guardrail_required", "canonical-retention-guardrail-not-required"],
    ["canonical_reference_required",
      "canonical-reference-not-required"],
    ["canonical_not_delete_required", "canonical-is-delete-allowed"],
    ["canonical_retrievable_required", "canonical-not-retrievable"],
    ["canonical_source_retained_required", "canonical-source-not-retained"],
    ["canonical_compare_required", "canonical-compare-not-required"],
    ["canonical_count_match_required", "canonical-count-not-matched"],
    ["canonical_mismatch_blocks_required", "canonical-mismatch-not-blocking"],
    ["canonical_normalization_pinned_required", "canonical-algorithm-not-pinned"],
    ["canonical_comparison_required", "canonical-recompute-not-required"],
    ["canonical_noncanonical_rejected_required", "canonical-value-claimed-shown"],
    ["canonical_start_one_required", "canonical-not-start-one"],
    ["canonical_unique_required", "canonical-not-unique"],
    ["canonical_within_range_required", "canonical-not-stable"],
    ["canonical_no_duplicate_required", "canonical-not-total"],
    ["canonical_no_gap_required", "canonical-tie-breaker-not-pinned"],
    ["canonical_one_based_required", "canonical-not-ascending"],
    ["canonical_exact_required", "canonical-not-deterministic"],
    ["canonical_noncanonical_rejected_required", "canonical-value-not-shown-not-required"],
    ["canonical_case_separator_order_pinned_required", "canonical-collision-not-ignored-not-required"],
    ["canonical_single_form_required", "canonical-length-not-pinned"],
    ["canonical_no_reuse_after_revoke_required", "canonical-no-reuse-after-revoke-not-required"],
    ["canonical_idempotent_required", "canonical-full-length-not-required"],
    ["canonical_source_bound_required", "canonical-source-bound-not-required"],
    ["canonical_original_preserved_required", "canonical-input-not-canonical"],
    ["canonical_not_secret_required", "canonical-claimed-credential"],
    ["canonical_monotonic_required", "canonical-not-monotonic"],
    ["canonical_contiguous_required", "canonical-not-contiguous"],
    ["canonical_no_reuse_after_remove_required", "canonical-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_canonical_opened", "participant-canonical-claimed-opened"],
    ["participant_canonical_applied", "participant-canonical-claimed-applied"],
    ["notice_participant_canonical_applied", "notice-participant-canonical-claimed-applied"],
    ["aggregate_participant_canonical_applied", "aggregate-participant-canonical-claimed-applied"],
    ["external_participant_canonical_sent", "external-participant-canonical-claimed-sent"],
    ["email_participant_canonical_sent", "email-participant-canonical-claimed-sent"],
    ["sms_participant_canonical_sent", "sms-participant-canonical-claimed-sent"],
    ["push_participant_canonical_sent", "push-participant-canonical-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_canonical_bypass_enabled", "participant-canonical-bypass-claimed-enabled"],
    ["auto_participant_canonical_enabled", "auto-participant-canonical-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_canonical_opened", "clear-canonical-claimed-opened"],
    ["delete_canonical_opened", "delete-canonical-claimed-opened"],
    ["export_canonical_enabled", "export-canonical-claimed-enabled"],
    ["edit_canonical_opened", "edit-canonical-claimed-opened"],
    ["auto_canonical_opened", "auto-canonical-claimed-opened"],
    ["delete_on_canonical_opened", "delete-on-canonical-claimed-opened"],
    ["permanent_delete_on_canonical_opened",
      "permanent-delete-on-canonical-claimed-opened"],
    ["canonical_mismatch_ignored_opened",
      "canonical-mismatch-ignored-claimed-opened"],
    ["canonical_skip_opened", "canonical-skip-claimed-opened"],
    ["canonical_gap_ignored_opened", "canonical-gap-ignored-claimed-opened"],
    ["canonical_recanonical_opened", "canonical-recanonical-claimed-opened"],
    ["canonical_duplicate_opened", "canonical-duplicate-claimed-opened"],
    ["canonical_queue_jump_opened", "canonical-queue-jump-claimed-opened"],
    ["canonical_random_opened", "canonical-random-claimed-opened"],
    ["canonical_reverse_opened", "canonical-reverse-claimed-opened"],
    ["canonical_loose_compare_opened", "canonical-collision-ignored-claimed-opened"],
    ["canonical_noncanonical_allowed_opened", "canonical-value-export-claimed-opened"],
    ["canonical_value_mutated_opened", "canonical-truncated-compare-claimed-opened"],
    ["canonical_reuse_after_revoke_opened", "canonical-reuse-after-revoke-claimed-opened"],
    ["canonical_case_insensitive_opened", "canonical-as-credential-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_CANONICAL_LIMITS.columns_min ||
        v > PARTICIPANT_CANONICAL_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_CANONICAL_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_CANONICAL_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_CANONICAL_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_CANONICAL_LIMITS.badge_count_min ||
              v > PARTICIPANT_CANONICAL_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-canonical" && e.available === true) {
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
/** 当前默认声明: 总览/参与人规范形式/参与人规范形式可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人规范形式复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantCanonicalClaim(): ParticipantCanonicalClaim {
  return {
    enabled: true, active_section: "canonical-overview",
    sections: PARTICIPANT_CANONICAL_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_CANONICAL_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-canonical",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_canonical_count: 0, notice_participant_canonical_count: 0,
    aggregate_participant_canonical_count: 0,
    pending_participant_canonical_count: 0, completed_participant_canonical_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_canonical_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_canonical: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_canonical_notice_required: true,
    canonical_immutable_required: true,
    canonical_append_only_required: true,
    canonical_confirmation_required: true,
    canonical_pagination_required: true,
    canonical_retention_guardrail_required: true,
    canonical_reference_required: true,
    canonical_not_delete_required: true,
    canonical_retrievable_required: true,
    canonical_source_retained_required: true,
    canonical_compare_required: true,
    canonical_count_match_required: true,
    canonical_mismatch_blocks_required: true,
    canonical_normalization_pinned_required: true,
    canonical_comparison_required: true,
    canonical_noncanonical_rejected_required: true,
    canonical_start_one_required: true,
    canonical_unique_required: true,
    canonical_within_range_required: true,
    canonical_no_duplicate_required: true,
    canonical_no_gap_required: true,
    canonical_one_based_required: true,
    canonical_exact_required: true,
    canonical_noncanonical_rejected_required: true,
    canonical_case_separator_order_pinned_required: true,
    canonical_single_form_required: true,
    canonical_no_reuse_after_revoke_required: true,
    canonical_idempotent_required: true,
    canonical_source_bound_required: true, canonical_original_preserved_required: true, canonical_not_secret_required: true,
    canonical_monotonic_required: true,
    canonical_contiguous_required: true,
    canonical_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_canonical_opened: false,
    delete_canonical_opened: false,
    export_canonical_enabled: false,
    edit_canonical_opened: false,
    auto_canonical_opened: false,
    delete_on_canonical_opened: false,
    permanent_delete_on_canonical_opened: false,
    canonical_mismatch_ignored_opened: false,
    canonical_skip_opened: false,
    canonical_gap_ignored_opened: false,
    canonical_recanonical_opened: false,
    canonical_duplicate_opened: false,
    canonical_queue_jump_opened: false,
    canonical_random_opened: false,
    canonical_reverse_opened: false,
    canonical_loose_compare_opened: false,
    canonical_noncanonical_allowed_opened: false,
    canonical_value_mutated_opened: false,
    canonical_reuse_after_revoke_opened: false, canonical_case_insensitive_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_canonical_opened: false, participant_canonical_applied: false,
    notice_participant_canonical_applied: false, aggregate_participant_canonical_applied: false,
    external_participant_canonical_sent: false, email_participant_canonical_sent: false,
    sms_participant_canonical_sent: false, push_participant_canonical_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_canonical_bypass_enabled: false, auto_participant_canonical_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantCanonicalLayout(claim: unknown): string[][] {
  if (!validateParticipantCanonicalClaim(claim).ok) return [];
  const c = claim as ParticipantCanonicalClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 规范形式: 合法启用才出且明标未开卖, 无参与人规范形式明标暂无参与人规范形式记录. */
export function participantCanonicalSummary(claim: unknown): string {
  if (!validateParticipantCanonicalClaim(claim).ok) return "";
  const c = claim as ParticipantCanonicalClaim;
  if (!c.enabled) return "";
  const total = c.participant_canonical_count === 0
    ? "暂无参与人规范形式记录" : `${c.participant_canonical_count}项参与人规范形式`;
  return `参与人规范形式 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人规范形式须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证规范形式不可篡改只追加不改删规范形式分页查看保留护栏防误删对账证据须引用原记录规范形式须提前通知规范形式须确认不清空不编辑不删规范形式不导出名单规范形式不等于删除规范形式可检索找回源数据保留不自动规范形式不永久删除规范形式须带规范形式核对条目数须与参与人数对版不符须阻断不自动生成规范形式规范形式须钉算法须重算核对不许跳过校验规范形式须逐文件比对规范化规则须钉死非规范形式须拒比较只认规范形式规范形式须从一开始规范形式须唯一规范形式须单调递增规范形式须连续无缺口删除后规范形式不许复用缺口不许忽略放行不许重排规范形式重复规范形式不许忽略放行不自动编排规范形式规范形式须在范围内规范形式不许重复规范形式不许有缺口规范形式以一为基且须精确不许插队不许随机倒序规范化规则须钉死唯一规范形式规范化须幂等比较只认规范形式非规范形式须拒仅掩码预览规范形式须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式原值须保留不改写规范形式不是秘密不能单独鉴权不许宽松比较 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantCanonical(opts: {
  selectedTier?: string; billingCycle?: string;
  participantCanonicalCount?: number; noticeParticipantCanonicalCount?: number;
  aggregateParticipantCanonicalCount?: number;
  pendingParticipantCanonicalCount?: number; completedParticipantCanonicalCount?: number;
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
    "selectedTier", "billingCycle", "participantCanonicalCount", "noticeParticipantCanonicalCount",
    "aggregateParticipantCanonicalCount",
    "pendingParticipantCanonicalCount", "completedParticipantCanonicalCount", "reminderLeadDays",
    "reminderIntervalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-canonical:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-canonical");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ParticipantCanonicalClaim = {
    ...currentParticipantCanonicalClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantCanonicalCount !== undefined
      ? { participant_canonical_count: opts.participantCanonicalCount } : {}),
    ...(opts.noticeParticipantCanonicalCount !== undefined
      ? { notice_participant_canonical_count: opts.noticeParticipantCanonicalCount } : {}),
    ...(opts.aggregateParticipantCanonicalCount !== undefined
      ? { aggregate_participant_canonical_count: opts.aggregateParticipantCanonicalCount } : {}),
    ...(opts.pendingParticipantCanonicalCount !== undefined
      ? { pending_participant_canonical_count: opts.pendingParticipantCanonicalCount } : {}),
    ...(opts.completedParticipantCanonicalCount !== undefined
      ? { completed_participant_canonical_count: opts.completedParticipantCanonicalCount } : {}),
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
  const verdict = validateParticipantCanonicalClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantCanonicalLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantCanonicalSummary(claim) : "参与人规范形式静止（减少动态）",
  };
}
