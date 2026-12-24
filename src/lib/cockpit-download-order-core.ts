// Cockpit download order core — 下载顺序面 + 严格校验
// (数据工具/数据中心「下载顺序」入口面, 与 download-sequence 分工: 那核管下载序号面, 本核管下载顺序面（顺序信息/顺序结果, 顺序须固定、稳定排序、同键须决胜规则、方向须钉死、不许插队、顺序须逐项比对、不符须阻断、不自动/不静默重排、逆序不许忽略放行、不永久删除）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 下载须顺序核查+完整性校验+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载顺序未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_ORDER_SECTION_IDS = [
  "order-overview", "order-details",
  "order-check", "order-view",
] as const;
export type DownloadOrderSectionId =
  (typeof DOWNLOAD_ORDER_SECTION_IDS)[number];

export const DOWNLOAD_ORDER_SECTION_LABELS_ZH:
  Record<DownloadOrderSectionId, string> = {
  "order-overview": "顺序总览",
  "order-details": "顺序信息",
  "order-check": "顺序结果",
  "order-view": "查看顺序",
};

export const DOWNLOAD_ORDER_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadOrderMode = (typeof DOWNLOAD_ORDER_MODES)[number];

export const DOWNLOAD_ORDER_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadOrderScope = (typeof DOWNLOAD_ORDER_SCOPES)[number];

export const DOWNLOAD_ORDER_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  order_count_min: 0, order_count_max: 99999,
  ordered_count_min: 0, ordered_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_order_mb_min: 1, max_order_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  order_copy_count_min: 0, order_copy_count_max: 2,
  order_age_days_min: 0, order_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_ORDER_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_ORDER_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_ORDER_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadOrderSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadOrderClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadOrderSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  order_continuous_required: boolean;
  order_break_blocks_required: boolean;
  order_anchor_required: boolean;
  order_prev_hash_required: boolean;
  order_start_one_required: boolean;
  order_unique_required: boolean;
  order_monotonic_required: boolean;
  order_contiguous_required: boolean;
  order_no_reuse_required: boolean;
  order_gap_blocks_required: boolean;
  order_reuse_opened: boolean;
  order_reorder_opened: boolean;
  order_stable_required: boolean;
  order_fixed_required: boolean;
  order_tiebreak_required: boolean;
  order_direction_pinned_required: boolean;
  order_compare_required: boolean;
  order_mismatch_blocks_required: boolean;
  queue_jump_opened: boolean;
  silent_reorder_opened: boolean;
  order_reverse_ignored_opened: boolean;
  auto_order_opened: boolean;
  gap_ignored_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  order_mode: string;
  order_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  order_opened: boolean;
  order_available: boolean;
  order_count: number;
  ordered_count: number;
  pending_count: number;
  file_count: number;
  max_order_mb: number;
  snapshot_retention_days: number;
  order_copy_count: number;
  order_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_order: boolean;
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

