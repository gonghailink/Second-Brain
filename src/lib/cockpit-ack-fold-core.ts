// Cockpit ack-fold core — 回执折叠入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/折叠/清空折叠未开通).
// 与 ack-normalize/ack-canonical 分工: 那两核管回执规范化/规范形式面,
// 本核管回执折叠本身（折叠表须钉死、大小写须折叠、同形字全角须折叠、多对一碰撞不许忽略放行、形式钉死NFKC、零宽须剥离、首尾空白须修剪、折叠须幂等、原值须保留不改写、只供比对、不是秘密不能单独鉴权、不许空白同形字自由形式、不匹配须阻断、不许跳过核对、撤销后不复用、不导出折叠值）（折叠须唯一、折叠须指向原记录、折叠不许悬空） (折叠须唯一、折叠须在范围内、折叠不许重复、折叠须单调递增、折叠不许有缺口·折叠不许悬空·折叠须指向原记录·悬空折叠不许忽略放行、不许跳折叠/随机改折叠/倒序/自动静默改折叠) (折叠须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项折叠、断折叠须阻断、缺口不许忽略放行·不许改折叠·错折叠不许忽略放行、逐文件比对折叠、算法须钉死、不符须阻断不放行、不许跳过校验) (折叠源数据保留不删·折叠须逐文件比对折叠·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、折叠只追加不改删、折叠须引用原通知、
// 折叠分页查看、仅掩码预览、保留护栏防误删对账证据、
// 折叠留痕、折叠不可篡改)
// (折叠总览、系统折叠、团队折叠与折叠记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_FOLD_SECTION_IDS = [
  "overview", "system", "team", "fold",
] as const;
export type AckFoldSectionId = (typeof ACK_FOLD_SECTION_IDS)[number];

export const ACK_FOLD_SECTION_LABELS_ZH:
  Record<AckFoldSectionId, string> = {
  "overview": "折叠总览",
  "system": "系统折叠",
  "team": "团队折叠",
  "fold": "折叠记录",
};

export const ACK_FOLD_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckFoldTier = (typeof ACK_FOLD_TIERS)[number];

export const ACK_FOLD_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckFoldBillingCycle =
  (typeof ACK_FOLD_BILLING_CYCLES)[number];

