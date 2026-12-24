// Cockpit ack-digest core — 回执摘要入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/摘要/清空摘要未开通).
// 与 ack-order/ack-sequence/ack-position 分工: 那三核管回执排序/序号/位置面,
// 本核管回执摘要面（摘要算法须钉死、摘要长度须钉死、须全长比对不许截断、须重算比对、摘要值不显、摘要须唯一、不匹配须阻断、碰撞不许忽略放行、不许跳过核对、撤销后不复用、不导出摘要值）（摘要须唯一、摘要须指向原记录、摘要不许悬空） (摘要须唯一、摘要须在范围内、摘要不许重复、摘要须单调递增、摘要不许有缺口·摘要不许悬空·摘要须指向原记录·悬空摘要不许忽略放行、不许跳摘要/随机改摘要/倒序/自动静默改摘要) (摘要须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项哈希、断摘要须阻断、缺口不许忽略放行·不许改摘要·错摘要不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (摘要源数据保留不删·摘要须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、摘要只追加不改删、摘要须引用原通知、
// 摘要分页查看、仅掩码预览、保留护栏防误删对账证据、
// 摘要留痕、摘要不可篡改)
// (摘要总览、系统摘要、团队摘要与摘要记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_DIGEST_SECTION_IDS = [
  "overview", "system", "team", "digest",
] as const;
export type AckDigestSectionId = (typeof ACK_DIGEST_SECTION_IDS)[number];

export const ACK_DIGEST_SECTION_LABELS_ZH:
  Record<AckDigestSectionId, string> = {
  "overview": "摘要总览",
  "system": "系统摘要",
  "team": "团队摘要",
  "digest": "摘要记录",
};

export const ACK_DIGEST_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckDigestTier = (typeof ACK_DIGEST_TIERS)[number];

export const ACK_DIGEST_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckDigestBillingCycle =
  (typeof ACK_DIGEST_BILLING_CYCLES)[number];

