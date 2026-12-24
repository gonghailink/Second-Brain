// Cockpit download sequence core — 下载序号面 + 严格序号核查
// (数据工具/数据中心「下载序号」入口面, 与 download-full-scan 分工: 那核管下载全量扫描面, 本核管下载序号面（序号信息/序号结果, 序号须起于1、唯一、单调递增、连续不断不许缺口忽略放行、首号须钉锚点、每号须引用前号哈希、断号须阻断、序号不复用不重排、不自动建序号不永久删除）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 下载须序号核查核查+序号核查校验+
// 序号核查核查+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载序号未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_SEQUENCE_SECTION_IDS = [
  "sequence-overview", "sequence-details",
  "sequence-check", "sequence-view",
] as const;
export type DownloadSequenceSectionId =
  (typeof DOWNLOAD_SEQUENCE_SECTION_IDS)[number];

export const DOWNLOAD_SEQUENCE_SECTION_LABELS_ZH:
  Record<DownloadSequenceSectionId, string> = {
  "sequence-overview": "序号总览",
  "sequence-details": "序号信息",
  "sequence-check": "序号结果",
  "sequence-view": "查看序号",
};

export const DOWNLOAD_SEQUENCE_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadSequenceMode = (typeof DOWNLOAD_SEQUENCE_MODES)[number];

export const DOWNLOAD_SEQUENCE_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadSequenceScope = (typeof DOWNLOAD_SEQUENCE_SCOPES)[number];

export const DOWNLOAD_SEQUENCE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  sequence_count_min: 0, sequence_count_max: 99999,
  sequenced_count_min: 0, sequenced_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_sequence_mb_min: 1, max_sequence_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  sequence_copy_count_min: 0, sequence_copy_count_max: 2,
  sequence_age_days_min: 0, sequence_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_SEQUENCE_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_SEQUENCE_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_SEQUENCE_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadSequenceSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadSequenceClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadSequenceSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  sequence_continuous_required: boolean;
  sequence_break_blocks_required: boolean;
  sequence_anchor_required: boolean;
  sequence_prev_hash_required: boolean;
  sequence_start_one_required: boolean;
  sequence_unique_required: boolean;
  sequence_monotonic_required: boolean;
  sequence_contiguous_required: boolean;
  sequence_no_reuse_required: boolean;
  sequence_gap_blocks_required: boolean;
  sequence_reuse_opened: boolean;
  sequence_reorder_opened: boolean;
  auto_sequence_opened: boolean;
  gap_ignored_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  sequence_mode: string;
  sequence_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  sequence_opened: boolean;
  sequence_available: boolean;
  sequence_count: number;
  sequenced_count: number;
  pending_count: number;
  file_count: number;
  max_sequence_mb: number;
  snapshot_retention_days: number;
  sequence_copy_count: number;
  sequence_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_sequence: boolean;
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

