// Cockpit warehouse entry core — 用户仓入口 + 严格校验 (James
// 2026-12-23 用户仓定版: 储存全部用 Cloudflare — Artifacts
// 活仓一人一仓、R2 加密冷仓、D1 索引, 不搞电报/GitHub 冷仓;
// 注册自动建免费仓、付费自动升级付费仓, 真建仓等 James
// 点头; 到期/退费先降级不立刻删, 主动删号保留 30 天可
// 恢复、到期再删; 容量等数值灵活配置不写死). Pure logic,
// no bindings, no real warehouse creation. Facade is NOT
// finished: facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false,
// sellable=0 until
// Commander acceptance. Not deployed.
export const WAREHOUSE_SECTION_IDS = [
  "my-warehouse", "capacity", "cold-backup", "recovery",
] as const;
export type WarehouseSectionId = (typeof WAREHOUSE_SECTION_IDS)[number];

export const WAREHOUSE_SECTION_LABELS_ZH:
  Record<WarehouseSectionId, string> = {
  "my-warehouse": "我的仓",
  "capacity": "容量用量",
  "cold-backup": "冷仓备份",
  "recovery": "删除恢复",
};

export const WAREHOUSE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  capacity_mb_min: 0, capacity_mb_max: 1048576,
  file_count_min: 0, file_count_max: 999999,
  cold_copy_count_min: 0, cold_copy_count_max: 2,
} as const;

/** 主动删号保留天数 (James 2026-12-23 定版, 钉死不冒充). */
export const WAREHOUSE_DELETION_RECOVERY_DAYS = 30;

