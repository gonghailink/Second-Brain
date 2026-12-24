// Cockpit ack-order core — 回执排序入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/排序/清空排序未开通).
// 与 ack-sequence 分工: 那核管回执序号面,
// 本核管回执排序面 (排序须稳定全序、同刻钉死决胜规则、按时间升序、确定可复现、不许插队/随机/倒序/自动静默重排) (排序须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项哈希、断序须阻断、缺口不许忽略放行·不许重排排序·乱序不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (排序源数据保留不删·排序须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、排序只追加不改删、排序须引用原通知、
// 排序分页查看、仅掩码预览、保留护栏防误删对账证据、
// 排序留痕、排序不可篡改)
// (排序总览、系统排序、团队排序与排序记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_ORDER_SECTION_IDS = [
  "overview", "system", "team", "order",
] as const;
export type AckOrderSectionId = (typeof ACK_ORDER_SECTION_IDS)[number];

export const ACK_ORDER_SECTION_LABELS_ZH:
  Record<AckOrderSectionId, string> = {
  "overview": "排序总览",
  "system": "系统排序",
  "team": "团队排序",
  "order": "排序记录",
};

export const ACK_ORDER_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckOrderTier = (typeof ACK_ORDER_TIERS)[number];

export const ACK_ORDER_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckOrderBillingCycle =
  (typeof ACK_ORDER_BILLING_CYCLES)[number];

