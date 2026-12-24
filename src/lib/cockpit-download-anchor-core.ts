// Cockpit download anchor core — 下载锚点面 + 严格锚点核查
// (数据工具/数据中心「下载锚点」入口面, 与 download-chain 分工: 那核管下载链条面, 本核管下载锚点面（锚点信息/锚点结果, 锚点须钉死不可移不许移锚忽略放行、锚点须带哈希核对、锚点须重算比对、锚点不匹配须阻断、锚点不可篡改、不自动建锚不永久删除）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 下载须锚点核查核查+锚点核查校验+
// 锚点核查核查+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载锚点未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_ANCHOR_SECTION_IDS = [
  "anchor-overview", "anchor-details",
  "anchor-check", "anchor-view",
] as const;
export type DownloadAnchorSectionId =
  (typeof DOWNLOAD_ANCHOR_SECTION_IDS)[number];

export const DOWNLOAD_ANCHOR_SECTION_LABELS_ZH:
  Record<DownloadAnchorSectionId, string> = {
  "anchor-overview": "锚点总览",
  "anchor-details": "锚点信息",
  "anchor-check": "锚点结果",
  "anchor-view": "查看锚点",
};

export const DOWNLOAD_ANCHOR_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadAnchorMode = (typeof DOWNLOAD_ANCHOR_MODES)[number];

export const DOWNLOAD_ANCHOR_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadAnchorScope = (typeof DOWNLOAD_ANCHOR_SCOPES)[number];

export const DOWNLOAD_ANCHOR_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  anchor_count_min: 0, anchor_count_max: 99999,
  anchored_count_min: 0, anchored_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_anchor_mb_min: 1, max_anchor_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  anchor_copy_count_min: 0, anchor_copy_count_max: 2,
  anchor_age_days_min: 0, anchor_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_ANCHOR_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_ANCHOR_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_ANCHOR_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadAnchorSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadAnchorClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadAnchorSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  anchor_pinned_required: boolean;
  anchor_mismatch_blocks_required: boolean;
  anchor_hash_required: boolean;
  anchor_recompute_required: boolean;
  anchor_immutable_required: boolean;
  auto_anchor_opened: boolean;
  anchor_move_ignored_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  anchor_mode: string;
  anchor_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  anchor_opened: boolean;
  anchor_available: boolean;
  anchor_count: number;
  anchored_count: number;
  pending_count: number;
  file_count: number;
  max_anchor_mb: number;
  snapshot_retention_days: number;
  anchor_copy_count: number;
  anchor_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_anchor: boolean;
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

