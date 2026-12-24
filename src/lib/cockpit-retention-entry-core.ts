// Cockpit retention entry core — 保留入口面 + 严格校验
// (数据工具/数据中心「数据保留」入口面; 对齐用户仓生命周期:
// 到期/退费先降级不立刻删, 删号30天可恢复, 保留护栏防误设
// 当天清理丢对账证据, 数值可配置不写死; 保留须完整性校验+确认, 数字无标签即
// 幻觉; 示例数须标示例, 真数据未接线不冒充真数;
// 保留未开通不冒充可执行真保留/应用, 自动删除不冒充已开). Pure logic, no
// bindings, no real retentions. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const RETENTION_ENTRY_SECTION_IDS = [
  "retention-policy", "retention-period",
  "expiry-handling", "apply-retention",
] as const;
export type RetentionEntrySectionId =
  (typeof RETENTION_ENTRY_SECTION_IDS)[number];

export const RETENTION_ENTRY_SECTION_LABELS_ZH:
  Record<RetentionEntrySectionId, string> = {
  "retention-policy": "保留策略",
  "retention-period": "保留期限",
  "expiry-handling": "到期处理",
  "apply-retention": "应用保留",
};

export const RETENTION_MODES = [
  "manual", "scheduled", "downgrade-only", "archive-only",
] as const;
export type RetentionMode = (typeof RETENTION_MODES)[number];

export const RETENTION_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type RetentionScope = (typeof RETENTION_SCOPES)[number];

export const RETENTION_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  record_count_min: 0, record_count_max: 99999,
  completed_count_min: 0, completed_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_archive_mb_min: 1, max_archive_mb_max: 1024,
  retention_days_min: 1, retention_days_max: 365,
  guardrail_min_days_min: 1, guardrail_min_days_max: 30,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真保留未接线, real-brain 冒充拒. */
export const RETENTION_ENTRY_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const RETENTION_ENTRY_JUDGMENT = "pending";

