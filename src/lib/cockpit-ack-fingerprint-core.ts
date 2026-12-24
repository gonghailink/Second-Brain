// Cockpit ack-fingerprint core — 回执指纹入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/指纹/清空指纹未开通).
// 与 ack-order/ack-sequence/ack-position 分工: 那三核管回执排序/序号/位置面,
// 本核管回执指纹面（指纹算法须钉死、须重算比对、指纹值不显、指纹须唯一、不匹配须阻断、碰撞不许忽略放行、不许跳过核对、撤销后不复用、不导出指纹值）（指纹须唯一、指纹须指向原记录、指纹不许悬空） (指纹须唯一、指纹须在范围内、指纹不许重复、指纹须单调递增、指纹不许有缺口·指纹不许悬空·指纹须指向原记录·悬空指纹不许忽略放行、不许跳指纹/随机改指纹/倒序/自动静默改指纹) (指纹须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项哈希、断指纹须阻断、缺口不许忽略放行·不许改指纹·错指纹不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (指纹源数据保留不删·指纹须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、指纹只追加不改删、指纹须引用原通知、
// 指纹分页查看、仅掩码预览、保留护栏防误删对账证据、
// 指纹留痕、指纹不可篡改)
// (指纹总览、系统指纹、团队指纹与指纹记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_FINGERPRINT_SECTION_IDS = [
  "overview", "system", "team", "fingerprint",
] as const;
export type AckFingerprintSectionId = (typeof ACK_FINGERPRINT_SECTION_IDS)[number];

export const ACK_FINGERPRINT_SECTION_LABELS_ZH:
  Record<AckFingerprintSectionId, string> = {
  "overview": "指纹总览",
  "system": "系统指纹",
  "team": "团队指纹",
  "fingerprint": "指纹记录",
};

export const ACK_FINGERPRINT_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckFingerprintTier = (typeof ACK_FINGERPRINT_TIERS)[number];

export const ACK_FINGERPRINT_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckFingerprintBillingCycle =
  (typeof ACK_FINGERPRINT_BILLING_CYCLES)[number];

