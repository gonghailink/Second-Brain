// Cockpit download leak core — 下载防泄漏面 + 严格校验
// (数据工具/数据中心「下载防泄漏」入口面, 与 download-timing 分工: 那核管时序本身, 本核管下载防泄漏本身（防时序泄漏、错误信息不泄漏细节、存在性不泄漏须哑比对、无秘密相关分支、响应不区分不泄漏、不许位置泄漏、全长比对不许短路截断、只比对规范形式、同形字须拒、大小写敏感、不匹配须阻断）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 查看防泄漏须核查+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载防泄漏未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_NORMALIZE_SECTION_IDS = [
  "leak-overview", "leak-details",
  "leak-check", "leak-view",
] as const;
export type DownloadLeakSectionId =
  (typeof DOWNLOAD_NORMALIZE_SECTION_IDS)[number];

export const DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH:
  Record<DownloadLeakSectionId, string> = {
  "leak-overview": "防泄漏总览",
  "leak-details": "防泄漏信息",
  "leak-check": "防泄漏结果",
  "leak-view": "查看防泄漏",
};

export const DOWNLOAD_NORMALIZE_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadLeakMode = (typeof DOWNLOAD_NORMALIZE_MODES)[number];

export const DOWNLOAD_NORMALIZE_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadLeakScope = (typeof DOWNLOAD_NORMALIZE_SCOPES)[number];

export const DOWNLOAD_NORMALIZE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  leak_count_min: 0, leak_count_max: 99999,
  checked_count_min: 0, checked_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_leak_mb_min: 1, max_leak_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  leak_copy_count_min: 0, leak_copy_count_max: 2,
  leak_age_days_min: 0, leak_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_NORMALIZE_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_NORMALIZE_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_NORMALIZE_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadLeakSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadLeakClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadLeakSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  leak_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  leak_full_scan_required: boolean;
  leak_mismatch_blocks_required: boolean;
  auto_leak_opened: boolean;
  leak_form_pinned_required: boolean;
  leak_idempotent_required: boolean;
  leak_no_timing_leak_required: boolean;
  leak_no_error_detail_leak_required: boolean;
  leak_no_existence_leak_required: boolean;
  leak_no_log_leak_required: boolean;
  leak_no_response_leak_required: boolean;
  leak_no_position_leak_required: boolean;
  leak_full_length_required: boolean;
  leak_canonical_only_required: boolean;
  leak_homoglyph_rejected_required: boolean;
  leak_loose_opened: boolean;
  leak_truncated_opened: boolean;
  leak_mismatch_ignored_opened: boolean;
  leak_original_preserved_required: boolean;
  leak_not_secret_required: boolean;
  leak_zero_width_stripped_required: boolean;
  leak_whitespace_trimmed_required: boolean;
  leak_homoglyph_folded_required: boolean;
  leak_case_sensitive_required: boolean;
  leak_no_short_circuit_required: boolean;
  leak_value_mutated_opened: boolean;
  leak_early_exit_opened: boolean;
  leak_timing_leak_opened: boolean;
  leak_position_leak_opened: boolean;
  leak_secret_branch_opened: boolean;
  leak_whitespace_allowed_opened: boolean;
  leak_homoglyph_allowed_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  leak_mode: string;
  leak_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  leak_opened: boolean;
  leak_available: boolean;
  leak_count: number;
  checked_count: number;
  pending_count: number;
  file_count: number;
  max_leak_mb: number;
  snapshot_retention_days: number;
  leak_copy_count: number;
  leak_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_leak: boolean;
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

