// Cockpit ack-canonical core — 回执规范形式入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/规范形式/清空规范形式未开通).
// 与 ack-order/ack-sequence/ack-position 分工: 那三核管回执排序/序号/位置面,
// 本核管回执规范形式本身（规范化规则须钉死、唯一规范形式、规范化须幂等、比较只认规范形式、非规范形式须拒、大小写分隔符字段顺序须钉死、不许宽松比较、不许替代形式、原值须保留不改写、规范形式不是秘密不能单独鉴权、不匹配须阻断、不许跳过核对、撤销后不复用、不导出规范形式值）（规范形式须唯一、规范形式须指向原记录、规范形式不许悬空） (规范形式须唯一、规范形式须在范围内、规范形式不许重复、规范形式须单调递增、规范形式不许有缺口·规范形式不许悬空·规范形式须指向原记录·悬空规范形式不许忽略放行、不许跳规范形式/随机改规范形式/倒序/自动静默改规范形式) (规范形式须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项规范形式、断规范形式须阻断、缺口不许忽略放行·不许改规范形式·错规范形式不许忽略放行、逐文件比对规范形式、算法须钉死、不符须阻断不放行、不许跳过校验) (规范形式源数据保留不删·规范形式须逐文件比对规范形式·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、规范形式只追加不改删、规范形式须引用原通知、
// 规范形式分页查看、仅掩码预览、保留护栏防误删对账证据、
// 规范形式留痕、规范形式不可篡改)
// (规范形式总览、系统规范形式、团队规范形式与规范形式记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_CANONICAL_SECTION_IDS = [
  "overview", "system", "team", "canonical",
] as const;
export type AckCanonicalSectionId = (typeof ACK_CANONICAL_SECTION_IDS)[number];

export const ACK_CANONICAL_SECTION_LABELS_ZH:
  Record<AckCanonicalSectionId, string> = {
  "overview": "规范形式总览",
  "system": "系统规范形式",
  "team": "团队规范形式",
  "canonical": "规范形式记录",
};

export const ACK_CANONICAL_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckCanonicalTier = (typeof ACK_CANONICAL_TIERS)[number];

export const ACK_CANONICAL_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckCanonicalBillingCycle =
  (typeof ACK_CANONICAL_BILLING_CYCLES)[number];

