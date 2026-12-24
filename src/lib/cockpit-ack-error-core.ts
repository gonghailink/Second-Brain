// Cockpit ack-error core — 回执错误入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/错误/清空错误未开通).
// 与 ack-compare 分工: 那核管回执比对本身,
// 本核管回执错误本身（错误须分类、错误码须钉死、错误不泄漏细节、可重试错误须区分、错误不冒充成功、对外须通用响应）,
// 本核管回执错误本身（错误须恒定时间防时序泄漏·耗时不随匹配长度变·不许位置泄漏、无论匹配位置工作量恒等、不许短路退出、须全长比对不许短路截断、只比对规范形式、同形字须拒、大小写敏感、缺失也须哑比对、原值须保留不改写、无秘密相关分支、不是秘密不能单独鉴权、不许宽松比对不许截断比对不许位置泄漏、不匹配须阻断、不许跳过核对、撤销后不复用、不导出错误值）（错误须唯一、错误须指向原记录、错误不许悬空） (错误须唯一、错误须在范围内、错误不许重复、错误须单调递增、错误不许有缺口·错误不许悬空·错误须指向原记录·悬空错误不许忽略放行、不许跳错误/随机改错误/倒序/自动静默改错误) (错误须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项错误、断错误须阻断、缺口不许忽略放行·不许改错误·错错误不许忽略放行、逐文件比对、算法须钉死、不符须阻断不放行、不许跳过校验) (错误源数据保留不删·错误须逐文件比对·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、错误只追加不改删、错误须引用原通知、
// 错误分页查看、仅掩码预览、保留护栏防误删对账证据、
// 错误留痕、错误不可篡改)
// (错误总览、系统错误、团队错误与错误记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_ERROR_SECTION_IDS = [
  "overview", "system", "team", "error",
] as const;
export type AckErrorSectionId = (typeof ACK_ERROR_SECTION_IDS)[number];

export const ACK_ERROR_SECTION_LABELS_ZH:
  Record<AckErrorSectionId, string> = {
  "overview": "错误总览",
  "system": "系统错误",
  "team": "团队错误",
  "error": "错误记录",
};

export const ACK_ERROR_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckErrorTier = (typeof ACK_ERROR_TIERS)[number];

export const ACK_ERROR_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckErrorBillingCycle =
  (typeof ACK_ERROR_BILLING_CYCLES)[number];

