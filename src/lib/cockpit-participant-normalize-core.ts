// Cockpit participant-normalize core — 参与人规范化层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人规范化复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-normalize/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/规范化核验/完整性/全量扫描/链条/锚点; 本核管参与人规范化本身(规范化规则须钉死/唯一规范化/规范化须幂等/比较只认规范化/非规范化须拒仅掩码预览/规范化须唯一/不匹配须阻断/大小写分隔符字段顺序须钉死/不许跳过核对/撤销后不复用/不许替代形式)(规范化须从一开始/规范化须唯一/规范化须单调递增/规范化须连续无缺口/删除后规范化不许复用/缺口重排重复不许忽略放行/不自动编排规范化规范化须在范围内规范化不许重复规范化不许有缺口规范化以一为基且须精确不许插队不许随机倒序)(规范化总览/参与人规范化/规范化权限, 仅掩码预览规范化不可篡改只追加不改删规范化分页查看保留护栏须引用原记录规范化不等于删除规范化可检索找回源数据保留规范化须带规范化核对条目数须与参与人数对版不符须阻断不自动生成规范化规范化须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_CANONICAL_SECTION_IDS = [
  "normalize-overview", "participant-normalize", "normalize-permission",
  "confirm-normalize",
] as const;
export type ParticipantNormalizeSectionId = (typeof PARTICIPANT_CANONICAL_SECTION_IDS)[number];
export const PARTICIPANT_CANONICAL_SECTION_LABELS_ZH: Record<ParticipantNormalizeSectionId, string> = {
  "normalize-overview": "规范化总览",
  "participant-normalize": "参与人规范化",
  "normalize-permission": "规范化权限",
  "confirm-normalize": "确认规范化",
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
export interface ParticipantNormalizeSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantNormalizeClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantNormalizeSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_normalize_count: number; notice_participant_normalize_count: number;
  aggregate_participant_normalize_count: number;
  pending_participant_normalize_count: number; completed_participant_normalize_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_normalize_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_normalize: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_normalize_notice_required: boolean;
  normalize_immutable_required: boolean;
  normalize_append_only_required: boolean;
  normalize_confirmation_required: boolean;
  normalize_pagination_required: boolean;
  normalize_retention_guardrail_required: boolean;
  normalize_reference_required: boolean;
  normalize_not_delete_required: boolean;
  normalize_retrievable_required: boolean;
  normalize_source_retained_required: boolean;
  normalize_compare_required: boolean;
  normalize_count_match_required: boolean;
  normalize_mismatch_blocks_required: boolean;
  normalize_form_pinned_required: boolean;
  normalize_zero_width_stripped_required: boolean;
  normalize_whitespace_trimmed_required: boolean;
  normalize_homoglyph_folded_required: boolean;
  normalize_unique_required: boolean;
  normalize_case_preserved_required: boolean;
  normalize_compare_only_required: boolean;
  normalize_not_secret_required: boolean;
  normalize_one_based_required: boolean;
  normalize_exact_required: boolean;
  normalize_whitespace_trimmed_required: boolean;
  normalize_case_separator_order_pinned_required: boolean;
  normalize_single_form_required: boolean;
  normalize_no_reuse_after_revoke_required: boolean;
  normalize_idempotent_required: boolean;
  normalize_source_bound_required: boolean;
  normalize_original_preserved_required: boolean;
  normalize_not_secret_required: boolean;
  normalize_monotonic_required: boolean;
  normalize_contiguous_required: boolean;
  normalize_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_normalize_opened: boolean;
  delete_normalize_opened: boolean;
  export_normalize_enabled: boolean;
  edit_normalize_opened: boolean;
  auto_normalize_opened: boolean;
  delete_on_normalize_opened: boolean;
  permanent_delete_on_normalize_opened: boolean;
  normalize_mismatch_ignored_opened: boolean;
  normalize_skip_opened: boolean;
  normalize_gap_ignored_opened: boolean;
  normalize_renormalize_opened: boolean;
  normalize_duplicate_opened: boolean;
  normalize_queue_jump_opened: boolean;
  normalize_random_opened: boolean;
  normalize_reverse_opened: boolean;
  normalize_freeform_opened: boolean;
  normalize_whitespace_allowed_opened: boolean;
  normalize_value_mutated_opened: boolean;
  normalize_reuse_after_revoke_opened: boolean;
  normalize_homoglyph_allowed_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_normalize_opened: boolean; participant_normalize_applied: boolean;
  notice_participant_normalize_applied: boolean; aggregate_participant_normalize_applied: boolean;
  external_participant_normalize_sent: boolean; email_participant_normalize_sent: boolean;
  sms_participant_normalize_sent: boolean; push_participant_normalize_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_normalize_bypass_enabled: boolean; auto_participant_normalize_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantNormalizeVerdict {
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
  "billing_cycle", "participant_normalize_count", "notice_participant_normalize_count",
  "aggregate_participant_normalize_count",
  "pending_participant_normalize_count", "completed_participant_normalize_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_normalize_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_normalize",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_normalize_notice_required", "normalize_immutable_required",
  "normalize_append_only_required", "normalize_confirmation_required",
  "normalize_pagination_required", "normalize_retention_guardrail_required",
  "normalize_reference_required", "normalize_not_delete_required",
  "normalize_retrievable_required", "normalize_source_retained_required",
  "normalize_compare_required", "normalize_count_match_required",
  "normalize_mismatch_blocks_required", "normalize_form_pinned_required",
  "normalize_zero_width_stripped_required", "normalize_whitespace_trimmed_required",
  "normalize_homoglyph_folded_required", "normalize_unique_required",
  "normalize_case_preserved_required", "normalize_compare_only_required",
  "normalize_not_secret_required", "normalize_one_based_required",
  "normalize_exact_required",
  "normalize_whitespace_trimmed_required", "normalize_case_separator_order_pinned_required", "normalize_single_form_required", "normalize_no_reuse_after_revoke_required", "normalize_idempotent_required", "normalize_source_bound_required", "normalize_original_preserved_required",
  "normalize_not_secret_required",
  "normalize_monotonic_required", "normalize_contiguous_required",
  "normalize_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_normalize_opened", "delete_normalize_opened",
  "export_normalize_enabled", "edit_normalize_opened",
  "auto_normalize_opened", "delete_on_normalize_opened",
  "normalize_mismatch_ignored_opened", "normalize_skip_opened",
  "normalize_gap_ignored_opened", "normalize_renormalize_opened",
  "normalize_duplicate_opened", "normalize_queue_jump_opened",
  "normalize_random_opened", "normalize_reverse_opened",
  "normalize_freeform_opened", "normalize_whitespace_allowed_opened", "normalize_value_mutated_opened", "normalize_reuse_after_revoke_opened", "normalize_homoglyph_allowed_opened",
  "permanent_delete_on_normalize_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_normalize_opened", "participant_normalize_applied", "notice_participant_normalize_applied",
  "aggregate_participant_normalize_applied", "external_participant_normalize_sent",
  "email_participant_normalize_sent", "sms_participant_normalize_sent", "push_participant_normalize_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_normalize_bypass_enabled", "auto_participant_normalize_enabled",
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
    defects.push(`${prefix}symbol-normalize`);
  }
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-normalize:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-normalize:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}
/** 严格校验参与人规范化声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项规范化/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人规范化未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人规范化复核/已完成/参与人规范化复核总天数/参与人规范化复核剩余/
 *  参与人规范化复核/宽限天数拒), 无参与人规范化 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_normalize_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_normalize/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_normalize_opened/applied/
 *  notice/aggregate 已参与人规范化复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantNormalizeClaim(input: unknown): ParticipantNormalizeVerdict {
  const defects: string[] = [];
  const done = (): ParticipantNormalizeVerdict => ({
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
    if (v !== 0) defects.push(`participant-normalize-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_normalize_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max, "participant-normalize-count");
  const notice = zeroInt("notice_participant_normalize_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max,
    "notice-participant-normalize-count");
  const aggregate = zeroInt("aggregate_participant_normalize_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max,
    "aggregate-participant-normalize-count");
  const pending = zeroInt("pending_participant_normalize_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max,
    "pending-participant-normalize-count");
  const completed = zeroInt("completed_participant_normalize_count",
    PARTICIPANT_CANONICAL_LIMITS.count_min, PARTICIPANT_CANONICAL_LIMITS.count_max,
    "completed-participant-normalize-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-normalize-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-normalizes-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-normalizes-exceed-total");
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
      rec.active_section !== "normalize-overview") {
    defects.push("empty-participant-normalize-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_normalize_visible", "participant-normalize-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_normalize", "penalty-on-participant-normalize-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_normalize_notice_required",
      "participant-normalize-notice-not-required"],
    ["normalize_immutable_required",
      "normalize-not-immutable"],
    ["normalize_append_only_required", "normalize-not-append-only"],
    ["normalize_confirmation_required", "normalize-confirmation-not-required"],
    ["normalize_pagination_required", "normalize-pagination-not-required"],
    ["normalize_retention_guardrail_required", "normalize-retention-guardrail-not-required"],
    ["normalize_reference_required",
      "normalize-reference-not-required"],
    ["normalize_not_delete_required", "normalize-is-delete-allowed"],
    ["normalize_retrievable_required", "normalize-not-retrievable"],
    ["normalize_source_retained_required", "normalize-source-not-retained"],
    ["normalize_compare_required", "normalize-compare-not-required"],
    ["normalize_count_match_required", "normalize-count-not-matched"],
    ["normalize_mismatch_blocks_required", "normalize-mismatch-not-blocking"],
    ["normalize_form_pinned_required", "normalize-algorithm-not-pinned"],
    ["normalize_zero_width_stripped_required", "normalize-recompute-not-required"],
    ["normalize_whitespace_trimmed_required", "normalize-value-claimed-shown"],
    ["normalize_homoglyph_folded_required", "normalize-not-start-one"],
    ["normalize_unique_required", "normalize-not-unique"],
    ["normalize_case_preserved_required", "normalize-not-stable"],
    ["normalize_compare_only_required", "normalize-not-total"],
    ["normalize_not_secret_required", "normalize-tie-breaker-not-pinned"],
    ["normalize_one_based_required", "normalize-not-ascending"],
    ["normalize_exact_required", "normalize-not-deterministic"],
    ["normalize_whitespace_trimmed_required", "normalize-value-not-shown-not-required"],
    ["normalize_case_separator_order_pinned_required", "normalize-collision-not-ignored-not-required"],
    ["normalize_single_form_required", "normalize-length-not-pinned"],
    ["normalize_no_reuse_after_revoke_required", "normalize-no-reuse-after-revoke-not-required"],
    ["normalize_idempotent_required", "normalize-full-length-not-required"],
    ["normalize_source_bound_required", "normalize-source-bound-not-required"],
    ["normalize_original_preserved_required", "normalize-input-not-normalize"],
    ["normalize_not_secret_required", "normalize-claimed-credential"],
    ["normalize_monotonic_required", "normalize-not-monotonic"],
    ["normalize_contiguous_required", "normalize-not-contiguous"],
    ["normalize_no_reuse_after_remove_required", "normalize-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_normalize_opened", "participant-normalize-claimed-opened"],
    ["participant_normalize_applied", "participant-normalize-claimed-applied"],
    ["notice_participant_normalize_applied", "notice-participant-normalize-claimed-applied"],
    ["aggregate_participant_normalize_applied", "aggregate-participant-normalize-claimed-applied"],
    ["external_participant_normalize_sent", "external-participant-normalize-claimed-sent"],
    ["email_participant_normalize_sent", "email-participant-normalize-claimed-sent"],
    ["sms_participant_normalize_sent", "sms-participant-normalize-claimed-sent"],
    ["push_participant_normalize_sent", "push-participant-normalize-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_normalize_bypass_enabled", "participant-normalize-bypass-claimed-enabled"],
    ["auto_participant_normalize_enabled", "auto-participant-normalize-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_normalize_opened", "clear-normalize-claimed-opened"],
    ["delete_normalize_opened", "delete-normalize-claimed-opened"],
    ["export_normalize_enabled", "export-normalize-claimed-enabled"],
    ["edit_normalize_opened", "edit-normalize-claimed-opened"],
    ["auto_normalize_opened", "auto-normalize-claimed-opened"],
    ["delete_on_normalize_opened", "delete-on-normalize-claimed-opened"],
    ["permanent_delete_on_normalize_opened",
      "permanent-delete-on-normalize-claimed-opened"],
    ["normalize_mismatch_ignored_opened",
      "normalize-mismatch-ignored-claimed-opened"],
    ["normalize_skip_opened", "normalize-skip-claimed-opened"],
    ["normalize_gap_ignored_opened", "normalize-gap-ignored-claimed-opened"],
    ["normalize_renormalize_opened", "normalize-renormalize-claimed-opened"],
    ["normalize_duplicate_opened", "normalize-duplicate-claimed-opened"],
    ["normalize_queue_jump_opened", "normalize-queue-jump-claimed-opened"],
    ["normalize_random_opened", "normalize-random-claimed-opened"],
    ["normalize_reverse_opened", "normalize-reverse-claimed-opened"],
    ["normalize_freeform_opened", "normalize-collision-ignored-claimed-opened"],
    ["normalize_whitespace_allowed_opened", "normalize-value-export-claimed-opened"],
    ["normalize_value_mutated_opened", "normalize-truncated-compare-claimed-opened"],
    ["normalize_reuse_after_revoke_opened", "normalize-reuse-after-revoke-claimed-opened"],
    ["normalize_homoglyph_allowed_opened", "normalize-as-credential-claimed-opened"],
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
        if (wantId === "confirm-normalize" && e.available === true) {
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
/** 当前默认声明: 总览/参与人规范化/参与人规范化可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人规范化复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantNormalizeClaim(): ParticipantNormalizeClaim {
  return {
    enabled: true, active_section: "normalize-overview",
    sections: PARTICIPANT_CANONICAL_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_CANONICAL_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-normalize",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_normalize_count: 0, notice_participant_normalize_count: 0,
    aggregate_participant_normalize_count: 0,
    pending_participant_normalize_count: 0, completed_participant_normalize_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_normalize_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_normalize: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_normalize_notice_required: true,
    normalize_immutable_required: true,
    normalize_append_only_required: true,
    normalize_confirmation_required: true,
    normalize_pagination_required: true,
    normalize_retention_guardrail_required: true,
    normalize_reference_required: true,
    normalize_not_delete_required: true,
    normalize_retrievable_required: true,
    normalize_source_retained_required: true,
    normalize_compare_required: true,
    normalize_count_match_required: true,
    normalize_mismatch_blocks_required: true,
    normalize_form_pinned_required: true,
    normalize_zero_width_stripped_required: true,
    normalize_whitespace_trimmed_required: true,
    normalize_homoglyph_folded_required: true,
    normalize_unique_required: true,
    normalize_case_preserved_required: true,
    normalize_compare_only_required: true,
    normalize_not_secret_required: true,
    normalize_one_based_required: true,
    normalize_exact_required: true,
    normalize_whitespace_trimmed_required: true,
    normalize_case_separator_order_pinned_required: true,
    normalize_single_form_required: true,
    normalize_no_reuse_after_revoke_required: true,
    normalize_idempotent_required: true,
    normalize_source_bound_required: true, normalize_original_preserved_required: true, normalize_not_secret_required: true,
    normalize_monotonic_required: true,
    normalize_contiguous_required: true,
    normalize_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_normalize_opened: false,
    delete_normalize_opened: false,
    export_normalize_enabled: false,
    edit_normalize_opened: false,
    auto_normalize_opened: false,
    delete_on_normalize_opened: false,
    permanent_delete_on_normalize_opened: false,
    normalize_mismatch_ignored_opened: false,
    normalize_skip_opened: false,
    normalize_gap_ignored_opened: false,
    normalize_renormalize_opened: false,
    normalize_duplicate_opened: false,
    normalize_queue_jump_opened: false,
    normalize_random_opened: false,
    normalize_reverse_opened: false,
    normalize_freeform_opened: false,
    normalize_whitespace_allowed_opened: false,
    normalize_value_mutated_opened: false,
    normalize_reuse_after_revoke_opened: false, normalize_homoglyph_allowed_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_normalize_opened: false, participant_normalize_applied: false,
    notice_participant_normalize_applied: false, aggregate_participant_normalize_applied: false,
    external_participant_normalize_sent: false, email_participant_normalize_sent: false,
    sms_participant_normalize_sent: false, push_participant_normalize_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_normalize_bypass_enabled: false, auto_participant_normalize_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantNormalizeLayout(claim: unknown): string[][] {
  if (!validateParticipantNormalizeClaim(claim).ok) return [];
  const c = claim as ParticipantNormalizeClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 规范化: 合法启用才出且明标未开卖, 无参与人规范化明标暂无参与人规范化记录. */
