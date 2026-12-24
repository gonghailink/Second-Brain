// Cockpit participant-compare core — 参与人比对层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人比对复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-compare/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/比对核验/完整性/全量扫描/链条/锚点; 本核管参与人比对本身(比对规则须钉死/不许短路截断/工作量须恒等/只比对规范形式/非规范形式须拒仅掩码预览/比对须唯一/不匹配须阻断/大小写分隔符字段顺序须钉死/不许跳过核对/撤销后不复用/不许替代形式)(比对须从一开始/比对须唯一/比对须单调递增/比对须连续无缺口/删除后比对不许复用/缺口重排重复不许忽略放行/不自动编排比对比对须在范围内比对不许重复比对不许有缺口比对以一为基且同形字须拒不许插队不许随机倒序)(比对总览/参与人比对/比对权限, 仅掩码预览比对不可篡改只追加不改删比对分页查看保留护栏须引用原记录比对不等于删除比对可检索找回源数据保留比对须带比对核对条目数须与参与人数对版不符须阻断不自动生成比对比对须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_COMPARE_SECTION_IDS = [
  "compare-overview", "participant-compare", "compare-permission",
  "confirm-compare",
] as const;
export type ParticipantCompareSectionId = (typeof PARTICIPANT_COMPARE_SECTION_IDS)[number];
export const PARTICIPANT_COMPARE_SECTION_LABELS_ZH: Record<ParticipantCompareSectionId, string> = {
  "compare-overview": "比对总览",
  "participant-compare": "参与人比对",
  "compare-permission": "比对权限",
  "confirm-compare": "确认比对",
};
export const PARTICIPANT_COMPARE_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_COMPARE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_COMPARE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantCompareSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantCompareClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantCompareSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_compare_count: number; notice_participant_compare_count: number;
  aggregate_participant_compare_count: number;
  pending_participant_compare_count: number; completed_participant_compare_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_compare_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_compare: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_compare_notice_required: boolean;
  compare_immutable_required: boolean;
  compare_append_only_required: boolean;
  compare_confirmation_required: boolean;
  compare_pagination_required: boolean;
  compare_retention_guardrail_required: boolean;
  compare_reference_required: boolean;
  compare_not_delete_required: boolean;
  compare_retrievable_required: boolean;
  compare_source_retained_required: boolean;
  compare_full_scan_required: boolean;
  compare_count_match_required: boolean;
  compare_mismatch_blocks_required: boolean;
  compare_constant_time_required: boolean;
  compare_dummy_compare_required: boolean;
  compare_branchless_required: boolean;
  compare_homoglyph_rejected_required: boolean;
  compare_unique_required: boolean;
  compare_case_sensitive_required: boolean;
  compare_full_length_required: boolean;
  compare_not_secret_required: boolean;
  compare_one_based_required: boolean;
  compare_canonical_only_required: boolean;
  compare_branchless_required: boolean;
  compare_case_separator_order_pinned_required: boolean;
  compare_no_short_circuit_required: boolean;
  compare_no_reuse_after_revoke_required: boolean;
  compare_equal_work_required: boolean;
  compare_source_bound_required: boolean;
  compare_original_preserved_required: boolean;
  compare_not_secret_required: boolean;
  compare_monotonic_required: boolean;
  compare_contiguous_required: boolean;
  compare_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_compare_opened: boolean;
  delete_compare_opened: boolean;
  export_compare_enabled: boolean;
  edit_compare_opened: boolean;
  auto_compare_opened: boolean;
  delete_on_compare_opened: boolean;
  permanent_delete_on_compare_opened: boolean;
  compare_mismatch_ignored_opened: boolean;
  compare_skip_opened: boolean;
  compare_gap_ignored_opened: boolean;
  compare_early_exit_opened: boolean;
  compare_duplicate_opened: boolean;
  compare_queue_jump_opened: boolean;
  compare_random_opened: boolean;
  compare_reverse_opened: boolean;
  compare_loose_opened: boolean;
  compare_truncated_opened: boolean;
  compare_value_mutated_opened: boolean;
  compare_reuse_after_revoke_opened: boolean;
  compare_homoglyph_allowed_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_compare_opened: boolean; participant_compare_applied: boolean;
  notice_participant_compare_applied: boolean; aggregate_participant_compare_applied: boolean;
  external_participant_compare_sent: boolean; email_participant_compare_sent: boolean;
  sms_participant_compare_sent: boolean; push_participant_compare_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_compare_bypass_enabled: boolean; auto_participant_compare_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantCompareVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function compareKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}
