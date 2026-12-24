// Cockpit download error core — 下载错误面 + 严格校验
// (数据工具/数据中心「下载错误」入口面, 与 download-leak 分工: 那核管防泄漏面, 本核管下载错误面（错误信息统一不泄漏细节、错误码钉死、错误不区分存在性、错误不含堆栈、错误日志须脱敏、错误须可重试分类、全长比对不许短路截断、只比对规范形式、同形字须拒、大小写敏感、不匹配须阻断）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 查看错误须核查+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载错误未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_NORMALIZE_SECTION_IDS = [
  "error-overview", "error-details",
  "error-check", "error-view",
] as const;
export type DownloadErrorSectionId =
  (typeof DOWNLOAD_NORMALIZE_SECTION_IDS)[number];

export const DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH:
  Record<DownloadErrorSectionId, string> = {
  "error-overview": "错误总览",
  "error-details": "错误信息",
  "error-check": "错误结果",
  "error-view": "查看错误",
};

export const DOWNLOAD_NORMALIZE_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadErrorMode = (typeof DOWNLOAD_NORMALIZE_MODES)[number];

export const DOWNLOAD_NORMALIZE_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadErrorScope = (typeof DOWNLOAD_NORMALIZE_SCOPES)[number];

export const DOWNLOAD_NORMALIZE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  error_count_min: 0, error_count_max: 99999,
  checked_count_min: 0, checked_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_error_mb_min: 1, max_error_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  error_copy_count_min: 0, error_copy_count_max: 2,
  error_age_days_min: 0, error_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_NORMALIZE_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_NORMALIZE_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_NORMALIZE_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadErrorSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadErrorClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadErrorSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  error_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  error_full_scan_required: boolean;
  error_mismatch_blocks_required: boolean;
  auto_error_opened: boolean;
  error_form_pinned_required: boolean;
  error_idempotent_required: boolean;
  error_uniform_message_required: boolean;
  error_no_detail_required: boolean;
  error_no_existence_distinction_required: boolean;
  error_log_redacted_required: boolean;
  error_code_pinned_required: boolean;
  error_retryable_classified_required: boolean;
  error_full_length_required: boolean;
  error_canonical_only_required: boolean;
  error_homoglyph_rejected_required: boolean;
  error_loose_opened: boolean;
  error_truncated_opened: boolean;
  error_mismatch_ignored_opened: boolean;
  error_original_preserved_required: boolean;
  error_not_secret_required: boolean;
  error_zero_width_stripped_required: boolean;
  error_whitespace_trimmed_required: boolean;
  error_homoglyph_folded_required: boolean;
  error_case_sensitive_required: boolean;
  error_no_short_circuit_required: boolean;
  error_value_mutated_opened: boolean;
  error_early_exit_opened: boolean;
  error_stack_shown_opened: boolean;
  error_detail_shown_opened: boolean;
  error_existence_distinction_opened: boolean;
  error_whitespace_allowed_opened: boolean;
  error_homoglyph_allowed_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  error_mode: string;
  error_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  error_opened: boolean;
  error_available: boolean;
  error_count: number;
  checked_count: number;
  pending_count: number;
  file_count: number;
  max_error_mb: number;
  snapshot_retention_days: number;
  error_copy_count: number;
  error_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_error: boolean;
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

