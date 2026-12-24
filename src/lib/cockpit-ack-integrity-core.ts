// Cockpit ack-integrity core — 回执完整性入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/完整性/清空完整性未开通).
// 与 ack-manifest 分工: 那核管回执清单面,
// 本核管回执完整性面 (完整性须全量扫描、链条须连续不断、缺口不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (完整性源数据保留不删·完整性须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、完整性只追加不改删、完整性须引用原通知、
// 完整性分页查看、仅掩码预览、保留护栏防误删对账证据、
// 完整性留痕、完整性不可篡改)
// (完整性总览、系统完整性、团队完整性与完整性记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_INTEGRITY_SECTION_IDS = [
  "overview", "system", "team", "integrity",
] as const;
export type AckIntegritySectionId = (typeof ACK_INTEGRITY_SECTION_IDS)[number];

export const ACK_INTEGRITY_SECTION_LABELS_ZH:
  Record<AckIntegritySectionId, string> = {
  "overview": "完整性总览",
  "system": "系统完整性",
  "team": "团队完整性",
  "integrity": "完整性记录",
};

export const ACK_INTEGRITY_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckIntegrityTier = (typeof ACK_INTEGRITY_TIERS)[number];

export const ACK_INTEGRITY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckIntegrityBillingCycle =
  (typeof ACK_INTEGRITY_BILLING_CYCLES)[number];

