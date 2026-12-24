// Cockpit reminder entry core — 提醒入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删, 宽限提醒只作站内预检
// 数据不立刻降级删除; 超额计费/自动扣费未开通).
// 与 grace-entry 分工: 那核管宽限期限面, 本核管
// 提醒面 (提醒计划、间隔、下次提醒与提醒记录灰锁; 外部发送未开通).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const REMINDER_SECTION_IDS = [
  "overview", "schedule", "channels", "history",
] as const;
export type ReminderSectionId = (typeof REMINDER_SECTION_IDS)[number];

export const REMINDER_SECTION_LABELS_ZH:
  Record<ReminderSectionId, string> = {
  "overview": "提醒总览",
  "schedule": "提醒计划",
  "channels": "提醒渠道",
  "history": "提醒记录",
};

export const REMINDER_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type ReminderTier = (typeof REMINDER_TIERS)[number];

export const REMINDER_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type ReminderBillingCycle =
  (typeof REMINDER_BILLING_CYCLES)[number];

export const REMINDER_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  event_count_min: 0, event_count_max: 9999,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  reminder_interval_days_min: 1, reminder_interval_days_max: 30,
  reminder_count_min: 0, reminder_count_max: 99,
  max_reminders_min: 1, max_reminders_max: 10,
} as const;