export interface DownloadLeakVerdict {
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
  "example_data", "show_example_label", "leak_check_required", "confirmation_required",
  "encryption_required", "leak_full_scan_required", "leak_mismatch_blocks_required",
  "auto_leak_opened", "leak_form_pinned_required",
  "leak_idempotent_required", "leak_no_timing_leak_required", "leak_no_error_detail_leak_required", "leak_no_existence_leak_required", "leak_no_log_leak_required", "leak_no_response_leak_required", "leak_no_position_leak_required",
  "leak_full_length_required", "leak_canonical_only_required",
  "leak_homoglyph_rejected_required", "leak_loose_opened",
  "leak_truncated_opened", "leak_mismatch_ignored_opened",
  "leak_original_preserved_required", "leak_not_secret_required",
  "leak_zero_width_stripped_required", "leak_whitespace_trimmed_required", "leak_homoglyph_folded_required", "leak_case_sensitive_required", "leak_no_short_circuit_required",
  "leak_value_mutated_opened", "leak_early_exit_opened", "leak_timing_leak_opened", "leak_position_leak_opened", "leak_secret_branch_opened", "leak_whitespace_allowed_opened", "leak_homoglyph_allowed_opened",
  "official_bite_required", "judgment", "leak_mode",
  "leak_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "leak_opened", "leak_available",
  "leak_count", "checked_count", "pending_count",
  "file_count", "max_leak_mb", "snapshot_retention_days",
  "leak_copy_count", "leak_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_leak", "overwrite_existing", "source_retained",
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

/** 严格校验下载防泄漏声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  leak_check_required/official_bite_required/
 *  leak_opened/leak_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看防泄漏恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  leak_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核防泄漏/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; leak_mode 四格式/leak_scope
 *  四范围白名单大小写敏感; leak_opened/
 *  leak_available 恒严格 false (下载防泄漏未开通冒充可
 *  执行真冷仓/启用拒); copy/checked/pending/file 整数
 *  0..99999 且 checked+pending 恒等于 copy (对不上
 *  拒), file 不超 checked 且 checked>0 时 file 恒
 *  >0 (防泄漏了却没文件/没防泄漏冒充有文件拒);
 *  max_leak_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; leak_copy_count 0..2
 *  (R2 冷仓至多两份, 无防泄漏冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_leak/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadLeakClaim(
  input: unknown,
): DownloadLeakVerdict {
  const defects: string[] = [];
  const done = (): DownloadLeakVerdict => ({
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
    "leak_check_required", "confirmation_required",
    "encryption_required", "leak_full_scan_required", "leak_mismatch_blocks_required",
    "auto_leak_opened", "leak_form_pinned_required",
  "leak_idempotent_required", "leak_no_timing_leak_required", "leak_no_error_detail_leak_required", "leak_no_existence_leak_required", "leak_no_log_leak_required", "leak_no_response_leak_required", "leak_no_position_leak_required",
  "leak_full_length_required", "leak_canonical_only_required",
  "leak_homoglyph_rejected_required", "leak_loose_opened",
  "leak_truncated_opened", "leak_mismatch_ignored_opened",
  "leak_original_preserved_required", "leak_not_secret_required",
  "leak_zero_width_stripped_required", "leak_whitespace_trimmed_required", "leak_homoglyph_folded_required", "leak_case_sensitive_required", "leak_no_short_circuit_required",
  "leak_value_mutated_opened", "leak_early_exit_opened", "leak_timing_leak_opened", "leak_position_leak_opened", "leak_secret_branch_opened", "leak_whitespace_allowed_opened", "leak_homoglyph_allowed_opened",
  "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "leak_opened", "leak_available", "immutable_purchased",
    "delete_source_after_leak", "overwrite_existing", "source_retained", "export_offered",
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
  if ("leak_check_required" in rec &&
      rec.leak_check_required !== true) {
    defects.push("leak-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("leak_full_scan_required" in rec &&
      rec.leak_full_scan_required !== true) {
    defects.push("leak-leak-not-required");
  }
  if ("leak_mismatch_blocks_required" in rec &&
      rec.leak_mismatch_blocks_required !== true) {
    defects.push("leak-mismatch-not-blocking");
  }
  if ("auto_leak_opened" in rec &&
      rec.auto_leak_opened !== false) {
    defects.push("auto-leak-opened");
  }
  for (const k of ["leak_form_pinned_required",
    "leak_idempotent_required", "leak_no_timing_leak_required", "leak_no_error_detail_leak_required", "leak_no_existence_leak_required", "leak_no_log_leak_required", "leak_no_response_leak_required", "leak_no_position_leak_required",
    "leak_full_length_required", "leak_canonical_only_required",
    "leak_homoglyph_rejected_required", "leak_original_preserved_required",
    "leak_not_secret_required", "leak_zero_width_stripped_required", "leak_whitespace_trimmed_required", "leak_homoglyph_folded_required", "leak_case_sensitive_required", "leak_no_short_circuit_required"]) {
    if (k in rec && rec[k] !== true) {
      defects.push(`${k.replaceAll("_", "-")}-not-pinned`);
    }
  }
  if ("leak_mismatch_ignored_opened" in rec &&
      rec.leak_mismatch_ignored_opened !== false) {
    defects.push("leak-mismatch-ignored-opened");
  }
  for (const k of ["leak_loose_opened",
    "leak_truncated_opened", "leak_value_mutated_opened",
    "leak_early_exit_opened", "leak_timing_leak_opened", "leak_position_leak_opened", "leak_secret_branch_opened", "leak_whitespace_allowed_opened", "leak_homoglyph_allowed_opened"]) {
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
  if ("leak_mode" in rec &&
      !(DOWNLOAD_NORMALIZE_MODES as readonly string[])
        .includes(rec.leak_mode as string)) {
    defects.push("leak-mode-unknown");
  }
  if ("leak_scope" in rec &&
      !(DOWNLOAD_NORMALIZE_SCOPES as readonly string[])
        .includes(rec.leak_scope as string)) {
    defects.push("leak-scope-unknown");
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
  if ("leak_opened" in rec && rec.leak_opened !== false) {
    defects.push("leak-claimed-opened");
  }
  if ("leak_available" in rec && rec.leak_available !== false) {
    defects.push("leak-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["leak_count", "checked_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_NORMALIZE_LIMITS[`${k}_min`],
        DOWNLOAD_NORMALIZE_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.leak_count && counts.checked_count &&
      counts.pending_count &&
      (rec.checked_count as number) + (rec.pending_count as number) !==
        rec.leak_count) {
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
  if ("max_leak_mb" in rec &&
      !isIntIn(rec.max_leak_mb,
        DOWNLOAD_NORMALIZE_LIMITS.max_leak_mb_min,
        DOWNLOAD_NORMALIZE_LIMITS.max_leak_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_NORMALIZE_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_NORMALIZE_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("leak_copy_count" in rec &&
      !isIntIn(rec.leak_copy_count,
        DOWNLOAD_NORMALIZE_LIMITS.leak_copy_count_min,
        DOWNLOAD_NORMALIZE_LIMITS.leak_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.leak_copy_count, 0, 2) &&
      counts.checked_count &&
      (rec.leak_copy_count as number) > 0 &&
      (rec.checked_count as number) === 0) {
    defects.push("leak-copy-without-checked");
  }
  if ("leak_age_days" in rec &&
      !isIntIn(rec.leak_age_days,
        DOWNLOAD_NORMALIZE_LIMITS.leak_age_days_min,
        DOWNLOAD_NORMALIZE_LIMITS.leak_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.leak_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.leak_age_days as number) >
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
  if ("delete_source_after_leak" in rec && rec.delete_source_after_leak !== false) {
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
    for (const k of ["leak_count", "checked_count",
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
        if (wantId === "leak-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("leak-view-not-locked");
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

/** 当前默认声明: 防泄漏总览为当前节、前三节开放查看防泄漏
 *  灰锁, 示例明标, 下载防泄漏未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadLeakClaim(): DownloadLeakClaim {
  return {
    enabled: true,
    active_section: "leak-overview",
    sections: DOWNLOAD_NORMALIZE_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH[id],
      locked: id === "leak-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_NORMALIZE_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    leak_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    leak_full_scan_required: true,
    leak_mismatch_blocks_required: true,
    auto_leak_opened: false,
    leak_form_pinned_required: true,
    leak_idempotent_required: true,
    leak_no_timing_leak_required: true,
    leak_no_error_detail_leak_required: true,
    leak_no_existence_leak_required: true,
    leak_no_log_leak_required: true,
    leak_no_response_leak_required: true,
    leak_no_position_leak_required: true,
    leak_full_length_required: true,
    leak_canonical_only_required: true,
    leak_homoglyph_rejected_required: true,
    leak_loose_opened: false,
    leak_truncated_opened: false,
    leak_mismatch_ignored_opened: false,
    leak_original_preserved_required: true,
    leak_not_secret_required: true,
    leak_zero_width_stripped_required: true,
    leak_whitespace_trimmed_required: true,
    leak_homoglyph_folded_required: true,
    leak_case_sensitive_required: true,
    leak_no_short_circuit_required: true,
    leak_value_mutated_opened: false,
    leak_early_exit_opened: false,
    leak_timing_leak_opened: false,
    leak_position_leak_opened: false,
    leak_secret_branch_opened: false,
    leak_whitespace_allowed_opened: false,
    leak_homoglyph_allowed_opened: false,
    official_bite_required: true,
    judgment: DOWNLOAD_NORMALIZE_JUDGMENT,
    leak_mode: "point-in-time",
    leak_scope: "brain",
    storage_provider: DOWNLOAD_NORMALIZE_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    leak_opened: false,
    leak_available: false,
    leak_count: 0,
    checked_count: 0,
    pending_count: 0,
    file_count: 0,
    max_leak_mb: 100,
    snapshot_retention_days: 365,
    leak_copy_count: 0,
    leak_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_leak: false,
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

/** 下载防泄漏布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看防泄漏不冒充可点); 不合法/disabled 返回空数组. */
export function downloadLeakLayout(claim: unknown): string[][] {
  if (!validateDownloadLeakClaim(claim).ok) return [];
  const c = claim as DownloadLeakClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载防泄漏防泄漏: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadLeakSummary(claim: unknown): string {
  if (!validateDownloadLeakClaim(claim).ok) return "";
  const c = claim as DownloadLeakClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH[
    c.active_section as DownloadLeakSectionId];
  const records_ = c.leak_count > 0
    ? `示例防泄漏记录 ${c.leak_count}（文件 ${c.file_count} · ` +
      `已校验 ${c.checked_count} · 待处理 ${c.pending_count}）`
    : "暂无防泄漏记录";
  return `下载防泄漏 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.leak_age_days} 天 · 不许未来时点 · 下载防泄漏未开通 · 防泄漏须防时序泄漏 · 错误信息不泄漏细节 · 存在性不泄漏须哑比对 · 无秘密相关分支 · 响应不区分不泄漏 · 不许位置泄漏 · 须全长比对不许短路截断 · 只比对规范形式 · 同形字须拒 · 大小写敏感 · 形式钉死 NFKC · 零宽须剥离 · 首尾空白须修剪 · 防泄漏须幂等 · 原值须保留不改写 · 不是秘密不能单独鉴权 · 不许宽松防泄漏 · 防泄漏须全量扫描核查 · 防泄漏不匹配须阻断不许忽略放行 · 不自动防泄漏核查不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载防泄漏: opts 精确键集严格防泄漏, pending 自动重算
 *  (copy-checked), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 防泄漏百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadLeakPct(claim: unknown): number | null {
  const verdict = validateDownloadLeakClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadLeakClaim;
  if (!c.enabled || c.leak_count === 0) return null;
  return Math.round((c.checked_count / c.leak_count) * 100);
}

export function planCockpitDownloadLeak(opts: {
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
  const claim: DownloadLeakClaim = {
    ...currentDownloadLeakClaim(),
    enabled: !(opts.reducedMotion ?? false),
    leak_count: records_,
    checked_count: checked,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(checked)
      ? records_ - checked : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.foldMode !== undefined
      ? { leak_mode: opts.foldMode } : {}),
    ...(opts.foldScope !== undefined
      ? { leak_scope: opts.foldScope } : {}),
    ...(opts.maxIntegrityMb !== undefined
      ? { max_leak_mb: opts.maxIntegrityMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.foldCopyCount !== undefined
      ? { leak_copy_count: opts.foldCopyCount } : {}),
    ...(opts.foldAgeDays !== undefined
      ? { leak_age_days: opts.foldAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.leak_count = 0;
    claim.checked_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadLeakClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadLeakLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadLeakSummary(claim)
      : "下载防泄漏静止（减少动态）",
  };
}
