// Cockpit ack-hash core — 回执哈希入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/哈希/清空哈希未开通).
// 与 ack-order/ack-sequence/ack-position 分工: 那三核管回执排序/序号/位置面,
// 本核管回执哈希本身（哈希算法须钉死、哈希长度须钉死、输入须规范化、哈希不是凭证不能单独鉴权、须全长比对不许截断、碰撞不许忽略放行、须重算比对、哈希值不显、哈希须唯一、不匹配须阻断、不许跳过核对、撤销后不复用、不导出哈希值）（哈希须唯一、哈希须指向原记录、哈希不许悬空） (哈希须唯一、哈希须在范围内、哈希不许重复、哈希须单调递增、哈希不许有缺口·哈希不许悬空·哈希须指向原记录·悬空哈希不许忽略放行、不许跳哈希/随机改哈希/倒序/自动静默改哈希) (哈希须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项哈希、断哈希须阻断、缺口不许忽略放行·不许改哈希·错哈希不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (哈希源数据保留不删·哈希须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、哈希只追加不改删、哈希须引用原通知、
// 哈希分页查看、仅掩码预览、保留护栏防误删对账证据、
// 哈希留痕、哈希不可篡改)
// (哈希总览、系统哈希、团队哈希与哈希记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_HASH_SECTION_IDS = [
  "overview", "system", "team", "hash",
] as const;
export type AckHashSectionId = (typeof ACK_HASH_SECTION_IDS)[number];

export const ACK_HASH_SECTION_LABELS_ZH:
  Record<AckHashSectionId, string> = {
  "overview": "哈希总览",
  "system": "系统哈希",
  "team": "团队哈希",
  "hash": "哈希记录",
};

export const ACK_HASH_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckHashTier = (typeof ACK_HASH_TIERS)[number];

export const ACK_HASH_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckHashBillingCycle =
  (typeof ACK_HASH_BILLING_CYCLES)[number];

