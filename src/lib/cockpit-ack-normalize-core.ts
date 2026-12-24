// Cockpit ack-normalize core — 回执规范化入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/规范化/清空规范化未开通).
// 与 ack-order/ack-sequence/ack-position 分工: 那三核管回执排序/序号/位置面,
// 本核管回执规范化本身（形式钉死NFKC、零宽须剥离、首尾空白须修剪、同形字须折叠、大小写须保留、规范化须幂等、原值须保留不改写、只供比对、不是秘密不能单独鉴权、不许空白同形字自由形式、不匹配须阻断、不许跳过核对、撤销后不复用、不导出规范化值）（规范化须唯一、规范化须指向原记录、规范化不许悬空） (规范化须唯一、规范化须在范围内、规范化不许重复、规范化须单调递增、规范化不许有缺口·规范化不许悬空·规范化须指向原记录·悬空规范化不许忽略放行、不许跳规范化/随机改规范化/倒序/自动静默改规范化) (规范化须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项规范化、断规范化须阻断、缺口不许忽略放行·不许改规范化·错规范化不许忽略放行、逐文件比对规范化、算法须钉死、不符须阻断不放行、不许跳过校验) (规范化源数据保留不删·规范化须逐文件比对规范化·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、规范化只追加不改删、规范化须引用原通知、
// 规范化分页查看、仅掩码预览、保留护栏防误删对账证据、
// 规范化留痕、规范化不可篡改)
// (规范化总览、系统规范化、团队规范化与规范化记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_NORMALIZE_SECTION_IDS = [
  "overview", "system", "team", "normalize",
] as const;
export type AckNormalizeSectionId = (typeof ACK_NORMALIZE_SECTION_IDS)[number];

export const ACK_NORMALIZE_SECTION_LABELS_ZH:
  Record<AckNormalizeSectionId, string> = {
  "overview": "规范化总览",
  "system": "系统规范化",
  "team": "团队规范化",
  "normalize": "规范化记录",
};

export const ACK_NORMALIZE_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckNormalizeTier = (typeof ACK_NORMALIZE_TIERS)[number];

export const ACK_NORMALIZE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckNormalizeBillingCycle =
  (typeof ACK_NORMALIZE_BILLING_CYCLES)[number];