export const ACK_ORDER_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  order_count_min: 0, order_count_max: 9999,
  max_order_min: 1, max_order_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckOrderSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckOrderClaim {
  enabled: boolean;
  show_order: boolean;
  order_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckOrderSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  order_count: number;
  system_order_count: number;
  team_order_count: number;
  retained_order_count: number;
  max_order: number;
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
  clear_order_opened: boolean;
  confirmation_required: boolean;
  order_trail_required: boolean;
  order_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  order_reference_required: boolean;
  order_required: boolean;
  export_order_opened: boolean;
  delete_order_opened: boolean;
  edit_order_opened: boolean;
  order_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  order_append_only_required: boolean;
  order_pagination_required: boolean;
  order_masked_preview_only: boolean;
  order_retention_guardrail_required: boolean;
  order_source_retained_required: boolean;
  order_hash_required: boolean;
  order_count_match_required: boolean;
  order_compare_required: boolean;
  order_mismatch_blocks_required: boolean;
  order_algorithm_pinned_required: boolean;
  order_continuous_required: boolean;
  order_order_required: boolean;
  order_anchor_required: boolean;
  order_prev_hash_required: boolean;
  order_break_blocks_required: boolean;
  order_stable_required: boolean;
  order_total_required: boolean;
  order_tie_breaker_required: boolean;
  order_ascending_required: boolean;
  order_deterministic_required: boolean;
  order_base: number;
  order_stride: number;
  order_queue_jump_opened: boolean;
  order_random_opened: boolean;
  order_reverse_opened: boolean;
  auto_reorder_opened: boolean;
  silent_reorder_opened: boolean;
  auto_order_delete_opened: boolean;
  order_skip_opened: boolean;
  order_gap_ignored_opened: boolean;
  order_reorder_opened: boolean;
  order_fork_ignored_opened: boolean;
  auto_order_opened: boolean;
  order_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckOrderVerdict {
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
  "enabled", "show_order", "order_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "order_count", "system_order_count", "team_order_count",
  "retained_order_count",
  "max_order", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_order_opened",
  "confirmation_required", "order_trail_required",
  "order_immutable", "commander_notification_required", "commander_ack_required",
  "order_reference_required", "order_required",
  "export_order_opened", "delete_order_opened", "edit_order_opened", "order_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "order_append_only_required",
  "order_pagination_required",
  "order_masked_preview_only",
  "order_retention_guardrail_required",
  "order_source_retained_required", "order_hash_required",
  "order_count_match_required", "order_compare_required",
  "order_mismatch_blocks_required", "order_algorithm_pinned_required",
  "order_continuous_required", "order_order_required",
  "order_anchor_required", "order_prev_hash_required",
  "order_break_blocks_required",
  "order_stable_required", "order_total_required",
  "order_tie_breaker_required", "order_ascending_required",
  "order_deterministic_required", "order_base", "order_stride",
  "order_queue_jump_opened", "order_random_opened",
  "order_reverse_opened", "auto_reorder_opened",
  "silent_reorder_opened",
  "auto_order_delete_opened", "order_skip_opened",
  "order_gap_ignored_opened", "order_reorder_opened",
  "order_fork_ignored_opened", "auto_order_opened",
  "order_mismatch_ignored_opened",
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

/** 严格校验排序声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_order/order_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 排序总览恒
 *  可见、排序记录恒灰锁 (排序未开通不冒充已有排序记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(排序数,999); 可见+隐藏恒等于排序数且
 *  系统排序+团队排序恒等于排序数, 排序不超排序数,
 *  未启用计数恒 0; 排序数不超 max_order; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  order-trail/order-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-order/delete-order/order/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用排序;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckOrderClaim(
  input: unknown,
): AckOrderVerdict {
  const defects: string[] = [];
  const done = (): AckOrderVerdict => ({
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
  for (const k of ["enabled", "show_order", "order_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_ORDER_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_ORDER_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "order-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["order_trail_required", "order-trail-required-denied"],
    ["order_immutable", "order-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["order_reference_required", "order-reference-required-denied"],
    ["order_required", "order-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["order_append_only_required", "order-append-only-required-denied"],
    ["order_pagination_required", "order-pagination-required-denied"],
    ["order_masked_preview_only", "order-masked-preview-only-denied"],
    ["order_retention_guardrail_required", "order-retention-guardrail-required-denied"],
    ["order_source_retained_required", "order-source-retained-required-denied"],
    ["order_hash_required", "order-hash-required-denied"],
    ["order_count_match_required", "order-count-match-required-denied"],
    ["order_compare_required", "order-compare-required-denied"],
    ["order_mismatch_blocks_required", "order-mismatch-blocks-required-denied"],
    ["order_algorithm_pinned_required", "order-algorithm-pinned-required-denied"],
    ["order_continuous_required", "order-continuous-required-denied"],
    ["order_order_required", "order-order-required-denied"],
    ["order_anchor_required", "order-anchor-required-denied"],
    ["order_prev_hash_required", "order-prev-hash-required-denied"],
    ["order_break_blocks_required", "order-break-blocks-required-denied"],
    ["order_stable_required", "order-stable-required-denied"],
    ["order_total_required", "order-total-required-denied"],
    ["order_tie_breaker_required", "order-tie-breaker-required-denied"],
    ["order_ascending_required", "order-ascending-required-denied"],
    ["order_deterministic_required", "order-deterministic-required-denied"],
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
    ["clear_order_opened", "clear-order-opened-claimed"],
    ["export_order_opened", "export-order-opened-claimed"],
    ["delete_order_opened", "delete-order-opened-claimed"],
    ["edit_order_opened", "edit-order-opened-claimed"],
    ["order_opened", "order-opened-claimed"],
    ["auto_order_delete_opened", "auto-order-delete-opened-claimed"],
    ["order_skip_opened", "order-skip-opened-claimed"],
    ["order_gap_ignored_opened", "order-gap-ignored-opened-claimed"],
    ["order_reorder_opened", "order-reorder-opened-claimed"],
    ["order_fork_ignored_opened", "order-fork-ignored-opened-claimed"],
    ["auto_order_opened", "auto-order-opened-claimed"],
    ["order_mismatch_ignored_opened", "order-mismatch-ignored-opened-claimed"],
    ["order_queue_jump_opened", "order-queue-jump-opened-claimed"],
    ["order_random_opened", "order-random-opened-claimed"],
    ["order_reverse_opened", "order-reverse-opened-claimed"],
    ["auto_reorder_opened", "auto-reorder-opened-claimed"],
    ["silent_reorder_opened", "silent-reorder-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "order_count",
    "system_order_count", "team_order_count", "retained_order_count",
  ]) {
    checkIntRange(rec, k,
      ACK_ORDER_LIMITS.order_count_min,
      ACK_ORDER_LIMITS.order_count_max, defects);
  }
  checkIntRange(rec, "max_order",
    ACK_ORDER_LIMITS.max_order_min,
    ACK_ORDER_LIMITS.max_order_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_ORDER_LIMITS.retention_days_min,
    ACK_ORDER_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_ORDER_LIMITS.review_window_days_min,
    ACK_ORDER_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_ORDER_LIMITS.remind_after_minutes_min,
    ACK_ORDER_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_ORDER_LIMITS.escalate_after_minutes_min,
    ACK_ORDER_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_ORDER_LIMITS.period_days_min,
    ACK_ORDER_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_ORDER_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_ORDER_LIMITS.threshold_pct_min,
      ACK_ORDER_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_ORDER_LIMITS.columns_min,
    ACK_ORDER_LIMITS.columns_max, defects);
  if ("order_base" in rec && rec.order_base !== 1) {
    defects.push("order-start-not-one");
  }
  if ("order_stride" in rec && rec.order_stride !== 1) {
    defects.push("order-stride-not-one");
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
      isFiniteNumber(rec.order_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.order_count) {
    defects.push("order-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_order_count) &&
      isFiniteNumber(rec.team_order_count) &&
      isFiniteNumber(rec.order_count) &&
      rec.system_order_count + rec.team_order_count !==
        rec.order_count) {
    defects.push("order-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_order_count) &&
      isFiniteNumber(rec.order_count) &&
      rec.retained_order_count > rec.order_count) {
    defects.push("verified-order-exceeds-order");
  }
  if (isFiniteNumber(rec.order_count) &&
      isFiniteNumber(rec.max_order) &&
      rec.order_count > rec.max_order) {
    defects.push("order-exceeds-max");
  }
  if (rec.order_active === true) {
    if (isFiniteNumber(rec.order_count) &&
        rec.order_count === 0) {
      defects.push("active-without-order");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "order_count",
    "system_order_count", "team_order_count", "retained_order_count",
  ];
  if (rec.order_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("order-counts-without-active");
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
    if (rec.order_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_ORDER_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_ORDER_SECTION_IDS[i];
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
            e.label_zh !== ACK_ORDER_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "order" && e.available === true) {
          defects.push("order-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_ORDER_LIMITS.badge_count_min ||
              v > ACK_ORDER_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_ORDER_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付排序总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 排序上限 999. */
export function currentAckOrderClaim(): AckOrderClaim {
  return {
    enabled: true,
    show_order: true,
    order_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_ORDER_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_ORDER_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    order_count: 0,
    system_order_count: 0,
    team_order_count: 0,
    retained_order_count: 0,
    max_order: 999,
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
    clear_order_opened: false,
    confirmation_required: true,
    order_trail_required: true,
    order_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    order_reference_required: true,
    order_required: true,
    export_order_opened: false,
    delete_order_opened: false,
    edit_order_opened: false,
    order_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    order_append_only_required: true,
    order_pagination_required: true,
    order_masked_preview_only: true,
    order_retention_guardrail_required: true,
    order_source_retained_required: true,
    order_hash_required: true,
    order_count_match_required: true,
    order_compare_required: true,
    order_mismatch_blocks_required: true,
    order_algorithm_pinned_required: true,
    order_continuous_required: true,
    order_order_required: true,
    order_anchor_required: true,
    order_prev_hash_required: true,
    order_break_blocks_required: true,
    order_stable_required: true,
    order_total_required: true,
    order_tie_breaker_required: true,
    order_ascending_required: true,
    order_deterministic_required: true,
    order_base: 1,
    order_stride: 1,
    order_queue_jump_opened: false,
    order_random_opened: false,
    order_reverse_opened: false,
    auto_reorder_opened: false,
    silent_reorder_opened: false,
    auto_order_delete_opened: false,
    order_skip_opened: false,
    order_gap_ignored_opened: false,
    order_reorder_opened: false,
    order_fork_ignored_opened: false,
    auto_order_opened: false,
    order_mismatch_ignored_opened: false,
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

/** 排序布局: 合法且 enabled/show_order 时按列切分
 *  可用节 id 行; 不合法/disabled/藏排序返回空数组. */
export function ackOrderLayout(claim: unknown): string[][] {
  if (!validateAckOrderClaim(claim).ok) return [];
  const c = claim as AckOrderClaim;
  if (!c.enabled || !c.show_order) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待排序百分比: 合法启用且排序启用、排序数 >0 才出
 *  待排序占排序 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackOrderEnabledPct(claim: unknown): number | null {
  if (!validateAckOrderClaim(claim).ok) return null;
  const c = claim as AckOrderClaim;
  if (!c.enabled || !c.order_active ||
      c.order_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.order_count) * 100);
}

/** 排序摘要: 合法启用才出档位/周期/待排序串, 非法空串. */
export function ackOrderSummary(claim: unknown): string {
  if (!validateAckOrderClaim(claim).ok) return "";
  const c = claim as AckOrderClaim;
  if (!c.enabled) return "";
  const state = c.order_active
    ? `${c.verified_done_count}条已排序`
    : "暂无排序记录 · 真建仓待点头";
  return `排序 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 排序留痕 · 排序不可篡改 · 排序须引用原通知 · 排序须确认回执 · 排序须确认 · 排序只追加不改删 · 排序须引用原通知 · 排序分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 排序源数据保留不删·排序须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·排序须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项哈希·断序须阻断·缺口不许忽略放行·不许重排排序·乱序不许忽略放行·不自动重排·排序须稳定全序·同刻须钉死决胜规则·按时间升序·结果须确定可复现·不许插队·不许随机倒序·不自动静默重排 · 到期不自动删除 · 外部发送未开通 · 排序未开通 · 不自动扣费`;
}

/** 规划排序: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckOrder(opts: {
  tier?: string; billingCycle?: string; showAckOrder?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckOrder", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckOrder", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckOrderClaim = {
    ...currentAckOrderClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckOrder !== undefined
      ? { show_order: opts.showAckOrder } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckOrderClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackOrderLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackOrderSummary(claim)
      : "排序静止（减少动态）",
  };
}