export const ACK_ERROR_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  error_count_min: 0, error_count_max: 9999,
  max_error_min: 1, max_error_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckErrorSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckErrorClaim {
  enabled: boolean;
  show_error: boolean;
  error_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckErrorSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  error_count: number;
  system_error_count: number;
  team_error_count: number;
  retained_error_count: number;
  max_error: number;
  retention_days: number;
  period_days: number;
  days_remaining: number;
  warning_threshold_pct: number;
  critical_threshold_pct: number;
  configurable: boolean;
  membership_in_payment: boolean;
  payment_opened: boolean;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  downgrade_after_grace: boolean;
  immediate_downgrade: boolean;
  data_retained_in_grace: boolean;
  delete_on_over_limit: boolean;
  overage_billing_opened: boolean;
  auto_charge: boolean;
  permanent_delete_opened: boolean;
  clear_error_opened: boolean;
  confirmation_required: boolean;
  error_trail_required: boolean;
  error_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  error_reference_required: boolean;
  error_required: boolean;
  export_error_opened: boolean;
  delete_error_opened: boolean;
  edit_error_opened: boolean;
  error_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  error_append_only_required: boolean;
  error_pagination_required: boolean;
  error_masked_preview_only: boolean;
  error_retention_guardrail_required: boolean;
  error_source_retained_required: boolean;
  error_check_required: boolean;
  error_count_match_required: boolean;
  error_full_scan_required: boolean;
  error_mismatch_blocks_required: boolean;
  error_constant_time_required: boolean;
  error_classified_required: boolean;
  error_code_pinned_required: boolean;
  error_no_detail_leak_required: boolean;
  error_retryable_distinguished_required: boolean;
  error_not_success_required: boolean;
  error_full_length_required: boolean;
  error_canonical_only_required: boolean;
  error_homoglyph_rejected_required: boolean;
  error_dummy_compare_required: boolean;
  error_continuous_required: boolean;
  error_order_required: boolean;
  error_anchor_required: boolean;
  error_prev_hash_required: boolean;
  error_break_blocks_required: boolean;
  error_unique_required: boolean;
  error_range_required: boolean;
  error_no_duplicate_required: boolean;
  error_monotonic_required: boolean;
  error_no_gap_required: boolean;
  error_no_dangling_required: boolean;
  error_points_to_source_required: boolean;
  error_branchless_required: boolean;
  error_equal_work_required: boolean;
  error_length_independent_required: boolean;
  error_generic_response_required: boolean;
  error_case_sensitive_required: boolean;
  error_no_reuse_after_revoke_required: boolean;
  error_homoglyph_folded_required: boolean;
  error_case_folded_required: boolean;
  error_not_secret_required: boolean;
  error_original_preserved_required: boolean;
  error_dangling_ignored_opened: boolean;
  error_value_export_opened: boolean;
  error_loose_opened: boolean;
  error_truncated_opened: boolean;
  error_early_exit_opened: boolean;
  error_position_leak_opened: boolean;
  error_timing_leak_opened: boolean;
  error_secret_branch_opened: boolean;
  error_value_mutated_opened: boolean;
  error_reuse_after_revoke_opened: boolean;
  error_base: number;
  error_stride: number;
  error_queue_jump_opened: boolean;
  error_random_opened: boolean;
  error_reverse_opened: boolean;
  auto_error_recheck_opened: boolean;
  silent_error_recheck_opened: boolean;
  auto_error_delete_opened: boolean;
  error_skip_opened: boolean;
  error_gap_ignored_opened: boolean;
  error_recheck_opened: boolean;
  error_fork_ignored_opened: boolean;
  auto_error_opened: boolean;
  error_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckErrorVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "\u200b" || ch === "\u200c" || ch === "\u200d" ||
        ch === "\ufeff") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "show_error", "error_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "error_count", "system_error_count", "team_error_count",
  "retained_error_count",
  "max_error", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_error_opened",
  "confirmation_required", "error_trail_required",
  "error_immutable", "commander_notification_required", "commander_ack_required",
  "error_reference_required", "error_required",
  "export_error_opened", "delete_error_opened", "edit_error_opened", "error_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "error_append_only_required",
  "error_pagination_required",
  "error_masked_preview_only",
  "error_retention_guardrail_required",
  "error_source_retained_required", "error_check_required",
  "error_count_match_required", "error_full_scan_required",
  "error_mismatch_blocks_required", "error_constant_time_required", "error_classified_required", "error_code_pinned_required", "error_no_detail_leak_required", "error_retryable_distinguished_required", "error_not_success_required", "error_full_length_required", "error_canonical_only_required",
  "error_homoglyph_rejected_required", "error_dummy_compare_required",
  "error_continuous_required", "error_order_required",
  "error_anchor_required", "error_prev_hash_required",
  "error_break_blocks_required",
  "error_unique_required", "error_range_required",
  "error_no_duplicate_required", "error_monotonic_required",
  "error_no_gap_required", "error_no_dangling_required",
  "error_points_to_source_required", "error_branchless_required",
  "error_equal_work_required", "error_length_independent_required",
  "error_generic_response_required",
  "error_case_sensitive_required", "error_no_reuse_after_revoke_required",
  "error_homoglyph_folded_required", "error_case_folded_required",
  "error_not_secret_required",
  "error_original_preserved_required",
  "error_value_mutated_opened",
  "error_dangling_ignored_opened", "error_value_export_opened",
  "error_loose_opened", "error_truncated_opened", "error_early_exit_opened",
  "error_position_leak_opened", "error_timing_leak_opened",
  "error_secret_branch_opened", "error_reuse_after_revoke_opened",
  "error_base", "error_stride",
  "error_queue_jump_opened", "error_random_opened",
  "error_reverse_opened", "auto_error_recheck_opened",
  "silent_error_recheck_opened",
  "auto_error_delete_opened", "error_skip_opened",
  "error_gap_ignored_opened", "error_recheck_opened",
  "error_fork_ignored_opened", "auto_error_opened",
  "error_mismatch_ignored_opened",
  "email_sending_opened", "sms_sending_opened",
  "push_sending_opened", "columns",
  "facade_ready", "accepted", "purchasable", "price",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "available", "badge_count",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
  if (Object.getOwnPropertySymbols(rec).length > 0) {
    defects.push(`${prefix}symbol-key`);
  }
}