export const ACK_FINGERPRINT_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  fingerprint_count_min: 0, fingerprint_count_max: 9999,
  max_fingerprint_min: 1, max_fingerprint_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckFingerprintSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckFingerprintClaim {
  enabled: boolean;
  show_fingerprint: boolean;
  fingerprint_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckFingerprintSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  fingerprint_count: number;
  system_fingerprint_count: number;
  team_fingerprint_count: number;
  retained_fingerprint_count: number;
  max_fingerprint: number;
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
  clear_fingerprint_opened: boolean;
  confirmation_required: boolean;
  fingerprint_trail_required: boolean;
  fingerprint_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  fingerprint_reference_required: boolean;
  fingerprint_required: boolean;
  export_fingerprint_opened: boolean;
  delete_fingerprint_opened: boolean;
  edit_fingerprint_opened: boolean;
  fingerprint_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  fingerprint_append_only_required: boolean;
  fingerprint_pagination_required: boolean;
  fingerprint_masked_preview_only: boolean;
  fingerprint_retention_guardrail_required: boolean;
  fingerprint_source_retained_required: boolean;
  fingerprint_hash_required: boolean;
  fingerprint_count_match_required: boolean;
  fingerprint_compare_required: boolean;
  fingerprint_mismatch_blocks_required: boolean;
  fingerprint_algorithm_pinned_required: boolean;
  fingerprint_continuous_required: boolean;
  fingerprint_order_required: boolean;
  fingerprint_anchor_required: boolean;
  fingerprint_prev_hash_required: boolean;
  fingerprint_break_blocks_required: boolean;
  fingerprint_unique_required: boolean;
  fingerprint_range_required: boolean;
  fingerprint_no_duplicate_required: boolean;
  fingerprint_monotonic_required: boolean;
  fingerprint_no_gap_required: boolean;
  fingerprint_no_dangling_required: boolean;
  fingerprint_points_to_source_required: boolean;
  fingerprint_value_not_shown_required: boolean;
  fingerprint_recompute_required: boolean;
  fingerprint_no_reuse_after_revoke_required: boolean;
  fingerprint_dangling_ignored_opened: boolean;
  fingerprint_value_export_opened: boolean;
  fingerprint_collision_ignored_opened: boolean;
  fingerprint_reuse_after_revoke_opened: boolean;
  fingerprint_base: number;
  fingerprint_stride: number;
  fingerprint_queue_jump_opened: boolean;
  fingerprint_random_opened: boolean;
  fingerprint_reverse_opened: boolean;
  auto_refingerprint_opened: boolean;
  silent_refingerprint_opened: boolean;
  auto_fingerprint_delete_opened: boolean;
  fingerprint_skip_opened: boolean;
  fingerprint_gap_ignored_opened: boolean;
  fingerprint_refingerprint_opened: boolean;
  fingerprint_fork_ignored_opened: boolean;
  auto_fingerprint_opened: boolean;
  fingerprint_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckFingerprintVerdict {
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
  "enabled", "show_fingerprint", "fingerprint_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "fingerprint_count", "system_fingerprint_count", "team_fingerprint_count",
  "retained_fingerprint_count",
  "max_fingerprint", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_fingerprint_opened",
  "confirmation_required", "fingerprint_trail_required",
  "fingerprint_immutable", "commander_notification_required", "commander_ack_required",
  "fingerprint_reference_required", "fingerprint_required",
  "export_fingerprint_opened", "delete_fingerprint_opened", "edit_fingerprint_opened", "fingerprint_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "fingerprint_append_only_required",
  "fingerprint_pagination_required",
  "fingerprint_masked_preview_only",
  "fingerprint_retention_guardrail_required",
  "fingerprint_source_retained_required", "fingerprint_hash_required",
  "fingerprint_count_match_required", "fingerprint_compare_required",
  "fingerprint_mismatch_blocks_required", "fingerprint_algorithm_pinned_required",
  "fingerprint_continuous_required", "fingerprint_order_required",
  "fingerprint_anchor_required", "fingerprint_prev_hash_required",
  "fingerprint_break_blocks_required",
  "fingerprint_unique_required", "fingerprint_range_required",
  "fingerprint_no_duplicate_required", "fingerprint_monotonic_required",
  "fingerprint_no_gap_required", "fingerprint_no_dangling_required",
  "fingerprint_points_to_source_required", "fingerprint_value_not_shown_required",
  "fingerprint_recompute_required", "fingerprint_no_reuse_after_revoke_required",
  "fingerprint_dangling_ignored_opened", "fingerprint_value_export_opened",
  "fingerprint_collision_ignored_opened", "fingerprint_reuse_after_revoke_opened",
  "fingerprint_base", "fingerprint_stride",
  "fingerprint_queue_jump_opened", "fingerprint_random_opened",
  "fingerprint_reverse_opened", "auto_refingerprint_opened",
  "silent_refingerprint_opened",
  "auto_fingerprint_delete_opened", "fingerprint_skip_opened",
  "fingerprint_gap_ignored_opened", "fingerprint_refingerprint_opened",
  "fingerprint_fork_ignored_opened", "auto_fingerprint_opened",
  "fingerprint_mismatch_ignored_opened",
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

/** 严格校验指纹声明. 精确指纹集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装指纹一律拒,
 *  条目级同严); enabled/show_fingerprint/fingerprint_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 指纹总览恒
 *  可见、指纹记录恒灰锁 (指纹未开通不冒充已有指纹记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(指纹数,999); 可见+隐藏恒等于指纹数且
 *  系统指纹+团队指纹恒等于指纹数, 指纹不超指纹数,
 *  未启用计数恒 0; 指纹数不超 max_fingerprint; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  fingerprint-trail/fingerprint-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-fingerprint/delete-fingerprint/fingerprint/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用指纹;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckFingerprintClaim(
  input: unknown,
): AckFingerprintVerdict {
  const defects: string[] = [];
  const done = (): AckFingerprintVerdict => ({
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
  for (const k of ["enabled", "show_fingerprint", "fingerprint_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_FINGERPRINT_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_FINGERPRINT_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "fingerprint-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["fingerprint_trail_required", "fingerprint-trail-required-denied"],
    ["fingerprint_immutable", "fingerprint-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["fingerprint_reference_required", "fingerprint-reference-required-denied"],
    ["fingerprint_required", "fingerprint-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["fingerprint_append_only_required", "fingerprint-append-only-required-denied"],
    ["fingerprint_pagination_required", "fingerprint-pagination-required-denied"],
    ["fingerprint_masked_preview_only", "fingerprint-masked-preview-only-denied"],
    ["fingerprint_retention_guardrail_required", "fingerprint-retention-guardrail-required-denied"],
    ["fingerprint_source_retained_required", "fingerprint-source-retained-required-denied"],
    ["fingerprint_hash_required", "fingerprint-hash-required-denied"],
    ["fingerprint_count_match_required", "fingerprint-count-match-required-denied"],
    ["fingerprint_compare_required", "fingerprint-compare-required-denied"],
    ["fingerprint_mismatch_blocks_required", "fingerprint-mismatch-blocks-required-denied"],
    ["fingerprint_algorithm_pinned_required", "fingerprint-algorithm-pinned-required-denied"],
    ["fingerprint_continuous_required", "fingerprint-continuous-required-denied"],
    ["fingerprint_order_required", "fingerprint-order-required-denied"],
    ["fingerprint_anchor_required", "fingerprint-anchor-required-denied"],
    ["fingerprint_prev_hash_required", "fingerprint-prev-hash-required-denied"],
    ["fingerprint_break_blocks_required", "fingerprint-break-blocks-required-denied"],
    ["fingerprint_unique_required", "fingerprint-unique-required-denied"],
    ["fingerprint_range_required", "fingerprint-range-required-denied"],
    ["fingerprint_no_duplicate_required", "fingerprint-no-duplicate-required-denied"],
    ["fingerprint_monotonic_required", "fingerprint-monotonic-required-denied"],
    ["fingerprint_no_gap_required", "fingerprint-no-gap-required-denied"],
    ["fingerprint_no_dangling_required", "fingerprint-no-dangling-required-denied"],
    ["fingerprint_points_to_source_required", "fingerprint-points-to-source-required-denied"],
    ["fingerprint_value_not_shown_required", "fingerprint-value-not-shown-required-denied"],
    ["fingerprint_recompute_required", "fingerprint-recompute-required-denied"],
    ["fingerprint_no_reuse_after_revoke_required", "fingerprint-no-reuse-after-revoke-required-denied"],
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
    ["clear_fingerprint_opened", "clear-fingerprint-opened-claimed"],
    ["export_fingerprint_opened", "export-fingerprint-opened-claimed"],
    ["delete_fingerprint_opened", "delete-fingerprint-opened-claimed"],
    ["edit_fingerprint_opened", "edit-fingerprint-opened-claimed"],
    ["fingerprint_opened", "fingerprint-opened-claimed"],
    ["auto_fingerprint_delete_opened", "auto-fingerprint-delete-opened-claimed"],
    ["fingerprint_skip_opened", "fingerprint-skip-opened-claimed"],
    ["fingerprint_gap_ignored_opened", "fingerprint-gap-ignored-opened-claimed"],
    ["fingerprint_refingerprint_opened", "fingerprint-refingerprint-opened-claimed"],
    ["fingerprint_fork_ignored_opened", "fingerprint-fork-ignored-opened-claimed"],
    ["auto_fingerprint_opened", "auto-fingerprint-opened-claimed"],
    ["fingerprint_mismatch_ignored_opened", "fingerprint-mismatch-ignored-opened-claimed"],
    ["fingerprint_queue_jump_opened", "fingerprint-queue-jump-opened-claimed"],
    ["fingerprint_dangling_ignored_opened", "fingerprint-dangling-ignored-opened-claimed"],
    ["fingerprint_value_export_opened", "fingerprint-value-export-opened-claimed"],
    ["fingerprint_collision_ignored_opened", "fingerprint-collision-ignored-opened-claimed"],
    ["fingerprint_reuse_after_revoke_opened", "fingerprint-reuse-after-revoke-opened-claimed"],
    ["fingerprint_random_opened", "fingerprint-random-opened-claimed"],
    ["fingerprint_reverse_opened", "fingerprint-reverse-opened-claimed"],
    ["auto_refingerprint_opened", "auto-refingerprint-opened-claimed"],
    ["silent_refingerprint_opened", "silent-refingerprint-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "fingerprint_count",
    "system_fingerprint_count", "team_fingerprint_count", "retained_fingerprint_count",
  ]) {
    checkIntRange(rec, k,
      ACK_FINGERPRINT_LIMITS.fingerprint_count_min,
      ACK_FINGERPRINT_LIMITS.fingerprint_count_max, defects);
  }
  checkIntRange(rec, "max_fingerprint",
    ACK_FINGERPRINT_LIMITS.max_fingerprint_min,
    ACK_FINGERPRINT_LIMITS.max_fingerprint_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_FINGERPRINT_LIMITS.retention_days_min,
    ACK_FINGERPRINT_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_FINGERPRINT_LIMITS.review_window_days_min,
    ACK_FINGERPRINT_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_FINGERPRINT_LIMITS.remind_after_minutes_min,
    ACK_FINGERPRINT_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_FINGERPRINT_LIMITS.escalate_after_minutes_min,
    ACK_FINGERPRINT_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_FINGERPRINT_LIMITS.period_days_min,
    ACK_FINGERPRINT_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_FINGERPRINT_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_FINGERPRINT_LIMITS.threshold_pct_min,
      ACK_FINGERPRINT_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_FINGERPRINT_LIMITS.columns_min,
    ACK_FINGERPRINT_LIMITS.columns_max, defects);
  if ("fingerprint_base" in rec && rec.fingerprint_base !== 1) {
    defects.push("fingerprint-start-not-one");
  }
  if ("fingerprint_stride" in rec && rec.fingerprint_stride !== 1) {
    defects.push("fingerprint-stride-not-one");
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
      isFiniteNumber(rec.fingerprint_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.fingerprint_count) {
    defects.push("fingerprint-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_fingerprint_count) &&
      isFiniteNumber(rec.team_fingerprint_count) &&
      isFiniteNumber(rec.fingerprint_count) &&
      rec.system_fingerprint_count + rec.team_fingerprint_count !==
        rec.fingerprint_count) {
    defects.push("fingerprint-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_fingerprint_count) &&
      isFiniteNumber(rec.fingerprint_count) &&
      rec.retained_fingerprint_count > rec.fingerprint_count) {
    defects.push("verified-fingerprint-exceeds-key");
  }
  if (isFiniteNumber(rec.fingerprint_count) &&
      isFiniteNumber(rec.max_fingerprint) &&
      rec.fingerprint_count > rec.max_fingerprint) {
    defects.push("fingerprint-exceeds-max");
  }
  if (rec.fingerprint_active === true) {
    if (isFiniteNumber(rec.fingerprint_count) &&
        rec.fingerprint_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "fingerprint_count",
    "system_fingerprint_count", "team_fingerprint_count", "retained_fingerprint_count",
  ];
  if (rec.fingerprint_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("fingerprint-counts-without-active");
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
    if (rec.fingerprint_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_FINGERPRINT_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_FINGERPRINT_SECTION_IDS[i];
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
            e.label_zh !== ACK_FINGERPRINT_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "fingerprint" && e.available === true) {
          defects.push("fingerprint-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_FINGERPRINT_LIMITS.badge_count_min ||
              v > ACK_FINGERPRINT_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_FINGERPRINT_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付指纹总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 指纹上限 999. */
export function currentAckFingerprintClaim(): AckFingerprintClaim {
  return {
    enabled: true,
    show_fingerprint: true,
    fingerprint_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_FINGERPRINT_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_FINGERPRINT_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    fingerprint_count: 0,
    system_fingerprint_count: 0,
    team_fingerprint_count: 0,
    retained_fingerprint_count: 0,
    max_fingerprint: 999,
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
    clear_fingerprint_opened: false,
    confirmation_required: true,
    fingerprint_trail_required: true,
    fingerprint_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    fingerprint_reference_required: true,
    fingerprint_required: true,
    export_fingerprint_opened: false,
    delete_fingerprint_opened: false,
    edit_fingerprint_opened: false,
    fingerprint_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    fingerprint_append_only_required: true,
    fingerprint_pagination_required: true,
    fingerprint_masked_preview_only: true,
    fingerprint_retention_guardrail_required: true,
    fingerprint_source_retained_required: true,
    fingerprint_hash_required: true,
    fingerprint_count_match_required: true,
    fingerprint_compare_required: true,
    fingerprint_mismatch_blocks_required: true,
    fingerprint_algorithm_pinned_required: true,
    fingerprint_continuous_required: true,
    fingerprint_order_required: true,
    fingerprint_anchor_required: true,
    fingerprint_prev_hash_required: true,
    fingerprint_break_blocks_required: true,
    fingerprint_unique_required: true,
    fingerprint_range_required: true,
    fingerprint_no_duplicate_required: true,
    fingerprint_monotonic_required: true,
    fingerprint_no_gap_required: true,
    fingerprint_no_dangling_required: true,
    fingerprint_points_to_source_required: true,
    fingerprint_value_not_shown_required: true,
    fingerprint_recompute_required: true,
    fingerprint_no_reuse_after_revoke_required: true,
    fingerprint_dangling_ignored_opened: false,
    fingerprint_value_export_opened: false,
    fingerprint_collision_ignored_opened: false,
    fingerprint_reuse_after_revoke_opened: false,
    fingerprint_base: 1,
    fingerprint_stride: 1,
    fingerprint_queue_jump_opened: false,
    fingerprint_random_opened: false,
    fingerprint_reverse_opened: false,
    auto_refingerprint_opened: false,
    silent_refingerprint_opened: false,
    auto_fingerprint_delete_opened: false,
    fingerprint_skip_opened: false,
    fingerprint_gap_ignored_opened: false,
    fingerprint_refingerprint_opened: false,
    fingerprint_fork_ignored_opened: false,
    auto_fingerprint_opened: false,
    fingerprint_mismatch_ignored_opened: false,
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

/** 指纹布局: 合法且 enabled/show_fingerprint 时按列切分
 *  可用节 id 行; 不合法/disabled/藏指纹返回空数组. */
export function ackFingerprintLayout(claim: unknown): string[][] {
  if (!validateAckFingerprintClaim(claim).ok) return [];
  const c = claim as AckFingerprintClaim;
  if (!c.enabled || !c.show_fingerprint) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待指纹百分比: 合法启用且指纹启用、指纹数 >0 才出
 *  待指纹占指纹 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackFingerprintEnabledPct(claim: unknown): number | null {
  if (!validateAckFingerprintClaim(claim).ok) return null;
  const c = claim as AckFingerprintClaim;
  if (!c.enabled || !c.fingerprint_active ||
      c.fingerprint_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.fingerprint_count) * 100);
}

/** 指纹摘要: 合法启用才出档位/周期/待指纹串, 非法空串. */
export function ackFingerprintSummary(claim: unknown): string {
  if (!validateAckFingerprintClaim(claim).ok) return "";
  const c = claim as AckFingerprintClaim;
  if (!c.enabled) return "";
  const state = c.fingerprint_active
    ? `${c.verified_done_count}条已指纹`
    : "暂无指纹记录 · 真建仓待点头";
  return `指纹 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 指纹留痕 · 指纹不可篡改 · 指纹须引用原通知 · 指纹须确认回执 · 指纹须确认 · 指纹只追加不改删 · 指纹须引用原通知 · 指纹分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 指纹源数据保留不删·指纹须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·指纹须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项哈希·断指纹须阻断·缺口不许忽略放行·不许改指纹·错指纹不许忽略放行·不自动改指纹·指纹须唯一·指纹须在范围内·指纹不许重复·指纹须单调递增·指纹不许有缺口·指纹不许悬空·指纹须指向原记录·悬空指纹不许忽略放行·不许跳指纹·不许随机改指纹倒序·不自动静默改指纹·指纹算法须钉死·须重算比对·指纹值不显·指纹须唯一·不匹配须阻断·碰撞不许忽略放行·不许跳过核对·撤销后不复用·不导出指纹值 · 到期不自动删除 · 外部发送未开通 · 指纹未开通 · 不自动扣费`;
}

/** 规划指纹: opts 精确指纹集严格校验 (camelCase 合法,
 *  同形字指纹仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckFingerprint(opts: {
  tier?: string; billingCycle?: string; showAckFingerprint?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckFingerprint", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckFingerprint", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckFingerprintClaim = {
    ...currentAckFingerprintClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckFingerprint !== undefined
      ? { show_fingerprint: opts.showAckFingerprint } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckFingerprintClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackFingerprintLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackFingerprintSummary(claim)
      : "指纹静止（减少动态）",
  };
}
