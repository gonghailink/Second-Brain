// Cockpit participant-key core — 参与人密钥层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人密钥复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-key/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/哈希核验/完整性/全量扫描/链条/锚点; 本核管参与人密钥本身(密钥值不存不显/仅指纹掩码/轮换只因真故不按日历/可撤销/权限范围须钉死/不共享不导出密钥值/撤销后不复用)(密钥须从一开始/密钥须唯一/密钥须单调递增/密钥须连续无缺口/删除后密钥不许复用/缺口重排重复不许忽略放行/不自动编排密钥密钥须在范围内密钥不许重复密钥不许有缺口密钥以一为基且须精确不许插队不许随机倒序)(密钥总览/参与人密钥/密钥权限, 仅掩码预览密钥不可篡改只追加不改删密钥分页查看保留护栏须引用原记录密钥不等于删除密钥可检索找回源数据保留密钥须带哈希核对条目数须与参与人数对版不符须阻断不自动生成密钥密钥须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_KEY_SECTION_IDS = [
  "key-overview", "participant-key", "key-permission",
  "confirm-key",
] as const;
export type ParticipantKeySectionId = (typeof PARTICIPANT_KEY_SECTION_IDS)[number];
export const PARTICIPANT_KEY_SECTION_LABELS_ZH: Record<ParticipantKeySectionId, string> = {
  "key-overview": "密钥总览",
  "participant-key": "参与人密钥",
  "key-permission": "密钥权限",
  "confirm-key": "确认密钥",
};
export const PARTICIPANT_KEY_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_KEY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_KEY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantKeySectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantKeyClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantKeySectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_key_count: number; notice_participant_key_count: number;
  aggregate_participant_key_count: number;
  pending_participant_key_count: number; completed_participant_key_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_key_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_key: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_key_notice_required: boolean;
  key_immutable_required: boolean;
  key_append_only_required: boolean;
  key_confirmation_required: boolean;
  key_pagination_required: boolean;
  key_retention_guardrail_required: boolean;
  key_reference_required: boolean;
  key_not_delete_required: boolean;
  key_retrievable_required: boolean;
  key_source_retained_required: boolean;
  key_compare_required: boolean;
  key_count_match_required: boolean;
  key_mismatch_blocks_required: boolean;
  key_algorithm_pinned_required: boolean;
  key_recompute_required: boolean;
  hash_value_not_shown_required: boolean;
  key_start_one_required: boolean;
  key_unique_required: boolean;
  key_within_range_required: boolean;
  key_no_duplicate_required: boolean;
  key_no_gap_required: boolean;
  key_one_based_required: boolean;
  key_exact_required: boolean;
  key_value_not_shown_required: boolean;
  key_value_not_stored_required: boolean;
  key_fingerprint_only_required: boolean;
  key_rotation_on_cause_required: boolean;
  key_revocation_required: boolean;
  key_scope_pinned_required: boolean;
  key_monotonic_required: boolean;
  key_contiguous_required: boolean;
  key_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_key_opened: boolean;
  delete_key_opened: boolean;
  export_key_enabled: boolean;
  edit_key_opened: boolean;
  auto_key_opened: boolean;
  delete_on_key_opened: boolean;
  permanent_delete_on_key_opened: boolean;
  key_mismatch_ignored_opened: boolean;
  key_skip_opened: boolean;
  key_gap_ignored_opened: boolean;
  key_rekey_opened: boolean;
  key_duplicate_opened: boolean;
  key_queue_jump_opened: boolean;
  key_random_opened: boolean;
  key_reverse_opened: boolean;
  key_calendar_rotation_opened: boolean;
  key_value_export_opened: boolean;
  key_shared_opened: boolean;
  key_reuse_after_revoke_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_key_opened: boolean; participant_key_applied: boolean;
  notice_participant_key_applied: boolean; aggregate_participant_key_applied: boolean;
  external_participant_key_sent: boolean; email_participant_key_sent: boolean;
  sms_participant_key_sent: boolean; push_participant_key_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_key_bypass_enabled: boolean; auto_participant_key_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantKeyVerdict {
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
  "billing_cycle", "participant_key_count", "notice_participant_key_count",
  "aggregate_participant_key_count",
  "pending_participant_key_count", "completed_participant_key_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_key_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_key",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_key_notice_required", "key_immutable_required",
  "key_append_only_required", "key_confirmation_required",
  "key_pagination_required", "key_retention_guardrail_required",
  "key_reference_required", "key_not_delete_required",
  "key_retrievable_required", "key_source_retained_required",
  "key_compare_required", "key_count_match_required",
  "key_mismatch_blocks_required", "key_algorithm_pinned_required",
  "key_recompute_required", "hash_value_not_shown_required",
  "key_start_one_required", "key_unique_required",
  "key_within_range_required", "key_no_duplicate_required",
  "key_no_gap_required", "key_one_based_required",
  "key_exact_required",
  "key_value_not_shown_required", "key_value_not_stored_required", "key_fingerprint_only_required", "key_rotation_on_cause_required", "key_revocation_required", "key_scope_pinned_required",
  "key_monotonic_required", "key_contiguous_required",
  "key_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_key_opened", "delete_key_opened",
  "export_key_enabled", "edit_key_opened",
  "auto_key_opened", "delete_on_key_opened",
  "key_mismatch_ignored_opened", "key_skip_opened",
  "key_gap_ignored_opened", "key_rekey_opened",
  "key_duplicate_opened", "key_queue_jump_opened",
  "key_random_opened", "key_reverse_opened",
  "key_calendar_rotation_opened", "key_value_export_opened", "key_shared_opened", "key_reuse_after_revoke_opened",
  "permanent_delete_on_key_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_key_opened", "participant_key_applied", "notice_participant_key_applied",
  "aggregate_participant_key_applied", "external_participant_key_sent",
  "email_participant_key_sent", "sms_participant_key_sent", "push_participant_key_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_key_bypass_enabled", "auto_participant_key_enabled",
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
/** 严格校验参与人密钥声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项密钥/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人密钥未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人密钥复核/已完成/参与人密钥复核总天数/参与人密钥复核剩余/
 *  参与人密钥复核/宽限天数拒), 无参与人密钥 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_key_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_key/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_key_opened/applied/
 *  notice/aggregate 已参与人密钥复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantKeyClaim(input: unknown): ParticipantKeyVerdict {
  const defects: string[] = [];
  const done = (): ParticipantKeyVerdict => ({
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
    (PARTICIPANT_KEY_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_KEY_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_KEY_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-key-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_key_count",
    PARTICIPANT_KEY_LIMITS.count_min, PARTICIPANT_KEY_LIMITS.count_max, "participant-key-count");
  const notice = zeroInt("notice_participant_key_count",
    PARTICIPANT_KEY_LIMITS.count_min, PARTICIPANT_KEY_LIMITS.count_max,
    "notice-participant-key-count");
  const aggregate = zeroInt("aggregate_participant_key_count",
    PARTICIPANT_KEY_LIMITS.count_min, PARTICIPANT_KEY_LIMITS.count_max,
    "aggregate-participant-key-count");
  const pending = zeroInt("pending_participant_key_count",
    PARTICIPANT_KEY_LIMITS.count_min, PARTICIPANT_KEY_LIMITS.count_max,
    "pending-participant-key-count");
  const completed = zeroInt("completed_participant_key_count",
    PARTICIPANT_KEY_LIMITS.count_min, PARTICIPANT_KEY_LIMITS.count_max,
    "completed-participant-key-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-key-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-keys-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-keys-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_KEY_LIMITS.reminder_lead_days_min,
    PARTICIPANT_KEY_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_KEY_LIMITS.reminder_interval_days_min,
    PARTICIPANT_KEY_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_KEY_LIMITS.grace_days_min,
    PARTICIPANT_KEY_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "key-overview") {
    defects.push("empty-participant-key-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_key_visible", "participant-key-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_key", "penalty-on-participant-key-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_key_notice_required",
      "participant-key-notice-not-required"],
    ["key_immutable_required",
      "key-not-immutable"],
    ["key_append_only_required", "key-not-append-only"],
    ["key_confirmation_required", "key-confirmation-not-required"],
    ["key_pagination_required", "key-pagination-not-required"],
    ["key_retention_guardrail_required", "key-retention-guardrail-not-required"],
    ["key_reference_required",
      "key-reference-not-required"],
    ["key_not_delete_required", "key-is-delete-allowed"],
    ["key_retrievable_required", "key-not-retrievable"],
    ["key_source_retained_required", "key-source-not-retained"],
    ["key_compare_required", "key-compare-not-required"],
    ["key_count_match_required", "key-count-not-matched"],
    ["key_mismatch_blocks_required", "key-mismatch-not-blocking"],
    ["key_algorithm_pinned_required", "key-algorithm-not-pinned"],
    ["key_recompute_required", "key-recompute-not-required"],
    ["hash_value_not_shown_required", "hash-value-claimed-shown"],
    ["key_start_one_required", "key-not-start-one"],
    ["key_unique_required", "key-not-unique"],
    ["key_within_range_required", "key-not-stable"],
    ["key_no_duplicate_required", "key-not-total"],
    ["key_no_gap_required", "key-tie-breaker-not-pinned"],
    ["key_one_based_required", "key-not-ascending"],
    ["key_exact_required", "key-not-deterministic"],
    ["key_value_not_shown_required", "key-value-not-shown-not-required"],
    ["key_value_not_stored_required", "key-value-not-stored-not-required"],
    ["key_fingerprint_only_required", "key-fingerprint-only-not-required"],
    ["key_rotation_on_cause_required", "key-rotation-on-cause-not-required"],
    ["key_revocation_required", "key-revocation-not-required"],
    ["key_scope_pinned_required", "key-scope-pinned-not-required"],
    ["key_monotonic_required", "key-not-monotonic"],
    ["key_contiguous_required", "key-not-contiguous"],
    ["key_no_reuse_after_remove_required", "key-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_key_opened", "participant-key-claimed-opened"],
    ["participant_key_applied", "participant-key-claimed-applied"],
    ["notice_participant_key_applied", "notice-participant-key-claimed-applied"],
    ["aggregate_participant_key_applied", "aggregate-participant-key-claimed-applied"],
    ["external_participant_key_sent", "external-participant-key-claimed-sent"],
    ["email_participant_key_sent", "email-participant-key-claimed-sent"],
    ["sms_participant_key_sent", "sms-participant-key-claimed-sent"],
    ["push_participant_key_sent", "push-participant-key-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_key_bypass_enabled", "participant-key-bypass-claimed-enabled"],
    ["auto_participant_key_enabled", "auto-participant-key-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_key_opened", "clear-key-claimed-opened"],
    ["delete_key_opened", "delete-key-claimed-opened"],
    ["export_key_enabled", "export-key-claimed-enabled"],
    ["edit_key_opened", "edit-key-claimed-opened"],
    ["auto_key_opened", "auto-key-claimed-opened"],
    ["delete_on_key_opened", "delete-on-key-claimed-opened"],
    ["permanent_delete_on_key_opened",
      "permanent-delete-on-key-claimed-opened"],
    ["key_mismatch_ignored_opened",
      "key-mismatch-ignored-claimed-opened"],
    ["key_skip_opened", "key-skip-claimed-opened"],
    ["key_gap_ignored_opened", "key-gap-ignored-claimed-opened"],
    ["key_rekey_opened", "key-rekey-claimed-opened"],
    ["key_duplicate_opened", "key-duplicate-claimed-opened"],
    ["key_queue_jump_opened", "key-queue-jump-claimed-opened"],
    ["key_random_opened", "key-random-claimed-opened"],
    ["key_reverse_opened", "key-reverse-claimed-opened"],
    ["key_calendar_rotation_opened", "key-calendar-rotation-claimed-opened"],
    ["key_value_export_opened", "key-value-export-claimed-opened"],
    ["key_shared_opened", "key-shared-claimed-opened"],
    ["key_reuse_after_revoke_opened", "key-reuse-after-revoke-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_KEY_LIMITS.columns_min ||
        v > PARTICIPANT_KEY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_KEY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_KEY_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_KEY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_KEY_LIMITS.badge_count_min ||
              v > PARTICIPANT_KEY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-key" && e.available === true) {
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
/** 当前默认声明: 总览/参与人密钥/参与人密钥可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人密钥复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantKeyClaim(): ParticipantKeyClaim {
  return {
    enabled: true, active_section: "key-overview",
    sections: PARTICIPANT_KEY_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_KEY_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-key",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_key_count: 0, notice_participant_key_count: 0,
    aggregate_participant_key_count: 0,
    pending_participant_key_count: 0, completed_participant_key_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_key_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_key: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_key_notice_required: true,
    key_immutable_required: true,
    key_append_only_required: true,
    key_confirmation_required: true,
    key_pagination_required: true,
    key_retention_guardrail_required: true,
    key_reference_required: true,
    key_not_delete_required: true,
    key_retrievable_required: true,
    key_source_retained_required: true,
    key_compare_required: true,
    key_count_match_required: true,
    key_mismatch_blocks_required: true,
    key_algorithm_pinned_required: true,
    key_recompute_required: true,
    hash_value_not_shown_required: true,
    key_start_one_required: true,
    key_unique_required: true,
    key_within_range_required: true,
    key_no_duplicate_required: true,
    key_no_gap_required: true,
    key_one_based_required: true,
    key_exact_required: true,
    key_value_not_shown_required: true,
    key_value_not_stored_required: true,
    key_fingerprint_only_required: true,
    key_rotation_on_cause_required: true,
    key_revocation_required: true,
    key_scope_pinned_required: true,
    key_monotonic_required: true,
    key_contiguous_required: true,
    key_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_key_opened: false,
    delete_key_opened: false,
    export_key_enabled: false,
    edit_key_opened: false,
    auto_key_opened: false,
    delete_on_key_opened: false,
    permanent_delete_on_key_opened: false,
    key_mismatch_ignored_opened: false,
    key_skip_opened: false,
    key_gap_ignored_opened: false,
    key_rekey_opened: false,
    key_duplicate_opened: false,
    key_queue_jump_opened: false,
    key_random_opened: false,
    key_reverse_opened: false,
    key_calendar_rotation_opened: false,
    key_value_export_opened: false,
    key_shared_opened: false,
    key_reuse_after_revoke_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_key_opened: false, participant_key_applied: false,
    notice_participant_key_applied: false, aggregate_participant_key_applied: false,
    external_participant_key_sent: false, email_participant_key_sent: false,
    sms_participant_key_sent: false, push_participant_key_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_key_bypass_enabled: false, auto_participant_key_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantKeyLayout(claim: unknown): string[][] {
  if (!validateParticipantKeyClaim(claim).ok) return [];
  const c = claim as ParticipantKeyClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人密钥明标暂无参与人密钥记录. */
export function participantKeySummary(claim: unknown): string {
  if (!validateParticipantKeyClaim(claim).ok) return "";
  const c = claim as ParticipantKeyClaim;
  if (!c.enabled) return "";
  const total = c.participant_key_count === 0
    ? "暂无参与人密钥记录" : `${c.participant_key_count}项参与人密钥`;
  return `参与人密钥 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人密钥须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证密钥不可篡改只追加不改删密钥分页查看保留护栏防误删对账证据须引用原记录密钥须提前通知密钥须确认不清空不编辑不删密钥不导出名单密钥不等于删除密钥可检索找回源数据保留不自动密钥不永久删除密钥须带哈希核对条目数须与参与人数对版不符须阻断不自动生成密钥密钥须钉算法须重算核对不许跳过校验密钥须逐文件比对哈希算法须钉死哈希值不显须重算比对密钥须从一开始密钥须唯一密钥须单调递增密钥须连续无缺口删除后密钥不许复用缺口不许忽略放行不许重排密钥重复密钥不许忽略放行不自动编排密钥密钥须在范围内密钥不许重复密钥不许有缺口密钥以一为基且须精确不许插队不许随机倒序密钥值不存不显仅指纹掩码轮换只因真故不按日历可撤销权限范围须钉死不共享不导出密钥值撤销后不复用 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantKey(opts: {
  selectedTier?: string; billingCycle?: string;
  participantKeyCount?: number; noticeParticipantKeyCount?: number;
  aggregateParticipantKeyCount?: number;
  pendingParticipantKeyCount?: number; completedParticipantKeyCount?: number;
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
    "selectedTier", "billingCycle", "participantKeyCount", "noticeParticipantKeyCount",
    "aggregateParticipantKeyCount",
    "pendingParticipantKeyCount", "completedParticipantKeyCount", "reminderLeadDays",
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
  const claim: ParticipantKeyClaim = {
    ...currentParticipantKeyClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantKeyCount !== undefined
      ? { participant_key_count: opts.participantKeyCount } : {}),
    ...(opts.noticeParticipantKeyCount !== undefined
      ? { notice_participant_key_count: opts.noticeParticipantKeyCount } : {}),
    ...(opts.aggregateParticipantKeyCount !== undefined
      ? { aggregate_participant_key_count: opts.aggregateParticipantKeyCount } : {}),
    ...(opts.pendingParticipantKeyCount !== undefined
      ? { pending_participant_key_count: opts.pendingParticipantKeyCount } : {}),
    ...(opts.completedParticipantKeyCount !== undefined
      ? { completed_participant_key_count: opts.completedParticipantKeyCount } : {}),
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
  const verdict = validateParticipantKeyClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantKeyLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantKeySummary(claim) : "参与人密钥静止（减少动态）",
  };
}
