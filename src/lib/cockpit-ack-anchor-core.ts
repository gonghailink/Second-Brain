// Cockpit ack-anchor core — 回执锚点入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/锚点/清空锚点未开通).
// 与 ack-full-scan 分工: 那核管回执全量扫描面,
// 本核管回执锚点面 (锚点须为链首创世锚点、锚点来源须可信、锚点须钉死不可替换、每环须引用前环哈希、断链须阻断、缺口不许忽略放行·不许替换锚点·分叉不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (锚点源数据保留不删·锚点须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、锚点只追加不改删、锚点须引用原通知、
// 锚点分页查看、仅掩码预览、保留护栏防误删对账证据、
// 锚点留痕、锚点不可篡改)
// (锚点总览、系统锚点、团队锚点与锚点记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_ANCHOR_SECTION_IDS = [
  "overview", "system", "team", "anchor",
] as const;
export type AckAnchorSectionId = (typeof ACK_ANCHOR_SECTION_IDS)[number];

export const ACK_ANCHOR_SECTION_LABELS_ZH:
  Record<AckAnchorSectionId, string> = {
  "overview": "锚点总览",
  "system": "系统锚点",
  "team": "团队锚点",
  "anchor": "锚点记录",
};

export const ACK_ANCHOR_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckAnchorTier = (typeof ACK_ANCHOR_TIERS)[number];

export const ACK_ANCHOR_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckAnchorBillingCycle =
  (typeof ACK_ANCHOR_BILLING_CYCLES)[number];

