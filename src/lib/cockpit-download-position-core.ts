// Cockpit download position core — 下载位置面（位置从1起/唯一/单调/连续/不复用/缺口阻断） + 严格校验
// (数据工具/数据中心「下载位置」入口面, 与 download-sequence 分工: 那核管下载序号面, 本核管下载位置面（位置从1起/唯一/单调/连续/不复用/缺口阻断）（位置信息/位置结果, 位置须固定、稳定位置、同键须决胜规则、方向须钉死、不许插队、位置须逐项比对、不符须阻断、不自动/不静默重排、逆序不许忽略放行、不永久删除）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 下载须位置核查+完整性校验+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载位置未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_POSITION_SECTION_IDS = [
  "position-overview", "position-details",
  "position-check", "position-view",
] as const;
export type DownloadPositionSectionId =
  (typeof DOWNLOAD_POSITION_SECTION_IDS)[number];

export const DOWNLOAD_POSITION_SECTION_LABELS_ZH:
  Record<DownloadPositionSectionId, string> = {
  "position-overview": "位置总览",
  "position-details": "位置信息",
  "position-check": "位置结果",
  "position-view": "查看位置",
};

export const DOWNLOAD_POSITION_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadPositionMode = (typeof DOWNLOAD_POSITION_MODES)[number];

export const DOWNLOAD_POSITION_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadPositionScope = (typeof DOWNLOAD_POSITION_SCOPES)[number];

export const DOWNLOAD_POSITION_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  position_count_min: 0, position_count_max: 99999,
  positioned_count_min: 0, positioned_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_position_mb_min: 1, max_position_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  position_copy_count_min: 0, position_copy_count_max: 2,
  position_age_days_min: 0, position_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_POSITION_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_POSITION_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_POSITION_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadPositionSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadPositionClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadPositionSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  position_continuous_required: boolean;
  position_break_blocks_required: boolean;
  position_anchor_required: boolean;
  position_prev_hash_required: boolean;
  position_start_one_required: boolean;
  position_unique_required: boolean;
  position_monotonic_required: boolean;
  position_contiguous_required: boolean;
  position_no_reuse_required: boolean;
  position_gap_blocks_required: boolean;
  position_reuse_opened: boolean;
  position_reorder_opened: boolean;
  position_stable_required: boolean;
  position_fixed_required: boolean;
  position_tiebreak_required: boolean;
  position_direction_pinned_required: boolean;
  position_compare_required: boolean;
  position_mismatch_blocks_required: boolean;
  queue_jump_opened: boolean;
  silent_reorder_opened: boolean;
  position_reverse_ignored_opened: boolean;
  auto_position_opened: boolean;
  gap_ignored_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  position_mode: string;
  position_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  position_opened: boolean;
  position_available: boolean;
  position_count: number;
  positioned_count: number;
  pending_count: number;
  file_count: number;
  max_position_mb: number;
  snapshot_retention_days: number;
  position_copy_count: number;
  position_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_position: boolean;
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

