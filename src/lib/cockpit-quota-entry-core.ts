// Cockpit quota entry core — 配额入口 + 严格校验 (James
// 2026-12-23 四档定版: 免费/入门/中级/高级功能超集递进,
// 价格与所有数值灵活配置不写死; 会员在支付系统内衍生,
// 套餐只连驾驶舱; 用户仓全 Cloudflare, 注册自动免费仓、
// 付费自动升级, 真建仓等 James 点头; 到期/退费先降级
// 不删, 超限不随意删用户数据).
// 与 capacity-entry 分工: 那核管容量面 (仓容量/冷仓配额),
// 本核管配额面 (储存/数据/接口/设备四类配额上限、软硬限与重置周期).
// Pure logic, no bindings, no real metering.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const QUOTA_SECTION_IDS = [
  "overview", "storage", "data", "api",
] as const;
export type QuotaSectionId = (typeof QUOTA_SECTION_IDS)[number];

export const QUOTA_SECTION_LABELS_ZH:
  Record<QuotaSectionId, string> = {
  "overview": "配额总览",
  "storage": "储存配额",
  "data": "数据配额",
  "api": "接口配额",
};

export const QUOTA_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type QuotaTier = (typeof QUOTA_TIERS)[number];

export const QUOTA_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type QuotaBillingCycle =
  (typeof QUOTA_BILLING_CYCLES)[number];

export const QUOTA_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  storage_mb_min: 0, storage_mb_max: 1048576,
  data_units_min: 0, data_units_max: 999999,
  api_calls_min: 0, api_calls_max: 9999999,
  devices_min: 0, devices_max: 999,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
} as const;

