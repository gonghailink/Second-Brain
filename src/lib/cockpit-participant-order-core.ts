// Cockpit participant-order core — 参与人顺序层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人顺序复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-order/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/哈希核验/完整性/全量扫描/链条/锚点; 本核管参与人顺序本身(顺序须从一开始/顺序须唯一/顺序须单调递增/顺序须连续无缺口/删除后顺序不许复用/缺口重排重复不许忽略放行/不自动编排顺序顺序须稳定全序同刻须钉死决胜规则按时间升序结果须确定可复现不许插队不许随机倒序)(顺序总览/参与人顺序/顺序权限, 仅掩码预览顺序不可篡改只追加不改删顺序分页查看保留护栏须引用原记录顺序不等于删除顺序可检索找回源数据保留顺序须带哈希核对条目数须与参与人数对版不符须阻断不自动生成顺序顺序须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_ORDER_SECTION_IDS = [
  "order-overview", "participant-order", "order-permission",
  "confirm-order",
] as const;
export type ParticipantOrderSectionId = (typeof PARTICIPANT_ORDER_SECTION_IDS)[number];
export const PARTICIPANT_ORDER_SECTION_LABELS_ZH: Record<ParticipantOrderSectionId, string> = {
  "order-overview": "顺序总览",
  "participant-order": "参与人顺序",
  "order-permission": "顺序权限",
  "confirm-order": "确认顺序",
};
export const PARTICIPANT_ORDER_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_ORDER_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_ORDER_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantOrderSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantOrderClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantOrderSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_order_count: number; notice_participant_order_count: number;
  aggregate_participant_order_count: number;
  pending_participant_order_count: number; completed_participant_order_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_order_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_order: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_order_notice_required: boolean;
  order_immutable_required: boolean;
  order_append_only_required: boolean;
  order_confirmation_required: boolean;
  order_pagination_required: boolean;
  order_retention_guardrail_required: boolean;
  order_reference_required: boolean;
  order_not_delete_required: boolean;
  order_retrievable_required: boolean;
  order_source_retained_required: boolean;
  order_compare_required: boolean;
  order_count_match_required: boolean;
  order_mismatch_blocks_required: boolean;
  order_algorithm_pinned_required: boolean;
  order_recompute_required: boolean;
  hash_value_not_shown_required: boolean;
  order_start_one_required: boolean;
  order_unique_required: boolean;
  order_stable_required: boolean;
  order_total_required: boolean;
  order_tie_breaker_required: boolean;
  order_ascending_required: boolean;
  order_deterministic_required: boolean;
  order_monotonic_required: boolean;
  order_contiguous_required: boolean;
  order_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_order_opened: boolean;
  delete_order_opened: boolean;
  export_order_enabled: boolean;
  edit_order_opened: boolean;
  auto_order_opened: boolean;
  delete_on_order_opened: boolean;
  permanent_delete_on_order_opened: boolean;
  order_mismatch_ignored_opened: boolean;
  order_skip_opened: boolean;
  order_gap_ignored_opened: boolean;
  order_reorder_opened: boolean;
  order_duplicate_opened: boolean;
  order_queue_jump_opened: boolean;
  order_random_opened: boolean;
  order_reverse_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_order_opened: boolean; participant_order_applied: boolean;
  notice_participant_order_applied: boolean; aggregate_participant_order_applied: boolean;
  external_participant_order_sent: boolean; email_participant_order_sent: boolean;
  sms_participant_order_sent: boolean; push_participant_order_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_order_bypass_enabled: boolean; auto_participant_order_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantOrderVerdict {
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
  "billing_cycle", "participant_order_count", "notice_participant_order_count",
  "aggregate_participant_order_count",
  "pending_participant_order_count", "completed_participant_order_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_order_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_order",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_order_notice_required", "order_immutable_required",
  "order_append_only_required", "order_confirmation_required",
  "order_pagination_required", "order_retention_guardrail_required",
  "order_reference_required", "order_not_delete_required",
  "order_retrievable_required", "order_source_retained_required",
  "order_compare_required", "order_count_match_required",
  "order_mismatch_blocks_required", "order_algorithm_pinned_required",
  "order_recompute_required", "hash_value_not_shown_required",
  "order_start_one_required", "order_unique_required",
  "order_stable_required", "order_total_required",
  "order_tie_breaker_required", "order_ascending_required",
  "order_deterministic_required",
  "order_monotonic_required", "order_contiguous_required",
  "order_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_order_opened", "delete_order_opened",
  "export_order_enabled", "edit_order_opened",
  "auto_order_opened", "delete_on_order_opened",
  "order_mismatch_ignored_opened", "order_skip_opened",
  "order_gap_ignored_opened", "order_reorder_opened",
  "order_duplicate_opened", "order_queue_jump_opened",
  "order_random_opened", "order_reverse_opened",
  "permanent_delete_on_order_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_order_opened", "participant_order_applied", "notice_participant_order_applied",
  "aggregate_participant_order_applied", "external_participant_order_sent",
  "email_participant_order_sent", "sms_participant_order_sent", "push_participant_order_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_order_bypass_enabled", "auto_participant_order_enabled",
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
/** 严格校验参与人顺序声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人顺序未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人顺序复核/已完成/参与人顺序复核总天数/参与人顺序复核剩余/
 *  参与人顺序复核/宽限天数拒), 无参与人顺序 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_order_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_order/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_order_opened/applied/
 *  notice/aggregate 已参与人顺序复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantOrderClaim(input: unknown): ParticipantOrderVerdict {
  const defects: string[] = [];
  const done = (): ParticipantOrderVerdict => ({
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
    (PARTICIPANT_ORDER_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_ORDER_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_ORDER_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-order-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_order_count",
    PARTICIPANT_ORDER_LIMITS.count_min, PARTICIPANT_ORDER_LIMITS.count_max, "participant-order-count");
  const notice = zeroInt("notice_participant_order_count",
    PARTICIPANT_ORDER_LIMITS.count_min, PARTICIPANT_ORDER_LIMITS.count_max,
    "notice-participant-order-count");
  const aggregate = zeroInt("aggregate_participant_order_count",
    PARTICIPANT_ORDER_LIMITS.count_min, PARTICIPANT_ORDER_LIMITS.count_max,
    "aggregate-participant-order-count");
  const pending = zeroInt("pending_participant_order_count",
    PARTICIPANT_ORDER_LIMITS.count_min, PARTICIPANT_ORDER_LIMITS.count_max,
    "pending-participant-order-count");
  const completed = zeroInt("completed_participant_order_count",
    PARTICIPANT_ORDER_LIMITS.count_min, PARTICIPANT_ORDER_LIMITS.count_max,
    "completed-participant-order-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-order-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-orders-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-orders-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_ORDER_LIMITS.reminder_lead_days_min,
    PARTICIPANT_ORDER_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_ORDER_LIMITS.reminder_interval_days_min,
    PARTICIPANT_ORDER_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_ORDER_LIMITS.grace_days_min,
    PARTICIPANT_ORDER_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "order-overview") {
    defects.push("empty-participant-order-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_order_visible", "participant-order-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_order", "penalty-on-participant-order-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_order_notice_required",
      "participant-order-notice-not-required"],
    ["order_immutable_required",
      "order-not-immutable"],
    ["order_append_only_required", "order-not-append-only"],
    ["order_confirmation_required", "order-confirmation-not-required"],
    ["order_pagination_required", "order-pagination-not-required"],
    ["order_retention_guardrail_required", "order-retention-guardrail-not-required"],
    ["order_reference_required",
      "order-reference-not-required"],
    ["order_not_delete_required", "order-is-delete-allowed"],
    ["order_retrievable_required", "order-not-retrievable"],
    ["order_source_retained_required", "order-source-not-retained"],
    ["order_compare_required", "order-compare-not-required"],
    ["order_count_match_required", "order-count-not-matched"],
    ["order_mismatch_blocks_required", "order-mismatch-not-blocking"],
    ["order_algorithm_pinned_required", "order-algorithm-not-pinned"],
    ["order_recompute_required", "order-recompute-not-required"],
    ["hash_value_not_shown_required", "hash-value-claimed-shown"],
    ["order_start_one_required", "order-not-start-one"],
    ["order_unique_required", "order-not-unique"],
    ["order_stable_required", "order-not-stable"],
    ["order_total_required", "order-not-total"],
    ["order_tie_breaker_required", "order-tie-breaker-not-pinned"],
    ["order_ascending_required", "order-not-ascending"],
    ["order_deterministic_required", "order-not-deterministic"],
    ["order_monotonic_required", "order-not-monotonic"],
    ["order_contiguous_required", "order-not-contiguous"],
    ["order_no_reuse_after_remove_required", "order-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_order_opened", "participant-order-claimed-opened"],
    ["participant_order_applied", "participant-order-claimed-applied"],
    ["notice_participant_order_applied", "notice-participant-order-claimed-applied"],
    ["aggregate_participant_order_applied", "aggregate-participant-order-claimed-applied"],
    ["external_participant_order_sent", "external-participant-order-claimed-sent"],
    ["email_participant_order_sent", "email-participant-order-claimed-sent"],
    ["sms_participant_order_sent", "sms-participant-order-claimed-sent"],
    ["push_participant_order_sent", "push-participant-order-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_order_bypass_enabled", "participant-order-bypass-claimed-enabled"],
    ["auto_participant_order_enabled", "auto-participant-order-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_order_opened", "clear-order-claimed-opened"],
    ["delete_order_opened", "delete-order-claimed-opened"],
    ["export_order_enabled", "export-order-claimed-enabled"],
    ["edit_order_opened", "edit-order-claimed-opened"],
    ["auto_order_opened", "auto-order-claimed-opened"],
    ["delete_on_order_opened", "delete-on-order-claimed-opened"],
    ["permanent_delete_on_order_opened",
      "permanent-delete-on-order-claimed-opened"],
    ["order_mismatch_ignored_opened",
      "order-mismatch-ignored-claimed-opened"],
    ["order_skip_opened", "order-skip-claimed-opened"],
    ["order_gap_ignored_opened", "order-gap-ignored-claimed-opened"],
    ["order_reorder_opened", "order-reorder-claimed-opened"],
    ["order_duplicate_opened", "order-duplicate-claimed-opened"],
    ["order_queue_jump_opened", "order-queue-jump-claimed-opened"],
    ["order_random_opened", "order-random-claimed-opened"],
    ["order_reverse_opened", "order-reverse-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_ORDER_LIMITS.columns_min ||
        v > PARTICIPANT_ORDER_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_ORDER_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_ORDER_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_ORDER_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_ORDER_LIMITS.badge_count_min ||
              v > PARTICIPANT_ORDER_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-order" && e.available === true) {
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
/** 当前默认声明: 总览/参与人顺序/参与人顺序可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人顺序复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantOrderClaim(): ParticipantOrderClaim {
  return {
    enabled: true, active_section: "order-overview",
    sections: PARTICIPANT_ORDER_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_ORDER_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-order",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_order_count: 0, notice_participant_order_count: 0,
    aggregate_participant_order_count: 0,
    pending_participant_order_count: 0, completed_participant_order_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_order_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_order: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_order_notice_required: true,
    order_immutable_required: true,
    order_append_only_required: true,
    order_confirmation_required: true,
    order_pagination_required: true,
    order_retention_guardrail_required: true,
    order_reference_required: true,
    order_not_delete_required: true,
    order_retrievable_required: true,
    order_source_retained_required: true,
    order_compare_required: true,
    order_count_match_required: true,
    order_mismatch_blocks_required: true,
    order_algorithm_pinned_required: true,
    order_recompute_required: true,
    hash_value_not_shown_required: true,
    order_start_one_required: true,
    order_unique_required: true,
    order_stable_required: true,
    order_total_required: true,
    order_tie_breaker_required: true,
    order_ascending_required: true,
    order_deterministic_required: true,
    order_monotonic_required: true,
    order_contiguous_required: true,
    order_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_order_opened: false,
    delete_order_opened: false,
    export_order_enabled: false,
    edit_order_opened: false,
    auto_order_opened: false,
    delete_on_order_opened: false,
    permanent_delete_on_order_opened: false,
    order_mismatch_ignored_opened: false,
    order_skip_opened: false,
    order_gap_ignored_opened: false,
    order_reorder_opened: false,
    order_duplicate_opened: false,
    order_queue_jump_opened: false,
    order_random_opened: false,
    order_reverse_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_order_opened: false, participant_order_applied: false,
    notice_participant_order_applied: false, aggregate_participant_order_applied: false,
    external_participant_order_sent: false, email_participant_order_sent: false,
    sms_participant_order_sent: false, push_participant_order_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_order_bypass_enabled: false, auto_participant_order_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantOrderLayout(claim: unknown): string[][] {
  if (!validateParticipantOrderClaim(claim).ok) return [];
  const c = claim as ParticipantOrderClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人顺序明标暂无参与人顺序记录. */
export function participantOrderSummary(claim: unknown): string {
  if (!validateParticipantOrderClaim(claim).ok) return "";
  const c = claim as ParticipantOrderClaim;
  if (!c.enabled) return "";
  const total = c.participant_order_count === 0
    ? "暂无参与人顺序记录" : `${c.participant_order_count}项参与人顺序`;
  return `参与人顺序 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人顺序须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证顺序不可篡改只追加不改删顺序分页查看保留护栏防误删对账证据须引用原记录顺序须提前通知顺序须确认不清空不编辑不删顺序不导出名单顺序不等于删除顺序可检索找回源数据保留不自动顺序不永久删除顺序须带哈希核对条目数须与参与人数对版不符须阻断不自动生成顺序顺序须钉算法须重算核对不许跳过校验顺序须逐文件比对哈希算法须钉死哈希值不显须重算比对顺序须从一开始顺序须唯一顺序须单调递增顺序须连续无缺口删除后顺序不许复用缺口不许忽略放行不许重排顺序重复顺序不许忽略放行不自动编排顺序顺序须稳定全序同刻须钉死决胜规则按时间升序结果须确定可复现不许插队不许随机倒序 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantOrder(opts: {
  selectedTier?: string; billingCycle?: string;
  participantOrderCount?: number; noticeParticipantOrderCount?: number;
  aggregateParticipantOrderCount?: number;
  pendingParticipantOrderCount?: number; completedParticipantOrderCount?: number;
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
    "selectedTier", "billingCycle", "participantOrderCount", "noticeParticipantOrderCount",
    "aggregateParticipantOrderCount",
    "pendingParticipantOrderCount", "completedParticipantOrderCount", "reminderLeadDays",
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
  const claim: ParticipantOrderClaim = {
    ...currentParticipantOrderClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantOrderCount !== undefined
      ? { participant_order_count: opts.participantOrderCount } : {}),
    ...(opts.noticeParticipantOrderCount !== undefined
      ? { notice_participant_order_count: opts.noticeParticipantOrderCount } : {}),
    ...(opts.aggregateParticipantOrderCount !== undefined
      ? { aggregate_participant_order_count: opts.aggregateParticipantOrderCount } : {}),
    ...(opts.pendingParticipantOrderCount !== undefined
      ? { pending_participant_order_count: opts.pendingParticipantOrderCount } : {}),
    ...(opts.completedParticipantOrderCount !== undefined
      ? { completed_participant_order_count: opts.completedParticipantOrderCount } : {}),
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
  const verdict = validateParticipantOrderClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantOrderLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantOrderSummary(claim) : "参与人顺序静止（减少动态）",
  };
}
