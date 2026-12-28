// Cockpit grace entry core — 宽限入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删, 宽限期内保留
// 数据不立刻降级删除; 超额计费/自动扣费未开通).
// 与 overage-entry 分工: 那核管超额量/事件面, 本核管
// 宽限面 (宽限期限、已用/剩余天数、到期提醒与宽限回执灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false, sellable=0 until Commander acceptance. Not deployed.
export const GRACE_SECTION_IDS = [
  "overview", "deadline", "handling", "receipt",
] as const;
export type GraceSectionId = (typeof GRACE_SECTION_IDS)[number];

export const GRACE_SECTION_LABELS_ZH:
  Record<GraceSectionId, string> = {
  "overview": "宽限总览",
  "deadline": "宽限期限",
  "handling": "宽限处理",
  "receipt": "宽限回执",
};

export const GRACE_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type GraceTier = (typeof GRACE_TIERS)[number];

export const GRACE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type GraceBillingCycle =
  (typeof GRACE_BILLING_CYCLES)[number];

export const GRACE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  event_count_min: 0, event_count_max: 9999,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  grace_days_min: 0, grace_days_max: 90,
  reminder_count_min: 0, reminder_count_max: 99,
  max_reminders_min: 1, max_reminders_max: 10,
} as const;

export interface GraceSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface GraceEntryClaim {
  enabled: boolean;
  show_grace: boolean;
  in_grace: boolean;
  tier: string;
  billing_cycle: string;
  sections: GraceSectionEntry[];
  pending_event_count: number;
  resolved_event_count: number;
  grace_days: number;
  grace_elapsed_days: number;
  grace_remaining_days: number;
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
  grace_receipt_issued: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  sellable: 0;
  price: number | null;
}

export interface GraceEntryVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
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
  "enabled", "show_grace", "in_grace", "tier", "billing_cycle",
  "sections", "pending_event_count", "resolved_event_count",
  "grace_days", "grace_elapsed_days", "grace_remaining_days",
  "reminder_count", "max_reminders",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "grace_receipt_issued", "columns",
  "facade_ready", "accepted", "purchasable", "sellable", "price",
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

/** 严格校验宽限入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_grace/in_grace 严格 boolean;
 *  tier 四档、billing_cycle 四周期白名单大小写敏感;
 *  sections 恰四节顺序/中文标签钉死, 宽限总览恒可见、
 *  宽限回执恒灰锁 (回执未开通不冒充已发回执),
 *  badge_count 整数 0..999; 宽限中已用+剩余恒等于宽限期
 *  且剩余恒 >=1、待处理恒 >0, 非宽限已用/剩余/提醒恒 0;
 *  reminder_count 不超 max_reminders; period/days 与
 *  warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/receipt-issued 恒严格
 *  false, 未建仓时事件/提醒计数恒 0 且不许宽限中;
 *  columns 整数 1..4; 冒充数拒; facade/accepted/
 *  purchasable 恒严格 false; sellable 恒严格 0; price 恒 null. Fail-closed. */
