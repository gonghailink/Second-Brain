// Cockpit download index core — 下载索引面 + 严格索引核查
// (数据工具/数据中心「下载索引」入口面, 与 download-genesis 分工: 那核管下载创世面, 本核管下载索引面（索引信息/索引结果, 索引须覆盖全部条目顺序不可乱序号不许缺口不许跳过校验不许改写索引、索引须带哈希核对、索引须重算比对、索引不匹配须阻断、索引不可篡改、不自动建索引不永久删除）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 下载须索引核查核查+索引核查校验+
// 索引核查核查+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载索引未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_INDEX_SECTION_IDS = [
  "index-overview", "index-details",
  "index-check", "index-view",
] as const;
export type DownloadIndexSectionId =
  (typeof DOWNLOAD_INDEX_SECTION_IDS)[number];

export const DOWNLOAD_INDEX_SECTION_LABELS_ZH:
  Record<DownloadIndexSectionId, string> = {
  "index-overview": "索引总览",
  "index-details": "索引信息",
  "index-check": "索引结果",
  "index-view": "查看索引",
};

export const DOWNLOAD_INDEX_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadIndexMode = (typeof DOWNLOAD_INDEX_MODES)[number];

export const DOWNLOAD_INDEX_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadIndexScope = (typeof DOWNLOAD_INDEX_SCOPES)[number];

export const DOWNLOAD_INDEX_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  index_count_min: 0, index_count_max: 99999,
  indexed_count_min: 0, indexed_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_index_mb_min: 1, max_index_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  index_copy_count_min: 0, index_copy_count_max: 2,
  index_age_days_min: 0, index_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_INDEX_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_INDEX_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_INDEX_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadIndexSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadIndexClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadIndexSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  index_coverage_required: boolean;
  index_no_gap_required: boolean;
  index_mismatch_blocks_required: boolean;
  index_hash_required: boolean;
  index_recompute_required: boolean;
  index_immutable_required: boolean;
  index_order_required: boolean;
  index_unique_required: boolean;
  index_skip_opened: boolean;
  auto_index_opened: boolean;
  index_rewrite_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  index_mode: string;
  index_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  index_opened: boolean;
  index_available: boolean;
  index_count: number;
  indexed_count: number;
  pending_count: number;
  file_count: number;
  max_index_mb: number;
  snapshot_retention_days: number;
  index_copy_count: number;
  index_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_index: boolean;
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

