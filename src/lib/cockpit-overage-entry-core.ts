// Cockpit overage entry core — 超额入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删, 超限不随意删
// 用户数据; 超额计费/自动扣费未开通, 收款等点头).
// 与 quota-entry 分工: 那核管配额上限面, 本核管超额面
// (四类超额量、超额事件、宽限处理与超额账单灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const OVERAGE_SECTION_IDS = [
  "overview", "detail", "grace", "billing",
] as const;
export type OverageSectionId = (typeof OVERAGE_SECTION_IDS)[number];

export const OVERAGE_SECTION_LABELS_ZH:
  Record<OverageSectionId, string> = {
  "overview": "超额总览",
  "detail": "超额明细",
  "grace": "宽限处理",
  "billing": "超额账单",
};

export const OVERAGE_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type OverageTier = (typeof OVERAGE_TIERS)[number];

export const OVERAGE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type OverageBillingCycle =
  (typeof OVERAGE_BILLING_CYCLES)[number];

export const OVERAGE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  storage_mb_min: 0, storage_mb_max: 1048576,
  data_units_min: 0, data_units_max: 999999,
  api_calls_min: 0, api_calls_max: 9999999,
  devices_min: 0, devices_max: 999,
  event_count_min: 0, event_count_max: 9999,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  grace_days_min: 0, grace_days_max: 90,
} as const;

