// Cockpit capacity entry core — 容量入口 + 严格校验 (James
// 2026-12-23 四档定版: 免费/入门/中级/高级容量递进,
// 价格与所有数值灵活配置不写死; 用户仓全 Cloudflare,
// 注册自动免费仓、付费自动升级, 真建仓等 James 点头;
// 到期/退费先降级不删, 超限不随意删用户数据).
// 与 warehouse-entry 分工: 那核管仓入口/储存模型/生命周期,
// 本核管容量用量面 (档位/已用总量/冷仓配额/预警阈值/
// 超限处理). Pure logic, no bindings, no real warehouse.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const CAPACITY_SECTION_IDS = [
  "usage", "upgrade", "cold-quota", "over-limit",
] as const;
export type CapacitySectionId = (typeof CAPACITY_SECTION_IDS)[number];

export const CAPACITY_SECTION_LABELS_ZH:
  Record<CapacitySectionId, string> = {
  "usage": "容量用量",
  "upgrade": "扩容升级",
  "cold-quota": "冷仓配额",
  "over-limit": "超限处理",
};

export const CAPACITY_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type CapacityTier = (typeof CAPACITY_TIERS)[number];

export const CAPACITY_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  capacity_mb_min: 0, capacity_mb_max: 1048576,
  file_count_min: 0, file_count_max: 999999,
  threshold_pct_min: 50, threshold_pct_max: 100,
} as const;

