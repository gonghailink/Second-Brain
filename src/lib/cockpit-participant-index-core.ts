// Cockpit participant-index core — 参与人索引层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 参与人索引复核须提前提醒且提醒不作惩罚/
// 非一揽子/默认关/不自动绕过复核/不自动发提醒/提醒不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real participant-index/notice/aggregate/payment.
// 与 participant-entry/list/detail/remove/readd/history/archive/manifest 分工: 那诸核管参与人入口/列表/详情/删除/重新添加/历史/归档/清单/校验和/哈希核验/完整性/全量扫描/链条/锚点; 本核管参与人索引本身(索引键须唯一/索引须指向源记录/过期索引须阻断/重建须手动确认/覆盖全部条目/不许悬空/不自动重建/索引不作源数据)(索引须从一开始/索引须唯一/索引须单调递增/索引须连续无缺口/删除后索引不许复用/缺口重排重复不许忽略放行/不自动编排索引索引须在范围内索引不许重复索引不许有缺口索引以一为基且须精确不许插队不许随机倒序)(索引总览/参与人索引/索引权限, 仅掩码预览索引不可篡改只追加不改删索引分页查看保留护栏须引用原记录索引不等于删除索引可检索找回源数据保留索引须带哈希核对条目数须与参与人数对版不符须阻断不自动生成索引索引须钉算法须重算核对不许跳过校验); 与 calendar-entry 分工: 那核管日历入口.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const PARTICIPANT_INDEX_SECTION_IDS = [
  "index-overview", "participant-index", "index-permission",
  "confirm-index",
] as const;
export type ParticipantIndexSectionId = (typeof PARTICIPANT_INDEX_SECTION_IDS)[number];
export const PARTICIPANT_INDEX_SECTION_LABELS_ZH: Record<ParticipantIndexSectionId, string> = {
  "index-overview": "索引总览",
  "participant-index": "参与人索引",
  "index-permission": "索引权限",
  "confirm-index": "确认索引",
};
export const PARTICIPANT_INDEX_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PARTICIPANT_INDEX_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PARTICIPANT_INDEX_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  reminder_lead_days_min: 0, reminder_lead_days_max: 30,
  reminder_interval_days_min: 0, reminder_interval_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface ParticipantIndexSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface ParticipantIndexClaim {
  enabled: boolean; active_section: string;
  sections: ParticipantIndexSectionEntry[];
  selected_tier: string; billing_cycle: string;
  participant_index_count: number; notice_participant_index_count: number;
  aggregate_participant_index_count: number;
  pending_participant_index_count: number; completed_participant_index_count: number;
  reminder_lead_days: number; reminder_interval_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  participant_index_visible: boolean; reminder_before_event: boolean;
  consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_on_participant_index: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  participant_masked_preview_only: boolean;
  participant_identity_verification_required: boolean;
  participant_index_notice_required: boolean;
  index_immutable_required: boolean;
  index_append_only_required: boolean;
  index_confirmation_required: boolean;
  index_pagination_required: boolean;
  index_retention_guardrail_required: boolean;
  index_reference_required: boolean;
  index_not_delete_required: boolean;
  index_retrievable_required: boolean;
  index_source_retained_required: boolean;
  index_compare_required: boolean;
  index_count_match_required: boolean;
  index_mismatch_blocks_required: boolean;
  index_algorithm_pinned_required: boolean;
  index_recompute_required: boolean;
  hash_value_not_shown_required: boolean;
  index_start_one_required: boolean;
  index_unique_required: boolean;
  index_within_range_required: boolean;
  index_no_duplicate_required: boolean;
  index_no_gap_required: boolean;
  index_one_based_required: boolean;
  index_exact_required: boolean;
  index_key_unique_required: boolean;
  index_points_to_source_required: boolean;
  index_stale_blocks_required: boolean;
  index_rebuild_manual_confirm_required: boolean;
  index_coverage_required: boolean;
  index_no_dangling_required: boolean;
  index_monotonic_required: boolean;
  index_contiguous_required: boolean;
  index_no_reuse_after_remove_required: boolean;
  full_participant_details_shown: boolean;
  clear_index_opened: boolean;
  delete_index_opened: boolean;
  export_index_enabled: boolean;
  edit_index_opened: boolean;
  auto_index_opened: boolean;
  delete_on_index_opened: boolean;
  permanent_delete_on_index_opened: boolean;
  index_mismatch_ignored_opened: boolean;
  index_skip_opened: boolean;
  index_gap_ignored_opened: boolean;
  index_reindex_opened: boolean;
  index_duplicate_opened: boolean;
  index_queue_jump_opened: boolean;
  index_random_opened: boolean;
  index_reverse_opened: boolean;
  auto_rebuild_index_opened: boolean;
  index_as_source_opened: boolean;
  index_dangling_ignored_opened: boolean;
  index_rewrite_opened: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  participant_index_opened: boolean; participant_index_applied: boolean;
  notice_participant_index_applied: boolean; aggregate_participant_index_applied: boolean;
  external_participant_index_sent: boolean; email_participant_index_sent: boolean;
  sms_participant_index_sent: boolean; push_participant_index_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  participant_index_bypass_enabled: boolean; auto_participant_index_enabled: boolean;
  silent_consent_renewal_enabled: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface ParticipantIndexVerdict {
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
  "billing_cycle", "participant_index_count", "notice_participant_index_count",
  "aggregate_participant_index_count",
  "pending_participant_index_count", "completed_participant_index_count",
  "reminder_lead_days", "reminder_interval_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "participant_index_visible", "reminder_before_event", "consent_revocable",
  "fresh_consent_required", "no_penalty_on_participant_index",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "participant_masked_preview_only",
  "participant_identity_verification_required",
  "participant_index_notice_required", "index_immutable_required",
  "index_append_only_required", "index_confirmation_required",
  "index_pagination_required", "index_retention_guardrail_required",
  "index_reference_required", "index_not_delete_required",
  "index_retrievable_required", "index_source_retained_required",
  "index_compare_required", "index_count_match_required",
  "index_mismatch_blocks_required", "index_algorithm_pinned_required",
  "index_recompute_required", "hash_value_not_shown_required",
  "index_start_one_required", "index_unique_required",
  "index_within_range_required", "index_no_duplicate_required",
  "index_no_gap_required", "index_one_based_required",
  "index_exact_required",
  "index_key_unique_required", "index_points_to_source_required", "index_stale_blocks_required", "index_rebuild_manual_confirm_required", "index_coverage_required", "index_no_dangling_required",
  "index_monotonic_required", "index_contiguous_required",
  "index_no_reuse_after_remove_required",
  "full_participant_details_shown",
  "clear_index_opened", "delete_index_opened",
  "export_index_enabled", "edit_index_opened",
  "auto_index_opened", "delete_on_index_opened",
  "index_mismatch_ignored_opened", "index_skip_opened",
  "index_gap_ignored_opened", "index_reindex_opened",
  "index_duplicate_opened", "index_queue_jump_opened",
  "index_random_opened", "index_reverse_opened",
  "auto_rebuild_index_opened", "index_as_source_opened", "index_dangling_ignored_opened", "index_rewrite_opened",
  "permanent_delete_on_index_opened",
  "settings_opened", "settings_saved", "settings_applied",
  "participant_index_opened", "participant_index_applied", "notice_participant_index_applied",
  "aggregate_participant_index_applied", "external_participant_index_sent",
  "email_participant_index_sent", "sms_participant_index_sent", "push_participant_index_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "participant_index_bypass_enabled", "auto_participant_index_enabled",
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
/** 严格校验参与人索引声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项索引/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认事件恒不可用 (参与人索引未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; review/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  review、notice/aggregate 不超 review, 未开卖期
 *  五计数与 reminder_interval_days/reminder_lead_days/
 *  grace_days 恒 0 (没开通冒充已进入参与人索引复核/已完成/参与人索引复核总天数/参与人索引复核剩余/
 *  参与人索引复核/宽限天数拒), 无参与人索引 active 恒事件总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/participant_index_visible/reminder_before_event/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_on_participant_index/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (计划明示且提醒须在复核前、复核须重新明确同意不沿用旧同意不静默续期、提醒不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/participant_index_opened/applied/
 *  notice/aggregate 已参与人索引复核与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过复核/自动发提醒/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateParticipantIndexClaim(input: unknown): ParticipantIndexVerdict {
  const defects: string[] = [];
  const done = (): ParticipantIndexVerdict => ({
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
    (PARTICIPANT_INDEX_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PARTICIPANT_INDEX_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PARTICIPANT_INDEX_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`participant-index-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("participant_index_count",
    PARTICIPANT_INDEX_LIMITS.count_min, PARTICIPANT_INDEX_LIMITS.count_max, "participant-index-count");
  const notice = zeroInt("notice_participant_index_count",
    PARTICIPANT_INDEX_LIMITS.count_min, PARTICIPANT_INDEX_LIMITS.count_max,
    "notice-participant-index-count");
  const aggregate = zeroInt("aggregate_participant_index_count",
    PARTICIPANT_INDEX_LIMITS.count_min, PARTICIPANT_INDEX_LIMITS.count_max,
    "aggregate-participant-index-count");
  const pending = zeroInt("pending_participant_index_count",
    PARTICIPANT_INDEX_LIMITS.count_min, PARTICIPANT_INDEX_LIMITS.count_max,
    "pending-participant-index-count");
  const completed = zeroInt("completed_participant_index_count",
    PARTICIPANT_INDEX_LIMITS.count_min, PARTICIPANT_INDEX_LIMITS.count_max,
    "completed-participant-index-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("participant-index-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-participant-indexs-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-participant-indexs-exceed-total");
  }
  const reviewRemaining = zeroInt("reminder_lead_days",
    PARTICIPANT_INDEX_LIMITS.reminder_lead_days_min,
    PARTICIPANT_INDEX_LIMITS.reminder_lead_days_max, "reminder-lead-days");
  const reviewInterval = zeroInt("reminder_interval_days",
    PARTICIPANT_INDEX_LIMITS.reminder_interval_days_min,
    PARTICIPANT_INDEX_LIMITS.reminder_interval_days_max, "reminder-interval-days");
  if (reviewRemaining !== undefined && reviewInterval !== undefined &&
      reviewRemaining > reviewInterval) {
    defects.push("reminder-lead-exceeds-interval");
  }
  zeroInt("grace_days", PARTICIPANT_INDEX_LIMITS.grace_days_min,
    PARTICIPANT_INDEX_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "index-overview") {
    defects.push("empty-participant-index-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["participant_index_visible", "participant-index-not-visible"],
    ["reminder_before_event", "reminder-not-before-event"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_on_participant_index", "penalty-on-participant-index-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
    ["participant_masked_preview_only", "participant-not-masked-preview"],
    ["participant_identity_verification_required",
      "participant-identity-verification-not-required"],
    ["participant_index_notice_required",
      "participant-index-notice-not-required"],
    ["index_immutable_required",
      "index-not-immutable"],
    ["index_append_only_required", "index-not-append-only"],
    ["index_confirmation_required", "index-confirmation-not-required"],
    ["index_pagination_required", "index-pagination-not-required"],
    ["index_retention_guardrail_required", "index-retention-guardrail-not-required"],
    ["index_reference_required",
      "index-reference-not-required"],
    ["index_not_delete_required", "index-is-delete-allowed"],
    ["index_retrievable_required", "index-not-retrievable"],
    ["index_source_retained_required", "index-source-not-retained"],
    ["index_compare_required", "index-compare-not-required"],
    ["index_count_match_required", "index-count-not-matched"],
    ["index_mismatch_blocks_required", "index-mismatch-not-blocking"],
    ["index_algorithm_pinned_required", "index-algorithm-not-pinned"],
    ["index_recompute_required", "index-recompute-not-required"],
    ["hash_value_not_shown_required", "hash-value-claimed-shown"],
    ["index_start_one_required", "index-not-start-one"],
    ["index_unique_required", "index-not-unique"],
    ["index_within_range_required", "index-not-stable"],
    ["index_no_duplicate_required", "index-not-total"],
    ["index_no_gap_required", "index-tie-breaker-not-pinned"],
    ["index_one_based_required", "index-not-ascending"],
    ["index_exact_required", "index-not-deterministic"],
    ["index_key_unique_required", "index-key-unique-not-required"],
    ["index_points_to_source_required", "index-points-to-source-not-required"],
    ["index_stale_blocks_required", "index-stale-blocks-not-required"],
    ["index_rebuild_manual_confirm_required", "index-rebuild-manual-confirm-not-required"],
    ["index_coverage_required", "index-coverage-not-required"],
    ["index_no_dangling_required", "index-no-dangling-not-required"],
    ["index_monotonic_required", "index-not-monotonic"],
    ["index_contiguous_required", "index-not-contiguous"],
    ["index_no_reuse_after_remove_required", "index-reuse-after-remove-allowed"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["participant_index_opened", "participant-index-claimed-opened"],
    ["participant_index_applied", "participant-index-claimed-applied"],
    ["notice_participant_index_applied", "notice-participant-index-claimed-applied"],
    ["aggregate_participant_index_applied", "aggregate-participant-index-claimed-applied"],
    ["external_participant_index_sent", "external-participant-index-claimed-sent"],
    ["email_participant_index_sent", "email-participant-index-claimed-sent"],
    ["sms_participant_index_sent", "sms-participant-index-claimed-sent"],
    ["push_participant_index_sent", "push-participant-index-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["participant_index_bypass_enabled", "participant-index-bypass-claimed-enabled"],
    ["auto_participant_index_enabled", "auto-participant-index-claimed-enabled"],
    ["silent_consent_renewal_enabled", "silent-consent-renewal-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
    ["full_participant_details_shown", "full-participant-details-claimed-shown"],
    ["clear_index_opened", "clear-index-claimed-opened"],
    ["delete_index_opened", "delete-index-claimed-opened"],
    ["export_index_enabled", "export-index-claimed-enabled"],
    ["edit_index_opened", "edit-index-claimed-opened"],
    ["auto_index_opened", "auto-index-claimed-opened"],
    ["delete_on_index_opened", "delete-on-index-claimed-opened"],
    ["permanent_delete_on_index_opened",
      "permanent-delete-on-index-claimed-opened"],
    ["index_mismatch_ignored_opened",
      "index-mismatch-ignored-claimed-opened"],
    ["index_skip_opened", "index-skip-claimed-opened"],
    ["index_gap_ignored_opened", "index-gap-ignored-claimed-opened"],
    ["index_reindex_opened", "index-reindex-claimed-opened"],
    ["index_duplicate_opened", "index-duplicate-claimed-opened"],
    ["index_queue_jump_opened", "index-queue-jump-claimed-opened"],
    ["index_random_opened", "index-random-claimed-opened"],
    ["index_reverse_opened", "index-reverse-claimed-opened"],
    ["auto_rebuild_index_opened", "auto-rebuild-index-claimed-opened"],
    ["index_as_source_opened", "index-as-source-claimed-opened"],
    ["index_dangling_ignored_opened", "index-dangling-ignored-claimed-opened"],
    ["index_rewrite_opened", "index-rewrite-claimed-opened"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PARTICIPANT_INDEX_LIMITS.columns_min ||
        v > PARTICIPANT_INDEX_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PARTICIPANT_INDEX_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PARTICIPANT_INDEX_SECTION_IDS[i];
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
            e.label_zh !== PARTICIPANT_INDEX_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PARTICIPANT_INDEX_LIMITS.badge_count_min ||
              v > PARTICIPANT_INDEX_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-index" && e.available === true) {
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
/** 当前默认声明: 总览/参与人索引/参与人索引可看、确认事件灰置、
 *  免费档、年付、计数与延迟参与人索引复核宽限恒 0、恢复 30 天、两列. */
export function currentParticipantIndexClaim(): ParticipantIndexClaim {
  return {
    enabled: true, active_section: "index-overview",
    sections: PARTICIPANT_INDEX_SECTION_IDS.map((id) => ({
      id, label_zh: PARTICIPANT_INDEX_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-index",
    })),
    selected_tier: "free", billing_cycle: "annual",
    participant_index_count: 0, notice_participant_index_count: 0,
    aggregate_participant_index_count: 0,
    pending_participant_index_count: 0, completed_participant_index_count: 0,
    reminder_lead_days: 0, reminder_interval_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    participant_index_visible: true, reminder_before_event: true,
    consent_revocable: true,
    fresh_consent_required: true, no_penalty_on_participant_index: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    participant_masked_preview_only: true,
    participant_identity_verification_required: true,
    participant_index_notice_required: true,
    index_immutable_required: true,
    index_append_only_required: true,
    index_confirmation_required: true,
    index_pagination_required: true,
    index_retention_guardrail_required: true,
    index_reference_required: true,
    index_not_delete_required: true,
    index_retrievable_required: true,
    index_source_retained_required: true,
    index_compare_required: true,
    index_count_match_required: true,
    index_mismatch_blocks_required: true,
    index_algorithm_pinned_required: true,
    index_recompute_required: true,
    hash_value_not_shown_required: true,
    index_start_one_required: true,
    index_unique_required: true,
    index_within_range_required: true,
    index_no_duplicate_required: true,
    index_no_gap_required: true,
    index_one_based_required: true,
    index_exact_required: true,
    index_key_unique_required: true,
    index_points_to_source_required: true,
    index_stale_blocks_required: true,
    index_rebuild_manual_confirm_required: true,
    index_coverage_required: true,
    index_no_dangling_required: true,
    index_monotonic_required: true,
    index_contiguous_required: true,
    index_no_reuse_after_remove_required: true,
    full_participant_details_shown: false,
    clear_index_opened: false,
    delete_index_opened: false,
    export_index_enabled: false,
    edit_index_opened: false,
    auto_index_opened: false,
    delete_on_index_opened: false,
    permanent_delete_on_index_opened: false,
    index_mismatch_ignored_opened: false,
    index_skip_opened: false,
    index_gap_ignored_opened: false,
    index_reindex_opened: false,
    index_duplicate_opened: false,
    index_queue_jump_opened: false,
    index_random_opened: false,
    index_reverse_opened: false,
    auto_rebuild_index_opened: false,
    index_as_source_opened: false,
    index_dangling_ignored_opened: false,
    index_rewrite_opened: false,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    participant_index_opened: false, participant_index_applied: false,
    notice_participant_index_applied: false, aggregate_participant_index_applied: false,
    external_participant_index_sent: false, email_participant_index_sent: false,
    sms_participant_index_sent: false, push_participant_index_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    participant_index_bypass_enabled: false, auto_participant_index_enabled: false,
    silent_consent_renewal_enabled: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function participantIndexLayout(claim: unknown): string[][] {
  if (!validateParticipantIndexClaim(claim).ok) return [];
  const c = claim as ParticipantIndexClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无参与人索引明标暂无参与人索引记录. */
export function participantIndexSummary(claim: unknown): string {
  if (!validateParticipantIndexClaim(claim).ok) return "";
  const c = claim as ParticipantIndexClaim;
  if (!c.enabled) return "";
  const total = c.participant_index_count === 0
    ? "暂无参与人索引记录" : `${c.participant_index_count}项参与人索引`;
  return `参与人索引 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通参与人索引须提前提醒不罚不静默续期` +
    ` · 仅掩码预览身份须验证索引不可篡改只追加不改删索引分页查看保留护栏防误删对账证据须引用原记录索引须提前通知索引须确认不清空不编辑不删索引不导出名单索引不等于删除索引可检索找回源数据保留不自动索引不永久删除索引须带哈希核对条目数须与参与人数对版不符须阻断不自动生成索引索引须钉算法须重算核对不许跳过校验索引须逐文件比对哈希算法须钉死哈希值不显须重算比对索引须从一开始索引须唯一索引须单调递增索引须连续无缺口删除后索引不许复用缺口不许忽略放行不许重排索引重复索引不许忽略放行不自动编排索引索引须在范围内索引不许重复索引不许有缺口索引以一为基且须精确不许插队不许随机倒序索引键须唯一索引须指向源记录过期索引须阻断重建索引须手动确认索引须覆盖全部条目索引不许悬空不自动重建索引不作源数据悬空不许忽略放行不许改写索引 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitParticipantIndex(opts: {
  selectedTier?: string; billingCycle?: string;
  participantIndexCount?: number; noticeParticipantIndexCount?: number;
  aggregateParticipantIndexCount?: number;
  pendingParticipantIndexCount?: number; completedParticipantIndexCount?: number;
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
    "selectedTier", "billingCycle", "participantIndexCount", "noticeParticipantIndexCount",
    "aggregateParticipantIndexCount",
    "pendingParticipantIndexCount", "completedParticipantIndexCount", "reminderLeadDays",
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
  const claim: ParticipantIndexClaim = {
    ...currentParticipantIndexClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.participantIndexCount !== undefined
      ? { participant_index_count: opts.participantIndexCount } : {}),
    ...(opts.noticeParticipantIndexCount !== undefined
      ? { notice_participant_index_count: opts.noticeParticipantIndexCount } : {}),
    ...(opts.aggregateParticipantIndexCount !== undefined
      ? { aggregate_participant_index_count: opts.aggregateParticipantIndexCount } : {}),
    ...(opts.pendingParticipantIndexCount !== undefined
      ? { pending_participant_index_count: opts.pendingParticipantIndexCount } : {}),
    ...(opts.completedParticipantIndexCount !== undefined
      ? { completed_participant_index_count: opts.completedParticipantIndexCount } : {}),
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
  const verdict = validateParticipantIndexClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: participantIndexLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? participantIndexSummary(claim) : "参与人索引静止（减少动态）",
  };
}
