// Cockpit participant-digest core — 参与人摘要层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人摘要复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-digest/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/哈希核验/完整性/全量扫描/链条/锚点; 本核管参与人摘要本身(摘要算法须钉死/摘要长度须钉死/须全长比对不许截断/须重算比对/摘要值不显仅掩码预览/摘要须唯一/不匹配须阻断/碰撞不许忽略放行/不许跳过核对/撤销后不复用/不导出摘要值)(摘要须从一开始/摘要须唯一/摘要须单调递增/摘要须连续无缺口/删除后摘要不许复用/缺口重排重复不许忽略放行/不自动编排摘要摘要须在范围内摘要不许重复摘要不许有缺口摘要以一为基且须精确不许插队不许随机倒序)(摘要总览/参与人摘要/摘要权限, 仅掩码预览摘要不可篡改只追加不改删摘要分页查看保留护栏须引用原记录摘要不等于删除摘要可检索找回源数据保留摘要须带哈希核对条目数须与参与人数对版不符须阻断不自动生成摘要摘要须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_DIGEST_SECTION_IDS = [
  "digest-overview", "participant-digest", "digest-permission",
  "confirm-digest",
] as const;
export type ParticipantDigestSectionId = (typeof PARTICIPANT_DIGEST_SECTION_IDS)[number];
export const PARTICIPANT_DIGEST_SECTION_LABELS_ZH: Record<ParticipantDigestSectionId, string> = {
  "digest-overview": "摘要总览",
  "participant-digest": "参与人摘要",
  "digest-permission": "摘要权限",
  "confirm-digest": "确认摘要",
};
export const PARTICIPANT_DIGEST_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_DIGEST_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_DIGEST_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantDigestSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantDigestClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantDigestSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_digest_count: number; notice_participant_digest_count: number;
  aggregate_participant_digest_count: number;
  pending_participant_digest_count: number; completed_participant_digest_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_digest_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_digest: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_digest_notice_required: boolean;
  digest_immutable_required: boolean;
  digest_append_only_required: boolean;
  digest_confirmation_required: boolean;
  digest_pagination_required: boolean;
  digest_retention_guardrail_required: boolean;
  digest_reference_required: boolean;
  digest_not_delete_required: boolean;
  digest_retrievable_required: boolean;
  digest_source_retained_required: boolean;
  digest_compare_required: boolean;
  digest_count_match_required: boolean;
  digest_mismatch_blocks_required: boolean;
  digest_algorithm_pinned_required: boolean;
  digest_recompute_required: boolean;
  hash_value_not_shown_required: boolean;
  digest_start_one_required: boolean;
  digest_unique_required: boolean;
  digest_within_range_required: boolean;
  digest_no_duplicate_required: boolean;
  digest_no_gap_required: boolean;
  digest_one_based_required: boolean;
  digest_exact_required: boolean;
  digest_value_not_shown_required: boolean;
  digest_collision_not_ignored_required: boolean;
  digest_length_pinned_required: boolean;
  digest_no_reuse_after_revoke_required: boolean;
  digest_full_length_required: boolean;
  digest_source_bound_required: boolean;
  digest_monotonic_required: boolean;
  digest_contiguous_required: boolean;
  digest_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_digest_opened: boolean;
  delete_digest_opened: boolean;
  export_digest_enabled: boolean;
  edit_digest_opened: boolean;
  auto_digest_opened: boolean;
  delete_on_digest_opened: boolean;
  permanent_delete_on_digest_opened: boolean;
  digest_mismatch_ignored_opened: boolean;
  digest_skip_opened: boolean;
  digest_gap_ignored_opened: boolean;
  digest_redigest_opened: boolean;
  digest_duplicate_opened: boolean;
  digest_queue_jump_opened: boolean;
  digest_random_opened: boolean;
  digest_reverse_opened: boolean;
  digest_collision_ignored_opened: boolean;
  digest_value_export_opened: boolean;
  digest_truncated_compare_opened: boolean;
  digest_reuse_after_revoke_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_digest_opened: boolean; participant_digest_applied: boolean;
  notice_participant_digest_applied: boolean; aggregate_participant_digest_applied: boolean;
  external_participant_digest_sent: boolean; email_participant_digest_sent: boolean;
  sms_participant_digest_sent: boolean; push_participant_digest_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_digest_bypass_enabled: boolean; auto_participant_digest_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantDigestVerdict {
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
  "billing_cycle", "participant_digest_count", "notice_participant_digest_count",
  "aggregate_participant_digest_count",
  "pending_participant_digest_count", "completed_participant_digest_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_digest_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_digest",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_digest_notice_required", "digest_immutable_required",
  "digest_append_only_required", "digest_confirmation_required",
  "digest_pagination_required", "digest_retention_guardrail_required",
  "digest_reference_required", "digest_not_delete_required",
  "digest_retrievable_required", "digest_source_retained_required",
  "digest_compare_required", "digest_count_match_required",
  "digest_mismatch_blocks_required", "digest_algorithm_pinned_required",
  "digest_recompute_required", "hash_value_not_shown_required",
  "digest_start_one_required", "digest_unique_required",
  "digest_within_range_required", "digest_no_duplicate_required",
  "digest_no_gap_required", "digest_one_based_required",
  "digest_exact_required",
  "digest_value_not_shown_required", "digest_collision_not_ignored_required", "digest_length_pinned_required", "digest_no_reuse_after_revoke_required", "digest_full_length_required", "digest_source_bound_required",
  "digest_monotonic_required", "digest_contiguous_required",
  "digest_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_digest_opened", "delete_digest_opened",
  "export_digest_enabled", "edit_digest_opened",
  "auto_digest_opened", "delete_on_digest_opened",
  "digest_mismatch_ignored_opened", "digest_skip_opened",
  "digest_gap_ignored_opened", "digest_redigest_opened",
  "digest_duplicate_opened", "digest_queue_jump_opened",
  "digest_random_opened", "digest_reverse_opened",
  "digest_collision_ignored_opened", "digest_value_export_opened", "digest_truncated_compare_opened", "digest_reuse_after_revoke_opened",
  "permanent_delete_on_digest_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_digest_opened", "participant_digest_applied", "notice_participant_digest_applied",
  "aggregate_participant_digest_applied", "external_participant_digest_sent",
  "email_participant_digest_sent", "sms_participant_digest_sent", "push_participant_digest_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_digest_bypass_enabled", "auto_participant_digest_enabled",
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
    defects.push(`${prefix}symbol-digest`);
  }
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-digest:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-digest:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}
/** 严格校验参与人摘要声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项摘要/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人摘要未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人摘要复核/已完成/参与人摘要复核总天数/参与人摘要复核剩余/
 *  参与人摘要复核/宽限天数拒), 无参与人摘要 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_digest_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_digest/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_digest_opened/applied/
 *  notice/aggregate 已参与人摘要复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantDigestClaim(input: unknown): ParticipantDigestVerdict {
  const defects: string[] = [];
  const done = (): ParticipantDigestVerdict => ({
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
    (PARTICIPANT_DIGEST_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_DIGEST_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_DIGEST_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-digest-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_digest_count",
    PARTICIPANT_DIGEST_LIMITS.count_min, PARTICIPANT_DIGEST_LIMITS.count_max, "participant-digest-count");
  const notice = zeroInt("notice_participant_digest_count",
    PARTICIPANT_DIGEST_LIMITS.count_min, PARTICIPANT_DIGEST_LIMITS.count_max,
    "notice-participant-digest-count");
  const aggregate = zeroInt("aggregate_participant_digest_count",
    PARTICIPANT_DIGEST_LIMITS.count_min, PARTICIPANT_DIGEST_LIMITS.count_max,
    "aggregate-participant-digest-count");
  const pending = zeroInt("pending_participant_digest_count",
    PARTICIPANT_DIGEST_LIMITS.count_min, PARTICIPANT_DIGEST_LIMITS.count_max,
    "pending-participant-digest-count");
  const completed = zeroInt("completed_participant_digest_count",
    PARTICIPANT_DIGEST_LIMITS.count_min, PARTICIPANT_DIGEST_LIMITS.count_max,
    "completed-participant-digest-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-digest-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-digests-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-digests-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_DIGEST_LIMITS.reminder_lead_days_min,
    PARTICIPANT_DIGEST_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_DIGEST_LIMITS.reminder_interval_days_min,
    PARTICIPANT_DIGEST_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_DIGEST_LIMITS.grace_days_min,
    PARTICIPANT_DIGEST_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "digest-overview") {
    defects.push("empty-participant-digest-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_digest_visible", "participant-digest-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_digest", "penalty-on-participant-digest-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_digest_notice_required",
      "participant-digest-notice-not-required"],
    ["digest_immutable_required",
      "digest-not-immutable"],
    ["digest_append_only_required", "digest-not-append-only"],
    ["digest_confirmation_required", "digest-confirmation-not-required"],
    ["digest_pagination_required", "digest-pagination-not-required"],
    ["digest_retention_guardrail_required", "digest-retention-guardrail-not-required"],
    ["digest_reference_required",
      "digest-reference-not-required"],
    ["digest_not_delete_required", "digest-is-delete-allowed"],
    ["digest_retrievable_required", "digest-not-retrievable"],
    ["digest_source_retained_required", "digest-source-not-retained"],
    ["digest_compare_required", "digest-compare-not-required"],
    ["digest_count_match_required", "digest-count-not-matched"],
    ["digest_mismatch_blocks_required", "digest-mismatch-not-blocking"],
    ["digest_algorithm_pinned_required", "digest-algorithm-not-pinned"],
    ["digest_recompute_required", "digest-recompute-not-required"],
    ["hash_value_not_shown_required", "hash-value-claimed-shown"],
    ["digest_start_one_required", "digest-not-start-one"],
    ["digest_unique_required", "digest-not-unique"],
    ["digest_within_range_required", "digest-not-stable"],
    ["digest_no_duplicate_required", "digest-not-total"],
    ["digest_no_gap_required", "digest-tie-breaker-not-pinned"],
    ["digest_one_based_required", "digest-not-ascending"],
    ["digest_exact_required", "digest-not-deterministic"],
    ["digest_value_not_shown_required", "digest-value-not-shown-not-required"],
    ["digest_collision_not_ignored_required", "digest-collision-not-ignored-not-required"],
    ["digest_length_pinned_required", "digest-length-not-pinned"],
    ["digest_no_reuse_after_revoke_required", "digest-no-reuse-after-revoke-not-required"],
    ["digest_full_length_required", "digest-full-length-not-required"],
    ["digest_source_bound_required", "digest-source-bound-not-required"],
    ["digest_monotonic_required", "digest-not-monotonic"],
    ["digest_contiguous_required", "digest-not-contiguous"],
    ["digest_no_reuse_after_remove_required", "digest-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_digest_opened", "participant-digest-claimed-opened"],
    ["participant_digest_applied", "participant-digest-claimed-applied"],
    ["notice_participant_digest_applied", "notice-participant-digest-claimed-applied"],
    ["aggregate_participant_digest_applied", "aggregate-participant-digest-claimed-applied"],
    ["external_participant_digest_sent", "external-participant-digest-claimed-sent"],
    ["email_participant_digest_sent", "email-participant-digest-claimed-sent"],
    ["sms_participant_digest_sent", "sms-participant-digest-claimed-sent"],
    ["push_participant_digest_sent", "push-participant-digest-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_digest_bypass_enabled", "participant-digest-bypass-claimed-enabled"],
    ["auto_participant_digest_enabled", "auto-participant-digest-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_digest_opened", "clear-digest-claimed-opened"],
    ["delete_digest_opened", "delete-digest-claimed-opened"],
    ["export_digest_enabled", "export-digest-claimed-enabled"],
    ["edit_digest_opened", "edit-digest-claimed-opened"],
    ["auto_digest_opened", "auto-digest-claimed-opened"],
    ["delete_on_digest_opened", "delete-on-digest-claimed-opened"],
    ["permanent_delete_on_digest_opened",
      "permanent-delete-on-digest-claimed-opened"],
    ["digest_mismatch_ignored_opened",
      "digest-mismatch-ignored-claimed-opened"],
    ["digest_skip_opened", "digest-skip-claimed-opened"],
    ["digest_gap_ignored_opened", "digest-gap-ignored-claimed-opened"],
    ["digest_redigest_opened", "digest-redigest-claimed-opened"],
    ["digest_duplicate_opened", "digest-duplicate-claimed-opened"],
    ["digest_queue_jump_opened", "digest-queue-jump-claimed-opened"],
    ["digest_random_opened", "digest-random-claimed-opened"],
    ["digest_reverse_opened", "digest-reverse-claimed-opened"],
    ["digest_collision_ignored_opened", "digest-collision-ignored-claimed-opened"],
    ["digest_value_export_opened", "digest-value-export-claimed-opened"],
    ["digest_truncated_compare_opened", "digest-truncated-compare-claimed-opened"],
    ["digest_reuse_after_revoke_opened", "digest-reuse-after-revoke-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_DIGEST_LIMITS.columns_min ||
        v > PARTICIPANT_DIGEST_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_DIGEST_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_DIGEST_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_DIGEST_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_DIGEST_LIMITS.badge_count_min ||
              v > PARTICIPANT_DIGEST_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-digest" && e.available === true) {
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
/** 当前默认声明: 总览/参与人摘要/参与人摘要可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人摘要复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantDigestClaim(): ParticipantDigestClaim {
  return {
    enabled: true, active_section: "digest-overview",
    sections: PARTICIPANT_DIGEST_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_DIGEST_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-digest",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_digest_count: 0, notice_participant_digest_count: 0,
    aggregate_participant_digest_count: 0,
    pending_participant_digest_count: 0, completed_participant_digest_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_digest_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_digest: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_digest_notice_required: true,
    digest_immutable_required: true,
    digest_append_only_required: true,
    digest_confirmation_required: true,
    digest_pagination_required: true,
    digest_retention_guardrail_required: true,
    digest_reference_required: true,
    digest_not_delete_required: true,
    digest_retrievable_required: true,
    digest_source_retained_required: true,
    digest_compare_required: true,
    digest_count_match_required: true,
    digest_mismatch_blocks_required: true,
    digest_algorithm_pinned_required: true,
    digest_recompute_required: true,
    hash_value_not_shown_required: true,
    digest_start_one_required: true,
    digest_unique_required: true,
    digest_within_range_required: true,
    digest_no_duplicate_required: true,
    digest_no_gap_required: true,
    digest_one_based_required: true,
    digest_exact_required: true,
    digest_value_not_shown_required: true,
    digest_collision_not_ignored_required: true,
    digest_length_pinned_required: true,
    digest_no_reuse_after_revoke_required: true,
    digest_full_length_required: true,
    digest_source_bound_required: true,
    digest_monotonic_required: true,
    digest_contiguous_required: true,
    digest_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_digest_opened: false,
    delete_digest_opened: false,
    export_digest_enabled: false,
    edit_digest_opened: false,
    auto_digest_opened: false,
    delete_on_digest_opened: false,
    permanent_delete_on_digest_opened: false,
    digest_mismatch_ignored_opened: false,
    digest_skip_opened: false,
    digest_gap_ignored_opened: false,
    digest_redigest_opened: false,
    digest_duplicate_opened: false,
    digest_queue_jump_opened: false,
    digest_random_opened: false,
    digest_reverse_opened: false,
    digest_collision_ignored_opened: false,
    digest_value_export_opened: false,
    digest_truncated_compare_opened: false,
    digest_reuse_after_revoke_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_digest_opened: false, participant_digest_applied: false,
    notice_participant_digest_applied: false, aggregate_participant_digest_applied: false,
    external_participant_digest_sent: false, email_participant_digest_sent: false,
    sms_participant_digest_sent: false, push_participant_digest_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_digest_bypass_enabled: false, auto_participant_digest_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantDigestLayout(claim: unknown): string[][] {
  if (!validateParticipantDigestClaim(claim).ok) return [];
  const c = claim as ParticipantDigestClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人摘要明标暂无参与人摘要记录. */
