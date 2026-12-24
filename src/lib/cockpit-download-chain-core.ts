// Cockpit download full-scan core — 下载链条面 + 严格链条核查
// (数据工具/数据中心「下载链条」入口面, 与 download-full-scan 分工: 那核管下载全量扫描面, 本核管下载链条面（链条信息/链条结果, 链条须连续不断不许缺口忽略放行、链首须钉锚点、每环须引用前环哈希、断链须阻断、不自动建链不永久删除）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 下载须链条核查核查+链条核查校验+
// 链条核查核查+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载链条未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_CHAIN_SECTION_IDS = [
  "chain-overview", "chain-details",
  "chain-check", "chain-view",
] as const;
export type DownloadChainSectionId =
  (typeof DOWNLOAD_CHAIN_SECTION_IDS)[number];

export const DOWNLOAD_CHAIN_SECTION_LABELS_ZH:
  Record<DownloadChainSectionId, string> = {
  "chain-overview": "链条总览",
  "chain-details": "链条信息",
  "chain-check": "链条结果",
  "chain-view": "查看链条",
};

export const DOWNLOAD_CHAIN_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadChainMode = (typeof DOWNLOAD_CHAIN_MODES)[number];

export const DOWNLOAD_CHAIN_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadChainScope = (typeof DOWNLOAD_CHAIN_SCOPES)[number];

export const DOWNLOAD_CHAIN_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  chain_count_min: 0, chain_count_max: 99999,
  linked_count_min: 0, linked_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_chain_mb_min: 1, max_chain_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  chain_copy_count_min: 0, chain_copy_count_max: 2,
  chain_age_days_min: 0, chain_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_CHAIN_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_CHAIN_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_CHAIN_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadChainSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadChainClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadChainSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  chain_continuous_required: boolean;
  chain_break_blocks_required: boolean;
  chain_anchor_required: boolean;
  chain_prev_hash_required: boolean;
  auto_chain_opened: boolean;
  gap_ignored_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  chain_mode: string;
  chain_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  chain_opened: boolean;
  chain_available: boolean;
  chain_count: number;
  linked_count: number;
  pending_count: number;
  file_count: number;
  max_chain_mb: number;
  snapshot_retention_days: number;
  chain_copy_count: number;
  chain_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_chain: boolean;
  overwrite_existing: boolean;
  source_retained: boolean;
  export_offered: boolean;
  configurable: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface DownloadChainVerdict {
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
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "active_section", "sections", "data_source",
  "example_data", "show_example_label", "integrity_check_required", "confirmation_required",
  "encryption_required", "chain_continuous_required", "chain_break_blocks_required",
  "auto_chain_opened", "gap_ignored_opened",
  "chain_anchor_required", "chain_prev_hash_required", "official_bite_required", "judgment", "chain_mode",
  "chain_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "chain_opened", "chain_available",
  "chain_count", "linked_count", "pending_count",
  "file_count", "max_chain_mb", "snapshot_retention_days",
  "chain_copy_count", "chain_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_chain", "overwrite_existing", "source_retained",
  "export_offered", "configurable", "columns", "facade_ready",
  "accepted", "purchasable", "price",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "locked", "badge_count"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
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
  for (const s of Object.getOwnPropertySymbols(rec)) {
    defects.push(`${prefix}bad-key:${String(s)}`);
  }
}

