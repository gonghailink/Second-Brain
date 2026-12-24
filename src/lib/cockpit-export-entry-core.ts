// Cockpit export entry core — 导出入口面 + 严格校验
// (数据工具/数据中心「数据导出」与引用「导出引用」
// 的入口面; 导出文件须带来源标签, 数字无标签即
// 幻觉; 示例数须标示例, 真数据未接线不冒充真数;
// 导出未开通不冒充可下载真文件). Pure logic, no
// bindings, no real exports. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const EXPORT_ENTRY_SECTION_IDS = [
  "export-scope", "export-format",
  "export-history", "start-export",
] as const;
export type ExportEntrySectionId =
  (typeof EXPORT_ENTRY_SECTION_IDS)[number];

export const EXPORT_ENTRY_SECTION_LABELS_ZH:
  Record<ExportEntrySectionId, string> = {
  "export-scope": "导出范围",
  "export-format": "导出格式",
  "export-history": "导出记录",
  "start-export": "开始导出",
};

export const EXPORT_FORMATS = [
  "markdown", "pdf", "json", "csv",
] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const EXPORT_SCOPES = [
  "knowledge", "citations", "documents", "data",
] as const;
export type ExportScope = (typeof EXPORT_SCOPES)[number];

export const EXPORT_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  export_count_min: 0, export_count_max: 99999,
  completed_count_min: 0, completed_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_file_mb_min: 1, max_file_mb_max: 1024,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真导出未接线, real-brain 冒充拒. */
export const EXPORT_ENTRY_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const EXPORT_ENTRY_JUDGMENT = "pending";

