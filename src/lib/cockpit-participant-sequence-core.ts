// Cockpit participant-sequence core — 参与人序号层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人序号复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-sequence/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/哈希核验/完整性/全量扫描/链条/锚点; 本核管参与人序号本身(序号须从一开始/序号须唯一/序号须单调递增/序号须连续无缺口/删除后序号不许复用/缺口重排重复不许忽略放行/不自动编序号)(序号总览/参与人序号/序号权限, 仅掩码预览序号不可篡改只追加不改删序号分页查看保留护栏须引用原记录序号不等于删除序号可检索找回源数据保留序号须带哈希核对条目数须与参与人数对版不符须阻断不自动生成序号序号须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_SEQUENCE_SECTION_IDS = [
  "sequence-overview", "participant-sequence", "sequence-permission",
  "confirm-sequence",
] as const;
export type ParticipantSequenceSectionId = (typeof PARTICIPANT_SEQUENCE_SECTION_IDS)[number];
export const PARTICIPANT_SEQUENCE_SECTION_LABELS_ZH: Record<ParticipantSequenceSectionId, string> = {
  "sequence-overview": "序号总览",
  "participant-sequence": "参与人序号",
  "sequence-permission": "序号权限",
  "confirm-sequence": "确认序号",
};
export const PARTICIPANT_SEQUENCE_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_SEQUENCE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_SEQUENCE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantSequenceSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantSequenceClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantSequenceSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_sequence_count: number; notice_participant_sequence_count: number;
  aggregate_participant_sequence_count: number;
  pending_participant_sequence_count: number; completed_participant_sequence_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_sequence_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_sequence: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_sequence_notice_required: boolean;
  sequence_immutable_required: boolean;
  sequence_append_only_required: boolean;
  sequence_confirmation_required: boolean;
  sequence_pagination_required: boolean;
  sequence_retention_guardrail_required: boolean;
  sequence_reference_required: boolean;
  sequence_not_delete_required: boolean;
  sequence_retrievable_required: boolean;
  sequence_source_retained_required: boolean;
  sequence_compare_required: boolean;
  sequence_count_match_required: boolean;
  sequence_mismatch_blocks_required: boolean;
  sequence_algorithm_pinned_required: boolean;
  sequence_recompute_required: boolean;
  hash_value_not_shown_required: boolean;
  sequence_start_one_required: boolean;
  sequence_unique_required: boolean;
  sequence_monotonic_required: boolean;
  sequence_contiguous_required: boolean;
  sequence_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_sequence_opened: boolean;
  delete_sequence_opened: boolean;
  export_sequence_enabled: boolean;
  edit_sequence_opened: boolean;
  auto_sequence_opened: boolean;
  delete_on_sequence_opened: boolean;
  permanent_delete_on_sequence_opened: boolean;
  sequence_mismatch_ignored_opened: boolean;
  sequence_skip_opened: boolean;
  sequence_gap_ignored_opened: boolean;
  sequence_reorder_opened: boolean;
  sequence_duplicate_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_sequence_opened: boolean; participant_sequence_applied: boolean;
  notice_participant_sequence_applied: boolean; aggregate_participant_sequence_applied: boolean;
  external_participant_sequence_sent: boolean; email_participant_sequence_sent: boolean;
  sms_participant_sequence_sent: boolean; push_participant_sequence_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_sequence_bypass_enabled: boolean; auto_participant_sequence_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantSequenceVerdict {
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
  "billing_cycle", "participant_sequence_count", "notice_participant_sequence_count",
  "aggregate_participant_sequence_count",
  "pending_participant_sequence_count", "completed_participant_sequence_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_sequence_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_sequence",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_sequence_notice_required", "sequence_immutable_required",
  "sequence_append_only_required", "sequence_confirmation_required",
  "sequence_pagination_required", "sequence_retention_guardrail_required",
  "sequence_reference_required", "sequence_not_delete_required",
  "sequence_retrievable_required", "sequence_source_retained_required",
  "sequence_compare_required", "sequence_count_match_required",
  "sequence_mismatch_blocks_required", "sequence_algorithm_pinned_required",
  "sequence_recompute_required", "hash_value_not_shown_required",
  "sequence_start_one_required", "sequence_unique_required",
  "sequence_monotonic_required", "sequence_contiguous_required",
  "sequence_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_sequence_opened", "delete_sequence_opened",
  "export_sequence_enabled", "edit_sequence_opened",
  "auto_sequence_opened", "delete_on_sequence_opened",
  "sequence_mismatch_ignored_opened", "sequence_skip_opened",
  "sequence_gap_ignored_opened", "sequence_reorder_opened",
  "sequence_duplicate_opened",
  "permanent_delete_on_sequence_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_sequence_opened", "participant_sequence_applied", "notice_participant_sequence_applied",
  "aggregate_participant_sequence_applied", "external_participant_sequence_sent",
  "email_participant_sequence_sent", "sms_participant_sequence_sent", "push_participant_sequence_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_sequence_bypass_enabled", "auto_participant_sequence_enabled",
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
/** 严格校验参与人序号声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人序号未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人序号复核/已完成/参与人序号复核总天数/参与人序号复核剩余/
 *  参与人序号复核/宽限天数拒), 无参与人序号 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_sequence_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_sequence/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_sequence_opened/applied/
 *  notice/aggregate 已参与人序号复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantSequenceClaim(input: unknown): ParticipantSequenceVerdict {
  const defects: string[] = [];
  const done = (): ParticipantSequenceVerdict => ({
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
    (PARTICIPANT_SEQUENCE_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_SEQUENCE_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_SEQUENCE_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-sequence-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_sequence_count",
    PARTICIPANT_SEQUENCE_LIMITS.count_min, PARTICIPANT_SEQUENCE_LIMITS.count_max, "participant-sequence-count");
  const notice = zeroInt("notice_participant_sequence_count",
    PARTICIPANT_SEQUENCE_LIMITS.count_min, PARTICIPANT_SEQUENCE_LIMITS.count_max,
    "notice-participant-sequence-count");
  const aggregate = zeroInt("aggregate_participant_sequence_count",
    PARTICIPANT_SEQUENCE_LIMITS.count_min, PARTICIPANT_SEQUENCE_LIMITS.count_max,
    "aggregate-participant-sequence-count");
  const pending = zeroInt("pending_participant_sequence_count",
    PARTICIPANT_SEQUENCE_LIMITS.count_min, PARTICIPANT_SEQUENCE_LIMITS.count_max,
    "pending-participant-sequence-count");
  const completed = zeroInt("completed_participant_sequence_count",
    PARTICIPANT_SEQUENCE_LIMITS.count_min, PARTICIPANT_SEQUENCE_LIMITS.count_max,
    "completed-participant-sequence-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-sequence-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-sequences-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-sequences-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_SEQUENCE_LIMITS.reminder_lead_days_min,
    PARTICIPANT_SEQUENCE_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_SEQUENCE_LIMITS.reminder_interval_days_min,
    PARTICIPANT_SEQUENCE_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_SEQUENCE_LIMITS.grace_days_min,
    PARTICIPANT_SEQUENCE_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "sequence-overview") {
    defects.push("empty-participant-sequence-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_sequence_visible", "participant-sequence-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_sequence", "penalty-on-participant-sequence-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_sequence_notice_required",
      "participant-sequence-notice-not-required"],
    ["sequence_immutable_required",
      "sequence-not-immutable"],
    ["sequence_append_only_required", "sequence-not-append-only"],
    ["sequence_confirmation_required", "sequence-confirmation-not-required"],
    ["sequence_pagination_required", "sequence-pagination-not-required"],
    ["sequence_retention_guardrail_required", "sequence-retention-guardrail-not-required"],
    ["sequence_reference_required",
      "sequence-reference-not-required"],
    ["sequence_not_delete_required", "sequence-is-delete-allowed"],
    ["sequence_retrievable_required", "sequence-not-retrievable"],
    ["sequence_source_retained_required", "sequence-source-not-retained"],
    ["sequence_compare_required", "sequence-compare-not-required"],
    ["sequence_count_match_required", "sequence-count-not-matched"],
    ["sequence_mismatch_blocks_required", "sequence-mismatch-not-blocking"],
    ["sequence_algorithm_pinned_required", "sequence-algorithm-not-pinned"],
    ["sequence_recompute_required", "sequence-recompute-not-required"],
    ["hash_value_not_shown_required", "hash-value-claimed-shown"],
    ["sequence_start_one_required", "sequence-not-start-one"],
    ["sequence_unique_required", "sequence-not-unique"],
    ["sequence_monotonic_required", "sequence-not-monotonic"],
    ["sequence_contiguous_required", "sequence-not-contiguous"],
    ["sequence_no_reuse_after_remove_required", "sequence-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_sequence_opened", "participant-sequence-claimed-opened"],
    ["participant_sequence_applied", "participant-sequence-claimed-applied"],
    ["notice_participant_sequence_applied", "notice-participant-sequence-claimed-applied"],
    ["aggregate_participant_sequence_applied", "aggregate-participant-sequence-claimed-applied"],
    ["external_participant_sequence_sent", "external-participant-sequence-claimed-sent"],
    ["email_participant_sequence_sent", "email-participant-sequence-claimed-sent"],
    ["sms_participant_sequence_sent", "sms-participant-sequence-claimed-sent"],
    ["push_participant_sequence_sent", "push-participant-sequence-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_sequence_bypass_enabled", "participant-sequence-bypass-claimed-enabled"],
    ["auto_participant_sequence_enabled", "auto-participant-sequence-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_sequence_opened", "clear-sequence-claimed-opened"],
    ["delete_sequence_opened", "delete-sequence-claimed-opened"],
    ["export_sequence_enabled", "export-sequence-claimed-enabled"],
    ["edit_sequence_opened", "edit-sequence-claimed-opened"],
    ["auto_sequence_opened", "auto-sequence-claimed-opened"],
    ["delete_on_sequence_opened", "delete-on-sequence-claimed-opened"],
    ["permanent_delete_on_sequence_opened",
      "permanent-delete-on-sequence-claimed-opened"],
    ["sequence_mismatch_ignored_opened",
      "sequence-mismatch-ignored-claimed-opened"],
    ["sequence_skip_opened", "sequence-skip-claimed-opened"],
    ["sequence_gap_ignored_opened", "sequence-gap-ignored-claimed-opened"],
    ["sequence_reorder_opened", "sequence-reorder-claimed-opened"],
    ["sequence_duplicate_opened", "sequence-duplicate-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_SEQUENCE_LIMITS.columns_min ||
        v > PARTICIPANT_SEQUENCE_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_SEQUENCE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_SEQUENCE_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_SEQUENCE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_SEQUENCE_LIMITS.badge_count_min ||
              v > PARTICIPANT_SEQUENCE_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-sequence" && e.available === true) {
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
/** 当前默认声明: 总览/参与人序号/参与人序号可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人序号复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantSequenceClaim(): ParticipantSequenceClaim {
  return {
    enabled: true, active_section: "sequence-overview",
    sections: PARTICIPANT_SEQUENCE_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_SEQUENCE_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-sequence",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_sequence_count: 0, notice_participant_sequence_count: 0,
    aggregate_participant_sequence_count: 0,
    pending_participant_sequence_count: 0, completed_participant_sequence_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_sequence_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_sequence: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_sequence_notice_required: true,
    sequence_immutable_required: true,
    sequence_append_only_required: true,
    sequence_confirmation_required: true,
    sequence_pagination_required: true,
    sequence_retention_guardrail_required: true,
    sequence_reference_required: true,
    sequence_not_delete_required: true,
    sequence_retrievable_required: true,
    sequence_source_retained_required: true,
    sequence_compare_required: true,
    sequence_count_match_required: true,
    sequence_mismatch_blocks_required: true,
    sequence_algorithm_pinned_required: true,
    sequence_recompute_required: true,
    hash_value_not_shown_required: true,
    sequence_start_one_required: true,
    sequence_unique_required: true,
    sequence_monotonic_required: true,
    sequence_contiguous_required: true,
    sequence_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_sequence_opened: false,
    delete_sequence_opened: false,
    export_sequence_enabled: false,
    edit_sequence_opened: false,
    auto_sequence_opened: false,
    delete_on_sequence_opened: false,
    permanent_delete_on_sequence_opened: false,
    sequence_mismatch_ignored_opened: false,
    sequence_skip_opened: false,
    sequence_gap_ignored_opened: false,
    sequence_reorder_opened: false,
    sequence_duplicate_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_sequence_opened: false, participant_sequence_applied: false,
    notice_participant_sequence_applied: false, aggregate_participant_sequence_applied: false,
    external_participant_sequence_sent: false, email_participant_sequence_sent: false,
    sms_participant_sequence_sent: false, push_participant_sequence_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_sequence_bypass_enabled: false, auto_participant_sequence_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantSequenceLayout(claim: unknown): string[][] {
  if (!validateParticipantSequenceClaim(claim).ok) return [];
  const c = claim as ParticipantSequenceClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人序号明标暂无参与人序号记录. */
export function participantSequenceSummary(claim: unknown): string {
  if (!validateParticipantSequenceClaim(claim).ok) return "";
  const c = claim as ParticipantSequenceClaim;
  if (!c.enabled) return "";
  const total = c.participant_sequence_count === 0
    ? "暂无参与人序号记录" : `${c.participant_sequence_count}项参与人序号`;
  return `参与人序号 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人序号须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证序号不可篡改只追加不改删序号分页查看保留护栏防误删对账证据须引用原记录序号须提前通知序号须确认不清空不编辑不删序号不导出名单序号不等于删除序号可检索找回源数据保留不自动序号不永久删除序号须带哈希核对条目数须与参与人数对版不符须阻断不自动生成序号序号须钉算法须重算核对不许跳过校验序号须逐文件比对哈希算法须钉死哈希值不显须重算比对序号须从一开始序号须唯一序号须单调递增序号须连续无缺口删除后序号不许复用缺口不许忽略放行不许重排序号重复序号不许忽略放行不自动编序号 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantSequence(opts: {
  selectedTier?: string; billingCycle?: string;
  participantSequenceCount?: number; noticeParticipantSequenceCount?: number;
  aggregateParticipantSequenceCount?: number;
  pendingParticipantSequenceCount?: number; completedParticipantSequenceCount?: number;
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
    "selectedTier", "billingCycle", "participantSequenceCount", "noticeParticipantSequenceCount",
    "aggregateParticipantSequenceCount",
    "pendingParticipantSequenceCount", "completedParticipantSequenceCount", "reminderLeadDays",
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
  const claim: ParticipantSequenceClaim = {
    ...currentParticipantSequenceClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantSequenceCount !== undefined
      ? { participant_sequence_count: opts.participantSequenceCount } : {}),
    ...(opts.noticeParticipantSequenceCount !== undefined
      ? { notice_participant_sequence_count: opts.noticeParticipantSequenceCount } : {}),
    ...(opts.aggregateParticipantSequenceCount !== undefined
      ? { aggregate_participant_sequence_count: opts.aggregateParticipantSequenceCount } : {}),
    ...(opts.pendingParticipantSequenceCount !== undefined
      ? { pending_participant_sequence_count: opts.pendingParticipantSequenceCount } : {}),
    ...(opts.completedParticipantSequenceCount !== undefined
      ? { completed_participant_sequence_count: opts.completedParticipantSequenceCount } : {}),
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
  const verdict = validateParticipantSequenceClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantSequenceLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantSequenceSummary(claim) : "参与人序号静止（减少动态）",
  };
}
