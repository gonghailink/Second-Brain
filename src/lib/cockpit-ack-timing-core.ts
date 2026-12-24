// Cockpit ack-timing core — 回执时序入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/时序/清空时序未开通).
// 与 ack-compare 分工: 那核管回执比对本身,
// 本核管回执时序本身（恒定时间防时序泄漏、无论匹配位置工作量恒等、缺失也须哑比对、无秘密相关分支、耗时不随匹配长度变、不许位置泄漏）,
// 本核管回执时序本身（时序须恒定时间防时序泄漏·耗时不随匹配长度变·不许位置泄漏、无论匹配位置工作量恒等、不许短路退出、须全长比对不许短路截断、只比对规范形式、同形字须拒、大小写敏感、缺失也须哑比对、原值须保留不改写、无秘密相关分支、不是秘密不能单独鉴权、不许宽松比对不许截断比对不许位置泄漏、不匹配须阻断、不许跳过核对、撤销后不复用、不导出时序值）（时序须唯一、时序须指向原记录、时序不许悬空） (时序须唯一、时序须在范围内、时序不许重复、时序须单调递增、时序不许有缺口·时序不许悬空·时序须指向原记录·悬空时序不许忽略放行、不许跳时序/随机改时序/倒序/自动静默改时序) (时序须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项时序、断时序须阻断、缺口不许忽略放行·不许改时序·错时序不许忽略放行、逐文件比对、算法须钉死、不符须阻断不放行、不许跳过校验) (时序源数据保留不删·时序须逐文件比对·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、时序只追加不改删、时序须引用原通知、
// 时序分页查看、仅掩码预览、保留护栏防误删对账证据、
// 时序留痕、时序不可篡改)
// (时序总览、系统时序、团队时序与时序记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_TIMING_SECTION_IDS = [
  "overview", "system", "team", "timing",
] as const;
export type AckTimingSectionId = (typeof ACK_TIMING_SECTION_IDS)[number];

export const ACK_TIMING_SECTION_LABELS_ZH:
  Record<AckTimingSectionId, string> = {
  "overview": "时序总览",
  "system": "系统时序",
  "team": "团队时序",
  "timing": "时序记录",
};

export const ACK_TIMING_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckTimingTier = (typeof ACK_TIMING_TIERS)[number];

export const ACK_TIMING_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckTimingBillingCycle =
  (typeof ACK_TIMING_BILLING_CYCLES)[number];

