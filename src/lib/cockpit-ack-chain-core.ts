// Cockpit ack-chain core — 回执链条入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/链条/清空链条未开通).
// 与 ack-full-scan 分工: 那核管回执全量扫描面,
// 本核管回执链条面 (链条须连续不断、顺序不可乱、链首须钉锚点、每环须引用前环哈希、断链须阻断、缺口不许忽略放行·不许重排链条·分叉不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (链条源数据保留不删·链条须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、链条只追加不改删、链条须引用原通知、
// 链条分页查看、仅掩码预览、保留护栏防误删对账证据、
// 链条留痕、链条不可篡改)
// (链条总览、系统链条、团队链条与链条记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_CHAIN_SECTION_IDS = [
  "overview", "system", "team", "chain",
] as const;
export type AckChainSectionId = (typeof ACK_CHAIN_SECTION_IDS)[number];

export const ACK_CHAIN_SECTION_LABELS_ZH:
  Record<AckChainSectionId, string> = {
  "overview": "链条总览",
  "system": "系统链条",
  "team": "团队链条",
  "chain": "链条记录",
};

export const ACK_CHAIN_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckChainTier = (typeof ACK_CHAIN_TIERS)[number];

export const ACK_CHAIN_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckChainBillingCycle =
  (typeof ACK_CHAIN_BILLING_CYCLES)[number];