export const ACK_ANCHOR_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  anchor_count_min: 0, anchor_count_max: 9999,
  max_anchor_min: 1, max_anchor_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckAnchorSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckAnchorClaim {
  enabled: boolean;
  show_anchor: boolean;
  anchor_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckAnchorSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  anchor_count: number;
  system_anchor_count: number;
  team_anchor_count: number;
  retained_anchor_count: number;
  max_anchor: number;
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
  clear_anchor_opened: boolean;
  confirmation_required: boolean;
  anchor_trail_required: boolean;
  anchor_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  anchor_reference_required: boolean;
  anchor_required: boolean;
  export_anchor_opened: boolean;
  delete_anchor_opened: boolean;
  edit_anchor_opened: boolean;
  anchor_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  anchor_append_only_required: boolean;
  anchor_pagination_required: boolean;
  anchor_masked_preview_only: boolean;
  anchor_retention_guardrail_required: boolean;
  anchor_source_retained_required: boolean;
  anchor_hash_required: boolean;
  anchor_count_match_required: boolean;
  anchor_compare_required: boolean;
  anchor_mismatch_blocks_required: boolean;
  anchor_algorithm_pinned_required: boolean;
  anchor_genesis_required: boolean;
  anchor_trusted_source_required: boolean;
  anchor_pinned_required: boolean;
  anchor_prev_hash_required: boolean;
  anchor_break_blocks_required: boolean;
  auto_anchor_delete_opened: boolean;
  anchor_skip_opened: boolean;
  anchor_gap_ignored_opened: boolean;
  anchor_replace_opened: boolean;
  anchor_fork_ignored_opened: boolean;
  auto_anchor_opened: boolean;
  anchor_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckAnchorVerdict {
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
  "enabled", "show_anchor", "anchor_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "anchor_count", "system_anchor_count", "team_anchor_count",
  "retained_anchor_count",
  "max_anchor", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_anchor_opened",
  "confirmation_required", "anchor_trail_required",
  "anchor_immutable", "commander_notification_required", "commander_ack_required",
  "anchor_reference_required", "anchor_required",
  "export_anchor_opened", "delete_anchor_opened", "edit_anchor_opened", "anchor_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "anchor_append_only_required",
  "anchor_pagination_required",
  "anchor_masked_preview_only",
  "anchor_retention_guardrail_required",
  "anchor_source_retained_required", "anchor_hash_required",
  "anchor_count_match_required", "anchor_compare_required",
  "anchor_mismatch_blocks_required", "anchor_algorithm_pinned_required",
  "anchor_genesis_required", "anchor_trusted_source_required",
  "anchor_pinned_required", "anchor_prev_hash_required",
  "anchor_break_blocks_required",
  "auto_anchor_delete_opened", "anchor_skip_opened",
  "anchor_gap_ignored_opened", "anchor_replace_opened",
  "anchor_fork_ignored_opened", "auto_anchor_opened",
  "anchor_mismatch_ignored_opened",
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

/** 严格校验锚点声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_anchor/anchor_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 锚点总览恒
 *  可见、锚点记录恒灰锁 (锚点未开通不冒充已有锚点记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(锚点数,999); 可见+隐藏恒等于锚点数且
 *  系统锚点+团队锚点恒等于锚点数, 锚点不超锚点数,
 *  未启用计数恒 0; 锚点数不超 max_anchor; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  anchor-trail/anchor-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-anchor/delete-anchor/anchor/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用锚点;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckAnchorClaim(
  input: unknown,
): AckAnchorVerdict {
  const defects: string[] = [];
  const done = (): AckAnchorVerdict => ({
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
  for (const k of ["enabled", "show_anchor", "anchor_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_ANCHOR_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_ANCHOR_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "anchor-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["anchor_trail_required", "anchor-trail-required-denied"],
    ["anchor_immutable", "anchor-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["anchor_reference_required", "anchor-reference-required-denied"],
    ["anchor_required", "anchor-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["anchor_append_only_required", "anchor-append-only-required-denied"],
    ["anchor_pagination_required", "anchor-pagination-required-denied"],
    ["anchor_masked_preview_only", "anchor-masked-preview-only-denied"],
    ["anchor_retention_guardrail_required", "anchor-retention-guardrail-required-denied"],
    ["anchor_source_retained_required", "anchor-source-retained-required-denied"],
    ["anchor_hash_required", "anchor-hash-required-denied"],
    ["anchor_count_match_required", "anchor-count-match-required-denied"],
    ["anchor_compare_required", "anchor-compare-required-denied"],
    ["anchor_mismatch_blocks_required", "anchor-mismatch-blocks-required-denied"],
    ["anchor_algorithm_pinned_required", "anchor-algorithm-pinned-required-denied"],
    ["anchor_genesis_required", "anchor-genesis-required-denied"],
    ["anchor_trusted_source_required", "anchor-trusted-source-required-denied"],
    ["anchor_pinned_required", "anchor-pinned-required-denied"],
    ["anchor_prev_hash_required", "anchor-prev-hash-required-denied"],
    ["anchor_break_blocks_required", "anchor-break-blocks-required-denied"],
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
    ["clear_anchor_opened", "clear-anchor-opened-claimed"],
    ["export_anchor_opened", "export-anchor-opened-claimed"],
    ["delete_anchor_opened", "delete-anchor-opened-claimed"],
    ["edit_anchor_opened", "edit-anchor-opened-claimed"],
    ["anchor_opened", "anchor-opened-claimed"],
    ["auto_anchor_delete_opened", "auto-anchor-delete-opened-claimed"],
    ["anchor_skip_opened", "anchor-skip-opened-claimed"],
    ["anchor_gap_ignored_opened", "anchor-gap-ignored-opened-claimed"],
    ["anchor_replace_opened", "anchor-replace-opened-claimed"],
    ["anchor_fork_ignored_opened", "anchor-fork-ignored-opened-claimed"],
    ["auto_anchor_opened", "auto-anchor-opened-claimed"],
    ["anchor_mismatch_ignored_opened", "anchor-mismatch-ignored-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "anchor_count",
    "system_anchor_count", "team_anchor_count", "retained_anchor_count",
  ]) {
    checkIntRange(rec, k,
      ACK_ANCHOR_LIMITS.anchor_count_min,
      ACK_ANCHOR_LIMITS.anchor_count_max, defects);
  }
  checkIntRange(rec, "max_anchor",
    ACK_ANCHOR_LIMITS.max_anchor_min,
    ACK_ANCHOR_LIMITS.max_anchor_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_ANCHOR_LIMITS.retention_days_min,
    ACK_ANCHOR_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_ANCHOR_LIMITS.review_window_days_min,
    ACK_ANCHOR_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_ANCHOR_LIMITS.remind_after_minutes_min,
    ACK_ANCHOR_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_ANCHOR_LIMITS.escalate_after_minutes_min,
    ACK_ANCHOR_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_ANCHOR_LIMITS.period_days_min,
    ACK_ANCHOR_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_ANCHOR_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_ANCHOR_LIMITS.threshold_pct_min,
      ACK_ANCHOR_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_ANCHOR_LIMITS.columns_min,
    ACK_ANCHOR_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.anchor_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.anchor_count) {
    defects.push("anchor-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_anchor_count) &&
      isFiniteNumber(rec.team_anchor_count) &&
      isFiniteNumber(rec.anchor_count) &&
      rec.system_anchor_count + rec.team_anchor_count !==
        rec.anchor_count) {
    defects.push("anchor-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_anchor_count) &&
      isFiniteNumber(rec.anchor_count) &&
      rec.retained_anchor_count > rec.anchor_count) {
    defects.push("verified-anchor-exceeds-anchor");
  }
  if (isFiniteNumber(rec.anchor_count) &&
      isFiniteNumber(rec.max_anchor) &&
      rec.anchor_count > rec.max_anchor) {
    defects.push("anchor-exceeds-max");
  }
  if (rec.anchor_active === true) {
    if (isFiniteNumber(rec.anchor_count) &&
        rec.anchor_count === 0) {
      defects.push("active-without-anchor");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "anchor_count",
    "system_anchor_count", "team_anchor_count", "retained_anchor_count",
  ];
  if (rec.anchor_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("anchor-counts-without-active");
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
    if (rec.anchor_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_ANCHOR_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_ANCHOR_SECTION_IDS[i];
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
            e.label_zh !== ACK_ANCHOR_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "anchor" && e.available === true) {
          defects.push("anchor-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_ANCHOR_LIMITS.badge_count_min ||
              v > ACK_ANCHOR_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_ANCHOR_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付锚点总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 锚点上限 999. */
export function currentAckAnchorClaim(): AckAnchorClaim {
  return {
    enabled: true,
    show_anchor: true,
    anchor_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_ANCHOR_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_ANCHOR_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    anchor_count: 0,
    system_anchor_count: 0,
    team_anchor_count: 0,
    retained_anchor_count: 0,
    max_anchor: 999,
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
    clear_anchor_opened: false,
    confirmation_required: true,
    anchor_trail_required: true,
    anchor_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    anchor_reference_required: true,
    anchor_required: true,
    export_anchor_opened: false,
    delete_anchor_opened: false,
    edit_anchor_opened: false,
    anchor_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    anchor_append_only_required: true,
    anchor_pagination_required: true,
    anchor_masked_preview_only: true,
    anchor_retention_guardrail_required: true,
    anchor_source_retained_required: true,
    anchor_hash_required: true,
    anchor_count_match_required: true,
    anchor_compare_required: true,
    anchor_mismatch_blocks_required: true,
    anchor_algorithm_pinned_required: true,
    anchor_genesis_required: true,
    anchor_trusted_source_required: true,
    anchor_pinned_required: true,
    anchor_prev_hash_required: true,
    anchor_break_blocks_required: true,
    auto_anchor_delete_opened: false,
    anchor_skip_opened: false,
    anchor_gap_ignored_opened: false,
    anchor_replace_opened: false,
    anchor_fork_ignored_opened: false,
    auto_anchor_opened: false,
    anchor_mismatch_ignored_opened: false,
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

/** 锚点布局: 合法且 enabled/show_anchor 时按列切分
 *  可用节 id 行; 不合法/disabled/藏锚点返回空数组. */
export function ackAnchorLayout(claim: unknown): string[][] {
  if (!validateAckAnchorClaim(claim).ok) return [];
  const c = claim as AckAnchorClaim;
  if (!c.enabled || !c.show_anchor) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待锚点百分比: 合法启用且锚点启用、锚点数 >0 才出
 *  待锚点占锚点 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackAnchorEnabledPct(claim: unknown): number | null {
  if (!validateAckAnchorClaim(claim).ok) return null;
  const c = claim as AckAnchorClaim;
  if (!c.enabled || !c.anchor_active ||
      c.anchor_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.anchor_count) * 100);
}

/** 锚点摘要: 合法启用才出档位/周期/待锚点串, 非法空串. */
export function ackAnchorSummary(claim: unknown): string {
  if (!validateAckAnchorClaim(claim).ok) return "";
  const c = claim as AckAnchorClaim;
  if (!c.enabled) return "";
  const state = c.anchor_active
    ? `${c.verified_done_count}条已锚点`
    : "暂无锚点记录 · 真建仓待点头";
  return `锚点 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 锚点留痕 · 锚点不可篡改 · 锚点须引用原通知 · 锚点须确认回执 · 锚点须确认 · 锚点只追加不改删 · 锚点须引用原通知 · 锚点分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 锚点源数据保留不删·锚点须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·锚点须为链首创世锚点·锚点来源须可信·锚点须钉死不可替换·每环须引用前环哈希·断链须阻断·缺口不许忽略放行·不许替换锚点·分叉不许忽略放行·不自动建锚点 · 到期不自动删除 · 外部发送未开通 · 锚点未开通 · 不自动扣费`;
}

/** 规划锚点: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckAnchor(opts: {
  tier?: string; billingCycle?: string; showAckAnchor?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckAnchor", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckAnchor", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckAnchorClaim = {
    ...currentAckAnchorClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckAnchor !== undefined
      ? { show_anchor: opts.showAckAnchor } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckAnchorClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackAnchorLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackAnchorSummary(claim)
      : "锚点静止（减少动态）",
  };
}
