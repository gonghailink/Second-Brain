// Cockpit ack-full-scan core — 回执全量扫描入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/全量扫描/清空全量扫描未开通).
// 与 ack-manifest 分工: 那核管回执清单面,
// 本核管回执全量扫描面 (全量扫描须扫全部条目、覆盖须完整不漏扫、缺口不许忽略放行·不许抽样冒充全量·不许只增量冒充全量、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (全量扫描源数据保留不删·全量扫描须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、全量扫描只追加不改删、全量扫描须引用原通知、
// 全量扫描分页查看、仅掩码预览、保留护栏防误删对账证据、
// 全量扫描留痕、全量扫描不可篡改)
// (全量扫描总览、系统全量扫描、团队全量扫描与全量扫描记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_FULL_SCAN_SECTION_IDS = [
  "overview", "system", "team", "full_scan",
] as const;
export type AckFullScanSectionId = (typeof ACK_FULL_SCAN_SECTION_IDS)[number];

export const ACK_FULL_SCAN_SECTION_LABELS_ZH:
  Record<AckFullScanSectionId, string> = {
  "overview": "全量扫描总览",
  "system": "系统全量扫描",
  "team": "团队全量扫描",
  "full_scan": "全量扫描记录",
};

export const ACK_FULL_SCAN_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckFullScanTier = (typeof ACK_FULL_SCAN_TIERS)[number];

export const ACK_FULL_SCAN_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckFullScanBillingCycle =
  (typeof ACK_FULL_SCAN_BILLING_CYCLES)[number];

