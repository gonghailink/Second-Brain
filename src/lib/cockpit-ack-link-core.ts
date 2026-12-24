// Cockpit ack-link core — 回执链接入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/链接/清空链接未开通).
// 与 ack-chain 分工: 那核管回执链条面,
// 本核管回执链接面 (链接目标须可达、指向不可乱、链接目标须存在、每条链接须引用原通知、断链须阻断、缺口不许忽略放行·不许重定向链接·孤儿链接不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (链接源数据保留不删·链接须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、链接只追加不改删、链接须引用原通知、
// 链接分页查看、仅掩码预览、保留护栏防误删对账证据、
// 链接留痕、链接不可篡改)
// (链接总览、系统链接、团队链接与链接记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_LINK_SECTION_IDS = [
  "overview", "system", "team", "link",
] as const;
export type AckLinkSectionId = (typeof ACK_LINK_SECTION_IDS)[number];

export const ACK_LINK_SECTION_LABELS_ZH:
  Record<AckLinkSectionId, string> = {
  "overview": "链接总览",
  "system": "系统链接",
  "team": "团队链接",
  "link": "链接记录",
};

export const ACK_LINK_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckLinkTier = (typeof ACK_LINK_TIERS)[number];

export const ACK_LINK_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckLinkBillingCycle =
  (typeof ACK_LINK_BILLING_CYCLES)[number];