export const ACK_NORMALIZE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  normalize_count_min: 0, normalize_count_max: 9999,
  max_normalize_min: 1, max_normalize_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckNormalizeSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckNormalizeClaim {
  enabled: boolean;
  show_normalize: boolean;
  normalize_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckNormalizeSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  normalize_count: number;
  system_normalize_count: number;
  team_normalize_count: number;
  retained_normalize_count: number;
  max_normalize: number;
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
  clear_normalize_opened: boolean;
  confirmation_required: boolean;
  normalize_trail_required: boolean;
  normalize_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  normalize_reference_required: boolean;
  normalize_required: boolean;
  export_normalize_opened: boolean;
  delete_normalize_opened: boolean;
  edit_normalize_opened: boolean;
  normalize_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  normalize_append_only_required: boolean;
  normalize_pagination_required: boolean;
  normalize_masked_preview_only: boolean;
  normalize_retention_guardrail_required: boolean;
  normalize_source_retained_required: boolean;
  normalize_check_required: boolean;
  normalize_count_match_required: boolean;
  normalize_compare_required: boolean;
  normalize_mismatch_blocks_required: boolean;
  normalize_form_pinned_required: boolean;
  normalize_zero_width_stripped_required: boolean;
  normalize_idempotent_required: boolean;
  normalize_continuous_required: boolean;
  normalize_order_required: boolean;
  normalize_anchor_required: boolean;
  normalize_prev_hash_required: boolean;
  normalize_break_blocks_required: boolean;
  normalize_unique_required: boolean;
  normalize_range_required: boolean;
  normalize_no_duplicate_required: boolean;
  normalize_monotonic_required: boolean;
  normalize_no_gap_required: boolean;
  normalize_no_dangling_required: boolean;
  normalize_points_to_source_required: boolean;
  normalize_compare_only_required: boolean;
  normalize_whitespace_trimmed_required: boolean;
  normalize_no_reuse_after_revoke_required: boolean;
  normalize_homoglyph_folded_required: boolean;
  normalize_case_preserved_required: boolean;
  normalize_not_secret_required: boolean;
  normalize_original_preserved_required: boolean;
  normalize_dangling_ignored_opened: boolean;
  normalize_value_export_opened: boolean;
  normalize_freeform_opened: boolean;
  normalize_whitespace_allowed_opened: boolean;
  normalize_homoglyph_allowed_opened: boolean;
  normalize_value_mutated_opened: boolean;
  normalize_reuse_after_revoke_opened: boolean;
  normalize_base: number;
  normalize_stride: number;
  normalize_queue_jump_opened: boolean;
  normalize_random_opened: boolean;
  normalize_reverse_opened: boolean;
  auto_renormalize_opened: boolean;
  silent_renormalize_opened: boolean;
  auto_normalize_delete_opened: boolean;
  normalize_skip_opened: boolean;
  normalize_gap_ignored_opened: boolean;
  normalize_renormalize_opened: boolean;
  normalize_fork_ignored_opened: boolean;
  auto_normalize_opened: boolean;
  normalize_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckNormalizeVerdict {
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
  "enabled", "show_normalize", "normalize_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "normalize_count", "system_normalize_count", "team_normalize_count",
  "retained_normalize_count",
  "max_normalize", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_normalize_opened",
  "confirmation_required", "normalize_trail_required",
  "normalize_immutable", "commander_notification_required", "commander_ack_required",
  "normalize_reference_required", "normalize_required",
  "export_normalize_opened", "delete_normalize_opened", "edit_normalize_opened", "normalize_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "normalize_append_only_required",
  "normalize_pagination_required",
  "normalize_masked_preview_only",
  "normalize_retention_guardrail_required",
  "normalize_source_retained_required", "normalize_check_required",
  "normalize_count_match_required", "normalize_compare_required",
  "normalize_mismatch_blocks_required", "normalize_form_pinned_required",
  "normalize_zero_width_stripped_required", "normalize_idempotent_required",
  "normalize_continuous_required", "normalize_order_required",
  "normalize_anchor_required", "normalize_prev_hash_required",
  "normalize_break_blocks_required",
  "normalize_unique_required", "normalize_range_required",
  "normalize_no_duplicate_required", "normalize_monotonic_required",
  "normalize_no_gap_required", "normalize_no_dangling_required",
  "normalize_points_to_source_required", "normalize_compare_only_required",
  "normalize_whitespace_trimmed_required", "normalize_no_reuse_after_revoke_required",
  "normalize_homoglyph_folded_required", "normalize_case_preserved_required",
  "normalize_not_secret_required",
  "normalize_original_preserved_required",
  "normalize_value_mutated_opened",
  "normalize_dangling_ignored_opened", "normalize_value_export_opened",
  "normalize_freeform_opened", "normalize_whitespace_allowed_opened",
  "normalize_homoglyph_allowed_opened", "normalize_reuse_after_revoke_opened",
  "normalize_base", "normalize_stride",
  "normalize_queue_jump_opened", "normalize_random_opened",
  "normalize_reverse_opened", "auto_renormalize_opened",
  "silent_renormalize_opened",
  "auto_normalize_delete_opened", "normalize_skip_opened",
  "normalize_gap_ignored_opened", "normalize_renormalize_opened",
  "normalize_fork_ignored_opened", "auto_normalize_opened",
  "normalize_mismatch_ignored_opened",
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

/** 严格校验规范化声明. 精确规范化集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装规范化一律拒,
 *  条目级同严); enabled/show_normalize/normalize_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 规范化总览恒
 *  可见、规范化记录恒灰锁 (规范化未开通不冒充已有规范化记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(规范化数,999); 可见+隐藏恒等于规范化数且
 *  系统规范化+团队规范化恒等于规范化数, 规范化不超规范化数,
 *  未启用计数恒 0; 规范化数不超 max_normalize; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  normalize-trail/normalize-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-normalize/delete-normalize/normalize/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用规范化;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckNormalizeClaim(
  input: unknown,
): AckNormalizeVerdict {
  const defects: string[] = [];
  const done = (): AckNormalizeVerdict => ({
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
  for (const k of ["enabled", "show_normalize", "normalize_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_NORMALIZE_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_NORMALIZE_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "normalize-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["normalize_trail_required", "normalize-trail-required-denied"],
    ["normalize_immutable", "normalize-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["normalize_reference_required", "normalize-reference-required-denied"],
    ["normalize_required", "normalize-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["normalize_append_only_required", "normalize-append-only-required-denied"],
    ["normalize_pagination_required", "normalize-pagination-required-denied"],
    ["normalize_masked_preview_only", "normalize-masked-preview-only-denied"],
    ["normalize_retention_guardrail_required", "normalize-retention-guardrail-required-denied"],
    ["normalize_source_retained_required", "normalize-source-retained-required-denied"],
    ["normalize_check_required", "normalize-check-required-denied"],
    ["normalize_count_match_required", "normalize-count-match-required-denied"],
    ["normalize_compare_required", "normalize-compare-required-denied"],
    ["normalize_mismatch_blocks_required", "normalize-mismatch-blocks-required-denied"],
    ["normalize_form_pinned_required", "normalize-form-pinned-required-denied"],
    ["normalize_zero_width_stripped_required", "normalize-zero-width-stripped-required-denied"],
    ["normalize_idempotent_required", "normalize-idempotent-required-denied"],
    ["normalize_continuous_required", "normalize-continuous-required-denied"],
    ["normalize_order_required", "normalize-order-required-denied"],
    ["normalize_anchor_required", "normalize-anchor-required-denied"],
    ["normalize_prev_hash_required", "normalize-prev-hash-required-denied"],
    ["normalize_break_blocks_required", "normalize-break-blocks-required-denied"],
    ["normalize_unique_required", "normalize-unique-required-denied"],
    ["normalize_range_required", "normalize-range-required-denied"],
    ["normalize_no_duplicate_required", "normalize-no-duplicate-required-denied"],
    ["normalize_monotonic_required", "normalize-monotonic-required-denied"],
    ["normalize_no_gap_required", "normalize-no-gap-required-denied"],
    ["normalize_no_dangling_required", "normalize-no-dangling-required-denied"],
    ["normalize_points_to_source_required", "normalize-points-to-source-required-denied"],
    ["normalize_compare_only_required", "normalize-compare-only-required-denied"],
    ["normalize_whitespace_trimmed_required", "normalize-whitespace-trimmed-required-denied"],
    ["normalize_no_reuse_after_revoke_required", "normalize-no-reuse-after-revoke-required-denied"],
    ["normalize_homoglyph_folded_required", "normalize-homoglyph-folded-required-denied"],
    ["normalize_case_preserved_required", "normalize-case-preserved-required-denied"],
    ["normalize_not_secret_required", "normalize-not-secret-required-denied"],
    ["normalize_original_preserved_required", "normalize-original-preserved-required-denied"],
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
    ["clear_normalize_opened", "clear-normalize-opened-claimed"],
    ["export_normalize_opened", "export-normalize-opened-claimed"],
    ["delete_normalize_opened", "delete-normalize-opened-claimed"],
    ["edit_normalize_opened", "edit-normalize-opened-claimed"],
    ["normalize_opened", "normalize-opened-claimed"],
    ["auto_normalize_delete_opened", "auto-normalize-delete-opened-claimed"],
    ["normalize_skip_opened", "normalize-skip-opened-claimed"],
    ["normalize_gap_ignored_opened", "normalize-gap-ignored-opened-claimed"],
    ["normalize_renormalize_opened", "normalize-renormalize-opened-claimed"],
    ["normalize_fork_ignored_opened", "normalize-fork-ignored-opened-claimed"],
    ["auto_normalize_opened", "auto-normalize-opened-claimed"],
    ["normalize_mismatch_ignored_opened", "normalize-mismatch-ignored-opened-claimed"],
    ["normalize_queue_jump_opened", "normalize-queue-jump-opened-claimed"],
    ["normalize_dangling_ignored_opened", "normalize-dangling-ignored-opened-claimed"],
    ["normalize_value_export_opened", "normalize-value-export-opened-claimed"],
    ["normalize_freeform_opened", "normalize-freeform-opened-claimed"],
    ["normalize_whitespace_allowed_opened", "normalize-whitespace-allowed-opened-claimed"],
    ["normalize_homoglyph_allowed_opened", "normalize-homoglyph-allowed-opened-claimed"],
    ["normalize_value_mutated_opened", "normalize-value-mutated-opened-claimed"],
    ["normalize_reuse_after_revoke_opened", "normalize-reuse-after-revoke-opened-claimed"],
    ["normalize_random_opened", "normalize-random-opened-claimed"],
    ["normalize_reverse_opened", "normalize-reverse-opened-claimed"],
    ["auto_renormalize_opened", "auto-renormalize-opened-claimed"],
    ["silent_renormalize_opened", "silent-renormalize-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "normalize_count",
    "system_normalize_count", "team_normalize_count", "retained_normalize_count",
  ]) {
    checkIntRange(rec, k,
      ACK_NORMALIZE_LIMITS.normalize_count_min,
      ACK_NORMALIZE_LIMITS.normalize_count_max, defects);
  }
  checkIntRange(rec, "max_normalize",
    ACK_NORMALIZE_LIMITS.max_normalize_min,
    ACK_NORMALIZE_LIMITS.max_normalize_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_NORMALIZE_LIMITS.retention_days_min,
    ACK_NORMALIZE_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_NORMALIZE_LIMITS.review_window_days_min,
    ACK_NORMALIZE_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_NORMALIZE_LIMITS.remind_after_minutes_min,
    ACK_NORMALIZE_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_NORMALIZE_LIMITS.escalate_after_minutes_min,
    ACK_NORMALIZE_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_NORMALIZE_LIMITS.period_days_min,
    ACK_NORMALIZE_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_NORMALIZE_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_NORMALIZE_LIMITS.threshold_pct_min,
      ACK_NORMALIZE_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_NORMALIZE_LIMITS.columns_min,
    ACK_NORMALIZE_LIMITS.columns_max, defects);
  if ("normalize_base" in rec && rec.normalize_base !== 1) {
    defects.push("normalize-start-not-one");
  }
  if ("normalize_stride" in rec && rec.normalize_stride !== 1) {
    defects.push("normalize-stride-not-one");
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
      isFiniteNumber(rec.normalize_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.normalize_count) {
    defects.push("normalize-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_normalize_count) &&
      isFiniteNumber(rec.team_normalize_count) &&
      isFiniteNumber(rec.normalize_count) &&
      rec.system_normalize_count + rec.team_normalize_count !==
        rec.normalize_count) {
    defects.push("normalize-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_normalize_count) &&
      isFiniteNumber(rec.normalize_count) &&
      rec.retained_normalize_count > rec.normalize_count) {
    defects.push("verified-normalize-exceeds-key");
  }
  if (isFiniteNumber(rec.normalize_count) &&
      isFiniteNumber(rec.max_normalize) &&
      rec.normalize_count > rec.max_normalize) {
    defects.push("normalize-exceeds-max");
  }
  if (rec.normalize_active === true) {
    if (isFiniteNumber(rec.normalize_count) &&
        rec.normalize_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "normalize_count",
    "system_normalize_count", "team_normalize_count", "retained_normalize_count",
  ];
  if (rec.normalize_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("normalize-counts-without-active");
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
    if (rec.normalize_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_NORMALIZE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_NORMALIZE_SECTION_IDS[i];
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
            e.label_zh !== ACK_NORMALIZE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "normalize" && e.available === true) {
          defects.push("normalize-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_NORMALIZE_LIMITS.badge_count_min ||
              v > ACK_NORMALIZE_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_NORMALIZE_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付规范化总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 规范化上限 999. */
export function currentAckNormalizeClaim(): AckNormalizeClaim {
  return {
    enabled: true,
    show_normalize: true,
    normalize_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_NORMALIZE_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_NORMALIZE_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    normalize_count: 0,
    system_normalize_count: 0,
    team_normalize_count: 0,
    retained_normalize_count: 0,
    max_normalize: 999,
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
    clear_normalize_opened: false,
    confirmation_required: true,
    normalize_trail_required: true,
    normalize_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    normalize_reference_required: true,
    normalize_required: true,
    export_normalize_opened: false,
    delete_normalize_opened: false,
    edit_normalize_opened: false,
    normalize_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    normalize_append_only_required: true,
    normalize_pagination_required: true,
    normalize_masked_preview_only: true,
    normalize_retention_guardrail_required: true,
    normalize_source_retained_required: true,
    normalize_check_required: true,
    normalize_count_match_required: true,
    normalize_compare_required: true,
    normalize_mismatch_blocks_required: true,
    normalize_form_pinned_required: true,
    normalize_zero_width_stripped_required: true,
    normalize_idempotent_required: true,
    normalize_continuous_required: true,
    normalize_order_required: true,
    normalize_anchor_required: true,
    normalize_prev_hash_required: true,
    normalize_break_blocks_required: true,
    normalize_unique_required: true,
    normalize_range_required: true,
    normalize_no_duplicate_required: true,
    normalize_monotonic_required: true,
    normalize_no_gap_required: true,
    normalize_no_dangling_required: true,
    normalize_points_to_source_required: true,
    normalize_compare_only_required: true,
    normalize_whitespace_trimmed_required: true,
    normalize_no_reuse_after_revoke_required: true,
    normalize_homoglyph_folded_required: true,
    normalize_case_preserved_required: true,
    normalize_not_secret_required: true,
    normalize_original_preserved_required: true,
    normalize_dangling_ignored_opened: false,
    normalize_value_export_opened: false,
    normalize_freeform_opened: false,
    normalize_whitespace_allowed_opened: false,
    normalize_homoglyph_allowed_opened: false,
    normalize_value_mutated_opened: false,
    normalize_reuse_after_revoke_opened: false,
    normalize_base: 1,
    normalize_stride: 1,
    normalize_queue_jump_opened: false,
    normalize_random_opened: false,
    normalize_reverse_opened: false,
    auto_renormalize_opened: false,
    silent_renormalize_opened: false,
    auto_normalize_delete_opened: false,
    normalize_skip_opened: false,
    normalize_gap_ignored_opened: false,
    normalize_renormalize_opened: false,
    normalize_fork_ignored_opened: false,
    auto_normalize_opened: false,
    normalize_mismatch_ignored_opened: false,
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

/** 规范化布局: 合法且 enabled/show_normalize 时按列切分
 *  可用节 id 行; 不合法/disabled/藏规范化返回空数组. */
export function ackNormalizeLayout(claim: unknown): string[][] {
  if (!validateAckNormalizeClaim(claim).ok) return [];
  const c = claim as AckNormalizeClaim;
  if (!c.enabled || !c.show_normalize) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待规范化百分比: 合法启用且规范化启用、规范化数 >0 才出
 *  待规范化占规范化 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackNormalizeEnabledPct(claim: unknown): number | null {
  if (!validateAckNormalizeClaim(claim).ok) return null;
  const c = claim as AckNormalizeClaim;
  if (!c.enabled || !c.normalize_active ||
      c.normalize_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.normalize_count) * 100);
}

/** 规范化摘要: 合法启用才出档位/周期/待规范化串, 非法空串. */
export function ackNormalizeSummary(claim: unknown): string {
  if (!validateAckNormalizeClaim(claim).ok) return "";
  const c = claim as AckNormalizeClaim;
  if (!c.enabled) return "";
  const state = c.normalize_active
    ? `${c.verified_done_count}条已规范化`
    : "暂无规范化记录 · 真建仓待点头";
  return `规范化 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 规范化留痕 · 规范化不可篡改 · 规范化须引用原通知 · 规范化须确认回执 · 规范化须确认 · 规范化只追加不改删 · 规范化须引用原通知 · 规范化分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 规范化源数据保留不删·规范化须逐文件比对规范化·算法须钉死·不符须阻断不放行·不许跳过校验·规范化须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项规范化·断规范化须阻断·缺口不许忽略放行·不许改规范化·错规范化不许忽略放行·不自动改规范化·规范化须唯一·规范化须在范围内·规范化不许重复·规范化须单调递增·规范化不许有缺口·规范化不许悬空·规范化须指向原记录·悬空规范化不许忽略放行·不许跳规范化·不许随机改规范化倒序·不自动静默改规范化·形式钉死NFKC·零宽须剥离·首尾空白须修剪·同形字须折叠·大小写须保留·规范化须幂等·原值须保留不改写·只供比对·不是秘密不能单独鉴权·不许空白同形字自由形式·不匹配须阻断·不许跳过核对·撤销后不复用·不导出规范化值 · 到期不自动删除 · 外部发送未开通 · 规范化未开通 · 不自动扣费`;
}

/** 规划规范化: opts 精确规范化集严格校验 (camelCase 合法,
 *  同形字规范化仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckNormalize(opts: {
  tier?: string; billingCycle?: string; showAckNormalize?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckNormalize", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckNormalize", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckNormalizeClaim = {
    ...currentAckNormalizeClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckNormalize !== undefined
      ? { show_normalize: opts.showAckNormalize } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckNormalizeClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackNormalizeLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackNormalizeSummary(claim)
      : "规范化静止（减少动态）",
  };
}