export interface DownloadOrderVerdict {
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
  "encryption_required", "order_continuous_required", "order_break_blocks_required",
  "auto_order_opened", "gap_ignored_opened",
  "order_anchor_required", "order_prev_hash_required", "order_start_one_required", "order_unique_required", "order_monotonic_required", "order_contiguous_required", "order_no_reuse_required", "order_gap_blocks_required", "order_reuse_opened", "order_reorder_opened", "order_stable_required", "order_fixed_required", "order_tiebreak_required", "order_direction_pinned_required", "order_compare_required", "order_mismatch_blocks_required", "queue_jump_opened", "silent_reorder_opened", "order_reverse_ignored_opened", "official_bite_required", "judgment", "order_mode",
  "order_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "order_opened", "order_available",
  "order_count", "ordered_count", "pending_count",
  "file_count", "max_order_mb", "snapshot_retention_days",
  "order_copy_count", "order_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_order", "overwrite_existing", "source_retained",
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

/** 严格校验下载顺序声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  order_opened/order_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看顺序恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核顺序/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; order_mode 四格式/order_scope
 *  四范围白名单大小写敏感; order_opened/
 *  order_available 恒严格 false (下载顺序未开通冒充可
 *  执行真冷仓/启用拒); copy/ordered/pending/file 整数
 *  0..99999 且 ordered+pending 恒等于 copy (对不上
 *  拒), file 不超 ordered 且 ordered>0 时 file 恒
 *  >0 (排序了却没文件/没排序冒充有文件拒);
 *  max_order_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; order_copy_count 0..2
 *  (R2 冷仓至多两份, 无顺序记录冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_order/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadOrderClaim(
  input: unknown,
): DownloadOrderVerdict {
  const defects: string[] = [];
  const done = (): DownloadOrderVerdict => ({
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
    "encryption_required", "order_continuous_required", "order_break_blocks_required",
    "auto_order_opened", "gap_ignored_opened",
    "order_anchor_required", "order_prev_hash_required", "order_start_one_required", "order_unique_required", "order_monotonic_required", "order_contiguous_required", "order_no_reuse_required", "order_gap_blocks_required", "order_reuse_opened", "order_reorder_opened", "order_stable_required", "order_fixed_required", "order_tiebreak_required", "order_direction_pinned_required", "order_compare_required", "order_mismatch_blocks_required", "queue_jump_opened", "silent_reorder_opened", "order_reverse_ignored_opened", "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "order_opened", "order_available", "immutable_purchased",
    "delete_source_after_order", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_ORDER_DATA_SOURCE) {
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
    defects.push("order-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("order_continuous_required" in rec &&
      rec.order_continuous_required !== true) {
    defects.push("order-not-continuous");
  }
  if ("order_break_blocks_required" in rec &&
      rec.order_break_blocks_required !== true) {
    defects.push("order-break-not-blocking");
  }
  if ("auto_order_opened" in rec &&
      rec.auto_order_opened !== false) {
    defects.push("auto-order-opened");
  }
  if ("gap_ignored_opened" in rec &&
      rec.gap_ignored_opened !== false) {
    defects.push("gap-ignored-opened");
  }
  if ("order_anchor_required" in rec &&
      rec.order_anchor_required !== true) {
    defects.push("order-anchor-not-required");
  }
  if ("order_prev_hash_required" in rec &&
      rec.order_prev_hash_required !== true) {
    defects.push("order-prev-hash-not-required");
  }
  for (const [k, d] of [
    ["order_start_one_required", "order-not-start-one"],
    ["order_unique_required", "order-not-unique"],
    ["order_monotonic_required", "order-not-monotonic"],
    ["order_contiguous_required", "order-not-contiguous"],
    ["order_no_reuse_required", "order-reuse-not-forbidden"],
    ["order_gap_blocks_required", "order-gap-not-blocking"],
  ] as const) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  for (const [k, d] of [
    ["order_stable_required", "order-not-stable"],
    ["order_fixed_required", "order-not-fixed"],
    ["order_tiebreak_required", "order-tiebreak-not-required"],
    ["order_direction_pinned_required", "order-direction-not-pinned"],
    ["order_compare_required", "order-compare-not-required"],
    ["order_mismatch_blocks_required", "order-mismatch-not-blocking"],
  ] as const) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  for (const [k, d] of [
    ["order_reuse_opened", "order-reuse-opened"],
    ["order_reorder_opened", "order-reorder-opened"],
    ["queue_jump_opened", "queue-jump-opened"],
    ["silent_reorder_opened", "silent-reorder-opened"],
    ["order_reverse_ignored_opened", "order-reverse-ignored-opened"],
  ] as const) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_ORDER_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("order_mode" in rec &&
      !(DOWNLOAD_ORDER_MODES as readonly string[])
        .includes(rec.order_mode as string)) {
    defects.push("order-mode-unknown");
  }
  if ("order_scope" in rec &&
      !(DOWNLOAD_ORDER_SCOPES as readonly string[])
        .includes(rec.order_scope as string)) {
    defects.push("order-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_ORDER_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("order_opened" in rec && rec.order_opened !== false) {
    defects.push("order-claimed-opened");
  }
  if ("order_available" in rec && rec.order_available !== false) {
    defects.push("order-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["order_count", "ordered_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_ORDER_LIMITS[`${k}_min`],
        DOWNLOAD_ORDER_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.order_count && counts.ordered_count &&
      counts.pending_count &&
      (rec.ordered_count as number) + (rec.pending_count as number) !==
        rec.order_count) {
    defects.push("ordered-plus-pending-mismatch");
  }
  if (counts.ordered_count && counts.file_count) {
    const ordered = rec.ordered_count as number;
    const files = rec.file_count as number;
    if (files > ordered) {
      defects.push("files-exceed-ordered");
    }
    if (ordered > 0 && files === 0) {
      defects.push("ordered-without-files");
    }
  }
  if ("max_order_mb" in rec &&
      !isIntIn(rec.max_order_mb,
        DOWNLOAD_ORDER_LIMITS.max_order_mb_min,
        DOWNLOAD_ORDER_LIMITS.max_order_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_ORDER_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_ORDER_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("order_copy_count" in rec &&
      !isIntIn(rec.order_copy_count,
        DOWNLOAD_ORDER_LIMITS.order_copy_count_min,
        DOWNLOAD_ORDER_LIMITS.order_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.order_copy_count, 0, 2) &&
      counts.ordered_count &&
      (rec.order_copy_count as number) > 0 &&
      (rec.ordered_count as number) === 0) {
    defects.push("order-copy-without-ordered");
  }
  if ("order_age_days" in rec &&
      !isIntIn(rec.order_age_days,
        DOWNLOAD_ORDER_LIMITS.order_age_days_min,
        DOWNLOAD_ORDER_LIMITS.order_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.order_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.order_age_days as number) >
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
  if ("delete_source_after_order" in rec && rec.delete_source_after_order !== false) {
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
    for (const k of ["order_count", "ordered_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_ORDER_LIMITS.columns_min,
        DOWNLOAD_ORDER_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_ORDER_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_ORDER_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_ORDER_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_ORDER_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "order-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("order-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_ORDER_LIMITS.badge_count_min,
              DOWNLOAD_ORDER_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 顺序总览为当前节、前三节开放查看顺序
 *  灰锁, 示例明标, 下载顺序未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadOrderClaim(): DownloadOrderClaim {
  return {
    enabled: true,
    active_section: "order-overview",
    sections: DOWNLOAD_ORDER_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_ORDER_SECTION_LABELS_ZH[id],
      locked: id === "order-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_ORDER_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    order_continuous_required: true,
    order_break_blocks_required: true,
    auto_order_opened: false,
    gap_ignored_opened: false,
    order_anchor_required: true,
    order_prev_hash_required: true,
    order_start_one_required: true,
    order_unique_required: true,
    order_monotonic_required: true,
    order_contiguous_required: true,
    order_no_reuse_required: true,
    order_gap_blocks_required: true,
    order_reuse_opened: false,
    order_reorder_opened: false,
    order_stable_required: true,
    order_fixed_required: true,
    order_tiebreak_required: true,
    order_direction_pinned_required: true,
    order_compare_required: true,
    order_mismatch_blocks_required: true,
    queue_jump_opened: false,
    silent_reorder_opened: false,
    order_reverse_ignored_opened: false,
    official_bite_required: true,
    judgment: DOWNLOAD_ORDER_JUDGMENT,
    order_mode: "point-in-time",
    order_scope: "brain",
    storage_provider: DOWNLOAD_ORDER_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    order_opened: false,
    order_available: false,
    order_count: 0,
    ordered_count: 0,
    pending_count: 0,
    file_count: 0,
    max_order_mb: 100,
    snapshot_retention_days: 365,
    order_copy_count: 0,
    order_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_order: false,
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

/** 下载顺序布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看顺序不冒充可点); 不合法/disabled 返回空数组. */
export function downloadOrderLayout(claim: unknown): string[][] {
  if (!validateDownloadOrderClaim(claim).ok) return [];
  const c = claim as DownloadOrderClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载顺序摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadOrderSummary(claim: unknown): string {
  if (!validateDownloadOrderClaim(claim).ok) return "";
  const c = claim as DownloadOrderClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_ORDER_SECTION_LABELS_ZH[
    c.active_section as DownloadOrderSectionId];
  const records_ = c.order_count > 0
    ? `示例顺序记录 ${c.order_count}（文件 ${c.file_count} · ` +
      `已排序 ${c.ordered_count} · 待处理 ${c.pending_count}）`
    : "暂无顺序记录";
  return `下载顺序 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.order_age_days} 天 · 不许未来时点 · 下载顺序未开通 · 顺序须起于1 · 顺序须唯一 · 顺序须单调递增 · 顺序须连续不断不许缺口忽略放行 · 缺口须阻断 · 顺序不复用不重排 · 顺序须固定 · 须稳定排序 · 同键须决胜规则 · 方向须钉死 · 不许插队 · 须逐项比对顺序 · 顺序不符须阻断 · 不静默重排 · 逆序不许忽略放行 · 首项须钉锚点 · 每项须引用前项哈希 · 断序须阻断 · 不自动建顺序不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载顺序: opts 精确键集严格校验, pending 自动重算
 *  (copy-ordered), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 顺序核查百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadOrderPct(claim: unknown): number | null {
  const verdict = validateDownloadOrderClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadOrderClaim;
  if (!c.enabled || c.order_count === 0) return null;
  return Math.round((c.ordered_count / c.order_count) * 100);
}

export function planCockpitDownloadOrder(opts: {
  orderCount?: number; orderedCount?: number;
  fileCount?: number; orderMode?: string;
  orderScope?: string; maxOrderMb?: number; snapshotRetentionDays?: number; orderCopyCount?: number; orderAgeDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "orderCount", "orderedCount", "fileCount",
    "orderMode", "orderScope", "maxOrderMb", "snapshotRetentionDays",
    "orderCopyCount", "orderAgeDays", "columns",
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
  const records_ = opts.orderCount ?? 0;
  const ordered = opts.orderedCount ?? 0;
  const claim: DownloadOrderClaim = {
    ...currentDownloadOrderClaim(),
    enabled: !(opts.reducedMotion ?? false),
    order_count: records_,
    ordered_count: ordered,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(ordered)
      ? records_ - ordered : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.orderMode !== undefined
      ? { order_mode: opts.orderMode } : {}),
    ...(opts.orderScope !== undefined
      ? { order_scope: opts.orderScope } : {}),
    ...(opts.maxOrderMb !== undefined
      ? { max_order_mb: opts.maxOrderMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.orderCopyCount !== undefined
      ? { order_copy_count: opts.orderCopyCount } : {}),
    ...(opts.orderAgeDays !== undefined
      ? { order_age_days: opts.orderAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.order_count = 0;
    claim.ordered_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadOrderClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadOrderLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadOrderSummary(claim)
      : "下载顺序静止（减少动态）",
  };
}