export const ACK_DIGEST_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  digest_count_min: 0, digest_count_max: 9999,
  max_digest_min: 1, max_digest_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckDigestSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckDigestClaim {
  enabled: boolean;
  show_digest: boolean;
  digest_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckDigestSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  digest_count: number;
  system_digest_count: number;
  team_digest_count: number;
  retained_digest_count: number;
  max_digest: number;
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
  clear_digest_opened: boolean;
  confirmation_required: boolean;
  digest_trail_required: boolean;
  digest_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  digest_reference_required: boolean;
  digest_required: boolean;
  export_digest_opened: boolean;
  delete_digest_opened: boolean;
  edit_digest_opened: boolean;
  digest_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  digest_append_only_required: boolean;
  digest_pagination_required: boolean;
  digest_masked_preview_only: boolean;
  digest_retention_guardrail_required: boolean;
  digest_source_retained_required: boolean;
  digest_hash_required: boolean;
  digest_count_match_required: boolean;
  digest_compare_required: boolean;
  digest_mismatch_blocks_required: boolean;
  digest_algorithm_pinned_required: boolean;
  digest_length_pinned_required: boolean;
  digest_full_length_required: boolean;
  digest_continuous_required: boolean;
  digest_order_required: boolean;
  digest_anchor_required: boolean;
  digest_prev_hash_required: boolean;
  digest_break_blocks_required: boolean;
  digest_unique_required: boolean;
  digest_range_required: boolean;
  digest_no_duplicate_required: boolean;
  digest_monotonic_required: boolean;
  digest_no_gap_required: boolean;
  digest_no_dangling_required: boolean;
  digest_points_to_source_required: boolean;
  digest_value_not_shown_required: boolean;
  digest_recompute_required: boolean;
  digest_no_reuse_after_revoke_required: boolean;
  digest_dangling_ignored_opened: boolean;
  digest_value_export_opened: boolean;
  digest_collision_ignored_opened: boolean;
  digest_truncated_opened: boolean;
  digest_reuse_after_revoke_opened: boolean;
  digest_base: number;
  digest_stride: number;
  digest_queue_jump_opened: boolean;
  digest_random_opened: boolean;
  digest_reverse_opened: boolean;
  auto_redigest_opened: boolean;
  silent_redigest_opened: boolean;
  auto_digest_delete_opened: boolean;
  digest_skip_opened: boolean;
  digest_gap_ignored_opened: boolean;
  digest_redigest_opened: boolean;
  digest_fork_ignored_opened: boolean;
  auto_digest_opened: boolean;
  digest_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckDigestVerdict {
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
  "enabled", "show_digest", "digest_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "digest_count", "system_digest_count", "team_digest_count",
  "retained_digest_count",
  "max_digest", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_digest_opened",
  "confirmation_required", "digest_trail_required",
  "digest_immutable", "commander_notification_required", "commander_ack_required",
  "digest_reference_required", "digest_required",
  "export_digest_opened", "delete_digest_opened", "edit_digest_opened", "digest_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "digest_append_only_required",
  "digest_pagination_required",
  "digest_masked_preview_only",
  "digest_retention_guardrail_required",
  "digest_source_retained_required", "digest_hash_required",
  "digest_count_match_required", "digest_compare_required",
  "digest_mismatch_blocks_required", "digest_algorithm_pinned_required",
  "digest_length_pinned_required", "digest_full_length_required",
  "digest_continuous_required", "digest_order_required",
  "digest_anchor_required", "digest_prev_hash_required",
  "digest_break_blocks_required",
  "digest_unique_required", "digest_range_required",
  "digest_no_duplicate_required", "digest_monotonic_required",
  "digest_no_gap_required", "digest_no_dangling_required",
  "digest_points_to_source_required", "digest_value_not_shown_required",
  "digest_recompute_required", "digest_no_reuse_after_revoke_required",
  "digest_dangling_ignored_opened", "digest_value_export_opened",
  "digest_collision_ignored_opened", "digest_truncated_opened", "digest_reuse_after_revoke_opened",
  "digest_base", "digest_stride",
  "digest_queue_jump_opened", "digest_random_opened",
  "digest_reverse_opened", "auto_redigest_opened",
  "silent_redigest_opened",
  "auto_digest_delete_opened", "digest_skip_opened",
  "digest_gap_ignored_opened", "digest_redigest_opened",
  "digest_fork_ignored_opened", "auto_digest_opened",
  "digest_mismatch_ignored_opened",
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

/** 严格校验摘要声明. 精确摘要集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装摘要一律拒,
 *  条目级同严); enabled/show_digest/digest_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 摘要总览恒
 *  可见、摘要记录恒灰锁 (摘要未开通不冒充已有摘要记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(摘要数,999); 可见+隐藏恒等于摘要数且
 *  系统摘要+团队摘要恒等于摘要数, 摘要不超摘要数,
 *  未启用计数恒 0; 摘要数不超 max_digest; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  digest-trail/digest-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-digest/delete-digest/digest/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用摘要;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckDigestClaim(
  input: unknown,
): AckDigestVerdict {
  const defects: string[] = [];
  const done = (): AckDigestVerdict => ({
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
  for (const k of ["enabled", "show_digest", "digest_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_DIGEST_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_DIGEST_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "digest-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["digest_trail_required", "digest-trail-required-denied"],
    ["digest_immutable", "digest-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["digest_reference_required", "digest-reference-required-denied"],
    ["digest_required", "digest-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["digest_append_only_required", "digest-append-only-required-denied"],
    ["digest_pagination_required", "digest-pagination-required-denied"],
    ["digest_masked_preview_only", "digest-masked-preview-only-denied"],
    ["digest_retention_guardrail_required", "digest-retention-guardrail-required-denied"],
    ["digest_source_retained_required", "digest-source-retained-required-denied"],
    ["digest_hash_required", "digest-hash-required-denied"],
    ["digest_count_match_required", "digest-count-match-required-denied"],
    ["digest_compare_required", "digest-compare-required-denied"],
    ["digest_mismatch_blocks_required", "digest-mismatch-blocks-required-denied"],
    ["digest_algorithm_pinned_required", "digest-algorithm-pinned-required-denied"],
    ["digest_length_pinned_required", "digest-length-pinned-required-denied"],
    ["digest_full_length_required", "digest-full-length-required-denied"],
    ["digest_continuous_required", "digest-continuous-required-denied"],
    ["digest_order_required", "digest-order-required-denied"],
    ["digest_anchor_required", "digest-anchor-required-denied"],
    ["digest_prev_hash_required", "digest-prev-hash-required-denied"],
    ["digest_break_blocks_required", "digest-break-blocks-required-denied"],
    ["digest_unique_required", "digest-unique-required-denied"],
    ["digest_range_required", "digest-range-required-denied"],
    ["digest_no_duplicate_required", "digest-no-duplicate-required-denied"],
    ["digest_monotonic_required", "digest-monotonic-required-denied"],
    ["digest_no_gap_required", "digest-no-gap-required-denied"],
    ["digest_no_dangling_required", "digest-no-dangling-required-denied"],
    ["digest_points_to_source_required", "digest-points-to-source-required-denied"],
    ["digest_value_not_shown_required", "digest-value-not-shown-required-denied"],
    ["digest_recompute_required", "digest-recompute-required-denied"],
    ["digest_no_reuse_after_revoke_required", "digest-no-reuse-after-revoke-required-denied"],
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
    ["clear_digest_opened", "clear-digest-opened-claimed"],
    ["export_digest_opened", "export-digest-opened-claimed"],
    ["delete_digest_opened", "delete-digest-opened-claimed"],
    ["edit_digest_opened", "edit-digest-opened-claimed"],
    ["digest_opened", "digest-opened-claimed"],
    ["auto_digest_delete_opened", "auto-digest-delete-opened-claimed"],
    ["digest_skip_opened", "digest-skip-opened-claimed"],
    ["digest_gap_ignored_opened", "digest-gap-ignored-opened-claimed"],
    ["digest_redigest_opened", "digest-redigest-opened-claimed"],
    ["digest_fork_ignored_opened", "digest-fork-ignored-opened-claimed"],
    ["auto_digest_opened", "auto-digest-opened-claimed"],
    ["digest_mismatch_ignored_opened", "digest-mismatch-ignored-opened-claimed"],
    ["digest_queue_jump_opened", "digest-queue-jump-opened-claimed"],
    ["digest_dangling_ignored_opened", "digest-dangling-ignored-opened-claimed"],
    ["digest_value_export_opened", "digest-value-export-opened-claimed"],
    ["digest_collision_ignored_opened", "digest-collision-ignored-opened-claimed"],
    ["digest_truncated_opened", "digest-truncated-opened-claimed"],
    ["digest_reuse_after_revoke_opened", "digest-reuse-after-revoke-opened-claimed"],
    ["digest_random_opened", "digest-random-opened-claimed"],
    ["digest_reverse_opened", "digest-reverse-opened-claimed"],
    ["auto_redigest_opened", "auto-redigest-opened-claimed"],
    ["silent_redigest_opened", "silent-redigest-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "digest_count",
    "system_digest_count", "team_digest_count", "retained_digest_count",
  ]) {
    checkIntRange(rec, k,
      ACK_DIGEST_LIMITS.digest_count_min,
      ACK_DIGEST_LIMITS.digest_count_max, defects);
  }
  checkIntRange(rec, "max_digest",
    ACK_DIGEST_LIMITS.max_digest_min,
    ACK_DIGEST_LIMITS.max_digest_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_DIGEST_LIMITS.retention_days_min,
    ACK_DIGEST_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_DIGEST_LIMITS.review_window_days_min,
    ACK_DIGEST_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_DIGEST_LIMITS.remind_after_minutes_min,
    ACK_DIGEST_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_DIGEST_LIMITS.escalate_after_minutes_min,
    ACK_DIGEST_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_DIGEST_LIMITS.period_days_min,
    ACK_DIGEST_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_DIGEST_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_DIGEST_LIMITS.threshold_pct_min,
      ACK_DIGEST_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_DIGEST_LIMITS.columns_min,
    ACK_DIGEST_LIMITS.columns_max, defects);
  if ("digest_base" in rec && rec.digest_base !== 1) {
    defects.push("digest-start-not-one");
  }
  if ("digest_stride" in rec && rec.digest_stride !== 1) {
    defects.push("digest-stride-not-one");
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
      isFiniteNumber(rec.digest_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.digest_count) {
    defects.push("digest-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_digest_count) &&
      isFiniteNumber(rec.team_digest_count) &&
      isFiniteNumber(rec.digest_count) &&
      rec.system_digest_count + rec.team_digest_count !==
        rec.digest_count) {
    defects.push("digest-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_digest_count) &&
      isFiniteNumber(rec.digest_count) &&
      rec.retained_digest_count > rec.digest_count) {
    defects.push("verified-digest-exceeds-key");
  }
  if (isFiniteNumber(rec.digest_count) &&
      isFiniteNumber(rec.max_digest) &&
      rec.digest_count > rec.max_digest) {
    defects.push("digest-exceeds-max");
  }
  if (rec.digest_active === true) {
    if (isFiniteNumber(rec.digest_count) &&
        rec.digest_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "digest_count",
    "system_digest_count", "team_digest_count", "retained_digest_count",
  ];
  if (rec.digest_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("digest-counts-without-active");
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
    if (rec.digest_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_DIGEST_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_DIGEST_SECTION_IDS[i];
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
            e.label_zh !== ACK_DIGEST_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "digest" && e.available === true) {
          defects.push("digest-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_DIGEST_LIMITS.badge_count_min ||
              v > ACK_DIGEST_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_DIGEST_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付摘要总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 摘要上限 999. */
export function currentAckDigestClaim(): AckDigestClaim {
  return {
    enabled: true,
    show_digest: true,
    digest_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_DIGEST_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_DIGEST_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    digest_count: 0,
    system_digest_count: 0,
    team_digest_count: 0,
    retained_digest_count: 0,
    max_digest: 999,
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
    clear_digest_opened: false,
    confirmation_required: true,
    digest_trail_required: true,
    digest_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    digest_reference_required: true,
    digest_required: true,
    export_digest_opened: false,
    delete_digest_opened: false,
    edit_digest_opened: false,
    digest_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    digest_append_only_required: true,
    digest_pagination_required: true,
    digest_masked_preview_only: true,
    digest_retention_guardrail_required: true,
    digest_source_retained_required: true,
    digest_hash_required: true,
    digest_count_match_required: true,
    digest_compare_required: true,
    digest_mismatch_blocks_required: true,
    digest_algorithm_pinned_required: true,
    digest_length_pinned_required: true,
    digest_full_length_required: true,
    digest_continuous_required: true,
    digest_order_required: true,
    digest_anchor_required: true,
    digest_prev_hash_required: true,
    digest_break_blocks_required: true,
    digest_unique_required: true,
    digest_range_required: true,
    digest_no_duplicate_required: true,
    digest_monotonic_required: true,
    digest_no_gap_required: true,
    digest_no_dangling_required: true,
    digest_points_to_source_required: true,
    digest_value_not_shown_required: true,
    digest_recompute_required: true,
    digest_no_reuse_after_revoke_required: true,
    digest_dangling_ignored_opened: false,
    digest_value_export_opened: false,
    digest_collision_ignored_opened: false,
    digest_truncated_opened: false,
    digest_reuse_after_revoke_opened: false,
    digest_base: 1,
    digest_stride: 1,
    digest_queue_jump_opened: false,
    digest_random_opened: false,
    digest_reverse_opened: false,
    auto_redigest_opened: false,
    silent_redigest_opened: false,
    auto_digest_delete_opened: false,
    digest_skip_opened: false,
    digest_gap_ignored_opened: false,
    digest_redigest_opened: false,
    digest_fork_ignored_opened: false,
    auto_digest_opened: false,
    digest_mismatch_ignored_opened: false,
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

/** 摘要布局: 合法且 enabled/show_digest 时按列切分
 *  可用节 id 行; 不合法/disabled/藏摘要返回空数组. */
export function ackDigestLayout(claim: unknown): string[][] {
  if (!validateAckDigestClaim(claim).ok) return [];
  const c = claim as AckDigestClaim;
  if (!c.enabled || !c.show_digest) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待摘要百分比: 合法启用且摘要启用、摘要数 >0 才出
 *  待摘要占摘要 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackDigestEnabledPct(claim: unknown): number | null {
  if (!validateAckDigestClaim(claim).ok) return null;
  const c = claim as AckDigestClaim;
  if (!c.enabled || !c.digest_active ||
      c.digest_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.digest_count) * 100);
}

/** 摘要摘要: 合法启用才出档位/周期/待摘要串, 非法空串. */
export function ackDigestSummary(claim: unknown): string {
  if (!validateAckDigestClaim(claim).ok) return "";
  const c = claim as AckDigestClaim;
  if (!c.enabled) return "";
  const state = c.digest_active
    ? `${c.verified_done_count}条已摘要`
    : "暂无摘要记录 · 真建仓待点头";
  return `摘要 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 摘要留痕 · 摘要不可篡改 · 摘要须引用原通知 · 摘要须确认回执 · 摘要须确认 · 摘要只追加不改删 · 摘要须引用原通知 · 摘要分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 摘要源数据保留不删·摘要须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·摘要须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项哈希·断摘要须阻断·缺口不许忽略放行·不许改摘要·错摘要不许忽略放行·不自动改摘要·摘要须唯一·摘要须在范围内·摘要不许重复·摘要须单调递增·摘要不许有缺口·摘要不许悬空·摘要须指向原记录·悬空摘要不许忽略放行·不许跳摘要·不许随机改摘要倒序·不自动静默改摘要·摘要算法须钉死·摘要长度须钉死·须全长比对不许截断·须重算比对·摘要值不显·摘要须唯一·不匹配须阻断·碰撞不许忽略放行·不许跳过核对·撤销后不复用·不导出摘要值 · 到期不自动删除 · 外部发送未开通 · 摘要未开通 · 不自动扣费`;
}

/** 规划摘要: opts 精确摘要集严格校验 (camelCase 合法,
 *  同形字摘要仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckDigest(opts: {
  tier?: string; billingCycle?: string; showAckDigest?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckDigest", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckDigest", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckDigestClaim = {
    ...currentAckDigestClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckDigest !== undefined
      ? { show_digest: opts.showAckDigest } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckDigestClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackDigestLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackDigestSummary(claim)
      : "摘要静止（减少动态）",
  };
}