export const ACK_FULL_SCAN_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  full_scan_count_min: 0, full_scan_count_max: 9999,
  max_full_scan_min: 1, max_full_scan_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckFullScanSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckFullScanClaim {
  enabled: boolean;
  show_full_scan: boolean;
  full_scan_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckFullScanSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  full_scan_count: number;
  system_full_scan_count: number;
  team_full_scan_count: number;
  retained_full_scan_count: number;
  max_full_scan: number;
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
  clear_full_scan_opened: boolean;
  confirmation_required: boolean;
  full_scan_trail_required: boolean;
  full_scan_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  full_scan_reference_required: boolean;
  full_scan_required: boolean;
  export_full_scan_opened: boolean;
  delete_full_scan_opened: boolean;
  edit_full_scan_opened: boolean;
  full_scan_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  full_scan_append_only_required: boolean;
  full_scan_pagination_required: boolean;
  full_scan_masked_preview_only: boolean;
  full_scan_retention_guardrail_required: boolean;
  full_scan_source_retained_required: boolean;
  full_scan_hash_required: boolean;
  full_scan_count_match_required: boolean;
  full_scan_compare_required: boolean;
  full_scan_mismatch_blocks_required: boolean;
  full_scan_algorithm_pinned_required: boolean;
  full_scan_all_entries_required: boolean;
  full_scan_coverage_complete_required: boolean;
  auto_full_scan_delete_opened: boolean;
  full_scan_skip_opened: boolean;
  full_scan_gap_ignored_opened: boolean;
  full_scan_sampling_opened: boolean;
  full_scan_incremental_only_opened: boolean;
  full_scan_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckFullScanVerdict {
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
  "enabled", "show_full_scan", "full_scan_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "full_scan_count", "system_full_scan_count", "team_full_scan_count",
  "retained_full_scan_count",
  "max_full_scan", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_full_scan_opened",
  "confirmation_required", "full_scan_trail_required",
  "full_scan_immutable", "commander_notification_required", "commander_ack_required",
  "full_scan_reference_required", "full_scan_required",
  "export_full_scan_opened", "delete_full_scan_opened", "edit_full_scan_opened", "full_scan_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "full_scan_append_only_required",
  "full_scan_pagination_required",
  "full_scan_masked_preview_only",
  "full_scan_retention_guardrail_required",
  "full_scan_source_retained_required", "full_scan_hash_required",
  "full_scan_count_match_required", "full_scan_compare_required",
  "full_scan_mismatch_blocks_required", "full_scan_algorithm_pinned_required",
  "full_scan_all_entries_required", "full_scan_coverage_complete_required",
  "auto_full_scan_delete_opened", "full_scan_skip_opened",
  "full_scan_gap_ignored_opened", "full_scan_sampling_opened",
  "full_scan_incremental_only_opened",
  "full_scan_mismatch_ignored_opened",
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

/** 严格校验全量扫描声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_full_scan/full_scan_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 全量扫描总览恒
 *  可见、全量扫描记录恒灰锁 (全量扫描未开通不冒充已有全量扫描记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(全量扫描数,999); 可见+隐藏恒等于全量扫描数且
 *  系统全量扫描+团队全量扫描恒等于全量扫描数, 全量扫描不超全量扫描数,
 *  未启用计数恒 0; 全量扫描数不超 max_full_scan; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  full_scan-trail/full_scan-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-full_scan/delete-full_scan/full_scan/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用全量扫描;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckFullScanClaim(
  input: unknown,
): AckFullScanVerdict {
  const defects: string[] = [];
  const done = (): AckFullScanVerdict => ({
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
  for (const k of ["enabled", "show_full_scan", "full_scan_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_FULL_SCAN_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_FULL_SCAN_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "full_scan-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["full_scan_trail_required", "full_scan-trail-required-denied"],
    ["full_scan_immutable", "full_scan-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["full_scan_reference_required", "full_scan-reference-required-denied"],
    ["full_scan_required", "full_scan-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["full_scan_append_only_required", "full_scan-append-only-required-denied"],
    ["full_scan_pagination_required", "full_scan-pagination-required-denied"],
    ["full_scan_masked_preview_only", "full_scan-masked-preview-only-denied"],
    ["full_scan_retention_guardrail_required", "full_scan-retention-guardrail-required-denied"],
    ["full_scan_source_retained_required", "full_scan-source-retained-required-denied"],
    ["full_scan_hash_required", "full_scan-hash-required-denied"],
    ["full_scan_count_match_required", "full_scan-count-match-required-denied"],
    ["full_scan_compare_required", "full_scan-compare-required-denied"],
    ["full_scan_mismatch_blocks_required", "full_scan-mismatch-blocks-required-denied"],
    ["full_scan_algorithm_pinned_required", "full_scan-algorithm-pinned-required-denied"],
    ["full_scan_all_entries_required", "full-scan-all-entries-required-denied"],
    ["full_scan_coverage_complete_required", "full-scan-coverage-complete-required-denied"],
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
    ["clear_full_scan_opened", "clear-full_scan-opened-claimed"],
    ["export_full_scan_opened", "export-full_scan-opened-claimed"],
    ["delete_full_scan_opened", "delete-full_scan-opened-claimed"],
    ["edit_full_scan_opened", "edit-full_scan-opened-claimed"],
    ["full_scan_opened", "full_scan-opened-claimed"],
    ["auto_full_scan_delete_opened", "auto-full_scan-delete-opened-claimed"],
    ["full_scan_skip_opened", "full_scan-skip-opened-claimed"],
    ["full_scan_gap_ignored_opened", "full-scan-gap-ignored-opened-claimed"],
    ["full_scan_sampling_opened", "full-scan-sampling-opened-claimed"],
    ["full_scan_incremental_only_opened", "full-scan-incremental-only-opened-claimed"],
    ["full_scan_mismatch_ignored_opened", "full_scan-mismatch-ignored-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "full_scan_count",
    "system_full_scan_count", "team_full_scan_count", "retained_full_scan_count",
  ]) {
    checkIntRange(rec, k,
      ACK_FULL_SCAN_LIMITS.full_scan_count_min,
      ACK_FULL_SCAN_LIMITS.full_scan_count_max, defects);
  }
  checkIntRange(rec, "max_full_scan",
    ACK_FULL_SCAN_LIMITS.max_full_scan_min,
    ACK_FULL_SCAN_LIMITS.max_full_scan_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_FULL_SCAN_LIMITS.retention_days_min,
    ACK_FULL_SCAN_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_FULL_SCAN_LIMITS.review_window_days_min,
    ACK_FULL_SCAN_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_FULL_SCAN_LIMITS.remind_after_minutes_min,
    ACK_FULL_SCAN_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_FULL_SCAN_LIMITS.escalate_after_minutes_min,
    ACK_FULL_SCAN_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_FULL_SCAN_LIMITS.period_days_min,
    ACK_FULL_SCAN_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_FULL_SCAN_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_FULL_SCAN_LIMITS.threshold_pct_min,
      ACK_FULL_SCAN_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_FULL_SCAN_LIMITS.columns_min,
    ACK_FULL_SCAN_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.full_scan_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.full_scan_count) {
    defects.push("full_scan-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_full_scan_count) &&
      isFiniteNumber(rec.team_full_scan_count) &&
      isFiniteNumber(rec.full_scan_count) &&
      rec.system_full_scan_count + rec.team_full_scan_count !==
        rec.full_scan_count) {
    defects.push("full_scan-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_full_scan_count) &&
      isFiniteNumber(rec.full_scan_count) &&
      rec.retained_full_scan_count > rec.full_scan_count) {
    defects.push("verified-full_scan-exceeds-full_scan");
  }
  if (isFiniteNumber(rec.full_scan_count) &&
      isFiniteNumber(rec.max_full_scan) &&
      rec.full_scan_count > rec.max_full_scan) {
    defects.push("full_scan-exceeds-max");
  }
  if (rec.full_scan_active === true) {
    if (isFiniteNumber(rec.full_scan_count) &&
        rec.full_scan_count === 0) {
      defects.push("active-without-full_scan");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "full_scan_count",
    "system_full_scan_count", "team_full_scan_count", "retained_full_scan_count",
  ];
  if (rec.full_scan_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("full_scan-counts-without-active");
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
    if (rec.full_scan_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_FULL_SCAN_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_FULL_SCAN_SECTION_IDS[i];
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
            e.label_zh !== ACK_FULL_SCAN_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "full_scan" && e.available === true) {
          defects.push("full_scan-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_FULL_SCAN_LIMITS.badge_count_min ||
              v > ACK_FULL_SCAN_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_FULL_SCAN_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付全量扫描总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 全量扫描上限 999. */
export function currentAckFullScanClaim(): AckFullScanClaim {
  return {
    enabled: true,
    show_full_scan: true,
    full_scan_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_FULL_SCAN_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_FULL_SCAN_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    full_scan_count: 0,
    system_full_scan_count: 0,
    team_full_scan_count: 0,
    retained_full_scan_count: 0,
    max_full_scan: 999,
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
    clear_full_scan_opened: false,
    confirmation_required: true,
    full_scan_trail_required: true,
    full_scan_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    full_scan_reference_required: true,
    full_scan_required: true,
    export_full_scan_opened: false,
    delete_full_scan_opened: false,
    edit_full_scan_opened: false,
    full_scan_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    full_scan_append_only_required: true,
    full_scan_pagination_required: true,
    full_scan_masked_preview_only: true,
    full_scan_retention_guardrail_required: true,
    full_scan_source_retained_required: true,
    full_scan_hash_required: true,
    full_scan_count_match_required: true,
    full_scan_compare_required: true,
    full_scan_mismatch_blocks_required: true,
    full_scan_algorithm_pinned_required: true,
    full_scan_all_entries_required: true,
    full_scan_coverage_complete_required: true,
    auto_full_scan_delete_opened: false,
    full_scan_skip_opened: false,
    full_scan_gap_ignored_opened: false,
    full_scan_sampling_opened: false,
    full_scan_incremental_only_opened: false,
    full_scan_mismatch_ignored_opened: false,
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

/** 全量扫描布局: 合法且 enabled/show_full_scan 时按列切分
 *  可用节 id 行; 不合法/disabled/藏全量扫描返回空数组. */
export function ackFullScanLayout(claim: unknown): string[][] {
  if (!validateAckFullScanClaim(claim).ok) return [];
  const c = claim as AckFullScanClaim;
  if (!c.enabled || !c.show_full_scan) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待全量扫描百分比: 合法启用且全量扫描启用、全量扫描数 >0 才出
 *  待全量扫描占全量扫描 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackFullScanEnabledPct(claim: unknown): number | null {
  if (!validateAckFullScanClaim(claim).ok) return null;
  const c = claim as AckFullScanClaim;
  if (!c.enabled || !c.full_scan_active ||
      c.full_scan_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.full_scan_count) * 100);
}

/** 全量扫描摘要: 合法启用才出档位/周期/待全量扫描串, 非法空串. */
export function ackFullScanSummary(claim: unknown): string {
  if (!validateAckFullScanClaim(claim).ok) return "";
  const c = claim as AckFullScanClaim;
  if (!c.enabled) return "";
  const state = c.full_scan_active
    ? `${c.verified_done_count}条已全量扫描`
    : "暂无全量扫描记录 · 真建仓待点头";
  return `全量扫描 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 全量扫描留痕 · 全量扫描不可篡改 · 全量扫描须引用原通知 · 全量扫描须确认回执 · 全量扫描须确认 · 全量扫描只追加不改删 · 全量扫描须引用原通知 · 全量扫描分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 全量扫描源数据保留不删·全量扫描须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·全量扫描须扫全部条目·覆盖须完整不漏扫·缺口不许忽略放行·不许抽样冒充全量·不许只增量冒充全量 · 到期不自动删除 · 外部发送未开通 · 全量扫描未开通 · 不自动扣费`;
}

/** 规划全量扫描: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckFullScan(opts: {
  tier?: string; billingCycle?: string; showAckFullScan?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckFullScan", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckFullScan", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckFullScanClaim = {
    ...currentAckFullScanClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckFullScan !== undefined
      ? { show_full_scan: opts.showAckFullScan } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckFullScanClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackFullScanLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackFullScanSummary(claim)
      : "全量扫描静止（减少动态）",
  };
}