export interface RetentionEntrySectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface RetentionEntryClaim {
  enabled: boolean;
  active_section: string;
  sections: RetentionEntrySectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  guardrail_required: boolean;
  official_bite_required: boolean;
  judgment: string;
  retention_mode: string;
  retention_scope: string;
  retention_opened: boolean;
  apply_available: boolean;
  record_count: number;
  completed_count: number;
  pending_count: number;
  file_count: number;
  max_archive_mb: number;
  retention_days: number;
  guardrail_min_days: number;
  recovery_window_days: number;
  auto_delete: boolean;
  delete_on_expiry: boolean;
  downgrade_on_expiry: boolean;
  export_offered: boolean;
  configurable: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface RetentionEntryVerdict {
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
  "guardrail_required",
  "official_bite_required", "judgment", "retention_mode",
  "retention_scope", "retention_opened", "apply_available",
  "record_count", "completed_count", "pending_count",
  "file_count", "max_archive_mb", "retention_days",
  "guardrail_min_days", "recovery_window_days",
  "auto_delete", "delete_on_expiry", "downgrade_on_expiry",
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

/** 严格校验保留入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  retention_opened/apply_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 应用保留恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/guardrail_required/
 *  official_bite_required 恒严格
 *  true (保留不校验完整性/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; retention_mode 四格式/retention_scope
 *  四范围白名单大小写敏感; retention_opened/
 *  apply_available 恒严格 false (保留未开通冒充可
 *  执行真保留/创建拒); retention/completed/pending/file 整数
 *  0..99999 且 completed+pending 恒等于 retention (对不上
 *  拒), file 不超 completed 且 completed>0 时 file 恒
 *  >0 (完成了却没文件/没完成冒充有文件拒);
 *  max_archive_mb 整数 1..1024; retention_days 整数 1..365 且不低于 guardrail_min_days 1..30
 *  (护栏防当天清理丢证据); recovery_window_days 恒30;
 *  auto_delete/delete_on_expiry 恒严格 false (到期删冒充拒),
 *  downgrade_on_expiry/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateRetentionEntryClaim(
  input: unknown,
): RetentionEntryVerdict {
  const defects: string[] = [];
  const done = (): RetentionEntryVerdict => ({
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
    "guardrail_required", "official_bite_required",
    "retention_opened", "apply_available", "auto_delete",
    "delete_on_expiry", "downgrade_on_expiry", "export_offered",
    "configurable"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== RETENTION_ENTRY_DATA_SOURCE) {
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
  if ("guardrail_required" in rec &&
      rec.guardrail_required !== true) {
    defects.push("guardrail-not-required");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== RETENTION_ENTRY_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("retention_mode" in rec &&
      !(RETENTION_MODES as readonly string[])
        .includes(rec.retention_mode as string)) {
    defects.push("retention-period-unknown");
  }
  if ("retention_scope" in rec &&
      !(RETENTION_SCOPES as readonly string[])
        .includes(rec.retention_scope as string)) {
    defects.push("retention-policy-unknown");
  }
  if ("retention_opened" in rec && rec.retention_opened !== false) {
    defects.push("retention-claimed-opened");
  }
  if ("apply_available" in rec && rec.apply_available !== false) {
    defects.push("apply-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["record_count", "completed_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        RETENTION_ENTRY_LIMITS[`${k}_min`],
        RETENTION_ENTRY_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.record_count && counts.completed_count &&
      counts.pending_count &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.record_count) {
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
        RETENTION_ENTRY_LIMITS.max_archive_mb_min,
        RETENTION_ENTRY_LIMITS.max_archive_mb_max)) {
    defects.push("max-archive-mb-out-of-range");
  }
  if ("retention_days" in rec &&
      !isIntIn(rec.retention_days,
        RETENTION_ENTRY_LIMITS.retention_days_min,
        RETENTION_ENTRY_LIMITS.retention_days_max)) {
    defects.push("retention-days-out-of-range");
  }
  if ("guardrail_min_days" in rec &&
      !isIntIn(rec.guardrail_min_days,
        RETENTION_ENTRY_LIMITS.guardrail_min_days_min,
        RETENTION_ENTRY_LIMITS.guardrail_min_days_max)) {
    defects.push("guardrail-min-days-out-of-range");
  }
  if (isIntIn(rec.retention_days, 1, 365) &&
      isIntIn(rec.guardrail_min_days, 1, 30) &&
      (rec.retention_days as number) < (rec.guardrail_min_days as number)) {
    defects.push("retention-below-guardrail");
  }
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if ("auto_delete" in rec && rec.auto_delete !== false) {
    defects.push("auto-delete-claimed");
  }
  if ("delete_on_expiry" in rec && rec.delete_on_expiry !== false) {
    defects.push("delete-on-expiry-claimed");
  }
  if ("downgrade_on_expiry" in rec && rec.downgrade_on_expiry !== true) {
    defects.push("downgrade-on-expiry-not-pinned");
  }
  if ("export_offered" in rec && rec.export_offered !== true) {
    defects.push("export-not-offered");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("configurable-not-pinned");
  }
  if (rec.enabled === false) {
    for (const k of ["record_count", "completed_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        RETENTION_ENTRY_LIMITS.columns_min,
        RETENTION_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (RETENTION_ENTRY_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== RETENTION_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = RETENTION_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== RETENTION_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "apply-retention" && "locked" in e &&
            e.locked !== true) {
          defects.push("apply-retention-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              RETENTION_ENTRY_LIMITS.badge_count_min,
              RETENTION_ENTRY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 保留策略为当前节、前三节开放应用保留
 *  灰锁, 示例明标, 保留未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentRetentionEntryClaim(): RetentionEntryClaim {
  return {
    enabled: true,
    active_section: "retention-policy",
    sections: RETENTION_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: RETENTION_ENTRY_SECTION_LABELS_ZH[id],
      locked: id === "apply-retention",
      badge_count: 0,
    })),
    data_source: RETENTION_ENTRY_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    guardrail_required: true,
    official_bite_required: true,
    judgment: RETENTION_ENTRY_JUDGMENT,
    retention_mode: "manual",
    retention_scope: "brain",
    retention_opened: false,
    apply_available: false,
    record_count: 0,
    completed_count: 0,
    pending_count: 0,
    file_count: 0,
    max_archive_mb: 100,
    retention_days: 30,
    guardrail_min_days: 7,
    recovery_window_days: 30,
    auto_delete: false,
    delete_on_expiry: false,
    downgrade_on_expiry: true,
    export_offered: true,
    configurable: true,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 保留入口布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁应用保留不冒充可点); 不合法/disabled 返回空数组. */
export function retentionEntryLayout(claim: unknown): string[][] {
  if (!validateRetentionEntryClaim(claim).ok) return [];
  const c = claim as RetentionEntryClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 保留入口摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function retentionEntrySummary(claim: unknown): string {
  if (!validateRetentionEntryClaim(claim).ok) return "";
  const c = claim as RetentionEntryClaim;
  if (!c.enabled) return "";
  const label = RETENTION_ENTRY_SECTION_LABELS_ZH[
    c.active_section as RetentionEntrySectionId];
  const records_ = c.record_count > 0
    ? `示例保留记录 ${c.record_count}（文件 ${c.file_count} · ` +
      `已完成 ${c.completed_count} · 待处理 ${c.pending_count}）`
    : "暂无保留记录";
  return `保留入口 · ${label} · ${records_} · 保留未开通 · 到期降级不删 · 判定待补`;
}

/** 规划保留入口: opts 精确键集严格校验, pending 自动重算
 *  (retention-completed), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitRetentionEntry(opts: {
  recordCount?: number; completedCount?: number;
  fileCount?: number; retentionMode?: string;
  retentionScope?: string; maxArchiveMb?: number; retentionDays?: number; guardrailMinDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "recordCount", "completedCount", "fileCount",
    "retentionMode", "retentionScope", "maxArchiveMb", "retentionDays",
    "guardrailMinDays", "columns",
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
  const records_ = opts.recordCount ?? 0;
  const completed = opts.completedCount ?? 0;
  const claim: RetentionEntryClaim = {
    ...currentRetentionEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    record_count: records_,
    completed_count: completed,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(completed)
      ? records_ - completed : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.retentionMode !== undefined
      ? { retention_mode: opts.retentionMode } : {}),
    ...(opts.retentionScope !== undefined
      ? { retention_scope: opts.retentionScope } : {}),
    ...(opts.maxArchiveMb !== undefined
      ? { max_archive_mb: opts.maxArchiveMb } : {}),
    ...(opts.retentionDays !== undefined
      ? { retention_days: opts.retentionDays } : {}),
    ...(opts.guardrailMinDays !== undefined
      ? { guardrail_min_days: opts.guardrailMinDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.record_count = 0;
    claim.completed_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateRetentionEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: retentionEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? retentionEntrySummary(claim)
      : "保留入口静止（减少动态）",
  };
}