export interface CapacitySectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface CapacityEntryClaim {
  enabled: boolean;
  show_usage: boolean;
  tier: string;
  sections: CapacitySectionEntry[];
  capacity_used_mb: number;
  capacity_total_mb: number;
  cold_used_mb: number;
  cold_total_mb: number;
  file_count: number;
  warning_threshold_pct: number;
  critical_threshold_pct: number;
  configurable: boolean;
  auto_upgrade_on_payment: boolean;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  delete_on_over_limit: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface CapacityEntryVerdict {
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
  "enabled", "show_usage", "tier", "sections",
  "capacity_used_mb", "capacity_total_mb",
  "cold_used_mb", "cold_total_mb", "file_count",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "auto_upgrade_on_payment",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_on_expiry", "delete_on_over_limit", "columns",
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

/** 严格校验容量入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_usage 严格 boolean;
 *  tier 四档白名单 free/entry/mid/high 大小写敏感;
 *  sections 恰四节顺序/中文标签钉死, available 严格
 *  boolean 且容量用量入口恒可见, badge_count 整数 0..999;
 *  capacity_used_mb 不超 capacity_total_mb、cold_used_mb
 *  不超 cold_total_mb、cold_total_mb 不超 capacity_total_mb,
 *  均整数 0..1048576; file_count 整数 0..999999;
 *  warning/critical_threshold_pct 整数 50..100 且
 *  warning 恒小于 critical (预警线不冒充危急线);
 *  configurable/auto_upgrade_on_payment 恒严格 true
 *  (容量数值写死/付费不自动升级冒充拒);
 *  warehouse_created 恒严格 false (真建仓未点头冒充已建
 *  拒), 未建仓时容量/冷仓/文件计数恒 0 (示例不冒充真数);
 *  real_creation_requires_james_nod 恒严格 true;
 *  downgrade_on_expiry 恒严格 true (到期先降级),
 *  delete_on_over_limit 恒严格 false (超限删数据拒);
 *  columns 整数 1..4; 字符串数/NaN/Infinity/boolean/
 *  小数冒充数拒; facade_ready/accepted/purchasable 恒
 *  严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateCapacityEntryClaim(
  input: unknown,
): CapacityEntryVerdict {
  const defects: string[] = [];
  const done = (): CapacityEntryVerdict => ({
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
  for (const k of ["enabled", "show_usage"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(CAPACITY_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "capacity-values-hardcoded"],
    ["auto_upgrade_on_payment", "auto-upgrade-on-payment-denied"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_on_expiry", "downgrade-on-expiry-denied"],
  ];
  for (const [k, defect] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(defect);
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-created-claimed");
  }
  if ("delete_on_over_limit" in rec &&
      rec.delete_on_over_limit !== false) {
    defects.push("delete-on-over-limit-claimed");
  }
  for (const k of ["capacity_used_mb", "capacity_total_mb",
    "cold_used_mb", "cold_total_mb"]) {
    checkIntRange(rec, k,
      CAPACITY_ENTRY_LIMITS.capacity_mb_min,
      CAPACITY_ENTRY_LIMITS.capacity_mb_max, defects);
  }
  checkIntRange(rec, "file_count",
    CAPACITY_ENTRY_LIMITS.file_count_min,
    CAPACITY_ENTRY_LIMITS.file_count_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      CAPACITY_ENTRY_LIMITS.threshold_pct_min,
      CAPACITY_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    CAPACITY_ENTRY_LIMITS.columns_min,
    CAPACITY_ENTRY_LIMITS.columns_max, defects);
  if (isFiniteNumber(rec.capacity_used_mb) &&
      isFiniteNumber(rec.capacity_total_mb) &&
      rec.capacity_used_mb > rec.capacity_total_mb) {
    defects.push("capacity-used-exceeds-total");
  }
  if (isFiniteNumber(rec.cold_used_mb) &&
      isFiniteNumber(rec.cold_total_mb) &&
      rec.cold_used_mb > rec.cold_total_mb) {
    defects.push("cold-used-exceeds-total");
  }
  if (isFiniteNumber(rec.cold_total_mb) &&
      isFiniteNumber(rec.capacity_total_mb) &&
      rec.cold_total_mb > rec.capacity_total_mb) {
    defects.push("cold-total-exceeds-capacity-total");
  }
  if (isFiniteNumber(rec.warning_threshold_pct) &&
      isFiniteNumber(rec.critical_threshold_pct) &&
      rec.warning_threshold_pct >= rec.critical_threshold_pct) {
    defects.push("warning-not-below-critical");
  }
  if (rec.warehouse_created === false) {
    for (const k of ["capacity_used_mb", "capacity_total_mb",
      "cold_used_mb", "cold_total_mb", "file_count"]) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("counts-before-creation");
        break;
      }
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== CAPACITY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = CAPACITY_SECTION_IDS[i];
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
            e.label_zh !== CAPACITY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "usage" && e.available === false) {
          defects.push("usage-entry-hidden");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < CAPACITY_ENTRY_LIMITS.badge_count_min ||
              v > CAPACITY_ENTRY_LIMITS.badge_count_max) {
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
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档容量用量入口可见, 扩容/冷仓/超限
 *  灰置待真建仓点头, 计数恒 0 示例不冒充真数, 预警 80%
 *  危急 95% (阈值可配置, 此为当前口径非写死数值). */
export function currentCapacityEntryClaim(): CapacityEntryClaim {
  return {
    enabled: true,
    show_usage: true,
    tier: "free",
    sections: CAPACITY_SECTION_IDS.map((id) => ({
      id,
      label_zh: CAPACITY_SECTION_LABELS_ZH[id],
      available: id === "usage",
      badge_count: 0,
    })),
    capacity_used_mb: 0,
    capacity_total_mb: 0,
    cold_used_mb: 0,
    cold_total_mb: 0,
    file_count: 0,
    warning_threshold_pct: 80,
    critical_threshold_pct: 95,
    configurable: true,
    auto_upgrade_on_payment: true,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    downgrade_on_expiry: true,
    delete_on_over_limit: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 容量入口布局: 合法且 enabled 时按列切分可用节 id 行
 *  (未开通节不冒充可点); 不合法/disabled 返回空数组. */
export function capacityEntryLayout(claim: unknown): string[][] {
  if (!validateCapacityEntryClaim(claim).ok) return [];
  const c = claim as CapacityEntryClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 用量百分比: 合法启用且总量 >0 才出 0..100 整数百分比;
 *  未建仓总量 0/非法/disabled 返回 null (不冒充 0% 真数). */
export function capacityUsagePct(claim: unknown): number | null {
  if (!validateCapacityEntryClaim(claim).ok) return null;
  const c = claim as CapacityEntryClaim;
  if (!c.enabled || c.capacity_total_mb <= 0) return null;
  return Math.round(
    (c.capacity_used_mb / c.capacity_total_mb) * 100);
}

/** 容量入口摘要: 合法启用才出档位/未真建串, 非法空串. */
export function capacityEntrySummary(claim: unknown): string {
  if (!validateCapacityEntryClaim(claim).ok) return "";
  const c = claim as CapacityEntryClaim;
  if (!c.enabled) return "";
  const pct = capacityUsagePct(c);
  const usage = pct === null ? "真建仓待点头" : `已用${pct}%`;
  return `容量 · ${c.tier}档 · ${usage}` +
    " · 付费自动升级 · 到期降级不删 · 超限不删数据";
}

/** 规划容量入口: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitCapacityEntry(opts: {
  tier?: string; showUsage?: boolean; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
       price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["tier", "showUsage", "columns", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showUsage", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: CapacityEntryClaim = {
    ...currentCapacityEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.showUsage !== undefined
      ? { show_usage: opts.showUsage } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCapacityEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: capacityEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? capacityEntrySummary(claim)
      : "容量入口静止（减少动态）",
  };
}