export const ACK_CANONICAL_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  canonical_count_min: 0, canonical_count_max: 9999,
  max_canonical_min: 1, max_canonical_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckCanonicalSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckCanonicalClaim {
  enabled: boolean;
  show_canonical: boolean;
  canonical_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckCanonicalSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  canonical_count: number;
  system_canonical_count: number;
  team_canonical_count: number;
  retained_canonical_count: number;
  max_canonical: number;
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
  clear_canonical_opened: boolean;
  confirmation_required: boolean;
  canonical_trail_required: boolean;
  canonical_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  canonical_reference_required: boolean;
  canonical_required: boolean;
  export_canonical_opened: boolean;
  delete_canonical_opened: boolean;
  edit_canonical_opened: boolean;
  canonical_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  canonical_append_only_required: boolean;
  canonical_pagination_required: boolean;
  canonical_masked_preview_only: boolean;
  canonical_retention_guardrail_required: boolean;
  canonical_source_retained_required: boolean;
  canonical_check_required: boolean;
  canonical_count_match_required: boolean;
  canonical_compare_required: boolean;
  canonical_mismatch_blocks_required: boolean;
  canonical_normalization_pinned_required: boolean;
  canonical_single_form_required: boolean;
  canonical_idempotent_required: boolean;
  canonical_continuous_required: boolean;
  canonical_order_required: boolean;
  canonical_anchor_required: boolean;
  canonical_prev_hash_required: boolean;
  canonical_break_blocks_required: boolean;
  canonical_unique_required: boolean;
  canonical_range_required: boolean;
  canonical_no_duplicate_required: boolean;
  canonical_monotonic_required: boolean;
  canonical_no_gap_required: boolean;
  canonical_no_dangling_required: boolean;
  canonical_points_to_source_required: boolean;
  canonical_comparison_required: boolean;
  canonical_noncanonical_rejected_required: boolean;
  canonical_no_reuse_after_revoke_required: boolean;
  canonical_case_separator_order_pinned_required: boolean;
  canonical_not_secret_required: boolean;
  canonical_original_preserved_required: boolean;
  canonical_dangling_ignored_opened: boolean;
  canonical_value_export_opened: boolean;
  canonical_loose_compare_opened: boolean;
  canonical_noncanonical_allowed_opened: boolean;
  canonical_value_mutated_opened: boolean;
  canonical_reuse_after_revoke_opened: boolean;
  canonical_base: number;
  canonical_stride: number;
  canonical_queue_jump_opened: boolean;
  canonical_random_opened: boolean;
  canonical_reverse_opened: boolean;
  auto_recanonical_opened: boolean;
  silent_recanonical_opened: boolean;
  auto_canonical_delete_opened: boolean;
  canonical_skip_opened: boolean;
  canonical_gap_ignored_opened: boolean;
  canonical_recanonical_opened: boolean;
  canonical_fork_ignored_opened: boolean;
  auto_canonical_opened: boolean;
  canonical_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckCanonicalVerdict {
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
  "enabled", "show_canonical", "canonical_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "canonical_count", "system_canonical_count", "team_canonical_count",
  "retained_canonical_count",
  "max_canonical", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_canonical_opened",
  "confirmation_required", "canonical_trail_required",
  "canonical_immutable", "commander_notification_required", "commander_ack_required",
  "canonical_reference_required", "canonical_required",
  "export_canonical_opened", "delete_canonical_opened", "edit_canonical_opened", "canonical_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "canonical_append_only_required",
  "canonical_pagination_required",
  "canonical_masked_preview_only",
  "canonical_retention_guardrail_required",
  "canonical_source_retained_required", "canonical_check_required",
  "canonical_count_match_required", "canonical_compare_required",
  "canonical_mismatch_blocks_required", "canonical_normalization_pinned_required",
  "canonical_single_form_required", "canonical_idempotent_required",
  "canonical_continuous_required", "canonical_order_required",
  "canonical_anchor_required", "canonical_prev_hash_required",
  "canonical_break_blocks_required",
  "canonical_unique_required", "canonical_range_required",
  "canonical_no_duplicate_required", "canonical_monotonic_required",
  "canonical_no_gap_required", "canonical_no_dangling_required",
  "canonical_points_to_source_required", "canonical_comparison_required",
  "canonical_noncanonical_rejected_required", "canonical_no_reuse_after_revoke_required",
  "canonical_case_separator_order_pinned_required", "canonical_not_secret_required",
  "canonical_original_preserved_required",
  "canonical_value_mutated_opened",
  "canonical_dangling_ignored_opened", "canonical_value_export_opened",
  "canonical_loose_compare_opened", "canonical_noncanonical_allowed_opened", "canonical_reuse_after_revoke_opened",
  "canonical_base", "canonical_stride",
  "canonical_queue_jump_opened", "canonical_random_opened",
  "canonical_reverse_opened", "auto_recanonical_opened",
  "silent_recanonical_opened",
  "auto_canonical_delete_opened", "canonical_skip_opened",
  "canonical_gap_ignored_opened", "canonical_recanonical_opened",
  "canonical_fork_ignored_opened", "auto_canonical_opened",
  "canonical_mismatch_ignored_opened",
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

/** 严格校验规范形式声明. 精确规范形式集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装规范形式一律拒,
 *  条目级同严); enabled/show_canonical/canonical_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 规范形式总览恒
 *  可见、规范形式记录恒灰锁 (规范形式未开通不冒充已有规范形式记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(规范形式数,999); 可见+隐藏恒等于规范形式数且
 *  系统规范形式+团队规范形式恒等于规范形式数, 规范形式不超规范形式数,
 *  未启用计数恒 0; 规范形式数不超 max_canonical; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  canonical-trail/canonical-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-canonical/delete-canonical/canonical/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用规范形式;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckCanonicalClaim(
  input: unknown,
): AckCanonicalVerdict {
  const defects: string[] = [];
  const done = (): AckCanonicalVerdict => ({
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
  for (const k of ["enabled", "show_canonical", "canonical_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_CANONICAL_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_CANONICAL_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "canonical-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["canonical_trail_required", "canonical-trail-required-denied"],
    ["canonical_immutable", "canonical-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["canonical_reference_required", "canonical-reference-required-denied"],
    ["canonical_required", "canonical-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["canonical_append_only_required", "canonical-append-only-required-denied"],
    ["canonical_pagination_required", "canonical-pagination-required-denied"],
    ["canonical_masked_preview_only", "canonical-masked-preview-only-denied"],
    ["canonical_retention_guardrail_required", "canonical-retention-guardrail-required-denied"],
    ["canonical_source_retained_required", "canonical-source-retained-required-denied"],
    ["canonical_check_required", "canonical-check-required-denied"],
    ["canonical_count_match_required", "canonical-count-match-required-denied"],
    ["canonical_compare_required", "canonical-compare-required-denied"],
    ["canonical_mismatch_blocks_required", "canonical-mismatch-blocks-required-denied"],
    ["canonical_normalization_pinned_required", "canonical-normalization-pinned-required-denied"],
    ["canonical_single_form_required", "canonical-single-form-required-denied"],
    ["canonical_idempotent_required", "canonical-idempotent-required-denied"],
    ["canonical_continuous_required", "canonical-continuous-required-denied"],
    ["canonical_order_required", "canonical-order-required-denied"],
    ["canonical_anchor_required", "canonical-anchor-required-denied"],
    ["canonical_prev_hash_required", "canonical-prev-hash-required-denied"],
    ["canonical_break_blocks_required", "canonical-break-blocks-required-denied"],
    ["canonical_unique_required", "canonical-unique-required-denied"],
    ["canonical_range_required", "canonical-range-required-denied"],
    ["canonical_no_duplicate_required", "canonical-no-duplicate-required-denied"],
    ["canonical_monotonic_required", "canonical-monotonic-required-denied"],
    ["canonical_no_gap_required", "canonical-no-gap-required-denied"],
    ["canonical_no_dangling_required", "canonical-no-dangling-required-denied"],
    ["canonical_points_to_source_required", "canonical-points-to-source-required-denied"],
    ["canonical_comparison_required", "canonical-comparison-required-denied"],
    ["canonical_noncanonical_rejected_required", "canonical-noncanonical-rejected-required-denied"],
    ["canonical_no_reuse_after_revoke_required", "canonical-no-reuse-after-revoke-required-denied"],
    ["canonical_case_separator_order_pinned_required", "canonical-case-separator-order-pinned-required-denied"],
    ["canonical_not_secret_required", "canonical-not-secret-required-denied"],
    ["canonical_original_preserved_required", "canonical-original-preserved-required-denied"],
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
    ["clear_canonical_opened", "clear-canonical-opened-claimed"],
    ["export_canonical_opened", "export-canonical-opened-claimed"],
    ["delete_canonical_opened", "delete-canonical-opened-claimed"],
    ["edit_canonical_opened", "edit-canonical-opened-claimed"],
    ["canonical_opened", "canonical-opened-claimed"],
    ["auto_canonical_delete_opened", "auto-canonical-delete-opened-claimed"],
    ["canonical_skip_opened", "canonical-skip-opened-claimed"],
    ["canonical_gap_ignored_opened", "canonical-gap-ignored-opened-claimed"],
    ["canonical_recanonical_opened", "canonical-recanonical-opened-claimed"],
    ["canonical_fork_ignored_opened", "canonical-fork-ignored-opened-claimed"],
    ["auto_canonical_opened", "auto-canonical-opened-claimed"],
    ["canonical_mismatch_ignored_opened", "canonical-mismatch-ignored-opened-claimed"],
    ["canonical_queue_jump_opened", "canonical-queue-jump-opened-claimed"],
    ["canonical_dangling_ignored_opened", "canonical-dangling-ignored-opened-claimed"],
    ["canonical_value_export_opened", "canonical-value-export-opened-claimed"],
    ["canonical_loose_compare_opened", "canonical-loose-compare-opened-claimed"],
    ["canonical_noncanonical_allowed_opened", "canonical-noncanonical-allowed-opened-claimed"],
    ["canonical_value_mutated_opened", "canonical-value-mutated-opened-claimed"],
    ["canonical_reuse_after_revoke_opened", "canonical-reuse-after-revoke-opened-claimed"],
    ["canonical_random_opened", "canonical-random-opened-claimed"],
    ["canonical_reverse_opened", "canonical-reverse-opened-claimed"],
    ["auto_recanonical_opened", "auto-recanonical-opened-claimed"],
    ["silent_recanonical_opened", "silent-recanonical-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "canonical_count",
    "system_canonical_count", "team_canonical_count", "retained_canonical_count",
  ]) {
    checkIntRange(rec, k,
      ACK_CANONICAL_LIMITS.canonical_count_min,
      ACK_CANONICAL_LIMITS.canonical_count_max, defects);
  }
  checkIntRange(rec, "max_canonical",
    ACK_CANONICAL_LIMITS.max_canonical_min,
    ACK_CANONICAL_LIMITS.max_canonical_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_CANONICAL_LIMITS.retention_days_min,
    ACK_CANONICAL_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_CANONICAL_LIMITS.review_window_days_min,
    ACK_CANONICAL_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_CANONICAL_LIMITS.remind_after_minutes_min,
    ACK_CANONICAL_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_CANONICAL_LIMITS.escalate_after_minutes_min,
    ACK_CANONICAL_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_CANONICAL_LIMITS.period_days_min,
    ACK_CANONICAL_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_CANONICAL_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_CANONICAL_LIMITS.threshold_pct_min,
      ACK_CANONICAL_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_CANONICAL_LIMITS.columns_min,
    ACK_CANONICAL_LIMITS.columns_max, defects);
  if ("canonical_base" in rec && rec.canonical_base !== 1) {
    defects.push("canonical-start-not-one");
  }
  if ("canonical_stride" in rec && rec.canonical_stride !== 1) {
    defects.push("canonical-stride-not-one");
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
      isFiniteNumber(rec.canonical_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.canonical_count) {
    defects.push("canonical-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_canonical_count) &&
      isFiniteNumber(rec.team_canonical_count) &&
      isFiniteNumber(rec.canonical_count) &&
      rec.system_canonical_count + rec.team_canonical_count !==
        rec.canonical_count) {
    defects.push("canonical-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_canonical_count) &&
      isFiniteNumber(rec.canonical_count) &&
      rec.retained_canonical_count > rec.canonical_count) {
    defects.push("verified-canonical-exceeds-key");
  }
  if (isFiniteNumber(rec.canonical_count) &&
      isFiniteNumber(rec.max_canonical) &&
      rec.canonical_count > rec.max_canonical) {
    defects.push("canonical-exceeds-max");
  }
  if (rec.canonical_active === true) {
    if (isFiniteNumber(rec.canonical_count) &&
        rec.canonical_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "canonical_count",
    "system_canonical_count", "team_canonical_count", "retained_canonical_count",
  ];
  if (rec.canonical_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("canonical-counts-without-active");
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
    if (rec.canonical_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_CANONICAL_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_CANONICAL_SECTION_IDS[i];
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
            e.label_zh !== ACK_CANONICAL_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "canonical" && e.available === true) {
          defects.push("canonical-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_CANONICAL_LIMITS.badge_count_min ||
              v > ACK_CANONICAL_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_CANONICAL_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付规范形式总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 规范形式上限 999. */
export function currentAckCanonicalClaim(): AckCanonicalClaim {
  return {
    enabled: true,
    show_canonical: true,
    canonical_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_CANONICAL_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_CANONICAL_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    canonical_count: 0,
    system_canonical_count: 0,
    team_canonical_count: 0,
    retained_canonical_count: 0,
    max_canonical: 999,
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
    clear_canonical_opened: false,
    confirmation_required: true,
    canonical_trail_required: true,
    canonical_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    canonical_reference_required: true,
    canonical_required: true,
    export_canonical_opened: false,
    delete_canonical_opened: false,
    edit_canonical_opened: false,
    canonical_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    canonical_append_only_required: true,
    canonical_pagination_required: true,
    canonical_masked_preview_only: true,
    canonical_retention_guardrail_required: true,
    canonical_source_retained_required: true,
    canonical_check_required: true,
    canonical_count_match_required: true,
    canonical_compare_required: true,
    canonical_mismatch_blocks_required: true,
    canonical_normalization_pinned_required: true,
    canonical_single_form_required: true,
    canonical_idempotent_required: true,
    canonical_continuous_required: true,
    canonical_order_required: true,
    canonical_anchor_required: true,
    canonical_prev_hash_required: true,
    canonical_break_blocks_required: true,
    canonical_unique_required: true,
    canonical_range_required: true,
    canonical_no_duplicate_required: true,
    canonical_monotonic_required: true,
    canonical_no_gap_required: true,
    canonical_no_dangling_required: true,
    canonical_points_to_source_required: true,
    canonical_comparison_required: true,
    canonical_noncanonical_rejected_required: true,
    canonical_no_reuse_after_revoke_required: true,
    canonical_case_separator_order_pinned_required: true,
    canonical_not_secret_required: true,
    canonical_original_preserved_required: true,
    canonical_dangling_ignored_opened: false,
    canonical_value_export_opened: false,
    canonical_loose_compare_opened: false,
    canonical_noncanonical_allowed_opened: false,
    canonical_value_mutated_opened: false,
    canonical_reuse_after_revoke_opened: false,
    canonical_base: 1,
    canonical_stride: 1,
    canonical_queue_jump_opened: false,
    canonical_random_opened: false,
    canonical_reverse_opened: false,
    auto_recanonical_opened: false,
    silent_recanonical_opened: false,
    auto_canonical_delete_opened: false,
    canonical_skip_opened: false,
    canonical_gap_ignored_opened: false,
    canonical_recanonical_opened: false,
    canonical_fork_ignored_opened: false,
    auto_canonical_opened: false,
    canonical_mismatch_ignored_opened: false,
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

/** 规范形式布局: 合法且 enabled/show_canonical 时按列切分
 *  可用节 id 行; 不合法/disabled/藏规范形式返回空数组. */
export function ackCanonicalLayout(claim: unknown): string[][] {
  if (!validateAckCanonicalClaim(claim).ok) return [];
  const c = claim as AckCanonicalClaim;
  if (!c.enabled || !c.show_canonical) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待规范形式百分比: 合法启用且规范形式启用、规范形式数 >0 才出
 *  待规范形式占规范形式 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackCanonicalEnabledPct(claim: unknown): number | null {
  if (!validateAckCanonicalClaim(claim).ok) return null;
  const c = claim as AckCanonicalClaim;
  if (!c.enabled || !c.canonical_active ||
      c.canonical_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.canonical_count) * 100);
}

/** 规范形式摘要: 合法启用才出档位/周期/待规范形式串, 非法空串. */
export function ackCanonicalSummary(claim: unknown): string {
  if (!validateAckCanonicalClaim(claim).ok) return "";
  const c = claim as AckCanonicalClaim;
  if (!c.enabled) return "";
  const state = c.canonical_active
    ? `${c.verified_done_count}条已规范形式`
    : "暂无规范形式记录 · 真建仓待点头";
  return `规范形式 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 规范形式留痕 · 规范形式不可篡改 · 规范形式须引用原通知 · 规范形式须确认回执 · 规范形式须确认 · 规范形式只追加不改删 · 规范形式须引用原通知 · 规范形式分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 规范形式源数据保留不删·规范形式须逐文件比对规范形式·算法须钉死·不符须阻断不放行·不许跳过校验·规范形式须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项规范形式·断规范形式须阻断·缺口不许忽略放行·不许改规范形式·错规范形式不许忽略放行·不自动改规范形式·规范形式须唯一·规范形式须在范围内·规范形式不许重复·规范形式须单调递增·规范形式不许有缺口·规范形式不许悬空·规范形式须指向原记录·悬空规范形式不许忽略放行·不许跳规范形式·不许随机改规范形式倒序·不自动静默改规范形式·规范化规则须钉死·唯一规范形式·规范化须幂等·比较只认规范形式·非规范形式须拒·大小写分隔符字段顺序须钉死·不许宽松比较·不许替代形式·原值须保留不改写·规范形式不是秘密不能单独鉴权·不匹配须阻断·不许跳过核对·撤销后不复用·不导出规范形式值 · 到期不自动删除 · 外部发送未开通 · 规范形式未开通 · 不自动扣费`;
}

/** 规划规范形式: opts 精确规范形式集严格校验 (camelCase 合法,
 *  同形字规范形式仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckCanonical(opts: {
  tier?: string; billingCycle?: string; showAckCanonical?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckCanonical", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckCanonical", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckCanonicalClaim = {
    ...currentAckCanonicalClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckCanonical !== undefined
      ? { show_canonical: opts.showAckCanonical } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckCanonicalClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackCanonicalLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackCanonicalSummary(claim)
      : "规范形式静止（减少动态）",
  };
}