export const ACK_INTEGRITY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  integrity_count_min: 0, integrity_count_max: 9999,
  max_integrity_min: 1, max_integrity_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckIntegritySectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckIntegrityClaim {
  enabled: boolean;
  show_integrity: boolean;
  integrity_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckIntegritySectionEntry[];
  verified_done_count: number;
  pending_count: number;
  integrity_count: number;
  system_integrity_count: number;
  team_integrity_count: number;
  retained_integrity_count: number;
  max_integrity: number;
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
  clear_integrity_opened: boolean;
  confirmation_required: boolean;
  integrity_trail_required: boolean;
  integrity_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  integrity_reference_required: boolean;
  integrity_required: boolean;
  export_integrity_opened: boolean;
  delete_integrity_opened: boolean;
  edit_integrity_opened: boolean;
  integrity_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  integrity_append_only_required: boolean;
  integrity_pagination_required: boolean;
  integrity_masked_preview_only: boolean;
  integrity_retention_guardrail_required: boolean;
  integrity_source_retained_required: boolean;
  integrity_hash_required: boolean;
  integrity_count_match_required: boolean;
  integrity_compare_required: boolean;
  integrity_mismatch_blocks_required: boolean;
  integrity_algorithm_pinned_required: boolean;
  integrity_full_scan_required: boolean;
  integrity_chain_continuous_required: boolean;
  auto_integrity_delete_opened: boolean;
  integrity_skip_opened: boolean;
  integrity_gap_ignored_opened: boolean;
  integrity_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckIntegrityVerdict {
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
  "enabled", "show_integrity", "integrity_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "integrity_count", "system_integrity_count", "team_integrity_count",
  "retained_integrity_count",
  "max_integrity", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_integrity_opened",
  "confirmation_required", "integrity_trail_required",
  "integrity_immutable", "commander_notification_required", "commander_ack_required",
  "integrity_reference_required", "integrity_required",
  "export_integrity_opened", "delete_integrity_opened", "edit_integrity_opened", "integrity_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "integrity_append_only_required",
  "integrity_pagination_required",
  "integrity_masked_preview_only",
  "integrity_retention_guardrail_required",
  "integrity_source_retained_required", "integrity_hash_required",
  "integrity_count_match_required", "integrity_compare_required",
  "integrity_mismatch_blocks_required", "integrity_algorithm_pinned_required",
  "integrity_full_scan_required", "integrity_chain_continuous_required",
  "auto_integrity_delete_opened", "integrity_skip_opened",
  "integrity_gap_ignored_opened",
  "integrity_mismatch_ignored_opened",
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

/** 严格校验完整性声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_integrity/integrity_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 完整性总览恒
 *  可见、完整性记录恒灰锁 (完整性未开通不冒充已有完整性记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(完整性数,999); 可见+隐藏恒等于完整性数且
 *  系统完整性+团队完整性恒等于完整性数, 完整性不超完整性数,
 *  未启用计数恒 0; 完整性数不超 max_integrity; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  integrity-trail/integrity-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-integrity/delete-integrity/integrity/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用完整性;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckIntegrityClaim(
  input: unknown,
): AckIntegrityVerdict {
  const defects: string[] = [];
  const done = (): AckIntegrityVerdict => ({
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
  for (const k of ["enabled", "show_integrity", "integrity_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_INTEGRITY_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_INTEGRITY_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "integrity-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["integrity_trail_required", "integrity-trail-required-denied"],
    ["integrity_immutable", "integrity-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["integrity_reference_required", "integrity-reference-required-denied"],
    ["integrity_required", "integrity-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["integrity_append_only_required", "integrity-append-only-required-denied"],
    ["integrity_pagination_required", "integrity-pagination-required-denied"],
    ["integrity_masked_preview_only", "integrity-masked-preview-only-denied"],
    ["integrity_retention_guardrail_required", "integrity-retention-guardrail-required-denied"],
    ["integrity_source_retained_required", "integrity-source-retained-required-denied"],
    ["integrity_hash_required", "integrity-hash-required-denied"],
    ["integrity_count_match_required", "integrity-count-match-required-denied"],
    ["integrity_compare_required", "integrity-compare-required-denied"],
    ["integrity_mismatch_blocks_required", "integrity-mismatch-blocks-required-denied"],
    ["integrity_algorithm_pinned_required", "integrity-algorithm-pinned-required-denied"],
    ["integrity_full_scan_required", "integrity-full-scan-required-denied"],
    ["integrity_chain_continuous_required", "integrity-chain-continuous-required-denied"],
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
    ["clear_integrity_opened", "clear-integrity-opened-claimed"],
    ["export_integrity_opened", "export-integrity-opened-claimed"],
    ["delete_integrity_opened", "delete-integrity-opened-claimed"],
    ["edit_integrity_opened", "edit-integrity-opened-claimed"],
    ["integrity_opened", "integrity-opened-claimed"],
    ["auto_integrity_delete_opened", "auto-integrity-delete-opened-claimed"],
    ["integrity_skip_opened", "integrity-skip-opened-claimed"],
    ["integrity_gap_ignored_opened", "integrity-gap-ignored-opened-claimed"],
    ["integrity_mismatch_ignored_opened", "integrity-mismatch-ignored-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "integrity_count",
    "system_integrity_count", "team_integrity_count", "retained_integrity_count",
  ]) {
    checkIntRange(rec, k,
      ACK_INTEGRITY_LIMITS.integrity_count_min,
      ACK_INTEGRITY_LIMITS.integrity_count_max, defects);
  }
  checkIntRange(rec, "max_integrity",
    ACK_INTEGRITY_LIMITS.max_integrity_min,
    ACK_INTEGRITY_LIMITS.max_integrity_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_INTEGRITY_LIMITS.retention_days_min,
    ACK_INTEGRITY_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_INTEGRITY_LIMITS.review_window_days_min,
    ACK_INTEGRITY_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_INTEGRITY_LIMITS.remind_after_minutes_min,
    ACK_INTEGRITY_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_INTEGRITY_LIMITS.escalate_after_minutes_min,
    ACK_INTEGRITY_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_INTEGRITY_LIMITS.period_days_min,
    ACK_INTEGRITY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_INTEGRITY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_INTEGRITY_LIMITS.threshold_pct_min,
      ACK_INTEGRITY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_INTEGRITY_LIMITS.columns_min,
    ACK_INTEGRITY_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.integrity_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.integrity_count) {
    defects.push("integrity-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_integrity_count) &&
      isFiniteNumber(rec.team_integrity_count) &&
      isFiniteNumber(rec.integrity_count) &&
      rec.system_integrity_count + rec.team_integrity_count !==
        rec.integrity_count) {
    defects.push("integrity-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_integrity_count) &&
      isFiniteNumber(rec.integrity_count) &&
      rec.retained_integrity_count > rec.integrity_count) {
    defects.push("verified-integrity-exceeds-integrity");
  }
  if (isFiniteNumber(rec.integrity_count) &&
      isFiniteNumber(rec.max_integrity) &&
      rec.integrity_count > rec.max_integrity) {
    defects.push("integrity-exceeds-max");
  }
  if (rec.integrity_active === true) {
    if (isFiniteNumber(rec.integrity_count) &&
        rec.integrity_count === 0) {
      defects.push("active-without-integrity");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "integrity_count",
    "system_integrity_count", "team_integrity_count", "retained_integrity_count",
  ];
  if (rec.integrity_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("integrity-counts-without-active");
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
    if (rec.integrity_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_INTEGRITY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_INTEGRITY_SECTION_IDS[i];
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
            e.label_zh !== ACK_INTEGRITY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "integrity" && e.available === true) {
          defects.push("integrity-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_INTEGRITY_LIMITS.badge_count_min ||
              v > ACK_INTEGRITY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_INTEGRITY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付完整性总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 完整性上限 999. */
export function currentAckIntegrityClaim(): AckIntegrityClaim {
  return {
    enabled: true,
    show_integrity: true,
    integrity_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_INTEGRITY_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_INTEGRITY_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    integrity_count: 0,
    system_integrity_count: 0,
    team_integrity_count: 0,
    retained_integrity_count: 0,
    max_integrity: 999,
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
    clear_integrity_opened: false,
    confirmation_required: true,
    integrity_trail_required: true,
    integrity_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    integrity_reference_required: true,
    integrity_required: true,
    export_integrity_opened: false,
    delete_integrity_opened: false,
    edit_integrity_opened: false,
    integrity_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    integrity_append_only_required: true,
    integrity_pagination_required: true,
    integrity_masked_preview_only: true,
    integrity_retention_guardrail_required: true,
    integrity_source_retained_required: true,
    integrity_hash_required: true,
    integrity_count_match_required: true,
    integrity_compare_required: true,
    integrity_mismatch_blocks_required: true,
    integrity_algorithm_pinned_required: true,
    integrity_full_scan_required: true,
    integrity_chain_continuous_required: true,
    auto_integrity_delete_opened: false,
    integrity_skip_opened: false,
    integrity_gap_ignored_opened: false,
    integrity_mismatch_ignored_opened: false,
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

/** 完整性布局: 合法且 enabled/show_integrity 时按列切分
 *  可用节 id 行; 不合法/disabled/藏完整性返回空数组. */
export function ackIntegrityLayout(claim: unknown): string[][] {
  if (!validateAckIntegrityClaim(claim).ok) return [];
  const c = claim as AckIntegrityClaim;
  if (!c.enabled || !c.show_integrity) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待完整性百分比: 合法启用且完整性启用、完整性数 >0 才出
 *  待完整性占完整性 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackIntegrityEnabledPct(claim: unknown): number | null {
  if (!validateAckIntegrityClaim(claim).ok) return null;
  const c = claim as AckIntegrityClaim;
  if (!c.enabled || !c.integrity_active ||
      c.integrity_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.integrity_count) * 100);
}

/** 完整性摘要: 合法启用才出档位/周期/待完整性串, 非法空串. */
export function ackIntegritySummary(claim: unknown): string {
  if (!validateAckIntegrityClaim(claim).ok) return "";
  const c = claim as AckIntegrityClaim;
  if (!c.enabled) return "";
  const state = c.integrity_active
    ? `${c.verified_done_count}条已完整性`
    : "暂无完整性记录 · 真建仓待点头";
  return `完整性 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 完整性留痕 · 完整性不可篡改 · 完整性须引用原通知 · 完整性须确认回执 · 完整性须确认 · 完整性只追加不改删 · 完整性须引用原通知 · 完整性分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 完整性源数据保留不删·完整性须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·完整性须全量扫描·链条须连续不断·缺口不许忽略放行 · 到期不自动删除 · 外部发送未开通 · 完整性未开通 · 不自动扣费`;
}

/** 规划完整性: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckIntegrity(opts: {
  tier?: string; billingCycle?: string; showAckIntegrity?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckIntegrity", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckIntegrity", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckIntegrityClaim = {
    ...currentAckIntegrityClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckIntegrity !== undefined
      ? { show_integrity: opts.showAckIntegrity } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckIntegrityClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackIntegrityLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackIntegritySummary(claim)
      : "完整性静止（减少动态）",
  };
}
