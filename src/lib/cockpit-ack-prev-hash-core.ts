// Cockpit ack-prev-hash core — 回执前环哈希入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/前环哈希/清空前环哈希未开通).
// 与 ack-chain 分工: 那核管回执链条面,
// 本核管回执前环哈希面 (每环须引用前环哈希、创世环前环哈希须为零哈希、须重算比对、哈希值不显、缺失不许忽略放行、不许自引用) (前环哈希须连续不断、顺序不可乱、链首须钉锚点、每环须引用前环哈希、断链须阻断、缺口不许忽略放行·不许重排前环哈希·分叉不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (前环哈希源数据保留不删·前环哈希须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、前环哈希只追加不改删、前环哈希须引用原通知、
// 前环哈希分页查看、仅掩码预览、保留护栏防误删对账证据、
// 前环哈希留痕、前环哈希不可篡改)
// (前环哈希总览、系统前环哈希、团队前环哈希与前环哈希记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_PREV_HASH_SECTION_IDS = [
  "overview", "system", "team", "prev-hash",
] as const;
export type AckPrevHashSectionId = (typeof ACK_PREV_HASH_SECTION_IDS)[number];

export const ACK_PREV_HASH_SECTION_LABELS_ZH:
  Record<AckPrevHashSectionId, string> = {
  "overview": "前环哈希总览",
  "system": "系统前环哈希",
  "team": "团队前环哈希",
  "prev-hash": "前环哈希记录",
};

export const ACK_PREV_HASH_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckPrevHashTier = (typeof ACK_PREV_HASH_TIERS)[number];

export const ACK_PREV_HASH_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckPrevHashBillingCycle =
  (typeof ACK_PREV_HASH_BILLING_CYCLES)[number];