export interface DownloadAnchorVerdict {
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
  "encryption_required", "anchor_pinned_required", "anchor_mismatch_blocks_required",
  "auto_anchor_opened", "anchor_move_ignored_opened",
  "anchor_hash_required", "anchor_recompute_required", "anchor_immutable_required", "official_bite_required", "judgment", "anchor_mode",
  "anchor_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "anchor_opened", "anchor_available",
  "anchor_count", "anchored_count", "pending_count",
  "file_count", "max_anchor_mb", "snapshot_retention_days",
  "anchor_copy_count", "anchor_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_anchor", "overwrite_existing", "source_retained",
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

/** 严格校验下载锚点声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  anchor_opened/anchor_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看锚点恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核锚点核查/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; anchor_mode 四格式/anchor_scope
 *  四范围白名单大小写敏感; anchor_opened/
 *  anchor_available 恒严格 false (下载锚点未开通冒充可
 *  执行真冷仓/启用拒); copy/anchored/pending/file 整数
 *  0..99999 且 anchored+pending 恒等于 copy (对不上
 *  拒), file 不超 anchored 且 anchored>0 时 file 恒
 *  >0 (锚定了却没文件/没锚定冒充有文件拒);
 *  max_anchor_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; anchor_copy_count 0..2
 *  (R2 冷仓至多两份, 无锚点核查冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_anchor/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadAnchorClaim(
  input: unknown,
): DownloadAnchorVerdict {
  const defects: string[] = [];
  const done = (): DownloadAnchorVerdict => ({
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
    "encryption_required", "anchor_pinned_required", "anchor_mismatch_blocks_required",
    "auto_anchor_opened", "anchor_move_ignored_opened",
    "anchor_hash_required", "anchor_recompute_required", "anchor_immutable_required", "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "anchor_opened", "anchor_available", "immutable_purchased",
    "delete_source_after_anchor", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_ANCHOR_DATA_SOURCE) {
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
    defects.push("anchor-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("anchor_pinned_required" in rec &&
      rec.anchor_pinned_required !== true) {
    defects.push("anchor-not-pinned");
  }
  if ("anchor_mismatch_blocks_required" in rec &&
      rec.anchor_mismatch_blocks_required !== true) {
    defects.push("anchor-mismatch-not-blocking");
  }
  if ("auto_anchor_opened" in rec &&
      rec.auto_anchor_opened !== false) {
    defects.push("auto-anchor-opened");
  }
  if ("anchor_move_ignored_opened" in rec &&
      rec.anchor_move_ignored_opened !== false) {
    defects.push("anchor-move-ignored-opened");
  }
  if ("anchor_hash_required" in rec &&
      rec.anchor_hash_required !== true) {
    defects.push("anchor-hash-not-required");
  }
  if ("anchor_recompute_required" in rec &&
      rec.anchor_recompute_required !== true) {
    defects.push("anchor-recompute-not-required");
  }
  if ("anchor_immutable_required" in rec &&
      rec.anchor_immutable_required !== true) {
    defects.push("anchor-not-immutable");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_ANCHOR_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("anchor_mode" in rec &&
      !(DOWNLOAD_ANCHOR_MODES as readonly string[])
        .includes(rec.anchor_mode as string)) {
    defects.push("anchor-mode-unknown");
  }
  if ("anchor_scope" in rec &&
      !(DOWNLOAD_ANCHOR_SCOPES as readonly string[])
        .includes(rec.anchor_scope as string)) {
    defects.push("anchor-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_ANCHOR_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("anchor_opened" in rec && rec.anchor_opened !== false) {
    defects.push("anchor-claimed-opened");
  }
  if ("anchor_available" in rec && rec.anchor_available !== false) {
    defects.push("anchor-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["anchor_count", "anchored_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_ANCHOR_LIMITS[`${k}_min`],
        DOWNLOAD_ANCHOR_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.anchor_count && counts.anchored_count &&
      counts.pending_count &&
      (rec.anchored_count as number) + (rec.pending_count as number) !==
        rec.anchor_count) {
    defects.push("anchored-plus-pending-mismatch");
  }
  if (counts.anchored_count && counts.file_count) {
    const anchored = rec.anchored_count as number;
    const files = rec.file_count as number;
    if (files > anchored) {
      defects.push("files-exceed-anchored");
    }
    if (anchored > 0 && files === 0) {
      defects.push("anchored-without-files");
    }
  }
  if ("max_anchor_mb" in rec &&
      !isIntIn(rec.max_anchor_mb,
        DOWNLOAD_ANCHOR_LIMITS.max_anchor_mb_min,
        DOWNLOAD_ANCHOR_LIMITS.max_anchor_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_ANCHOR_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_ANCHOR_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("anchor_copy_count" in rec &&
      !isIntIn(rec.anchor_copy_count,
        DOWNLOAD_ANCHOR_LIMITS.anchor_copy_count_min,
        DOWNLOAD_ANCHOR_LIMITS.anchor_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.anchor_copy_count, 0, 2) &&
      counts.anchored_count &&
      (rec.anchor_copy_count as number) > 0 &&
      (rec.anchored_count as number) === 0) {
    defects.push("anchor-copy-without-anchored");
  }
  if ("anchor_age_days" in rec &&
      !isIntIn(rec.anchor_age_days,
        DOWNLOAD_ANCHOR_LIMITS.anchor_age_days_min,
        DOWNLOAD_ANCHOR_LIMITS.anchor_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.anchor_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.anchor_age_days as number) >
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
  if ("delete_source_after_anchor" in rec && rec.delete_source_after_anchor !== false) {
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
    for (const k of ["anchor_count", "anchored_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_ANCHOR_LIMITS.columns_min,
        DOWNLOAD_ANCHOR_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_ANCHOR_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_ANCHOR_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_ANCHOR_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_ANCHOR_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "anchor-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("anchor-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_ANCHOR_LIMITS.badge_count_min,
              DOWNLOAD_ANCHOR_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 锚点总览为当前节、前三节开放查看锚点
 *  灰锁, 示例明标, 下载锚点未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadAnchorClaim(): DownloadAnchorClaim {
  return {
    enabled: true,
    active_section: "anchor-overview",
    sections: DOWNLOAD_ANCHOR_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_ANCHOR_SECTION_LABELS_ZH[id],
      locked: id === "anchor-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_ANCHOR_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    anchor_pinned_required: true,
    anchor_mismatch_blocks_required: true,
    auto_anchor_opened: false,
    anchor_move_ignored_opened: false,
    anchor_hash_required: true,
    anchor_recompute_required: true,
    anchor_immutable_required: true,
    official_bite_required: true,
    judgment: DOWNLOAD_ANCHOR_JUDGMENT,
    anchor_mode: "point-in-time",
    anchor_scope: "brain",
    storage_provider: DOWNLOAD_ANCHOR_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    anchor_opened: false,
    anchor_available: false,
    anchor_count: 0,
    anchored_count: 0,
    pending_count: 0,
    file_count: 0,
    max_anchor_mb: 100,
    snapshot_retention_days: 365,
    anchor_copy_count: 0,
    anchor_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_anchor: false,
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

/** 下载锚点布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看锚点不冒充可点); 不合法/disabled 返回空数组. */
export function downloadAnchorLayout(claim: unknown): string[][] {
  if (!validateDownloadAnchorClaim(claim).ok) return [];
  const c = claim as DownloadAnchorClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载锚点摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadAnchorSummary(claim: unknown): string {
  if (!validateDownloadAnchorClaim(claim).ok) return "";
  const c = claim as DownloadAnchorClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_ANCHOR_SECTION_LABELS_ZH[
    c.active_section as DownloadAnchorSectionId];
  const records_ = c.anchor_count > 0
    ? `示例锚点记录 ${c.anchor_count}（文件 ${c.file_count} · ` +
      `已锚定 ${c.anchored_count} · 待处理 ${c.pending_count}）`
    : "暂无锚点记录";
  return `下载锚点 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.anchor_age_days} 天 · 不许未来时点 · 下载锚点未开通 · 锚点须钉死不可移不许移锚忽略放行 · 锚点须带哈希核对 · 锚点须重算比对 · 锚点不匹配须阻断 · 锚点不可篡改 · 不自动建锚不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载锚点: opts 精确键集严格锚点核查, pending 自动重算
 *  (copy-anchored), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 锚点核查百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadAnchorPct(claim: unknown): number | null {
  const verdict = validateDownloadAnchorClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadAnchorClaim;
  if (!c.enabled || c.anchor_count === 0) return null;
  return Math.round((c.anchored_count / c.anchor_count) * 100);
}

export function planCockpitDownloadAnchor(opts: {
  anchorCount?: number; anchoredCount?: number;
  fileCount?: number; anchorMode?: string;
  anchorScope?: string; maxAnchorMb?: number; snapshotRetentionDays?: number; anchorCopyCount?: number; anchorAgeDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "anchorCount", "anchoredCount", "fileCount",
    "anchorMode", "anchorScope", "maxAnchorMb", "snapshotRetentionDays",
    "anchorCopyCount", "anchorAgeDays", "columns",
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
  const records_ = opts.anchorCount ?? 0;
  const anchored = opts.anchoredCount ?? 0;
  const claim: DownloadAnchorClaim = {
    ...currentDownloadAnchorClaim(),
    enabled: !(opts.reducedMotion ?? false),
    anchor_count: records_,
    anchored_count: anchored,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(anchored)
      ? records_ - anchored : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.anchorMode !== undefined
      ? { anchor_mode: opts.anchorMode } : {}),
    ...(opts.anchorScope !== undefined
      ? { anchor_scope: opts.anchorScope } : {}),
    ...(opts.maxAnchorMb !== undefined
      ? { max_anchor_mb: opts.maxAnchorMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.anchorCopyCount !== undefined
      ? { anchor_copy_count: opts.anchorCopyCount } : {}),
    ...(opts.anchorAgeDays !== undefined
      ? { anchor_age_days: opts.anchorAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.anchor_count = 0;
    claim.anchored_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadAnchorClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadAnchorLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadAnchorSummary(claim)
      : "下载锚点静止（减少动态）",
  };
}