export interface ExportEntrySectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface ExportEntryClaim {
  enabled: boolean;
  active_section: string;
  sections: ExportEntrySectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  include_source_labels: boolean;
  official_bite_required: boolean;
  judgment: string;
  export_format: string;
  export_scope: string;
  export_opened: boolean;
  download_available: boolean;
  export_count: number;
  completed_count: number;
  pending_count: number;
  file_count: number;
  max_file_mb: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface ExportEntryVerdict {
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
  "example_data", "show_example_label", "include_source_labels",
  "official_bite_required", "judgment", "export_format",
  "export_scope", "export_opened", "download_available",
  "export_count", "completed_count", "pending_count",
  "file_count", "max_file_mb", "columns", "facade_ready",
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

/** 严格校验导出入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  include_source_labels/official_bite_required/
 *  export_opened/download_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 开始导出恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  include_source_labels/official_bite_required 恒严格
 *  true (导出不带来源标签/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; export_format 四格式/export_scope
 *  四范围白名单大小写敏感; export_opened/
 *  download_available 恒严格 false (导出未开通冒充可
 *  下载真文件拒); export/completed/pending/file 整数
 *  0..99999 且 completed+pending 恒等于 export (对不上
 *  拒), file 不超 completed 且 completed>0 时 file 恒
 *  >0 (完成了却没文件/没完成冒充有文件拒);
 *  max_file_mb 整数 1..1024; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateExportEntryClaim(
  input: unknown,
): ExportEntryVerdict {
  const defects: string[] = [];
  const done = (): ExportEntryVerdict => ({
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
    "include_source_labels", "official_bite_required",
    "export_opened", "download_available"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== EXPORT_ENTRY_DATA_SOURCE) {
    defects.push("data-source-not-example");
  }
  if ("example_data" in rec && rec.example_data !== true) {
    defects.push("example-data-not-labelled");
  }
  if ("show_example_label" in rec && rec.show_example_label !== true) {
    defects.push("example-label-hidden");
  }
  if ("include_source_labels" in rec &&
      rec.include_source_labels !== true) {
    defects.push("source-labels-not-included");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== EXPORT_ENTRY_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("export_format" in rec &&
      !(EXPORT_FORMATS as readonly string[])
        .includes(rec.export_format as string)) {
    defects.push("export-format-unknown");
  }
  if ("export_scope" in rec &&
      !(EXPORT_SCOPES as readonly string[])
        .includes(rec.export_scope as string)) {
    defects.push("export-scope-unknown");
  }
  if ("export_opened" in rec && rec.export_opened !== false) {
    defects.push("export-claimed-opened");
  }
  if ("download_available" in rec && rec.download_available !== false) {
    defects.push("download-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["export_count", "completed_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        EXPORT_ENTRY_LIMITS[`${k}_min`],
        EXPORT_ENTRY_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.export_count && counts.completed_count &&
      counts.pending_count &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.export_count) {
    defects.push("completed-plus-pending-mismatch");
  }
  if (counts.completed_count && counts.file_count) {
    const completed = rec.completed_count as number;
    const files = rec.file_count as number;
    if (files > completed) {
      defects.push("files-exceed-completed");
    }
    if (completed > 0 && files === 0) {
      defects.push("completed-without-files");
    }
  }
  if ("max_file_mb" in rec &&
      !isIntIn(rec.max_file_mb,
        EXPORT_ENTRY_LIMITS.max_file_mb_min,
        EXPORT_ENTRY_LIMITS.max_file_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if (rec.enabled === false) {
    for (const k of ["export_count", "completed_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        EXPORT_ENTRY_LIMITS.columns_min,
        EXPORT_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (EXPORT_ENTRY_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== EXPORT_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = EXPORT_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== EXPORT_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "start-export" && "locked" in e &&
            e.locked !== true) {
          defects.push("start-export-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              EXPORT_ENTRY_LIMITS.badge_count_min,
              EXPORT_ENTRY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 导出范围为当前节、前三节开放开始导出
 *  灰锁, 示例明标, 导出未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentExportEntryClaim(): ExportEntryClaim {
  return {
    enabled: true,
    active_section: "export-scope",
    sections: EXPORT_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: EXPORT_ENTRY_SECTION_LABELS_ZH[id],
      locked: id === "start-export",
      badge_count: 0,
    })),
    data_source: EXPORT_ENTRY_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    include_source_labels: true,
    official_bite_required: true,
    judgment: EXPORT_ENTRY_JUDGMENT,
    export_format: "markdown",
    export_scope: "knowledge",
    export_opened: false,
    download_available: false,
    export_count: 0,
    completed_count: 0,
    pending_count: 0,
    file_count: 0,
    max_file_mb: 100,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 导出入口布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁开始导出不冒充可点); 不合法/disabled 返回空数组. */
export function exportEntryLayout(claim: unknown): string[][] {
  if (!validateExportEntryClaim(claim).ok) return [];
  const c = claim as ExportEntryClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 导出入口摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空导出明标暂无), 非法/disabled 空串. */
export function exportEntrySummary(claim: unknown): string {
  if (!validateExportEntryClaim(claim).ok) return "";
  const c = claim as ExportEntryClaim;
  if (!c.enabled) return "";
  const label = EXPORT_ENTRY_SECTION_LABELS_ZH[
    c.active_section as ExportEntrySectionId];
  const exports = c.export_count > 0
    ? `示例导出 ${c.export_count}（文件 ${c.file_count} · ` +
      `已完成 ${c.completed_count} · 待处理 ${c.pending_count}）`
    : "暂无导出";
  return `导出入口 · ${label} · ${exports} · 导出未开通 · 判定待补`;
}

/** 规划导出入口: opts 精确键集严格校验, pending 自动重算
 *  (export-completed), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitExportEntry(opts: {
  exportCount?: number; completedCount?: number;
  fileCount?: number; exportFormat?: string;
  exportScope?: string; maxFileMb?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "exportCount", "completedCount", "fileCount",
    "exportFormat", "exportScope", "maxFileMb", "columns",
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
  const exports = opts.exportCount ?? 0;
  const completed = opts.completedCount ?? 0;
  const claim: ExportEntryClaim = {
    ...currentExportEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    export_count: exports,
    completed_count: completed,
    pending_count: isFiniteNumber(exports) && isFiniteNumber(completed)
      ? exports - completed : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.exportFormat !== undefined
      ? { export_format: opts.exportFormat } : {}),
    ...(opts.exportScope !== undefined
      ? { export_scope: opts.exportScope } : {}),
    ...(opts.maxFileMb !== undefined
      ? { max_file_mb: opts.maxFileMb } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.export_count = 0;
    claim.completed_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateExportEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: exportEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? exportEntrySummary(claim)
      : "导出入口静止（减少动态）",
  };
}