export interface DownloadIndexVerdict {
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
  "encryption_required", "index_coverage_required", "index_no_gap_required", "index_mismatch_blocks_required",
  "auto_index_opened", "index_rewrite_opened",
  "index_hash_required", "index_recompute_required", "index_immutable_required", "index_order_required", "index_unique_required", "index_skip_opened", "official_bite_required", "judgment", "index_mode",
  "index_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "index_opened", "index_available",
  "index_count", "indexed_count", "pending_count",
  "file_count", "max_index_mb", "snapshot_retention_days",
  "index_copy_count", "index_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_index", "overwrite_existing", "source_retained",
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

/** 严格校验下载索引声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  index_opened/index_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看索引恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核索引核查/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; index_mode 四格式/index_scope
 *  四范围白名单大小写敏感; index_opened/
 *  index_available 恒严格 false (下载索引未开通冒充可
 *  执行真冷仓/启用拒); copy/indexed/pending/file 整数
 *  0..99999 且 indexed+pending 恒等于 copy (对不上
 *  拒), file 不超 indexed 且 indexed>0 时 file 恒
 *  >0 (索引建好了却没文件/没索引冒充有文件拒);
 *  max_index_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; index_copy_count 0..2
 *  (R2 冷仓至多两份, 无索引核查冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_index/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadIndexClaim(
  input: unknown,
): DownloadIndexVerdict {
  const defects: string[] = [];
  const done = (): DownloadIndexVerdict => ({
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
    "encryption_required", "index_coverage_required", "index_no_gap_required", "index_mismatch_blocks_required",
    "auto_index_opened", "index_rewrite_opened",
    "index_hash_required", "index_recompute_required", "index_immutable_required", "index_order_required", "index_unique_required", "index_skip_opened", "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "index_opened", "index_available", "immutable_purchased",
    "delete_source_after_index", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_INDEX_DATA_SOURCE) {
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
    defects.push("index-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("index_coverage_required" in rec &&
      rec.index_coverage_required !== true) {
    defects.push("index-coverage-incomplete");
  }
  if ("index_no_gap_required" in rec &&
      rec.index_no_gap_required !== true) {
    defects.push("index-gap-ignored");
  }
  if ("index_mismatch_blocks_required" in rec &&
      rec.index_mismatch_blocks_required !== true) {
    defects.push("index-mismatch-not-blocking");
  }
  if ("auto_index_opened" in rec &&
      rec.auto_index_opened !== false) {
    defects.push("auto-index-opened");
  }
  if ("index_rewrite_opened" in rec &&
      rec.index_rewrite_opened !== false) {
    defects.push("index-rewrite-opened");
  }
  if ("index_hash_required" in rec &&
      rec.index_hash_required !== true) {
    defects.push("index-hash-not-required");
  }
  if ("index_recompute_required" in rec &&
      rec.index_recompute_required !== true) {
    defects.push("index-recompute-not-required");
  }
  if ("index_immutable_required" in rec &&
      rec.index_immutable_required !== true) {
    defects.push("index-not-immutable");
  }
  if ("index_order_required" in rec &&
      rec.index_order_required !== true) {
    defects.push("index-order-not-required");
  }
  if ("index_unique_required" in rec &&
      rec.index_unique_required !== true) {
    defects.push("index-not-unique");
  }
  if ("index_skip_opened" in rec &&
      rec.index_skip_opened !== false) {
    defects.push("index-skip-opened");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_INDEX_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("index_mode" in rec &&
      !(DOWNLOAD_INDEX_MODES as readonly string[])
        .includes(rec.index_mode as string)) {
    defects.push("index-mode-unknown");
  }
  if ("index_scope" in rec &&
      !(DOWNLOAD_INDEX_SCOPES as readonly string[])
        .includes(rec.index_scope as string)) {
    defects.push("index-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_INDEX_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("index_opened" in rec && rec.index_opened !== false) {
    defects.push("index-claimed-opened");
  }
  if ("index_available" in rec && rec.index_available !== false) {
    defects.push("index-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["index_count", "indexed_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_INDEX_LIMITS[`${k}_min`],
        DOWNLOAD_INDEX_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.index_count && counts.indexed_count &&
      counts.pending_count &&
      (rec.indexed_count as number) + (rec.pending_count as number) !==
        rec.index_count) {
    defects.push("indexed-plus-pending-mismatch");
  }
  if (counts.indexed_count && counts.file_count) {
    const indexed = rec.indexed_count as number;
    const files = rec.file_count as number;
    if (files > indexed) {
      defects.push("files-exceed-indexed");
    }
    if (indexed > 0 && files === 0) {
      defects.push("indexed-without-files");
    }
  }
  if ("max_index_mb" in rec &&
      !isIntIn(rec.max_index_mb,
        DOWNLOAD_INDEX_LIMITS.max_index_mb_min,
        DOWNLOAD_INDEX_LIMITS.max_index_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_INDEX_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_INDEX_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("index_copy_count" in rec &&
      !isIntIn(rec.index_copy_count,
        DOWNLOAD_INDEX_LIMITS.index_copy_count_min,
        DOWNLOAD_INDEX_LIMITS.index_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.index_copy_count, 0, 2) &&
      counts.indexed_count &&
      (rec.index_copy_count as number) > 0 &&
      (rec.indexed_count as number) === 0) {
    defects.push("index-copy-without-indexed");
  }
  if ("index_age_days" in rec &&
      !isIntIn(rec.index_age_days,
        DOWNLOAD_INDEX_LIMITS.index_age_days_min,
        DOWNLOAD_INDEX_LIMITS.index_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.index_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.index_age_days as number) >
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
  if ("delete_source_after_index" in rec && rec.delete_source_after_index !== false) {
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
    for (const k of ["index_count", "indexed_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_INDEX_LIMITS.columns_min,
        DOWNLOAD_INDEX_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_INDEX_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_INDEX_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_INDEX_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_INDEX_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "index-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("index-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_INDEX_LIMITS.badge_count_min,
              DOWNLOAD_INDEX_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 索引总览为当前节、前三节开放查看索引
 *  灰锁, 示例明标, 下载索引未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadIndexClaim(): DownloadIndexClaim {
  return {
    enabled: true,
    active_section: "index-overview",
    sections: DOWNLOAD_INDEX_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_INDEX_SECTION_LABELS_ZH[id],
      locked: id === "index-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_INDEX_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    index_coverage_required: true,
    index_no_gap_required: true,
    index_mismatch_blocks_required: true,
    auto_index_opened: false,
    index_rewrite_opened: false,
    index_hash_required: true,
    index_recompute_required: true,
    index_immutable_required: true,
    index_order_required: true,
    index_unique_required: true,
    index_skip_opened: false,
    official_bite_required: true,
    judgment: DOWNLOAD_INDEX_JUDGMENT,
    index_mode: "point-in-time",
    index_scope: "brain",
    storage_provider: DOWNLOAD_INDEX_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    index_opened: false,
    index_available: false,
    index_count: 0,
    indexed_count: 0,
    pending_count: 0,
    file_count: 0,
    max_index_mb: 100,
    snapshot_retention_days: 365,
    index_copy_count: 0,
    index_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_index: false,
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

/** 下载索引布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看索引不冒充可点); 不合法/disabled 返回空数组. */
export function downloadIndexLayout(claim: unknown): string[][] {
  if (!validateDownloadIndexClaim(claim).ok) return [];
  const c = claim as DownloadIndexClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载索引摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadIndexSummary(claim: unknown): string {
  if (!validateDownloadIndexClaim(claim).ok) return "";
  const c = claim as DownloadIndexClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_INDEX_SECTION_LABELS_ZH[
    c.active_section as DownloadIndexSectionId];
  const records_ = c.index_count > 0
    ? `示例索引记录 ${c.index_count}（文件 ${c.file_count} · ` +
      `已索引 ${c.indexed_count} · 待处理 ${c.pending_count}）`
    : "暂无索引记录";
  return `下载索引 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.index_age_days} 天 · 不许未来时点 · 下载索引未开通 · 索引须覆盖全部条目顺序不可乱序号不许缺口不许跳过校验不许改写索引 · 索引须带哈希核对 · 索引须重算比对 · 索引不匹配须阻断 · 索引不可篡改 · 不自动建索引不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载索引: opts 精确键集严格索引核查, pending 自动重算
 *  (copy-indexed), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 索引核查百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadIndexPct(claim: unknown): number | null {
  const verdict = validateDownloadIndexClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadIndexClaim;
  if (!c.enabled || c.index_count === 0) return null;
  return Math.round((c.indexed_count / c.index_count) * 100);
}

export function planCockpitDownloadIndex(opts: {
  indexCount?: number; indexedCount?: number;
  fileCount?: number; indexMode?: string;
  indexScope?: string; maxIndexMb?: number; snapshotRetentionDays?: number; indexCopyCount?: number; indexAgeDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "indexCount", "indexedCount", "fileCount",
    "indexMode", "indexScope", "maxIndexMb", "snapshotRetentionDays",
    "indexCopyCount", "indexAgeDays", "columns",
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
  const records_ = opts.indexCount ?? 0;
  const indexed = opts.indexedCount ?? 0;
  const claim: DownloadIndexClaim = {
    ...currentDownloadIndexClaim(),
    enabled: !(opts.reducedMotion ?? false),
    index_count: records_,
    indexed_count: indexed,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(indexed)
      ? records_ - indexed : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.indexMode !== undefined
      ? { index_mode: opts.indexMode } : {}),
    ...(opts.indexScope !== undefined
      ? { index_scope: opts.indexScope } : {}),
    ...(opts.maxIndexMb !== undefined
      ? { max_index_mb: opts.maxIndexMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.indexCopyCount !== undefined
      ? { index_copy_count: opts.indexCopyCount } : {}),
    ...(opts.indexAgeDays !== undefined
      ? { index_age_days: opts.indexAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.index_count = 0;
    claim.indexed_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadIndexClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadIndexLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadIndexSummary(claim)
      : "下载索引静止（减少动态）",
  };
}