export function validateGraceEntryClaim(
  input: unknown,
): GraceEntryVerdict {
  const defects: string[] = [];
  const done = (): GraceEntryVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "show_grace", "in_grace"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(GRACE_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(GRACE_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "grace-values-hardcoded"],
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
    ["grace_receipt_issued", "grace-receipt-issued-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of ["pending_event_count", "resolved_event_count"]) {
    checkIntRange(rec, k,
      GRACE_ENTRY_LIMITS.event_count_min,
      GRACE_ENTRY_LIMITS.event_count_max, defects);
  }
  for (const k of [
    "grace_days", "grace_elapsed_days", "grace_remaining_days",
  ]) {
    checkIntRange(rec, k,
      GRACE_ENTRY_LIMITS.grace_days_min,
      GRACE_ENTRY_LIMITS.grace_days_max, defects);
  }
  checkIntRange(rec, "reminder_count",
    GRACE_ENTRY_LIMITS.reminder_count_min,
    GRACE_ENTRY_LIMITS.reminder_count_max, defects);
  checkIntRange(rec, "max_reminders",
    GRACE_ENTRY_LIMITS.max_reminders_min,
    GRACE_ENTRY_LIMITS.max_reminders_max, defects);
  checkIntRange(rec, "period_days",
    GRACE_ENTRY_LIMITS.period_days_min,
    GRACE_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    GRACE_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      GRACE_ENTRY_LIMITS.threshold_pct_min,
      GRACE_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    GRACE_ENTRY_LIMITS.columns_min,
    GRACE_ENTRY_LIMITS.columns_max, defects);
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
  if (rec.in_grace === true) {
    if (isFiniteNumber(rec.pending_event_count) &&
        rec.pending_event_count === 0) {
      defects.push("in-grace-without-pending");
    }
    if (isFiniteNumber(rec.grace_remaining_days) &&
        rec.grace_remaining_days === 0) {
      defects.push("in-grace-without-remaining");
    }
    if (isFiniteNumber(rec.grace_days) &&
        isFiniteNumber(rec.grace_elapsed_days) &&
        isFiniteNumber(rec.grace_remaining_days) &&
        rec.grace_elapsed_days + rec.grace_remaining_days !==
          rec.grace_days) {
      defects.push("grace-days-mismatch");
    }
  }
  if (rec.in_grace === false) {
    for (const k of [
      "grace_elapsed_days", "grace_remaining_days", "reminder_count",
    ]) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("grace-counts-without-grace");
        break;
      }
    }
  }
  if (rec.warehouse_created === false) {
    for (const k of [
      "pending_event_count", "resolved_event_count", "reminder_count",
    ]) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("counts-before-creation");
        break;
      }
    }
    if (rec.in_grace === true) {
      defects.push("in-grace-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== GRACE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = GRACE_SECTION_IDS[i];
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
            e.label_zh !== GRACE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "receipt" && e.available === true) {
          defects.push("receipt-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < GRACE_ENTRY_LIMITS.badge_count_min ||
              v > GRACE_ENTRY_LIMITS.badge_count_max) {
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
  if (rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档月付宽限总览可见, 期限/处理/
 *  回执灰置待真建仓点头, 事件计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 宽限 7 天非宽限中, 提醒上限 3. */
export function currentGraceEntryClaim(): GraceEntryClaim {
  return {
    enabled: true,
    show_grace: true,
    in_grace: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: GRACE_SECTION_IDS.map((id) => ({
      id,
      label_zh: GRACE_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    pending_event_count: 0,
    resolved_event_count: 0,
    grace_days: 7,
    grace_elapsed_days: 0,
    grace_remaining_days: 0,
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
    grace_receipt_issued: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    sellable: 0,
    price: null,
  };
}

/** 宽限入口布局: 合法且 enabled/show_grace 时按列切分
 *  可用节 id 行; 不合法/disabled/藏宽限返回空数组. */
export function graceEntryLayout(claim: unknown): string[][] {
  if (!validateGraceEntryClaim(claim).ok) return [];
  const c = claim as GraceEntryClaim;
  if (!c.enabled || !c.show_grace) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 宽限已用百分比: 合法启用且宽限中、宽限期 >0 才出
 *  0..100 整数; 非宽限/非法/disabled 返回 null 不冒充 0%. */
export function graceElapsedPct(claim: unknown): number | null {
  if (!validateGraceEntryClaim(claim).ok) return null;
  const c = claim as GraceEntryClaim;
  if (!c.enabled || !c.in_grace || c.grace_days <= 0) return null;
  return Math.round((c.grace_elapsed_days / c.grace_days) * 100);
}

/** 宽限入口摘要: 合法启用才出档位/周期/宽限串, 非法空串. */
export function graceEntrySummary(claim: unknown): string {
  if (!validateGraceEntryClaim(claim).ok) return "";
  const c = claim as GraceEntryClaim;
  if (!c.enabled) return "";
  const state = c.in_grace
    ? `宽限中剩余${c.grace_remaining_days}天`
    : c.pending_event_count > 0
      ? `待处理${c.pending_event_count}件`
      : "暂无宽限 · 真建仓待点头";
  return `宽限 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · 宽限期${c.grace_days}天 · 不自动扣费 · 到期降级保留不删`;
}

/** 规划宽限入口: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitGraceEntry(opts: {
  tier?: string; billingCycle?: string; showGrace?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, sellable: 0 as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showGrace", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showGrace", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: GraceEntryClaim = {
    ...currentGraceEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showGrace !== undefined
      ? { show_grace: opts.showGrace } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateGraceEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: graceEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? graceEntrySummary(claim)
      : "宽限入口静止（减少动态）",
  };
}
