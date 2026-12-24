// Cockpit participant-chain core — 参与人链条层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人链条复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-chain/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那十一核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/哈希核验/完整性/全量扫描; 本核管参与人链条本身(链条须连续不断/顺序不可乱/链首须钉锚点/每环须引用前环哈希/断链须阻断/缺口重排分叉不许忽略放行/不自动建链)(链条总览/参与人链条/链条权限, 仅掩码预览链条不可篡改只追加不改删链条分页查看保留护栏须引用原记录链条不等于删除链条可检索找回源数据保留链条须带哈希核对条目数须与参与人数对版不符须阻断不自动生成链条链条须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_CHAIN_SECTION_IDS = [
  "chain-overview", "participant-chain", "chain-permission",
  "confirm-chain",
] as const;
export type ParticipantChainSectionId = (typeof PARTICIPANT_CHAIN_SECTION_IDS)[number];
export const PARTICIPANT_CHAIN_SECTION_LABELS_ZH: Record<ParticipantChainSectionId, string> = {
  "chain-overview": "链条总览",
  "participant-chain": "参与人链条",
  "chain-permission": "链条权限",
  "confirm-chain": "确认链条",
};
export const PARTICIPANT_CHAIN_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_CHAIN_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_CHAIN_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantChainSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantChainClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantChainSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_chain_count: number; notice_participant_chain_count: number;
  aggregate_participant_chain_count: number;
  pending_participant_chain_count: number; completed_participant_chain_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_chain_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_chain: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_chain_notice_required: boolean;
  chain_immutable_required: boolean;
  chain_append_only_required: boolean;
  chain_confirmation_required: boolean;
  chain_pagination_required: boolean;
  chain_retention_guardrail_required: boolean;
  chain_reference_required: boolean;
  chain_not_delete_required: boolean;
  chain_retrievable_required: boolean;
  chain_source_retained_required: boolean;
  chain_compare_required: boolean;
  chain_count_match_required: boolean;
  chain_mismatch_blocks_required: boolean;
  chain_algorithm_pinned_required: boolean;
  chain_recompute_required: boolean;
  hash_value_not_shown_required: boolean;
  chain_continuous_required: boolean;
  chain_order_required: boolean;
  chain_anchor_required: boolean;
  chain_prev_hash_required: boolean;
  chain_break_blocks_required: boolean;
  full_participant_details_shown: boolean;
  clear_chain_opened: boolean;
  delete_chain_opened: boolean;
  export_chain_enabled: boolean;
  edit_chain_opened: boolean;
  auto_chain_opened: boolean;
  delete_on_chain_opened: boolean;
  permanent_delete_on_chain_opened: boolean;
  chain_mismatch_ignored_opened: boolean;
  chain_skip_opened: boolean;
  chain_gap_ignored_opened: boolean;
  chain_reorder_opened: boolean;
  chain_fork_ignored_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_chain_opened: boolean; participant_chain_applied: boolean;
  notice_participant_chain_applied: boolean; aggregate_participant_chain_applied: boolean;
  external_participant_chain_sent: boolean; email_participant_chain_sent: boolean;
  sms_participant_chain_sent: boolean; push_participant_chain_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_chain_bypass_enabled: boolean; auto_participant_chain_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantChainVerdict {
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
  "billing_cycle", "participant_chain_count", "notice_participant_chain_count",
  "aggregate_participant_chain_count",
  "pending_participant_chain_count", "completed_participant_chain_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_chain_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_chain",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_chain_notice_required", "chain_immutable_required",
  "chain_append_only_required", "chain_confirmation_required",
  "chain_pagination_required", "chain_retention_guardrail_required",
  "chain_reference_required", "chain_not_delete_required",
  "chain_retrievable_required", "chain_source_retained_required",
  "chain_compare_required", "chain_count_match_required",
  "chain_mismatch_blocks_required", "chain_algorithm_pinned_required",
  "chain_recompute_required", "hash_value_not_shown_required",
  "chain_continuous_required", "chain_order_required",
  "chain_anchor_required", "chain_prev_hash_required",
  "chain_break_blocks_required",
  "full_participant_details_shown",
  "clear_chain_opened", "delete_chain_opened",
  "export_chain_enabled", "edit_chain_opened",
  "auto_chain_opened", "delete_on_chain_opened",
  "chain_mismatch_ignored_opened", "chain_skip_opened",
  "chain_gap_ignored_opened", "chain_reorder_opened",
  "chain_fork_ignored_opened",
  "permanent_delete_on_chain_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_chain_opened", "participant_chain_applied", "notice_participant_chain_applied",
  "aggregate_participant_chain_applied", "external_participant_chain_sent",
  "email_participant_chain_sent", "sms_participant_chain_sent", "push_participant_chain_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_chain_bypass_enabled", "auto_participant_chain_enabled",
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
/** 严格校验参与人链条声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人链条未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人链条复核/已完成/参与人链条复核总天数/参与人链条复核剩余/
 *  参与人链条复核/宽限天数拒), 无参与人链条 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_chain_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_chain/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_chain_opened/applied/
 *  notice/aggregate 已参与人链条复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantChainClaim(input: unknown): ParticipantChainVerdict {
  const defects: string[] = [];
  const done = (): ParticipantChainVerdict => ({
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
    (PARTICIPANT_CHAIN_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_CHAIN_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_CHAIN_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-chain-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_chain_count",
    PARTICIPANT_CHAIN_LIMITS.count_min, PARTICIPANT_CHAIN_LIMITS.count_max, "participant-chain-count");
  const notice = zeroInt("notice_participant_chain_count",
    PARTICIPANT_CHAIN_LIMITS.count_min, PARTICIPANT_CHAIN_LIMITS.count_max,
    "notice-participant-chain-count");
  const aggregate = zeroInt("aggregate_participant_chain_count",
    PARTICIPANT_CHAIN_LIMITS.count_min, PARTICIPANT_CHAIN_LIMITS.count_max,
    "aggregate-participant-chain-count");
  const pending = zeroInt("pending_participant_chain_count",
    PARTICIPANT_CHAIN_LIMITS.count_min, PARTICIPANT_CHAIN_LIMITS.count_max,
    "pending-participant-chain-count");
  const completed = zeroInt("completed_participant_chain_count",
    PARTICIPANT_CHAIN_LIMITS.count_min, PARTICIPANT_CHAIN_LIMITS.count_max,
    "completed-participant-chain-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-chain-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-chains-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-chains-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_CHAIN_LIMITS.reminder_lead_days_min,
    PARTICIPANT_CHAIN_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_CHAIN_LIMITS.reminder_interval_days_min,
    PARTICIPANT_CHAIN_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_CHAIN_LIMITS.grace_days_min,
    PARTICIPANT_CHAIN_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "chain-overview") {
    defects.push("empty-participant-chain-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_chain_visible", "participant-chain-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_chain", "penalty-on-participant-chain-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_chain_notice_required",
      "participant-chain-notice-not-required"],
    ["chain_immutable_required",
      "chain-not-immutable"],
    ["chain_append_only_required", "chain-not-append-only"],
    ["chain_confirmation_required", "chain-confirmation-not-required"],
    ["chain_pagination_required", "chain-pagination-not-required"],
    ["chain_retention_guardrail_required", "chain-retention-guardrail-not-required"],
    ["chain_reference_required",
      "chain-reference-not-required"],
    ["chain_not_delete_required", "chain-is-delete-allowed"],
    ["chain_retrievable_required", "chain-not-retrievable"],
    ["chain_source_retained_required", "chain-source-not-retained"],
    ["chain_compare_required", "chain-compare-not-required"],
    ["chain_count_match_required", "chain-count-not-matched"],
    ["chain_mismatch_blocks_required", "chain-mismatch-not-blocking"],
    ["chain_algorithm_pinned_required", "chain-algorithm-not-pinned"],
    ["chain_recompute_required", "chain-recompute-not-required"],
    ["hash_value_not_shown_required", "hash-value-claimed-shown"],
    ["chain_continuous_required", "chain-not-continuous"],
    ["chain_order_required", "chain-order-not-required"],
    ["chain_anchor_required", "chain-anchor-not-required"],
    ["chain_prev_hash_required", "chain-prev-hash-not-required"],
    ["chain_break_blocks_required", "chain-break-not-blocking"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_chain_opened", "participant-chain-claimed-opened"],
    ["participant_chain_applied", "participant-chain-claimed-applied"],
    ["notice_participant_chain_applied", "notice-participant-chain-claimed-applied"],
    ["aggregate_participant_chain_applied", "aggregate-participant-chain-claimed-applied"],
    ["external_participant_chain_sent", "external-participant-chain-claimed-sent"],
    ["email_participant_chain_sent", "email-participant-chain-claimed-sent"],
    ["sms_participant_chain_sent", "sms-participant-chain-claimed-sent"],
    ["push_participant_chain_sent", "push-participant-chain-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_chain_bypass_enabled", "participant-chain-bypass-claimed-enabled"],
    ["auto_participant_chain_enabled", "auto-participant-chain-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_chain_opened", "clear-chain-claimed-opened"],
    ["delete_chain_opened", "delete-chain-claimed-opened"],
    ["export_chain_enabled", "export-chain-claimed-enabled"],
    ["edit_chain_opened", "edit-chain-claimed-opened"],
    ["auto_chain_opened", "auto-chain-claimed-opened"],
    ["delete_on_chain_opened", "delete-on-chain-claimed-opened"],
    ["permanent_delete_on_chain_opened",
      "permanent-delete-on-chain-claimed-opened"],
    ["chain_mismatch_ignored_opened",
      "chain-mismatch-ignored-claimed-opened"],
    ["chain_skip_opened", "chain-skip-claimed-opened"],
    ["chain_gap_ignored_opened", "chain-gap-ignored-claimed-opened"],
    ["chain_reorder_opened", "chain-reorder-claimed-opened"],
    ["chain_fork_ignored_opened", "chain-fork-ignored-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_CHAIN_LIMITS.columns_min ||
        v > PARTICIPANT_CHAIN_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_CHAIN_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_CHAIN_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_CHAIN_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_CHAIN_LIMITS.badge_count_min ||
              v > PARTICIPANT_CHAIN_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-chain" && e.available === true) {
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
/** 当前默认声明: 总览/参与人链条/参与人链条可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人链条复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantChainClaim(): ParticipantChainClaim {
  return {
    enabled: true, active_section: "chain-overview",
    sections: PARTICIPANT_CHAIN_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_CHAIN_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-chain",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_chain_count: 0, notice_participant_chain_count: 0,
    aggregate_participant_chain_count: 0,
    pending_participant_chain_count: 0, completed_participant_chain_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_chain_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_chain: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_chain_notice_required: true,
    chain_immutable_required: true,
    chain_append_only_required: true,
    chain_confirmation_required: true,
    chain_pagination_required: true,
    chain_retention_guardrail_required: true,
    chain_reference_required: true,
    chain_not_delete_required: true,
    chain_retrievable_required: true,
    chain_source_retained_required: true,
    chain_compare_required: true,
    chain_count_match_required: true,
    chain_mismatch_blocks_required: true,
    chain_algorithm_pinned_required: true,
    chain_recompute_required: true,
    hash_value_not_shown_required: true,
    chain_continuous_required: true,
    chain_order_required: true,
    chain_anchor_required: true,
    chain_prev_hash_required: true,
    chain_break_blocks_required: true,
    full_participant_details_shown: false,
    clear_chain_opened: false,
    delete_chain_opened: false,
    export_chain_enabled: false,
    edit_chain_opened: false,
    auto_chain_opened: false,
    delete_on_chain_opened: false,
    permanent_delete_on_chain_opened: false,
    chain_mismatch_ignored_opened: false,
    chain_skip_opened: false,
    chain_gap_ignored_opened: false,
    chain_reorder_opened: false,
    chain_fork_ignored_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_chain_opened: false, participant_chain_applied: false,
    notice_participant_chain_applied: false, aggregate_participant_chain_applied: false,
    external_participant_chain_sent: false, email_participant_chain_sent: false,
    sms_participant_chain_sent: false, push_participant_chain_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_chain_bypass_enabled: false, auto_participant_chain_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantChainLayout(claim: unknown): string[][] {
  if (!validateParticipantChainClaim(claim).ok) return [];
  const c = claim as ParticipantChainClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人链条明标暂无参与人链条记录. */
export function participantChainSummary(claim: unknown): string {
  if (!validateParticipantChainClaim(claim).ok) return "";
  const c = claim as ParticipantChainClaim;
  if (!c.enabled) return "";
  const total = c.participant_chain_count === 0
    ? "暂无参与人链条记录" : `${c.participant_chain_count}项参与人链条`;
  return `参与人链条 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人链条须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证链条不可篡改只追加不改删链条分页查看保留护栏防误删对账证据须引用原记录链条须提前通知链条须确认不清空不编辑不删链条不导出名单链条不等于删除链条可检索找回源数据保留不自动链条不永久删除链条须带哈希核对条目数须与参与人数对版不符须阻断不自动生成链条链条须钉算法须重算核对不许跳过校验链条须逐文件比对哈希算法须钉死哈希值不显须重算比对链条须连续不断顺序不可乱链首须钉锚点每环须引用前环哈希断链须阻断缺口不许忽略放行不许重排链条分叉不许忽略放行不自动建链 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantChain(opts: {
  selectedTier?: string; billingCycle?: string;
  participantChainCount?: number; noticeParticipantChainCount?: number;
  aggregateParticipantChainCount?: number;
  pendingParticipantChainCount?: number; completedParticipantChainCount?: number;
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
    "selectedTier", "billingCycle", "participantChainCount", "noticeParticipantChainCount",
    "aggregateParticipantChainCount",
    "pendingParticipantChainCount", "completedParticipantChainCount", "reminderLeadDays",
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
  const claim: ParticipantChainClaim = {
    ...currentParticipantChainClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantChainCount !== undefined
      ? { participant_chain_count: opts.participantChainCount } : {}),
    ...(opts.noticeParticipantChainCount !== undefined
      ? { notice_participant_chain_count: opts.noticeParticipantChainCount } : {}),
    ...(opts.aggregateParticipantChainCount !== undefined
      ? { aggregate_participant_chain_count: opts.aggregateParticipantChainCount } : {}),
    ...(opts.pendingParticipantChainCount !== undefined
      ? { pending_participant_chain_count: opts.pendingParticipantChainCount } : {}),
    ...(opts.completedParticipantChainCount !== undefined
      ? { completed_participant_chain_count: opts.completedParticipantChainCount } : {}),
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
  const verdict = validateParticipantChainClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantChainLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantChainSummary(claim) : "参与人链条静止（减少动态）",
  };
}