export const ACK_FOLD_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  fold_count_min: 0, fold_count_max: 9999,
  max_fold_min: 1, max_fold_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckFoldSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckFoldClaim {
  enabled: boolean;
  show_fold: boolean;
  fold_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckFoldSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  fold_count: number;
  system_fold_count: number;
  team_fold_count: number;
  retained_fold_count: number;
  max_fold: number;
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
  clear_fold_opened: boolean;
  confirmation_required: boolean;
  fold_trail_required: boolean;
  fold_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  fold_reference_required: boolean;
  fold_required: boolean;
  export_fold_opened: boolean;
  delete_fold_opened: boolean;
  edit_fold_opened: boolean;
  fold_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  fold_append_only_required: boolean;
  fold_pagination_required: boolean;
  fold_masked_preview_only: boolean;
  fold_retention_guardrail_required: boolean;
  fold_source_retained_required: boolean;
  fold_check_required: boolean;
  fold_count_match_required: boolean;
  fold_compare_required: boolean;
  fold_mismatch_blocks_required: boolean;
  fold_table_pinned_required: boolean;
  fold_collision_not_ignored_required: boolean;
  fold_form_pinned_required: boolean;
  fold_zero_width_stripped_required: boolean;
  fold_idempotent_required: boolean;
  fold_continuous_required: boolean;
  fold_order_required: boolean;
  fold_anchor_required: boolean;
  fold_prev_hash_required: boolean;
  fold_break_blocks_required: boolean;
  fold_unique_required: boolean;
  fold_range_required: boolean;
  fold_no_duplicate_required: boolean;
  fold_monotonic_required: boolean;
  fold_no_gap_required: boolean;
  fold_no_dangling_required: boolean;
  fold_points_to_source_required: boolean;
  fold_compare_only_required: boolean;
  fold_whitespace_trimmed_required: boolean;
  fold_no_reuse_after_revoke_required: boolean;
  fold_homoglyph_folded_required: boolean;
  fold_case_folded_required: boolean;
  fold_not_secret_required: boolean;
  fold_original_preserved_required: boolean;
  fold_dangling_ignored_opened: boolean;
  fold_value_export_opened: boolean;
  fold_collision_ignored_opened: boolean;
  fold_freeform_opened: boolean;
  fold_whitespace_allowed_opened: boolean;
  fold_homoglyph_allowed_opened: boolean;
  fold_value_mutated_opened: boolean;
  fold_reuse_after_revoke_opened: boolean;
  fold_base: number;
  fold_stride: number;
  fold_queue_jump_opened: boolean;
  fold_random_opened: boolean;
  fold_reverse_opened: boolean;
  auto_refold_opened: boolean;
  silent_refold_opened: boolean;
  auto_fold_delete_opened: boolean;
  fold_skip_opened: boolean;
  fold_gap_ignored_opened: boolean;
  fold_refold_opened: boolean;
  fold_fork_ignored_opened: boolean;
  auto_fold_opened: boolean;
  fold_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckFoldVerdict {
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
  "enabled", "show_fold", "fold_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "fold_count", "system_fold_count", "team_fold_count",
  "retained_fold_count",
  "max_fold", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_fold_opened",
  "confirmation_required", "fold_trail_required",
  "fold_immutable", "commander_notification_required", "commander_ack_required",
  "fold_reference_required", "fold_required",
  "export_fold_opened", "delete_fold_opened", "edit_fold_opened", "fold_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "fold_append_only_required",
  "fold_pagination_required",
  "fold_masked_preview_only",
  "fold_retention_guardrail_required",
  "fold_source_retained_required", "fold_check_required",
  "fold_count_match_required", "fold_compare_required",
  "fold_mismatch_blocks_required", "fold_table_pinned_required", "fold_collision_not_ignored_required", "fold_form_pinned_required",
  "fold_zero_width_stripped_required", "fold_idempotent_required",
  "fold_continuous_required", "fold_order_required",
  "fold_anchor_required", "fold_prev_hash_required",
  "fold_break_blocks_required",
  "fold_unique_required", "fold_range_required",
  "fold_no_duplicate_required", "fold_monotonic_required",
  "fold_no_gap_required", "fold_no_dangling_required",
  "fold_points_to_source_required", "fold_compare_only_required",
  "fold_whitespace_trimmed_required", "fold_no_reuse_after_revoke_required",
  "fold_homoglyph_folded_required", "fold_case_folded_required",
  "fold_not_secret_required",
  "fold_original_preserved_required",
  "fold_value_mutated_opened",
  "fold_dangling_ignored_opened", "fold_value_export_opened",
  "fold_collision_ignored_opened", "fold_freeform_opened", "fold_whitespace_allowed_opened",
  "fold_homoglyph_allowed_opened", "fold_reuse_after_revoke_opened",
  "fold_base", "fold_stride",
  "fold_queue_jump_opened", "fold_random_opened",
  "fold_reverse_opened", "auto_refold_opened",
  "silent_refold_opened",
  "auto_fold_delete_opened", "fold_skip_opened",
  "fold_gap_ignored_opened", "fold_refold_opened",
  "fold_fork_ignored_opened", "auto_fold_opened",
  "fold_mismatch_ignored_opened",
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

/** 严格校验折叠声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_fold/fold_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 折叠总览恒
 *  可见、折叠记录恒灰锁 (折叠未开通不冒充已有折叠记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(折叠数,999); 可见+隐藏恒等于折叠数且
 *  系统折叠+团队折叠恒等于折叠数, 折叠不超折叠数,
 *  未启用计数恒 0; 折叠数不超 max_fold; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  fold-trail/fold-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-fold/delete-fold/fold/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用折叠;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckFoldClaim(
  input: unknown,
): AckFoldVerdict {
  const defects: string[] = [];
  const done = (): AckFoldVerdict => ({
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
  for (const k of ["enabled", "show_fold", "fold_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_FOLD_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_FOLD_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "fold-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["fold_trail_required", "fold-trail-required-denied"],
    ["fold_immutable", "fold-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["fold_reference_required", "fold-reference-required-denied"],
    ["fold_required", "fold-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["fold_append_only_required", "fold-append-only-required-denied"],
    ["fold_pagination_required", "fold-pagination-required-denied"],
    ["fold_masked_preview_only", "fold-masked-preview-only-denied"],
    ["fold_retention_guardrail_required", "fold-retention-guardrail-required-denied"],
    ["fold_source_retained_required", "fold-source-retained-required-denied"],
    ["fold_check_required", "fold-check-required-denied"],
    ["fold_count_match_required", "fold-count-match-required-denied"],
    ["fold_compare_required", "fold-compare-required-denied"],
    ["fold_mismatch_blocks_required", "fold-mismatch-blocks-required-denied"],
    ["fold_table_pinned_required", "fold-table-pinned-required-denied"],
    ["fold_collision_not_ignored_required", "fold-collision-not-ignored-required-denied"],
    ["fold_form_pinned_required", "fold-form-pinned-required-denied"],
    ["fold_zero_width_stripped_required", "fold-zero-width-stripped-required-denied"],
    ["fold_idempotent_required", "fold-idempotent-required-denied"],
    ["fold_continuous_required", "fold-continuous-required-denied"],
    ["fold_order_required", "fold-order-required-denied"],
    ["fold_anchor_required", "fold-anchor-required-denied"],
    ["fold_prev_hash_required", "fold-prev-hash-required-denied"],
    ["fold_break_blocks_required", "fold-break-blocks-required-denied"],
    ["fold_unique_required", "fold-unique-required-denied"],
    ["fold_range_required", "fold-range-required-denied"],
    ["fold_no_duplicate_required", "fold-no-duplicate-required-denied"],
    ["fold_monotonic_required", "fold-monotonic-required-denied"],
    ["fold_no_gap_required", "fold-no-gap-required-denied"],
    ["fold_no_dangling_required", "fold-no-dangling-required-denied"],
    ["fold_points_to_source_required", "fold-points-to-source-required-denied"],
    ["fold_compare_only_required", "fold-compare-only-required-denied"],
    ["fold_whitespace_trimmed_required", "fold-whitespace-trimmed-required-denied"],
    ["fold_no_reuse_after_revoke_required", "fold-no-reuse-after-revoke-required-denied"],
    ["fold_homoglyph_folded_required", "fold-homoglyph-folded-required-denied"],
    ["fold_case_folded_required", "fold-case-folded-required-denied"],
    ["fold_not_secret_required", "fold-not-secret-required-denied"],
    ["fold_original_preserved_required", "fold-original-preserved-required-denied"],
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
    ["clear_fold_opened", "clear-fold-opened-claimed"],
    ["export_fold_opened", "export-fold-opened-claimed"],
    ["delete_fold_opened", "delete-fold-opened-claimed"],
    ["edit_fold_opened", "edit-fold-opened-claimed"],
    ["fold_opened", "fold-opened-claimed"],
    ["auto_fold_delete_opened", "auto-fold-delete-opened-claimed"],
    ["fold_skip_opened", "fold-skip-opened-claimed"],
    ["fold_gap_ignored_opened", "fold-gap-ignored-opened-claimed"],
    ["fold_refold_opened", "fold-refold-opened-claimed"],
    ["fold_fork_ignored_opened", "fold-fork-ignored-opened-claimed"],
    ["auto_fold_opened", "auto-fold-opened-claimed"],
    ["fold_mismatch_ignored_opened", "fold-mismatch-ignored-opened-claimed"],
    ["fold_queue_jump_opened", "fold-queue-jump-opened-claimed"],
    ["fold_dangling_ignored_opened", "fold-dangling-ignored-opened-claimed"],
    ["fold_value_export_opened", "fold-value-export-opened-claimed"],
    ["fold_collision_ignored_opened", "fold-collision-ignored-opened-claimed"],
    ["fold_freeform_opened", "fold-freeform-opened-claimed"],
    ["fold_whitespace_allowed_opened", "fold-whitespace-allowed-opened-claimed"],
    ["fold_homoglyph_allowed_opened", "fold-homoglyph-allowed-opened-claimed"],
    ["fold_value_mutated_opened", "fold-value-mutated-opened-claimed"],
    ["fold_reuse_after_revoke_opened", "fold-reuse-after-revoke-opened-claimed"],
    ["fold_random_opened", "fold-random-opened-claimed"],
    ["fold_reverse_opened", "fold-reverse-opened-claimed"],
    ["auto_refold_opened", "auto-refold-opened-claimed"],
    ["silent_refold_opened", "silent-refold-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "fold_count",
    "system_fold_count", "team_fold_count", "retained_fold_count",
  ]) {
    checkIntRange(rec, k,
      ACK_FOLD_LIMITS.fold_count_min,
      ACK_FOLD_LIMITS.fold_count_max, defects);
  }
  checkIntRange(rec, "max_fold",
    ACK_FOLD_LIMITS.max_fold_min,
    ACK_FOLD_LIMITS.max_fold_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_FOLD_LIMITS.retention_days_min,
    ACK_FOLD_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_FOLD_LIMITS.review_window_days_min,
    ACK_FOLD_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_FOLD_LIMITS.remind_after_minutes_min,
    ACK_FOLD_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_FOLD_LIMITS.escalate_after_minutes_min,
    ACK_FOLD_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_FOLD_LIMITS.period_days_min,
    ACK_FOLD_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_FOLD_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_FOLD_LIMITS.threshold_pct_min,
      ACK_FOLD_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_FOLD_LIMITS.columns_min,
    ACK_FOLD_LIMITS.columns_max, defects);
  if ("fold_base" in rec && rec.fold_base !== 1) {
    defects.push("fold-start-not-one");
  }
  if ("fold_stride" in rec && rec.fold_stride !== 1) {
    defects.push("fold-stride-not-one");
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
      isFiniteNumber(rec.fold_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.fold_count) {
    defects.push("fold-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_fold_count) &&
      isFiniteNumber(rec.team_fold_count) &&
      isFiniteNumber(rec.fold_count) &&
      rec.system_fold_count + rec.team_fold_count !==
        rec.fold_count) {
    defects.push("fold-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_fold_count) &&
      isFiniteNumber(rec.fold_count) &&
      rec.retained_fold_count > rec.fold_count) {
    defects.push("verified-fold-exceeds-key");
  }
  if (isFiniteNumber(rec.fold_count) &&
      isFiniteNumber(rec.max_fold) &&
      rec.fold_count > rec.max_fold) {
    defects.push("fold-exceeds-max");
  }
  if (rec.fold_active === true) {
    if (isFiniteNumber(rec.fold_count) &&
        rec.fold_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "fold_count",
    "system_fold_count", "team_fold_count", "retained_fold_count",
  ];
  if (rec.fold_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("fold-counts-without-active");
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
    if (rec.fold_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_FOLD_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_FOLD_SECTION_IDS[i];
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
            e.label_zh !== ACK_FOLD_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "fold" && e.available === true) {
          defects.push("fold-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_FOLD_LIMITS.badge_count_min ||
              v > ACK_FOLD_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_FOLD_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付折叠总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 折叠上限 999. */
export function currentAckFoldClaim(): AckFoldClaim {
  return {
    enabled: true,
    show_fold: true,
    fold_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_FOLD_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_FOLD_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    fold_count: 0,
    system_fold_count: 0,
    team_fold_count: 0,
    retained_fold_count: 0,
    max_fold: 999,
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
    clear_fold_opened: false,
    confirmation_required: true,
    fold_trail_required: true,
    fold_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    fold_reference_required: true,
    fold_required: true,
    export_fold_opened: false,
    delete_fold_opened: false,
    edit_fold_opened: false,
    fold_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    fold_append_only_required: true,
    fold_pagination_required: true,
    fold_masked_preview_only: true,
    fold_retention_guardrail_required: true,
    fold_source_retained_required: true,
    fold_check_required: true,
    fold_count_match_required: true,
    fold_compare_required: true,
    fold_mismatch_blocks_required: true,
    fold_table_pinned_required: true, fold_collision_not_ignored_required: true, fold_form_pinned_required: true,
    fold_zero_width_stripped_required: true,
    fold_idempotent_required: true,
    fold_continuous_required: true,
    fold_order_required: true,
    fold_anchor_required: true,
    fold_prev_hash_required: true,
    fold_break_blocks_required: true,
    fold_unique_required: true,
    fold_range_required: true,
    fold_no_duplicate_required: true,
    fold_monotonic_required: true,
    fold_no_gap_required: true,
    fold_no_dangling_required: true,
    fold_points_to_source_required: true,
    fold_compare_only_required: true,
    fold_whitespace_trimmed_required: true,
    fold_no_reuse_after_revoke_required: true,
    fold_homoglyph_folded_required: true,
    fold_case_folded_required: true,
    fold_not_secret_required: true,
    fold_original_preserved_required: true,
    fold_dangling_ignored_opened: false,
    fold_value_export_opened: false,
    fold_collision_ignored_opened: false, fold_freeform_opened: false,
    fold_whitespace_allowed_opened: false,
    fold_homoglyph_allowed_opened: false,
    fold_value_mutated_opened: false,
    fold_reuse_after_revoke_opened: false,
    fold_base: 1,
    fold_stride: 1,
    fold_queue_jump_opened: false,
    fold_random_opened: false,
    fold_reverse_opened: false,
    auto_refold_opened: false,
    silent_refold_opened: false,
    auto_fold_delete_opened: false,
    fold_skip_opened: false,
    fold_gap_ignored_opened: false,
    fold_refold_opened: false,
    fold_fork_ignored_opened: false,
    auto_fold_opened: false,
    fold_mismatch_ignored_opened: false,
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

/** 折叠布局: 合法且 enabled/show_fold 时按列切分
 *  可用节 id 行; 不合法/disabled/藏折叠返回空数组. */
export function ackFoldLayout(claim: unknown): string[][] {
  if (!validateAckFoldClaim(claim).ok) return [];
  const c = claim as AckFoldClaim;
  if (!c.enabled || !c.show_fold) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待折叠百分比: 合法启用且折叠启用、折叠数 >0 才出
 *  待折叠占折叠 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackFoldEnabledPct(claim: unknown): number | null {
  if (!validateAckFoldClaim(claim).ok) return null;
  const c = claim as AckFoldClaim;
  if (!c.enabled || !c.fold_active ||
      c.fold_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.fold_count) * 100);
}

/** 折叠摘要: 合法启用才出档位/周期/待折叠串, 非法空串. */
export function ackFoldSummary(claim: unknown): string {
  if (!validateAckFoldClaim(claim).ok) return "";
  const c = claim as AckFoldClaim;
  if (!c.enabled) return "";
  const state = c.fold_active
    ? `${c.verified_done_count}条已折叠`
    : "暂无折叠记录 · 真建仓待点头";
  return `折叠 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 折叠留痕 · 折叠不可篡改 · 折叠须引用原通知 · 折叠须确认回执 · 折叠须确认 · 折叠只追加不改删 · 折叠须引用原通知 · 折叠分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 折叠源数据保留不删·折叠须逐文件比对折叠·算法须钉死·不符须阻断不放行·不许跳过校验·折叠须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项折叠·断折叠须阻断·缺口不许忽略放行·不许改折叠·错折叠不许忽略放行·不自动改折叠·折叠须唯一·折叠须在范围内·折叠不许重复·折叠须单调递增·折叠不许有缺口·折叠不许悬空·折叠须指向原记录·悬空折叠不许忽略放行·不许跳折叠·不许随机改折叠倒序·不自动静默改折叠·折叠表须钉死·多对一碰撞不许忽略放行·形式钉死NFKC·零宽须剥离·首尾空白须修剪·同形字全角须折叠·大小写须折叠·折叠须幂等·原值须保留不改写·只供比对·不是秘密不能单独鉴权·不许空白同形字自由形式·不匹配须阻断·不许跳过核对·撤销后不复用·不导出折叠值 · 到期不自动删除 · 外部发送未开通 · 折叠未开通 · 不自动扣费`;
}

/** 规划折叠: opts 精确键集严格校验 (camelCase 合法,
 *  同形字折叠仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckFold(opts: {
  tier?: string; billingCycle?: string; showAckFold?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckFold", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckFold", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckFoldClaim = {
    ...currentAckFoldClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckFold !== undefined
      ? { show_fold: opts.showAckFold } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckFoldClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackFoldLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackFoldSummary(claim)
      : "折叠静止（减少动态）",
  };
}