export interface DownloadErrorVerdict {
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
  "example_data", "show_example_label", "error_check_required", "confirmation_required",
  "encryption_required", "error_full_scan_required", "error_mismatch_blocks_required",
  "auto_error_opened", "error_form_pinned_required",
  "error_idempotent_required", "error_uniform_message_required", "error_no_detail_required", "error_no_existence_distinction_required", "error_log_redacted_required", "error_code_pinned_required", "error_retryable_classified_required",
  "error_full_length_required", "error_canonical_only_required",
  "error_homoglyph_rejected_required", "error_loose_opened",
  "error_truncated_opened", "error_mismatch_ignored_opened",
  "error_original_preserved_required", "error_not_secret_required",
  "error_zero_width_stripped_required", "error_whitespace_trimmed_required", "error_homoglyph_folded_required", "error_case_sensitive_required", "error_no_short_circuit_required",
  "error_value_mutated_opened", "error_early_exit_opened", "error_stack_shown_opened", "error_detail_shown_opened", "error_existence_distinction_opened", "error_whitespace_allowed_opened", "error_homoglyph_allowed_opened",
  "official_bite_required", "judgment", "error_mode",
  "error_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "error_opened", "error_available",
  "error_count", "checked_count", "pending_count",
  "file_count", "max_error_mb", "snapshot_retention_days",
  "error_copy_count", "error_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_error", "overwrite_existing", "source_retained",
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

/** 严格校验下载错误声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  error_check_required/official_bite_required/
 *  error_opened/error_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看错误恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  error_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核错误/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; error_mode 四格式/error_scope
 *  四范围白名单大小写敏感; error_opened/
 *  error_available 恒严格 false (下载错误未开通冒充可
 *  执行真冷仓/启用拒); copy/checked/pending/file 整数
 *  0..99999 且 checked+pending 恒等于 copy (对不上
 *  拒), file 不超 checked 且 checked>0 时 file 恒
 *  >0 (错误了却没文件/没错误冒充有文件拒);
 *  max_error_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; error_copy_count 0..2
 *  (R2 冷仓至多两份, 无错误冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_error/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadErrorClaim(
  input: unknown,
): DownloadErrorVerdict {
  const defects: string[] = [];
  const done = (): DownloadErrorVerdict => ({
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
    "error_check_required", "confirmation_required",
    "encryption_required", "error_full_scan_required", "error_mismatch_blocks_required",
    "auto_error_opened", "error_form_pinned_required",
  "error_idempotent_required", "error_uniform_message_required", "error_no_detail_required", "error_no_existence_distinction_required", "error_log_redacted_required", "error_code_pinned_required", "error_retryable_classified_required",
  "error_full_length_required", "error_canonical_only_required",
  "error_homoglyph_rejected_required", "error_loose_opened",
  "error_truncated_opened", "error_mismatch_ignored_opened",
  "error_original_preserved_required", "error_not_secret_required",
  "error_zero_width_stripped_required", "error_whitespace_trimmed_required", "error_homoglyph_folded_required", "error_case_sensitive_required", "error_no_short_circuit_required",
  "error_value_mutated_opened", "error_early_exit_opened", "error_stack_shown_opened", "error_detail_shown_opened", "error_existence_distinction_opened", "error_whitespace_allowed_opened", "error_homoglyph_allowed_opened",
  "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "error_opened", "error_available", "immutable_purchased",
    "delete_source_after_error", "overwrite_existing", "source_retained", "export_offered",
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
  if ("error_check_required" in rec &&
      rec.error_check_required !== true) {
    defects.push("error-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("error_full_scan_required" in rec &&
      rec.error_full_scan_required !== true) {
    defects.push("error-error-not-required");
  }
  if ("error_mismatch_blocks_required" in rec &&
      rec.error_mismatch_blocks_required !== true) {
    defects.push("error-mismatch-not-blocking");
  }
  if ("auto_error_opened" in rec &&
      rec.auto_error_opened !== false) {
    defects.push("auto-error-opened");
  }
  for (const k of ["error_form_pinned_required",
    "error_idempotent_required", "error_uniform_message_required", "error_no_detail_required", "error_no_existence_distinction_required", "error_log_redacted_required", "error_code_pinned_required", "error_retryable_classified_required",
    "error_full_length_required", "error_canonical_only_required",
    "error_homoglyph_rejected_required", "error_original_preserved_required",
    "error_not_secret_required", "error_zero_width_stripped_required", "error_whitespace_trimmed_required", "error_homoglyph_folded_required", "error_case_sensitive_required", "error_no_short_circuit_required"]) {
    if (k in rec && rec[k] !== true) {
      defects.push(`${k.replaceAll("_", "-")}-not-pinned`);
    }
  }
  if ("error_mismatch_ignored_opened" in rec &&
      rec.error_mismatch_ignored_opened !== false) {
    defects.push("error-mismatch-ignored-opened");
  }
  for (const k of ["error_loose_opened",
    "error_truncated_opened", "error_value_mutated_opened",
    "error_early_exit_opened", "error_stack_shown_opened", "error_detail_shown_opened", "error_existence_distinction_opened", "error_whitespace_allowed_opened", "error_homoglyph_allowed_opened"]) {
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
  if ("error_mode" in rec &&
      !(DOWNLOAD_NORMALIZE_MODES as readonly string[])
        .includes(rec.error_mode as string)) {
    defects.push("error-mode-unknown");
  }
  if ("error_scope" in rec &&
      !(DOWNLOAD_NORMALIZE_SCOPES as readonly string[])
        .includes(rec.error_scope as string)) {
    defects.push("error-scope-unknown");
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
  if ("error_opened" in rec && rec.error_opened !== false) {
    defects.push("error-claimed-opened");
  }
  if ("error_available" in rec && rec.error_available !== false) {
    defects.push("error-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["error_count", "checked_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_NORMALIZE_LIMITS[`${k}_min`],
        DOWNLOAD_NORMALIZE_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.error_count && counts.checked_count &&
      counts.pending_count &&
      (rec.checked_count as number) + (rec.pending_count as number) !==
        rec.error_count) {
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
  if ("max_error_mb" in rec &&
      !isIntIn(rec.max_error_mb,
        DOWNLOAD_NORMALIZE_LIMITS.max_error_mb_min,
        DOWNLOAD_NORMALIZE_LIMITS.max_error_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_NORMALIZE_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_NORMALIZE_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("error_copy_count" in rec &&
      !isIntIn(rec.error_copy_count,
        DOWNLOAD_NORMALIZE_LIMITS.error_copy_count_min,
        DOWNLOAD_NORMALIZE_LIMITS.error_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.error_copy_count, 0, 2) &&
      counts.checked_count &&
      (rec.error_copy_count as number) > 0 &&
      (rec.checked_count as number) === 0) {
    defects.push("error-copy-without-checked");
  }
  if ("error_age_days" in rec &&
      !isIntIn(rec.error_age_days,
        DOWNLOAD_NORMALIZE_LIMITS.error_age_days_min,
        DOWNLOAD_NORMALIZE_LIMITS.error_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.error_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.error_age_days as number) >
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
  if ("delete_source_after_error" in rec && rec.delete_source_after_error !== false) {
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
    for (const k of ["error_count", "checked_count",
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
        if (wantId === "error-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("error-view-not-locked");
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

/** 当前默认声明: 错误总览为当前节、前三节开放查看错误
 *  灰锁, 示例明标, 下载错误未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadErrorClaim(): DownloadErrorClaim {
  return {
    enabled: true,
    active_section: "error-overview",
    sections: DOWNLOAD_NORMALIZE_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH[id],
      locked: id === "error-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_NORMALIZE_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    error_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    error_full_scan_required: true,
    error_mismatch_blocks_required: true,
    auto_error_opened: false,
    error_form_pinned_required: true,
    error_idempotent_required: true,
    error_uniform_message_required: true,
    error_no_detail_required: true,
    error_no_existence_distinction_required: true,
    error_log_redacted_required: true,
    error_code_pinned_required: true,
    error_retryable_classified_required: true,
    error_full_length_required: true,
    error_canonical_only_required: true,
    error_homoglyph_rejected_required: true,
    error_loose_opened: false,
    error_truncated_opened: false,
    error_mismatch_ignored_opened: false,
    error_original_preserved_required: true,
    error_not_secret_required: true,
    error_zero_width_stripped_required: true,
    error_whitespace_trimmed_required: true,
    error_homoglyph_folded_required: true,
    error_case_sensitive_required: true,
    error_no_short_circuit_required: true,
    error_value_mutated_opened: false,
    error_early_exit_opened: false,
    error_stack_shown_opened: false,
    error_detail_shown_opened: false,
    error_existence_distinction_opened: false,
    error_whitespace_allowed_opened: false,
    error_homoglyph_allowed_opened: false,
    official_bite_required: true,
    judgment: DOWNLOAD_NORMALIZE_JUDGMENT,
    error_mode: "point-in-time",
    error_scope: "brain",
    storage_provider: DOWNLOAD_NORMALIZE_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    error_opened: false,
    error_available: false,
    error_count: 0,
    checked_count: 0,
    pending_count: 0,
    file_count: 0,
    max_error_mb: 100,
    snapshot_retention_days: 365,
    error_copy_count: 0,
    error_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_error: false,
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

/** 下载错误布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看错误不冒充可点); 不合法/disabled 返回空数组. */
export function downloadErrorLayout(claim: unknown): string[][] {
  if (!validateDownloadErrorClaim(claim).ok) return [];
  const c = claim as DownloadErrorClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载错误错误: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadErrorSummary(claim: unknown): string {
  if (!validateDownloadErrorClaim(claim).ok) return "";
  const c = claim as DownloadErrorClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_NORMALIZE_SECTION_LABELS_ZH[
    c.active_section as DownloadErrorSectionId];
  const records_ = c.error_count > 0
    ? `示例错误记录 ${c.error_count}（文件 ${c.file_count} · ` +
      `已校验 ${c.checked_count} · 待处理 ${c.pending_count}）`
    : "暂无错误记录";
  return `下载错误 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.error_age_days} 天 · 不许未来时点 · 下载错误未开通 · 错误信息统一不泄漏细节 · 错误码钉死 · 错误不区分存在性 · 错误不含堆栈 · 错误日志须脱敏 · 错误须可重试分类 · 须全长比对不许短路截断 · 只比对规范形式 · 同形字须拒 · 大小写敏感 · 形式钉死 NFKC · 零宽须剥离 · 首尾空白须修剪 · 错误须幂等 · 原值须保留不改写 · 不是秘密不能单独鉴权 · 不许宽松错误 · 错误须全量扫描核查 · 错误不匹配须阻断不许忽略放行 · 不自动错误核查不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载错误: opts 精确键集严格错误, pending 自动重算
 *  (copy-checked), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 错误百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadErrorPct(claim: unknown): number | null {
  const verdict = validateDownloadErrorClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadErrorClaim;
  if (!c.enabled || c.error_count === 0) return null;
  return Math.round((c.checked_count / c.error_count) * 100);
}

export function planCockpitDownloadError(opts: {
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
  const claim: DownloadErrorClaim = {
    ...currentDownloadErrorClaim(),
    enabled: !(opts.reducedMotion ?? false),
    error_count: records_,
    checked_count: checked,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(checked)
      ? records_ - checked : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.foldMode !== undefined
      ? { error_mode: opts.foldMode } : {}),
    ...(opts.foldScope !== undefined
      ? { error_scope: opts.foldScope } : {}),
    ...(opts.maxIntegrityMb !== undefined
      ? { max_error_mb: opts.maxIntegrityMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.foldCopyCount !== undefined
      ? { error_copy_count: opts.foldCopyCount } : {}),
    ...(opts.foldAgeDays !== undefined
      ? { error_age_days: opts.foldAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.error_count = 0;
    claim.checked_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadErrorClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadErrorLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadErrorSummary(claim)
      : "下载错误静止（减少动态）",
  };
}
