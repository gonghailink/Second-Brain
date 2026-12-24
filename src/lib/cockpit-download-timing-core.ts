// Cockpit download timing core — 下载时序面 + 严格校验
// (数据工具/数据中心「下载时序」入口面, 与 download-compare 分工: 那核管比对本身, 本核管下载时序本身（恒定时间防时序泄漏、无论匹配位置工作量恒等、缺失也须哑比对、无秘密相关分支、耗时不随匹配长度变、不许位置泄漏、全长比对不许短路截断、只比对规范形式、同形字须拒、大小写敏感、不匹配须阻断）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 查看时序须核查+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载时序未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_NORMALIZE_SECTION_IDS = [
  "timing-overview", "timing-details",
  "timing-check", "timing-view",
] as const;
export type DownloadTimingSectionId =
  (typeof DOWNLOAD_NORMALIZE_SECTION_IDS)[number];

export const DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH:
  Record<DownloadTimingSectionId, string> = {
  "timing-overview": "时序总览",
  "timing-details": "时序信息",
  "timing-check": "时序结果",
  "timing-view": "查看时序",
};

export const DOWNLOAD_NORMALIZE_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadTimingMode = (typeof DOWNLOAD_NORMALIZE_MODES)[number];

export const DOWNLOAD_NORMALIZE_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadTimingScope = (typeof DOWNLOAD_NORMALIZE_SCOPES)[number];

export const DOWNLOAD_NORMALIZE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  timing_count_min: 0, timing_count_max: 99999,
  checked_count_min: 0, checked_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_timing_mb_min: 1, max_timing_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  timing_copy_count_min: 0, timing_copy_count_max: 2,
  timing_age_days_min: 0, timing_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_NORMALIZE_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_NORMALIZE_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_NORMALIZE_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadTimingSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadTimingClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadTimingSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  timing_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  timing_full_scan_required: boolean;
  timing_mismatch_blocks_required: boolean;
  auto_timing_opened: boolean;
  timing_form_pinned_required: boolean;
  timing_idempotent_required: boolean;
  timing_constant_time_required: boolean;
  timing_equal_work_required: boolean;
  timing_dummy_compare_required: boolean;
  timing_branchless_required: boolean;
  timing_length_independent_required: boolean;
  timing_no_position_leak_required: boolean;
  timing_full_length_required: boolean;
  timing_canonical_only_required: boolean;
  timing_homoglyph_rejected_required: boolean;
  timing_loose_opened: boolean;
  timing_truncated_opened: boolean;
  timing_mismatch_ignored_opened: boolean;
  timing_original_preserved_required: boolean;
  timing_not_secret_required: boolean;
  timing_zero_width_stripped_required: boolean;
  timing_whitespace_trimmed_required: boolean;
  timing_homoglyph_folded_required: boolean;
  timing_case_sensitive_required: boolean;
  timing_no_short_circuit_required: boolean;
  timing_value_mutated_opened: boolean;
  timing_early_exit_opened: boolean;
  timing_leak_opened: boolean;
  timing_position_leak_opened: boolean;
  timing_secret_branch_opened: boolean;
  timing_whitespace_allowed_opened: boolean;
  timing_homoglyph_allowed_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  timing_mode: string;
  timing_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  timing_opened: boolean;
  timing_available: boolean;
  timing_count: number;
  checked_count: number;
  pending_count: number;
  file_count: number;
  max_timing_mb: number;
  snapshot_retention_days: number;
  timing_copy_count: number;
  timing_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_timing: boolean;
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