export interface DownloadPositionVerdict {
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
  "encryption_required", "position_continuous_required", "position_break_blocks_required",
  "auto_position_opened", "gap_ignored_opened",
  "position_anchor_required", "position_prev_hash_required", "position_start_one_required", "position_unique_required", "position_monotonic_required", "position_contiguous_required", "position_no_reuse_required", "position_gap_blocks_required", "position_reuse_opened", "position_reorder_opened", "position_stable_required", "position_fixed_required", "position_tiebreak_required", "position_direction_pinned_required", "position_compare_required", "position_mismatch_blocks_required", "queue_jump_opened", "silent_reorder_opened", "position_reverse_ignored_opened", "official_bite_required", "judgment", "position_mode",
  "position_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "position_opened", "position_available",
  "position_count", "positioned_count", "pending_count",
  "file_count", "max_position_mb", "snapshot_retention_days",
  "position_copy_count", "position_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_position", "overwrite_existing", "source_retained",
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

/** 严格校验下载位置声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  position_opened/position_available/locked 严格 boolean;
 *  sections 恰四节位置/中文标签钉死, badge_count 整数
 *  0..999, 查看位置恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核位置/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; position_mode 四格式/position_scope
 *  四范围白名单大小写敏感; position_opened/
 *  position_available 恒严格 false (下载位置未开通冒充可
 *  执行真冷仓/启用拒); copy/positioned/pending/file 整数
 *  0..99999 且 positioned+pending 恒等于 copy (对不上
 *  拒), file 不超 positioned 且 positioned>0 时 file 恒
 *  >0 (位置了却没文件/没位置冒充有文件拒);
 *  max_position_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; position_copy_count 0..2
 *  (R2 冷仓至多两份, 无位置记录冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_position/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadPositionClaim(
  input: unknown,
): DownloadPositionVerdict {
  const defects: string[] = [];
  const done = (): DownloadPositionVerdict => ({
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
    "encryption_required", "position_continuous_required", "position_break_blocks_required",
    "auto_position_opened", "gap_ignored_opened",
    "position_anchor_required", "position_prev_hash_required", "position_start_one_required", "position_unique_required", "position_monotonic_required", "position_contiguous_required", "position_no_reuse_required", "position_gap_blocks_required", "position_reuse_opened", "position_reorder_opened", "position_stable_required", "position_fixed_required", "position_tiebreak_required", "position_direction_pinned_required", "position_compare_required", "position_mismatch_blocks_required", "queue_jump_opened", "silent_reorder_opened", "position_reverse_ignored_opened", "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "position_opened", "position_available", "immutable_purchased",
    "delete_source_after_position", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_POSITION_DATA_SOURCE) {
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
    defects.push("position-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("position_continuous_required" in rec &&
      rec.position_continuous_required !== true) {
    defects.push("position-not-continuous");
  }
  if ("position_break_blocks_required" in rec &&
      rec.position_break_blocks_required !== true) {
    defects.push("position-break-not-blocking");
  }
  if ("auto_position_opened" in rec &&
      rec.auto_position_opened !== false) {
    defects.push("auto-position-opened");
  }
  if ("gap_ignored_opened" in rec &&
      rec.gap_ignored_opened !== false) {
    defects.push("gap-ignored-opened");
  }
  if ("position_anchor_required" in rec &&
      rec.position_anchor_required !== true) {
    defects.push("position-anchor-not-required");
  }
  if ("position_prev_hash_required" in rec &&
      rec.position_prev_hash_required !== true) {
    defects.push("position-prev-hash-not-required");
  }
  for (const [k, d] of [
    ["position_start_one_required", "position-not-start-one"],
    ["position_unique_required", "position-not-unique"],
    ["position_monotonic_required", "position-not-monotonic"],
    ["position_contiguous_required", "position-not-contiguous"],
    ["position_no_reuse_required", "position-reuse-not-forbidden"],
    ["position_gap_blocks_required", "position-gap-not-blocking"],
  ] as const) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  for (const [k, d] of [
    ["position_stable_required", "position-not-stable"],
    ["position_fixed_required", "position-not-fixed"],
    ["position_tiebreak_required", "position-tiebreak-not-required"],
    ["position_direction_pinned_required", "position-direction-not-pinned"],
    ["position_compare_required", "position-compare-not-required"],
    ["position_mismatch_blocks_required", "position-mismatch-not-blocking"],
  ] as const) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  for (const [k, d] of [
    ["position_reuse_opened", "position-reuse-opened"],
    ["position_reorder_opened", "position-reorder-opened"],
    ["queue_jump_opened", "queue-jump-opened"],
    ["silent_reorder_opened", "silent-reorder-opened"],
    ["position_reverse_ignored_opened", "position-reverse-ignored-opened"],
  ] as const) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_POSITION_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("position_mode" in rec &&
      !(DOWNLOAD_POSITION_MODES as readonly string[])
        .includes(rec.position_mode as string)) {
    defects.push("position-mode-unknown");
  }
  if ("position_scope" in rec &&
      !(DOWNLOAD_POSITION_SCOPES as readonly string[])
        .includes(rec.position_scope as string)) {
    defects.push("position-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_POSITION_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("position_opened" in rec && rec.position_opened !== false) {
    defects.push("position-claimed-opened");
  }
  if ("position_available" in rec && rec.position_available !== false) {
    defects.push("position-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["position_count", "positioned_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_POSITION_LIMITS[`${k}_min`],
        DOWNLOAD_POSITION_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.position_count && counts.positioned_count &&
      counts.pending_count &&
      (rec.positioned_count as number) + (rec.pending_count as number) !==
        rec.position_count) {
    defects.push("positioned-plus-pending-mismatch");
  }
  if (counts.positioned_count && counts.file_count) {
    const positioned = rec.positioned_count as number;
    const files = rec.file_count as number;
    if (files > positioned) {
      defects.push("files-exceed-positioned");
    }
    if (positioned > 0 && files === 0) {
      defects.push("positioned-without-files");
    }
  }
  if ("max_position_mb" in rec &&
      !isIntIn(rec.max_position_mb,
        DOWNLOAD_POSITION_LIMITS.max_position_mb_min,
        DOWNLOAD_POSITION_LIMITS.max_position_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_POSITION_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_POSITION_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("position_copy_count" in rec &&
      !isIntIn(rec.position_copy_count,
        DOWNLOAD_POSITION_LIMITS.position_copy_count_min,
        DOWNLOAD_POSITION_LIMITS.position_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.position_copy_count, 0, 2) &&
      counts.positioned_count &&
      (rec.position_copy_count as number) > 0 &&
      (rec.positioned_count as number) === 0) {
    defects.push("position-copy-without-positioned");
  }
  if ("position_age_days" in rec &&
      !isIntIn(rec.position_age_days,
        DOWNLOAD_POSITION_LIMITS.position_age_days_min,
        DOWNLOAD_POSITION_LIMITS.position_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.position_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.position_age_days as number) >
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
  if ("delete_source_after_position" in rec && rec.delete_source_after_position !== false) {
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
    for (const k of ["position_count", "positioned_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_POSITION_LIMITS.columns_min,
        DOWNLOAD_POSITION_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_POSITION_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_POSITION_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_POSITION_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_POSITION_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "position-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("position-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_POSITION_LIMITS.badge_count_min,
              DOWNLOAD_POSITION_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 位置总览为当前节、前三节开放查看位置
 *  灰锁, 示例明标, 下载位置未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadPositionClaim(): DownloadPositionClaim {
  return {
    enabled: true,
    active_section: "position-overview",
    sections: DOWNLOAD_POSITION_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_POSITION_SECTION_LABELS_ZH[id],
      locked: id === "position-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_POSITION_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    position_continuous_required: true,
    position_break_blocks_required: true,
    auto_position_opened: false,
    gap_ignored_opened: false,
    position_anchor_required: true,
    position_prev_hash_required: true,
    position_start_one_required: true,
    position_unique_required: true,
    position_monotonic_required: true,
    position_contiguous_required: true,
    position_no_reuse_required: true,
    position_gap_blocks_required: true,
    position_reuse_opened: false,
    position_reorder_opened: false,
    position_stable_required: true,
    position_fixed_required: true,
    position_tiebreak_required: true,
    position_direction_pinned_required: true,
    position_compare_required: true,
    position_mismatch_blocks_required: true,
    queue_jump_opened: false,
    silent_reorder_opened: false,
    position_reverse_ignored_opened: false,
    official_bite_required: true,
    judgment: DOWNLOAD_POSITION_JUDGMENT,
    position_mode: "point-in-time",
    position_scope: "brain",
    storage_provider: DOWNLOAD_POSITION_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    position_opened: false,
    position_available: false,
    position_count: 0,
    positioned_count: 0,
    pending_count: 0,
    file_count: 0,
    max_position_mb: 100,
    snapshot_retention_days: 365,
    position_copy_count: 0,
    position_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_position: false,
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

/** 下载位置布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看位置不冒充可点); 不合法/disabled 返回空数组. */
export function downloadPositionLayout(claim: unknown): string[][] {
  if (!validateDownloadPositionClaim(claim).ok) return [];
  const c = claim as DownloadPositionClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载位置摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadPositionSummary(claim: unknown): string {
  if (!validateDownloadPositionClaim(claim).ok) return "";
  const c = claim as DownloadPositionClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_POSITION_SECTION_LABELS_ZH[
    c.active_section as DownloadPositionSectionId];
  const records_ = c.position_count > 0
    ? `示例位置记录 ${c.position_count}（文件 ${c.file_count} · ` +
      `已位置 ${c.positioned_count} · 待处理 ${c.pending_count}）`
    : "暂无位置记录";
  return `下载位置 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.position_age_days} 天 · 不许未来时点 · 下载位置未开通 · 位置须起于1 · 位置须唯一 · 位置须单调递增 · 位置须连续不断不许缺口忽略放行 · 缺口须阻断 · 位置不复用不重排 · 位置须固定 · 须稳定位置 · 同键须决胜规则 · 方向须钉死 · 不许插队 · 须逐项比对位置 · 位置不符须阻断 · 不静默重排 · 逆序不许忽略放行 · 首项须钉锚点 · 每项须引用前项哈希 · 断序须阻断 · 不自动建位置不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载位置: opts 精确键集严格校验, pending 自动重算
 *  (copy-positioned), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 位置核查百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadPositionPct(claim: unknown): number | null {
  const verdict = validateDownloadPositionClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadPositionClaim;
  if (!c.enabled || c.position_count === 0) return null;
  return Math.round((c.positioned_count / c.position_count) * 100);
}

export function planCockpitDownloadPosition(opts: {
  positionCount?: number; positionedCount?: number;
  fileCount?: number; positionMode?: string;
  positionScope?: string; maxPositionMb?: number; snapshotRetentionDays?: number; positionCopyCount?: number; positionAgeDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "positionCount", "positionedCount", "fileCount",
    "positionMode", "positionScope", "maxPositionMb", "snapshotRetentionDays",
    "positionCopyCount", "positionAgeDays", "columns",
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
  const records_ = opts.positionCount ?? 0;
  const positioned = opts.positionedCount ?? 0;
  const claim: DownloadPositionClaim = {
    ...currentDownloadPositionClaim(),
    enabled: !(opts.reducedMotion ?? false),
    position_count: records_,
    positioned_count: positioned,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(positioned)
      ? records_ - positioned : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.positionMode !== undefined
      ? { position_mode: opts.positionMode } : {}),
    ...(opts.positionScope !== undefined
      ? { position_scope: opts.positionScope } : {}),
    ...(opts.maxPositionMb !== undefined
      ? { max_position_mb: opts.maxPositionMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.positionCopyCount !== undefined
      ? { position_copy_count: opts.positionCopyCount } : {}),
    ...(opts.positionAgeDays !== undefined
      ? { position_age_days: opts.positionAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.position_count = 0;
    claim.positioned_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadPositionClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadPositionLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadPositionSummary(claim)
      : "下载位置静止（减少动态）",
  };
}
