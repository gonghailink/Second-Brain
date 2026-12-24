// Cockpit participant-anchor core — 参与人锚点层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人锚点复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-anchor/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那九核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和; 本核管参与人锚点本身(创世锚定/可信来源/不许换锚/锚点须钉死不可移/须逐文件比对哈希/算法须钉死/哈希值不显/须重算比对/不符须阻断不放行/不许跳过校验)(锚点总览/参与人锚点/锚点权限, 仅掩码预览锚点不可篡改只追加不改删锚点分页查看保留护栏须引用原记录锚点不等于删除锚点可检索找回源数据保留锚点须带哈希核对条目数须与参与人数对版不符须阻断不自动生成锚点锚点须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_ANCHOR_SECTION_IDS = [
  "anchor-overview", "participant-anchor", "anchor-permission",
  "confirm-anchor",
] as const;
export type ParticipantAnchorSectionId = (typeof PARTICIPANT_ANCHOR_SECTION_IDS)[number];
export const PARTICIPANT_ANCHOR_SECTION_LABELS_ZH: Record<ParticipantAnchorSectionId, string> = {
  "anchor-overview": "锚点总览",
  "participant-anchor": "参与人锚点",
  "anchor-permission": "锚点权限",
  "confirm-anchor": "确认锚点",
};
export const PARTICIPANT_ANCHOR_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_ANCHOR_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_ANCHOR_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantAnchorSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantAnchorClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantAnchorSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_anchor_count: number; notice_participant_anchor_count: number;
  aggregate_participant_anchor_count: number;
  pending_participant_anchor_count: number; completed_participant_anchor_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_anchor_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_anchor: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_anchor_notice_required: boolean;
  anchor_immutable_required: boolean;
  anchor_append_only_required: boolean;
  anchor_confirmation_required: boolean;
  anchor_pagination_required: boolean;
  anchor_retention_guardrail_required: boolean;
  anchor_reference_required: boolean;
  anchor_not_delete_required: boolean;
  anchor_retrievable_required: boolean;
  anchor_source_retained_required: boolean;
  anchor_compare_required: boolean;
  anchor_count_match_required: boolean;
  anchor_mismatch_blocks_required: boolean;
  anchor_algorithm_pinned_required: boolean;
  anchor_recompute_required: boolean;
  anchor_hash_not_shown_required: boolean;
  anchor_genesis_required: boolean;
  anchor_trusted_source_required: boolean;
  anchor_no_replacement_required: boolean;
  anchor_pinned_required: boolean;
  full_participant_details_shown: boolean;
  clear_anchor_opened: boolean;
  delete_anchor_opened: boolean;
  export_anchor_enabled: boolean;
  edit_anchor_opened: boolean;
  auto_anchor_opened: boolean;
  delete_on_anchor_opened: boolean;
  permanent_delete_on_anchor_opened: boolean;
  anchor_mismatch_ignored_opened: boolean;
  anchor_skip_opened: boolean;
  anchor_replacement_opened: boolean;
  anchor_move_ignored_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_anchor_opened: boolean; participant_anchor_applied: boolean;
  notice_participant_anchor_applied: boolean; aggregate_participant_anchor_applied: boolean;
  external_participant_anchor_sent: boolean; email_participant_anchor_sent: boolean;
  sms_participant_anchor_sent: boolean; push_participant_anchor_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_anchor_bypass_enabled: boolean; auto_participant_anchor_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantAnchorVerdict {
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
  "billing_cycle", "participant_anchor_count", "notice_participant_anchor_count",
  "aggregate_participant_anchor_count",
  "pending_participant_anchor_count", "completed_participant_anchor_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_anchor_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_anchor",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_anchor_notice_required", "anchor_immutable_required",
  "anchor_append_only_required", "anchor_confirmation_required",
  "anchor_pagination_required", "anchor_retention_guardrail_required",
  "anchor_reference_required", "anchor_not_delete_required",
  "anchor_retrievable_required", "anchor_source_retained_required",
  "anchor_compare_required", "anchor_count_match_required",
  "anchor_mismatch_blocks_required", "anchor_algorithm_pinned_required",
  "anchor_recompute_required", "anchor_hash_not_shown_required",
  "anchor_genesis_required", "anchor_trusted_source_required",
  "anchor_no_replacement_required", "anchor_pinned_required",
  "full_participant_details_shown",
  "clear_anchor_opened", "delete_anchor_opened",
  "export_anchor_enabled", "edit_anchor_opened",
  "auto_anchor_opened", "delete_on_anchor_opened",
  "anchor_mismatch_ignored_opened", "anchor_skip_opened",
  "anchor_replacement_opened", "anchor_move_ignored_opened",
  "permanent_delete_on_anchor_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_anchor_opened", "participant_anchor_applied", "notice_participant_anchor_applied",
  "aggregate_participant_anchor_applied", "external_participant_anchor_sent",
  "email_participant_anchor_sent", "sms_participant_anchor_sent", "push_participant_anchor_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_anchor_bypass_enabled", "auto_participant_anchor_enabled",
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
/** 严格校验参与人锚点声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人锚点未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人锚点复核/已完成/参与人锚点复核总天数/参与人锚点复核剩余/
 *  参与人锚点复核/宽限天数拒), 无参与人锚点 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_anchor_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_anchor/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_anchor_opened/applied/
 *  notice/aggregate 已参与人锚点复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantAnchorClaim(input: unknown): ParticipantAnchorVerdict {
  const defects: string[] = [];
  const done = (): ParticipantAnchorVerdict => ({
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
    (PARTICIPANT_ANCHOR_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_ANCHOR_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_ANCHOR_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-anchor-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_anchor_count",
    PARTICIPANT_ANCHOR_LIMITS.count_min, PARTICIPANT_ANCHOR_LIMITS.count_max, "participant-anchor-count");
  const notice = zeroInt("notice_participant_anchor_count",
    PARTICIPANT_ANCHOR_LIMITS.count_min, PARTICIPANT_ANCHOR_LIMITS.count_max,
    "notice-participant-anchor-count");
  const aggregate = zeroInt("aggregate_participant_anchor_count",
    PARTICIPANT_ANCHOR_LIMITS.count_min, PARTICIPANT_ANCHOR_LIMITS.count_max,
    "aggregate-participant-anchor-count");
  const pending = zeroInt("pending_participant_anchor_count",
    PARTICIPANT_ANCHOR_LIMITS.count_min, PARTICIPANT_ANCHOR_LIMITS.count_max,
    "pending-participant-anchor-count");
  const completed = zeroInt("completed_participant_anchor_count",
    PARTICIPANT_ANCHOR_LIMITS.count_min, PARTICIPANT_ANCHOR_LIMITS.count_max,
    "completed-participant-anchor-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-anchor-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-anchors-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-anchors-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_ANCHOR_LIMITS.reminder_lead_days_min,
    PARTICIPANT_ANCHOR_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_ANCHOR_LIMITS.reminder_interval_days_min,
    PARTICIPANT_ANCHOR_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_ANCHOR_LIMITS.grace_days_min,
    PARTICIPANT_ANCHOR_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "anchor-overview") {
    defects.push("empty-participant-anchor-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_anchor_visible", "participant-anchor-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_anchor", "penalty-on-participant-anchor-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_anchor_notice_required",
      "participant-anchor-notice-not-required"],
    ["anchor_immutable_required",
      "anchor-not-immutable"],
    ["anchor_append_only_required", "anchor-not-append-only"],
    ["anchor_confirmation_required", "anchor-confirmation-not-required"],
    ["anchor_pagination_required", "anchor-pagination-not-required"],
    ["anchor_retention_guardrail_required", "anchor-retention-guardrail-not-required"],
    ["anchor_reference_required",
      "anchor-reference-not-required"],
    ["anchor_not_delete_required", "anchor-is-delete-allowed"],
    ["anchor_retrievable_required", "anchor-not-retrievable"],
    ["anchor_source_retained_required", "anchor-source-not-retained"],
    ["anchor_compare_required", "anchor-compare-not-required"],
    ["anchor_count_match_required", "anchor-count-not-matched"],
    ["anchor_mismatch_blocks_required", "anchor-mismatch-not-blocking"],
    ["anchor_algorithm_pinned_required", "anchor-algorithm-not-pinned"],
    ["anchor_recompute_required", "anchor-recompute-not-required"],
    ["anchor_hash_not_shown_required", "anchor-hash-claimed-shown"],
    ["anchor_genesis_required", "anchor-genesis-not-required"],
    ["anchor_trusted_source_required", "anchor-trusted-source-not-required"],
    ["anchor_no_replacement_required", "anchor-replacement-allowed"],
    ["anchor_pinned_required", "anchor-not-pinned"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_anchor_opened", "participant-anchor-claimed-opened"],
    ["participant_anchor_applied", "participant-anchor-claimed-applied"],
    ["notice_participant_anchor_applied", "notice-participant-anchor-claimed-applied"],
    ["aggregate_participant_anchor_applied", "aggregate-participant-anchor-claimed-applied"],
    ["external_participant_anchor_sent", "external-participant-anchor-claimed-sent"],
    ["email_participant_anchor_sent", "email-participant-anchor-claimed-sent"],
    ["sms_participant_anchor_sent", "sms-participant-anchor-claimed-sent"],
    ["push_participant_anchor_sent", "push-participant-anchor-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_anchor_bypass_enabled", "participant-anchor-bypass-claimed-enabled"],
    ["auto_participant_anchor_enabled", "auto-participant-anchor-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_anchor_opened", "clear-anchor-claimed-opened"],
    ["delete_anchor_opened", "delete-anchor-claimed-opened"],
    ["export_anchor_enabled", "export-anchor-claimed-enabled"],
    ["edit_anchor_opened", "edit-anchor-claimed-opened"],
    ["auto_anchor_opened", "auto-anchor-claimed-opened"],
    ["delete_on_anchor_opened", "delete-on-anchor-claimed-opened"],
    ["permanent_delete_on_anchor_opened",
      "permanent-delete-on-anchor-claimed-opened"],
    ["anchor_mismatch_ignored_opened",
      "anchor-mismatch-ignored-claimed-opened"],
    ["anchor_skip_opened", "anchor-skip-claimed-opened"],
    ["anchor_replacement_opened", "anchor-replacement-claimed-opened"],
    ["anchor_move_ignored_opened", "anchor-move-ignored-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_ANCHOR_LIMITS.columns_min ||
        v > PARTICIPANT_ANCHOR_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_ANCHOR_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_ANCHOR_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_ANCHOR_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_ANCHOR_LIMITS.badge_count_min ||
              v > PARTICIPANT_ANCHOR_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-anchor" && e.available === true) {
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
/** 当前默认声明: 总览/参与人锚点/参与人锚点可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人锚点复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantAnchorClaim(): ParticipantAnchorClaim {
  return {
    enabled: true, active_section: "anchor-overview",
    sections: PARTICIPANT_ANCHOR_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_ANCHOR_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-anchor",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_anchor_count: 0, notice_participant_anchor_count: 0,
    aggregate_participant_anchor_count: 0,
    pending_participant_anchor_count: 0, completed_participant_anchor_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_anchor_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_anchor: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_anchor_notice_required: true,
    anchor_immutable_required: true,
    anchor_append_only_required: true,
    anchor_confirmation_required: true,
    anchor_pagination_required: true,
    anchor_retention_guardrail_required: true,
    anchor_reference_required: true,
    anchor_not_delete_required: true,
    anchor_retrievable_required: true,
    anchor_source_retained_required: true,
    anchor_compare_required: true,
    anchor_count_match_required: true,
    anchor_mismatch_blocks_required: true,
    anchor_algorithm_pinned_required: true,
    anchor_recompute_required: true,
    anchor_hash_not_shown_required: true,
    anchor_genesis_required: true,
    anchor_trusted_source_required: true,
    anchor_no_replacement_required: true,
    anchor_pinned_required: true,
    full_participant_details_shown: false,
    clear_anchor_opened: false,
    delete_anchor_opened: false,
    export_anchor_enabled: false,
    edit_anchor_opened: false,
    auto_anchor_opened: false,
    delete_on_anchor_opened: false,
    permanent_delete_on_anchor_opened: false,
    anchor_mismatch_ignored_opened: false,
    anchor_skip_opened: false,
    anchor_replacement_opened: false,
    anchor_move_ignored_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_anchor_opened: false, participant_anchor_applied: false,
    notice_participant_anchor_applied: false, aggregate_participant_anchor_applied: false,
    external_participant_anchor_sent: false, email_participant_anchor_sent: false,
    sms_participant_anchor_sent: false, push_participant_anchor_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_anchor_bypass_enabled: false, auto_participant_anchor_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantAnchorLayout(claim: unknown): string[][] {
  if (!validateParticipantAnchorClaim(claim).ok) return [];
  const c = claim as ParticipantAnchorClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人锚点明标暂无参与人锚点记录. */
export function participantAnchorSummary(claim: unknown): string {
  if (!validateParticipantAnchorClaim(claim).ok) return "";
  const c = claim as ParticipantAnchorClaim;
  if (!c.enabled) return "";
  const total = c.participant_anchor_count === 0
    ? "暂无参与人锚点记录" : `${c.participant_anchor_count}项参与人锚点`;
  return `参与人锚点 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人锚点须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证锚点不可篡改只追加不改删锚点分页查看保留护栏防误删对账证据须引用原记录锚点须提前通知锚点须确认不清空不编辑不删锚点不导出名单锚点不等于删除锚点可检索找回源数据保留不自动锚点不永久删除锚点须带哈希核对条目数须与参与人数对版不符须阻断不自动生成锚点锚点须钉算法须重算核对不许跳过校验锚点须逐文件比对哈希算法须钉死哈希值不显须重算比对锚点须创世锚定可信来源不许换锚锚点须钉死不可移不许移锚忽略放行 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantAnchor(opts: {
  selectedTier?: string; billingCycle?: string;
  participantAnchorCount?: number; noticeParticipantAnchorCount?: number;
  aggregateParticipantAnchorCount?: number;
  pendingParticipantAnchorCount?: number; completedParticipantAnchorCount?: number;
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
    "selectedTier", "billingCycle", "participantAnchorCount", "noticeParticipantAnchorCount",
    "aggregateParticipantAnchorCount",
    "pendingParticipantAnchorCount", "completedParticipantAnchorCount", "reminderLeadDays",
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
  const claim: ParticipantAnchorClaim = {
    ...currentParticipantAnchorClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantAnchorCount !== undefined
      ? { participant_anchor_count: opts.participantAnchorCount } : {}),
    ...(opts.noticeParticipantAnchorCount !== undefined
      ? { notice_participant_anchor_count: opts.noticeParticipantAnchorCount } : {}),
    ...(opts.aggregateParticipantAnchorCount !== undefined
      ? { aggregate_participant_anchor_count: opts.aggregateParticipantAnchorCount } : {}),
    ...(opts.pendingParticipantAnchorCount !== undefined
      ? { pending_participant_anchor_count: opts.pendingParticipantAnchorCount } : {}),
    ...(opts.completedParticipantAnchorCount !== undefined
      ? { completed_participant_anchor_count: opts.completedParticipantAnchorCount } : {}),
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
  const verdict = validateParticipantAnchorClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantAnchorLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantAnchorSummary(claim) : "参与人锚点静止（减少动态）",
  };
}
