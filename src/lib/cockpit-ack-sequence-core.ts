// Cockpit ack-sequence core — 回执序号入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/序号/清空序号未开通).
// 与 ack-chain 分工: 那核管回执链条面,
// 本核管回执序号面 (序号须从1起、连续不断号、唯一不重号、单调递增、撤销后不复用、步长恒1、不许跳号/重编号/自动静默重排) (序号须连续不断、顺序不可乱、首号须钉锚点、每号须引用前号哈希、断号须阻断、缺口不许忽略放行·不许重排序号·重号不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (序号源数据保留不删·序号须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、序号只追加不改删、序号须引用原通知、
// 序号分页查看、仅掩码预览、保留护栏防误删对账证据、
// 序号留痕、序号不可篡改)
// (序号总览、系统序号、团队序号与序号记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_SEQUENCE_SECTION_IDS = [
  "overview", "system", "team", "sequence",
] as const;
export type AckSequenceSectionId = (typeof ACK_SEQUENCE_SECTION_IDS)[number];

export const ACK_SEQUENCE_SECTION_LABELS_ZH:
  Record<AckSequenceSectionId, string> = {
  "overview": "序号总览",
  "system": "系统序号",
  "team": "团队序号",
  "sequence": "序号记录",
};

export const ACK_SEQUENCE_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckSequenceTier = (typeof ACK_SEQUENCE_TIERS)[number];

export const ACK_SEQUENCE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckSequenceBillingCycle =
  (typeof ACK_SEQUENCE_BILLING_CYCLES)[number];

