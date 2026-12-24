// Cockpit ack-position core — 回执位置入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/位置/清空位置未开通).
// 与 ack-order/ack-sequence 分工: 那两核管回执排序/序号面,
// 本核管回执位置面 (位置须唯一、位置须在范围内、位置不许重复、位置须单调递增、位置不许有缺口、不许跳位/随机移位/倒序/自动静默移位) (位置须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项哈希、断位须阻断、缺口不许忽略放行·不许移位·错位不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (位置源数据保留不删·位置须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、位置只追加不改删、位置须引用原通知、
// 位置分页查看、仅掩码预览、保留护栏防误删对账证据、
// 位置留痕、位置不可篡改)
// (位置总览、系统位置、团队位置与位置记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_POSITION_SECTION_IDS = [
  "overview", "system", "team", "position",
] as const;
export type AckPositionSectionId = (typeof ACK_POSITION_SECTION_IDS)[number];

export const ACK_POSITION_SECTION_LABELS_ZH:
  Record<AckPositionSectionId, string> = {
  "overview": "位置总览",
  "system": "系统位置",
  "team": "团队位置",
  "position": "位置记录",
};

export const ACK_POSITION_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckPositionTier = (typeof ACK_POSITION_TIERS)[number];

export const ACK_POSITION_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckPositionBillingCycle =
  (typeof ACK_POSITION_BILLING_CYCLES)[number];

