// Cockpit archive entry core — 归档入口面 + 严格校验
// (数据工具/数据中心「数据归档」入口面, 与 retention-entry 分工:
// 那核管保留期限/到期降级, 本核管归档动作面; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 归档须加密+
// 完整性校验+确认, 示例标示例, 真数据未接线不冒充真数;
// 归档未开通不冒充可执行真归档/开始, 不可变购买不冒充已开).
// Pure logic, no bindings, no real archives. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const ARCHIVE_ENTRY_SECTION_IDS = [
  "archive-scope", "archive-format",
  "archive-record", "start-archive",
] as const;
export type ArchiveEntrySectionId =
  (typeof ARCHIVE_ENTRY_SECTION_IDS)[number];

export const ARCHIVE_ENTRY_SECTION_LABELS_ZH:
  Record<ArchiveEntrySectionId, string> = {
  "archive-scope": "归档范围",
  "archive-format": "归档格式",
  "archive-record": "归档记录",
  "start-archive": "开始归档",
};

export const ARCHIVE_MODES = [
  "manual", "scheduled", "cold-tier", "full",
] as const;
export type ArchiveMode = (typeof ARCHIVE_MODES)[number];

export const ARCHIVE_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type ArchiveScope = (typeof ARCHIVE_SCOPES)[number];

export const ARCHIVE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  archive_count_min: 0, archive_count_max: 99999,
  completed_count_min: 0, completed_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_archive_mb_min: 1, max_archive_mb_max: 1024,
  archive_retention_days_min: 1, archive_retention_days_max: 3650,
  cold_copy_count_min: 0, cold_copy_count_max: 2,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真归档未接线, real-brain 冒充拒. */
export const ARCHIVE_ENTRY_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const ARCHIVE_ENTRY_JUDGMENT = "pending";

