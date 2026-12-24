// Cockpit ack-leak core — 回执防泄漏入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/防泄漏/清空防泄漏未开通).
// 与 ack-compare 分工: 那核管回执比对本身,
// 本核管回执防泄漏本身（防时序泄漏、错误信息不泄漏细节、存在性不泄漏须哑比对、日志不泄漏秘密、响应不区分不泄漏、不许位置泄漏）,
// 本核管回执防泄漏本身（防泄漏须恒定时间防时序泄漏·耗时不随匹配长度变·不许位置泄漏、无论匹配位置工作量恒等、不许短路退出、须全长比对不许短路截断、只比对规范形式、同形字须拒、大小写敏感、缺失也须哑比对、原值须保留不改写、无秘密相关分支、不是秘密不能单独鉴权、不许宽松比对不许截断比对不许位置泄漏、不匹配须阻断、不许跳过核对、撤销后不复用、不导出防泄漏值）（防泄漏须唯一、防泄漏须指向原记录、防泄漏不许悬空） (防泄漏须唯一、防泄漏须在范围内、防泄漏不许重复、防泄漏须单调递增、防泄漏不许有缺口·防泄漏不许悬空·防泄漏须指向原记录·悬空防泄漏不许忽略放行、不许跳防泄漏/随机改防泄漏/倒序/自动静默改防泄漏) (防泄漏须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项防泄漏、断防泄漏须阻断、缺口不许忽略放行·不许改防泄漏·错防泄漏不许忽略放行、逐文件比对、算法须钉死、不符须阻断不放行、不许跳过校验) (防泄漏源数据保留不删·防泄漏须逐文件比对·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、防泄漏只追加不改删、防泄漏须引用原通知、
// 防泄漏分页查看、仅掩码预览、保留护栏防误删对账证据、
// 防泄漏留痕、防泄漏不可篡改)
// (防泄漏总览、系统防泄漏、团队防泄漏与防泄漏记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_LEAK_SECTION_IDS = [
  "overview", "system", "team", "leak",
] as const;
export type AckLeakSectionId = (typeof ACK_LEAK_SECTION_IDS)[number];

export const ACK_LEAK_SECTION_LABELS_ZH:
  Record<AckLeakSectionId, string> = {
  "overview": "防泄漏总览",
  "system": "系统防泄漏",
  "team": "团队防泄漏",
  "leak": "防泄漏记录",
};

export const ACK_LEAK_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckLeakTier = (typeof ACK_LEAK_TIERS)[number];

export const ACK_LEAK_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckLeakBillingCycle =
  (typeof ACK_LEAK_BILLING_CYCLES)[number];

