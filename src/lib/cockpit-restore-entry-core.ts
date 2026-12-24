// Cockpit restore entry core — 恢复入口面 + 严格校验
// (数据工具/数据中心「数据恢复」
// 的入口面; 恢复须完整性校验+确认, 数字无标签即
// 幻觉; 示例数须标示例, 真数据未接线不冒充真数;
// 恢复未开通不冒充可执行真恢复/覆盖). Pure logic, no
// bindings, no real restores. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const RESTORE_ENTRY_SECTION_IDS = [
  "restore-scope", "restore-mode",
  "restore-history", "start-restore",
] as const;
export type RestoreEntrySectionId =
  (typeof RESTORE_ENTRY_SECTION_IDS)[number];

export const RESTORE_ENTRY_SECTION_LABELS_ZH:
  Record<RestoreEntrySectionId, string> = {
  "restore-scope": "恢复范围",
  "restore-mode": "恢复模式",
  "restore-history": "恢复记录",
  "start-restore": "开始恢复",
};

export const RESTORE_MODES = [
  "archive", "snapshot", "incremental", "full",
] as const;
export type RestoreMode = (typeof RESTORE_MODES)[number];

export const RESTORE_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type RestoreScope = (typeof RESTORE_SCOPES)[number];

export const RESTORE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  restore_count_min: 0, restore_count_max: 99999,
  completed_count_min: 0, completed_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_file_mb_min: 1, max_file_mb_max: 1024,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真恢复未接线, real-brain 冒充拒. */
export const RESTORE_ENTRY_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const RESTORE_ENTRY_JUDGMENT = "pending";

export interface RestoreEntrySectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface RestoreEntryClaim {
  enabled: boolean;
  active_section: string;
  sections: RestoreEntrySectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  official_bite_required: boolean;
  judgment: string;
  restore_mode: string;
  restore_scope: string;
  restore_opened: boolean;
  overwrite_available: boolean;
  restore_count: number;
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

export interface RestoreEntryVerdict {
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
  "official_bite_required", "judgment", "restore_mode",
  "restore_scope", "restore_opened", "overwrite_available",
  "restore_count", "completed_count", "pending_count",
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

/** 严格校验恢复入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  restore_opened/overwrite_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 开始备份恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/
 *  official_bite_required 恒严格
 *  true (恢复不校验完整性/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; restore_mode 四格式/restore_scope
 *  四范围白名单大小写敏感; restore_opened/
 *  overwrite_available 恒严格 false (恢复未开通冒充可
 *  执行真恢复/覆盖拒); restore/completed/pending/file 整数
 *  0..99999 且 completed+pending 恒等于 restore (对不上
 *  拒), file 不超 completed 且 completed>0 时 file 恒
 *  >0 (完成了却没文件/没完成冒充有文件拒);
 *  max_file_mb 整数 1..1024; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateRestoreEntryClaim(
  input: unknown,
): RestoreEntryVerdict {
  const defects: string[] = [];
  const done = (): RestoreEntryVerdict => ({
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
    "official_bite_required",
    "restore_opened", "overwrite_available"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== RESTORE_ENTRY_DATA_SOURCE) {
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
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== RESTORE_ENTRY_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("restore_mode" in rec &&
      !(RESTORE_MODES as readonly string[])
        .includes(rec.restore_mode as string)) {
    defects.push("restore-mode-unknown");
  }
  if ("restore_scope" in rec &&
      !(RESTORE_SCOPES as readonly string[])
        .includes(rec.restore_scope as string)) {
    defects.push("restore-scope-unknown");
  }
  if ("restore_opened" in rec && rec.restore_opened !== false) {
    defects.push("restore-claimed-opened");
  }
  if ("overwrite_available" in rec && rec.overwrite_available !== false) {
    defects.push("overwrite-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["restore_count", "completed_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        RESTORE_ENTRY_LIMITS[`${k}_min`],
        RESTORE_ENTRY_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.restore_count && counts.completed_count &&
      counts.pending_count &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.restore_count) {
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
        RESTORE_ENTRY_LIMITS.max_file_mb_min,
        RESTORE_ENTRY_LIMITS.max_file_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if (rec.enabled === false) {
    for (const k of ["restore_count", "completed_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        RESTORE_ENTRY_LIMITS.columns_min,
        RESTORE_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (RESTORE_ENTRY_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== RESTORE_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = RESTORE_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== RESTORE_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "start-restore" && "locked" in e &&
            e.locked !== true) {
          defects.push("start-restore-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              RESTORE_ENTRY_LIMITS.badge_count_min,
              RESTORE_ENTRY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 恢复范围为当前节、前三节开放开始备份
 *  灰锁, 示例明标, 恢复未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentRestoreEntryClaim(): RestoreEntryClaim {
  return {
    enabled: true,
    active_section: "restore-scope",
    sections: RESTORE_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: RESTORE_ENTRY_SECTION_LABELS_ZH[id],
      locked: id === "start-restore",
      badge_count: 0,
    })),
    data_source: RESTORE_ENTRY_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    official_bite_required: true,
    judgment: RESTORE_ENTRY_JUDGMENT,
    restore_mode: "full",
    restore_scope: "brain",
    restore_opened: false,
    overwrite_available: false,
    restore_count: 0,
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

/** 恢复入口布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁开始备份不冒充可点); 不合法/disabled 返回空数组. */
export function restoreEntryLayout(claim: unknown): string[][] {
  if (!validateRestoreEntryClaim(claim).ok) return [];
  const c = claim as RestoreEntryClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 恢复入口摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空备份明标暂无), 非法/disabled 空串. */
export function restoreEntrySummary(claim: unknown): string {
  if (!validateRestoreEntryClaim(claim).ok) return "";
  const c = claim as RestoreEntryClaim;
  if (!c.enabled) return "";
  const label = RESTORE_ENTRY_SECTION_LABELS_ZH[
    c.active_section as RestoreEntrySectionId];
  const restores_ = c.restore_count > 0
    ? `示例恢复 ${c.restore_count}（文件 ${c.file_count} · ` +
      `已完成 ${c.completed_count} · 待处理 ${c.pending_count}）`
    : "暂无恢复";
  return `恢复入口 · ${label} · ${restores_} · 恢复未开通 · 判定待补`;
}

/** 规划恢复入口: opts 精确键集严格校验, pending 自动重算
 *  (restore-completed), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitRestoreEntry(opts: {
  restoreCount?: number; completedCount?: number;
  fileCount?: number; restoreMode?: string;
  restoreScope?: string; maxFileMb?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "restoreCount", "completedCount", "fileCount",
    "restoreMode", "restoreScope", "maxFileMb", "columns",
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
  const restores_ = opts.restoreCount ?? 0;
  const completed = opts.completedCount ?? 0;
  const claim: RestoreEntryClaim = {
    ...currentRestoreEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    restore_count: restores_,
    completed_count: completed,
    pending_count: isFiniteNumber(restores_) && isFiniteNumber(completed)
      ? restores_ - completed : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.restoreMode !== undefined
      ? { restore_mode: opts.restoreMode } : {}),
    ...(opts.restoreScope !== undefined
      ? { restore_scope: opts.restoreScope } : {}),
    ...(opts.maxFileMb !== undefined
      ? { max_file_mb: opts.maxFileMb } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.restore_count = 0;
    claim.completed_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateRestoreEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: restoreEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? restoreEntrySummary(claim)
      : "恢复入口静止（减少动态）",
  };
}