export interface QuotaSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface QuotaEntryClaim {
  enabled: boolean;
  show_quota: boolean;
  tier: string;
  billing_cycle: string;
  sections: QuotaSectionEntry[];
  storage_used_mb: number;
  storage_total_mb: number;
  data_used_units: number;
  data_total_units: number;
  api_used_calls: number;
  api_total_calls: number;
  device_used_count: number;
  device_total_count: number;
  period_days: number;
  days_remaining: number;
  warning_threshold_pct: number;
  critical_threshold_pct: number;
  configurable: boolean;
  membership_in_payment: boolean;
  payment_opened: boolean;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  delete_on_over_limit: boolean;
  overage_billing_opened: boolean;
  auto_charge: boolean;
  grace_days: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface QuotaEntryVerdict {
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
  "enabled", "show_quota", "tier", "billing_cycle", "sections",
  "storage_used_mb", "storage_total_mb",
  "data_used_units", "data_total_units",
  "api_used_calls", "api_total_calls",
  "device_used_count", "device_total_count",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_on_expiry", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge", "grace_days", "columns",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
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
  // Symbol 幽灵键一律拒 (Object.keys 看不见).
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

/** 严格校验配额入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_quota 严格 boolean;
 *  tier 四档白名单 free/entry/mid/high、
 *  billing_cycle 四周期白名单 monthly/quarterly/
 *  semiannual/annual, 均大小写敏感;
 *  sections 恰四节顺序/中文标签钉死, available 严格
 *  boolean 且配额总览入口恒可见, badge_count 整数 0..999;
 *  储存/数据/接口/设备四类 used 恒不超 total (整数范围
 *  见 QUOTA_ENTRY_LIMITS); period_days 整数 1..366,
 *  days_remaining 整数 0..366 且不超 period_days;
 *  warning/critical_threshold_pct 整数 50..100 且
 *  warning 恒小于 critical (预警线不冒充危急线);
 *  configurable/membership_in_payment 恒严格 true
 *  (配额数值写死/会员独立外露冒充拒);
 *  payment_opened/warehouse_created 恒严格 false
 *  (收款未开通/真建仓未点头冒充拒), 未建仓时四类
 *  配额计数恒 0 (示例不冒充真数);
 *  real_creation_requires_james_nod 恒严格 true;
 *  downgrade_on_expiry 恒严格 true (到期先降级),
 *  delete_on_over_limit 恒严格 false (超限删数据拒);
 *  overage_billing_opened/auto_charge 恒严格 false
 *  (超额计费/自动扣费未开通冒充拒), grace_days
 *  整数 0..90 (超限宽限期可配置);
 *  columns 整数 1..4; 字符串数/NaN/Infinity/boolean/
 *  小数冒充数拒; facade_ready/accepted/purchasable 恒
 *  严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateQuotaEntryClaim(
  input: unknown,
): QuotaEntryVerdict {
  const defects: string[] = [];
  const done = (): QuotaEntryVerdict => ({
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
  for (const k of ["enabled", "show_quota"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(QUOTA_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(QUOTA_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "quota-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_on_expiry", "downgrade-on-expiry-denied"],
  ];
  for (const [k, defect] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(defect);
  }
  if ("payment_opened" in rec && rec.payment_opened !== false) {
    defects.push("payment-opened-claimed");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-created-claimed");
  }
  if ("delete_on_over_limit" in rec &&
      rec.delete_on_over_limit !== false) {
    defects.push("delete-on-over-limit-claimed");
  }
  if ("overage_billing_opened" in rec &&
      rec.overage_billing_opened !== false) {
    defects.push("overage-billing-opened-claimed");
  }
  if ("auto_charge" in rec && rec.auto_charge !== false) {
    defects.push("auto-charge-claimed");
  }
  checkIntRange(rec, "grace_days", 0, 90, defects);
  for (const k of ["storage_used_mb", "storage_total_mb"]) {
    checkIntRange(rec, k,
      QUOTA_ENTRY_LIMITS.storage_mb_min,
      QUOTA_ENTRY_LIMITS.storage_mb_max, defects);
  }
  for (const k of ["data_used_units", "data_total_units"]) {
    checkIntRange(rec, k,
      QUOTA_ENTRY_LIMITS.data_units_min,
      QUOTA_ENTRY_LIMITS.data_units_max, defects);
  }
  for (const k of ["api_used_calls", "api_total_calls"]) {
    checkIntRange(rec, k,
      QUOTA_ENTRY_LIMITS.api_calls_min,
      QUOTA_ENTRY_LIMITS.api_calls_max, defects);
  }
  for (const k of ["device_used_count", "device_total_count"]) {
    checkIntRange(rec, k,
      QUOTA_ENTRY_LIMITS.devices_min,
      QUOTA_ENTRY_LIMITS.devices_max, defects);
  }
  checkIntRange(rec, "period_days",
    QUOTA_ENTRY_LIMITS.period_days_min,
    QUOTA_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    QUOTA_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      QUOTA_ENTRY_LIMITS.threshold_pct_min,
      QUOTA_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    QUOTA_ENTRY_LIMITS.columns_min,
    QUOTA_ENTRY_LIMITS.columns_max, defects);
  const usedTotal: Array<[string, string, string]> = [
    ["storage_used_mb", "storage_total_mb",
      "storage-used-exceeds-total"],
    ["data_used_units", "data_total_units",
      "data-used-exceeds-total"],
    ["api_used_calls", "api_total_calls",
      "api-used-exceeds-total"],
    ["device_used_count", "device_total_count",
      "device-used-exceeds-total"],
  ];
  for (const [used, total, defect] of usedTotal) {
    if (isFiniteNumber(rec[used]) && isFiniteNumber(rec[total]) &&
        rec[used] > rec[total]) {
      defects.push(defect);
    }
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
  if (rec.warehouse_created === false) {
    for (const k of [
      "storage_used_mb", "storage_total_mb",
      "data_used_units", "data_total_units",
      "api_used_calls", "api_total_calls",
      "device_used_count", "device_total_count",
    ]) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("counts-before-creation");
        break;
      }
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== QUOTA_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = QUOTA_SECTION_IDS[i];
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
            e.label_zh !== QUOTA_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < QUOTA_ENTRY_LIMITS.badge_count_min ||
              v > QUOTA_ENTRY_LIMITS.badge_count_max) {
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
  if (rec.sellable !== 0) defects.push("sellable-claimed");
  return done();
}

/** 当前默认声明: 免费档月付配额总览入口可见, 储存/数据/
 *  接口三节灰置待真建仓点头, 四类计数恒 0 示例不冒充
 *  真数, 预警 80% 危急 95% (阈值可配置, 此为当前口径
 *  非写死数值), 周期 30 天剩余 30 天. */
export function currentQuotaEntryClaim(): QuotaEntryClaim {
  return {
    enabled: true,
    show_quota: true,
    tier: "free",
    billing_cycle: "monthly",
    sections: QUOTA_SECTION_IDS.map((id) => ({
      id,
      label_zh: QUOTA_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    storage_used_mb: 0,
    storage_total_mb: 0,
    data_used_units: 0,
    data_total_units: 0,
    api_used_calls: 0,
    api_total_calls: 0,
    device_used_count: 0,
    device_total_count: 0,
    period_days: 30,
    days_remaining: 30,
    warning_threshold_pct: 80,
    critical_threshold_pct: 95,
    configurable: true,
    membership_in_payment: true,
    payment_opened: false,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    downgrade_on_expiry: true,
    delete_on_over_limit: false,
    overage_billing_opened: false,
    auto_charge: false,
    grace_days: 7,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 配额入口布局: 合法且 enabled/show_quota 时按列切分
 *  可用节 id 行 (未开通节不冒充可点); 不合法/disabled/
 *  藏配额返回空数组. */
export function quotaEntryLayout(claim: unknown): string[][] {
  if (!validateQuotaEntryClaim(claim).ok) return [];
  const c = claim as QuotaEntryClaim;
  if (!c.enabled || !c.show_quota) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 储存配额已用百分比: 合法启用且总量 >0 才出 0..100 整数
 *  百分比; 未建仓总量 0/非法/disabled 返回 null
 *  (不冒充 0% 真数). */
export function quotaStoragePct(claim: unknown): number | null {
  if (!validateQuotaEntryClaim(claim).ok) return null;
  const c = claim as QuotaEntryClaim;
  if (!c.enabled || c.storage_total_mb <= 0) return null;
  return Math.round(
    (c.storage_used_mb / c.storage_total_mb) * 100);
}

/** 配额入口摘要: 合法启用才出档位/周期/未真建串,
 *  非法空串. */
export function quotaEntrySummary(claim: unknown): string {
  if (!validateQuotaEntryClaim(claim).ok) return "";
  const c = claim as QuotaEntryClaim;
  if (!c.enabled) return "";
  const pct = quotaStoragePct(c);
  const usage = pct === null ? "真建仓待点头" : `储存已用${pct}%`;
  return `配额 · ${c.tier}档 · ${c.billing_cycle} · ${usage}` +
    ` · 剩余${c.days_remaining}天 · 收款未开通 · 超额不自动扣费 · 到期降级不删`;
}

/** 规划配额入口: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitQuotaEntry(opts: {
  tier?: string; billingCycle?: string; showQuota?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showQuota", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showQuota", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: QuotaEntryClaim = {
    ...currentQuotaEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showQuota !== undefined
      ? { show_quota: opts.showQuota } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateQuotaEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: quotaEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? quotaEntrySummary(claim)
      : "配额入口静止（减少动态）",
  };
}