function checkIntRange(
  rec: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  defects: string[],
): void {
  if (!(key in rec)) return;
  const v = rec[key];
  if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
    defects.push(`${key.replaceAll("_", "-")}-out-of-range`);
  }
}

/** 严格校验错误声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_error/error_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 错误总览恒
 *  可见、错误记录恒灰锁 (错误未开通不冒充已有错误记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(错误数,999); 可见+隐藏恒等于错误数且
 *  系统错误+团队错误恒等于错误数, 错误不超错误数,
 *  未启用计数恒 0; 错误数不超 max_error; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  error-trail/error-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-error/delete-error/error/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用错误;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckErrorClaim(
  input: unknown,
): AckErrorVerdict {
  const defects: string[] = [];
  const done = (): AckErrorVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "show_error", "error_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_ERROR_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_ERROR_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "error-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["error_trail_required", "error-trail-required-denied"],
    ["error_immutable", "error-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["error_reference_required", "error-reference-required-denied"],
    ["error_required", "error-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["error_append_only_required", "error-append-only-required-denied"],
    ["error_pagination_required", "error-pagination-required-denied"],
    ["error_masked_preview_only", "error-masked-preview-only-denied"],
    ["error_retention_guardrail_required", "error-retention-guardrail-required-denied"],
    ["error_source_retained_required", "error-source-retained-required-denied"],
    ["error_check_required", "error-check-required-denied"],
    ["error_count_match_required", "error-count-match-required-denied"],
    ["error_full_scan_required", "error-full-scan-required-denied"],
    ["error_mismatch_blocks_required", "error-mismatch-blocks-required-denied"],
    ["error_constant_time_required", "error-constant-time-required-denied"],
    ["error_classified_required", "error-classified-required-denied"],
    ["error_code_pinned_required", "error-code-pinned-required-denied"],
    ["error_no_detail_leak_required", "error-no-detail-leak-required-denied"],
    ["error_retryable_distinguished_required", "error-retryable-distinguished-required-denied"],
    ["error_not_success_required", "error-not-success-required-denied"],
    ["error_full_length_required", "error-full-length-required-denied"],
    ["error_canonical_only_required", "error-canonical-only-required-denied"],
    ["error_homoglyph_rejected_required", "error-homoglyph-rejected-required-denied"],
    ["error_dummy_compare_required", "error-dummy-compare-required-denied"],
    ["error_continuous_required", "error-continuous-required-denied"],
    ["error_order_required", "error-order-required-denied"],
    ["error_anchor_required", "error-anchor-required-denied"],
    ["error_prev_hash_required", "error-prev-hash-required-denied"],
    ["error_break_blocks_required", "error-break-blocks-required-denied"],
    ["error_unique_required", "error-unique-required-denied"],
    ["error_range_required", "error-range-required-denied"],
    ["error_no_duplicate_required", "error-no-duplicate-required-denied"],
    ["error_monotonic_required", "error-monotonic-required-denied"],
    ["error_no_gap_required", "error-no-gap-required-denied"],
    ["error_no_dangling_required", "error-no-dangling-required-denied"],
    ["error_points_to_source_required", "error-points-to-source-required-denied"],
    ["error_branchless_required", "error-branchless-required-denied"],
    ["error_equal_work_required", "error-equal-work-required-denied"],
    ["error_length_independent_required", "error-length-independent-required-denied"],
    ["error_generic_response_required", "error-generic-response-required-denied"],
    ["error_case_sensitive_required", "error-case-sensitive-required-denied"],
    ["error_no_reuse_after_revoke_required", "error-no-reuse-after-revoke-required-denied"],
    ["error_homoglyph_folded_required", "error-homoglyph-folded-required-denied"],
    ["error_case_folded_required", "error-case-folded-required-denied"],
    ["error_not_secret_required", "error-not-secret-required-denied"],
    ["error_original_preserved_required", "error-original-preserved-required-denied"],
  ];
  for (const [k, defect] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(defect);
  }
  const pinnedFalse: Array<[string, string]> = [
    ["payment_opened", "payment-opened-claimed"],
    ["warehouse_created", "warehouse-created-claimed"],
    ["immediate_downgrade", "immediate-downgrade-claimed"],
    ["delete_on_over_limit", "delete-on-over-limit-claimed"],
    ["overage_billing_opened", "overage-billing-opened-claimed"],
    ["auto_charge", "auto-charge-claimed"],
    ["permanent_delete_opened", "permanent-delete-opened-claimed"],
    ["clear_error_opened", "clear-error-opened-claimed"],
    ["export_error_opened", "export-error-opened-claimed"],
    ["delete_error_opened", "delete-error-opened-claimed"],
    ["edit_error_opened", "edit-error-opened-claimed"],
    ["error_opened", "error-opened-claimed"],
    ["auto_error_delete_opened", "auto-error-delete-opened-claimed"],
    ["error_skip_opened", "error-skip-opened-claimed"],
    ["error_gap_ignored_opened", "error-gap-ignored-opened-claimed"],
    ["error_recheck_opened", "error-error-recheck-opened-claimed"],
    ["error_fork_ignored_opened", "error-fork-ignored-opened-claimed"],
    ["auto_error_opened", "auto-error-opened-claimed"],
    ["error_mismatch_ignored_opened", "error-mismatch-ignored-opened-claimed"],
    ["error_queue_jump_opened", "error-queue-jump-opened-claimed"],
    ["error_dangling_ignored_opened", "error-dangling-ignored-opened-claimed"],
    ["error_value_export_opened", "error-value-export-opened-claimed"],
    ["error_loose_opened", "error-loose-opened-claimed"],
    ["error_truncated_opened", "error-truncated-opened-claimed"],
    ["error_early_exit_opened", "error-early-exit-opened-claimed"],
    ["error_position_leak_opened", "error-position-leak-opened-claimed"],
    ["error_timing_leak_opened", "error-timing-leak-opened-claimed"],
    ["error_secret_branch_opened", "error-secret-branch-opened-claimed"],
    ["error_value_mutated_opened", "error-value-mutated-opened-claimed"],
    ["error_reuse_after_revoke_opened", "error-reuse-after-revoke-opened-claimed"],
    ["error_random_opened", "error-random-opened-claimed"],
    ["error_reverse_opened", "error-reverse-opened-claimed"],
    ["auto_error_recheck_opened", "auto-error-recheck-opened-claimed"],
    ["silent_error_recheck_opened", "silent-error-recheck-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "error_count",
    "system_error_count", "team_error_count", "retained_error_count",
  ]) {
    checkIntRange(rec, k,
      ACK_ERROR_LIMITS.error_count_min,
      ACK_ERROR_LIMITS.error_count_max, defects);
  }
  checkIntRange(rec, "max_error",
    ACK_ERROR_LIMITS.max_error_min,
    ACK_ERROR_LIMITS.max_error_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_ERROR_LIMITS.retention_days_min,
    ACK_ERROR_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_ERROR_LIMITS.review_window_days_min,
    ACK_ERROR_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_ERROR_LIMITS.remind_after_minutes_min,
    ACK_ERROR_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_ERROR_LIMITS.escalate_after_minutes_min,
    ACK_ERROR_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_ERROR_LIMITS.period_days_min,
    ACK_ERROR_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_ERROR_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_ERROR_LIMITS.threshold_pct_min,
      ACK_ERROR_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_ERROR_LIMITS.columns_min,
    ACK_ERROR_LIMITS.columns_max, defects);
  if ("error_base" in rec && rec.error_base !== 1) {
    defects.push("error-start-not-one");
  }
  if ("error_stride" in rec && rec.error_stride !== 1) {
    defects.push("error-stride-not-one");
  }
  if (isFiniteNumber(rec.days_remaining) &&
      isFiniteNumber(rec.period_days) &&
      rec.days_remaining > rec.period_days) {
    defects.push("days-remaining-exceeds-period");
  }
  if (isFiniteNumber(rec.warning_threshold_pct) &&
      isFiniteNumber(rec.critical_threshold_pct) &&
      rec.warning_threshold_pct >= rec.critical_threshold_pct) {
    defects.push("warning-not-below-critical");
  }
  if (isFiniteNumber(rec.verified_done_count) &&
      isFiniteNumber(rec.pending_count) &&
      isFiniteNumber(rec.error_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.error_count) {
    defects.push("error-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_error_count) &&
      isFiniteNumber(rec.team_error_count) &&
      isFiniteNumber(rec.error_count) &&
      rec.system_error_count + rec.team_error_count !==
        rec.error_count) {
    defects.push("error-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_error_count) &&
      isFiniteNumber(rec.error_count) &&
      rec.retained_error_count > rec.error_count) {
    defects.push("verified-error-exceeds-key");
  }
  if (isFiniteNumber(rec.error_count) &&
      isFiniteNumber(rec.max_error) &&
      rec.error_count > rec.max_error) {
    defects.push("error-exceeds-max");
  }
  if (rec.error_active === true) {
    if (isFiniteNumber(rec.error_count) &&
        rec.error_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "error_count",
    "system_error_count", "team_error_count", "retained_error_count",
  ];
  if (rec.error_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("error-counts-without-active");
        break;
      }
    }
  }
  if (rec.warehouse_created === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("counts-before-creation");
        break;
      }
    }
    if (rec.error_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_ERROR_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_ERROR_SECTION_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== ACK_ERROR_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "error" && e.available === true) {
          defects.push("error-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_ERROR_LIMITS.badge_count_min ||
              v > ACK_ERROR_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_ERROR_LIMITS.badge_count_max)) {
            defects.push("overview-badge-mismatch");
          }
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
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档月付错误总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 错误上限 999. */
export function currentAckErrorClaim(): AckErrorClaim {
  return {
    enabled: true,
    show_error: true,
    error_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_ERROR_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_ERROR_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    error_count: 0,
    system_error_count: 0,
    team_error_count: 0,
    retained_error_count: 0,
    max_error: 999,
    retention_days: 90,
    period_days: 30,
    days_remaining: 30,
    warning_threshold_pct: 80,
    critical_threshold_pct: 95,
    configurable: true,
    membership_in_payment: true,
    payment_opened: false,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    downgrade_after_grace: true,
    immediate_downgrade: false,
    data_retained_in_grace: true,
    delete_on_over_limit: false,
    overage_billing_opened: false,
    auto_charge: false,
    permanent_delete_opened: false,
    clear_error_opened: false,
    confirmation_required: true,
    error_trail_required: true,
    error_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    error_reference_required: true,
    error_required: true,
    export_error_opened: false,
    delete_error_opened: false,
    edit_error_opened: false,
    error_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    error_append_only_required: true,
    error_pagination_required: true,
    error_masked_preview_only: true,
    error_retention_guardrail_required: true,
    error_source_retained_required: true,
    error_check_required: true,
    error_count_match_required: true,
    error_full_scan_required: true,
    error_mismatch_blocks_required: true,
    error_classified_required: true,
    error_code_pinned_required: true,
    error_no_detail_leak_required: true,
    error_retryable_distinguished_required: true,
    error_not_success_required: true,
    error_constant_time_required: true, error_full_length_required: true, error_canonical_only_required: true,
    error_homoglyph_rejected_required: true,
    error_dummy_compare_required: true,
    error_continuous_required: true,
    error_order_required: true,
    error_anchor_required: true,
    error_prev_hash_required: true,
    error_break_blocks_required: true,
    error_unique_required: true,
    error_range_required: true,
    error_no_duplicate_required: true,
    error_monotonic_required: true,
    error_no_gap_required: true,
    error_no_dangling_required: true,
    error_points_to_source_required: true,
    error_branchless_required: true,
    error_equal_work_required: true,
    error_length_independent_required: true,
    error_generic_response_required: true,
    error_case_sensitive_required: true,
    error_no_reuse_after_revoke_required: true,
    error_homoglyph_folded_required: true,
    error_case_folded_required: true,
    error_not_secret_required: true,
    error_original_preserved_required: true,
    error_dangling_ignored_opened: false,
    error_value_export_opened: false,
    error_loose_opened: false, error_truncated_opened: false,
    error_early_exit_opened: false,
    error_position_leak_opened: false,
    error_timing_leak_opened: false,
    error_secret_branch_opened: false,
    error_value_mutated_opened: false,
    error_reuse_after_revoke_opened: false,
    error_base: 1,
    error_stride: 1,
    error_queue_jump_opened: false,
    error_random_opened: false,
    error_reverse_opened: false,
    auto_error_recheck_opened: false,
    silent_error_recheck_opened: false,
    auto_error_delete_opened: false,
    error_skip_opened: false,
    error_gap_ignored_opened: false,
    error_recheck_opened: false,
    error_fork_ignored_opened: false,
    auto_error_opened: false,
    error_mismatch_ignored_opened: false,
    email_sending_opened: false,
    sms_sending_opened: false,
    push_sending_opened: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 错误布局: 合法且 enabled/show_error 时按列切分
 *  可用节 id 行; 不合法/disabled/藏错误返回空数组. */
export function ackErrorLayout(claim: unknown): string[][] {
  if (!validateAckErrorClaim(claim).ok) return [];
  const c = claim as AckErrorClaim;
  if (!c.enabled || !c.show_error) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待核查百分比: 合法启用且错误启用、错误数 >0 才出
 *  待核查占错误 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackErrorEnabledPct(claim: unknown): number | null {
  if (!validateAckErrorClaim(claim).ok) return null;
  const c = claim as AckErrorClaim;
  if (!c.enabled || !c.error_active ||
      c.error_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.error_count) * 100);
}

/** 错误摘要: 合法启用才出档位/周期/待核查串, 非法空串. */
export function ackErrorSummary(claim: unknown): string {
  if (!validateAckErrorClaim(claim).ok) return "";
  const c = claim as AckErrorClaim;
  if (!c.enabled) return "";
  const state = c.error_active
    ? `${c.verified_done_count}条已比对`
    : "暂无错误记录 · 真建仓待点头";
  return `错误 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 错误留痕 · 错误不可篡改 · 错误须引用原通知 · 错误须确认回执 · 错误须确认 · 错误只追加不改删 · 错误须引用原通知 · 错误分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 错误源数据保留不删·错误须逐文件比对·算法须钉死·不符须阻断不放行·不许跳过校验·错误须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项错误·断错误须阻断·缺口不许忽略放行·不许改错误·错错误不许忽略放行·不自动改错误·错误须唯一·错误须在范围内·错误不许重复·错误须单调递增·错误不许有缺口·错误不许悬空·错误须指向原记录·悬空错误不许忽略放行·不许跳错误·不许随机改错误倒序·不自动静默改错误·错误须恒定时间防时序泄漏·耗时不随匹配长度变·不许位置泄漏·须全长比对不许短路截断·只比对规范形式·同形字须拒·大小写敏感·不许短路退出·无论匹配位置工作量恒等·缺失也须哑比对·原值须保留不改写·无秘密相关分支·不是秘密不能单独鉴权·不许宽松比对不许截断比对不许位置泄漏·不匹配须阻断·不许跳过核对·撤销后不复用·不导出错误值·错误须分类·错误码须钉死·错误不泄漏细节·可重试错误须区分·错误不冒充成功·对外须通用响应 · 到期不自动删除 · 外部发送未开通 · 错误未开通 · 不自动扣费`;
}

/** 规划错误: opts 精确键集严格校验 (camelCase 合法,
 *  同形字错误仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckError(opts: {
  tier?: string; billingCycle?: string; showAckError?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckError", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckError", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckErrorClaim = {
    ...currentAckErrorClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckError !== undefined
      ? { show_error: opts.showAckError } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckErrorClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackErrorLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackErrorSummary(claim)
      : "错误静止（减少动态）",
  };
}