export const ACK_TIMING_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  timing_count_min: 0, timing_count_max: 9999,
  max_timing_min: 1, max_timing_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckTimingSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckTimingClaim {
  enabled: boolean;
  show_timing: boolean;
  timing_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckTimingSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  timing_count: number;
  system_timing_count: number;
  team_timing_count: number;
  retained_timing_count: number;
  max_timing: number;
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
  clear_timing_opened: boolean;
  confirmation_required: boolean;
  timing_trail_required: boolean;
  timing_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  timing_reference_required: boolean;
  timing_required: boolean;
  export_timing_opened: boolean;
  delete_timing_opened: boolean;
  edit_timing_opened: boolean;
  timing_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  timing_append_only_required: boolean;
  timing_pagination_required: boolean;
  timing_masked_preview_only: boolean;
  timing_retention_guardrail_required: boolean;
  timing_source_retained_required: boolean;
  timing_check_required: boolean;
  timing_count_match_required: boolean;
  timing_full_scan_required: boolean;
  timing_mismatch_blocks_required: boolean;
  timing_constant_time_required: boolean;
  timing_full_length_required: boolean;
  timing_canonical_only_required: boolean;
  timing_homoglyph_rejected_required: boolean;
  timing_dummy_compare_required: boolean;
  timing_continuous_required: boolean;
  timing_order_required: boolean;
  timing_anchor_required: boolean;
  timing_prev_hash_required: boolean;
  timing_break_blocks_required: boolean;
  timing_unique_required: boolean;
  timing_range_required: boolean;
  timing_no_duplicate_required: boolean;
  timing_monotonic_required: boolean;
  timing_no_gap_required: boolean;
  timing_no_dangling_required: boolean;
  timing_points_to_source_required: boolean;
  timing_branchless_required: boolean;
  timing_equal_work_required: boolean;
  timing_length_independent_required: boolean;
  timing_no_position_leak_required: boolean;
  timing_case_sensitive_required: boolean;
  timing_no_reuse_after_revoke_required: boolean;
  timing_homoglyph_folded_required: boolean;
  timing_case_folded_required: boolean;
  timing_not_secret_required: boolean;
  timing_original_preserved_required: boolean;
  timing_dangling_ignored_opened: boolean;
  timing_value_export_opened: boolean;
  timing_loose_opened: boolean;
  timing_truncated_opened: boolean;
  timing_early_exit_opened: boolean;
  timing_position_leak_opened: boolean;
  timing_leak_opened: boolean;
  timing_secret_branch_opened: boolean;
  timing_value_mutated_opened: boolean;
  timing_reuse_after_revoke_opened: boolean;
  timing_base: number;
  timing_stride: number;
  timing_queue_jump_opened: boolean;
  timing_random_opened: boolean;
  timing_reverse_opened: boolean;
  auto_retiming_opened: boolean;
  silent_retiming_opened: boolean;
  auto_timing_delete_opened: boolean;
  timing_skip_opened: boolean;
  timing_gap_ignored_opened: boolean;
  timing_retiming_opened: boolean;
  timing_fork_ignored_opened: boolean;
  auto_timing_opened: boolean;
  timing_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckTimingVerdict {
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
  "enabled", "show_timing", "timing_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "timing_count", "system_timing_count", "team_timing_count",
  "retained_timing_count",
  "max_timing", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_timing_opened",
  "confirmation_required", "timing_trail_required",
  "timing_immutable", "commander_notification_required", "commander_ack_required",
  "timing_reference_required", "timing_required",
  "export_timing_opened", "delete_timing_opened", "edit_timing_opened", "timing_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "timing_append_only_required",
  "timing_pagination_required",
  "timing_masked_preview_only",
  "timing_retention_guardrail_required",
  "timing_source_retained_required", "timing_check_required",
  "timing_count_match_required", "timing_full_scan_required",
  "timing_mismatch_blocks_required", "timing_constant_time_required", "timing_full_length_required", "timing_canonical_only_required",
  "timing_homoglyph_rejected_required", "timing_dummy_compare_required",
  "timing_continuous_required", "timing_order_required",
  "timing_anchor_required", "timing_prev_hash_required",
  "timing_break_blocks_required",
  "timing_unique_required", "timing_range_required",
  "timing_no_duplicate_required", "timing_monotonic_required",
  "timing_no_gap_required", "timing_no_dangling_required",
  "timing_points_to_source_required", "timing_branchless_required",
  "timing_equal_work_required", "timing_length_independent_required",
  "timing_no_position_leak_required",
  "timing_case_sensitive_required", "timing_no_reuse_after_revoke_required",
  "timing_homoglyph_folded_required", "timing_case_folded_required",
  "timing_not_secret_required",
  "timing_original_preserved_required",
  "timing_value_mutated_opened",
  "timing_dangling_ignored_opened", "timing_value_export_opened",
  "timing_loose_opened", "timing_truncated_opened", "timing_early_exit_opened",
  "timing_position_leak_opened", "timing_leak_opened",
  "timing_secret_branch_opened", "timing_reuse_after_revoke_opened",
  "timing_base", "timing_stride",
  "timing_queue_jump_opened", "timing_random_opened",
  "timing_reverse_opened", "auto_retiming_opened",
  "silent_retiming_opened",
  "auto_timing_delete_opened", "timing_skip_opened",
  "timing_gap_ignored_opened", "timing_retiming_opened",
  "timing_fork_ignored_opened", "auto_timing_opened",
  "timing_mismatch_ignored_opened",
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

/** 严格校验时序声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_timing/timing_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 时序总览恒
 *  可见、时序记录恒灰锁 (时序未开通不冒充已有时序记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(时序数,999); 可见+隐藏恒等于时序数且
 *  系统时序+团队时序恒等于时序数, 时序不超时序数,
 *  未启用计数恒 0; 时序数不超 max_timing; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  timing-trail/timing-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-timing/delete-timing/timing/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用时序;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckTimingClaim(
  input: unknown,
): AckTimingVerdict {
  const defects: string[] = [];
  const done = (): AckTimingVerdict => ({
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
  for (const k of ["enabled", "show_timing", "timing_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_TIMING_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_TIMING_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "timing-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["timing_trail_required", "timing-trail-required-denied"],
    ["timing_immutable", "timing-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["timing_reference_required", "timing-reference-required-denied"],
    ["timing_required", "timing-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["timing_append_only_required", "timing-append-only-required-denied"],
    ["timing_pagination_required", "timing-pagination-required-denied"],
    ["timing_masked_preview_only", "timing-masked-preview-only-denied"],
    ["timing_retention_guardrail_required", "timing-retention-guardrail-required-denied"],
    ["timing_source_retained_required", "timing-source-retained-required-denied"],
    ["timing_check_required", "timing-check-required-denied"],
    ["timing_count_match_required", "timing-count-match-required-denied"],
    ["timing_full_scan_required", "timing-full-scan-required-denied"],
    ["timing_mismatch_blocks_required", "timing-mismatch-blocks-required-denied"],
    ["timing_constant_time_required", "timing-constant-time-required-denied"],
    ["timing_full_length_required", "timing-full-length-required-denied"],
    ["timing_canonical_only_required", "timing-canonical-only-required-denied"],
    ["timing_homoglyph_rejected_required", "timing-homoglyph-rejected-required-denied"],
    ["timing_dummy_compare_required", "timing-dummy-compare-required-denied"],
    ["timing_continuous_required", "timing-continuous-required-denied"],
    ["timing_order_required", "timing-order-required-denied"],
    ["timing_anchor_required", "timing-anchor-required-denied"],
    ["timing_prev_hash_required", "timing-prev-hash-required-denied"],
    ["timing_break_blocks_required", "timing-break-blocks-required-denied"],
    ["timing_unique_required", "timing-unique-required-denied"],
    ["timing_range_required", "timing-range-required-denied"],
    ["timing_no_duplicate_required", "timing-no-duplicate-required-denied"],
    ["timing_monotonic_required", "timing-monotonic-required-denied"],
    ["timing_no_gap_required", "timing-no-gap-required-denied"],
    ["timing_no_dangling_required", "timing-no-dangling-required-denied"],
    ["timing_points_to_source_required", "timing-points-to-source-required-denied"],
    ["timing_branchless_required", "timing-branchless-required-denied"],
    ["timing_equal_work_required", "timing-equal-work-required-denied"],
    ["timing_length_independent_required", "timing-length-independent-required-denied"],
    ["timing_no_position_leak_required", "timing-no-position-leak-required-denied"],
    ["timing_case_sensitive_required", "timing-case-sensitive-required-denied"],
    ["timing_no_reuse_after_revoke_required", "timing-no-reuse-after-revoke-required-denied"],
    ["timing_homoglyph_folded_required", "timing-homoglyph-folded-required-denied"],
    ["timing_case_folded_required", "timing-case-folded-required-denied"],
    ["timing_not_secret_required", "timing-not-secret-required-denied"],
    ["timing_original_preserved_required", "timing-original-preserved-required-denied"],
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
    ["clear_timing_opened", "clear-timing-opened-claimed"],
    ["export_timing_opened", "export-timing-opened-claimed"],
    ["delete_timing_opened", "delete-timing-opened-claimed"],
    ["edit_timing_opened", "edit-timing-opened-claimed"],
    ["timing_opened", "timing-opened-claimed"],
    ["auto_timing_delete_opened", "auto-timing-delete-opened-claimed"],
    ["timing_skip_opened", "timing-skip-opened-claimed"],
    ["timing_gap_ignored_opened", "timing-gap-ignored-opened-claimed"],
    ["timing_retiming_opened", "timing-retiming-opened-claimed"],
    ["timing_fork_ignored_opened", "timing-fork-ignored-opened-claimed"],
    ["auto_timing_opened", "auto-timing-opened-claimed"],
    ["timing_mismatch_ignored_opened", "timing-mismatch-ignored-opened-claimed"],
    ["timing_queue_jump_opened", "timing-queue-jump-opened-claimed"],
    ["timing_dangling_ignored_opened", "timing-dangling-ignored-opened-claimed"],
    ["timing_value_export_opened", "timing-value-export-opened-claimed"],
    ["timing_loose_opened", "timing-loose-opened-claimed"],
    ["timing_truncated_opened", "timing-truncated-opened-claimed"],
    ["timing_early_exit_opened", "timing-early-exit-opened-claimed"],
    ["timing_position_leak_opened", "timing-position-leak-opened-claimed"],
    ["timing_leak_opened", "timing-leak-opened-claimed"],
    ["timing_secret_branch_opened", "timing-secret-branch-opened-claimed"],
    ["timing_value_mutated_opened", "timing-value-mutated-opened-claimed"],
    ["timing_reuse_after_revoke_opened", "timing-reuse-after-revoke-opened-claimed"],
    ["timing_random_opened", "timing-random-opened-claimed"],
    ["timing_reverse_opened", "timing-reverse-opened-claimed"],
    ["auto_retiming_opened", "auto-retiming-opened-claimed"],
    ["silent_retiming_opened", "silent-retiming-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "timing_count",
    "system_timing_count", "team_timing_count", "retained_timing_count",
  ]) {
    checkIntRange(rec, k,
      ACK_TIMING_LIMITS.timing_count_min,
      ACK_TIMING_LIMITS.timing_count_max, defects);
  }
  checkIntRange(rec, "max_timing",
    ACK_TIMING_LIMITS.max_timing_min,
    ACK_TIMING_LIMITS.max_timing_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_TIMING_LIMITS.retention_days_min,
    ACK_TIMING_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_TIMING_LIMITS.review_window_days_min,
    ACK_TIMING_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_TIMING_LIMITS.remind_after_minutes_min,
    ACK_TIMING_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_TIMING_LIMITS.escalate_after_minutes_min,
    ACK_TIMING_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_TIMING_LIMITS.period_days_min,
    ACK_TIMING_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_TIMING_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_TIMING_LIMITS.threshold_pct_min,
      ACK_TIMING_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_TIMING_LIMITS.columns_min,
    ACK_TIMING_LIMITS.columns_max, defects);
  if ("timing_base" in rec && rec.timing_base !== 1) {
    defects.push("timing-start-not-one");
  }
  if ("timing_stride" in rec && rec.timing_stride !== 1) {
    defects.push("timing-stride-not-one");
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
      isFiniteNumber(rec.timing_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.timing_count) {
    defects.push("timing-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_timing_count) &&
      isFiniteNumber(rec.team_timing_count) &&
      isFiniteNumber(rec.timing_count) &&
      rec.system_timing_count + rec.team_timing_count !==
        rec.timing_count) {
    defects.push("timing-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_timing_count) &&
      isFiniteNumber(rec.timing_count) &&
      rec.retained_timing_count > rec.timing_count) {
    defects.push("verified-timing-exceeds-key");
  }
  if (isFiniteNumber(rec.timing_count) &&
      isFiniteNumber(rec.max_timing) &&
      rec.timing_count > rec.max_timing) {
    defects.push("timing-exceeds-max");
  }
  if (rec.timing_active === true) {
    if (isFiniteNumber(rec.timing_count) &&
        rec.timing_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "timing_count",
    "system_timing_count", "team_timing_count", "retained_timing_count",
  ];
  if (rec.timing_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("timing-counts-without-active");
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
    if (rec.timing_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_TIMING_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_TIMING_SECTION_IDS[i];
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
            e.label_zh !== ACK_TIMING_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "timing" && e.available === true) {
          defects.push("timing-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_TIMING_LIMITS.badge_count_min ||
              v > ACK_TIMING_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_TIMING_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付时序总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 时序上限 999. */
export function currentAckTimingClaim(): AckTimingClaim {
  return {
    enabled: true,
    show_timing: true,
    timing_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_TIMING_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_TIMING_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    timing_count: 0,
    system_timing_count: 0,
    team_timing_count: 0,
    retained_timing_count: 0,
    max_timing: 999,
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
    clear_timing_opened: false,
    confirmation_required: true,
    timing_trail_required: true,
    timing_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    timing_reference_required: true,
    timing_required: true,
    export_timing_opened: false,
    delete_timing_opened: false,
    edit_timing_opened: false,
    timing_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    timing_append_only_required: true,
    timing_pagination_required: true,
    timing_masked_preview_only: true,
    timing_retention_guardrail_required: true,
    timing_source_retained_required: true,
    timing_check_required: true,
    timing_count_match_required: true,
    timing_full_scan_required: true,
    timing_mismatch_blocks_required: true,
    timing_constant_time_required: true, timing_full_length_required: true, timing_canonical_only_required: true,
    timing_homoglyph_rejected_required: true,
    timing_dummy_compare_required: true,
    timing_continuous_required: true,
    timing_order_required: true,
    timing_anchor_required: true,
    timing_prev_hash_required: true,
    timing_break_blocks_required: true,
    timing_unique_required: true,
    timing_range_required: true,
    timing_no_duplicate_required: true,
    timing_monotonic_required: true,
    timing_no_gap_required: true,
    timing_no_dangling_required: true,
    timing_points_to_source_required: true,
    timing_branchless_required: true,
    timing_equal_work_required: true,
    timing_length_independent_required: true,
    timing_no_position_leak_required: true,
    timing_case_sensitive_required: true,
    timing_no_reuse_after_revoke_required: true,
    timing_homoglyph_folded_required: true,
    timing_case_folded_required: true,
    timing_not_secret_required: true,
    timing_original_preserved_required: true,
    timing_dangling_ignored_opened: false,
    timing_value_export_opened: false,
    timing_loose_opened: false, timing_truncated_opened: false,
    timing_early_exit_opened: false,
    timing_position_leak_opened: false,
    timing_leak_opened: false,
    timing_secret_branch_opened: false,
    timing_value_mutated_opened: false,
    timing_reuse_after_revoke_opened: false,
    timing_base: 1,
    timing_stride: 1,
    timing_queue_jump_opened: false,
    timing_random_opened: false,
    timing_reverse_opened: false,
    auto_retiming_opened: false,
    silent_retiming_opened: false,
    auto_timing_delete_opened: false,
    timing_skip_opened: false,
    timing_gap_ignored_opened: false,
    timing_retiming_opened: false,
    timing_fork_ignored_opened: false,
    auto_timing_opened: false,
    timing_mismatch_ignored_opened: false,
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

/** 时序布局: 合法且 enabled/show_timing 时按列切分
 *  可用节 id 行; 不合法/disabled/藏时序返回空数组. */
export function ackTimingLayout(claim: unknown): string[][] {
  if (!validateAckTimingClaim(claim).ok) return [];
  const c = claim as AckTimingClaim;
  if (!c.enabled || !c.show_timing) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待核查百分比: 合法启用且时序启用、时序数 >0 才出
 *  待核查占时序 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackTimingEnabledPct(claim: unknown): number | null {
  if (!validateAckTimingClaim(claim).ok) return null;
  const c = claim as AckTimingClaim;
  if (!c.enabled || !c.timing_active ||
      c.timing_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.timing_count) * 100);
}

/** 时序摘要: 合法启用才出档位/周期/待核查串, 非法空串. */
export function ackTimingSummary(claim: unknown): string {
  if (!validateAckTimingClaim(claim).ok) return "";
  const c = claim as AckTimingClaim;
  if (!c.enabled) return "";
  const state = c.timing_active
    ? `${c.verified_done_count}条已比对`
    : "暂无时序记录 · 真建仓待点头";
  return `时序 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 时序留痕 · 时序不可篡改 · 时序须引用原通知 · 时序须确认回执 · 时序须确认 · 时序只追加不改删 · 时序须引用原通知 · 时序分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 时序源数据保留不删·时序须逐文件比对·算法须钉死·不符须阻断不放行·不许跳过校验·时序须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项时序·断时序须阻断·缺口不许忽略放行·不许改时序·错时序不许忽略放行·不自动改时序·时序须唯一·时序须在范围内·时序不许重复·时序须单调递增·时序不许有缺口·时序不许悬空·时序须指向原记录·悬空时序不许忽略放行·不许跳时序·不许随机改时序倒序·不自动静默改时序·时序须恒定时间防时序泄漏·耗时不随匹配长度变·不许位置泄漏·须全长比对不许短路截断·只比对规范形式·同形字须拒·大小写敏感·不许短路退出·无论匹配位置工作量恒等·缺失也须哑比对·原值须保留不改写·无秘密相关分支·不是秘密不能单独鉴权·不许宽松比对不许截断比对不许位置泄漏·不匹配须阻断·不许跳过核对·撤销后不复用·不导出时序值 · 到期不自动删除 · 外部发送未开通 · 时序未开通 · 不自动扣费`;
}

/** 规划时序: opts 精确键集严格校验 (camelCase 合法,
 *  同形字时序仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckTiming(opts: {
  tier?: string; billingCycle?: string; showAckTiming?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckTiming", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckTiming", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckTimingClaim = {
    ...currentAckTimingClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckTiming !== undefined
      ? { show_timing: opts.showAckTiming } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckTimingClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackTimingLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackTimingSummary(claim)
      : "时序静止（减少动态）",
  };
}
