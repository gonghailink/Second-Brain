// Cockpit participant-integrity core — 参与人完整性层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人完整性复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-integrity/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那十核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/哈希核验; 本核管参与人完整性本身(须全量扫描/链条须连续不断/缺口须阻断不许忽略放行/不许抽样冒充全量/须逐文件比对哈希/算法须钉死/哈希值不显/须重算比对/不符须阻断不放行/不许跳过校验)(完整性总览/参与人完整性/完整性权限, 仅掩码预览完整性不可篡改只追加不改删完整性分页查看保留护栏须引用原记录完整性不等于删除完整性可检索找回源数据保留完整性须带哈希核对条目数须与参与人数对版不符须阻断不自动生成完整性完整性须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_INTEGRITY_SECTION_IDS = [
  "integrity-overview", "participant-integrity", "integrity-permission",
  "confirm-integrity",
] as const;
export type ParticipantIntegritySectionId = (typeof PARTICIPANT_INTEGRITY_SECTION_IDS)[number];
export const PARTICIPANT_INTEGRITY_SECTION_LABELS_ZH: Record<ParticipantIntegritySectionId, string> = {
  "integrity-overview": "完整性总览",
  "participant-integrity": "参与人完整性",
  "integrity-permission": "完整性权限",
  "confirm-integrity": "确认完整性",
};
export const PARTICIPANT_INTEGRITY_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_INTEGRITY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_INTEGRITY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantIntegritySectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantIntegrityClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantIntegritySectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_integrity_count: number; notice_participant_integrity_count: number;
  aggregate_participant_integrity_count: number;
  pending_participant_integrity_count: number; completed_participant_integrity_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_integrity_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_integrity: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_integrity_notice_required: boolean;
  integrity_immutable_required: boolean;
  integrity_append_only_required: boolean;
  integrity_confirmation_required: boolean;
  integrity_pagination_required: boolean;
  integrity_retention_guardrail_required: boolean;
  integrity_reference_required: boolean;
  integrity_not_delete_required: boolean;
  integrity_retrievable_required: boolean;
  integrity_source_retained_required: boolean;
  integrity_compare_required: boolean;
  integrity_count_match_required: boolean;
  integrity_mismatch_blocks_required: boolean;
  integrity_algorithm_pinned_required: boolean;
  integrity_recompute_required: boolean;
  integrity_hash_value_not_shown_required: boolean;
  integrity_full_scan_required: boolean;
  integrity_chain_continuous_required: boolean;
  integrity_gap_blocks_required: boolean;
  full_participant_details_shown: boolean;
  clear_integrity_opened: boolean;
  delete_integrity_opened: boolean;
  export_integrity_enabled: boolean;
  edit_integrity_opened: boolean;
  auto_integrity_opened: boolean;
  delete_on_integrity_opened: boolean;
  permanent_delete_on_integrity_opened: boolean;
  integrity_mismatch_ignored_opened: boolean;
  integrity_skip_opened: boolean;
  integrity_gap_ignored_opened: boolean;
  integrity_sampling_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_integrity_opened: boolean; participant_integrity_applied: boolean;
  notice_participant_integrity_applied: boolean; aggregate_participant_integrity_applied: boolean;
  external_participant_integrity_sent: boolean; email_participant_integrity_sent: boolean;
  sms_participant_integrity_sent: boolean; push_participant_integrity_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_integrity_bypass_enabled: boolean; auto_participant_integrity_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantIntegrityVerdict {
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
  "billing_cycle", "participant_integrity_count", "notice_participant_integrity_count",
  "aggregate_participant_integrity_count",
  "pending_participant_integrity_count", "completed_participant_integrity_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_integrity_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_integrity",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_integrity_notice_required", "integrity_immutable_required",
  "integrity_append_only_required", "integrity_confirmation_required",
  "integrity_pagination_required", "integrity_retention_guardrail_required",
  "integrity_reference_required", "integrity_not_delete_required",
  "integrity_retrievable_required", "integrity_source_retained_required",
  "integrity_compare_required", "integrity_count_match_required",
  "integrity_mismatch_blocks_required", "integrity_algorithm_pinned_required",
  "integrity_recompute_required", "integrity_hash_value_not_shown_required",
  "integrity_full_scan_required", "integrity_chain_continuous_required",
  "integrity_gap_blocks_required",
  "full_participant_details_shown",
  "clear_integrity_opened", "delete_integrity_opened",
  "export_integrity_enabled", "edit_integrity_opened",
  "auto_integrity_opened", "delete_on_integrity_opened",
  "integrity_mismatch_ignored_opened", "integrity_skip_opened",
  "integrity_gap_ignored_opened", "integrity_sampling_opened",
  "permanent_delete_on_integrity_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_integrity_opened", "participant_integrity_applied", "notice_participant_integrity_applied",
  "aggregate_participant_integrity_applied", "external_participant_integrity_sent",
  "email_participant_integrity_sent", "sms_participant_integrity_sent", "push_participant_integrity_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_integrity_bypass_enabled", "auto_participant_integrity_enabled",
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
/** 严格校验参与人完整性声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人完整性未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人完整性复核/已完成/参与人完整性复核总天数/参与人完整性复核剩余/
 *  参与人完整性复核/宽限天数拒), 无参与人完整性 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_integrity_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_integrity/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_integrity_opened/applied/
 *  notice/aggregate 已参与人完整性复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantIntegrityClaim(input: unknown): ParticipantIntegrityVerdict {
  const defects: string[] = [];
  const done = (): ParticipantIntegrityVerdict => ({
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
    (PARTICIPANT_INTEGRITY_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_INTEGRITY_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_INTEGRITY_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-integrity-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_integrity_count",
    PARTICIPANT_INTEGRITY_LIMITS.count_min, PARTICIPANT_INTEGRITY_LIMITS.count_max, "participant-integrity-count");
  const notice = zeroInt("notice_participant_integrity_count",
    PARTICIPANT_INTEGRITY_LIMITS.count_min, PARTICIPANT_INTEGRITY_LIMITS.count_max,
    "notice-participant-integrity-count");
  const aggregate = zeroInt("aggregate_participant_integrity_count",
    PARTICIPANT_INTEGRITY_LIMITS.count_min, PARTICIPANT_INTEGRITY_LIMITS.count_max,
    "aggregate-participant-integrity-count");
  const pending = zeroInt("pending_participant_integrity_count",
    PARTICIPANT_INTEGRITY_LIMITS.count_min, PARTICIPANT_INTEGRITY_LIMITS.count_max,
    "pending-participant-integrity-count");
  const completed = zeroInt("completed_participant_integrity_count",
    PARTICIPANT_INTEGRITY_LIMITS.count_min, PARTICIPANT_INTEGRITY_LIMITS.count_max,
    "completed-participant-integrity-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-integrity-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-integritys-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-integritys-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_INTEGRITY_LIMITS.reminder_lead_days_min,
    PARTICIPANT_INTEGRITY_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_INTEGRITY_LIMITS.reminder_interval_days_min,
    PARTICIPANT_INTEGRITY_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_INTEGRITY_LIMITS.grace_days_min,
    PARTICIPANT_INTEGRITY_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "integrity-overview") {
    defects.push("empty-participant-integrity-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_integrity_visible", "participant-integrity-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_integrity", "penalty-on-participant-integrity-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_integrity_notice_required",
      "participant-integrity-notice-not-required"],
    ["integrity_immutable_required",
      "integrity-not-immutable"],
    ["integrity_append_only_required", "integrity-not-append-only"],
    ["integrity_confirmation_required", "integrity-confirmation-not-required"],
    ["integrity_pagination_required", "integrity-pagination-not-required"],
    ["integrity_retention_guardrail_required", "integrity-retention-guardrail-not-required"],
    ["integrity_reference_required",
      "integrity-reference-not-required"],
    ["integrity_not_delete_required", "integrity-is-delete-allowed"],
    ["integrity_retrievable_required", "integrity-not-retrievable"],
    ["integrity_source_retained_required", "integrity-source-not-retained"],
    ["integrity_compare_required", "integrity-compare-not-required"],
    ["integrity_count_match_required", "integrity-count-not-matched"],
    ["integrity_mismatch_blocks_required", "integrity-mismatch-not-blocking"],
    ["integrity_algorithm_pinned_required", "integrity-algorithm-not-pinned"],
    ["integrity_recompute_required", "integrity-recompute-not-required"],
    ["integrity_hash_value_not_shown_required", "hash-value-claimed-shown"],
    ["integrity_full_scan_required", "integrity-full-scan-not-required"],
    ["integrity_chain_continuous_required", "integrity-chain-not-continuous"],
    ["integrity_gap_blocks_required", "integrity-gap-not-blocking"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_integrity_opened", "participant-integrity-claimed-opened"],
    ["participant_integrity_applied", "participant-integrity-claimed-applied"],
    ["notice_participant_integrity_applied", "notice-participant-integrity-claimed-applied"],
    ["aggregate_participant_integrity_applied", "aggregate-participant-integrity-claimed-applied"],
    ["external_participant_integrity_sent", "external-participant-integrity-claimed-sent"],
    ["email_participant_integrity_sent", "email-participant-integrity-claimed-sent"],
    ["sms_participant_integrity_sent", "sms-participant-integrity-claimed-sent"],
    ["push_participant_integrity_sent", "push-participant-integrity-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_integrity_bypass_enabled", "participant-integrity-bypass-claimed-enabled"],
    ["auto_participant_integrity_enabled", "auto-participant-integrity-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_integrity_opened", "clear-integrity-claimed-opened"],
    ["delete_integrity_opened", "delete-integrity-claimed-opened"],
    ["export_integrity_enabled", "export-integrity-claimed-enabled"],
    ["edit_integrity_opened", "edit-integrity-claimed-opened"],
    ["auto_integrity_opened", "auto-integrity-claimed-opened"],
    ["delete_on_integrity_opened", "delete-on-integrity-claimed-opened"],
    ["permanent_delete_on_integrity_opened",
      "permanent-delete-on-integrity-claimed-opened"],
    ["integrity_mismatch_ignored_opened",
      "integrity-mismatch-ignored-claimed-opened"],
    ["integrity_skip_opened", "integrity-skip-claimed-opened"],
    ["integrity_gap_ignored_opened", "integrity-gap-ignored-claimed-opened"],
    ["integrity_sampling_opened", "integrity-sampling-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_INTEGRITY_LIMITS.columns_min ||
        v > PARTICIPANT_INTEGRITY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_INTEGRITY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_INTEGRITY_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_INTEGRITY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_INTEGRITY_LIMITS.badge_count_min ||
              v > PARTICIPANT_INTEGRITY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-integrity" && e.available === true) {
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
/** 当前默认声明: 总览/参与人完整性/参与人完整性可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人完整性复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantIntegrityClaim(): ParticipantIntegrityClaim {
  return {
    enabled: true, active_section: "integrity-overview",
    sections: PARTICIPANT_INTEGRITY_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_INTEGRITY_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-integrity",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_integrity_count: 0, notice_participant_integrity_count: 0,
    aggregate_participant_integrity_count: 0,
    pending_participant_integrity_count: 0, completed_participant_integrity_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_integrity_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_integrity: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_integrity_notice_required: true,
    integrity_immutable_required: true,
    integrity_append_only_required: true,
    integrity_confirmation_required: true,
    integrity_pagination_required: true,
    integrity_retention_guardrail_required: true,
    integrity_reference_required: true,
    integrity_not_delete_required: true,
    integrity_retrievable_required: true,
    integrity_source_retained_required: true,
    integrity_compare_required: true,
    integrity_count_match_required: true,
    integrity_mismatch_blocks_required: true,
    integrity_algorithm_pinned_required: true,
    integrity_recompute_required: true,
    integrity_hash_value_not_shown_required: true,
    integrity_full_scan_required: true,
    integrity_chain_continuous_required: true,
    integrity_gap_blocks_required: true,
    full_participant_details_shown: false,
    clear_integrity_opened: false,
    delete_integrity_opened: false,
    export_integrity_enabled: false,
    edit_integrity_opened: false,
    auto_integrity_opened: false,
    delete_on_integrity_opened: false,
    permanent_delete_on_integrity_opened: false,
    integrity_mismatch_ignored_opened: false,
    integrity_skip_opened: false,
    integrity_gap_ignored_opened: false,
    integrity_sampling_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_integrity_opened: false, participant_integrity_applied: false,
    notice_participant_integrity_applied: false, aggregate_participant_integrity_applied: false,
    external_participant_integrity_sent: false, email_participant_integrity_sent: false,
    sms_participant_integrity_sent: false, push_participant_integrity_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_integrity_bypass_enabled: false, auto_participant_integrity_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantIntegrityLayout(claim: unknown): string[][] {
  if (!validateParticipantIntegrityClaim(claim).ok) return [];
  const c = claim as ParticipantIntegrityClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人完整性明标暂无参与人完整性记录. */
export function participantIntegritySummary(claim: unknown): string {
  if (!validateParticipantIntegrityClaim(claim).ok) return "";
  const c = claim as ParticipantIntegrityClaim;
  if (!c.enabled) return "";
  const total = c.participant_integrity_count === 0
    ? "暂无参与人完整性记录" : `${c.participant_integrity_count}项参与人完整性`;
  return `参与人完整性 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人完整性须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证完整性不可篡改只追加不改删完整性分页查看保留护栏防误删对账证据须引用原记录完整性须提前通知完整性须确认不清空不编辑不删完整性不导出名单完整性不等于删除完整性可检索找回源数据保留不自动完整性不永久删除完整性须带哈希核对条目数须与参与人数对版不符须阻断不自动生成完整性完整性须钉算法须重算核对不许跳过校验完整性须逐文件比对哈希算法须钉死哈希值不显须重算比对完整性须全量扫描链条须连续不断缺口须阻断不许忽略放行不许抽样冒充全量 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantIntegrity(opts: {
  selectedTier?: string; billingCycle?: string;
  participantIntegrityCount?: number; noticeParticipantIntegrityCount?: number;
  aggregateParticipantIntegrityCount?: number;
  pendingParticipantIntegrityCount?: number; completedParticipantIntegrityCount?: number;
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
    "selectedTier", "billingCycle", "participantIntegrityCount", "noticeParticipantIntegrityCount",
    "aggregateParticipantIntegrityCount",
    "pendingParticipantIntegrityCount", "completedParticipantIntegrityCount", "reminderLeadDays",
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
  const claim: ParticipantIntegrityClaim = {
    ...currentParticipantIntegrityClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantIntegrityCount !== undefined
      ? { participant_integrity_count: opts.participantIntegrityCount } : {}),
    ...(opts.noticeParticipantIntegrityCount !== undefined
      ? { notice_participant_integrity_count: opts.noticeParticipantIntegrityCount } : {}),
    ...(opts.aggregateParticipantIntegrityCount !== undefined
      ? { aggregate_participant_integrity_count: opts.aggregateParticipantIntegrityCount } : {}),
    ...(opts.pendingParticipantIntegrityCount !== undefined
      ? { pending_participant_integrity_count: opts.pendingParticipantIntegrityCount } : {}),
    ...(opts.completedParticipantIntegrityCount !== undefined
      ? { completed_participant_integrity_count: opts.completedParticipantIntegrityCount } : {}),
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
  const verdict = validateParticipantIntegrityClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantIntegrityLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantIntegritySummary(claim) : "参与人完整性静止（减少动态）",
  };
}