export function participantDigestSummary(claim: unknown): string {
  if (!validateParticipantDigestClaim(claim).ok) return "";
  const c = claim as ParticipantDigestClaim;
  if (!c.enabled) return "";
  const total = c.participant_digest_count === 0
    ? "暂无参与人摘要记录" : `${c.participant_digest_count}项参与人摘要`;
  return `参与人摘要 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人摘要须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证摘要不可篡改只追加不改删摘要分页查看保留护栏防误删对账证据须引用原记录摘要须提前通知摘要须确认不清空不编辑不删摘要不导出名单摘要不等于删除摘要可检索找回源数据保留不自动摘要不永久删除摘要须带哈希核对条目数须与参与人数对版不符须阻断不自动生成摘要摘要须钉算法须重算核对不许跳过校验摘要须逐文件比对哈希算法须钉死哈希值不显须重算比对摘要须从一开始摘要须唯一摘要须单调递增摘要须连续无缺口删除后摘要不许复用缺口不许忽略放行不许重排摘要重复摘要不许忽略放行不自动编排摘要摘要须在范围内摘要不许重复摘要不许有缺口摘要以一为基且须精确不许插队不许随机倒序摘要算法须钉死摘要长度须钉死须全长比对不许截断须重算比对摘要值不显仅掩码预览摘要须唯一不匹配须阻断碰撞不许忽略放行不许跳过核对撤销后不复用不导出摘要值 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantDigest(opts: {
  selectedTier?: string; billingCycle?: string;
  participantDigestCount?: number; noticeParticipantDigestCount?: number;
  aggregateParticipantDigestCount?: number;
  pendingParticipantDigestCount?: number; completedParticipantDigestCount?: number;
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
    "selectedTier", "billingCycle", "participantDigestCount", "noticeParticipantDigestCount",
    "aggregateParticipantDigestCount",
    "pendingParticipantDigestCount", "completedParticipantDigestCount", "reminderLeadDays",
    "reminderIntervalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-digest:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-digest");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ParticipantDigestClaim = {
    ...currentParticipantDigestClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantDigestCount !== undefined
      ? { participant_digest_count: opts.participantDigestCount } : {}),
    ...(opts.noticeParticipantDigestCount !== undefined
      ? { notice_participant_digest_count: opts.noticeParticipantDigestCount } : {}),
    ...(opts.aggregateParticipantDigestCount !== undefined
      ? { aggregate_participant_digest_count: opts.aggregateParticipantDigestCount } : {}),
    ...(opts.pendingParticipantDigestCount !== undefined
      ? { pending_participant_digest_count: opts.pendingParticipantDigestCount } : {}),
    ...(opts.completedParticipantDigestCount !== undefined
      ? { completed_participant_digest_count: opts.completedParticipantDigestCount } : {}),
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
  const verdict = validateParticipantDigestClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantDigestLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantDigestSummary(claim) : "参与人摘要静止（减少动态）",
  };
}
