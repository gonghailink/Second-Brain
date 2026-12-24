// Cockpit ack-key core — 回执键入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/键/清空键未开通).
// 与 ack-order/ack-sequence/ack-position 分工: 那三核管回执排序/序号/位置面,
// 本核管回执键面（键值不存不显、仅指纹掩码、撤销后不复用、不共享不导出键值）（键键须唯一、键须指向原记录、键不许悬空） (键须唯一、键须在范围内、键不许重复、键须单调递增、键不许有缺口·键不许悬空·键须指向原记录·悬空键不许忽略放行、不许跳键/随机改键/倒序/自动静默改键) (键须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项哈希、断键须阻断、缺口不许忽略放行·不许改键·错键不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (键源数据保留不删·键须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、键只追加不改删、键须引用原通知、
// 键分页查看、仅掩码预览、保留护栏防误删对账证据、
// 键留痕、键不可篡改)
// (键总览、系统键、团队键与键记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_KEY_SECTION_IDS = [
  "overview", "system", "team", "key",
] as const;
export type AckKeySectionId = (typeof ACK_KEY_SECTION_IDS)[number];

export const ACK_KEY_SECTION_LABELS_ZH:
  Record<AckKeySectionId, string> = {
  "overview": "键总览",
  "system": "系统键",
  "team": "团队键",
  "key": "键记录",
};

export const ACK_KEY_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckKeyTier = (typeof ACK_KEY_TIERS)[number];

export const ACK_KEY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckKeyBillingCycle =
  (typeof ACK_KEY_BILLING_CYCLES)[number];

