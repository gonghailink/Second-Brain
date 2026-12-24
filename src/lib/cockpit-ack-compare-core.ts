// Cockpit ack-compare core — 回执比对入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/比对/清空比对未开通).
// 与 ack-normalize/ack-canonical 分工: 那两核管回执规范化/规范形式面,
// 本核管回执比对本身（比对须恒定时间防时序泄漏、无论匹配位置工作量恒等、不许短路退出、须全长比对不许短路截断、只比对规范形式、同形字须拒、大小写敏感、缺失也须哑比对、原值须保留不改写、无秘密相关分支、不是秘密不能单独鉴权、不许宽松比对不许截断比对不许位置泄漏、不匹配须阻断、不许跳过核对、撤销后不复用、不导出比对值）（比对须唯一、比对须指向原记录、比对不许悬空） (比对须唯一、比对须在范围内、比对不许重复、比对须单调递增、比对不许有缺口·比对不许悬空·比对须指向原记录·悬空比对不许忽略放行、不许跳比对/随机改比对/倒序/自动静默改比对) (比对须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项比对、断比对须阻断、缺口不许忽略放行·不许改比对·错比对不许忽略放行、逐文件比对、算法须钉死、不符须阻断不放行、不许跳过校验) (比对源数据保留不删·比对须逐文件比对·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、比对只追加不改删、比对须引用原通知、
// 比对分页查看、仅掩码预览、保留护栏防误删对账证据、
// 比对留痕、比对不可篡改)
// (比对总览、系统比对、团队比对与比对记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_COMPARE_SECTION_IDS = [
  "overview", "system", "team", "compare",
] as const;
export type AckCompareSectionId = (typeof ACK_COMPARE_SECTION_IDS)[number];

export const ACK_COMPARE_SECTION_LABELS_ZH:
  Record<AckCompareSectionId, string> = {
  "overview": "比对总览",
  "system": "系统比对",
  "team": "团队比对",
  "compare": "比对记录",
};

export const ACK_COMPARE_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckCompareTier = (typeof ACK_COMPARE_TIERS)[number];

export const ACK_COMPARE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckCompareBillingCycle =
  (typeof ACK_COMPARE_BILLING_CYCLES)[number];