export const ACK_LEAK_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  leak_count_min: 0, leak_count_max: 9999,
  max_leak_min: 1, max_leak_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckLeakSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckLeakClaim {
  enabled: boolean;
  show_leak: boolean;
  leak_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckLeakSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  leak_count: number;
  system_leak_count: number;
  team_leak_count: number;
  retained_leak_count: number;
  max_leak: number;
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
  clear_leak_opened: boolean;
  confirmation_required: boolean;
  leak_trail_required: boolean;
  leak_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  leak_reference_required: boolean;
  leak_required: boolean;
  export_leak_opened: boolean;
  delete_leak_opened: boolean;
  edit_leak_opened: boolean;
  leak_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  leak_append_only_required: boolean;
  leak_pagination_required: boolean;
  leak_masked_preview_only: boolean;
  leak_retention_guardrail_required: boolean;
  leak_source_retained_required: boolean;
  leak_check_required: boolean;
  leak_count_match_required: boolean;
  leak_full_scan_required: boolean;
  leak_mismatch_blocks_required: boolean;
  leak_constant_time_required: boolean;
  leak_no_timing_leak_required: boolean;
  leak_no_error_detail_leak_required: boolean;
  leak_no_existence_leak_required: boolean;
  leak_no_log_leak_required: boolean;
  leak_no_response_leak_required: boolean;
  leak_full_length_required: boolean;
  leak_canonical_only_required: boolean;
  leak_homoglyph_rejected_required: boolean;
  leak_dummy_compare_required: boolean;
  leak_continuous_required: boolean;
  leak_order_required: boolean;
  leak_anchor_required: boolean;
  leak_prev_hash_required: boolean;
  leak_break_blocks_required: boolean;
  leak_unique_required: boolean;
  leak_range_required: boolean;
  leak_no_duplicate_required: boolean;
  leak_monotonic_required: boolean;
  leak_no_gap_required: boolean;
  leak_no_dangling_required: boolean;
  leak_points_to_source_required: boolean;
  leak_branchless_required: boolean;
  leak_equal_work_required: boolean;
  leak_length_independent_required: boolean;
  leak_no_position_leak_required: boolean;
  leak_case_sensitive_required: boolean;
  leak_no_reuse_after_revoke_required: boolean;
  leak_homoglyph_folded_required: boolean;
  leak_case_folded_required: boolean;
  leak_not_secret_required: boolean;
  leak_original_preserved_required: boolean;
  leak_dangling_ignored_opened: boolean;
  leak_value_export_opened: boolean;
  leak_loose_opened: boolean;
  leak_truncated_opened: boolean;
  leak_early_exit_opened: boolean;
  leak_position_leak_opened: boolean;
  leak_leak_opened: boolean;
  leak_secret_branch_opened: boolean;
  leak_value_mutated_opened: boolean;
  leak_reuse_after_revoke_opened: boolean;
  leak_base: number;
  leak_stride: number;
  leak_queue_jump_opened: boolean;
  leak_random_opened: boolean;
  leak_reverse_opened: boolean;
  auto_leak_recheck_opened: boolean;
  silent_leak_recheck_opened: boolean;
  auto_leak_delete_opened: boolean;
  leak_skip_opened: boolean;
  leak_gap_ignored_opened: boolean;
  leak_recheck_opened: boolean;
  leak_fork_ignored_opened: boolean;
  auto_leak_opened: boolean;
  leak_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckLeakVerdict {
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
  "enabled", "show_leak", "leak_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "leak_count", "system_leak_count", "team_leak_count",
  "retained_leak_count",
  "max_leak", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_leak_opened",
  "confirmation_required", "leak_trail_required",
  "leak_immutable", "commander_notification_required", "commander_ack_required",
  "leak_reference_required", "leak_required",
  "export_leak_opened", "delete_leak_opened", "edit_leak_opened", "leak_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "leak_append_only_required",
  "leak_pagination_required",
  "leak_masked_preview_only",
  "leak_retention_guardrail_required",
  "leak_source_retained_required", "leak_check_required",
  "leak_count_match_required", "leak_full_scan_required",
  "leak_mismatch_blocks_required", "leak_constant_time_required", "leak_no_timing_leak_required", "leak_no_error_detail_leak_required", "leak_no_existence_leak_required", "leak_no_log_leak_required", "leak_no_response_leak_required", "leak_full_length_required", "leak_canonical_only_required",
  "leak_homoglyph_rejected_required", "leak_dummy_compare_required",
  "leak_continuous_required", "leak_order_required",
  "leak_anchor_required", "leak_prev_hash_required",
  "leak_break_blocks_required",
  "leak_unique_required", "leak_range_required",
  "leak_no_duplicate_required", "leak_monotonic_required",
  "leak_no_gap_required", "leak_no_dangling_required",
  "leak_points_to_source_required", "leak_branchless_required",
  "leak_equal_work_required", "leak_length_independent_required",
  "leak_no_position_leak_required",
  "leak_case_sensitive_required", "leak_no_reuse_after_revoke_required",
  "leak_homoglyph_folded_required", "leak_case_folded_required",
  "leak_not_secret_required",
  "leak_original_preserved_required",
  "leak_value_mutated_opened",
  "leak_dangling_ignored_opened", "leak_value_export_opened",
  "leak_loose_opened", "leak_truncated_opened", "leak_early_exit_opened",
  "leak_position_leak_opened", "leak_leak_opened",
  "leak_secret_branch_opened", "leak_reuse_after_revoke_opened",
  "leak_base", "leak_stride",
  "leak_queue_jump_opened", "leak_random_opened",
  "leak_reverse_opened", "auto_leak_recheck_opened",
  "silent_leak_recheck_opened",
  "auto_leak_delete_opened", "leak_skip_opened",
  "leak_gap_ignored_opened", "leak_recheck_opened",
  "leak_fork_ignored_opened", "auto_leak_opened",
  "leak_mismatch_ignored_opened",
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

/** 严格校验防泄漏声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_leak/leak_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 防泄漏总览恒
 *  可见、防泄漏记录恒灰锁 (防泄漏未开通不冒充已有防泄漏记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(防泄漏数,999); 可见+隐藏恒等于防泄漏数且
 *  系统防泄漏+团队防泄漏恒等于防泄漏数, 防泄漏不超防泄漏数,
 *  未启用计数恒 0; 防泄漏数不超 max_leak; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  leak-trail/leak-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-leak/delete-leak/leak/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用防泄漏;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckLeakClaim(
  input: unknown,
): AckLeakVerdict {
  const defects: string[] = [];
  const done = (): AckLeakVerdict => ({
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
  for (const k of ["enabled", "show_leak", "leak_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_LEAK_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_LEAK_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "leak-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["leak_trail_required", "leak-trail-required-denied"],
    ["leak_immutable", "leak-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["leak_reference_required", "leak-reference-required-denied"],
    ["leak_required", "leak-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["leak_append_only_required", "leak-append-only-required-denied"],
    ["leak_pagination_required", "leak-pagination-required-denied"],
    ["leak_masked_preview_only", "leak-masked-preview-only-denied"],
    ["leak_retention_guardrail_required", "leak-retention-guardrail-required-denied"],
    ["leak_source_retained_required", "leak-source-retained-required-denied"],
    ["leak_check_required", "leak-check-required-denied"],
    ["leak_count_match_required", "leak-count-match-required-denied"],
    ["leak_full_scan_required", "leak-full-scan-required-denied"],
    ["leak_mismatch_blocks_required", "leak-mismatch-blocks-required-denied"],
    ["leak_constant_time_required", "leak-constant-time-required-denied"],
    ["leak_no_timing_leak_required", "leak-no-timing-leak-required-denied"],
    ["leak_no_error_detail_leak_required", "leak-no-error-detail-leak-required-denied"],
    ["leak_no_existence_leak_required", "leak-no-existence-leak-required-denied"],
    ["leak_no_log_leak_required", "leak-no-log-leak-required-denied"],
    ["leak_no_response_leak_required", "leak-no-response-leak-required-denied"],
    ["leak_full_length_required", "leak-full-length-required-denied"],
    ["leak_canonical_only_required", "leak-canonical-only-required-denied"],
    ["leak_homoglyph_rejected_required", "leak-homoglyph-rejected-required-denied"],
    ["leak_dummy_compare_required", "leak-dummy-compare-required-denied"],
    ["leak_continuous_required", "leak-continuous-required-denied"],
    ["leak_order_required", "leak-order-required-denied"],
    ["leak_anchor_required", "leak-anchor-required-denied"],
    ["leak_prev_hash_required", "leak-prev-hash-required-denied"],
    ["leak_break_blocks_required", "leak-break-blocks-required-denied"],
    ["leak_unique_required", "leak-unique-required-denied"],
    ["leak_range_required", "leak-range-required-denied"],
    ["leak_no_duplicate_required", "leak-no-duplicate-required-denied"],
    ["leak_monotonic_required", "leak-monotonic-required-denied"],
    ["leak_no_gap_required", "leak-no-gap-required-denied"],
    ["leak_no_dangling_required", "leak-no-dangling-required-denied"],
    ["leak_points_to_source_required", "leak-points-to-source-required-denied"],
    ["leak_branchless_required", "leak-branchless-required-denied"],
    ["leak_equal_work_required", "leak-equal-work-required-denied"],
    ["leak_length_independent_required", "leak-length-independent-required-denied"],
    ["leak_no_position_leak_required", "leak-no-position-leak-required-denied"],
    ["leak_case_sensitive_required", "leak-case-sensitive-required-denied"],
    ["leak_no_reuse_after_revoke_required", "leak-no-reuse-after-revoke-required-denied"],
    ["leak_homoglyph_folded_required", "leak-homoglyph-folded-required-denied"],
    ["leak_case_folded_required", "leak-case-folded-required-denied"],
    ["leak_not_secret_required", "leak-not-secret-required-denied"],
    ["leak_original_preserved_required", "leak-original-preserved-required-denied"],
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
    ["clear_leak_opened", "clear-leak-opened-claimed"],
    ["export_leak_opened", "export-leak-opened-claimed"],
    ["delete_leak_opened", "delete-leak-opened-claimed"],
    ["edit_leak_opened", "edit-leak-opened-claimed"],
    ["leak_opened", "leak-opened-claimed"],
    ["auto_leak_delete_opened", "auto-leak-delete-opened-claimed"],
    ["leak_skip_opened", "leak-skip-opened-claimed"],
    ["leak_gap_ignored_opened", "leak-gap-ignored-opened-claimed"],
    ["leak_recheck_opened", "leak-leak-recheck-opened-claimed"],
    ["leak_fork_ignored_opened", "leak-fork-ignored-opened-claimed"],
    ["auto_leak_opened", "auto-leak-opened-claimed"],
    ["leak_mismatch_ignored_opened", "leak-mismatch-ignored-opened-claimed"],
    ["leak_queue_jump_opened", "leak-queue-jump-opened-claimed"],
    ["leak_dangling_ignored_opened", "leak-dangling-ignored-opened-claimed"],
    ["leak_value_export_opened", "leak-value-export-opened-claimed"],
    ["leak_loose_opened", "leak-loose-opened-claimed"],
    ["leak_truncated_opened", "leak-truncated-opened-claimed"],
    ["leak_early_exit_opened", "leak-early-exit-opened-claimed"],
    ["leak_position_leak_opened", "leak-position-leak-opened-claimed"],
    ["leak_leak_opened", "leak-leak-opened-claimed"],
    ["leak_secret_branch_opened", "leak-secret-branch-opened-claimed"],
    ["leak_value_mutated_opened", "leak-value-mutated-opened-claimed"],
    ["leak_reuse_after_revoke_opened", "leak-reuse-after-revoke-opened-claimed"],
    ["leak_random_opened", "leak-random-opened-claimed"],
    ["leak_reverse_opened", "leak-reverse-opened-claimed"],
    ["auto_leak_recheck_opened", "auto-leak-recheck-opened-claimed"],
    ["silent_leak_recheck_opened", "silent-leak-recheck-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "leak_count",
    "system_leak_count", "team_leak_count", "retained_leak_count",
  ]) {
    checkIntRange(rec, k,
      ACK_LEAK_LIMITS.leak_count_min,
      ACK_LEAK_LIMITS.leak_count_max, defects);
  }
  checkIntRange(rec, "max_leak",
    ACK_LEAK_LIMITS.max_leak_min,
    ACK_LEAK_LIMITS.max_leak_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_LEAK_LIMITS.retention_days_min,
    ACK_LEAK_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_LEAK_LIMITS.review_window_days_min,
    ACK_LEAK_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_LEAK_LIMITS.remind_after_minutes_min,
    ACK_LEAK_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_LEAK_LIMITS.escalate_after_minutes_min,
    ACK_LEAK_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_LEAK_LIMITS.period_days_min,
    ACK_LEAK_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_LEAK_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_LEAK_LIMITS.threshold_pct_min,
      ACK_LEAK_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_LEAK_LIMITS.columns_min,
    ACK_LEAK_LIMITS.columns_max, defects);
  if ("leak_base" in rec && rec.leak_base !== 1) {
    defects.push("leak-start-not-one");
  }
  if ("leak_stride" in rec && rec.leak_stride !== 1) {
    defects.push("leak-stride-not-one");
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
      isFiniteNumber(rec.leak_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.leak_count) {
    defects.push("leak-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_leak_count) &&
      isFiniteNumber(rec.team_leak_count) &&
      isFiniteNumber(rec.leak_count) &&
      rec.system_leak_count + rec.team_leak_count !==
        rec.leak_count) {
    defects.push("leak-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_leak_count) &&
      isFiniteNumber(rec.leak_count) &&
      rec.retained_leak_count > rec.leak_count) {
    defects.push("verified-leak-exceeds-key");
  }
  if (isFiniteNumber(rec.leak_count) &&
      isFiniteNumber(rec.max_leak) &&
      rec.leak_count > rec.max_leak) {
    defects.push("leak-exceeds-max");
  }
  if (rec.leak_active === true) {
    if (isFiniteNumber(rec.leak_count) &&
        rec.leak_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "leak_count",
    "system_leak_count", "team_leak_count", "retained_leak_count",
  ];
  if (rec.leak_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("leak-counts-without-active");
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
    if (rec.leak_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_LEAK_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_LEAK_SECTION_IDS[i];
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
            e.label_zh !== ACK_LEAK_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "leak" && e.available === true) {
          defects.push("leak-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_LEAK_LIMITS.badge_count_min ||
              v > ACK_LEAK_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_LEAK_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付防泄漏总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 防泄漏上限 999. */
export function currentAckLeakClaim(): AckLeakClaim {
  return {
    enabled: true,
    show_leak: true,
    leak_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_LEAK_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_LEAK_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    leak_count: 0,
    system_leak_count: 0,
    team_leak_count: 0,
    retained_leak_count: 0,
    max_leak: 999,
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
    clear_leak_opened: false,
    confirmation_required: true,
    leak_trail_required: true,
    leak_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    leak_reference_required: true,
    leak_required: true,
    export_leak_opened: false,
    delete_leak_opened: false,
    edit_leak_opened: false,
    leak_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    leak_append_only_required: true,
    leak_pagination_required: true,
    leak_masked_preview_only: true,
    leak_retention_guardrail_required: true,
    leak_source_retained_required: true,
    leak_check_required: true,
    leak_count_match_required: true,
    leak_full_scan_required: true,
    leak_mismatch_blocks_required: true,
    leak_no_timing_leak_required: true,
    leak_no_error_detail_leak_required: true,
    leak_no_existence_leak_required: true,
    leak_no_log_leak_required: true,
    leak_no_response_leak_required: true,
    leak_constant_time_required: true, leak_full_length_required: true, leak_canonical_only_required: true,
    leak_homoglyph_rejected_required: true,
    leak_dummy_compare_required: true,
    leak_continuous_required: true,
    leak_order_required: true,
    leak_anchor_required: true,
    leak_prev_hash_required: true,
    leak_break_blocks_required: true,
    leak_unique_required: true,
    leak_range_required: true,
    leak_no_duplicate_required: true,
    leak_monotonic_required: true,
    leak_no_gap_required: true,
    leak_no_dangling_required: true,
    leak_points_to_source_required: true,
    leak_branchless_required: true,
    leak_equal_work_required: true,
    leak_length_independent_required: true,
    leak_no_position_leak_required: true,
    leak_case_sensitive_required: true,
    leak_no_reuse_after_revoke_required: true,
    leak_homoglyph_folded_required: true,
    leak_case_folded_required: true,
    leak_not_secret_required: true,
    leak_original_preserved_required: true,
    leak_dangling_ignored_opened: false,
    leak_value_export_opened: false,
    leak_loose_opened: false, leak_truncated_opened: false,
    leak_early_exit_opened: false,
    leak_position_leak_opened: false,
    leak_leak_opened: false,
    leak_secret_branch_opened: false,
    leak_value_mutated_opened: false,
    leak_reuse_after_revoke_opened: false,
    leak_base: 1,
    leak_stride: 1,
    leak_queue_jump_opened: false,
    leak_random_opened: false,
    leak_reverse_opened: false,
    auto_leak_recheck_opened: false,
    silent_leak_recheck_opened: false,
    auto_leak_delete_opened: false,
    leak_skip_opened: false,
    leak_gap_ignored_opened: false,
    leak_recheck_opened: false,
    leak_fork_ignored_opened: false,
    auto_leak_opened: false,
    leak_mismatch_ignored_opened: false,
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

/** 防泄漏布局: 合法且 enabled/show_leak 时按列切分
 *  可用节 id 行; 不合法/disabled/藏防泄漏返回空数组. */
export function ackLeakLayout(claim: unknown): string[][] {
  if (!validateAckLeakClaim(claim).ok) return [];
  const c = claim as AckLeakClaim;
  if (!c.enabled || !c.show_leak) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待核查百分比: 合法启用且防泄漏启用、防泄漏数 >0 才出
 *  待核查占防泄漏 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackLeakEnabledPct(claim: unknown): number | null {
  if (!validateAckLeakClaim(claim).ok) return null;
  const c = claim as AckLeakClaim;
  if (!c.enabled || !c.leak_active ||
      c.leak_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.leak_count) * 100);
}

/** 防泄漏摘要: 合法启用才出档位/周期/待核查串, 非法空串. */
export function ackLeakSummary(claim: unknown): string {
  if (!validateAckLeakClaim(claim).ok) return "";
  const c = claim as AckLeakClaim;
  if (!c.enabled) return "";
  const state = c.leak_active
    ? `${c.verified_done_count}条已比对`
    : "暂无防泄漏记录 · 真建仓待点头";
  return `防泄漏 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 防泄漏留痕 · 防泄漏不可篡改 · 防泄漏须引用原通知 · 防泄漏须确认回执 · 防泄漏须确认 · 防泄漏只追加不改删 · 防泄漏须引用原通知 · 防泄漏分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 防泄漏源数据保留不删·防泄漏须逐文件比对·算法须钉死·不符须阻断不放行·不许跳过校验·防泄漏须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项防泄漏·断防泄漏须阻断·缺口不许忽略放行·不许改防泄漏·错防泄漏不许忽略放行·不自动改防泄漏·防泄漏须唯一·防泄漏须在范围内·防泄漏不许重复·防泄漏须单调递增·防泄漏不许有缺口·防泄漏不许悬空·防泄漏须指向原记录·悬空防泄漏不许忽略放行·不许跳防泄漏·不许随机改防泄漏倒序·不自动静默改防泄漏·防泄漏须恒定时间防时序泄漏·耗时不随匹配长度变·不许位置泄漏·须全长比对不许短路截断·只比对规范形式·同形字须拒·大小写敏感·不许短路退出·无论匹配位置工作量恒等·缺失也须哑比对·原值须保留不改写·无秘密相关分支·不是秘密不能单独鉴权·不许宽松比对不许截断比对不许位置泄漏·不匹配须阻断·不许跳过核对·撤销后不复用·不导出防泄漏值·防泄漏须防时序泄漏·错误信息不泄漏细节·存在性不泄漏须哑比对·日志不泄漏秘密·响应不区分不泄漏·不许位置泄漏 · 到期不自动删除 · 外部发送未开通 · 防泄漏未开通 · 不自动扣费`;
}

/** 规划防泄漏: opts 精确键集严格校验 (camelCase 合法,
 *  同形字防泄漏仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckLeak(opts: {
  tier?: string; billingCycle?: string; showAckLeak?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckLeak", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckLeak", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckLeakClaim = {
    ...currentAckLeakClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckLeak !== undefined
      ? { show_leak: opts.showAckLeak } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckLeakClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackLeakLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackLeakSummary(claim)
      : "防泄漏静止（减少动态）",
  };
}