export interface ArchiveEntrySectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface ArchiveEntryClaim {
  enabled: boolean;
  active_section: string;
  sections: ArchiveEntrySectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  official_bite_required: boolean;
  judgment: string;
  archive_mode: string;
  archive_scope: string;
  archive_opened: boolean;
  start_available: boolean;
  archive_count: number;
  completed_count: number;
  pending_count: number;
  file_count: number;
  max_archive_mb: number;
  archive_retention_days: number;
  cold_copy_count: number;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_archive: boolean;
  source_retained: boolean;
  export_offered: boolean;
  configurable: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface ArchiveEntryVerdict {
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
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "active_section", "sections", "data_source",
  "example_data", "show_example_label", "integrity_check_required", "confirmation_required",
  "encryption_required",
  "official_bite_required", "judgment", "archive_mode",
  "archive_scope", "archive_opened", "start_available",
  "archive_count", "completed_count", "pending_count",
  "file_count", "max_archive_mb", "archive_retention_days",
  "cold_copy_count", "recovery_window_days",
  "immutable_purchased", "delete_source_after_archive", "source_retained",
  "export_offered", "configurable", "columns", "facade_ready",
  "accepted", "purchasable", "price", "sellable",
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

/** 严格校验归档入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  archive_opened/start_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 开始归档恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (归档不加密/不校验完整性/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; archive_mode 四格式/archive_scope
 *  四范围白名单大小写敏感; archive_opened/
 *  start_available 恒严格 false (归档未开通冒充可
 *  执行真归档/开始拒); archive/completed/pending/file 整数
 *  0..99999 且 completed+pending 恒等于 archive (对不上
 *  拒), file 不超 completed 且 completed>0 时 file 恒
 *  >0 (完成了却没文件/没完成冒充有文件拒);
 *  max_archive_mb 整数 1..1024; archive_retention_days 整数 1..3650; cold_copy_count 0..2
 *  (R2 冷仓至多两份, 无完成归档不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_archive 恒严格 false (不可变已购/归档后删源冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateArchiveEntryClaim(
  input: unknown,
): ArchiveEntryVerdict {
  const defects: string[] = [];
  const done = (): ArchiveEntryVerdict => ({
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
  for (const k of ["enabled", "example_data", "show_example_label",
    "integrity_check_required", "confirmation_required",
    "encryption_required", "official_bite_required",
    "archive_opened", "start_available", "immutable_purchased",
    "delete_source_after_archive", "source_retained", "export_offered",
    "configurable"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== ARCHIVE_ENTRY_DATA_SOURCE) {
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
    defects.push("integrity-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== ARCHIVE_ENTRY_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("archive_mode" in rec &&
      !(ARCHIVE_MODES as readonly string[])
        .includes(rec.archive_mode as string)) {
    defects.push("archive-mode-unknown");
  }
  if ("archive_scope" in rec &&
      !(ARCHIVE_SCOPES as readonly string[])
        .includes(rec.archive_scope as string)) {
    defects.push("archive-scope-unknown");
  }
  if ("archive_opened" in rec && rec.archive_opened !== false) {
    defects.push("archive-claimed-opened");
  }
  if ("start_available" in rec && rec.start_available !== false) {
    defects.push("start-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["archive_count", "completed_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        ARCHIVE_ENTRY_LIMITS[`${k}_min`],
        ARCHIVE_ENTRY_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.archive_count && counts.completed_count &&
      counts.pending_count &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.archive_count) {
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
  if ("max_archive_mb" in rec &&
      !isIntIn(rec.max_archive_mb,
        ARCHIVE_ENTRY_LIMITS.max_archive_mb_min,
        ARCHIVE_ENTRY_LIMITS.max_archive_mb_max)) {
    defects.push("max-archive-mb-out-of-range");
  }
  if ("archive_retention_days" in rec &&
      !isIntIn(rec.archive_retention_days,
        ARCHIVE_ENTRY_LIMITS.archive_retention_days_min,
        ARCHIVE_ENTRY_LIMITS.archive_retention_days_max)) {
    defects.push("archive-retention-days-out-of-range");
  }
  if ("cold_copy_count" in rec &&
      !isIntIn(rec.cold_copy_count,
        ARCHIVE_ENTRY_LIMITS.cold_copy_count_min,
        ARCHIVE_ENTRY_LIMITS.cold_copy_count_max)) {
    defects.push("cold-copy-count-out-of-range");
  }
  if (isIntIn(rec.cold_copy_count, 0, 2) &&
      counts.completed_count &&
      (rec.cold_copy_count as number) > 0 &&
      (rec.completed_count as number) === 0) {
    defects.push("cold-copies-without-completed");
  }
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if ("immutable_purchased" in rec && rec.immutable_purchased !== false) {
    defects.push("immutable-claimed-purchased");
  }
  if ("delete_source_after_archive" in rec && rec.delete_source_after_archive !== false) {
    defects.push("delete-source-claimed");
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
    for (const k of ["archive_count", "completed_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        ARCHIVE_ENTRY_LIMITS.columns_min,
        ARCHIVE_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (ARCHIVE_ENTRY_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ARCHIVE_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ARCHIVE_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== ARCHIVE_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "start-archive" && "locked" in e &&
            e.locked !== true) {
          defects.push("start-archive-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              ARCHIVE_ENTRY_LIMITS.badge_count_min,
              ARCHIVE_ENTRY_LIMITS.badge_count_max)) {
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
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

/** 当前默认声明: 归档范围为当前节、前三节开放开始归档
 *  灰锁, 示例明标, 归档未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentArchiveEntryClaim(): ArchiveEntryClaim {
  return {
    enabled: true,
    active_section: "archive-scope",
    sections: ARCHIVE_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: ARCHIVE_ENTRY_SECTION_LABELS_ZH[id],
      locked: id === "start-archive",
      badge_count: 0,
    })),
    data_source: ARCHIVE_ENTRY_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    official_bite_required: true,
    judgment: ARCHIVE_ENTRY_JUDGMENT,
    archive_mode: "manual",
    archive_scope: "brain",
    archive_opened: false,
    start_available: false,
    archive_count: 0,
    completed_count: 0,
    pending_count: 0,
    file_count: 0,
    max_archive_mb: 100,
    archive_retention_days: 365,
    cold_copy_count: 0,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_archive: false,
    source_retained: true,
    export_offered: true,
    configurable: true,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 归档入口布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁开始归档不冒充可点); 不合法/disabled 返回空数组. */
export function archiveEntryLayout(claim: unknown): string[][] {
  if (!validateArchiveEntryClaim(claim).ok) return [];
  const c = claim as ArchiveEntryClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 归档入口摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function archiveEntrySummary(claim: unknown): string {
  if (!validateArchiveEntryClaim(claim).ok) return "";
  const c = claim as ArchiveEntryClaim;
  if (!c.enabled) return "";
  const label = ARCHIVE_ENTRY_SECTION_LABELS_ZH[
    c.active_section as ArchiveEntrySectionId];
  const records_ = c.archive_count > 0
    ? `示例归档记录 ${c.archive_count}（文件 ${c.file_count} · ` +
      `已完成 ${c.completed_count} · 待处理 ${c.pending_count}）`
    : "暂无归档记录";
  return `归档入口 · ${label} · ${records_} · 归档未开通 · 源数据保留不删 · 判定待补`;
}

/** 规划归档入口: opts 精确键集严格校验, pending 自动重算
 *  (archive-completed), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitArchiveEntry(opts: {
  archiveCount?: number; completedCount?: number;
  fileCount?: number; archiveMode?: string;
  archiveScope?: string; maxArchiveMb?: number; archiveRetentionDays?: number; coldCopyCount?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "archiveCount", "completedCount", "fileCount",
    "archiveMode", "archiveScope", "maxArchiveMb", "archiveRetentionDays",
    "coldCopyCount", "columns",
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
  const records_ = opts.archiveCount ?? 0;
  const completed = opts.completedCount ?? 0;
  const claim: ArchiveEntryClaim = {
    ...currentArchiveEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    archive_count: records_,
    completed_count: completed,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(completed)
      ? records_ - completed : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.archiveMode !== undefined
      ? { archive_mode: opts.archiveMode } : {}),
    ...(opts.archiveScope !== undefined
      ? { archive_scope: opts.archiveScope } : {}),
    ...(opts.maxArchiveMb !== undefined
      ? { max_archive_mb: opts.maxArchiveMb } : {}),
    ...(opts.archiveRetentionDays !== undefined
      ? { archive_retention_days: opts.archiveRetentionDays } : {}),
    ...(opts.coldCopyCount !== undefined
      ? { cold_copy_count: opts.coldCopyCount } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.archive_count = 0;
    claim.completed_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateArchiveEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: archiveEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? archiveEntrySummary(claim)
      : "归档入口静止（减少动态）",
  };
}
