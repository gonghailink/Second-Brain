// Cockpit ack-recovery core — 回执恢复入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/恢复/清空恢复未开通).
// 与 ack-escalate 分工: 那核管回执升级面 (5分钟未恢复升级),
// 本核管回执恢复面 (恢复即停敲清停摆、恢复时长记账、恢复合并例行信不单独发、
// 恢复须清停摆状态、恢复留痕、恢复不可篡改、
// 恢复须引用原停摆)
// (恢复总览、系统恢复、团队恢复与恢复记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_RECOVERY_SECTION_IDS = [
  "overview", "system", "team", "recovery",
] as const;
export type AckRecoverySectionId = (typeof ACK_RECOVERY_SECTION_IDS)[number];

export const ACK_RECOVERY_SECTION_LABELS_ZH:
  Record<AckRecoverySectionId, string> = {
  "overview": "恢复总览",
  "system": "系统恢复",
  "team": "团队恢复",
  "recovery": "恢复记录",
};

export const ACK_RECOVERY_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckRecoveryTier = (typeof ACK_RECOVERY_TIERS)[number];

export const ACK_RECOVERY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckRecoveryBillingCycle =
  (typeof ACK_RECOVERY_BILLING_CYCLES)[number];

export const ACK_RECOVERY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  recovery_count_min: 0, recovery_count_max: 9999,
  max_recovery_min: 1, max_recovery_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckRecoverySectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckRecoveryClaim {
  enabled: boolean;
  show_recovery: boolean;
  recovery_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckRecoverySectionEntry[];
  recovered_count: number;
  pending_count: number;
  recovery_count: number;
  system_recovery_count: number;
  team_recovery_count: number;
  archived_recovery_count: number;
  max_recovery: number;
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
  clear_recovery_opened: boolean;
  confirmation_required: boolean;
  recovery_trail_required: boolean;
  recovery_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  recovery_reference_required: boolean;
  recovery_required: boolean;
  export_recovery_opened: boolean;
  delete_recovery_opened: boolean;
  recovery_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  recovery_duration_recorded_required: boolean;
  recovery_stop_knocking_required: boolean;
  recovery_clear_stall_required: boolean;
  recovery_merged_into_routine_required: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckRecoveryVerdict {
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
  "enabled", "show_recovery", "recovery_active", "tier", "billing_cycle",
  "sections", "recovered_count", "pending_count",
  "recovery_count", "system_recovery_count", "team_recovery_count",
  "archived_recovery_count",
  "max_recovery", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_recovery_opened",
  "confirmation_required", "recovery_trail_required",
  "recovery_immutable", "commander_notification_required", "commander_ack_required",
  "recovery_reference_required", "recovery_required",
  "export_recovery_opened", "delete_recovery_opened", "recovery_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "recovery_duration_recorded_required",
  "recovery_stop_knocking_required",
  "recovery_clear_stall_required",
  "recovery_merged_into_routine_required",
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

/** 严格校验恢复声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_recovery/recovery_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 恢复总览恒
 *  可见、恢复记录恒灰锁 (恢复未开通不冒充已有恢复记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(恢复数,999); 可见+隐藏恒等于恢复数且
 *  系统恢复+团队恢复恒等于恢复数, 归档不超恢复数,
 *  未启用计数恒 0; 恢复数不超 max_recovery; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  recovery-trail/recovery-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-recovery/delete-recovery/recovery/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用恢复;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckRecoveryClaim(
  input: unknown,
): AckRecoveryVerdict {
  const defects: string[] = [];
  const done = (): AckRecoveryVerdict => ({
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
  for (const k of ["enabled", "show_recovery", "recovery_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_RECOVERY_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_RECOVERY_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "recovery-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["recovery_trail_required", "recovery-trail-required-denied"],
    ["recovery_immutable", "recovery-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["recovery_reference_required", "recovery-reference-required-denied"],
    ["recovery_required", "recovery-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["recovery_duration_recorded_required", "recovery-duration-recorded-required-denied"],
    ["recovery_stop_knocking_required", "recovery-stop-knocking-required-denied"],
    ["recovery_clear_stall_required", "recovery-clear-stall-required-denied"],
    ["recovery_merged_into_routine_required", "recovery-merged-into-routine-required-denied"],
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
    ["clear_recovery_opened", "clear-recovery-opened-claimed"],
    ["export_recovery_opened", "export-recovery-opened-claimed"],
    ["delete_recovery_opened", "delete-recovery-opened-claimed"],
    ["recovery_opened", "recovery-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "recovered_count", "pending_count", "recovery_count",
    "system_recovery_count", "team_recovery_count", "archived_recovery_count",
  ]) {
    checkIntRange(rec, k,
      ACK_RECOVERY_LIMITS.recovery_count_min,
      ACK_RECOVERY_LIMITS.recovery_count_max, defects);
  }
  checkIntRange(rec, "max_recovery",
    ACK_RECOVERY_LIMITS.max_recovery_min,
    ACK_RECOVERY_LIMITS.max_recovery_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_RECOVERY_LIMITS.retention_days_min,
    ACK_RECOVERY_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_RECOVERY_LIMITS.review_window_days_min,
    ACK_RECOVERY_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_RECOVERY_LIMITS.remind_after_minutes_min,
    ACK_RECOVERY_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_RECOVERY_LIMITS.escalate_after_minutes_min,
    ACK_RECOVERY_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_RECOVERY_LIMITS.period_days_min,
    ACK_RECOVERY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_RECOVERY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_RECOVERY_LIMITS.threshold_pct_min,
      ACK_RECOVERY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_RECOVERY_LIMITS.columns_min,
    ACK_RECOVERY_LIMITS.columns_max, defects);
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
  if (isFiniteNumber(rec.recovered_count) &&
      isFiniteNumber(rec.pending_count) &&
      isFiniteNumber(rec.recovery_count) &&
      rec.recovered_count + rec.pending_count !==
        rec.recovery_count) {
    defects.push("recovery-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_recovery_count) &&
      isFiniteNumber(rec.team_recovery_count) &&
      isFiniteNumber(rec.recovery_count) &&
      rec.system_recovery_count + rec.team_recovery_count !==
        rec.recovery_count) {
    defects.push("recovery-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.archived_recovery_count) &&
      isFiniteNumber(rec.recovery_count) &&
      rec.archived_recovery_count > rec.recovery_count) {
    defects.push("archived-recovery-exceeds-recovery");
  }
  if (isFiniteNumber(rec.recovery_count) &&
      isFiniteNumber(rec.max_recovery) &&
      rec.recovery_count > rec.max_recovery) {
    defects.push("recovery-exceeds-max");
  }
  if (rec.recovery_active === true) {
    if (isFiniteNumber(rec.recovery_count) &&
        rec.recovery_count === 0) {
      defects.push("active-without-recovery");
    }
  }
  const countKeys = [
    "recovered_count", "pending_count", "recovery_count",
    "system_recovery_count", "team_recovery_count", "archived_recovery_count",
  ];
  if (rec.recovery_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("recovery-counts-without-active");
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
    if (rec.recovery_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_RECOVERY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_RECOVERY_SECTION_IDS[i];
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
            e.label_zh !== ACK_RECOVERY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "recovery" && e.available === true) {
          defects.push("recovery-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_RECOVERY_LIMITS.badge_count_min ||
              v > ACK_RECOVERY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_RECOVERY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付恢复总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 恢复上限 999. */
export function currentAckRecoveryClaim(): AckRecoveryClaim {
  return {
    enabled: true,
    show_recovery: true,
    recovery_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_RECOVERY_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_RECOVERY_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    recovered_count: 0,
    pending_count: 0,
    recovery_count: 0,
    system_recovery_count: 0,
    team_recovery_count: 0,
    archived_recovery_count: 0,
    max_recovery: 999,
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
    clear_recovery_opened: false,
    confirmation_required: true,
    recovery_trail_required: true,
    recovery_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    recovery_reference_required: true,
    recovery_required: true,
    export_recovery_opened: false,
    delete_recovery_opened: false,
    recovery_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    recovery_duration_recorded_required: true,
    recovery_stop_knocking_required: true,
    recovery_clear_stall_required: true,
    recovery_merged_into_routine_required: true,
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

/** 恢复布局: 合法且 enabled/show_recovery 时按列切分
 *  可用节 id 行; 不合法/disabled/藏恢复返回空数组. */
export function ackRecoveryLayout(claim: unknown): string[][] {
  if (!validateAckRecoveryClaim(claim).ok) return [];
  const c = claim as AckRecoveryClaim;
  if (!c.enabled || !c.show_recovery) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待恢复百分比: 合法启用且恢复启用、恢复数 >0 才出
 *  待恢复占恢复 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackRecoveryEnabledPct(claim: unknown): number | null {
  if (!validateAckRecoveryClaim(claim).ok) return null;
  const c = claim as AckRecoveryClaim;
  if (!c.enabled || !c.recovery_active ||
      c.recovery_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.recovery_count) * 100);
}

/** 恢复摘要: 合法启用才出档位/周期/待恢复串, 非法空串. */
export function ackRecoverySummary(claim: unknown): string {
  if (!validateAckRecoveryClaim(claim).ok) return "";
  const c = claim as AckRecoveryClaim;
  if (!c.enabled) return "";
  const state = c.recovery_active
    ? `${c.recovered_count}条已恢复`
    : "暂无恢复记录 · 真建仓待点头";
  return `恢复 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 恢复留痕 · 恢复不可篡改 · 恢复须引用原停摆 · 恢复须确认回执 · 恢复须确认 · 恢复后停敲不再连敲 · 恢复时长须记账 · 恢复须清停摆状态 · 恢复合并下一封例行信不单独发 · 外部发送未开通 · 恢复未开通 · 不自动扣费`;
}

/** 规划恢复: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckRecovery(opts: {
  tier?: string; billingCycle?: string; showAckRecovery?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckRecovery", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckRecovery", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckRecoveryClaim = {
    ...currentAckRecoveryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckRecovery !== undefined
      ? { show_recovery: opts.showAckRecovery } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckRecoveryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackRecoveryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackRecoverySummary(claim)
      : "恢复静止（减少动态）",
  };
}