/** 严格校验下载链条声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  chain_opened/chain_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看链条恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核链条核查/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; chain_mode 四格式/chain_scope
 *  四范围白名单大小写敏感; chain_opened/
 *  chain_available 恒严格 false (下载链条未开通冒充可
 *  执行真冷仓/启用拒); copy/linked/pending/file 整数
 *  0..99999 且 linked+pending 恒等于 copy (对不上
 *  拒), file 不超 linked 且 linked>0 时 file 恒
 *  >0 (链接了却没文件/没链接冒充有文件拒);
 *  max_chain_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; chain_copy_count 0..2
 *  (R2 冷仓至多两份, 无链条核查冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_chain/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadChainClaim(
  input: unknown,
): DownloadChainVerdict {
  const defects: string[] = [];
  const done = (): DownloadChainVerdict => ({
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
  for (const k of ["enabled", "example_data", "show_example_label",
    "integrity_check_required", "confirmation_required",
    "encryption_required", "chain_continuous_required", "chain_break_blocks_required",
    "auto_chain_opened", "gap_ignored_opened",
    "chain_anchor_required", "chain_prev_hash_required", "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "chain_opened", "chain_available", "immutable_purchased",
    "delete_source_after_chain", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_CHAIN_DATA_SOURCE) {
    defects.push("data-source-not-example");
  }
  if ("example_data" in rec && rec.example_data !== true) {
    defects.push("example-data-not-labelled");
  }
  if ("show_example_label" in rec && rec.show_example_label !== true) {
    defects.push("example-label-hidden");
  }
  if ("integrity_check_required" in rec &&
      rec.integrity_check_required !== true) {
    defects.push("chain-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("chain_continuous_required" in rec &&
      rec.chain_continuous_required !== true) {
    defects.push("chain-not-continuous");
  }
  if ("chain_break_blocks_required" in rec &&
      rec.chain_break_blocks_required !== true) {
    defects.push("chain-break-not-blocking");
  }
  if ("auto_chain_opened" in rec &&
      rec.auto_chain_opened !== false) {
    defects.push("auto-chain-opened");
  }
  if ("gap_ignored_opened" in rec &&
      rec.gap_ignored_opened !== false) {
    defects.push("gap-ignored-opened");
  }
  if ("chain_anchor_required" in rec &&
      rec.chain_anchor_required !== true) {
    defects.push("chain-anchor-not-required");
  }
  if ("chain_prev_hash_required" in rec &&
      rec.chain_prev_hash_required !== true) {
    defects.push("chain-prev-hash-not-required");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_CHAIN_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("chain_mode" in rec &&
      !(DOWNLOAD_CHAIN_MODES as readonly string[])
        .includes(rec.chain_mode as string)) {
    defects.push("chain-mode-unknown");
  }
  if ("chain_scope" in rec &&
      !(DOWNLOAD_CHAIN_SCOPES as readonly string[])
        .includes(rec.chain_scope as string)) {
    defects.push("chain-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_CHAIN_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("chain_opened" in rec && rec.chain_opened !== false) {
    defects.push("chain-claimed-opened");
  }
  if ("chain_available" in rec && rec.chain_available !== false) {
    defects.push("chain-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["chain_count", "linked_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_CHAIN_LIMITS[`${k}_min`],
        DOWNLOAD_CHAIN_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.chain_count && counts.linked_count &&
      counts.pending_count &&
      (rec.linked_count as number) + (rec.pending_count as number) !==
        rec.chain_count) {
    defects.push("linked-plus-pending-mismatch");
  }
  if (counts.linked_count && counts.file_count) {
    const linked = rec.linked_count as number;
    const files = rec.file_count as number;
    if (files > linked) {
      defects.push("files-exceed-linked");
    }
    if (linked > 0 && files === 0) {
      defects.push("linked-without-files");
    }
  }
  if ("max_chain_mb" in rec &&
      !isIntIn(rec.max_chain_mb,
        DOWNLOAD_CHAIN_LIMITS.max_chain_mb_min,
        DOWNLOAD_CHAIN_LIMITS.max_chain_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_CHAIN_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_CHAIN_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("chain_copy_count" in rec &&
      !isIntIn(rec.chain_copy_count,
        DOWNLOAD_CHAIN_LIMITS.chain_copy_count_min,
        DOWNLOAD_CHAIN_LIMITS.chain_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.chain_copy_count, 0, 2) &&
      counts.linked_count &&
      (rec.chain_copy_count as number) > 0 &&
      (rec.linked_count as number) === 0) {
    defects.push("chain-copy-without-linked");
  }
  if ("chain_age_days" in rec &&
      !isIntIn(rec.chain_age_days,
        DOWNLOAD_CHAIN_LIMITS.chain_age_days_min,
        DOWNLOAD_CHAIN_LIMITS.chain_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.chain_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.chain_age_days as number) >
        (rec.snapshot_retention_days as number)) {
    defects.push("point-older-than-retention");
  }
  if ("point_in_time_required" in rec &&
      rec.point_in_time_required !== true) {
    defects.push("point-in-time-not-required");
  }
  if ("future_point_allowed" in rec &&
      rec.future_point_allowed !== false) {
    defects.push("future-point-claimed-allowed");
  }
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if ("immutable_purchased" in rec && rec.immutable_purchased !== false) {
    defects.push("immutable-claimed-purchased");
  }
  if ("delete_source_after_chain" in rec && rec.delete_source_after_chain !== false) {
    defects.push("delete-source-claimed");
  }
  if ("overwrite_existing" in rec && rec.overwrite_existing !== false) {
    defects.push("overwrite-claimed");
  }
  if ("source_retained" in rec && rec.source_retained !== true) {
    defects.push("source-retained-not-pinned");
  }
  if ("export_offered" in rec && rec.export_offered !== true) {
    defects.push("export-not-offered");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("configurable-not-pinned");
  }
  if (rec.enabled === false) {
    for (const k of ["chain_count", "linked_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_CHAIN_LIMITS.columns_min,
        DOWNLOAD_CHAIN_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_CHAIN_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_CHAIN_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_CHAIN_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_CHAIN_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "chain-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("chain-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_CHAIN_LIMITS.badge_count_min,
              DOWNLOAD_CHAIN_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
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

/** 当前默认声明: 链条总览为当前节、前三节开放查看链条
 *  灰锁, 示例明标, 下载链条未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadChainClaim(): DownloadChainClaim {
  return {
    enabled: true,
    active_section: "chain-overview",
    sections: DOWNLOAD_CHAIN_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_CHAIN_SECTION_LABELS_ZH[id],
      locked: id === "chain-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_CHAIN_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    chain_continuous_required: true,
    chain_break_blocks_required: true,
    auto_chain_opened: false,
    gap_ignored_opened: false,
    chain_anchor_required: true,
    chain_prev_hash_required: true,
    official_bite_required: true,
    judgment: DOWNLOAD_CHAIN_JUDGMENT,
    chain_mode: "point-in-time",
    chain_scope: "brain",
    storage_provider: DOWNLOAD_CHAIN_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    chain_opened: false,
    chain_available: false,
    chain_count: 0,
    linked_count: 0,
    pending_count: 0,
    file_count: 0,
    max_chain_mb: 100,
    snapshot_retention_days: 365,
    chain_copy_count: 0,
    chain_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_chain: false,
    overwrite_existing: false,
    source_retained: true,
    export_offered: true,
    configurable: true,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 下载链条布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看链条不冒充可点); 不合法/disabled 返回空数组. */