export const ACK_LINK_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  link_count_min: 0, link_count_max: 9999,
  max_link_min: 1, max_link_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckLinkSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckLinkClaim {
  enabled: boolean;
  show_link: boolean;
  link_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckLinkSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  link_count: number;
  system_link_count: number;
  team_link_count: number;
  retained_link_count: number;
  max_link: number;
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
  clear_link_opened: boolean;
  confirmation_required: boolean;
  link_trail_required: boolean;
  link_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  link_reference_required: boolean;
  link_required: boolean;
  export_link_opened: boolean;
  delete_link_opened: boolean;
  edit_link_opened: boolean;
  link_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  link_append_only_required: boolean;
  link_pagination_required: boolean;
  link_masked_preview_only: boolean;
  link_retention_guardrail_required: boolean;
  link_source_retained_required: boolean;
  link_hash_required: boolean;
  link_count_match_required: boolean;
  link_compare_required: boolean;
  link_mismatch_blocks_required: boolean;
  link_algorithm_pinned_required: boolean;
  link_continuous_required: boolean;
  link_order_required: boolean;
  link_anchor_required: boolean;
  link_prev_hash_required: boolean;
  link_break_blocks_required: boolean;
  link_target_required: boolean;
  link_bidirectional_required: boolean;
  link_reachable_required: boolean;
  link_orphan_ignored_opened: boolean;
  link_dangling_ignored_opened: boolean;
  link_redirect_opened: boolean;
  auto_relink_opened: boolean;
  auto_link_delete_opened: boolean;
  link_skip_opened: boolean;
  link_gap_ignored_opened: boolean;
  link_reorder_opened: boolean;
  link_fork_ignored_opened: boolean;
  auto_link_opened: boolean;
  link_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckLinkVerdict {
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
  "enabled", "show_link", "link_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "link_count", "system_link_count", "team_link_count",
  "retained_link_count",
  "max_link", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_link_opened",
  "confirmation_required", "link_trail_required",
  "link_immutable", "commander_notification_required", "commander_ack_required",
  "link_reference_required", "link_required",
  "export_link_opened", "delete_link_opened", "edit_link_opened", "link_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "link_append_only_required",
  "link_pagination_required",
  "link_masked_preview_only",
  "link_retention_guardrail_required",
  "link_source_retained_required", "link_hash_required",
  "link_count_match_required", "link_compare_required",
  "link_mismatch_blocks_required", "link_algorithm_pinned_required",
  "link_continuous_required", "link_order_required",
  "link_anchor_required", "link_prev_hash_required",
  "link_break_blocks_required",
  "link_target_required", "link_bidirectional_required",
  "link_reachable_required",
  "link_orphan_ignored_opened", "link_dangling_ignored_opened",
  "link_redirect_opened", "auto_relink_opened",
  "auto_link_delete_opened", "link_skip_opened",
  "link_gap_ignored_opened", "link_reorder_opened",
  "link_fork_ignored_opened", "auto_link_opened",
  "link_mismatch_ignored_opened",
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

/** 严格校验链接声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_link/link_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 链接总览恒
 *  可见、链接记录恒灰锁 (链接未开通不冒充已有链接记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(链接数,999); 可见+隐藏恒等于链接数且
 *  系统链接+团队链接恒等于链接数, 链接不超链接数,
 *  未启用计数恒 0; 链接数不超 max_link; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  link-trail/link-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-link/delete-link/link/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用链接;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckLinkClaim(
  input: unknown,
): AckLinkVerdict {
  const defects: string[] = [];
  const done = (): AckLinkVerdict => ({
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
  for (const k of ["enabled", "show_link", "link_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_LINK_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_LINK_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "link-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["link_trail_required", "link-trail-required-denied"],
    ["link_immutable", "link-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["link_reference_required", "link-reference-required-denied"],
    ["link_required", "link-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["link_append_only_required", "link-append-only-required-denied"],
    ["link_pagination_required", "link-pagination-required-denied"],
    ["link_masked_preview_only", "link-masked-preview-only-denied"],
    ["link_retention_guardrail_required", "link-retention-guardrail-required-denied"],
    ["link_source_retained_required", "link-source-retained-required-denied"],
    ["link_hash_required", "link-hash-required-denied"],
    ["link_count_match_required", "link-count-match-required-denied"],
    ["link_compare_required", "link-compare-required-denied"],
    ["link_mismatch_blocks_required", "link-mismatch-blocks-required-denied"],
    ["link_algorithm_pinned_required", "link-algorithm-pinned-required-denied"],
    ["link_continuous_required", "link-continuous-required-denied"],
    ["link_order_required", "link-order-required-denied"],
    ["link_anchor_required", "link-anchor-required-denied"],
    ["link_prev_hash_required", "link-prev-hash-required-denied"],
    ["link_break_blocks_required", "link-break-blocks-required-denied"],
    ["link_target_required", "link-target-required-denied"],
    ["link_bidirectional_required", "link-bidirectional-required-denied"],
    ["link_reachable_required", "link-reachable-required-denied"],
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
    ["clear_link_opened", "clear-link-opened-claimed"],
    ["export_link_opened", "export-link-opened-claimed"],
    ["delete_link_opened", "delete-link-opened-claimed"],
    ["edit_link_opened", "edit-link-opened-claimed"],
    ["link_opened", "link-opened-claimed"],
    ["auto_link_delete_opened", "auto-link-delete-opened-claimed"],
    ["link_skip_opened", "link-skip-opened-claimed"],
    ["link_gap_ignored_opened", "link-gap-ignored-opened-claimed"],
    ["link_reorder_opened", "link-reorder-opened-claimed"],
    ["link_fork_ignored_opened", "link-fork-ignored-opened-claimed"],
    ["auto_link_opened", "auto-link-opened-claimed"],
    ["link_orphan_ignored_opened", "link-orphan-ignored-opened-claimed"],
    ["link_dangling_ignored_opened", "link-dangling-ignored-opened-claimed"],
    ["link_redirect_opened", "link-redirect-opened-claimed"],
    ["auto_relink_opened", "auto-relink-opened-claimed"],
    ["link_mismatch_ignored_opened", "link-mismatch-ignored-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "link_count",
    "system_link_count", "team_link_count", "retained_link_count",
  ]) {
    checkIntRange(rec, k,
      ACK_LINK_LIMITS.link_count_min,
      ACK_LINK_LIMITS.link_count_max, defects);
  }
  checkIntRange(rec, "max_link",
    ACK_LINK_LIMITS.max_link_min,
    ACK_LINK_LIMITS.max_link_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_LINK_LIMITS.retention_days_min,
    ACK_LINK_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_LINK_LIMITS.review_window_days_min,
    ACK_LINK_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_LINK_LIMITS.remind_after_minutes_min,
    ACK_LINK_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_LINK_LIMITS.escalate_after_minutes_min,
    ACK_LINK_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_LINK_LIMITS.period_days_min,
    ACK_LINK_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_LINK_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_LINK_LIMITS.threshold_pct_min,
      ACK_LINK_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_LINK_LIMITS.columns_min,
    ACK_LINK_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.link_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.link_count) {
    defects.push("link-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_link_count) &&
      isFiniteNumber(rec.team_link_count) &&
      isFiniteNumber(rec.link_count) &&
      rec.system_link_count + rec.team_link_count !==
        rec.link_count) {
    defects.push("link-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_link_count) &&
      isFiniteNumber(rec.link_count) &&
      rec.retained_link_count > rec.link_count) {
    defects.push("verified-link-exceeds-link");
  }
  if (isFiniteNumber(rec.link_count) &&
      isFiniteNumber(rec.max_link) &&
      rec.link_count > rec.max_link) {
    defects.push("link-exceeds-max");
  }
  if (rec.link_active === true) {
    if (isFiniteNumber(rec.link_count) &&
        rec.link_count === 0) {
      defects.push("active-without-link");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "link_count",
    "system_link_count", "team_link_count", "retained_link_count",
  ];
  if (rec.link_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("link-counts-without-active");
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
    if (rec.link_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_LINK_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_LINK_SECTION_IDS[i];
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
            e.label_zh !== ACK_LINK_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "link" && e.available === true) {
          defects.push("link-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_LINK_LIMITS.badge_count_min ||
              v > ACK_LINK_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_LINK_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付链接总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 链接上限 999. */
export function currentAckLinkClaim(): AckLinkClaim {
  return {
    enabled: true,
    show_link: true,
    link_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_LINK_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_LINK_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    link_count: 0,
    system_link_count: 0,
    team_link_count: 0,
    retained_link_count: 0,
    max_link: 999,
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
    clear_link_opened: false,
    confirmation_required: true,
    link_trail_required: true,
    link_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    link_reference_required: true,
    link_required: true,
    export_link_opened: false,
    delete_link_opened: false,
    edit_link_opened: false,
    link_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    link_append_only_required: true,
    link_pagination_required: true,
    link_masked_preview_only: true,
    link_retention_guardrail_required: true,
    link_source_retained_required: true,
    link_hash_required: true,
    link_count_match_required: true,
    link_compare_required: true,
    link_mismatch_blocks_required: true,
    link_algorithm_pinned_required: true,
    link_continuous_required: true,
    link_order_required: true,
    link_anchor_required: true,
    link_prev_hash_required: true,
    link_break_blocks_required: true,
    link_target_required: true,
    link_bidirectional_required: true,
    link_reachable_required: true,
    link_orphan_ignored_opened: false,
    link_dangling_ignored_opened: false,
    link_redirect_opened: false,
    auto_relink_opened: false,
    auto_link_delete_opened: false,
    link_skip_opened: false,
    link_gap_ignored_opened: false,
    link_reorder_opened: false,
    link_fork_ignored_opened: false,
    auto_link_opened: false,
    link_mismatch_ignored_opened: false,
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

/** 链接布局: 合法且 enabled/show_link 时按列切分
 *  可用节 id 行; 不合法/disabled/藏链接返回空数组. */
export function ackLinkLayout(claim: unknown): string[][] {
  if (!validateAckLinkClaim(claim).ok) return [];
  const c = claim as AckLinkClaim;
  if (!c.enabled || !c.show_link) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待链接百分比: 合法启用且链接启用、链接数 >0 才出
 *  待链接占链接 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackLinkEnabledPct(claim: unknown): number | null {
  if (!validateAckLinkClaim(claim).ok) return null;
  const c = claim as AckLinkClaim;
  if (!c.enabled || !c.link_active ||
      c.link_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.link_count) * 100);
}

/** 链接摘要: 合法启用才出档位/周期/待链接串, 非法空串. */
export function ackLinkSummary(claim: unknown): string {
  if (!validateAckLinkClaim(claim).ok) return "";
  const c = claim as AckLinkClaim;
  if (!c.enabled) return "";
  const state = c.link_active
    ? `${c.verified_done_count}条已链接`
    : "暂无链接记录 · 真建仓待点头";
  return `链接 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 链接留痕 · 链接不可篡改 · 链接须引用原通知 · 链接须确认回执 · 链接须确认 · 链接只追加不改删 · 链接须引用原通知 · 链接分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 链接源数据保留不删·链接须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·链接目标须可达·指向不可乱·链接目标须存在·每条链接须引用原通知·断链须阻断·缺口不许忽略放行·不许重定向链接·孤儿链接不许忽略放行·不自动建链接·链接目标须存在·须双向可达·孤儿/悬空链接不许忽略放行·不许重定向·不自动重链 · 到期不自动删除 · 外部发送未开通 · 链接未开通 · 不自动扣费`;
}

/** 规划链接: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckLink(opts: {
  tier?: string; billingCycle?: string; showAckLink?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckLink", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckLink", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckLinkClaim = {
    ...currentAckLinkClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckLink !== undefined
      ? { show_link: opts.showAckLink } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckLinkClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackLinkLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackLinkSummary(claim)
      : "链接静止（减少动态）",
  };
}
