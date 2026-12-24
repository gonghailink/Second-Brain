// Cockpit ack-remind core — 回执提醒入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/提醒/清空提醒未开通).
// 与 ack-timeout 分工: 那核管回执超时面,
// 本核管回执提醒面 (1分钟提醒、同一停摆只提醒一次、
// 提醒留痕、提醒不可篡改、提醒须引用原通知、
// 提醒后未恢复须升级、恢复合并例行信)
// (提醒总览、系统提醒、团队提醒与提醒记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_REMIND_SECTION_IDS = [
  "overview", "system", "team", "remind",
] as const;
export type AckRemindSectionId = (typeof ACK_REMIND_SECTION_IDS)[number];

export const ACK_REMIND_SECTION_LABELS_ZH:
  Record<AckRemindSectionId, string> = {
  "overview": "提醒总览",
  "system": "系统提醒",
  "team": "团队提醒",
  "remind": "提醒记录",
};

export const ACK_REMIND_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckRemindTier = (typeof ACK_REMIND_TIERS)[number];

export const ACK_REMIND_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckRemindBillingCycle =
  (typeof ACK_REMIND_BILLING_CYCLES)[number];

export const ACK_REMIND_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  remind_count_min: 0, remind_count_max: 9999,
  max_remind_min: 1, max_remind_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckRemindSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckRemindClaim {
  enabled: boolean;
  show_remind: boolean;
  remind_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckRemindSectionEntry[];
  reminded_count: number;
  pending_count: number;
  remind_count: number;
  system_remind_count: number;
  team_remind_count: number;
  archived_remind_count: number;
  max_remind: number;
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
  clear_remind_opened: boolean;
  confirmation_required: boolean;
  remind_trail_required: boolean;
  remind_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  remind_reference_required: boolean;
  remind_escalation_required: boolean;
  export_remind_opened: boolean;
  delete_remind_opened: boolean;
  remind_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  remind_once_per_stall_required: boolean;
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

export interface AckRemindVerdict {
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
  "enabled", "show_remind", "remind_active", "tier", "billing_cycle",
  "sections", "reminded_count", "pending_count",
  "remind_count", "system_remind_count", "team_remind_count",
  "archived_remind_count",
  "max_remind", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_remind_opened",
  "confirmation_required", "remind_trail_required",
  "remind_immutable", "commander_notification_required", "commander_ack_required",
  "remind_reference_required", "remind_escalation_required",
  "export_remind_opened", "delete_remind_opened", "remind_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "remind_once_per_stall_required",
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

/** 严格校验提醒声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_remind/remind_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 提醒总览恒
 *  可见、提醒记录恒灰锁 (提醒未开通不冒充已有提醒记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(提醒数,999); 可见+隐藏恒等于提醒数且
 *  系统提醒+团队提醒恒等于提醒数, 归档不超提醒数,
 *  未启用计数恒 0; 提醒数不超 max_remind; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  remind-trail/remind-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-remind/delete-remind/remind/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用提醒;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckRemindClaim(
  input: unknown,
): AckRemindVerdict {
  const defects: string[] = [];
  const done = (): AckRemindVerdict => ({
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
  for (const k of ["enabled", "show_remind", "remind_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_REMIND_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_REMIND_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "remind-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["remind_trail_required", "remind-trail-required-denied"],
    ["remind_immutable", "remind-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["remind_reference_required", "remind-reference-required-denied"],
    ["remind_escalation_required", "remind-escalation-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["remind_once_per_stall_required", "remind-once-per-stall-required-denied"],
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
    ["clear_remind_opened", "clear-remind-opened-claimed"],
    ["export_remind_opened", "export-remind-opened-claimed"],
    ["delete_remind_opened", "delete-remind-opened-claimed"],
    ["remind_opened", "remind-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "reminded_count", "pending_count", "remind_count",
    "system_remind_count", "team_remind_count", "archived_remind_count",
  ]) {
    checkIntRange(rec, k,
      ACK_REMIND_LIMITS.remind_count_min,
      ACK_REMIND_LIMITS.remind_count_max, defects);
  }
  checkIntRange(rec, "max_remind",
    ACK_REMIND_LIMITS.max_remind_min,
    ACK_REMIND_LIMITS.max_remind_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_REMIND_LIMITS.retention_days_min,
    ACK_REMIND_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_REMIND_LIMITS.review_window_days_min,
    ACK_REMIND_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_REMIND_LIMITS.remind_after_minutes_min,
    ACK_REMIND_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_REMIND_LIMITS.escalate_after_minutes_min,
    ACK_REMIND_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_REMIND_LIMITS.period_days_min,
    ACK_REMIND_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_REMIND_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_REMIND_LIMITS.threshold_pct_min,
      ACK_REMIND_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_REMIND_LIMITS.columns_min,
    ACK_REMIND_LIMITS.columns_max, defects);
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
  if (isFiniteNumber(rec.reminded_count) &&
      isFiniteNumber(rec.pending_count) &&
      isFiniteNumber(rec.remind_count) &&
      rec.reminded_count + rec.pending_count !==
        rec.remind_count) {
    defects.push("remind-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_remind_count) &&
      isFiniteNumber(rec.team_remind_count) &&
      isFiniteNumber(rec.remind_count) &&
      rec.system_remind_count + rec.team_remind_count !==
        rec.remind_count) {
    defects.push("remind-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.archived_remind_count) &&
      isFiniteNumber(rec.remind_count) &&
      rec.archived_remind_count > rec.remind_count) {
    defects.push("archived-remind-exceeds-remind");
  }
  if (isFiniteNumber(rec.remind_count) &&
      isFiniteNumber(rec.max_remind) &&
      rec.remind_count > rec.max_remind) {
    defects.push("remind-exceeds-max");
  }
  if (rec.remind_active === true) {
    if (isFiniteNumber(rec.remind_count) &&
        rec.remind_count === 0) {
      defects.push("active-without-remind");
    }
  }
  const countKeys = [
    "reminded_count", "pending_count", "remind_count",
    "system_remind_count", "team_remind_count", "archived_remind_count",
  ];
  if (rec.remind_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("remind-counts-without-active");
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
    if (rec.remind_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_REMIND_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_REMIND_SECTION_IDS[i];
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
            e.label_zh !== ACK_REMIND_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "remind" && e.available === true) {
          defects.push("remind-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_REMIND_LIMITS.badge_count_min ||
              v > ACK_REMIND_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_REMIND_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付提醒总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 提醒上限 999. */
export function currentAckRemindClaim(): AckRemindClaim {
  return {
    enabled: true,
    show_remind: true,
    remind_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_REMIND_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_REMIND_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    reminded_count: 0,
    pending_count: 0,
    remind_count: 0,
    system_remind_count: 0,
    team_remind_count: 0,
    archived_remind_count: 0,
    max_remind: 999,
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
    clear_remind_opened: false,
    confirmation_required: true,
    remind_trail_required: true,
    remind_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    remind_reference_required: true,
    remind_escalation_required: true,
    export_remind_opened: false,
    delete_remind_opened: false,
    remind_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    remind_once_per_stall_required: true,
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

/** 提醒布局: 合法且 enabled/show_remind 时按列切分
 *  可用节 id 行; 不合法/disabled/藏提醒返回空数组. */
export function ackRemindLayout(claim: unknown): string[][] {
  if (!validateAckRemindClaim(claim).ok) return [];
  const c = claim as AckRemindClaim;
  if (!c.enabled || !c.show_remind) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待提醒百分比: 合法启用且提醒启用、提醒数 >0 才出
 *  待提醒占提醒 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackRemindEnabledPct(claim: unknown): number | null {
  if (!validateAckRemindClaim(claim).ok) return null;
  const c = claim as AckRemindClaim;
  if (!c.enabled || !c.remind_active ||
      c.remind_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.remind_count) * 100);
}

/** 提醒摘要: 合法启用才出档位/周期/待提醒串, 非法空串. */
export function ackRemindSummary(claim: unknown): string {
  if (!validateAckRemindClaim(claim).ok) return "";
  const c = claim as AckRemindClaim;
  if (!c.enabled) return "";
  const state = c.remind_active
    ? `${c.reminded_count}条已提醒`
    : "暂无提醒记录 · 真建仓待点头";
  return `提醒 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 提醒留痕 · 提醒不可篡改 · 提醒须引用原通知 · 提醒须升级 · 提醒须确认 · 同一停摆只提醒一次不连敲 · 恢复合并下一封例行信不单独发 · 外部发送未开通 · 提醒未开通 · 不自动扣费`;
}

/** 规划提醒: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckRemind(opts: {
  tier?: string; billingCycle?: string; showAckRemind?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckRemind", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckRemind", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckRemindClaim = {
    ...currentAckRemindClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckRemind !== undefined
      ? { show_remind: opts.showAckRemind } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckRemindClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackRemindLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackRemindSummary(claim)
      : "提醒静止（减少动态）",
  };
}