export const ACK_POSITION_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  position_count_min: 0, position_count_max: 9999,
  max_position_min: 1, max_position_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckPositionSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckPositionClaim {
  enabled: boolean;
  show_position: boolean;
  position_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckPositionSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  position_count: number;
  system_position_count: number;
  team_position_count: number;
  retained_position_count: number;
  max_position: number;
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
  clear_position_opened: boolean;
  confirmation_required: boolean;
  position_trail_required: boolean;
  position_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  position_reference_required: boolean;
  position_required: boolean;
  export_position_opened: boolean;
  delete_position_opened: boolean;
  edit_position_opened: boolean;
  position_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  position_append_only_required: boolean;
  position_pagination_required: boolean;
  position_masked_preview_only: boolean;
  position_retention_guardrail_required: boolean;
  position_source_retained_required: boolean;
  position_hash_required: boolean;
  position_count_match_required: boolean;
  position_compare_required: boolean;
  position_mismatch_blocks_required: boolean;
  position_algorithm_pinned_required: boolean;
  position_continuous_required: boolean;
  position_position_required: boolean;
  position_anchor_required: boolean;
  position_prev_hash_required: boolean;
  position_break_blocks_required: boolean;
  position_unique_required: boolean;
  position_range_required: boolean;
  position_no_duplicate_required: boolean;
  position_monotonic_required: boolean;
  position_no_gap_required: boolean;
  position_base: number;
  position_stride: number;
  position_queue_jump_opened: boolean;
  position_random_opened: boolean;
  position_reverse_opened: boolean;
  auto_reposition_opened: boolean;
  silent_reposition_opened: boolean;
  auto_position_delete_opened: boolean;
  position_skip_opened: boolean;
  position_gap_ignored_opened: boolean;
  position_reposition_opened: boolean;
  position_fork_ignored_opened: boolean;
  auto_position_opened: boolean;
  position_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckPositionVerdict {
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
  "enabled", "show_position", "position_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "position_count", "system_position_count", "team_position_count",
  "retained_position_count",
  "max_position", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_position_opened",
  "confirmation_required", "position_trail_required",
  "position_immutable", "commander_notification_required", "commander_ack_required",
  "position_reference_required", "position_required",
  "export_position_opened", "delete_position_opened", "edit_position_opened", "position_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "position_append_only_required",
  "position_pagination_required",
  "position_masked_preview_only",
  "position_retention_guardrail_required",
  "position_source_retained_required", "position_hash_required",
  "position_count_match_required", "position_compare_required",
  "position_mismatch_blocks_required", "position_algorithm_pinned_required",
  "position_continuous_required", "position_position_required",
  "position_anchor_required", "position_prev_hash_required",
  "position_break_blocks_required",
  "position_unique_required", "position_range_required",
  "position_no_duplicate_required", "position_monotonic_required",
  "position_no_gap_required", "position_base", "position_stride",
  "position_queue_jump_opened", "position_random_opened",
  "position_reverse_opened", "auto_reposition_opened",
  "silent_reposition_opened",
  "auto_position_delete_opened", "position_skip_opened",
  "position_gap_ignored_opened", "position_reposition_opened",
  "position_fork_ignored_opened", "auto_position_opened",
  "position_mismatch_ignored_opened",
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

/** 严格校验位置声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_position/position_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 位置总览恒
 *  可见、位置记录恒灰锁 (位置未开通不冒充已有位置记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(位置数,999); 可见+隐藏恒等于位置数且
 *  系统位置+团队位置恒等于位置数, 位置不超位置数,
 *  未启用计数恒 0; 位置数不超 max_position; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  position-trail/position-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-position/delete-position/position/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用位置;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckPositionClaim(
  input: unknown,
): AckPositionVerdict {
  const defects: string[] = [];
  const done = (): AckPositionVerdict => ({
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
  for (const k of ["enabled", "show_position", "position_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_POSITION_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_POSITION_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "position-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["position_trail_required", "position-trail-required-denied"],
    ["position_immutable", "position-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["position_reference_required", "position-reference-required-denied"],
    ["position_required", "position-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["position_append_only_required", "position-append-only-required-denied"],
    ["position_pagination_required", "position-pagination-required-denied"],
    ["position_masked_preview_only", "position-masked-preview-only-denied"],
    ["position_retention_guardrail_required", "position-retention-guardrail-required-denied"],
    ["position_source_retained_required", "position-source-retained-required-denied"],
    ["position_hash_required", "position-hash-required-denied"],
    ["position_count_match_required", "position-count-match-required-denied"],
    ["position_compare_required", "position-compare-required-denied"],
    ["position_mismatch_blocks_required", "position-mismatch-blocks-required-denied"],
    ["position_algorithm_pinned_required", "position-algorithm-pinned-required-denied"],
    ["position_continuous_required", "position-continuous-required-denied"],
    ["position_position_required", "position-position-required-denied"],
    ["position_anchor_required", "position-anchor-required-denied"],
    ["position_prev_hash_required", "position-prev-hash-required-denied"],
    ["position_break_blocks_required", "position-break-blocks-required-denied"],
    ["position_unique_required", "position-unique-required-denied"],
    ["position_range_required", "position-range-required-denied"],
    ["position_no_duplicate_required", "position-no-duplicate-required-denied"],
    ["position_monotonic_required", "position-monotonic-required-denied"],
    ["position_no_gap_required", "position-no-gap-required-denied"],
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
    ["clear_position_opened", "clear-position-opened-claimed"],
    ["export_position_opened", "export-position-opened-claimed"],
    ["delete_position_opened", "delete-position-opened-claimed"],
    ["edit_position_opened", "edit-position-opened-claimed"],
    ["position_opened", "position-opened-claimed"],
    ["auto_position_delete_opened", "auto-position-delete-opened-claimed"],
    ["position_skip_opened", "position-skip-opened-claimed"],
    ["position_gap_ignored_opened", "position-gap-ignored-opened-claimed"],
    ["position_reposition_opened", "position-reposition-opened-claimed"],
    ["position_fork_ignored_opened", "position-fork-ignored-opened-claimed"],
    ["auto_position_opened", "auto-position-opened-claimed"],
    ["position_mismatch_ignored_opened", "position-mismatch-ignored-opened-claimed"],
    ["position_queue_jump_opened", "position-queue-jump-opened-claimed"],
    ["position_random_opened", "position-random-opened-claimed"],
    ["position_reverse_opened", "position-reverse-opened-claimed"],
    ["auto_reposition_opened", "auto-reposition-opened-claimed"],
    ["silent_reposition_opened", "silent-reposition-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "position_count",
    "system_position_count", "team_position_count", "retained_position_count",
  ]) {
    checkIntRange(rec, k,
      ACK_POSITION_LIMITS.position_count_min,
      ACK_POSITION_LIMITS.position_count_max, defects);
  }
  checkIntRange(rec, "max_position",
    ACK_POSITION_LIMITS.max_position_min,
    ACK_POSITION_LIMITS.max_position_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_POSITION_LIMITS.retention_days_min,
    ACK_POSITION_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_POSITION_LIMITS.review_window_days_min,
    ACK_POSITION_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_POSITION_LIMITS.remind_after_minutes_min,
    ACK_POSITION_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_POSITION_LIMITS.escalate_after_minutes_min,
    ACK_POSITION_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_POSITION_LIMITS.period_days_min,
    ACK_POSITION_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_POSITION_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_POSITION_LIMITS.threshold_pct_min,
      ACK_POSITION_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_POSITION_LIMITS.columns_min,
    ACK_POSITION_LIMITS.columns_max, defects);
  if ("position_base" in rec && rec.position_base !== 1) {
    defects.push("position-start-not-one");
  }
  if ("position_stride" in rec && rec.position_stride !== 1) {
    defects.push("position-stride-not-one");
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
      isFiniteNumber(rec.position_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.position_count) {
    defects.push("position-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_position_count) &&
      isFiniteNumber(rec.team_position_count) &&
      isFiniteNumber(rec.position_count) &&
      rec.system_position_count + rec.team_position_count !==
        rec.position_count) {
    defects.push("position-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_position_count) &&
      isFiniteNumber(rec.position_count) &&
      rec.retained_position_count > rec.position_count) {
    defects.push("verified-position-exceeds-position");
  }
  if (isFiniteNumber(rec.position_count) &&
      isFiniteNumber(rec.max_position) &&
      rec.position_count > rec.max_position) {
    defects.push("position-exceeds-max");
  }
  if (rec.position_active === true) {
    if (isFiniteNumber(rec.position_count) &&
        rec.position_count === 0) {
      defects.push("active-without-position");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "position_count",
    "system_position_count", "team_position_count", "retained_position_count",
  ];
  if (rec.position_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("position-counts-without-active");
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
    if (rec.position_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_POSITION_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_POSITION_SECTION_IDS[i];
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
            e.label_zh !== ACK_POSITION_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "position" && e.available === true) {
          defects.push("position-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_POSITION_LIMITS.badge_count_min ||
              v > ACK_POSITION_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_POSITION_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付位置总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 位置上限 999. */
export function currentAckPositionClaim(): AckPositionClaim {
  return {
    enabled: true,
    show_position: true,
    position_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_POSITION_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_POSITION_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    position_count: 0,
    system_position_count: 0,
    team_position_count: 0,
    retained_position_count: 0,
    max_position: 999,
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
    clear_position_opened: false,
    confirmation_required: true,
    position_trail_required: true,
    position_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    position_reference_required: true,
    position_required: true,
    export_position_opened: false,
    delete_position_opened: false,
    edit_position_opened: false,
    position_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    position_append_only_required: true,
    position_pagination_required: true,
    position_masked_preview_only: true,
    position_retention_guardrail_required: true,
    position_source_retained_required: true,
    position_hash_required: true,
    position_count_match_required: true,
    position_compare_required: true,
    position_mismatch_blocks_required: true,
    position_algorithm_pinned_required: true,
    position_continuous_required: true,
    position_position_required: true,
    position_anchor_required: true,
    position_prev_hash_required: true,
    position_break_blocks_required: true,
    position_unique_required: true,
    position_range_required: true,
    position_no_duplicate_required: true,
    position_monotonic_required: true,
    position_no_gap_required: true,
    position_base: 1,
    position_stride: 1,
    position_queue_jump_opened: false,
    position_random_opened: false,
    position_reverse_opened: false,
    auto_reposition_opened: false,
    silent_reposition_opened: false,
    auto_position_delete_opened: false,
    position_skip_opened: false,
    position_gap_ignored_opened: false,
    position_reposition_opened: false,
    position_fork_ignored_opened: false,
    auto_position_opened: false,
    position_mismatch_ignored_opened: false,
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

/** 位置布局: 合法且 enabled/show_position 时按列切分
 *  可用节 id 行; 不合法/disabled/藏位置返回空数组. */
export function ackPositionLayout(claim: unknown): string[][] {
  if (!validateAckPositionClaim(claim).ok) return [];
  const c = claim as AckPositionClaim;
  if (!c.enabled || !c.show_position) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待位置百分比: 合法启用且位置启用、位置数 >0 才出
 *  待位置占位置 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackPositionEnabledPct(claim: unknown): number | null {
  if (!validateAckPositionClaim(claim).ok) return null;
  const c = claim as AckPositionClaim;
  if (!c.enabled || !c.position_active ||
      c.position_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.position_count) * 100);
}

/** 位置摘要: 合法启用才出档位/周期/待位置串, 非法空串. */
export function ackPositionSummary(claim: unknown): string {
  if (!validateAckPositionClaim(claim).ok) return "";
  const c = claim as AckPositionClaim;
  if (!c.enabled) return "";
  const state = c.position_active
    ? `${c.verified_done_count}条已位置`
    : "暂无位置记录 · 真建仓待点头";
  return `位置 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 位置留痕 · 位置不可篡改 · 位置须引用原通知 · 位置须确认回执 · 位置须确认 · 位置只追加不改删 · 位置须引用原通知 · 位置分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 位置源数据保留不删·位置须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·位置须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项哈希·断位须阻断·缺口不许忽略放行·不许移位·错位不许忽略放行·不自动移位·位置须唯一·位置须在范围内·位置不许重复·位置须单调递增·位置不许有缺口·不许跳位·不许随机移位倒序·不自动静默移位 · 到期不自动删除 · 外部发送未开通 · 位置未开通 · 不自动扣费`;
}

/** 规划位置: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckPosition(opts: {
  tier?: string; billingCycle?: string; showAckPosition?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckPosition", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckPosition", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckPositionClaim = {
    ...currentAckPositionClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckPosition !== undefined
      ? { show_position: opts.showAckPosition } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckPositionClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackPositionLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackPositionSummary(claim)
      : "位置静止（减少动态）",
  };
}