export function downloadChainLayout(claim: unknown): string[][] {
  if (!validateDownloadChainClaim(claim).ok) return [];
  const c = claim as DownloadChainClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载链条摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadChainSummary(claim: unknown): string {
  if (!validateDownloadChainClaim(claim).ok) return "";
  const c = claim as DownloadChainClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_CHAIN_SECTION_LABELS_ZH[
    c.active_section as DownloadChainSectionId];
  const records_ = c.chain_count > 0
    ? `示例链条记录 ${c.chain_count}（文件 ${c.file_count} · ` +
      `已链接 ${c.linked_count} · 待处理 ${c.pending_count}）`
    : "暂无链条记录";
  return `下载链条 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.chain_age_days} 天 · 不许未来时点 · 下载链条未开通 · 链条须连续不断不许缺口忽略放行 · 链首须钉锚点 · 每环须引用前环哈希 · 断链须阻断 · 不自动建链不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载链条: opts 精确键集严格链条核查, pending 自动重算
 *  (copy-linked), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 链条核查百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadChainPct(claim: unknown): number | null {
  const verdict = validateDownloadChainClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadChainClaim;
  if (!c.enabled || c.chain_count === 0) return null;
  return Math.round((c.linked_count / c.chain_count) * 100);
}

export function planCockpitDownloadChain(opts: {
  chainCount?: number; linkedCount?: number;
  fileCount?: number; chainMode?: string;
  chainScope?: string; maxChainMb?: number; snapshotRetentionDays?: number; chainCopyCount?: number; chainAgeDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "chainCount", "linkedCount", "fileCount",
    "chainMode", "chainScope", "maxChainMb", "snapshotRetentionDays",
    "chainCopyCount", "chainAgeDays", "columns",
    "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const records_ = opts.chainCount ?? 0;
  const linked = opts.linkedCount ?? 0;
  const claim: DownloadChainClaim = {
    ...currentDownloadChainClaim(),
    enabled: !(opts.reducedMotion ?? false),
    chain_count: records_,
    linked_count: linked,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(linked)
      ? records_ - linked : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.chainMode !== undefined
      ? { chain_mode: opts.chainMode } : {}),
    ...(opts.chainScope !== undefined
      ? { chain_scope: opts.chainScope } : {}),
    ...(opts.maxChainMb !== undefined
      ? { max_chain_mb: opts.maxChainMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.chainCopyCount !== undefined
      ? { chain_copy_count: opts.chainCopyCount } : {}),
    ...(opts.chainAgeDays !== undefined
      ? { chain_age_days: opts.chainAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.chain_count = 0;
    claim.linked_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadChainClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadChainLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadChainSummary(claim)
      : "下载链条静止（减少动态）",
  };
}