export function participantNormalizeSummary(claim: unknown): string {
  if (!validateParticipantNormalizeClaim(claim).ok) return "";
  const c = claim as ParticipantNormalizeClaim;
  if (!c.enabled) return "";
  const total = c.participant_normalize_count === 0
    ? "暂无参与人规范化记录" : `${c.participant_normalize_count}项参与人规范化`;
  return `参与人规范化 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人规范化须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证规范化不可篡改只追加不改删规范化分页查看保留护栏防误删对账证据须引用原记录规范化须提前通知规范化须确认不清空不编辑不删规范化不导出名单规范化不等于删除规范化可检索找回源数据保留不自动规范化不永久删除规范化须带规范化核对条目数须与参与人数对版不符须阻断不自动生成规范化规范化须钉算法须重算核对不许跳过校验规范化须逐文件比对规范化规则须钉死非规范化须拒比较只认规范化规范化须从一开始规范化须唯一规范化须单调递增规范化须连续无缺口删除后规范化不许复用缺口不许忽略放行不许重排规范化重复规范化不许忽略放行不自动编排规范化规范化须在范围内规范化不许重复规范化不许有缺口规范化以一为基且须精确不许插队不许随机倒序规范化规则须钉死唯一规范化规范化须幂等比较只认规范化非规范化须拒仅掩码预览规范化须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式原值须保留不改写规范化不是秘密不能单独鉴权不许宽松比较形式钉死NFKC零宽须剥离首尾空白须修剪同形字须折叠大小写须保留规范化须幂等原值须保留不改写只供比对规范化不是秘密不能单独鉴权不许空白同形字自由形式不匹配须阻断不许跳过核对撤销后不复用 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantNormalize(opts: {
  selectedTier?: string; billingCycle?: string;
  participantNormalizeCount?: number; noticeParticipantNormalizeCount?: number;
  aggregateParticipantNormalizeCount?: number;
  pendingParticipantNormalizeCount?: number; completedParticipantNormalizeCount?: number;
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
    "selectedTier", "billingCycle", "participantNormalizeCount", "noticeParticipantNormalizeCount",
    "aggregateParticipantNormalizeCount",
    "pendingParticipantNormalizeCount", "completedParticipantNormalizeCount", "reminderLeadDays",
    "reminderIntervalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-normalize:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-normalize");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ParticipantNormalizeClaim = {
    ...currentParticipantNormalizeClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantNormalizeCount !== undefined
      ? { participant_normalize_count: opts.participantNormalizeCount } : {}),
    ...(opts.noticeParticipantNormalizeCount !== undefined
      ? { notice_participant_normalize_count: opts.noticeParticipantNormalizeCount } : {}),
    ...(opts.aggregateParticipantNormalizeCount !== undefined
      ? { aggregate_participant_normalize_count: opts.aggregateParticipantNormalizeCount } : {}),
    ...(opts.pendingParticipantNormalizeCount !== undefined
      ? { pending_participant_normalize_count: opts.pendingParticipantNormalizeCount } : {}),
    ...(opts.completedParticipantNormalizeCount !== undefined
      ? { completed_participant_normalize_count: opts.completedParticipantNormalizeCount } : {}),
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
  const verdict = validateParticipantNormalizeClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantNormalizeLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantNormalizeSummary(claim) : "参与人规范化静止（减少动态）",
  };
}
