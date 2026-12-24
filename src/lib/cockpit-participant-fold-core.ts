// Cockpit participant-fold core — 参与人折叠层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人折叠复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-fold/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/折叠核验/完整性/全量扫描/链条/锚点; 本核管参与人折叠本身(折叠规则须钉死/多对一碰撞不许忽略放行/折叠须幂等/比较只认折叠/非折叠须拒仅掩码预览/折叠须唯一/不匹配须阻断/大小写分隔符字段顺序须钉死/不许跳过核对/撤销后不复用/不许替代形式)(折叠须从一开始/折叠须唯一/折叠须单调递增/折叠须连续无缺口/删除后折叠不许复用/缺口重排重复不许忽略放行/不自动编排折叠折叠须在范围内折叠不许重复折叠不许有缺口折叠以一为基且全角须折叠不许插队不许随机倒序)(折叠总览/参与人折叠/折叠权限, 仅掩码预览折叠不可篡改只追加不改删折叠分页查看保留护栏须引用原记录折叠不等于删除折叠可检索找回源数据保留折叠须带折叠核对条目数须与参与人数对版不符须阻断不自动生成折叠折叠须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_FOLD_SECTION_IDS = [
  "fold-overview", "participant-fold", "fold-permission",
  "confirm-fold",
] as const;
export type ParticipantFoldSectionId = (typeof PARTICIPANT_FOLD_SECTION_IDS)[number];
export const PARTICIPANT_FOLD_SECTION_LABELS_ZH: Record<ParticipantFoldSectionId, string> = {
  "fold-overview": "折叠总览",
  "participant-fold": "参与人折叠",
  "fold-permission": "折叠权限",
  "confirm-fold": "确认折叠",
};
export const PARTICIPANT_FOLD_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_FOLD_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_FOLD_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantFoldSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantFoldClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantFoldSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_fold_count: number; notice_participant_fold_count: number;
  aggregate_participant_fold_count: number;
  pending_participant_fold_count: number; completed_participant_fold_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_fold_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_fold: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_fold_notice_required: boolean;
  fold_immutable_required: boolean;
  fold_append_only_required: boolean;
  fold_confirmation_required: boolean;
  fold_pagination_required: boolean;
  fold_retention_guardrail_required: boolean;
  fold_reference_required: boolean;
  fold_not_delete_required: boolean;
  fold_retrievable_required: boolean;
  fold_source_retained_required: boolean;
  fold_compare_required: boolean;
  fold_count_match_required: boolean;
  fold_mismatch_blocks_required: boolean;
  fold_table_pinned_required: boolean;
  fold_zero_width_stripped_required: boolean;
  fold_whitespace_trimmed_required: boolean;
  fold_homoglyph_folded_required: boolean;
  fold_unique_required: boolean;
  fold_case_folded_required: boolean;
  fold_compare_only_required: boolean;
  fold_not_secret_required: boolean;
  fold_one_based_required: boolean;
  fold_fullwidth_folded_required: boolean;
  fold_whitespace_trimmed_required: boolean;
  fold_case_separator_order_pinned_required: boolean;
  fold_collision_not_ignored_required: boolean;
  fold_no_reuse_after_revoke_required: boolean;
  fold_idempotent_required: boolean;
  fold_source_bound_required: boolean;
  fold_original_preserved_required: boolean;
  fold_not_secret_required: boolean;
  fold_monotonic_required: boolean;
  fold_contiguous_required: boolean;
  fold_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_fold_opened: boolean;
  delete_fold_opened: boolean;
  export_fold_enabled: boolean;
  edit_fold_opened: boolean;
  auto_fold_opened: boolean;
  delete_on_fold_opened: boolean;
  permanent_delete_on_fold_opened: boolean;
  fold_mismatch_ignored_opened: boolean;
  fold_skip_opened: boolean;
  fold_gap_ignored_opened: boolean;
  fold_refold_opened: boolean;
  fold_duplicate_opened: boolean;
  fold_queue_jump_opened: boolean;
  fold_random_opened: boolean;
  fold_reverse_opened: boolean;
  fold_freeform_opened: boolean;
  fold_whitespace_allowed_opened: boolean;
  fold_value_mutated_opened: boolean;
  fold_reuse_after_revoke_opened: boolean;
  fold_homoglyph_allowed_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_fold_opened: boolean; participant_fold_applied: boolean;
  notice_participant_fold_applied: boolean; aggregate_participant_fold_applied: boolean;
  external_participant_fold_sent: boolean; email_participant_fold_sent: boolean;
  sms_participant_fold_sent: boolean; push_participant_fold_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_fold_bypass_enabled: boolean; auto_participant_fold_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantFoldVerdict {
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
  "billing_cycle", "participant_fold_count", "notice_participant_fold_count",
  "aggregate_participant_fold_count",
  "pending_participant_fold_count", "completed_participant_fold_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_fold_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_fold",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_fold_notice_required", "fold_immutable_required",
  "fold_append_only_required", "fold_confirmation_required",
  "fold_pagination_required", "fold_retention_guardrail_required",
  "fold_reference_required", "fold_not_delete_required",
  "fold_retrievable_required", "fold_source_retained_required",
  "fold_compare_required", "fold_count_match_required",
  "fold_mismatch_blocks_required", "fold_table_pinned_required",
  "fold_zero_width_stripped_required", "fold_whitespace_trimmed_required",
  "fold_homoglyph_folded_required", "fold_unique_required",
  "fold_case_folded_required", "fold_compare_only_required",
  "fold_not_secret_required", "fold_one_based_required",
  "fold_fullwidth_folded_required",
  "fold_whitespace_trimmed_required", "fold_case_separator_order_pinned_required", "fold_collision_not_ignored_required", "fold_no_reuse_after_revoke_required", "fold_idempotent_required", "fold_source_bound_required", "fold_original_preserved_required",
  "fold_not_secret_required",
  "fold_monotonic_required", "fold_contiguous_required",
  "fold_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_fold_opened", "delete_fold_opened",
  "export_fold_enabled", "edit_fold_opened",
  "auto_fold_opened", "delete_on_fold_opened",
  "fold_mismatch_ignored_opened", "fold_skip_opened",
  "fold_gap_ignored_opened", "fold_refold_opened",
  "fold_duplicate_opened", "fold_queue_jump_opened",
  "fold_random_opened", "fold_reverse_opened",
  "fold_freeform_opened", "fold_whitespace_allowed_opened", "fold_value_mutated_opened", "fold_reuse_after_revoke_opened", "fold_homoglyph_allowed_opened",
  "permanent_delete_on_fold_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_fold_opened", "participant_fold_applied", "notice_participant_fold_applied",
  "aggregate_participant_fold_applied", "external_participant_fold_sent",
  "email_participant_fold_sent", "sms_participant_fold_sent", "push_participant_fold_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_fold_bypass_enabled", "auto_participant_fold_enabled",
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
    defects.push(`${prefix}symbol-fold`);
  }
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-fold:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-fold:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}
/** 严格校验参与人折叠声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项折叠/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人折叠未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人折叠复核/已完成/参与人折叠复核总天数/参与人折叠复核剩余/
 *  参与人折叠复核/宽限天数拒), 无参与人折叠 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_fold_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_fold/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_fold_opened/applied/
 *  notice/aggregate 已参与人折叠复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantFoldClaim(input: unknown): ParticipantFoldVerdict {
  const defects: string[] = [];
  const done = (): ParticipantFoldVerdict => ({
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
    (PARTICIPANT_FOLD_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_FOLD_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_FOLD_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-fold-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_fold_count",
    PARTICIPANT_FOLD_LIMITS.count_min, PARTICIPANT_FOLD_LIMITS.count_max, "participant-fold-count");
  const notice = zeroInt("notice_participant_fold_count",
    PARTICIPANT_FOLD_LIMITS.count_min, PARTICIPANT_FOLD_LIMITS.count_max,
    "notice-participant-fold-count");
  const aggregate = zeroInt("aggregate_participant_fold_count",
    PARTICIPANT_FOLD_LIMITS.count_min, PARTICIPANT_FOLD_LIMITS.count_max,
    "aggregate-participant-fold-count");
  const pending = zeroInt("pending_participant_fold_count",
    PARTICIPANT_FOLD_LIMITS.count_min, PARTICIPANT_FOLD_LIMITS.count_max,
    "pending-participant-fold-count");
  const completed = zeroInt("completed_participant_fold_count",
    PARTICIPANT_FOLD_LIMITS.count_min, PARTICIPANT_FOLD_LIMITS.count_max,
    "completed-participant-fold-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-fold-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-folds-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-folds-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_FOLD_LIMITS.reminder_lead_days_min,
    PARTICIPANT_FOLD_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_FOLD_LIMITS.reminder_interval_days_min,
    PARTICIPANT_FOLD_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_FOLD_LIMITS.grace_days_min,
    PARTICIPANT_FOLD_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "fold-overview") {
    defects.push("empty-participant-fold-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_fold_visible", "participant-fold-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_fold", "penalty-on-participant-fold-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_fold_notice_required",
      "participant-fold-notice-not-required"],
    ["fold_immutable_required",
      "fold-not-immutable"],
    ["fold_append_only_required", "fold-not-append-only"],
    ["fold_confirmation_required", "fold-confirmation-not-required"],
    ["fold_pagination_required", "fold-pagination-not-required"],
    ["fold_retention_guardrail_required", "fold-retention-guardrail-not-required"],
    ["fold_reference_required",
      "fold-reference-not-required"],
    ["fold_not_delete_required", "fold-is-delete-allowed"],
    ["fold_retrievable_required", "fold-not-retrievable"],
    ["fold_source_retained_required", "fold-source-not-retained"],
    ["fold_compare_required", "fold-compare-not-required"],
    ["fold_count_match_required", "fold-count-not-matched"],
    ["fold_mismatch_blocks_required", "fold-mismatch-not-blocking"],
    ["fold_table_pinned_required", "fold-algorithm-not-pinned"],
    ["fold_zero_width_stripped_required", "fold-recompute-not-required"],
    ["fold_whitespace_trimmed_required", "fold-value-claimed-shown"],
    ["fold_homoglyph_folded_required", "fold-not-start-one"],
    ["fold_unique_required", "fold-not-unique"],
    ["fold_case_folded_required", "fold-not-stable"],
    ["fold_compare_only_required", "fold-not-total"],
    ["fold_not_secret_required", "fold-tie-breaker-not-pinned"],
    ["fold_one_based_required", "fold-not-ascending"],
    ["fold_fullwidth_folded_required", "fold-not-deterministic"],
    ["fold_whitespace_trimmed_required", "fold-value-not-shown-not-required"],
    ["fold_case_separator_order_pinned_required", "fold-collision-not-ignored-not-required"],
    ["fold_collision_not_ignored_required", "fold-length-not-pinned"],
    ["fold_no_reuse_after_revoke_required", "fold-no-reuse-after-revoke-not-required"],
    ["fold_idempotent_required", "fold-full-length-not-required"],
    ["fold_source_bound_required", "fold-source-bound-not-required"],
    ["fold_original_preserved_required", "fold-input-not-fold"],
    ["fold_not_secret_required", "fold-claimed-credential"],
    ["fold_monotonic_required", "fold-not-monotonic"],
    ["fold_contiguous_required", "fold-not-contiguous"],
    ["fold_no_reuse_after_remove_required", "fold-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_fold_opened", "participant-fold-claimed-opened"],
    ["participant_fold_applied", "participant-fold-claimed-applied"],
    ["notice_participant_fold_applied", "notice-participant-fold-claimed-applied"],
    ["aggregate_participant_fold_applied", "aggregate-participant-fold-claimed-applied"],
    ["external_participant_fold_sent", "external-participant-fold-claimed-sent"],
    ["email_participant_fold_sent", "email-participant-fold-claimed-sent"],
    ["sms_participant_fold_sent", "sms-participant-fold-claimed-sent"],
    ["push_participant_fold_sent", "push-participant-fold-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_fold_bypass_enabled", "participant-fold-bypass-claimed-enabled"],
    ["auto_participant_fold_enabled", "auto-participant-fold-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_fold_opened", "clear-fold-claimed-opened"],
    ["delete_fold_opened", "delete-fold-claimed-opened"],
    ["export_fold_enabled", "export-fold-claimed-enabled"],
    ["edit_fold_opened", "edit-fold-claimed-opened"],
    ["auto_fold_opened", "auto-fold-claimed-opened"],
    ["delete_on_fold_opened", "delete-on-fold-claimed-opened"],
    ["permanent_delete_on_fold_opened",
      "permanent-delete-on-fold-claimed-opened"],
    ["fold_mismatch_ignored_opened",
      "fold-mismatch-ignored-claimed-opened"],
    ["fold_skip_opened", "fold-skip-claimed-opened"],
    ["fold_gap_ignored_opened", "fold-gap-ignored-claimed-opened"],
    ["fold_refold_opened", "fold-refold-claimed-opened"],
    ["fold_duplicate_opened", "fold-duplicate-claimed-opened"],
    ["fold_queue_jump_opened", "fold-queue-jump-claimed-opened"],
    ["fold_random_opened", "fold-random-claimed-opened"],
    ["fold_reverse_opened", "fold-reverse-claimed-opened"],
    ["fold_freeform_opened", "fold-collision-ignored-claimed-opened"],
    ["fold_whitespace_allowed_opened", "fold-value-export-claimed-opened"],
    ["fold_value_mutated_opened", "fold-truncated-compare-claimed-opened"],
    ["fold_reuse_after_revoke_opened", "fold-reuse-after-revoke-claimed-opened"],
    ["fold_homoglyph_allowed_opened", "fold-as-credential-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_FOLD_LIMITS.columns_min ||
        v > PARTICIPANT_FOLD_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_FOLD_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_FOLD_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_FOLD_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_FOLD_LIMITS.badge_count_min ||
              v > PARTICIPANT_FOLD_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-fold" && e.available === true) {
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
/** 当前默认声明: 总览/参与人折叠/参与人折叠可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人折叠复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantFoldClaim(): ParticipantFoldClaim {
  return {
    enabled: true, active_section: "fold-overview",
    sections: PARTICIPANT_FOLD_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_FOLD_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-fold",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_fold_count: 0, notice_participant_fold_count: 0,
    aggregate_participant_fold_count: 0,
    pending_participant_fold_count: 0, completed_participant_fold_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_fold_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_fold: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_fold_notice_required: true,
    fold_immutable_required: true,
    fold_append_only_required: true,
    fold_confirmation_required: true,
    fold_pagination_required: true,
    fold_retention_guardrail_required: true,
    fold_reference_required: true,
    fold_not_delete_required: true,
    fold_retrievable_required: true,
    fold_source_retained_required: true,
    fold_compare_required: true,
    fold_count_match_required: true,
    fold_mismatch_blocks_required: true,
    fold_table_pinned_required: true,
    fold_zero_width_stripped_required: true,
    fold_whitespace_trimmed_required: true,
    fold_homoglyph_folded_required: true,
    fold_unique_required: true,
    fold_case_folded_required: true,
    fold_compare_only_required: true,
    fold_not_secret_required: true,
    fold_one_based_required: true,
    fold_fullwidth_folded_required: true,
    fold_whitespace_trimmed_required: true,
    fold_case_separator_order_pinned_required: true,
    fold_collision_not_ignored_required: true,
    fold_no_reuse_after_revoke_required: true,
    fold_idempotent_required: true,
    fold_source_bound_required: true, fold_original_preserved_required: true, fold_not_secret_required: true,
    fold_monotonic_required: true,
    fold_contiguous_required: true,
    fold_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_fold_opened: false,
    delete_fold_opened: false,
    export_fold_enabled: false,
    edit_fold_opened: false,
    auto_fold_opened: false,
    delete_on_fold_opened: false,
    permanent_delete_on_fold_opened: false,
    fold_mismatch_ignored_opened: false,
    fold_skip_opened: false,
    fold_gap_ignored_opened: false,
    fold_refold_opened: false,
    fold_duplicate_opened: false,
    fold_queue_jump_opened: false,
    fold_random_opened: false,
    fold_reverse_opened: false,
    fold_freeform_opened: false,
    fold_whitespace_allowed_opened: false,
    fold_value_mutated_opened: false,
    fold_reuse_after_revoke_opened: false, fold_homoglyph_allowed_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_fold_opened: false, participant_fold_applied: false,
    notice_participant_fold_applied: false, aggregate_participant_fold_applied: false,
    external_participant_fold_sent: false, email_participant_fold_sent: false,
    sms_participant_fold_sent: false, push_participant_fold_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_fold_bypass_enabled: false, auto_participant_fold_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantFoldLayout(claim: unknown): string[][] {
  if (!validateParticipantFoldClaim(claim).ok) return [];
  const c = claim as ParticipantFoldClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 折叠: 合法启用才出且明标未开卖, 无参与人折叠明标暂无参与人折叠记录. */
