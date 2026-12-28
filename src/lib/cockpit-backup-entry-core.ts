// Cockpit backup entry core — 备份入口面 + 严格校验
// (数据工具/数据中心「数据备份」
// 的入口面; 备份须加密, 数字无标签即
// 幻觉; 示例数须标示例, 真数据未接线不冒充真数;
// 备份未开通不冒充可执行真备份/恢复). Pure logic, no
// bindings, no real backups. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false, sellable=0 until
// Commander acceptance. Not deployed.
export const BACKUP_ENTRY_SECTION_IDS = [
  "backup-scope", "backup-format",
  "backup-history", "start-backup",
] as const;
export type BackupEntrySectionId =
  (typeof BACKUP_ENTRY_SECTION_IDS)[number];

export const BACKUP_ENTRY_SECTION_LABELS_ZH:
  Record<BackupEntrySectionId, string> = {
  "backup-scope": "备份范围",
  "backup-format": "备份格式",
  "backup-history": "备份记录",
  "start-backup": "开始备份",
};

export const BACKUP_FORMATS = [
  "archive", "snapshot", "incremental", "full",
] as const;
export type BackupFormat = (typeof BACKUP_FORMATS)[number];

export const BACKUP_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type BackupScope = (typeof BACKUP_SCOPES)[number];

export const BACKUP_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  backup_count_min: 0, backup_count_max: 99999,
  completed_count_min: 0, completed_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_file_mb_min: 1, max_file_mb_max: 1024,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真备份未接线, real-brain 冒充拒. */
export const BACKUP_ENTRY_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const BACKUP_ENTRY_JUDGMENT = "pending";