export const ACK_HASH_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  hash_count_min: 0, hash_count_max: 9999,
  max_hash_min: 1, max_hash_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckHashSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckHashClaim {
  enabled: boolean;
  show_hash: boolean;
  hash_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckHashSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  hash_count: number;
  system_hash_count: number;
  team_hash_count: number;
  retained_hash_count: number;
  max_hash: number;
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
  clear_hash_opened: boolean;
  confirmation_required: boolean;
  hash_trail_required: boolean;
  hash_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  hash_reference_required: boolean;
  hash_required: boolean;
  export_hash_opened: boolean;
  delete_hash_opened: boolean;
  edit_hash_opened: boolean;
  hash_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  hash_append_only_required: boolean;
  hash_pagination_required: boolean;
  hash_masked_preview_only: boolean;
  hash_retention_guardrail_required: boolean;
  hash_source_retained_required: boolean;
  hash_check_required: boolean;
  hash_count_match_required: boolean;
  hash_compare_required: boolean;
  hash_mismatch_blocks_required: boolean;
  hash_algorithm_pinned_required: boolean;
  hash_length_pinned_required: boolean;
  hash_full_length_required: boolean;
  hash_continuous_required: boolean;
  hash_order_required: boolean;
  hash_anchor_required: boolean;
  hash_prev_hash_required: boolean;
  hash_break_blocks_required: boolean;
  hash_unique_required: boolean;
  hash_range_required: boolean;
  hash_no_duplicate_required: boolean;
  hash_monotonic_required: boolean;
  hash_no_gap_required: boolean;
  hash_no_dangling_required: boolean;
  hash_points_to_source_required: boolean;
  hash_value_not_shown_required: boolean;
  hash_recompute_required: boolean;
  hash_no_reuse_after_revoke_required: boolean;
  hash_input_canonical_required: boolean;
  hash_not_credential_required: boolean;
  hash_dangling_ignored_opened: boolean;
  hash_value_export_opened: boolean;
  hash_collision_ignored_opened: boolean;
  hash_truncated_opened: boolean;
  hash_as_credential_opened: boolean;
  hash_reuse_after_revoke_opened: boolean;
  hash_base: number;
  hash_stride: number;
  hash_queue_jump_opened: boolean;
  hash_random_opened: boolean;
  hash_reverse_opened: boolean;
  auto_rehash_opened: boolean;
  silent_rehash_opened: boolean;
  auto_hash_delete_opened: boolean;
  hash_skip_opened: boolean;
  hash_gap_ignored_opened: boolean;
  hash_rehash_opened: boolean;
  hash_fork_ignored_opened: boolean;
  auto_hash_opened: boolean;
  hash_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckHashVerdict {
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
  "enabled", "show_hash", "hash_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "hash_count", "system_hash_count", "team_hash_count",
  "retained_hash_count",
  "max_hash", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_hash_opened",
  "confirmation_required", "hash_trail_required",
  "hash_immutable", "commander_notification_required", "commander_ack_required",
  "hash_reference_required", "hash_required",
  "export_hash_opened", "delete_hash_opened", "edit_hash_opened", "hash_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "hash_append_only_required",
  "hash_pagination_required",
  "hash_masked_preview_only",
  "hash_retention_guardrail_required",
  "hash_source_retained_required", "hash_check_required",
  "hash_count_match_required", "hash_compare_required",
  "hash_mismatch_blocks_required", "hash_algorithm_pinned_required",
  "hash_length_pinned_required", "hash_full_length_required",
  "hash_continuous_required", "hash_order_required",
  "hash_anchor_required", "hash_prev_hash_required",
  "hash_break_blocks_required",
  "hash_unique_required", "hash_range_required",
  "hash_no_duplicate_required", "hash_monotonic_required",
  "hash_no_gap_required", "hash_no_dangling_required",
  "hash_points_to_source_required", "hash_value_not_shown_required",
  "hash_recompute_required", "hash_no_reuse_after_revoke_required",
  "hash_input_canonical_required", "hash_not_credential_required",
  "hash_as_credential_opened",
  "hash_dangling_ignored_opened", "hash_value_export_opened",
  "hash_collision_ignored_opened", "hash_truncated_opened", "hash_reuse_after_revoke_opened",
  "hash_base", "hash_stride",
  "hash_queue_jump_opened", "hash_random_opened",
  "hash_reverse_opened", "auto_rehash_opened",
  "silent_rehash_opened",
  "auto_hash_delete_opened", "hash_skip_opened",
  "hash_gap_ignored_opened", "hash_rehash_opened",
  "hash_fork_ignored_opened", "auto_hash_opened",
  "hash_mismatch_ignored_opened",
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

/** 严格校验哈希声明. 精确哈希集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装哈希一律拒,
 *  条目级同严); enabled/show_hash/hash_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 哈希总览恒
 *  可见、哈希记录恒灰锁 (哈希未开通不冒充已有哈希记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(哈希数,999); 可见+隐藏恒等于哈希数且
 *  系统哈希+团队哈希恒等于哈希数, 哈希不超哈希数,
 *  未启用计数恒 0; 哈希数不超 max_hash; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  hash-trail/hash-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-hash/delete-hash/hash/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用哈希;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckHashClaim(
  input: unknown,
): AckHashVerdict {
  const defects: string[] = [];
  const done = (): AckHashVerdict => ({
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
  for (const k of ["enabled", "show_hash", "hash_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_HASH_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_HASH_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "hash-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["hash_trail_required", "hash-trail-required-denied"],
    ["hash_immutable", "hash-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["hash_reference_required", "hash-reference-required-denied"],
    ["hash_required", "hash-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["hash_append_only_required", "hash-append-only-required-denied"],
    ["hash_pagination_required", "hash-pagination-required-denied"],
    ["hash_masked_preview_only", "hash-masked-preview-only-denied"],
    ["hash_retention_guardrail_required", "hash-retention-guardrail-required-denied"],
    ["hash_source_retained_required", "hash-source-retained-required-denied"],
    ["hash_check_required", "hash-check-required-denied"],
    ["hash_count_match_required", "hash-count-match-required-denied"],
    ["hash_compare_required", "hash-compare-required-denied"],
    ["hash_mismatch_blocks_required", "hash-mismatch-blocks-required-denied"],
    ["hash_algorithm_pinned_required", "hash-algorithm-pinned-required-denied"],
    ["hash_length_pinned_required", "hash-length-pinned-required-denied"],
    ["hash_full_length_required", "hash-full-length-required-denied"],
    ["hash_continuous_required", "hash-continuous-required-denied"],
    ["hash_order_required", "hash-order-required-denied"],
    ["hash_anchor_required", "hash-anchor-required-denied"],
    ["hash_prev_hash_required", "hash-prev-hash-required-denied"],
    ["hash_break_blocks_required", "hash-break-blocks-required-denied"],
    ["hash_unique_required", "hash-unique-required-denied"],
    ["hash_range_required", "hash-range-required-denied"],
    ["hash_no_duplicate_required", "hash-no-duplicate-required-denied"],
    ["hash_monotonic_required", "hash-monotonic-required-denied"],
    ["hash_no_gap_required", "hash-no-gap-required-denied"],
    ["hash_no_dangling_required", "hash-no-dangling-required-denied"],
    ["hash_points_to_source_required", "hash-points-to-source-required-denied"],
    ["hash_value_not_shown_required", "hash-value-not-shown-required-denied"],
    ["hash_recompute_required", "hash-recompute-required-denied"],
    ["hash_no_reuse_after_revoke_required", "hash-no-reuse-after-revoke-required-denied"],
    ["hash_input_canonical_required", "hash-input-canonical-required-denied"],
    ["hash_not_credential_required", "hash-not-credential-required-denied"],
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
    ["clear_hash_opened", "clear-hash-opened-claimed"],
    ["export_hash_opened", "export-hash-opened-claimed"],
    ["delete_hash_opened", "delete-hash-opened-claimed"],
    ["edit_hash_opened", "edit-hash-opened-claimed"],
    ["hash_opened", "hash-opened-claimed"],
    ["auto_hash_delete_opened", "auto-hash-delete-opened-claimed"],
    ["hash_skip_opened", "hash-skip-opened-claimed"],
    ["hash_gap_ignored_opened", "hash-gap-ignored-opened-claimed"],
    ["hash_rehash_opened", "hash-rehash-opened-claimed"],
    ["hash_fork_ignored_opened", "hash-fork-ignored-opened-claimed"],
    ["auto_hash_opened", "auto-hash-opened-claimed"],
    ["hash_mismatch_ignored_opened", "hash-mismatch-ignored-opened-claimed"],
    ["hash_queue_jump_opened", "hash-queue-jump-opened-claimed"],
    ["hash_dangling_ignored_opened", "hash-dangling-ignored-opened-claimed"],
    ["hash_value_export_opened", "hash-value-export-opened-claimed"],
    ["hash_collision_ignored_opened", "hash-collision-ignored-opened-claimed"],
    ["hash_truncated_opened", "hash-truncated-opened-claimed"],
    ["hash_as_credential_opened", "hash-as-credential-opened-claimed"],
    ["hash_reuse_after_revoke_opened", "hash-reuse-after-revoke-opened-claimed"],
    ["hash_random_opened", "hash-random-opened-claimed"],
    ["hash_reverse_opened", "hash-reverse-opened-claimed"],
    ["auto_rehash_opened", "auto-rehash-opened-claimed"],
    ["silent_rehash_opened", "silent-rehash-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "hash_count",
    "system_hash_count", "team_hash_count", "retained_hash_count",
  ]) {
    checkIntRange(rec, k,
      ACK_HASH_LIMITS.hash_count_min,
      ACK_HASH_LIMITS.hash_count_max, defects);
  }
  checkIntRange(rec, "max_hash",
    ACK_HASH_LIMITS.max_hash_min,
    ACK_HASH_LIMITS.max_hash_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_HASH_LIMITS.retention_days_min,
    ACK_HASH_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_HASH_LIMITS.review_window_days_min,
    ACK_HASH_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_HASH_LIMITS.remind_after_minutes_min,
    ACK_HASH_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_HASH_LIMITS.escalate_after_minutes_min,
    ACK_HASH_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_HASH_LIMITS.period_days_min,
    ACK_HASH_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_HASH_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_HASH_LIMITS.threshold_pct_min,
      ACK_HASH_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_HASH_LIMITS.columns_min,
    ACK_HASH_LIMITS.columns_max, defects);
  if ("hash_base" in rec && rec.hash_base !== 1) {
    defects.push("hash-start-not-one");
  }
  if ("hash_stride" in rec && rec.hash_stride !== 1) {
    defects.push("hash-stride-not-one");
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
      isFiniteNumber(rec.hash_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.hash_count) {
    defects.push("hash-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_hash_count) &&
      isFiniteNumber(rec.team_hash_count) &&
      isFiniteNumber(rec.hash_count) &&
      rec.system_hash_count + rec.team_hash_count !==
        rec.hash_count) {
    defects.push("hash-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_hash_count) &&
      isFiniteNumber(rec.hash_count) &&
      rec.retained_hash_count > rec.hash_count) {
    defects.push("verified-hash-exceeds-key");
  }
  if (isFiniteNumber(rec.hash_count) &&
      isFiniteNumber(rec.max_hash) &&
      rec.hash_count > rec.max_hash) {
    defects.push("hash-exceeds-max");
  }
  if (rec.hash_active === true) {
    if (isFiniteNumber(rec.hash_count) &&
        rec.hash_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "hash_count",
    "system_hash_count", "team_hash_count", "retained_hash_count",
  ];
  if (rec.hash_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("hash-counts-without-active");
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
    if (rec.hash_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_HASH_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_HASH_SECTION_IDS[i];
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
            e.label_zh !== ACK_HASH_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "hash" && e.available === true) {
          defects.push("hash-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_HASH_LIMITS.badge_count_min ||
              v > ACK_HASH_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_HASH_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付哈希总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 哈希上限 999. */
export function currentAckHashClaim(): AckHashClaim {
  return {
    enabled: true,
    show_hash: true,
    hash_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_HASH_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_HASH_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    hash_count: 0,
    system_hash_count: 0,
    team_hash_count: 0,
    retained_hash_count: 0,
    max_hash: 999,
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
    clear_hash_opened: false,
    confirmation_required: true,
    hash_trail_required: true,
    hash_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    hash_reference_required: true,
    hash_required: true,
    export_hash_opened: false,
    delete_hash_opened: false,
    edit_hash_opened: false,
    hash_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    hash_append_only_required: true,
    hash_pagination_required: true,
    hash_masked_preview_only: true,
    hash_retention_guardrail_required: true,
    hash_source_retained_required: true,
    hash_check_required: true,
    hash_count_match_required: true,
    hash_compare_required: true,
    hash_mismatch_blocks_required: true,
    hash_algorithm_pinned_required: true,
    hash_length_pinned_required: true,
    hash_full_length_required: true,
    hash_continuous_required: true,
    hash_order_required: true,
    hash_anchor_required: true,
    hash_prev_hash_required: true,
    hash_break_blocks_required: true,
    hash_unique_required: true,
    hash_range_required: true,
    hash_no_duplicate_required: true,
    hash_monotonic_required: true,
    hash_no_gap_required: true,
    hash_no_dangling_required: true,
    hash_points_to_source_required: true,
    hash_value_not_shown_required: true,
    hash_recompute_required: true,
    hash_no_reuse_after_revoke_required: true,
    hash_input_canonical_required: true,
    hash_not_credential_required: true,
    hash_dangling_ignored_opened: false,
    hash_value_export_opened: false,
    hash_collision_ignored_opened: false,
    hash_truncated_opened: false,
    hash_as_credential_opened: false,
    hash_reuse_after_revoke_opened: false,
    hash_base: 1,
    hash_stride: 1,
    hash_queue_jump_opened: false,
    hash_random_opened: false,
    hash_reverse_opened: false,
    auto_rehash_opened: false,
    silent_rehash_opened: false,
    auto_hash_delete_opened: false,
    hash_skip_opened: false,
    hash_gap_ignored_opened: false,
    hash_rehash_opened: false,
    hash_fork_ignored_opened: false,
    auto_hash_opened: false,
    hash_mismatch_ignored_opened: false,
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

/** 哈希布局: 合法且 enabled/show_hash 时按列切分
 *  可用节 id 行; 不合法/disabled/藏哈希返回空数组. */
export function ackHashLayout(claim: unknown): string[][] {
  if (!validateAckHashClaim(claim).ok) return [];
  const c = claim as AckHashClaim;
  if (!c.enabled || !c.show_hash) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待哈希百分比: 合法启用且哈希启用、哈希数 >0 才出
 *  待哈希占哈希 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackHashEnabledPct(claim: unknown): number | null {
  if (!validateAckHashClaim(claim).ok) return null;
  const c = claim as AckHashClaim;
  if (!c.enabled || !c.hash_active ||
      c.hash_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.hash_count) * 100);
}

/** 哈希摘要: 合法启用才出档位/周期/待哈希串, 非法空串. */
export function ackHashSummary(claim: unknown): string {
  if (!validateAckHashClaim(claim).ok) return "";
  const c = claim as AckHashClaim;
  if (!c.enabled) return "";
  const state = c.hash_active
    ? `${c.verified_done_count}条已哈希`
    : "暂无哈希记录 · 真建仓待点头";
  return `哈希 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 哈希留痕 · 哈希不可篡改 · 哈希须引用原通知 · 哈希须确认回执 · 哈希须确认 · 哈希只追加不改删 · 哈希须引用原通知 · 哈希分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 哈希源数据保留不删·哈希须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·哈希须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项哈希·断哈希须阻断·缺口不许忽略放行·不许改哈希·错哈希不许忽略放行·不自动改哈希·哈希须唯一·哈希须在范围内·哈希不许重复·哈希须单调递增·哈希不许有缺口·哈希不许悬空·哈希须指向原记录·悬空哈希不许忽略放行·不许跳哈希·不许随机改哈希倒序·不自动静默改哈希·哈希算法须钉死·哈希长度须钉死·须全长比对不许截断·须重算比对·哈希值不显·哈希须唯一·不匹配须阻断·碰撞不许忽略放行·不许跳过核对·撤销后不复用·不导出哈希值·输入须规范化·哈希不是凭证不能单独鉴权·不许冒充凭证 · 到期不自动删除 · 外部发送未开通 · 哈希未开通 · 不自动扣费`;
}

/** 规划哈希: opts 精确哈希集严格校验 (camelCase 合法,
 *  同形字哈希仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckHash(opts: {
  tier?: string; billingCycle?: string; showAckHash?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckHash", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckHash", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckHashClaim = {
    ...currentAckHashClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckHash !== undefined
      ? { show_hash: opts.showAckHash } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckHashClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackHashLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackHashSummary(claim)
      : "哈希静止（减少动态）",
  };
}