export const ACK_KEY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  key_count_min: 0, key_count_max: 9999,
  max_key_min: 1, max_key_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckKeySectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckKeyClaim {
  enabled: boolean;
  show_key: boolean;
  key_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckKeySectionEntry[];
  verified_done_count: number;
  pending_count: number;
  key_count: number;
  system_key_count: number;
  team_key_count: number;
  retained_key_count: number;
  max_key: number;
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
  clear_key_opened: boolean;
  confirmation_required: boolean;
  key_trail_required: boolean;
  key_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  key_reference_required: boolean;
  key_required: boolean;
  export_key_opened: boolean;
  delete_key_opened: boolean;
  edit_key_opened: boolean;
  key_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  key_append_only_required: boolean;
  key_pagination_required: boolean;
  key_masked_preview_only: boolean;
  key_retention_guardrail_required: boolean;
  key_source_retained_required: boolean;
  key_hash_required: boolean;
  key_count_match_required: boolean;
  key_compare_required: boolean;
  key_mismatch_blocks_required: boolean;
  key_algorithm_pinned_required: boolean;
  key_continuous_required: boolean;
  key_order_required: boolean;
  key_anchor_required: boolean;
  key_prev_hash_required: boolean;
  key_break_blocks_required: boolean;
  key_unique_required: boolean;
  key_range_required: boolean;
  key_no_duplicate_required: boolean;
  key_monotonic_required: boolean;
  key_no_gap_required: boolean;
  key_no_dangling_required: boolean;
  key_points_to_source_required: boolean;
  key_value_not_shown_required: boolean;
  key_value_not_stored_required: boolean;
  key_no_reuse_after_revoke_required: boolean;
  key_dangling_ignored_opened: boolean;
  key_value_export_opened: boolean;
  key_shared_opened: boolean;
  key_reuse_after_revoke_opened: boolean;
  key_base: number;
  key_stride: number;
  key_queue_jump_opened: boolean;
  key_random_opened: boolean;
  key_reverse_opened: boolean;
  auto_rekey_opened: boolean;
  silent_rekey_opened: boolean;
  auto_key_delete_opened: boolean;
  key_skip_opened: boolean;
  key_gap_ignored_opened: boolean;
  key_rekey_opened: boolean;
  key_fork_ignored_opened: boolean;
  auto_key_opened: boolean;
  key_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckKeyVerdict {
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
  "enabled", "show_key", "key_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "key_count", "system_key_count", "team_key_count",
  "retained_key_count",
  "max_key", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_key_opened",
  "confirmation_required", "key_trail_required",
  "key_immutable", "commander_notification_required", "commander_ack_required",
  "key_reference_required", "key_required",
  "export_key_opened", "delete_key_opened", "edit_key_opened", "key_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "key_append_only_required",
  "key_pagination_required",
  "key_masked_preview_only",
  "key_retention_guardrail_required",
  "key_source_retained_required", "key_hash_required",
  "key_count_match_required", "key_compare_required",
  "key_mismatch_blocks_required", "key_algorithm_pinned_required",
  "key_continuous_required", "key_order_required",
  "key_anchor_required", "key_prev_hash_required",
  "key_break_blocks_required",
  "key_unique_required", "key_range_required",
  "key_no_duplicate_required", "key_monotonic_required",
  "key_no_gap_required", "key_no_dangling_required",
  "key_points_to_source_required", "key_value_not_shown_required",
  "key_value_not_stored_required", "key_no_reuse_after_revoke_required",
  "key_dangling_ignored_opened", "key_value_export_opened",
  "key_shared_opened", "key_reuse_after_revoke_opened",
  "key_base", "key_stride",
  "key_queue_jump_opened", "key_random_opened",
  "key_reverse_opened", "auto_rekey_opened",
  "silent_rekey_opened",
  "auto_key_delete_opened", "key_skip_opened",
  "key_gap_ignored_opened", "key_rekey_opened",
  "key_fork_ignored_opened", "auto_key_opened",
  "key_mismatch_ignored_opened",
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

/** 严格校验键声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_key/key_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 键总览恒
 *  可见、键记录恒灰锁 (键未开通不冒充已有键记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(键数,999); 可见+隐藏恒等于键数且
 *  系统键+团队键恒等于键数, 键不超键数,
 *  未启用计数恒 0; 键数不超 max_key; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  key-trail/key-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-key/delete-key/key/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用键;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckKeyClaim(
  input: unknown,
): AckKeyVerdict {
  const defects: string[] = [];
  const done = (): AckKeyVerdict => ({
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
  for (const k of ["enabled", "show_key", "key_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_KEY_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_KEY_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "key-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["key_trail_required", "key-trail-required-denied"],
    ["key_immutable", "key-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["key_reference_required", "key-reference-required-denied"],
    ["key_required", "key-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["key_append_only_required", "key-append-only-required-denied"],
    ["key_pagination_required", "key-pagination-required-denied"],
    ["key_masked_preview_only", "key-masked-preview-only-denied"],
    ["key_retention_guardrail_required", "key-retention-guardrail-required-denied"],
    ["key_source_retained_required", "key-source-retained-required-denied"],
    ["key_hash_required", "key-hash-required-denied"],
    ["key_count_match_required", "key-count-match-required-denied"],
    ["key_compare_required", "key-compare-required-denied"],
    ["key_mismatch_blocks_required", "key-mismatch-blocks-required-denied"],
    ["key_algorithm_pinned_required", "key-algorithm-pinned-required-denied"],
    ["key_continuous_required", "key-continuous-required-denied"],
    ["key_order_required", "key-order-required-denied"],
    ["key_anchor_required", "key-anchor-required-denied"],
    ["key_prev_hash_required", "key-prev-hash-required-denied"],
    ["key_break_blocks_required", "key-break-blocks-required-denied"],
    ["key_unique_required", "key-unique-required-denied"],
    ["key_range_required", "key-range-required-denied"],
    ["key_no_duplicate_required", "key-no-duplicate-required-denied"],
    ["key_monotonic_required", "key-monotonic-required-denied"],
    ["key_no_gap_required", "key-no-gap-required-denied"],
    ["key_no_dangling_required", "key-no-dangling-required-denied"],
    ["key_points_to_source_required", "key-points-to-source-required-denied"],
    ["key_value_not_shown_required", "key-value-not-shown-required-denied"],
    ["key_value_not_stored_required", "key-value-not-stored-required-denied"],
    ["key_no_reuse_after_revoke_required", "key-no-reuse-after-revoke-required-denied"],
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
    ["clear_key_opened", "clear-key-opened-claimed"],
    ["export_key_opened", "export-key-opened-claimed"],
    ["delete_key_opened", "delete-key-opened-claimed"],
    ["edit_key_opened", "edit-key-opened-claimed"],
    ["key_opened", "key-opened-claimed"],
    ["auto_key_delete_opened", "auto-key-delete-opened-claimed"],
    ["key_skip_opened", "key-skip-opened-claimed"],
    ["key_gap_ignored_opened", "key-gap-ignored-opened-claimed"],
    ["key_rekey_opened", "key-rekey-opened-claimed"],
    ["key_fork_ignored_opened", "key-fork-ignored-opened-claimed"],
    ["auto_key_opened", "auto-key-opened-claimed"],
    ["key_mismatch_ignored_opened", "key-mismatch-ignored-opened-claimed"],
    ["key_queue_jump_opened", "key-queue-jump-opened-claimed"],
    ["key_dangling_ignored_opened", "key-dangling-ignored-opened-claimed"],
    ["key_value_export_opened", "key-value-export-opened-claimed"],
    ["key_shared_opened", "key-shared-opened-claimed"],
    ["key_reuse_after_revoke_opened", "key-reuse-after-revoke-opened-claimed"],
    ["key_random_opened", "key-random-opened-claimed"],
    ["key_reverse_opened", "key-reverse-opened-claimed"],
    ["auto_rekey_opened", "auto-rekey-opened-claimed"],
    ["silent_rekey_opened", "silent-rekey-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "key_count",
    "system_key_count", "team_key_count", "retained_key_count",
  ]) {
    checkIntRange(rec, k,
      ACK_KEY_LIMITS.key_count_min,
      ACK_KEY_LIMITS.key_count_max, defects);
  }
  checkIntRange(rec, "max_key",
    ACK_KEY_LIMITS.max_key_min,
    ACK_KEY_LIMITS.max_key_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_KEY_LIMITS.retention_days_min,
    ACK_KEY_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_KEY_LIMITS.review_window_days_min,
    ACK_KEY_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_KEY_LIMITS.remind_after_minutes_min,
    ACK_KEY_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_KEY_LIMITS.escalate_after_minutes_min,
    ACK_KEY_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_KEY_LIMITS.period_days_min,
    ACK_KEY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_KEY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_KEY_LIMITS.threshold_pct_min,
      ACK_KEY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_KEY_LIMITS.columns_min,
    ACK_KEY_LIMITS.columns_max, defects);
  if ("key_base" in rec && rec.key_base !== 1) {
    defects.push("key-start-not-one");
  }
  if ("key_stride" in rec && rec.key_stride !== 1) {
    defects.push("key-stride-not-one");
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
      isFiniteNumber(rec.key_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.key_count) {
    defects.push("key-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_key_count) &&
      isFiniteNumber(rec.team_key_count) &&
      isFiniteNumber(rec.key_count) &&
      rec.system_key_count + rec.team_key_count !==
        rec.key_count) {
    defects.push("key-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_key_count) &&
      isFiniteNumber(rec.key_count) &&
      rec.retained_key_count > rec.key_count) {
    defects.push("verified-key-exceeds-key");
  }
  if (isFiniteNumber(rec.key_count) &&
      isFiniteNumber(rec.max_key) &&
      rec.key_count > rec.max_key) {
    defects.push("key-exceeds-max");
  }
  if (rec.key_active === true) {
    if (isFiniteNumber(rec.key_count) &&
        rec.key_count === 0) {
      defects.push("active-without-key");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "key_count",
    "system_key_count", "team_key_count", "retained_key_count",
  ];
  if (rec.key_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("key-counts-without-active");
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
    if (rec.key_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_KEY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_KEY_SECTION_IDS[i];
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
            e.label_zh !== ACK_KEY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "key" && e.available === true) {
          defects.push("key-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_KEY_LIMITS.badge_count_min ||
              v > ACK_KEY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_KEY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付键总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 键上限 999. */
export function currentAckKeyClaim(): AckKeyClaim {
  return {
    enabled: true,
    show_key: true,
    key_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_KEY_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_KEY_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    key_count: 0,
    system_key_count: 0,
    team_key_count: 0,
    retained_key_count: 0,
    max_key: 999,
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
    clear_key_opened: false,
    confirmation_required: true,
    key_trail_required: true,
    key_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    key_reference_required: true,
    key_required: true,
    export_key_opened: false,
    delete_key_opened: false,
    edit_key_opened: false,
    key_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    key_append_only_required: true,
    key_pagination_required: true,
    key_masked_preview_only: true,
    key_retention_guardrail_required: true,
    key_source_retained_required: true,
    key_hash_required: true,
    key_count_match_required: true,
    key_compare_required: true,
    key_mismatch_blocks_required: true,
    key_algorithm_pinned_required: true,
    key_continuous_required: true,
    key_order_required: true,
    key_anchor_required: true,
    key_prev_hash_required: true,
    key_break_blocks_required: true,
    key_unique_required: true,
    key_range_required: true,
    key_no_duplicate_required: true,
    key_monotonic_required: true,
    key_no_gap_required: true,
    key_no_dangling_required: true,
    key_points_to_source_required: true,
    key_value_not_shown_required: true,
    key_value_not_stored_required: true,
    key_no_reuse_after_revoke_required: true,
    key_dangling_ignored_opened: false,
    key_value_export_opened: false,
    key_shared_opened: false,
    key_reuse_after_revoke_opened: false,
    key_base: 1,
    key_stride: 1,
    key_queue_jump_opened: false,
    key_random_opened: false,
    key_reverse_opened: false,
    auto_rekey_opened: false,
    silent_rekey_opened: false,
    auto_key_delete_opened: false,
    key_skip_opened: false,
    key_gap_ignored_opened: false,
    key_rekey_opened: false,
    key_fork_ignored_opened: false,
    auto_key_opened: false,
    key_mismatch_ignored_opened: false,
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

/** 键布局: 合法且 enabled/show_key 时按列切分
 *  可用节 id 行; 不合法/disabled/藏键返回空数组. */
export function ackKeyLayout(claim: unknown): string[][] {
  if (!validateAckKeyClaim(claim).ok) return [];
  const c = claim as AckKeyClaim;
  if (!c.enabled || !c.show_key) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待键百分比: 合法启用且键启用、键数 >0 才出
 *  待键占键 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackKeyEnabledPct(claim: unknown): number | null {
  if (!validateAckKeyClaim(claim).ok) return null;
  const c = claim as AckKeyClaim;
  if (!c.enabled || !c.key_active ||
      c.key_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.key_count) * 100);
}

/** 键摘要: 合法启用才出档位/周期/待键串, 非法空串. */
export function ackKeySummary(claim: unknown): string {
  if (!validateAckKeyClaim(claim).ok) return "";
  const c = claim as AckKeyClaim;
  if (!c.enabled) return "";
  const state = c.key_active
    ? `${c.verified_done_count}条已键`
    : "暂无键记录 · 真建仓待点头";
  return `键 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 键留痕 · 键不可篡改 · 键须引用原通知 · 键须确认回执 · 键须确认 · 键只追加不改删 · 键须引用原通知 · 键分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 键源数据保留不删·键须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·键须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项哈希·断键须阻断·缺口不许忽略放行·不许改键·错键不许忽略放行·不自动改键·键须唯一·键须在范围内·键不许重复·键须单调递增·键不许有缺口·键不许悬空·键须指向原记录·悬空键不许忽略放行·不许跳键·不许随机改键倒序·不自动静默改键·键值不存不显仅指纹掩码·撤销后不复用·不共享不导出键值 · 到期不自动删除 · 外部发送未开通 · 键未开通 · 不自动扣费`;
}

/** 规划键: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckKey(opts: {
  tier?: string; billingCycle?: string; showAckKey?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckKey", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckKey", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckKeyClaim = {
    ...currentAckKeyClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckKey !== undefined
      ? { show_key: opts.showAckKey } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckKeyClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackKeyLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackKeySummary(claim)
      : "键静止（减少动态）",
  };
}