export interface OverageSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface OverageEntryClaim {
  enabled: boolean;
  show_overage: boolean;
  in_grace: boolean;
  tier: string;
  billing_cycle: string;
  sections: OverageSectionEntry[];
  storage_over_mb: number;
  data_over_units: number;
  api_over_calls: number;
  device_over_count: number;
  overage_event_count: number;
  resolved_event_count: number;
  pending_event_count: number;
  period_days: number;
  days_remaining: number;
  warning_threshold_pct: number;
  critical_threshold_pct: number;
  grace_days: number;
  grace_remaining_days: number;
  configurable: boolean;
  membership_in_payment: boolean;
  payment_opened: boolean;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  data_retained_on_overage: boolean;
  delete_on_over_limit: boolean;
  overage_billing_opened: boolean;
  auto_charge: boolean;
  overage_invoice_issued: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface OverageEntryVerdict {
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
  "enabled", "show_overage", "in_grace", "tier", "billing_cycle",
  "sections",
  "storage_over_mb", "data_over_units", "api_over_calls",
  "device_over_count",
  "overage_event_count", "resolved_event_count",
  "pending_event_count",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "grace_days", "grace_remaining_days",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_on_expiry", "data_retained_on_overage",
  "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "overage_invoice_issued", "columns",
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

/** 严格校验超额入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_overage/in_grace 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 超额总览恒
 *  可见、超额账单恒灰锁 (计费未开通不冒充可看真账单),
 *  badge_count 整数 0..999; 四类超额量整数范围见
 *  OVERAGE_ENTRY_LIMITS; 事件三计数已处理+待处理恒等于
 *  总数; 无待处理事件不许声称宽限中, 宽限中剩余天数
 *  恒 1..grace_days, 非宽限剩余恒 0; period/days 与
 *  warning<critical 对版; configurable/membership/
 *  james-nod/downgrade/data-retained 恒严格 true;
 *  payment/warehouse/delete/overage-billing/auto-charge/
 *  invoice-issued 恒严格 false, 未建仓时超额计数恒 0;
 *  columns 整数 1..4; 冒充数拒; facade/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validateOverageEntryClaim(
  input: unknown,
): OverageEntryVerdict {
  const defects: string[] = [];
  const done = (): OverageEntryVerdict => ({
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
  for (const k of ["enabled", "show_overage", "in_grace"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(OVERAGE_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(OVERAGE_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "overage-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_on_expiry", "downgrade-on-expiry-denied"],
    ["data_retained_on_overage", "data-retained-on-overage-denied"],
  ];
  for (const [k, defect] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(defect);
  }
  const pinnedFalse: Array<[string, string]> = [
    ["payment_opened", "payment-opened-claimed"],
    ["warehouse_created", "warehouse-created-claimed"],
    ["delete_on_over_limit", "delete-on-over-limit-claimed"],
    ["overage_billing_opened", "overage-billing-opened-claimed"],
    ["auto_charge", "auto-charge-claimed"],
    ["overage_invoice_issued", "overage-invoice-issued-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  checkIntRange(rec, "storage_over_mb",
    OVERAGE_ENTRY_LIMITS.storage_mb_min,
    OVERAGE_ENTRY_LIMITS.storage_mb_max, defects);
  checkIntRange(rec, "data_over_units",
    OVERAGE_ENTRY_LIMITS.data_units_min,
    OVERAGE_ENTRY_LIMITS.data_units_max, defects);
  checkIntRange(rec, "api_over_calls",
    OVERAGE_ENTRY_LIMITS.api_calls_min,
    OVERAGE_ENTRY_LIMITS.api_calls_max, defects);
  checkIntRange(rec, "device_over_count",
    OVERAGE_ENTRY_LIMITS.devices_min,
    OVERAGE_ENTRY_LIMITS.devices_max, defects);
  for (const k of [
    "overage_event_count", "resolved_event_count",
    "pending_event_count",
  ]) {
    checkIntRange(rec, k,
      OVERAGE_ENTRY_LIMITS.event_count_min,
      OVERAGE_ENTRY_LIMITS.event_count_max, defects);
  }
  checkIntRange(rec, "period_days",
    OVERAGE_ENTRY_LIMITS.period_days_min,
    OVERAGE_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    OVERAGE_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      OVERAGE_ENTRY_LIMITS.threshold_pct_min,
      OVERAGE_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  for (const k of ["grace_days", "grace_remaining_days"]) {
    checkIntRange(rec, k,
      OVERAGE_ENTRY_LIMITS.grace_days_min,
      OVERAGE_ENTRY_LIMITS.grace_days_max, defects);
  }
  checkIntRange(rec, "columns",
    OVERAGE_ENTRY_LIMITS.columns_min,
    OVERAGE_ENTRY_LIMITS.columns_max, defects);
  if (isFiniteNumber(rec.overage_event_count) &&
      isFiniteNumber(rec.resolved_event_count) &&
      isFiniteNumber(rec.pending_event_count) &&
      rec.resolved_event_count + rec.pending_event_count !==
        rec.overage_event_count) {
    defects.push("event-counts-mismatch");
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
  if (isFiniteNumber(rec.grace_remaining_days) &&
      isFiniteNumber(rec.grace_days) &&
      rec.grace_remaining_days > rec.grace_days) {
    defects.push("grace-remaining-exceeds-grace");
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
  }
  if (rec.in_grace === false &&
      isFiniteNumber(rec.grace_remaining_days) &&
      rec.grace_remaining_days !== 0) {
    defects.push("grace-remaining-without-grace");
  }
  if (rec.warehouse_created === false) {
    for (const k of [
      "storage_over_mb", "data_over_units", "api_over_calls",
      "device_over_count", "overage_event_count",
      "resolved_event_count", "pending_event_count",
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
        sections.length !== OVERAGE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = OVERAGE_SECTION_IDS[i];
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
            e.label_zh !== OVERAGE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "billing" && e.available === true) {
          defects.push("billing-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < OVERAGE_ENTRY_LIMITS.badge_count_min ||
              v > OVERAGE_ENTRY_LIMITS.badge_count_max) {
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

/** 当前默认声明: 免费档月付超额总览可见, 明细/宽限/
 *  账单灰置待真建仓点头, 超额计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 宽限 7 天非宽限中. */
export function currentOverageEntryClaim(): OverageEntryClaim {
  return {
    enabled: true,
    show_overage: true,
    in_grace: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: OVERAGE_SECTION_IDS.map((id) => ({
      id,
      label_zh: OVERAGE_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    storage_over_mb: 0,
    data_over_units: 0,
    api_over_calls: 0,
    device_over_count: 0,
    overage_event_count: 0,
    resolved_event_count: 0,
    pending_event_count: 0,
    period_days: 30,
    days_remaining: 30,
    warning_threshold_pct: 80,
    critical_threshold_pct: 95,
    grace_days: 7,
    grace_remaining_days: 0,
    configurable: true,
    membership_in_payment: true,
    payment_opened: false,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    downgrade_on_expiry: true,
    data_retained_on_overage: true,
    delete_on_over_limit: false,
    overage_billing_opened: false,
    auto_charge: false,
    overage_invoice_issued: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 超额入口布局: 合法且 enabled/show_overage 时按列切分
 *  可用节 id 行; 不合法/disabled/藏超额返回空数组. */
export function overageEntryLayout(claim: unknown): string[][] {
  if (!validateOverageEntryClaim(claim).ok) return [];
  const c = claim as OverageEntryClaim;
  if (!c.enabled || !c.show_overage) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 超额事件已处理百分比: 合法启用且事件总数 >0 才出
 *  0..100 整数; 无事件/非法/disabled 返回 null. */
export function overageResolvedPct(claim: unknown): number | null {
  if (!validateOverageEntryClaim(claim).ok) return null;
  const c = claim as OverageEntryClaim;
  if (!c.enabled || c.overage_event_count <= 0) return null;
  return Math.round(
    (c.resolved_event_count / c.overage_event_count) * 100);
}

/** 超额入口摘要: 合法启用才出档位/周期/宽限串, 非法空串. */
export function overageEntrySummary(claim: unknown): string {
  if (!validateOverageEntryClaim(claim).ok) return "";
  const c = claim as OverageEntryClaim;
  if (!c.enabled) return "";
  const state = c.in_grace
    ? `宽限中剩余${c.grace_remaining_days}天`
    : c.pending_event_count > 0
      ? `待处理${c.pending_event_count}件`
      : "暂无超额 · 真建仓待点头";
  return `超额 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · 超额计费未开通 · 不自动扣费 · 降级保留不删`;
}

/** 规划超额入口: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitOverageEntry(opts: {
  tier?: string; billingCycle?: string; showOverage?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showOverage", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showOverage", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: OverageEntryClaim = {
    ...currentOverageEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showOverage !== undefined
      ? { show_overage: opts.showOverage } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateOverageEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: overageEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? overageEntrySummary(claim)
      : "超额入口静止（减少动态）",
  };
}