export const ACK_SEQUENCE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  sequence_count_min: 0, sequence_count_max: 9999,
  max_sequence_min: 1, max_sequence_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckSequenceSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckSequenceClaim {
  enabled: boolean;
  show_sequence: boolean;
  sequence_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckSequenceSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  sequence_count: number;
  system_sequence_count: number;
  team_sequence_count: number;
  retained_sequence_count: number;
  max_sequence: number;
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
  clear_sequence_opened: boolean;
  confirmation_required: boolean;
  sequence_trail_required: boolean;
  sequence_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  sequence_reference_required: boolean;
  sequence_required: boolean;
  export_sequence_opened: boolean;
  delete_sequence_opened: boolean;
  edit_sequence_opened: boolean;
  sequence_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  sequence_append_only_required: boolean;
  sequence_pagination_required: boolean;
  sequence_masked_preview_only: boolean;
  sequence_retention_guardrail_required: boolean;
  sequence_source_retained_required: boolean;
  sequence_hash_required: boolean;
  sequence_count_match_required: boolean;
  sequence_compare_required: boolean;
  sequence_mismatch_blocks_required: boolean;
  sequence_algorithm_pinned_required: boolean;
  sequence_continuous_required: boolean;
  sequence_order_required: boolean;
  sequence_anchor_required: boolean;
  sequence_prev_hash_required: boolean;
  sequence_break_blocks_required: boolean;
  sequence_start_at_one_required: boolean;
  sequence_contiguous_required: boolean;
  sequence_unique_required: boolean;
  sequence_monotonic_required: boolean;
  sequence_no_reuse_required: boolean;
  sequence_start: number;
  sequence_step: number;
  sequence_gap_allowed_opened: boolean;
  sequence_duplicate_allowed_opened: boolean;
  sequence_reuse_opened: boolean;
  auto_renumber_opened: boolean;
  silent_renumber_opened: boolean;
  auto_sequence_delete_opened: boolean;
  sequence_skip_opened: boolean;
  sequence_gap_ignored_opened: boolean;
  sequence_reorder_opened: boolean;
  sequence_fork_ignored_opened: boolean;
  auto_sequence_opened: boolean;
  sequence_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckSequenceVerdict {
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
  "enabled", "show_sequence", "sequence_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "sequence_count", "system_sequence_count", "team_sequence_count",
  "retained_sequence_count",
  "max_sequence", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_sequence_opened",
  "confirmation_required", "sequence_trail_required",
  "sequence_immutable", "commander_notification_required", "commander_ack_required",
  "sequence_reference_required", "sequence_required",
  "export_sequence_opened", "delete_sequence_opened", "edit_sequence_opened", "sequence_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "sequence_append_only_required",
  "sequence_pagination_required",
  "sequence_masked_preview_only",
  "sequence_retention_guardrail_required",
  "sequence_source_retained_required", "sequence_hash_required",
  "sequence_count_match_required", "sequence_compare_required",
  "sequence_mismatch_blocks_required", "sequence_algorithm_pinned_required",
  "sequence_continuous_required", "sequence_order_required",
  "sequence_anchor_required", "sequence_prev_hash_required",
  "sequence_break_blocks_required",
  "sequence_start_at_one_required", "sequence_contiguous_required",
  "sequence_unique_required", "sequence_monotonic_required",
  "sequence_no_reuse_required", "sequence_start", "sequence_step",
  "sequence_gap_allowed_opened", "sequence_duplicate_allowed_opened",
  "sequence_reuse_opened", "auto_renumber_opened",
  "silent_renumber_opened",
  "auto_sequence_delete_opened", "sequence_skip_opened",
  "sequence_gap_ignored_opened", "sequence_reorder_opened",
  "sequence_fork_ignored_opened", "auto_sequence_opened",
  "sequence_mismatch_ignored_opened",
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

/** 严格校验序号声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_sequence/sequence_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 序号总览恒
 *  可见、序号记录恒灰锁 (序号未开通不冒充已有序号记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(序号数,999); 可见+隐藏恒等于序号数且
 *  系统序号+团队序号恒等于序号数, 序号不超序号数,
 *  未启用计数恒 0; 序号数不超 max_sequence; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  sequence-trail/sequence-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-sequence/delete-sequence/sequence/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用序号;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckSequenceClaim(
  input: unknown,
): AckSequenceVerdict {
  const defects: string[] = [];
  const done = (): AckSequenceVerdict => ({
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
  for (const k of ["enabled", "show_sequence", "sequence_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_SEQUENCE_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_SEQUENCE_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "sequence-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["sequence_trail_required", "sequence-trail-required-denied"],
    ["sequence_immutable", "sequence-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["sequence_reference_required", "sequence-reference-required-denied"],
    ["sequence_required", "sequence-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["sequence_append_only_required", "sequence-append-only-required-denied"],
    ["sequence_pagination_required", "sequence-pagination-required-denied"],
    ["sequence_masked_preview_only", "sequence-masked-preview-only-denied"],
    ["sequence_retention_guardrail_required", "sequence-retention-guardrail-required-denied"],
    ["sequence_source_retained_required", "sequence-source-retained-required-denied"],
    ["sequence_hash_required", "sequence-hash-required-denied"],
    ["sequence_count_match_required", "sequence-count-match-required-denied"],
    ["sequence_compare_required", "sequence-compare-required-denied"],
    ["sequence_mismatch_blocks_required", "sequence-mismatch-blocks-required-denied"],
    ["sequence_algorithm_pinned_required", "sequence-algorithm-pinned-required-denied"],
    ["sequence_continuous_required", "sequence-continuous-required-denied"],
    ["sequence_order_required", "sequence-order-required-denied"],
    ["sequence_anchor_required", "sequence-anchor-required-denied"],
    ["sequence_prev_hash_required", "sequence-prev-hash-required-denied"],
    ["sequence_break_blocks_required", "sequence-break-blocks-required-denied"],
    ["sequence_start_at_one_required", "sequence-start-at-one-required-denied"],
    ["sequence_contiguous_required", "sequence-contiguous-required-denied"],
    ["sequence_unique_required", "sequence-unique-required-denied"],
    ["sequence_monotonic_required", "sequence-monotonic-required-denied"],
    ["sequence_no_reuse_required", "sequence-no-reuse-required-denied"],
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
    ["clear_sequence_opened", "clear-sequence-opened-claimed"],
    ["export_sequence_opened", "export-sequence-opened-claimed"],
    ["delete_sequence_opened", "delete-sequence-opened-claimed"],
    ["edit_sequence_opened", "edit-sequence-opened-claimed"],
    ["sequence_opened", "sequence-opened-claimed"],
    ["auto_sequence_delete_opened", "auto-sequence-delete-opened-claimed"],
    ["sequence_skip_opened", "sequence-skip-opened-claimed"],
    ["sequence_gap_ignored_opened", "sequence-gap-ignored-opened-claimed"],
    ["sequence_reorder_opened", "sequence-reorder-opened-claimed"],
    ["sequence_fork_ignored_opened", "sequence-fork-ignored-opened-claimed"],
    ["auto_sequence_opened", "auto-sequence-opened-claimed"],
    ["sequence_mismatch_ignored_opened", "sequence-mismatch-ignored-opened-claimed"],
    ["sequence_gap_allowed_opened", "sequence-gap-allowed-opened-claimed"],
    ["sequence_duplicate_allowed_opened", "sequence-duplicate-allowed-opened-claimed"],
    ["sequence_reuse_opened", "sequence-reuse-opened-claimed"],
    ["auto_renumber_opened", "auto-renumber-opened-claimed"],
    ["silent_renumber_opened", "silent-renumber-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "sequence_count",
    "system_sequence_count", "team_sequence_count", "retained_sequence_count",
  ]) {
    checkIntRange(rec, k,
      ACK_SEQUENCE_LIMITS.sequence_count_min,
      ACK_SEQUENCE_LIMITS.sequence_count_max, defects);
  }
  checkIntRange(rec, "max_sequence",
    ACK_SEQUENCE_LIMITS.max_sequence_min,
    ACK_SEQUENCE_LIMITS.max_sequence_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_SEQUENCE_LIMITS.retention_days_min,
    ACK_SEQUENCE_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_SEQUENCE_LIMITS.review_window_days_min,
    ACK_SEQUENCE_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_SEQUENCE_LIMITS.remind_after_minutes_min,
    ACK_SEQUENCE_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_SEQUENCE_LIMITS.escalate_after_minutes_min,
    ACK_SEQUENCE_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_SEQUENCE_LIMITS.period_days_min,
    ACK_SEQUENCE_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_SEQUENCE_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_SEQUENCE_LIMITS.threshold_pct_min,
      ACK_SEQUENCE_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_SEQUENCE_LIMITS.columns_min,
    ACK_SEQUENCE_LIMITS.columns_max, defects);
  if ("sequence_start" in rec && rec.sequence_start !== 1) {
    defects.push("sequence-start-not-one");
  }
  if ("sequence_step" in rec && rec.sequence_step !== 1) {
    defects.push("sequence-step-not-one");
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
      isFiniteNumber(rec.sequence_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.sequence_count) {
    defects.push("sequence-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_sequence_count) &&
      isFiniteNumber(rec.team_sequence_count) &&
      isFiniteNumber(rec.sequence_count) &&
      rec.system_sequence_count + rec.team_sequence_count !==
        rec.sequence_count) {
    defects.push("sequence-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_sequence_count) &&
      isFiniteNumber(rec.sequence_count) &&
      rec.retained_sequence_count > rec.sequence_count) {
    defects.push("verified-sequence-exceeds-sequence");
  }
  if (isFiniteNumber(rec.sequence_count) &&
      isFiniteNumber(rec.max_sequence) &&
      rec.sequence_count > rec.max_sequence) {
    defects.push("sequence-exceeds-max");
  }
  if (rec.sequence_active === true) {
    if (isFiniteNumber(rec.sequence_count) &&
        rec.sequence_count === 0) {
      defects.push("active-without-sequence");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "sequence_count",
    "system_sequence_count", "team_sequence_count", "retained_sequence_count",
  ];
  if (rec.sequence_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("sequence-counts-without-active");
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
    if (rec.sequence_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_SEQUENCE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_SEQUENCE_SECTION_IDS[i];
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
            e.label_zh !== ACK_SEQUENCE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "sequence" && e.available === true) {
          defects.push("sequence-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_SEQUENCE_LIMITS.badge_count_min ||
              v > ACK_SEQUENCE_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_SEQUENCE_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付序号总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 序号上限 999. */
export function currentAckSequenceClaim(): AckSequenceClaim {
  return {
    enabled: true,
    show_sequence: true,
    sequence_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_SEQUENCE_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_SEQUENCE_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    sequence_count: 0,
    system_sequence_count: 0,
    team_sequence_count: 0,
    retained_sequence_count: 0,
    max_sequence: 999,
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
    clear_sequence_opened: false,
    confirmation_required: true,
    sequence_trail_required: true,
    sequence_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    sequence_reference_required: true,
    sequence_required: true,
    export_sequence_opened: false,
    delete_sequence_opened: false,
    edit_sequence_opened: false,
    sequence_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    sequence_append_only_required: true,
    sequence_pagination_required: true,
    sequence_masked_preview_only: true,
    sequence_retention_guardrail_required: true,
    sequence_source_retained_required: true,
    sequence_hash_required: true,
    sequence_count_match_required: true,
    sequence_compare_required: true,
    sequence_mismatch_blocks_required: true,
    sequence_algorithm_pinned_required: true,
    sequence_continuous_required: true,
    sequence_order_required: true,
    sequence_anchor_required: true,
    sequence_prev_hash_required: true,
    sequence_break_blocks_required: true,
    sequence_start_at_one_required: true,
    sequence_contiguous_required: true,
    sequence_unique_required: true,
    sequence_monotonic_required: true,
    sequence_no_reuse_required: true,
    sequence_start: 1,
    sequence_step: 1,
    sequence_gap_allowed_opened: false,
    sequence_duplicate_allowed_opened: false,
    sequence_reuse_opened: false,
    auto_renumber_opened: false,
    silent_renumber_opened: false,
    auto_sequence_delete_opened: false,
    sequence_skip_opened: false,
    sequence_gap_ignored_opened: false,
    sequence_reorder_opened: false,
    sequence_fork_ignored_opened: false,
    auto_sequence_opened: false,
    sequence_mismatch_ignored_opened: false,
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

/** 序号布局: 合法且 enabled/show_sequence 时按列切分
 *  可用节 id 行; 不合法/disabled/藏序号返回空数组. */
export function ackSequenceLayout(claim: unknown): string[][] {
  if (!validateAckSequenceClaim(claim).ok) return [];
  const c = claim as AckSequenceClaim;
  if (!c.enabled || !c.show_sequence) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待序号百分比: 合法启用且序号启用、序号数 >0 才出
 *  待序号占序号 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackSequenceEnabledPct(claim: unknown): number | null {
  if (!validateAckSequenceClaim(claim).ok) return null;
  const c = claim as AckSequenceClaim;
  if (!c.enabled || !c.sequence_active ||
      c.sequence_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.sequence_count) * 100);
}

/** 序号摘要: 合法启用才出档位/周期/待序号串, 非法空串. */
export function ackSequenceSummary(claim: unknown): string {
  if (!validateAckSequenceClaim(claim).ok) return "";
  const c = claim as AckSequenceClaim;
  if (!c.enabled) return "";
  const state = c.sequence_active
    ? `${c.verified_done_count}条已序号`
    : "暂无序号记录 · 真建仓待点头";
  return `序号 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 序号留痕 · 序号不可篡改 · 序号须引用原通知 · 序号须确认回执 · 序号须确认 · 序号只追加不改删 · 序号须引用原通知 · 序号分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 序号源数据保留不删·序号须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·序号须连续不断·顺序不可乱·首号须钉锚点·每号须引用前号哈希·断号须阻断·缺口不许忽略放行·不许重排序号·重号不许忽略放行·不自动编号·序号须从1起连续不断号·唯一不重号·单调递增步长恒1·撤销后不复用·不许跳号重编号·不自动静默重排 · 到期不自动删除 · 外部发送未开通 · 序号未开通 · 不自动扣费`;
}

/** 规划序号: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckSequence(opts: {
  tier?: string; billingCycle?: string; showAckSequence?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckSequence", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckSequence", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckSequenceClaim = {
    ...currentAckSequenceClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckSequence !== undefined
      ? { show_sequence: opts.showAckSequence } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckSequenceClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackSequenceLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackSequenceSummary(claim)
      : "序号静止（减少动态）",
  };
}