export interface ReminderSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface ReminderEntryClaim {
  enabled: boolean;
  show_reminders: boolean;
  reminders_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: ReminderSectionEntry[];
  pending_reminder_count: number;
  sent_reminder_count: number;
  reminder_interval_days: number;
  scheduled_reminder_count: number;
  days_until_next_reminder: number;
  reminder_count: number;
  max_reminders: number;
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
  external_reminder_sent: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface ReminderEntryVerdict {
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
  "enabled", "show_reminders", "reminders_active", "tier", "billing_cycle",
  "sections", "pending_reminder_count", "sent_reminder_count",
  "reminder_interval_days", "scheduled_reminder_count", "days_until_next_reminder",
  "reminder_count", "max_reminders",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "external_reminder_sent", "columns",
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

/** 严格校验提醒入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_reminders/reminders_active 严格 boolean;
 *  tier 四档、billing_cycle 四周期白名单大小写敏感;
 *  sections 恰四节顺序/中文标签钉死, 提醒总览恒可见、
 *  提醒记录恒灰锁 (外部发送未开通不冒充已有记录),
 *  badge_count 整数 0..999; 已发+待提醒恒等于计划数且
 *  计划不超上限, 启用恒有待提醒, 未启用计数恒 0;
 *  reminder_count 不超 max_reminders; period/days 与
 *  warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/external-sent 恒严格
 *  false, 未建仓时提醒计数恒 0 且不许启用提醒;
 *  columns 整数 1..4; 冒充数拒; facade/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validateReminderEntryClaim(
  input: unknown,
): ReminderEntryVerdict {
  const defects: string[] = [];
  const done = (): ReminderEntryVerdict => ({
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
  for (const k of ["enabled", "show_reminders", "reminders_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(REMINDER_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(REMINDER_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "reminder-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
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
    ["external_reminder_sent", "external-reminder-sent-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of ["pending_reminder_count", "sent_reminder_count"]) {
    checkIntRange(rec, k,
      REMINDER_ENTRY_LIMITS.event_count_min,
      REMINDER_ENTRY_LIMITS.event_count_max, defects);
  }
  checkIntRange(rec, "reminder_interval_days",
    REMINDER_ENTRY_LIMITS.reminder_interval_days_min,
    REMINDER_ENTRY_LIMITS.reminder_interval_days_max, defects);
  checkIntRange(rec, "scheduled_reminder_count",
    REMINDER_ENTRY_LIMITS.reminder_count_min,
    REMINDER_ENTRY_LIMITS.reminder_count_max, defects);
  checkIntRange(rec, "days_until_next_reminder", 0,
    REMINDER_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "reminder_count",
    REMINDER_ENTRY_LIMITS.reminder_count_min,
    REMINDER_ENTRY_LIMITS.reminder_count_max, defects);
  checkIntRange(rec, "max_reminders",
    REMINDER_ENTRY_LIMITS.max_reminders_min,
    REMINDER_ENTRY_LIMITS.max_reminders_max, defects);
  checkIntRange(rec, "period_days",
    REMINDER_ENTRY_LIMITS.period_days_min,
    REMINDER_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    REMINDER_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      REMINDER_ENTRY_LIMITS.threshold_pct_min,
      REMINDER_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    REMINDER_ENTRY_LIMITS.columns_min,
    REMINDER_ENTRY_LIMITS.columns_max, defects);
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
  if (isFiniteNumber(rec.reminder_count) &&
      isFiniteNumber(rec.max_reminders) &&
      rec.reminder_count > rec.max_reminders) {
    defects.push("reminders-exceed-max");
  }
  if (isFiniteNumber(rec.sent_reminder_count) &&
      isFiniteNumber(rec.pending_reminder_count) &&
      isFiniteNumber(rec.scheduled_reminder_count) &&
      rec.sent_reminder_count + rec.pending_reminder_count !==
        rec.scheduled_reminder_count) {
    defects.push("reminder-counts-mismatch");
  }
  if (isFiniteNumber(rec.scheduled_reminder_count) &&
      isFiniteNumber(rec.max_reminders) &&
      rec.scheduled_reminder_count > rec.max_reminders) {
    defects.push("scheduled-exceeds-max");
  }
  if (isFiniteNumber(rec.days_until_next_reminder) &&
      isFiniteNumber(rec.days_remaining) &&
      rec.days_until_next_reminder > rec.days_remaining) {
    defects.push("next-reminder-after-expiry");
  }
  if (rec.reminders_active === true) {
    if (isFiniteNumber(rec.pending_reminder_count) &&
        rec.pending_reminder_count === 0) {
      defects.push("active-without-pending");
    }
    if (isFiniteNumber(rec.scheduled_reminder_count) &&
        rec.scheduled_reminder_count === 0) {
      defects.push("active-without-schedule");
    }
  }
  if (rec.reminders_active === false) {
    for (const k of [
      "scheduled_reminder_count", "pending_reminder_count",
      "sent_reminder_count", "reminder_count",
      "days_until_next_reminder",
    ]) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("reminder-counts-without-active");
        break;
      }
    }
  }
  if (rec.warehouse_created === false) {
    for (const k of [
      "pending_reminder_count", "sent_reminder_count",
      "scheduled_reminder_count", "reminder_count",
    ]) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("counts-before-creation");
        break;
      }
    }
    if (rec.reminders_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== REMINDER_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = REMINDER_SECTION_IDS[i];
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
            e.label_zh !== REMINDER_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "history" && e.available === true) {
          defects.push("history-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < REMINDER_ENTRY_LIMITS.badge_count_min ||
              v > REMINDER_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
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

/** 当前默认声明: 免费档月付提醒总览可见, 计划/渠道/
 *  记录灰置待真建仓点头, 提醒计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 间隔 7 天未启用, 提醒上限 3. */
export function currentReminderEntryClaim(): ReminderEntryClaim {
  return {
    enabled: true,
    show_reminders: true,
    reminders_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: REMINDER_SECTION_IDS.map((id) => ({
      id,
      label_zh: REMINDER_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    pending_reminder_count: 0,
    sent_reminder_count: 0,
    reminder_interval_days: 7,
    scheduled_reminder_count: 0,
    days_until_next_reminder: 0,
    reminder_count: 0,
    max_reminders: 3,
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
    external_reminder_sent: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 提醒入口布局: 合法且 enabled/show_reminders 时按列切分
 *  可用节 id 行; 不合法/disabled/藏提醒返回空数组. */
export function reminderEntryLayout(claim: unknown): string[][] {
  if (!validateReminderEntryClaim(claim).ok) return [];
  const c = claim as ReminderEntryClaim;
  if (!c.enabled || !c.show_reminders) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 提醒计划百分比: 合法启用且提醒启用、计划数 >0 才出
 *  已发占计划 0..100 整数; 未启用/非法/disabled 返 null. */
export function reminderSchedulePct(claim: unknown): number | null {
  if (!validateReminderEntryClaim(claim).ok) return null;
  const c = claim as ReminderEntryClaim;
  if (!c.enabled || !c.reminders_active ||
      c.scheduled_reminder_count <= 0) return null;
  return Math.round(
    (c.sent_reminder_count / c.scheduled_reminder_count) * 100);
}

/** 提醒入口摘要: 合法启用才出档位/周期/提醒串, 非法空串. */
export function reminderEntrySummary(claim: unknown): string {
  if (!validateReminderEntryClaim(claim).ok) return "";
  const c = claim as ReminderEntryClaim;
  if (!c.enabled) return "";
  const state = c.reminders_active
    ? `下次提醒${c.days_until_next_reminder}天后`
    : c.pending_reminder_count > 0
      ? `待提醒${c.pending_reminder_count}件`
      : "暂无提醒 · 真建仓待点头";
  return `提醒 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · 提醒间隔${c.reminder_interval_days}天 · 外部发送未开通 · 不自动扣费`;
}

/** 规划提醒入口: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitReminderEntry(opts: {
  tier?: string; billingCycle?: string; showReminders?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showReminders", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showReminders", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: ReminderEntryClaim = {
    ...currentReminderEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showReminders !== undefined
      ? { show_reminders: opts.showReminders } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateReminderEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: reminderEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? reminderEntrySummary(claim)
      : "提醒入口静止（减少动态）",
  };
}