export const ACK_PREV_HASH_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  prev_hash_count_min: 0, prev_hash_count_max: 9999,
  max_prev_hash_min: 1, max_prev_hash_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckPrevHashSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckPrevHashClaim {
  enabled: boolean;
  show_prev_hash: boolean;
  prev_hash_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckPrevHashSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  prev_hash_count: number;
  system_prev_hash_count: number;
  team_prev_hash_count: number;
  retained_prev_hash_count: number;
  max_prev_hash: number;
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
  clear_prev_hash_opened: boolean;
  confirmation_required: boolean;
  prev_hash_trail_required: boolean;
  prev_hash_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  prev_hash_reference_required: boolean;
  prev_hash_required: boolean;
  export_prev_hash_opened: boolean;
  delete_prev_hash_opened: boolean;
  edit_prev_hash_opened: boolean;
  prev_hash_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  prev_hash_append_only_required: boolean;
  prev_hash_pagination_required: boolean;
  prev_hash_masked_preview_only: boolean;
  prev_hash_retention_guardrail_required: boolean;
  prev_hash_source_retained_required: boolean;
  prev_hash_hash_required: boolean;
  prev_hash_count_match_required: boolean;
  prev_hash_compare_required: boolean;
  prev_hash_mismatch_blocks_required: boolean;
  prev_hash_algorithm_pinned_required: boolean;
  prev_hash_continuous_required: boolean;
  prev_hash_order_required: boolean;
  prev_hash_anchor_required: boolean;
  prev_hash_link_required: boolean;
  prev_hash_break_blocks_required: boolean;
  prev_hash_genesis_zero_required: boolean;
  prev_hash_recompute_required: boolean;
  prev_hash_value_not_shown_required: boolean;
  auto_prev_hash_delete_opened: boolean;
  prev_hash_skip_opened: boolean;
  prev_hash_gap_ignored_opened: boolean;
  prev_hash_reorder_opened: boolean;
  prev_hash_fork_ignored_opened: boolean;
  prev_hash_missing_ignored_opened: boolean;
  prev_hash_self_reference_opened: boolean;
  auto_prev_hash_opened: boolean;
  prev_hash_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckPrevHashVerdict {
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
  "enabled", "show_prev_hash", "prev_hash_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "prev_hash_count", "system_prev_hash_count", "team_prev_hash_count",
  "retained_prev_hash_count",
  "max_prev_hash", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_prev_hash_opened",
  "confirmation_required", "prev_hash_trail_required",
  "prev_hash_immutable", "commander_notification_required", "commander_ack_required",
  "prev_hash_reference_required", "prev_hash_required",
  "export_prev_hash_opened", "delete_prev_hash_opened", "edit_prev_hash_opened", "prev_hash_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "prev_hash_append_only_required",
  "prev_hash_pagination_required",
  "prev_hash_masked_preview_only",
  "prev_hash_retention_guardrail_required",
  "prev_hash_source_retained_required", "prev_hash_hash_required",
  "prev_hash_count_match_required", "prev_hash_compare_required",
  "prev_hash_mismatch_blocks_required", "prev_hash_algorithm_pinned_required",
  "prev_hash_continuous_required", "prev_hash_order_required",
  "prev_hash_anchor_required", "prev_hash_link_required",
  "prev_hash_break_blocks_required",
  "prev_hash_genesis_zero_required", "prev_hash_recompute_required",
  "prev_hash_value_not_shown_required",
  "auto_prev_hash_delete_opened", "prev_hash_skip_opened",
  "prev_hash_gap_ignored_opened", "prev_hash_reorder_opened",
  "prev_hash_fork_ignored_opened", "auto_prev_hash_opened",
  "prev_hash_missing_ignored_opened", "prev_hash_self_reference_opened",
  "prev_hash_mismatch_ignored_opened",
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

/** 严格校验前环哈希声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_prev_hash/prev_hash_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 前环哈希总览恒
 *  可见、前环哈希记录恒灰锁 (前环哈希未开通不冒充已有前环哈希记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(前环哈希数,999); 可见+隐藏恒等于前环哈希数且
 *  系统前环哈希+团队前环哈希恒等于前环哈希数, 前环哈希不超前环哈希数,
 *  未启用计数恒 0; 前环哈希数不超 max_prev_hash; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  prev_hash-trail/prev_hash-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-prev_hash/delete-prev_hash/prev_hash/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用前环哈希;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckPrevHashClaim(
  input: unknown,
): AckPrevHashVerdict {
  const defects: string[] = [];
  const done = (): AckPrevHashVerdict => ({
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
  for (const k of ["enabled", "show_prev_hash", "prev_hash_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_PREV_HASH_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_PREV_HASH_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "prev_hash-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["prev_hash_trail_required", "prev_hash-trail-required-denied"],
    ["prev_hash_immutable", "prev_hash-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["prev_hash_reference_required", "prev_hash-reference-required-denied"],
    ["prev_hash_required", "prev_hash-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["prev_hash_append_only_required", "prev_hash-append-only-required-denied"],
    ["prev_hash_pagination_required", "prev_hash-pagination-required-denied"],
    ["prev_hash_masked_preview_only", "prev_hash-masked-preview-only-denied"],
    ["prev_hash_retention_guardrail_required", "prev_hash-retention-guardrail-required-denied"],
    ["prev_hash_source_retained_required", "prev_hash-source-retained-required-denied"],
    ["prev_hash_hash_required", "prev_hash-hash-required-denied"],
    ["prev_hash_count_match_required", "prev_hash-count-match-required-denied"],
    ["prev_hash_compare_required", "prev_hash-compare-required-denied"],
    ["prev_hash_mismatch_blocks_required", "prev_hash-mismatch-blocks-required-denied"],
    ["prev_hash_algorithm_pinned_required", "prev_hash-algorithm-pinned-required-denied"],
    ["prev_hash_continuous_required", "prev_hash-continuous-required-denied"],
    ["prev_hash_order_required", "prev_hash-order-required-denied"],
    ["prev_hash_anchor_required", "prev_hash-anchor-required-denied"],
    ["prev_hash_link_required", "prev-hash-link-required-denied"],
    ["prev_hash_break_blocks_required", "prev_hash-break-blocks-required-denied"],
    ["prev_hash_genesis_zero_required", "prev_hash-genesis-zero-required-denied"],
    ["prev_hash_recompute_required", "prev_hash-recompute-required-denied"],
    ["prev_hash_value_not_shown_required", "prev_hash-value-not-shown-required-denied"],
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
    ["clear_prev_hash_opened", "clear-prev_hash-opened-claimed"],
    ["export_prev_hash_opened", "export-prev_hash-opened-claimed"],
    ["delete_prev_hash_opened", "delete-prev_hash-opened-claimed"],
    ["edit_prev_hash_opened", "edit-prev_hash-opened-claimed"],
    ["prev_hash_opened", "prev_hash-opened-claimed"],
    ["auto_prev_hash_delete_opened", "auto-prev_hash-delete-opened-claimed"],
    ["prev_hash_skip_opened", "prev_hash-skip-opened-claimed"],
    ["prev_hash_gap_ignored_opened", "prev_hash-gap-ignored-opened-claimed"],
    ["prev_hash_reorder_opened", "prev_hash-reorder-opened-claimed"],
    ["prev_hash_fork_ignored_opened", "prev_hash-fork-ignored-opened-claimed"],
    ["auto_prev_hash_opened", "auto-prev_hash-opened-claimed"],
    ["prev_hash_missing_ignored_opened", "prev_hash-missing-ignored-opened-claimed"],
    ["prev_hash_self_reference_opened", "prev_hash-self-reference-opened-claimed"],
    ["prev_hash_mismatch_ignored_opened", "prev_hash-mismatch-ignored-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "prev_hash_count",
    "system_prev_hash_count", "team_prev_hash_count", "retained_prev_hash_count",
  ]) {
    checkIntRange(rec, k,
      ACK_PREV_HASH_LIMITS.prev_hash_count_min,
      ACK_PREV_HASH_LIMITS.prev_hash_count_max, defects);
  }
  checkIntRange(rec, "max_prev_hash",
    ACK_PREV_HASH_LIMITS.max_prev_hash_min,
    ACK_PREV_HASH_LIMITS.max_prev_hash_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_PREV_HASH_LIMITS.retention_days_min,
    ACK_PREV_HASH_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_PREV_HASH_LIMITS.review_window_days_min,
    ACK_PREV_HASH_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_PREV_HASH_LIMITS.remind_after_minutes_min,
    ACK_PREV_HASH_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_PREV_HASH_LIMITS.escalate_after_minutes_min,
    ACK_PREV_HASH_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_PREV_HASH_LIMITS.period_days_min,
    ACK_PREV_HASH_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_PREV_HASH_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_PREV_HASH_LIMITS.threshold_pct_min,
      ACK_PREV_HASH_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_PREV_HASH_LIMITS.columns_min,
    ACK_PREV_HASH_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.prev_hash_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.prev_hash_count) {
    defects.push("prev_hash-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_prev_hash_count) &&
      isFiniteNumber(rec.team_prev_hash_count) &&
      isFiniteNumber(rec.prev_hash_count) &&
      rec.system_prev_hash_count + rec.team_prev_hash_count !==
        rec.prev_hash_count) {
    defects.push("prev_hash-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_prev_hash_count) &&
      isFiniteNumber(rec.prev_hash_count) &&
      rec.retained_prev_hash_count > rec.prev_hash_count) {
    defects.push("verified-prev_hash-exceeds-prev_hash");
  }
  if (isFiniteNumber(rec.prev_hash_count) &&
      isFiniteNumber(rec.max_prev_hash) &&
      rec.prev_hash_count > rec.max_prev_hash) {
    defects.push("prev_hash-exceeds-max");
  }
  if (rec.prev_hash_active === true) {
    if (isFiniteNumber(rec.prev_hash_count) &&
        rec.prev_hash_count === 0) {
      defects.push("active-without-prev_hash");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "prev_hash_count",
    "system_prev_hash_count", "team_prev_hash_count", "retained_prev_hash_count",
  ];
  if (rec.prev_hash_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("prev_hash-counts-without-active");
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
    if (rec.prev_hash_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_PREV_HASH_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_PREV_HASH_SECTION_IDS[i];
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
            e.label_zh !== ACK_PREV_HASH_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "prev-hash" && e.available === true) {
          defects.push("prev_hash-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_PREV_HASH_LIMITS.badge_count_min ||
              v > ACK_PREV_HASH_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_PREV_HASH_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付前环哈希总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 前环哈希上限 999. */
export function currentAckPrevHashClaim(): AckPrevHashClaim {
  return {
    enabled: true,
    show_prev_hash: true,
    prev_hash_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_PREV_HASH_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_PREV_HASH_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    prev_hash_count: 0,
    system_prev_hash_count: 0,
    team_prev_hash_count: 0,
    retained_prev_hash_count: 0,
    max_prev_hash: 999,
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
    clear_prev_hash_opened: false,
    confirmation_required: true,
    prev_hash_trail_required: true,
    prev_hash_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    prev_hash_reference_required: true,
    prev_hash_required: true,
    export_prev_hash_opened: false,
    delete_prev_hash_opened: false,
    edit_prev_hash_opened: false,
    prev_hash_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    prev_hash_append_only_required: true,
    prev_hash_pagination_required: true,
    prev_hash_masked_preview_only: true,
    prev_hash_retention_guardrail_required: true,
    prev_hash_source_retained_required: true,
    prev_hash_hash_required: true,
    prev_hash_count_match_required: true,
    prev_hash_compare_required: true,
    prev_hash_mismatch_blocks_required: true,
    prev_hash_algorithm_pinned_required: true,
    prev_hash_continuous_required: true,
    prev_hash_order_required: true,
    prev_hash_anchor_required: true,
    prev_hash_link_required: true,
    prev_hash_break_blocks_required: true,
    prev_hash_genesis_zero_required: true,
    prev_hash_recompute_required: true,
    prev_hash_value_not_shown_required: true,
    auto_prev_hash_delete_opened: false,
    prev_hash_skip_opened: false,
    prev_hash_gap_ignored_opened: false,
    prev_hash_reorder_opened: false,
    prev_hash_fork_ignored_opened: false,
    auto_prev_hash_opened: false,
    prev_hash_missing_ignored_opened: false,
    prev_hash_self_reference_opened: false,
    prev_hash_mismatch_ignored_opened: false,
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

/** 前环哈希布局: 合法且 enabled/show_prev_hash 时按列切分
 *  可用节 id 行; 不合法/disabled/藏前环哈希返回空数组. */
export function ackPrevHashLayout(claim: unknown): string[][] {
  if (!validateAckPrevHashClaim(claim).ok) return [];
  const c = claim as AckPrevHashClaim;
  if (!c.enabled || !c.show_prev_hash) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待前环哈希百分比: 合法启用且前环哈希启用、前环哈希数 >0 才出
 *  待前环哈希占前环哈希 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackPrevHashEnabledPct(claim: unknown): number | null {
  if (!validateAckPrevHashClaim(claim).ok) return null;
  const c = claim as AckPrevHashClaim;
  if (!c.enabled || !c.prev_hash_active ||
      c.prev_hash_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.prev_hash_count) * 100);
}

/** 前环哈希摘要: 合法启用才出档位/周期/待前环哈希串, 非法空串. */
export function ackPrevHashSummary(claim: unknown): string {
  if (!validateAckPrevHashClaim(claim).ok) return "";
  const c = claim as AckPrevHashClaim;
  if (!c.enabled) return "";
  const state = c.prev_hash_active
    ? `${c.verified_done_count}条已前环哈希`
    : "暂无前环哈希记录 · 真建仓待点头";
  return `前环哈希 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 前环哈希留痕 · 前环哈希不可篡改 · 前环哈希须引用原通知 · 前环哈希须确认回执 · 前环哈希须确认 · 前环哈希只追加不改删 · 前环哈希须引用原通知 · 前环哈希分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 前环哈希源数据保留不删·前环哈希须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·前环哈希须连续不断·顺序不可乱·链首须钉锚点·每环须引用前环哈希·断链须阻断·缺口不许忽略放行·不许重排前环哈希·分叉不许忽略放行·创世环前环哈希须为零哈希·须重算比对·哈希值不显·缺失不许忽略放行·不许自引用·不自动建前环哈希 · 到期不自动删除 · 外部发送未开通 · 前环哈希未开通 · 不自动扣费`;
}

/** 规划前环哈希: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckPrevHash(opts: {
  tier?: string; billingCycle?: string; showAckPrevHash?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckPrevHash", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckPrevHash", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckPrevHashClaim = {
    ...currentAckPrevHashClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckPrevHash !== undefined
      ? { show_prev_hash: opts.showAckPrevHash } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckPrevHashClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackPrevHashLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackPrevHashSummary(claim)
      : "前环哈希静止（减少动态）",
  };
}