export interface DownloadSequenceVerdict {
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
  "encryption_required", "sequence_continuous_required", "sequence_break_blocks_required",
  "auto_sequence_opened", "gap_ignored_opened",
  "sequence_anchor_required", "sequence_prev_hash_required", "sequence_start_one_required", "sequence_unique_required", "sequence_monotonic_required", "sequence_contiguous_required", "sequence_no_reuse_required", "sequence_gap_blocks_required", "sequence_reuse_opened", "sequence_reorder_opened", "official_bite_required", "judgment", "sequence_mode",
  "sequence_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "sequence_opened", "sequence_available",
  "sequence_count", "sequenced_count", "pending_count",
  "file_count", "max_sequence_mb", "snapshot_retention_days",
  "sequence_copy_count", "sequence_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_sequence", "overwrite_existing", "source_retained",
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

/** 严格校验下载序号声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  sequence_opened/sequence_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看序号恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核序号核查/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; sequence_mode 四格式/sequence_scope
 *  四范围白名单大小写敏感; sequence_opened/
 *  sequence_available 恒严格 false (下载序号未开通冒充可
 *  执行真冷仓/启用拒); copy/sequenced/pending/file 整数
 *  0..99999 且 sequenced+pending 恒等于 copy (对不上
 *  拒), file 不超 sequenced 且 sequenced>0 时 file 恒
 *  >0 (编号了却没文件/没编号冒充有文件拒);
 *  max_sequence_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; sequence_copy_count 0..2
 *  (R2 冷仓至多两份, 无序号核查冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_sequence/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadSequenceClaim(
  input: unknown,
): DownloadSequenceVerdict {
  const defects: string[] = [];
  const done = (): DownloadSequenceVerdict => ({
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
    "encryption_required", "sequence_continuous_required", "sequence_break_blocks_required",
    "auto_sequence_opened", "gap_ignored_opened",
    "sequence_anchor_required", "sequence_prev_hash_required", "sequence_start_one_required", "sequence_unique_required", "sequence_monotonic_required", "sequence_contiguous_required", "sequence_no_reuse_required", "sequence_gap_blocks_required", "sequence_reuse_opened", "sequence_reorder_opened", "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "sequence_opened", "sequence_available", "immutable_purchased",
    "delete_source_after_sequence", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_SEQUENCE_DATA_SOURCE) {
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
    defects.push("sequence-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("sequence_continuous_required" in rec &&
      rec.sequence_continuous_required !== true) {
    defects.push("sequence-not-continuous");
  }
  if ("sequence_break_blocks_required" in rec &&
      rec.sequence_break_blocks_required !== true) {
    defects.push("sequence-break-not-blocking");
  }
  if ("auto_sequence_opened" in rec &&
      rec.auto_sequence_opened !== false) {
    defects.push("auto-sequence-opened");
  }
  if ("gap_ignored_opened" in rec &&
      rec.gap_ignored_opened !== false) {
    defects.push("gap-ignored-opened");
  }
  if ("sequence_anchor_required" in rec &&
      rec.sequence_anchor_required !== true) {
    defects.push("sequence-anchor-not-required");
  }
  if ("sequence_prev_hash_required" in rec &&
      rec.sequence_prev_hash_required !== true) {
    defects.push("sequence-prev-hash-not-required");
  }
  for (const [k, d] of [
    ["sequence_start_one_required", "sequence-not-start-one"],
    ["sequence_unique_required", "sequence-not-unique"],
    ["sequence_monotonic_required", "sequence-not-monotonic"],
    ["sequence_contiguous_required", "sequence-not-contiguous"],
    ["sequence_no_reuse_required", "sequence-reuse-not-forbidden"],
    ["sequence_gap_blocks_required", "sequence-gap-not-blocking"],
  ] as const) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  for (const [k, d] of [
    ["sequence_reuse_opened", "sequence-reuse-opened"],
    ["sequence_reorder_opened", "sequence-reorder-opened"],
  ] as const) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_SEQUENCE_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("sequence_mode" in rec &&
      !(DOWNLOAD_SEQUENCE_MODES as readonly string[])
        .includes(rec.sequence_mode as string)) {
    defects.push("sequence-mode-unknown");
  }
  if ("sequence_scope" in rec &&
      !(DOWNLOAD_SEQUENCE_SCOPES as readonly string[])
        .includes(rec.sequence_scope as string)) {
    defects.push("sequence-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_SEQUENCE_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("sequence_opened" in rec && rec.sequence_opened !== false) {
    defects.push("sequence-claimed-opened");
  }
  if ("sequence_available" in rec && rec.sequence_available !== false) {
    defects.push("sequence-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["sequence_count", "sequenced_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_SEQUENCE_LIMITS[`${k}_min`],
        DOWNLOAD_SEQUENCE_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.sequence_count && counts.sequenced_count &&
      counts.pending_count &&
      (rec.sequenced_count as number) + (rec.pending_count as number) !==
        rec.sequence_count) {
    defects.push("sequenced-plus-pending-mismatch");
  }
  if (counts.sequenced_count && counts.file_count) {
    const sequenced = rec.sequenced_count as number;
    const files = rec.file_count as number;
    if (files > sequenced) {
      defects.push("files-exceed-sequenced");
    }
    if (sequenced > 0 && files === 0) {
      defects.push("sequenced-without-files");
    }
  }
  if ("max_sequence_mb" in rec &&
      !isIntIn(rec.max_sequence_mb,
        DOWNLOAD_SEQUENCE_LIMITS.max_sequence_mb_min,
        DOWNLOAD_SEQUENCE_LIMITS.max_sequence_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_SEQUENCE_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_SEQUENCE_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("sequence_copy_count" in rec &&
      !isIntIn(rec.sequence_copy_count,
        DOWNLOAD_SEQUENCE_LIMITS.sequence_copy_count_min,
        DOWNLOAD_SEQUENCE_LIMITS.sequence_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.sequence_copy_count, 0, 2) &&
      counts.sequenced_count &&
      (rec.sequence_copy_count as number) > 0 &&
      (rec.sequenced_count as number) === 0) {
    defects.push("sequence-copy-without-sequenced");
  }
  if ("sequence_age_days" in rec &&
      !isIntIn(rec.sequence_age_days,
        DOWNLOAD_SEQUENCE_LIMITS.sequence_age_days_min,
        DOWNLOAD_SEQUENCE_LIMITS.sequence_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.sequence_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.sequence_age_days as number) >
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
  if ("delete_source_after_sequence" in rec && rec.delete_source_after_sequence !== false) {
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
    for (const k of ["sequence_count", "sequenced_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_SEQUENCE_LIMITS.columns_min,
        DOWNLOAD_SEQUENCE_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_SEQUENCE_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_SEQUENCE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_SEQUENCE_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_SEQUENCE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "sequence-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("sequence-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_SEQUENCE_LIMITS.badge_count_min,
              DOWNLOAD_SEQUENCE_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 序号总览为当前节、前三节开放查看序号
 *  灰锁, 示例明标, 下载序号未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadSequenceClaim(): DownloadSequenceClaim {
  return {
    enabled: true,
    active_section: "sequence-overview",
    sections: DOWNLOAD_SEQUENCE_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_SEQUENCE_SECTION_LABELS_ZH[id],
      locked: id === "sequence-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_SEQUENCE_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    sequence_continuous_required: true,
    sequence_break_blocks_required: true,
    auto_sequence_opened: false,
    gap_ignored_opened: false,
    sequence_anchor_required: true,
    sequence_prev_hash_required: true,
    sequence_start_one_required: true,
    sequence_unique_required: true,
    sequence_monotonic_required: true,
    sequence_contiguous_required: true,
    sequence_no_reuse_required: true,
    sequence_gap_blocks_required: true,
    sequence_reuse_opened: false,
    sequence_reorder_opened: false,
    official_bite_required: true,
    judgment: DOWNLOAD_SEQUENCE_JUDGMENT,
    sequence_mode: "point-in-time",
    sequence_scope: "brain",
    storage_provider: DOWNLOAD_SEQUENCE_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    sequence_opened: false,
    sequence_available: false,
    sequence_count: 0,
    sequenced_count: 0,
    pending_count: 0,
    file_count: 0,
    max_sequence_mb: 100,
    snapshot_retention_days: 365,
    sequence_copy_count: 0,
    sequence_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_sequence: false,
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

/** 下载序号布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看序号不冒充可点); 不合法/disabled 返回空数组. */
export function downloadSequenceLayout(claim: unknown): string[][] {
  if (!validateDownloadSequenceClaim(claim).ok) return [];
  const c = claim as DownloadSequenceClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载序号摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadSequenceSummary(claim: unknown): string {
  if (!validateDownloadSequenceClaim(claim).ok) return "";
  const c = claim as DownloadSequenceClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_SEQUENCE_SECTION_LABELS_ZH[
    c.active_section as DownloadSequenceSectionId];
  const records_ = c.sequence_count > 0
    ? `示例序号记录 ${c.sequence_count}（文件 ${c.file_count} · ` +
      `已编号 ${c.sequenced_count} · 待处理 ${c.pending_count}）`
    : "暂无序号记录";
  return `下载序号 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.sequence_age_days} 天 · 不许未来时点 · 下载序号未开通 · 序号须起于1 · 序号须唯一 · 序号须单调递增 · 序号须连续不断不许缺口忽略放行 · 缺口须阻断 · 序号不复用不重排 · 首号须钉锚点 · 每号须引用前号哈希 · 断号须阻断 · 不自动建序号不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载序号: opts 精确键集严格序号核查, pending 自动重算
 *  (copy-sequenced), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 序号核查百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadSequencePct(claim: unknown): number | null {
  const verdict = validateDownloadSequenceClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadSequenceClaim;
  if (!c.enabled || c.sequence_count === 0) return null;
  return Math.round((c.sequenced_count / c.sequence_count) * 100);
}

export function planCockpitDownloadSequence(opts: {
  sequenceCount?: number; sequencedCount?: number;
  fileCount?: number; sequenceMode?: string;
  sequenceScope?: string; maxSequenceMb?: number; snapshotRetentionDays?: number; sequenceCopyCount?: number; sequenceAgeDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "sequenceCount", "sequencedCount", "fileCount",
    "sequenceMode", "sequenceScope", "maxSequenceMb", "snapshotRetentionDays",
    "sequenceCopyCount", "sequenceAgeDays", "columns",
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
  const records_ = opts.sequenceCount ?? 0;
  const sequenced = opts.sequencedCount ?? 0;
  const claim: DownloadSequenceClaim = {
    ...currentDownloadSequenceClaim(),
    enabled: !(opts.reducedMotion ?? false),
    sequence_count: records_,
    sequenced_count: sequenced,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(sequenced)
      ? records_ - sequenced : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.sequenceMode !== undefined
      ? { sequence_mode: opts.sequenceMode } : {}),
    ...(opts.sequenceScope !== undefined
      ? { sequence_scope: opts.sequenceScope } : {}),
    ...(opts.maxSequenceMb !== undefined
      ? { max_sequence_mb: opts.maxSequenceMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.sequenceCopyCount !== undefined
      ? { sequence_copy_count: opts.sequenceCopyCount } : {}),
    ...(opts.sequenceAgeDays !== undefined
      ? { sequence_age_days: opts.sequenceAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.sequence_count = 0;
    claim.sequenced_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadSequenceClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadSequenceLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadSequenceSummary(claim)
      : "下载序号静止（减少动态）",
  };
}