export const ACK_COMPARE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  compare_count_min: 0, compare_count_max: 9999,
  max_compare_min: 1, max_compare_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckCompareSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckCompareClaim {
  enabled: boolean;
  show_compare: boolean;
  compare_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckCompareSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  compare_count: number;
  system_compare_count: number;
  team_compare_count: number;
  retained_compare_count: number;
  max_compare: number;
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
  clear_compare_opened: boolean;
  confirmation_required: boolean;
  compare_trail_required: boolean;
  compare_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  compare_reference_required: boolean;
  compare_required: boolean;
  export_compare_opened: boolean;
  delete_compare_opened: boolean;
  edit_compare_opened: boolean;
  compare_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  compare_append_only_required: boolean;
  compare_pagination_required: boolean;
  compare_masked_preview_only: boolean;
  compare_retention_guardrail_required: boolean;
  compare_source_retained_required: boolean;
  compare_check_required: boolean;
  compare_count_match_required: boolean;
  compare_full_scan_required: boolean;
  compare_mismatch_blocks_required: boolean;
  compare_constant_time_required: boolean;
  compare_full_length_required: boolean;
  compare_canonical_only_required: boolean;
  compare_homoglyph_rejected_required: boolean;
  compare_dummy_compare_required: boolean;
  compare_continuous_required: boolean;
  compare_order_required: boolean;
  compare_anchor_required: boolean;
  compare_prev_hash_required: boolean;
  compare_break_blocks_required: boolean;
  compare_unique_required: boolean;
  compare_range_required: boolean;
  compare_no_duplicate_required: boolean;
  compare_monotonic_required: boolean;
  compare_no_gap_required: boolean;
  compare_no_dangling_required: boolean;
  compare_points_to_source_required: boolean;
  compare_branchless_required: boolean;
  compare_case_sensitive_required: boolean;
  compare_no_reuse_after_revoke_required: boolean;
  compare_homoglyph_folded_required: boolean;
  compare_case_folded_required: boolean;
  compare_not_secret_required: boolean;
  compare_original_preserved_required: boolean;
  compare_dangling_ignored_opened: boolean;
  compare_value_export_opened: boolean;
  compare_loose_opened: boolean;
  compare_truncated_opened: boolean;
  compare_early_exit_opened: boolean;
  compare_position_leak_opened: boolean;
  compare_value_mutated_opened: boolean;
  compare_reuse_after_revoke_opened: boolean;
  compare_base: number;
  compare_stride: number;
  compare_queue_jump_opened: boolean;
  compare_random_opened: boolean;
  compare_reverse_opened: boolean;
  auto_recompare_opened: boolean;
  silent_recompare_opened: boolean;
  auto_compare_delete_opened: boolean;
  compare_skip_opened: boolean;
  compare_gap_ignored_opened: boolean;
  compare_recompare_opened: boolean;
  compare_fork_ignored_opened: boolean;
  auto_compare_opened: boolean;
  compare_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckCompareVerdict {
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
  "enabled", "show_compare", "compare_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "compare_count", "system_compare_count", "team_compare_count",
  "retained_compare_count",
  "max_compare", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_compare_opened",
  "confirmation_required", "compare_trail_required",
  "compare_immutable", "commander_notification_required", "commander_ack_required",
  "compare_reference_required", "compare_required",
  "export_compare_opened", "delete_compare_opened", "edit_compare_opened", "compare_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "compare_append_only_required",
  "compare_pagination_required",
  "compare_masked_preview_only",
  "compare_retention_guardrail_required",
  "compare_source_retained_required", "compare_check_required",
  "compare_count_match_required", "compare_full_scan_required",
  "compare_mismatch_blocks_required", "compare_constant_time_required", "compare_full_length_required", "compare_canonical_only_required",
  "compare_homoglyph_rejected_required", "compare_dummy_compare_required",
  "compare_continuous_required", "compare_order_required",
  "compare_anchor_required", "compare_prev_hash_required",
  "compare_break_blocks_required",
  "compare_unique_required", "compare_range_required",
  "compare_no_duplicate_required", "compare_monotonic_required",
  "compare_no_gap_required", "compare_no_dangling_required",
  "compare_points_to_source_required", "compare_branchless_required",
  "compare_case_sensitive_required", "compare_no_reuse_after_revoke_required",
  "compare_homoglyph_folded_required", "compare_case_folded_required",
  "compare_not_secret_required",
  "compare_original_preserved_required",
  "compare_value_mutated_opened",
  "compare_dangling_ignored_opened", "compare_value_export_opened",
  "compare_loose_opened", "compare_truncated_opened", "compare_early_exit_opened",
  "compare_position_leak_opened", "compare_reuse_after_revoke_opened",
  "compare_base", "compare_stride",
  "compare_queue_jump_opened", "compare_random_opened",
  "compare_reverse_opened", "auto_recompare_opened",
  "silent_recompare_opened",
  "auto_compare_delete_opened", "compare_skip_opened",
  "compare_gap_ignored_opened", "compare_recompare_opened",
  "compare_fork_ignored_opened", "auto_compare_opened",
  "compare_mismatch_ignored_opened",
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

/** 严格校验比对声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_compare/compare_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 比对总览恒
 *  可见、比对记录恒灰锁 (比对未开通不冒充已有比对记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(比对数,999); 可见+隐藏恒等于比对数且
 *  系统比对+团队比对恒等于比对数, 比对不超比对数,
 *  未启用计数恒 0; 比对数不超 max_compare; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  compare-trail/compare-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-compare/delete-compare/compare/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用比对;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckCompareClaim(
  input: unknown,
): AckCompareVerdict {
  const defects: string[] = [];
  const done = (): AckCompareVerdict => ({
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
  for (const k of ["enabled", "show_compare", "compare_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_COMPARE_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_COMPARE_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "compare-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["compare_trail_required", "compare-trail-required-denied"],
    ["compare_immutable", "compare-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["compare_reference_required", "compare-reference-required-denied"],
    ["compare_required", "compare-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["compare_append_only_required", "compare-append-only-required-denied"],
    ["compare_pagination_required", "compare-pagination-required-denied"],
    ["compare_masked_preview_only", "compare-masked-preview-only-denied"],
    ["compare_retention_guardrail_required", "compare-retention-guardrail-required-denied"],
    ["compare_source_retained_required", "compare-source-retained-required-denied"],
    ["compare_check_required", "compare-check-required-denied"],
    ["compare_count_match_required", "compare-count-match-required-denied"],
    ["compare_full_scan_required", "compare-full-scan-required-denied"],
    ["compare_mismatch_blocks_required", "compare-mismatch-blocks-required-denied"],
    ["compare_constant_time_required", "compare-constant-time-required-denied"],
    ["compare_full_length_required", "compare-full-length-required-denied"],
    ["compare_canonical_only_required", "compare-canonical-only-required-denied"],
    ["compare_homoglyph_rejected_required", "compare-homoglyph-rejected-required-denied"],
    ["compare_dummy_compare_required", "compare-dummy-compare-required-denied"],
    ["compare_continuous_required", "compare-continuous-required-denied"],
    ["compare_order_required", "compare-order-required-denied"],
    ["compare_anchor_required", "compare-anchor-required-denied"],
    ["compare_prev_hash_required", "compare-prev-hash-required-denied"],
    ["compare_break_blocks_required", "compare-break-blocks-required-denied"],
    ["compare_unique_required", "compare-unique-required-denied"],
    ["compare_range_required", "compare-range-required-denied"],
    ["compare_no_duplicate_required", "compare-no-duplicate-required-denied"],
    ["compare_monotonic_required", "compare-monotonic-required-denied"],
    ["compare_no_gap_required", "compare-no-gap-required-denied"],
    ["compare_no_dangling_required", "compare-no-dangling-required-denied"],
    ["compare_points_to_source_required", "compare-points-to-source-required-denied"],
    ["compare_branchless_required", "compare-branchless-required-denied"],
    ["compare_case_sensitive_required", "compare-case-sensitive-required-denied"],
    ["compare_no_reuse_after_revoke_required", "compare-no-reuse-after-revoke-required-denied"],
    ["compare_homoglyph_folded_required", "compare-homoglyph-folded-required-denied"],
    ["compare_case_folded_required", "compare-case-folded-required-denied"],
    ["compare_not_secret_required", "compare-not-secret-required-denied"],
    ["compare_original_preserved_required", "compare-original-preserved-required-denied"],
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
    ["clear_compare_opened", "clear-compare-opened-claimed"],
    ["export_compare_opened", "export-compare-opened-claimed"],
    ["delete_compare_opened", "delete-compare-opened-claimed"],
    ["edit_compare_opened", "edit-compare-opened-claimed"],
    ["compare_opened", "compare-opened-claimed"],
    ["auto_compare_delete_opened", "auto-compare-delete-opened-claimed"],
    ["compare_skip_opened", "compare-skip-opened-claimed"],
    ["compare_gap_ignored_opened", "compare-gap-ignored-opened-claimed"],
    ["compare_recompare_opened", "compare-recompare-opened-claimed"],
    ["compare_fork_ignored_opened", "compare-fork-ignored-opened-claimed"],
    ["auto_compare_opened", "auto-compare-opened-claimed"],
    ["compare_mismatch_ignored_opened", "compare-mismatch-ignored-opened-claimed"],
    ["compare_queue_jump_opened", "compare-queue-jump-opened-claimed"],
    ["compare_dangling_ignored_opened", "compare-dangling-ignored-opened-claimed"],
    ["compare_value_export_opened", "compare-value-export-opened-claimed"],
    ["compare_loose_opened", "compare-loose-opened-claimed"],
    ["compare_truncated_opened", "compare-truncated-opened-claimed"],
    ["compare_early_exit_opened", "compare-early-exit-opened-claimed"],
    ["compare_position_leak_opened", "compare-position-leak-opened-claimed"],
    ["compare_value_mutated_opened", "compare-value-mutated-opened-claimed"],
    ["compare_reuse_after_revoke_opened", "compare-reuse-after-revoke-opened-claimed"],
    ["compare_random_opened", "compare-random-opened-claimed"],
    ["compare_reverse_opened", "compare-reverse-opened-claimed"],
    ["auto_recompare_opened", "auto-recompare-opened-claimed"],
    ["silent_recompare_opened", "silent-recompare-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "compare_count",
    "system_compare_count", "team_compare_count", "retained_compare_count",
  ]) {
    checkIntRange(rec, k,
      ACK_COMPARE_LIMITS.compare_count_min,
      ACK_COMPARE_LIMITS.compare_count_max, defects);
  }
  checkIntRange(rec, "max_compare",
    ACK_COMPARE_LIMITS.max_compare_min,
    ACK_COMPARE_LIMITS.max_compare_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_COMPARE_LIMITS.retention_days_min,
    ACK_COMPARE_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_COMPARE_LIMITS.review_window_days_min,
    ACK_COMPARE_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_COMPARE_LIMITS.remind_after_minutes_min,
    ACK_COMPARE_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_COMPARE_LIMITS.escalate_after_minutes_min,
    ACK_COMPARE_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_COMPARE_LIMITS.period_days_min,
    ACK_COMPARE_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_COMPARE_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_COMPARE_LIMITS.threshold_pct_min,
      ACK_COMPARE_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_COMPARE_LIMITS.columns_min,
    ACK_COMPARE_LIMITS.columns_max, defects);
  if ("compare_base" in rec && rec.compare_base !== 1) {
    defects.push("compare-start-not-one");
  }
  if ("compare_stride" in rec && rec.compare_stride !== 1) {
    defects.push("compare-stride-not-one");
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
      isFiniteNumber(rec.compare_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.compare_count) {
    defects.push("compare-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_compare_count) &&
      isFiniteNumber(rec.team_compare_count) &&
      isFiniteNumber(rec.compare_count) &&
      rec.system_compare_count + rec.team_compare_count !==
        rec.compare_count) {
    defects.push("compare-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_compare_count) &&
      isFiniteNumber(rec.compare_count) &&
      rec.retained_compare_count > rec.compare_count) {
    defects.push("verified-compare-exceeds-key");
  }
  if (isFiniteNumber(rec.compare_count) &&
      isFiniteNumber(rec.max_compare) &&
      rec.compare_count > rec.max_compare) {
    defects.push("compare-exceeds-max");
  }
  if (rec.compare_active === true) {
    if (isFiniteNumber(rec.compare_count) &&
        rec.compare_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "compare_count",
    "system_compare_count", "team_compare_count", "retained_compare_count",
  ];
  if (rec.compare_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("compare-counts-without-active");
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
    if (rec.compare_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_COMPARE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_COMPARE_SECTION_IDS[i];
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
            e.label_zh !== ACK_COMPARE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "compare" && e.available === true) {
          defects.push("compare-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_COMPARE_LIMITS.badge_count_min ||
              v > ACK_COMPARE_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_COMPARE_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付比对总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 比对上限 999. */
export function currentAckCompareClaim(): AckCompareClaim {
  return {
    enabled: true,
    show_compare: true,
    compare_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_COMPARE_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_COMPARE_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    compare_count: 0,
    system_compare_count: 0,
    team_compare_count: 0,
    retained_compare_count: 0,
    max_compare: 999,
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
    clear_compare_opened: false,
    confirmation_required: true,
    compare_trail_required: true,
    compare_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    compare_reference_required: true,
    compare_required: true,
    export_compare_opened: false,
    delete_compare_opened: false,
    edit_compare_opened: false,
    compare_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    compare_append_only_required: true,
    compare_pagination_required: true,
    compare_masked_preview_only: true,
    compare_retention_guardrail_required: true,
    compare_source_retained_required: true,
    compare_check_required: true,
    compare_count_match_required: true,
    compare_full_scan_required: true,
    compare_mismatch_blocks_required: true,
    compare_constant_time_required: true, compare_full_length_required: true, compare_canonical_only_required: true,
    compare_homoglyph_rejected_required: true,
    compare_dummy_compare_required: true,
    compare_continuous_required: true,
    compare_order_required: true,
    compare_anchor_required: true,
    compare_prev_hash_required: true,
    compare_break_blocks_required: true,
    compare_unique_required: true,
    compare_range_required: true,
    compare_no_duplicate_required: true,
    compare_monotonic_required: true,
    compare_no_gap_required: true,
    compare_no_dangling_required: true,
    compare_points_to_source_required: true,
    compare_branchless_required: true,
    compare_case_sensitive_required: true,
    compare_no_reuse_after_revoke_required: true,
    compare_homoglyph_folded_required: true,
    compare_case_folded_required: true,
    compare_not_secret_required: true,
    compare_original_preserved_required: true,
    compare_dangling_ignored_opened: false,
    compare_value_export_opened: false,
    compare_loose_opened: false, compare_truncated_opened: false,
    compare_early_exit_opened: false,
    compare_position_leak_opened: false,
    compare_value_mutated_opened: false,
    compare_reuse_after_revoke_opened: false,
    compare_base: 1,
    compare_stride: 1,
    compare_queue_jump_opened: false,
    compare_random_opened: false,
    compare_reverse_opened: false,
    auto_recompare_opened: false,
    silent_recompare_opened: false,
    auto_compare_delete_opened: false,
    compare_skip_opened: false,
    compare_gap_ignored_opened: false,
    compare_recompare_opened: false,
    compare_fork_ignored_opened: false,
    auto_compare_opened: false,
    compare_mismatch_ignored_opened: false,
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

/** 比对布局: 合法且 enabled/show_compare 时按列切分
 *  可用节 id 行; 不合法/disabled/藏比对返回空数组. */
export function ackCompareLayout(claim: unknown): string[][] {
  if (!validateAckCompareClaim(claim).ok) return [];
  const c = claim as AckCompareClaim;
  if (!c.enabled || !c.show_compare) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待比对百分比: 合法启用且比对启用、比对数 >0 才出
 *  待比对占比对 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackCompareEnabledPct(claim: unknown): number | null {
  if (!validateAckCompareClaim(claim).ok) return null;
  const c = claim as AckCompareClaim;
  if (!c.enabled || !c.compare_active ||
      c.compare_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.compare_count) * 100);
}

/** 比对摘要: 合法启用才出档位/周期/待比对串, 非法空串. */
export function ackCompareSummary(claim: unknown): string {
  if (!validateAckCompareClaim(claim).ok) return "";
  const c = claim as AckCompareClaim;
  if (!c.enabled) return "";
  const state = c.compare_active
    ? `${c.verified_done_count}条已比对`
    : "暂无比对记录 · 真建仓待点头";
  return `比对 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 比对留痕 · 比对不可篡改 · 比对须引用原通知 · 比对须确认回执 · 比对须确认 · 比对只追加不改删 · 比对须引用原通知 · 比对分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 比对源数据保留不删·比对须逐文件比对·算法须钉死·不符须阻断不放行·不许跳过校验·比对须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项比对·断比对须阻断·缺口不许忽略放行·不许改比对·错比对不许忽略放行·不自动改比对·比对须唯一·比对须在范围内·比对不许重复·比对须单调递增·比对不许有缺口·比对不许悬空·比对须指向原记录·悬空比对不许忽略放行·不许跳比对·不许随机改比对倒序·不自动静默改比对·比对须恒定时间防时序泄漏·须全长比对不许短路截断·只比对规范形式·同形字须拒·大小写敏感·不许短路退出·无论匹配位置工作量恒等·缺失也须哑比对·原值须保留不改写·无秘密相关分支·不是秘密不能单独鉴权·不许宽松比对不许截断比对不许位置泄漏·不匹配须阻断·不许跳过核对·撤销后不复用·不导出比对值 · 到期不自动删除 · 外部发送未开通 · 比对未开通 · 不自动扣费`;
}

/** 规划比对: opts 精确键集严格校验 (camelCase 合法,
 *  同形字比对仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckCompare(opts: {
  tier?: string; billingCycle?: string; showAckCompare?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckCompare", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckCompare", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckCompareClaim = {
    ...currentAckCompareClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckCompare !== undefined
      ? { show_compare: opts.showAckCompare } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckCompareClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackCompareLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackCompareSummary(claim)
      : "比对静止（减少动态）",
  };
}