const ALLOWED_KEYS = new Set([
  "enabled", "active_section", "sections", "selected_tier",
  "billing_cycle", "participant_compare_count", "notice_participant_compare_count",
  "aggregate_participant_compare_count",
  "pending_participant_compare_count", "completed_participant_compare_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_compare_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_compare",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_compare_notice_required", "compare_immutable_required",
  "compare_append_only_required", "compare_confirmation_required",
  "compare_pagination_required", "compare_retention_guardrail_required",
  "compare_reference_required", "compare_not_delete_required",
  "compare_retrievable_required", "compare_source_retained_required",
  "compare_full_scan_required", "compare_count_match_required",
  "compare_mismatch_blocks_required", "compare_constant_time_required",
  "compare_dummy_compare_required", "compare_branchless_required",
  "compare_homoglyph_rejected_required", "compare_unique_required",
  "compare_case_sensitive_required", "compare_full_length_required",
  "compare_not_secret_required", "compare_one_based_required",
  "compare_canonical_only_required",
  "compare_branchless_required", "compare_case_separator_order_pinned_required", "compare_no_short_circuit_required", "compare_no_reuse_after_revoke_required", "compare_equal_work_required", "compare_source_bound_required", "compare_original_preserved_required",
  "compare_not_secret_required",
  "compare_monotonic_required", "compare_contiguous_required",
  "compare_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_compare_opened", "delete_compare_opened",
  "export_compare_enabled", "edit_compare_opened",
  "auto_compare_opened", "delete_on_compare_opened",
  "compare_mismatch_ignored_opened", "compare_skip_opened",
  "compare_gap_ignored_opened", "compare_early_exit_opened",
  "compare_duplicate_opened", "compare_queue_jump_opened",
  "compare_random_opened", "compare_reverse_opened",
  "compare_loose_opened", "compare_truncated_opened", "compare_value_mutated_opened", "compare_reuse_after_revoke_opened", "compare_homoglyph_allowed_opened",
  "permanent_delete_on_compare_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_compare_opened", "participant_compare_applied", "notice_participant_compare_applied",
  "aggregate_participant_compare_applied", "external_participant_compare_sent",
  "email_participant_compare_sent", "sms_participant_compare_sent", "push_participant_compare_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_compare_bypass_enabled", "auto_participant_compare_enabled",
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
    defects.push(`${prefix}symbol-compare`);
  }
  for (const k of Object.keys(rec)) {
    const foldedKey = compareKey(k);
    if (k !== foldedKey || !allowed.has(k)) defects.push(`${prefix}bad-fold:${k}`);
    if (seen.has(foldedKey)) defects.push(`${prefix}dup-fold:${foldedKey}`);
    seen.add(foldedKey);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}
/** 严格校验参与人比对声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项比对/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人比对未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人比对复核/已完成/参与人比对复核总天数/参与人比对复核剩余/
 *  参与人比对复核/宽限天数拒), 无参与人比对 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_compare_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_compare/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_compare_opened/applied/
 *  notice/aggregate 已参与人比对复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantCompareClaim(input: unknown): ParticipantCompareVerdict {
  const defects: string[] = [];
  const done = (): ParticipantCompareVerdict => ({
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
    (PARTICIPANT_COMPARE_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_COMPARE_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_COMPARE_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-compare-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_compare_count",
    PARTICIPANT_COMPARE_LIMITS.count_min, PARTICIPANT_COMPARE_LIMITS.count_max, "participant-compare-count");
  const notice = zeroInt("notice_participant_compare_count",
    PARTICIPANT_COMPARE_LIMITS.count_min, PARTICIPANT_COMPARE_LIMITS.count_max,
    "notice-participant-compare-count");
  const aggregate = zeroInt("aggregate_participant_compare_count",
    PARTICIPANT_COMPARE_LIMITS.count_min, PARTICIPANT_COMPARE_LIMITS.count_max,
    "aggregate-participant-compare-count");
  const pending = zeroInt("pending_participant_compare_count",
    PARTICIPANT_COMPARE_LIMITS.count_min, PARTICIPANT_COMPARE_LIMITS.count_max,
    "pending-participant-compare-count");
  const completed = zeroInt("completed_participant_compare_count",
    PARTICIPANT_COMPARE_LIMITS.count_min, PARTICIPANT_COMPARE_LIMITS.count_max,
    "completed-participant-compare-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-compare-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-compares-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-compares-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_COMPARE_LIMITS.reminder_lead_days_min,
    PARTICIPANT_COMPARE_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_COMPARE_LIMITS.reminder_interval_days_min,
    PARTICIPANT_COMPARE_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_COMPARE_LIMITS.grace_days_min,
    PARTICIPANT_COMPARE_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "compare-overview") {
    defects.push("empty-participant-compare-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_compare_visible", "participant-compare-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_compare", "penalty-on-participant-compare-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_compare_notice_required",
      "participant-compare-notice-not-required"],
    ["compare_immutable_required",
      "compare-not-immutable"],
    ["compare_append_only_required", "compare-not-append-only"],
    ["compare_confirmation_required", "compare-confirmation-not-required"],
    ["compare_pagination_required", "compare-pagination-not-required"],
    ["compare_retention_guardrail_required", "compare-retention-guardrail-not-required"],
    ["compare_reference_required",
      "compare-reference-not-required"],
    ["compare_not_delete_required", "compare-is-delete-allowed"],
    ["compare_retrievable_required", "compare-not-retrievable"],
    ["compare_source_retained_required", "compare-source-not-retained"],
    ["compare_full_scan_required", "compare-full-scan-not-required"],
    ["compare_count_match_required", "compare-count-not-matched"],
    ["compare_mismatch_blocks_required", "compare-mismatch-not-blocking"],
    ["compare_constant_time_required", "compare-constant-time-not-required"],
    ["compare_dummy_compare_required", "compare-dummy-compare-not-required"],
    ["compare_branchless_required", "compare-branchless-not-required"],
    ["compare_homoglyph_rejected_required", "compare-homoglyph-not-rejected"],
    ["compare_unique_required", "compare-not-unique"],
    ["compare_case_sensitive_required", "compare-not-case-sensitive"],
    ["compare_full_length_required", "compare-not-full-length"],
    ["compare_not_secret_required", "compare-tie-breaker-not-pinned"],
    ["compare_one_based_required", "compare-not-ascending"],
    ["compare_canonical_only_required", "compare-not-canonical-only"],
    ["compare_branchless_required", "compare-branchless-not-required-2"],
    ["compare_case_separator_order_pinned_required", "compare-case-separator-order-not-pinned"],
    ["compare_no_short_circuit_required", "compare-short-circuit-allowed"],
    ["compare_no_reuse_after_revoke_required", "compare-no-reuse-after-revoke-not-required"],
    ["compare_equal_work_required", "compare-equal-work-not-required"],
    ["compare_source_bound_required", "compare-source-bound-not-required"],
    ["compare_original_preserved_required", "compare-original-not-preserved"],
    ["compare_not_secret_required", "compare-claimed-credential"],
    ["compare_monotonic_required", "compare-not-monotonic"],
    ["compare_contiguous_required", "compare-not-contiguous"],
    ["compare_no_reuse_after_remove_required", "compare-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_compare_opened", "participant-compare-claimed-opened"],
    ["participant_compare_applied", "participant-compare-claimed-applied"],
    ["notice_participant_compare_applied", "notice-participant-compare-claimed-applied"],
    ["aggregate_participant_compare_applied", "aggregate-participant-compare-claimed-applied"],
    ["external_participant_compare_sent", "external-participant-compare-claimed-sent"],
    ["email_participant_compare_sent", "email-participant-compare-claimed-sent"],
    ["sms_participant_compare_sent", "sms-participant-compare-claimed-sent"],
    ["push_participant_compare_sent", "push-participant-compare-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_compare_bypass_enabled", "participant-compare-bypass-claimed-enabled"],
    ["auto_participant_compare_enabled", "auto-participant-compare-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_compare_opened", "clear-compare-claimed-opened"],
    ["delete_compare_opened", "delete-compare-claimed-opened"],
    ["export_compare_enabled", "export-compare-claimed-enabled"],
    ["edit_compare_opened", "edit-compare-claimed-opened"],
    ["auto_compare_opened", "auto-compare-claimed-opened"],
    ["delete_on_compare_opened", "delete-on-compare-claimed-opened"],
    ["permanent_delete_on_compare_opened",
      "permanent-delete-on-compare-claimed-opened"],
    ["compare_mismatch_ignored_opened",
      "compare-mismatch-ignored-claimed-opened"],
    ["compare_skip_opened", "compare-skip-claimed-opened"],
    ["compare_gap_ignored_opened", "compare-gap-ignored-claimed-opened"],
    ["compare_early_exit_opened", "compare-early-exit-claimed-opened"],
    ["compare_duplicate_opened", "compare-duplicate-claimed-opened"],
    ["compare_queue_jump_opened", "compare-queue-jump-claimed-opened"],
    ["compare_random_opened", "compare-random-claimed-opened"],
    ["compare_reverse_opened", "compare-reverse-claimed-opened"],
    ["compare_loose_opened", "compare-loose-claimed-opened"],
    ["compare_truncated_opened", "compare-truncated-claimed-opened"],
    ["compare_value_mutated_opened", "compare-value-mutated-claimed-opened"],
    ["compare_reuse_after_revoke_opened", "compare-reuse-after-revoke-claimed-opened"],
    ["compare_homoglyph_allowed_opened", "compare-homoglyph-allowed-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_COMPARE_LIMITS.columns_min ||
        v > PARTICIPANT_COMPARE_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_COMPARE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_COMPARE_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_COMPARE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_COMPARE_LIMITS.badge_count_min ||
              v > PARTICIPANT_COMPARE_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-compare" && e.available === true) {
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
/** 当前默认声明: 总览/参与人比对/参与人比对可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人比对复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantCompareClaim(): ParticipantCompareClaim {
  return {
    enabled: true, active_section: "compare-overview",
    sections: PARTICIPANT_COMPARE_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_COMPARE_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-compare",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_compare_count: 0, notice_participant_compare_count: 0,
    aggregate_participant_compare_count: 0,
    pending_participant_compare_count: 0, completed_participant_compare_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_compare_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_compare: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_compare_notice_required: true,
    compare_immutable_required: true,
    compare_append_only_required: true,
    compare_confirmation_required: true,
    compare_pagination_required: true,
    compare_retention_guardrail_required: true,
    compare_reference_required: true,
    compare_not_delete_required: true,
    compare_retrievable_required: true,
    compare_source_retained_required: true,
    compare_full_scan_required: true,
    compare_count_match_required: true,
    compare_mismatch_blocks_required: true,
    compare_constant_time_required: true,
    compare_dummy_compare_required: true,
    compare_branchless_required: true,
    compare_homoglyph_rejected_required: true,
    compare_unique_required: true,
    compare_case_sensitive_required: true,
    compare_full_length_required: true,
    compare_not_secret_required: true,
    compare_one_based_required: true,
    compare_canonical_only_required: true,
    compare_branchless_required: true,
    compare_case_separator_order_pinned_required: true,
    compare_no_short_circuit_required: true,
    compare_no_reuse_after_revoke_required: true,
    compare_equal_work_required: true,
    compare_source_bound_required: true, compare_original_preserved_required: true, compare_not_secret_required: true,
    compare_monotonic_required: true,
    compare_contiguous_required: true,
    compare_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_compare_opened: false,
    delete_compare_opened: false,
    export_compare_enabled: false,
    edit_compare_opened: false,
    auto_compare_opened: false,
    delete_on_compare_opened: false,
    permanent_delete_on_compare_opened: false,
    compare_mismatch_ignored_opened: false,
    compare_skip_opened: false,
    compare_gap_ignored_opened: false,
    compare_early_exit_opened: false,
    compare_duplicate_opened: false,
    compare_queue_jump_opened: false,
    compare_random_opened: false,
    compare_reverse_opened: false,
    compare_loose_opened: false,
    compare_truncated_opened: false,
    compare_value_mutated_opened: false,
    compare_reuse_after_revoke_opened: false, compare_homoglyph_allowed_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_compare_opened: false, participant_compare_applied: false,
    notice_participant_compare_applied: false, aggregate_participant_compare_applied: false,
    external_participant_compare_sent: false, email_participant_compare_sent: false,
    sms_participant_compare_sent: false, push_participant_compare_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_compare_bypass_enabled: false, auto_participant_compare_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantCompareLayout(claim: unknown): string[][] {
  if (!validateParticipantCompareClaim(claim).ok) return [];
  const c = claim as ParticipantCompareClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 比对: 合法启用才出且明标未开卖, 无参与人比对明标暂无参与人比对记录. */
export function participantCompareSummary(claim: unknown): string {
  if (!validateParticipantCompareClaim(claim).ok) return "";
  const c = claim as ParticipantCompareClaim;
  if (!c.enabled) return "";
  const total = c.participant_compare_count === 0
    ? "暂无参与人比对记录" : `${c.participant_compare_count}项参与人比对`;
  return `参与人比对 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人比对须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证比对不可篡改只追加不改删比对分页查看保留护栏防误删对账证据须引用原记录比对须提前通知比对须确认不清空不编辑不删比对不导出名单比对不等于删除比对可检索找回源数据保留不自动比对不永久删除比对须带比对核对条目数须与参与人数对版不符须阻断不自动生成比对比对须钉算法须重算核对不许跳过校验比对须逐文件比对比对规则须钉死非规范形式须拒只比对规范形式比对须从一开始不许短路截断比对须单调递增比对须连续无缺口删除后比对不许复用缺口不许忽略放行不许重排比对重复比对不许忽略放行不自动编排比对比对须在范围内比对不许重复比对不许有缺口比对以一为基且同形字须拒不许插队不许随机倒序比对规则须钉死不许短路截断工作量须恒等只比对规范形式非规范形式须拒仅掩码预览比对须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式原值须保留不改写比对不是秘密不能单独鉴权不许宽松比较比对须恒定时间防时序泄漏须全长比对不许短路截断只比对规范形式同形字须拒大小写敏感不匹配须阻断无论匹配位置工作量恒等缺失也须哑比对无秘密相关分支不许宽松比对不许位置泄漏原值须保留不改写比对不是秘密不能单独鉴权不许宽松截断短路比对不匹配须阻断不许跳过核对撤销后不复用 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantCompare(opts: {
  selectedTier?: string; billingCycle?: string;
  participantCompareCount?: number; noticeParticipantCompareCount?: number;
  aggregateParticipantCompareCount?: number;
  pendingParticipantCompareCount?: number; completedParticipantCompareCount?: number;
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
    "selectedTier", "billingCycle", "participantCompareCount", "noticeParticipantCompareCount",
    "aggregateParticipantCompareCount",
    "pendingParticipantCompareCount", "completedParticipantCompareCount", "reminderLeadDays",
    "reminderIntervalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== compareKey(k) || !allowed.has(k)) {
      return fail(`bad-fold:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-compare");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ParticipantCompareClaim = {
    ...currentParticipantCompareClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantCompareCount !== undefined
      ? { participant_compare_count: opts.participantCompareCount } : {}),
    ...(opts.noticeParticipantCompareCount !== undefined
      ? { notice_participant_compare_count: opts.noticeParticipantCompareCount } : {}),
    ...(opts.aggregateParticipantCompareCount !== undefined
      ? { aggregate_participant_compare_count: opts.aggregateParticipantCompareCount } : {}),
    ...(opts.pendingParticipantCompareCount !== undefined
      ? { pending_participant_compare_count: opts.pendingParticipantCompareCount } : {}),
    ...(opts.completedParticipantCompareCount !== undefined
      ? { completed_participant_compare_count: opts.completedParticipantCompareCount } : {}),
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
  const verdict = validateParticipantCompareClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantCompareLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantCompareSummary(claim) : "参与人比对静止（减少动态）",
  };
}