export interface BackupEntrySectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface BackupEntryClaim {
  enabled: boolean;
  active_section: string;
  sections: BackupEntrySectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  encryption_required: boolean;
  official_bite_required: boolean;
  judgment: string;
  backup_format: string;
  backup_scope: string;
  backup_opened: boolean;
  restore_available: boolean;
  backup_count: number;
  completed_count: number;
  pending_count: number;
  file_count: number;
  max_file_mb: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface BackupEntryVerdict {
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
  "example_data", "show_example_label", "encryption_required",
  "official_bite_required", "judgment", "backup_format",
  "backup_scope", "backup_opened", "restore_available",
  "backup_count", "completed_count", "pending_count",
  "file_count", "max_file_mb", "columns", "facade_ready",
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

/** 严格校验备份入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  encryption_required/official_bite_required/
 *  backup_opened/restore_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 开始备份恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  encryption_required/official_bite_required 恒严格
 *  true (备份不加密/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; backup_format 四格式/backup_scope
 *  四范围白名单大小写敏感; backup_opened/
 *  restore_available 恒严格 false (备份未开通冒充可
 *  执行真备份/恢复拒); backup/completed/pending/file 整数
 *  0..99999 且 completed+pending 恒等于 backup (对不上
 *  拒), file 不超 completed 且 completed>0 时 file 恒
 *  >0 (完成了却没文件/没完成冒充有文件拒);
 *  max_file_mb 整数 1..1024; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null; sellable 恒 0 (翻转/缺失拒). Fail-closed, 不抛错. */
export function validateBackupEntryClaim(
  input: unknown,
): BackupEntryVerdict {
  const defects: string[] = [];
  const done = (): BackupEntryVerdict => ({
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
    "encryption_required", "official_bite_required",
    "backup_opened", "restore_available"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== BACKUP_ENTRY_DATA_SOURCE) {
    defects.push("data-source-not-example");
  }
  if ("example_data" in rec && rec.example_data !== true) {
    defects.push("example-data-not-labelled");
  }
  if ("show_example_label" in rec && rec.show_example_label !== true) {
    defects.push("example-label-hidden");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== BACKUP_ENTRY_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("backup_format" in rec &&
      !(BACKUP_FORMATS as readonly string[])
        .includes(rec.backup_format as string)) {
    defects.push("backup-format-unknown");
  }
  if ("backup_scope" in rec &&
      !(BACKUP_SCOPES as readonly string[])
        .includes(rec.backup_scope as string)) {
    defects.push("backup-scope-unknown");
  }
  if ("backup_opened" in rec && rec.backup_opened !== false) {
    defects.push("backup-claimed-opened");
  }
  if ("restore_available" in rec && rec.restore_available !== false) {
    defects.push("restore-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["backup_count", "completed_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        BACKUP_ENTRY_LIMITS[`${k}_min`],
        BACKUP_ENTRY_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.backup_count && counts.completed_count &&
      counts.pending_count &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.backup_count) {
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
        BACKUP_ENTRY_LIMITS.max_file_mb_min,
        BACKUP_ENTRY_LIMITS.max_file_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if (rec.enabled === false) {
    for (const k of ["backup_count", "completed_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        BACKUP_ENTRY_LIMITS.columns_min,
        BACKUP_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (BACKUP_ENTRY_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== BACKUP_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = BACKUP_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== BACKUP_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "start-backup" && "locked" in e &&
            e.locked !== true) {
          defects.push("start-backup-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              BACKUP_ENTRY_LIMITS.badge_count_min,
              BACKUP_ENTRY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 备份范围为当前节、前三节开放开始备份
 *  灰锁, 示例明标, 备份未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentBackupEntryClaim(): BackupEntryClaim {
  return {
    enabled: true,
    active_section: "backup-scope",
    sections: BACKUP_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: BACKUP_ENTRY_SECTION_LABELS_ZH[id],
      locked: id === "start-backup",
      badge_count: 0,
    })),
    data_source: BACKUP_ENTRY_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    encryption_required: true,
    official_bite_required: true,
    judgment: BACKUP_ENTRY_JUDGMENT,
    backup_format: "archive",
    backup_scope: "brain",
    backup_opened: false,
    restore_available: false,
    backup_count: 0,
    completed_count: 0,
    pending_count: 0,
    file_count: 0,
    max_file_mb: 100,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 备份入口布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁开始备份不冒充可点); 不合法/disabled 返回空数组. */
export function backupEntryLayout(claim: unknown): string[][] {
  if (!validateBackupEntryClaim(claim).ok) return [];
  const c = claim as BackupEntryClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 备份入口摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空备份明标暂无), 非法/disabled 空串. */
export function backupEntrySummary(claim: unknown): string {
  if (!validateBackupEntryClaim(claim).ok) return "";
  const c = claim as BackupEntryClaim;
  if (!c.enabled) return "";
  const label = BACKUP_ENTRY_SECTION_LABELS_ZH[
    c.active_section as BackupEntrySectionId];
  const backups_ = c.backup_count > 0
    ? `示例备份 ${c.backup_count}（文件 ${c.file_count} · ` +
      `已完成 ${c.completed_count} · 待处理 ${c.pending_count}）`
    : "暂无备份";
  return `备份入口 · ${label} · ${backups_} · 备份未开通 · 判定待补`;
}

/** 规划备份入口: opts 精确键集严格校验, pending 自动重算
 *  (backup-completed), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBackupEntry(opts: {
  backupCount?: number; completedCount?: number;
  fileCount?: number; backupFormat?: string;
  backupScope?: string; maxFileMb?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "backupCount", "completedCount", "fileCount",
    "backupFormat", "backupScope", "maxFileMb", "columns",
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
  const backups_ = opts.backupCount ?? 0;
  const completed = opts.completedCount ?? 0;
  const claim: BackupEntryClaim = {
    ...currentBackupEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    backup_count: backups_,
    completed_count: completed,
    pending_count: isFiniteNumber(backups_) && isFiniteNumber(completed)
      ? backups_ - completed : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.backupFormat !== undefined
      ? { backup_format: opts.backupFormat } : {}),
    ...(opts.backupScope !== undefined
      ? { backup_scope: opts.backupScope } : {}),
    ...(opts.maxFileMb !== undefined
      ? { max_file_mb: opts.maxFileMb } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.backup_count = 0;
    claim.completed_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateBackupEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: backupEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? backupEntrySummary(claim)
      : "备份入口静止（减少动态）",
  };
}