export interface DownloadTimingVerdict {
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
  "example_data", "show_example_label", "timing_check_required", "confirmation_required",
  "encryption_required", "timing_full_scan_required", "timing_mismatch_blocks_required",
  "auto_timing_opened", "timing_form_pinned_required",
  "timing_idempotent_required", "timing_constant_time_required", "timing_equal_work_required", "timing_dummy_compare_required", "timing_branchless_required", "timing_length_independent_required", "timing_no_position_leak_required",
  "timing_full_length_required", "timing_canonical_only_required",
  "timing_homoglyph_rejected_required", "timing_loose_opened",
  "timing_truncated_opened", "timing_mismatch_ignored_opened",
  "timing_original_preserved_required", "timing_not_secret_required",
  "timing_zero_width_stripped_required", "timing_whitespace_trimmed_required", "timing_homoglyph_folded_required", "timing_case_sensitive_required", "timing_no_short_circuit_required",
  "timing_value_mutated_opened", "timing_early_exit_opened", "timing_leak_opened", "timing_position_leak_opened", "timing_secret_branch_opened", "timing_whitespace_allowed_opened", "timing_homoglyph_allowed_opened",
  "official_bite_required", "judgment", "timing_mode",
  "timing_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "timing_opened", "timing_available",
  "timing_count", "checked_count", "pending_count",
  "file_count", "max_timing_mb", "snapshot_retention_days",
  "timing_copy_count", "timing_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_timing", "overwrite_existing", "source_retained",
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

/** 严格校验下载时序声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  timing_check_required/official_bite_required/
 *  timing_opened/timing_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看时序恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  timing_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核时序/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; timing_mode 四格式/timing_scope
 *  四范围白名单大小写敏感; timing_opened/
 *  timing_available 恒严格 false (下载时序未开通冒充可
 *  执行真冷仓/启用拒); copy/checked/pending/file 整数
 *  0..99999 且 checked+pending 恒等于 copy (对不上
 *  拒), file 不超 checked 且 checked>0 时 file 恒
 *  >0 (时序了却没文件/没时序冒充有文件拒);
 *  max_timing_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; timing_copy_count 0..2
 *  (R2 冷仓至多两份, 无时序冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_timing/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadTimingClaim(
  input: unknown,
): DownloadTimingVerdict {
  const defects: string[] = [];
  const done = (): DownloadTimingVerdict => ({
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
    "timing_check_required", "confirmation_required",
    "encryption_required", "timing_full_scan_required", "timing_mismatch_blocks_required",
    "auto_timing_opened", "timing_form_pinned_required",
  "timing_idempotent_required", "timing_constant_time_required", "timing_equal_work_required", "timing_dummy_compare_required", "timing_branchless_required", "timing_length_independent_required", "timing_no_position_leak_required",
  "timing_full_length_required", "timing_canonical_only_required",
  "timing_homoglyph_rejected_required", "timing_loose_opened",
  "timing_truncated_opened", "timing_mismatch_ignored_opened",
  "timing_original_preserved_required", "timing_not_secret_required",
  "timing_zero_width_stripped_required", "timing_whitespace_trimmed_required", "timing_homoglyph_folded_required", "timing_case_sensitive_required", "timing_no_short_circuit_required",
  "timing_value_mutated_opened", "timing_early_exit_opened", "timing_leak_opened", "timing_position_leak_opened", "timing_secret_branch_opened", "timing_whitespace_allowed_opened", "timing_homoglyph_allowed_opened",
  "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "timing_opened", "timing_available", "immutable_purchased",
    "delete_source_after_timing", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_NORMALIZE_DATA_SOURCE) {
    defects.push("data-source-not-example");
  }
  if ("example_data" in rec && rec.example_data !== true) {
    defects.push("example-data-not-labelled");
  }
  if ("show_example_label" in rec && rec.show_example_label !== true) {
    defects.push("example-label-hidden");
  }
  if ("timing_check_required" in rec &&
      rec.timing_check_required !== true) {
    defects.push("timing-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("timing_full_scan_required" in rec &&
      rec.timing_full_scan_required !== true) {
    defects.push("timing-timing-not-required");
  }
  if ("timing_mismatch_blocks_required" in rec &&
      rec.timing_mismatch_blocks_required !== true) {
    defects.push("timing-mismatch-not-blocking");
  }
  if ("auto_timing_opened" in rec &&
      rec.auto_timing_opened !== false) {
    defects.push("auto-timing-opened");
  }
  for (const k of ["timing_form_pinned_required",
    "timing_idempotent_required", "timing_constant_time_required", "timing_equal_work_required", "timing_dummy_compare_required", "timing_branchless_required", "timing_length_independent_required", "timing_no_position_leak_required",
    "timing_full_length_required", "timing_canonical_only_required",
    "timing_homoglyph_rejected_required", "timing_original_preserved_required",
    "timing_not_secret_required", "timing_zero_width_stripped_required", "timing_whitespace_trimmed_required", "timing_homoglyph_folded_required", "timing_case_sensitive_required", "timing_no_short_circuit_required"]) {
    if (k in rec && rec[k] !== true) {
      defects.push(`${k.replaceAll("_", "-")}-not-pinned`);
    }
  }
  if ("timing_mismatch_ignored_opened" in rec &&
      rec.timing_mismatch_ignored_opened !== false) {
    defects.push("timing-mismatch-ignored-opened");
  }
  for (const k of ["timing_loose_opened",
    "timing_truncated_opened", "timing_value_mutated_opened",
    "timing_early_exit_opened", "timing_leak_opened", "timing_position_leak_opened", "timing_secret_branch_opened", "timing_whitespace_allowed_opened", "timing_homoglyph_allowed_opened"]) {
    if (k in rec && rec[k] !== false) {
      defects.push(`${k.replaceAll("_", "-")}-opened`);
    }
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_NORMALIZE_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("timing_mode" in rec &&
      !(DOWNLOAD_NORMALIZE_MODES as readonly string[])
        .includes(rec.timing_mode as string)) {
    defects.push("timing-mode-unknown");
  }
  if ("timing_scope" in rec &&
      !(DOWNLOAD_NORMALIZE_SCOPES as readonly string[])
        .includes(rec.timing_scope as string)) {
    defects.push("timing-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_NORMALIZE_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("timing_opened" in rec && rec.timing_opened !== false) {
    defects.push("timing-claimed-opened");
  }
  if ("timing_available" in rec && rec.timing_available !== false) {
    defects.push("timing-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["timing_count", "checked_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_NORMALIZE_LIMITS[`${k}_min`],
        DOWNLOAD_NORMALIZE_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.timing_count && counts.checked_count &&
      counts.pending_count &&
      (rec.checked_count as number) + (rec.pending_count as number) !==
        rec.timing_count) {
    defects.push("checked-plus-pending-mismatch");
  }
  if (counts.checked_count && counts.file_count) {
    const checked = rec.checked_count as number;
    const files = rec.file_count as number;
    if (files > checked) {
      defects.push("files-exceed-checked");
    }
    if (checked > 0 && files === 0) {
      defects.push("checked-without-files");
    }
  }
  if ("max_timing_mb" in rec &&
      !isIntIn(rec.max_timing_mb,
        DOWNLOAD_NORMALIZE_LIMITS.max_timing_mb_min,
        DOWNLOAD_NORMALIZE_LIMITS.max_timing_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_NORMALIZE_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_NORMALIZE_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("timing_copy_count" in rec &&
      !isIntIn(rec.timing_copy_count,
        DOWNLOAD_NORMALIZE_LIMITS.timing_copy_count_min,
        DOWNLOAD_NORMALIZE_LIMITS.timing_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.timing_copy_count, 0, 2) &&
      counts.checked_count &&
      (rec.timing_copy_count as number) > 0 &&
      (rec.checked_count as number) === 0) {
    defects.push("timing-copy-without-checked");
  }
  if ("timing_age_days" in rec &&
      !isIntIn(rec.timing_age_days,
        DOWNLOAD_NORMALIZE_LIMITS.timing_age_days_min,
        DOWNLOAD_NORMALIZE_LIMITS.timing_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.timing_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.timing_age_days as number) >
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
  if ("delete_source_after_timing" in rec && rec.delete_source_after_timing !== false) {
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
    for (const k of ["timing_count", "checked_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_NORMALIZE_LIMITS.columns_min,
        DOWNLOAD_NORMALIZE_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_NORMALIZE_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_NORMALIZE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_NORMALIZE_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "timing-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("timing-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_NORMALIZE_LIMITS.badge_count_min,
              DOWNLOAD_NORMALIZE_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 时序总览为当前节、前三节开放查看时序
 *  灰锁, 示例明标, 下载时序未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadTimingClaim(): DownloadTimingClaim {
  return {
    enabled: true,
    active_section: "timing-overview",
    sections: DOWNLOAD_NORMALIZE_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH[id],
      locked: id === "timing-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_NORMALIZE_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    timing_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    timing_full_scan_required: true,
    timing_mismatch_blocks_required: true,
    auto_timing_opened: false,
    timing_form_pinned_required: true,
    timing_idempotent_required: true,
    timing_constant_time_required: true,
    timing_equal_work_required: true,
    timing_dummy_compare_required: true,
    timing_branchless_required: true,
    timing_length_independent_required: true,
    timing_no_position_leak_required: true,
    timing_full_length_required: true,
    timing_canonical_only_required: true,
    timing_homoglyph_rejected_required: true,
    timing_loose_opened: false,
    timing_truncated_opened: false,
    timing_mismatch_ignored_opened: false,
    timing_original_preserved_required: true,
    timing_not_secret_required: true,
    timing_zero_width_stripped_required: true,
    timing_whitespace_trimmed_required: true,
    timing_homoglyph_folded_required: true,
    timing_case_sensitive_required: true,
    timing_no_short_circuit_required: true,
    timing_value_mutated_opened: false,
    timing_early_exit_opened: false,
    timing_leak_opened: false,
    timing_position_leak_opened: false,
    timing_secret_branch_opened: false,
    timing_whitespace_allowed_opened: false,
    timing_homoglyph_allowed_opened: false,
    official_bite_required: true,
    judgment: DOWNLOAD_NORMALIZE_JUDGMENT,
    timing_mode: "point-in-time",
    timing_scope: "brain",
    storage_provider: DOWNLOAD_NORMALIZE_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    timing_opened: false,
    timing_available: false,
    timing_count: 0,
    checked_count: 0,
    pending_count: 0,
    file_count: 0,
    max_timing_mb: 100,
    snapshot_retention_days: 365,
    timing_copy_count: 0,
    timing_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_timing: false,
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

/** 下载时序布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看时序不冒充可点); 不合法/disabled 返回空数组. */
export function downloadTimingLayout(claim: unknown): string[][] {
  if (!validateDownloadTimingClaim(claim).ok) return [];
  const c = claim as DownloadTimingClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载时序时序: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadTimingSummary(claim: unknown): string {
  if (!validateDownloadTimingClaim(claim).ok) return "";
  const c = claim as DownloadTimingClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH[
    c.active_section as DownloadTimingSectionId];
  const records_ = c.timing_count > 0
    ? `示例时序记录 ${c.timing_count}（文件 ${c.file_count} · ` +
      `已校验 ${c.checked_count} · 待处理 ${c.pending_count}）`
    : "暂无时序记录";
  return `下载时序 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.timing_age_days} 天 · 不许未来时点 · 下载时序未开通 · 时序须恒定时间防时序泄漏 · 无论匹配位置工作量恒等 · 缺失也须哑比对 · 无秘密相关分支 · 耗时不随匹配长度变 · 不许位置泄漏 · 须全长比对不许短路截断 · 只比对规范形式 · 同形字须拒 · 大小写敏感 · 形式钉死 NFKC · 零宽须剥离 · 首尾空白须修剪 · 时序须幂等 · 原值须保留不改写 · 不是秘密不能单独鉴权 · 不许宽松时序 · 时序须全量扫描核查 · 时序不匹配须阻断不许忽略放行 · 不自动时序核查不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载时序: opts 精确键集严格时序, pending 自动重算
 *  (copy-checked), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 时序百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadTimingPct(claim: unknown): number | null {
  const verdict = validateDownloadTimingClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadTimingClaim;
  if (!c.enabled || c.timing_count === 0) return null;
  return Math.round((c.checked_count / c.timing_count) * 100);
}

export function planCockpitDownloadTiming(opts: {
  foldCount?: number; checkedCount?: number;
  fileCount?: number; foldMode?: string;
  foldScope?: string; maxIntegrityMb?: number; snapshotRetentionDays?: number; foldCopyCount?: number; foldAgeDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "foldCount", "checkedCount", "fileCount",
    "foldMode", "foldScope", "maxIntegrityMb", "snapshotRetentionDays",
    "foldCopyCount", "foldAgeDays", "columns",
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
  const records_ = opts.foldCount ?? 0;
  const checked = opts.checkedCount ?? 0;
  const claim: DownloadTimingClaim = {
    ...currentDownloadTimingClaim(),
    enabled: !(opts.reducedMotion ?? false),
    timing_count: records_,
    checked_count: checked,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(checked)
      ? records_ - checked : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.foldMode !== undefined
      ? { timing_mode: opts.foldMode } : {}),
    ...(opts.foldScope !== undefined
      ? { timing_scope: opts.foldScope } : {}),
    ...(opts.maxIntegrityMb !== undefined
      ? { max_timing_mb: opts.maxIntegrityMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.foldCopyCount !== undefined
      ? { timing_copy_count: opts.foldCopyCount } : {}),
    ...(opts.foldAgeDays !== undefined
      ? { timing_age_days: opts.foldAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.timing_count = 0;
    claim.checked_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadTimingClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadTimingLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadTimingSummary(claim)
      : "下载时序静止（减少动态）",
  };
}