export function participantFoldSummary(claim: unknown): string {
  if (!validateParticipantFoldClaim(claim).ok) return "";
  const c = claim as ParticipantFoldClaim;
  if (!c.enabled) return "";
  const total = c.participant_fold_count === 0
    ? "暂无参与人折叠记录" : `${c.participant_fold_count}项参与人折叠`;
  return `参与人折叠 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人折叠须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证折叠不可篡改只追加不改删折叠分页查看保留护栏防误删对账证据须引用原记录折叠须提前通知折叠须确认不清空不编辑不删折叠不导出名单折叠不等于删除折叠可检索找回源数据保留不自动折叠不永久删除折叠须带折叠核对条目数须与参与人数对版不符须阻断不自动生成折叠折叠须钉算法须重算核对不许跳过校验折叠须逐文件比对折叠规则须钉死非折叠须拒比较只认折叠折叠须从一开始多对一碰撞不许忽略放行折叠须单调递增折叠须连续无缺口删除后折叠不许复用缺口不许忽略放行不许重排折叠重复折叠不许忽略放行不自动编排折叠折叠须在范围内折叠不许重复折叠不许有缺口折叠以一为基且全角须折叠不许插队不许随机倒序折叠规则须钉死多对一碰撞不许忽略放行折叠须幂等比较只认折叠非折叠须拒仅掩码预览折叠须唯一不匹配须阻断大小写分隔符字段顺序须钉死不许跳过核对撤销后不复用不许替代形式原值须保留不改写折叠不是秘密不能单独鉴权不许宽松比较折叠表须钉死形式钉死NFKC零宽须剥离首尾空白须修剪同形字须折叠大小写须折叠折叠须幂等原值须保留不改写只供比对折叠不是秘密不能单独鉴权不许空白同形字自由形式不匹配须阻断不许跳过核对撤销后不复用 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantFold(opts: {
  selectedTier?: string; billingCycle?: string;
  participantFoldCount?: number; noticeParticipantFoldCount?: number;
  aggregateParticipantFoldCount?: number;
  pendingParticipantFoldCount?: number; completedParticipantFoldCount?: number;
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
    "selectedTier", "billingCycle", "participantFoldCount", "noticeParticipantFoldCount",
    "aggregateParticipantFoldCount",
    "pendingParticipantFoldCount", "completedParticipantFoldCount", "reminderLeadDays",
    "reminderIntervalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-fold:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-fold");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ParticipantFoldClaim = {
    ...currentParticipantFoldClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantFoldCount !== undefined
      ? { participant_fold_count: opts.participantFoldCount } : {}),
    ...(opts.noticeParticipantFoldCount !== undefined
      ? { notice_participant_fold_count: opts.noticeParticipantFoldCount } : {}),
    ...(opts.aggregateParticipantFoldCount !== undefined
      ? { aggregate_participant_fold_count: opts.aggregateParticipantFoldCount } : {}),
    ...(opts.pendingParticipantFoldCount !== undefined
      ? { pending_participant_fold_count: opts.pendingParticipantFoldCount } : {}),
    ...(opts.completedParticipantFoldCount !== undefined
      ? { completed_participant_fold_count: opts.completedParticipantFoldCount } : {}),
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
  const verdict = validateParticipantFoldClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantFoldLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantFoldSummary(claim) : "参与人折叠静止（减少动态）",
  };
}