export interface WarehouseSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface WarehouseEntryClaim {
  enabled: boolean;
  storage_provider: string;
  warehouse_model: string;
  cold_storage: string;
  index_store: string;
  sections: WarehouseSectionEntry[];
  auto_free_on_register: boolean;
  paid_upgrade_auto: boolean;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  delete_on_refund: boolean;
  deletion_recovery_days: number;
  configurable: boolean;
  show_usage: boolean;
  capacity_used_mb: number;
  capacity_total_mb: number;
  file_count: number;
  cold_copy_count: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface WarehouseEntryVerdict {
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
  "enabled", "storage_provider", "warehouse_model",
  "cold_storage", "index_store", "sections",
  "auto_free_on_register", "paid_upgrade_auto",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_on_expiry", "delete_on_refund",
  "deletion_recovery_days", "configurable", "show_usage",
  "capacity_used_mb", "capacity_total_mb", "file_count",
  "cold_copy_count", "columns",
  "facade_ready", "accepted", "purchasable", "price",
  "sellable",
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

/** 严格校验用户仓入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled/show_usage 严格 boolean; storage_provider 恒
 *  "cloudflare-only" (电报/GitHub 冷仓冒充拒),
 *  warehouse_model 恒 "one-repo-per-user",
 *  cold_storage 恒 "r2-encrypted", index_store 恒 "d1";
 *  sections 恰四节顺序/中文标签钉死, available 严格
 *  boolean 且我的仓入口恒可见, badge_count 整数 0..999;
 *  auto_free_on_register/paid_upgrade_auto 恒严格 true;
 *  warehouse_created 恒严格 false (真建仓未点头冒充已建拒),
 *  未建仓时容量/文件/冷仓计数恒 0 (示例不冒充真数);
 *  real_creation_requires_james_nod 恒严格 true;
 *  downgrade_on_expiry 恒严格 true (到期先降级),
 *  delete_on_refund 恒严格 false (退费立刻删拒);
 *  deletion_recovery_days 恒 30; configurable 恒严格 true
 *  (容量数值写死冒充拒); capacity_used_mb 不超
 *  capacity_total_mb, 均整数 0..1048576; file_count 整数
 *  0..999999; cold_copy_count 整数 0..2;
 *  columns 整数 1..4; 字符串数/NaN/Infinity/boolean
 *  冒充数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null; sellable 恒严格 0
 *  (翻转/缺失拒). Fail-closed, 不抛错. */
export function validateWarehouseEntryClaim(
  input: unknown,
): WarehouseEntryVerdict {
  const defects: string[] = [];
  const done = (): WarehouseEntryVerdict => ({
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
  const pinnedText: Array<[string, string, string]> = [
    ["storage_provider", "cloudflare-only",
      "storage-provider-not-cloudflare-only"],
    ["warehouse_model", "one-repo-per-user",
      "warehouse-model-not-one-repo-per-user"],
    ["cold_storage", "r2-encrypted", "cold-storage-not-r2-encrypted"],
    ["index_store", "d1", "index-store-not-d1"],
  ];
  for (const [k, want, defect] of pinnedText) {
    if (k in rec && rec[k] !== want) defects.push(defect);
  }
  const pinnedTrue: Array<[string, string]> = [
    ["auto_free_on_register", "auto-free-on-register-denied"],
    ["paid_upgrade_auto", "paid-upgrade-auto-denied"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_on_expiry", "downgrade-on-expiry-denied"],
    ["configurable", "capacity-values-hardcoded"],
  ];
  for (const [k, defect] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(defect);
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-created-claimed");
  }
  if ("delete_on_refund" in rec && rec.delete_on_refund !== false) {
    defects.push("delete-on-refund-claimed");
  }
  if ("deletion_recovery_days" in rec &&
      rec.deletion_recovery_days !== WAREHOUSE_DELETION_RECOVERY_DAYS) {
    defects.push("deletion-recovery-days-not-30");
  }
  checkIntRange(rec, "capacity_used_mb",
    WAREHOUSE_ENTRY_LIMITS.capacity_mb_min,
    WAREHOUSE_ENTRY_LIMITS.capacity_mb_max, defects);
  checkIntRange(rec, "capacity_total_mb",
    WAREHOUSE_ENTRY_LIMITS.capacity_mb_min,
    WAREHOUSE_ENTRY_LIMITS.capacity_mb_max, defects);
  checkIntRange(rec, "file_count",
    WAREHOUSE_ENTRY_LIMITS.file_count_min,
    WAREHOUSE_ENTRY_LIMITS.file_count_max, defects);
  checkIntRange(rec, "cold_copy_count",
    WAREHOUSE_ENTRY_LIMITS.cold_copy_count_min,
    WAREHOUSE_ENTRY_LIMITS.cold_copy_count_max, defects);
  checkIntRange(rec, "columns",
    WAREHOUSE_ENTRY_LIMITS.columns_min,
    WAREHOUSE_ENTRY_LIMITS.columns_max, defects);
  if (isFiniteNumber(rec.capacity_used_mb) &&
      isFiniteNumber(rec.capacity_total_mb) &&
      rec.capacity_used_mb > rec.capacity_total_mb) {
    defects.push("capacity-used-exceeds-total");
  }
  if (rec.warehouse_created === false) {
    for (const k of ["capacity_used_mb", "capacity_total_mb",
      "file_count", "cold_copy_count"]) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("counts-before-creation");
        break;
      }
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== WAREHOUSE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = WAREHOUSE_SECTION_IDS[i];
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
            e.label_zh !== WAREHOUSE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "my-warehouse" && e.available === false) {
          defects.push("my-warehouse-entry-hidden");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < WAREHOUSE_ENTRY_LIMITS.badge_count_min ||
              v > WAREHOUSE_ENTRY_LIMITS.badge_count_max) {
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

/** 当前默认声明: 全 Cloudflare 一人一仓入口可见, 容量/冷仓/
 *  恢复灰置待真建仓点头, 计数恒 0 示例不冒充真数. */
export function currentWarehouseEntryClaim(): WarehouseEntryClaim {
  return {
    enabled: true,
    storage_provider: "cloudflare-only",
    warehouse_model: "one-repo-per-user",
    cold_storage: "r2-encrypted",
    index_store: "d1",
    sections: WAREHOUSE_SECTION_IDS.map((id) => ({
      id,
      label_zh: WAREHOUSE_SECTION_LABELS_ZH[id],
      available: id === "my-warehouse",
      badge_count: 0,
    })),
    auto_free_on_register: true,
    paid_upgrade_auto: true,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    downgrade_on_expiry: true,
    delete_on_refund: false,
    deletion_recovery_days: WAREHOUSE_DELETION_RECOVERY_DAYS,
    configurable: true,
    show_usage: true,
    capacity_used_mb: 0,
    capacity_total_mb: 0,
    file_count: 0,
    cold_copy_count: 0,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 用户仓入口布局: 合法且 enabled 时按列切分可用节 id 行
 *  (未开通节不冒充可点); 不合法/disabled 返回空数组. */
export function warehouseEntryLayout(claim: unknown): string[][] {
  if (!validateWarehouseEntryClaim(claim).ok) return [];
  const c = claim as WarehouseEntryClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 用户仓入口摘要: 合法启用才出全 CF/未真建串, 非法空串. */
export function warehouseEntrySummary(claim: unknown): string {
  if (!validateWarehouseEntryClaim(claim).ok) return "";
  const c = claim as WarehouseEntryClaim;
  if (!c.enabled) return "";
  return "用户仓 · 全Cloudflare一人一仓 · 注册自动免费仓" +
    " · 真建仓待点头 · 到期降级不删 · 删号30天可恢复";
}

/** 规划用户仓入口: opts 精确键集严格校验, reducedMotion
 *  关面. 非法返回 ok=false + reason, 不抛错, price 恒 null,
 *  sellable 恒 0. */
export function planCockpitWarehouseEntry(opts: {
  showUsage?: boolean; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
      price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["showUsage", "columns", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["showUsage", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: WarehouseEntryClaim = {
    ...currentWarehouseEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.showUsage !== undefined
      ? { show_usage: opts.showUsage } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateWarehouseEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: warehouseEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? warehouseEntrySummary(claim)
      : "用户仓入口静止（减少动态）",
  };
}