export const ACK_CHAIN_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  chain_count_min: 0, chain_count_max: 9999,
  max_chain_min: 1, max_chain_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckChainSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckChainClaim {
  enabled: boolean;
  show_chain: boolean;
  chain_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckChainSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  chain_count: number;
  system_chain_count: number;
  team_chain_count: number;
  retained_chain_count: number;
  max_chain: number;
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
  clear_chain_opened: boolean;
  confirmation_required: boolean;
  chain_trail_required: boolean;
  chain_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  chain_reference_required: boolean;
  chain_required: boolean;
  export_chain_opened: boolean;
  delete_chain_opened: boolean;
  edit_chain_opened: boolean;
  chain_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  chain_append_only_required: boolean;
  chain_pagination_required: boolean;
  chain_masked_preview_only: boolean;
  chain_retention_guardrail_required: boolean;
  chain_source_retained_required: boolean;
  chain_hash_required: boolean;
  chain_count_match_required: boolean;
  chain_compare_required: boolean;
  chain_mismatch_blocks_required: boolean;
  chain_algorithm_pinned_required: boolean;
  chain_continuous_required: boolean;
  chain_order_required: boolean;
  chain_anchor_required: boolean;
  chain_prev_hash_required: boolean;
  chain_break_blocks_required: boolean;
  auto_chain_delete_opened: boolean;
  chain_skip_opened: boolean;
  chain_gap_ignored_opened: boolean;
  chain_reorder_opened: boolean;
  chain_fork_ignored_opened: boolean;
  auto_chain_opened: boolean;
  chain_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckChainVerdict {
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
  "enabled", "show_chain", "chain_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "chain_count", "system_chain_count", "team_chain_count",
  "retained_chain_count",
  "max_chain", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_chain_opened",
  "confirmation_required", "chain_trail_required",
  "chain_immutable", "commander_notification_required", "commander_ack_required",
  "chain_reference_required", "chain_required",
  "export_chain_opened", "delete_chain_opened", "edit_chain_opened", "chain_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "chain_append_only_required",
  "chain_pagination_required",
  "chain_masked_preview_only",
  "chain_retention_guardrail_required",
  "chain_source_retained_required", "chain_hash_required",
  "chain_count_match_required", "chain_compare_required",
  "chain_mismatch_blocks_required", "chain_algorithm_pinned_required",
  "chain_continuous_required", "chain_order_required",
  "chain_anchor_required", "chain_prev_hash_required",
  "chain_break_blocks_required",
  "auto_chain_delete_opened", "chain_skip_opened",
  "chain_gap_ignored_opened", "chain_reorder_opened",
  "chain_fork_ignored_opened", "auto_chain_opened",
  "chain_mismatch_ignored_opened",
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

/** 严格校验链条声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_chain/chain_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 链条总览恒
 *  可见、链条记录恒灰锁 (链条未开通不冒充已有链条记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(链条数,999); 可见+隐藏恒等于链条数且
 *  系统链条+团队链条恒等于链条数, 链条不超链条数,
 *  未启用计数恒 0; 链条数不超 max_chain; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  chain-trail/chain-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-chain/delete-chain/chain/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用链条;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckChainClaim(
  input: unknown,
): AckChainVerdict {
  const defects: string[] = [];
  const done = (): AckChainVerdict => ({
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
  for (const k of ["enabled", "show_chain", "chain_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_CHAIN_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_CHAIN_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "chain-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["chain_trail_required", "chain-trail-required-denied"],
    ["chain_immutable", "chain-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["chain_reference_required", "chain-reference-required-denied"],
    ["chain_required", "chain-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["chain_append_only_required", "chain-append-only-required-denied"],
    ["chain_pagination_required", "chain-pagination-required-denied"],
    ["chain_masked_preview_only", "chain-masked-preview-only-denied"],
    ["chain_retention_guardrail_required", "chain-retention-guardrail-required-denied"],
    ["chain_source_retained_required", "chain-source-retained-required-denied"],
    ["chain_hash_required", "chain-hash-required-denied"],
    ["chain_count_match_required", "chain-count-match-required-denied"],
    ["chain_compare_required", "chain-compare-required-denied"],
    ["chain_mismatch_blocks_required", "chain-mismatch-blocks-required-denied"],
    ["chain_algorithm_pinned_required", "chain-algorithm-pinned-required-denied"],
    ["chain_continuous_required", "chain-continuous-required-denied"],
    ["chain_order_required", "chain-order-required-denied"],
    ["chain_anchor_required", "chain-anchor-required-denied"],
    ["chain_prev_hash_required", "chain-prev-hash-required-denied"],
    ["chain_break_blocks_required", "chain-break-blocks-required-denied"],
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
    ["clear_chain_opened", "clear-chain-opened-claimed"],
    ["export_chain_opened", "export-chain-opened-claimed"],
    ["delete_chain_opened", "delete-chain-opened-claimed"],
    ["edit_chain_opened", "edit-chain-opened-claimed"],
    ["chain_opened", "chain-opened-claimed"],
    ["auto_chain_delete_opened", "auto-chain-delete-opened-claimed"],
    ["chain_skip_opened", "chain-skip-opened-claimed"],
    ["chain_gap_ignored_opened", "chain-gap-ignored-opened-claimed"],
    ["chain_reorder_opened", "chain-reorder-opened-claimed"],
    ["chain_fork_ignored_opened", "chain-fork-ignored-opened-claimed"],
    ["auto_chain_opened", "auto-chain-opened-claimed"],
    ["chain_mismatch_ignored_opened", "chain-mismatch-ignored-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "chain_count",
    "system_chain_count", "team_chain_count", "retained_chain_count",
  ]) {
    checkIntRange(rec, k,
      ACK_CHAIN_LIMITS.chain_count_min,
      ACK_CHAIN_LIMITS.chain_count_max, defects);
  }
  checkIntRange(rec, "max_chain",
    ACK_CHAIN_LIMITS.max_chain_min,
    ACK_CHAIN_LIMITS.max_chain_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_CHAIN_LIMITS.retention_days_min,
    ACK_CHAIN_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_CHAIN_LIMITS.review_window_days_min,
    ACK_CHAIN_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_CHAIN_LIMITS.remind_after_minutes_min,
    ACK_CHAIN_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_CHAIN_LIMITS.escalate_after_minutes_min,
    ACK_CHAIN_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_CHAIN_LIMITS.period_days_min,
    ACK_CHAIN_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_CHAIN_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_CHAIN_LIMITS.threshold_pct_min,
      ACK_CHAIN_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_CHAIN_LIMITS.columns_min,
    ACK_CHAIN_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.chain_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.chain_count) {
    defects.push("chain-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_chain_count) &&
      isFiniteNumber(rec.team_chain_count) &&
      isFiniteNumber(rec.chain_count) &&
      rec.system_chain_count + rec.team_chain_count !==
        rec.chain_count) {
    defects.push("chain-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_chain_count) &&
      isFiniteNumber(rec.chain_count) &&
      rec.retained_chain_count > rec.chain_count) {
    defects.push("verified-chain-exceeds-chain");
  }
  if (isFiniteNumber(rec.chain_count) &&
      isFiniteNumber(rec.max_chain) &&
      rec.chain_count > rec.max_chain) {
    defects.push("chain-exceeds-max");
  }
  if (rec.chain_active === true) {
    if (isFiniteNumber(rec.chain_count) &&
        rec.chain_count === 0) {
      defects.push("active-without-chain");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "chain_count",
    "system_chain_count", "team_chain_count", "retained_chain_count",
  ];
  if (rec.chain_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("chain-counts-without-active");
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
    if (rec.chain_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_CHAIN_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_CHAIN_SECTION_IDS[i];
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
            e.label_zh !== ACK_CHAIN_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "chain" && e.available === true) {
          defects.push("chain-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_CHAIN_LIMITS.badge_count_min ||
              v > ACK_CHAIN_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_CHAIN_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付链条总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 链条上限 999. */
export function currentAckChainClaim(): AckChainClaim {
  return {
    enabled: true,
    show_chain: true,
    chain_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_CHAIN_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_CHAIN_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    chain_count: 0,
    system_chain_count: 0,
    team_chain_count: 0,
    retained_chain_count: 0,
    max_chain: 999,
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
    clear_chain_opened: false,
    confirmation_required: true,
    chain_trail_required: true,
    chain_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    chain_reference_required: true,
    chain_required: true,
    export_chain_opened: false,
    delete_chain_opened: false,
    edit_chain_opened: false,
    chain_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    chain_append_only_required: true,
    chain_pagination_required: true,
    chain_masked_preview_only: true,
    chain_retention_guardrail_required: true,
    chain_source_retained_required: true,
    chain_hash_required: true,
    chain_count_match_required: true,
    chain_compare_required: true,
    chain_mismatch_blocks_required: true,
    chain_algorithm_pinned_required: true,
    chain_continuous_required: true,
    chain_order_required: true,
    chain_anchor_required: true,
    chain_prev_hash_required: true,
    chain_break_blocks_required: true,
    auto_chain_delete_opened: false,
    chain_skip_opened: false,
    chain_gap_ignored_opened: false,
    chain_reorder_opened: false,
    chain_fork_ignored_opened: false,
    auto_chain_opened: false,
    chain_mismatch_ignored_opened: false,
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

/** 链条布局: 合法且 enabled/show_chain 时按列切分
 *  可用节 id 行; 不合法/disabled/藏链条返回空数组. */
export function ackChainLayout(claim: unknown): string[][] {
  if (!validateAckChainClaim(claim).ok) return [];
  const c = claim as AckChainClaim;
  if (!c.enabled || !c.show_chain) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待链条百分比: 合法启用且链条启用、链条数 >0 才出
 *  待链条占链条 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackChainEnabledPct(claim: unknown): number | null {
  if (!validateAckChainClaim(claim).ok) return null;
  const c = claim as AckChainClaim;
  if (!c.enabled || !c.chain_active ||
      c.chain_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.chain_count) * 100);
}

/** 链条摘要: 合法启用才出档位/周期/待链条串, 非法空串. */
export function ackChainSummary(claim: unknown): string {
  if (!validateAckChainClaim(claim).ok) return "";
  const c = claim as AckChainClaim;
  if (!c.enabled) return "";
  const state = c.chain_active
    ? `${c.verified_done_count}条已链条`
    : "暂无链条记录 · 真建仓待点头";
  return `链条 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 链条留痕 · 链条不可篡改 · 链条须引用原通知 · 链条须确认回执 · 链条须确认 · 链条只追加不改删 · 链条须引用原通知 · 链条分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 链条源数据保留不删·链条须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·链条须连续不断·顺序不可乱·链首须钉锚点·每环须引用前环哈希·断链须阻断·缺口不许忽略放行·不许重排链条·分叉不许忽略放行·不自动建链 · 到期不自动删除 · 外部发送未开通 · 链条未开通 · 不自动扣费`;
}

/** 规划链条: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckChain(opts: {
  tier?: string; billingCycle?: string; showAckChain?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckChain", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckChain", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckChainClaim = {
    ...currentAckChainClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckChain !== undefined
      ? { show_chain: opts.showAckChain } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckChainClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackChainLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackChainSummary(claim)
      : "链条静止（减少动态）",
  };
}
