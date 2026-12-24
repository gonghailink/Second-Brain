// Cockpit download link core — 下载链环面 + 严格链环核查
// (数据工具/数据中心「下载链环」入口面, 与 download-chain/first-link 分工: 那两核管下载链条/首环面, 本核管下载单个链环面（链环信息/链环结果, 链环须钉死不可移不许移链环忽略放行、链环须带哈希核对、链环须重算比对、链环不匹配须阻断、链环不可篡改、链环须引用前环哈希、链环序号须单调递增、链环分叉不许忽略放行、链环缺口不许忽略放行、不许重排链环、链环须唯一不复用、不自动建链环不永久删除）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 下载须链环核查核查+链环核查校验+
// 链环核查核查+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载链环未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_LINK_SECTION_IDS = [
  "link-overview", "link-details",
  "link-check", "link-view",
] as const;
export type DownloadLinkSectionId =
  (typeof DOWNLOAD_LINK_SECTION_IDS)[number];

export const DOWNLOAD_LINK_SECTION_LABELS_ZH:
  Record<DownloadLinkSectionId, string> = {
  "link-overview": "链环总览",
  "link-details": "链环信息",
  "link-check": "链环结果",
  "link-view": "查看链环",
};

export const DOWNLOAD_LINK_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadLinkMode = (typeof DOWNLOAD_LINK_MODES)[number];

export const DOWNLOAD_LINK_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadLinkScope = (typeof DOWNLOAD_LINK_SCOPES)[number];

export const DOWNLOAD_LINK_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  link_count_min: 0, link_count_max: 99999,
  linked_count_min: 0, linked_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_link_mb_min: 1, max_link_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  link_copy_count_min: 0, link_copy_count_max: 2,
  link_age_days_min: 0, link_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_LINK_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_LINK_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_LINK_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadLinkSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadLinkClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadLinkSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  link_pinned_required: boolean;
  link_mismatch_blocks_required: boolean;
  link_hash_required: boolean;
  link_recompute_required: boolean;
  link_immutable_required: boolean;
  link_prev_hash_required: boolean;
  link_sequence_monotonic_required: boolean;
  link_fork_opened: boolean;
  link_gap_ignored_opened: boolean;
  link_reorder_opened: boolean;
  link_unique_required: boolean;
  auto_link_opened: boolean;
  link_move_ignored_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  link_mode: string;
  link_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  link_opened: boolean;
  link_available: boolean;
  link_count: number;
  linked_count: number;
  pending_count: number;
  file_count: number;
  max_link_mb: number;
  snapshot_retention_days: number;
  link_copy_count: number;
  link_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_link: boolean;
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

export interface DownloadLinkVerdict {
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
  "encryption_required", "link_pinned_required", "link_mismatch_blocks_required",
  "auto_link_opened", "link_move_ignored_opened",
  "link_hash_required", "link_recompute_required", "link_immutable_required", "link_prev_hash_required", "link_sequence_monotonic_required", "link_fork_opened", "link_gap_ignored_opened", "link_reorder_opened", "link_unique_required", "official_bite_required", "judgment", "link_mode",
  "link_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "link_opened", "link_available",
  "link_count", "linked_count", "pending_count",
  "file_count", "max_link_mb", "snapshot_retention_days",
  "link_copy_count", "link_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_link", "overwrite_existing", "source_retained",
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

/** 严格校验下载链环声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  link_opened/link_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看链环恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核链环核查/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; link_mode 四格式/link_scope
 *  四范围白名单大小写敏感; link_opened/
 *  link_available 恒严格 false (下载链环未开通冒充可
 *  执行真冷仓/启用拒); copy/linked/pending/file 整数
 *  0..99999 且 linked+pending 恒等于 copy (对不上
 *  拒), file 不超 linked 且 linked>0 时 file 恒
 *  >0 (已链了却没文件/没已链冒充有文件拒);
 *  max_link_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; link_copy_count 0..2
 *  (R2 冷仓至多两份, 无链环核查冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_link/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadLinkClaim(
  input: unknown,
): DownloadLinkVerdict {
  const defects: string[] = [];
  const done = (): DownloadLinkVerdict => ({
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
    "encryption_required", "link_pinned_required", "link_mismatch_blocks_required",
    "auto_link_opened", "link_move_ignored_opened",
    "link_hash_required", "link_recompute_required", "link_immutable_required", "link_prev_hash_required", "link_sequence_monotonic_required", "link_fork_opened", "link_gap_ignored_opened", "link_reorder_opened", "link_unique_required", "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "link_opened", "link_available", "immutable_purchased",
    "delete_source_after_link", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_LINK_DATA_SOURCE) {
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
    defects.push("link-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("link_pinned_required" in rec &&
      rec.link_pinned_required !== true) {
    defects.push("link-not-pinned");
  }
  if ("link_mismatch_blocks_required" in rec &&
      rec.link_mismatch_blocks_required !== true) {
    defects.push("link-mismatch-not-blocking");
  }
  if ("auto_link_opened" in rec &&
      rec.auto_link_opened !== false) {
    defects.push("auto-link-opened");
  }
  if ("link_move_ignored_opened" in rec &&
      rec.link_move_ignored_opened !== false) {
    defects.push("link-move-ignored-opened");
  }
  if ("link_hash_required" in rec &&
      rec.link_hash_required !== true) {
    defects.push("link-hash-not-required");
  }
  if ("link_recompute_required" in rec &&
      rec.link_recompute_required !== true) {
    defects.push("link-recompute-not-required");
  }
  if ("link_immutable_required" in rec &&
      rec.link_immutable_required !== true) {
    defects.push("link-not-immutable");
  }
  if ("link_prev_hash_required" in rec &&
      rec.link_prev_hash_required !== true) {
    defects.push("link-prev-hash-not-required");
  }
  if ("link_sequence_monotonic_required" in rec &&
      rec.link_sequence_monotonic_required !== true) {
    defects.push("link-sequence-not-monotonic");
  }
  if ("link_fork_opened" in rec &&
      rec.link_fork_opened !== false) {
    defects.push("link-fork-opened");
  }
  if ("link_gap_ignored_opened" in rec &&
      rec.link_gap_ignored_opened !== false) {
    defects.push("link-gap-ignored-opened");
  }
  if ("link_reorder_opened" in rec &&
      rec.link_reorder_opened !== false) {
    defects.push("link-reorder-opened");
  }
  if ("link_unique_required" in rec &&
      rec.link_unique_required !== true) {
    defects.push("link-not-unique");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_LINK_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("link_mode" in rec &&
      !(DOWNLOAD_LINK_MODES as readonly string[])
        .includes(rec.link_mode as string)) {
    defects.push("link-mode-unknown");
  }
  if ("link_scope" in rec &&
      !(DOWNLOAD_LINK_SCOPES as readonly string[])
        .includes(rec.link_scope as string)) {
    defects.push("link-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_LINK_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("link_opened" in rec && rec.link_opened !== false) {
    defects.push("link-claimed-opened");
  }
  if ("link_available" in rec && rec.link_available !== false) {
    defects.push("link-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["link_count", "linked_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_LINK_LIMITS[`${k}_min`],
        DOWNLOAD_LINK_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.link_count && counts.linked_count &&
      counts.pending_count &&
      (rec.linked_count as number) + (rec.pending_count as number) !==
        rec.link_count) {
    defects.push("linked-plus-pending-mismatch");
  }
  if (counts.linked_count && counts.file_count) {
    const linked = rec.linked_count as number;
    const files = rec.file_count as number;
    if (files > linked) {
      defects.push("files-exceed-linked");
    }
    if (linked > 0 && files === 0) {
      defects.push("linked-without-files");
    }
  }
  if ("max_link_mb" in rec &&
      !isIntIn(rec.max_link_mb,
        DOWNLOAD_LINK_LIMITS.max_link_mb_min,
        DOWNLOAD_LINK_LIMITS.max_link_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_LINK_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_LINK_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("link_copy_count" in rec &&
      !isIntIn(rec.link_copy_count,
        DOWNLOAD_LINK_LIMITS.link_copy_count_min,
        DOWNLOAD_LINK_LIMITS.link_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.link_copy_count, 0, 2) &&
      counts.linked_count &&
      (rec.link_copy_count as number) > 0 &&
      (rec.linked_count as number) === 0) {
    defects.push("link-copy-without-linked");
  }
  if ("link_age_days" in rec &&
      !isIntIn(rec.link_age_days,
        DOWNLOAD_LINK_LIMITS.link_age_days_min,
        DOWNLOAD_LINK_LIMITS.link_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.link_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.link_age_days as number) >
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
  if ("delete_source_after_link" in rec && rec.delete_source_after_link !== false) {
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
    for (const k of ["link_count", "linked_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_LINK_LIMITS.columns_min,
        DOWNLOAD_LINK_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_LINK_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_LINK_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_LINK_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_LINK_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "link-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("link-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_LINK_LIMITS.badge_count_min,
              DOWNLOAD_LINK_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 链环总览为当前节、前三节开放查看链环
 *  灰锁, 示例明标, 下载链环未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadLinkClaim(): DownloadLinkClaim {
  return {
    enabled: true,
    active_section: "link-overview",
    sections: DOWNLOAD_LINK_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_LINK_SECTION_LABELS_ZH[id],
      locked: id === "link-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_LINK_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    link_pinned_required: true,
    link_mismatch_blocks_required: true,
    auto_link_opened: false,
    link_move_ignored_opened: false,
    link_hash_required: true,
    link_recompute_required: true,
    link_immutable_required: true,
    link_prev_hash_required: true,
    link_sequence_monotonic_required: true,
    link_fork_opened: false,
    link_gap_ignored_opened: false,
    link_reorder_opened: false,
    link_unique_required: true,
    official_bite_required: true,
    judgment: DOWNLOAD_LINK_JUDGMENT,
    link_mode: "point-in-time",
    link_scope: "brain",
    storage_provider: DOWNLOAD_LINK_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    link_opened: false,
    link_available: false,
    link_count: 0,
    linked_count: 0,
    pending_count: 0,
    file_count: 0,
    max_link_mb: 100,
    snapshot_retention_days: 365,
    link_copy_count: 0,
    link_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_link: false,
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

/** 下载链环布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看链环不冒充可点); 不合法/disabled 返回空数组. */
export function downloadLinkLayout(claim: unknown): string[][] {
  if (!validateDownloadLinkClaim(claim).ok) return [];
  const c = claim as DownloadLinkClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载链环摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadLinkSummary(claim: unknown): string {
  if (!validateDownloadLinkClaim(claim).ok) return "";
  const c = claim as DownloadLinkClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_LINK_SECTION_LABELS_ZH[
    c.active_section as DownloadLinkSectionId];
  const records_ = c.link_count > 0
    ? `示例链环记录 ${c.link_count}（文件 ${c.file_count} · ` +
      `已已链 ${c.linked_count} · 待处理 ${c.pending_count}）`
    : "暂无链环记录";
  return `下载链环 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.link_age_days} 天 · 不许未来时点 · 下载链环未开通 · 链环须钉死不可移不许移链环忽略放行 · 链环须带哈希核对 · 链环须重算比对 · 链环不匹配须阻断 · 链环不可篡改 · 链环须引用前环哈希 · 链环序号须单调递增 · 链环分叉不许忽略放行 · 链环缺口不许忽略放行 · 不许重排链环 · 链环须唯一不复用 · 不自动建链环不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载链环: opts 精确键集严格链环核查, pending 自动重算
 *  (copy-linked), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 链环核查百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadLinkPct(claim: unknown): number | null {
  const verdict = validateDownloadLinkClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadLinkClaim;
  if (!c.enabled || c.link_count === 0) return null;
  return Math.round((c.linked_count / c.link_count) * 100);
}

export function planCockpitDownloadLink(opts: {
  linkCount?: number; linkedCount?: number;
  fileCount?: number; linkMode?: string;
  linkScope?: string; maxLinkMb?: number; snapshotRetentionDays?: number; linkCopyCount?: number; linkAgeDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "linkCount", "linkedCount", "fileCount",
    "linkMode", "linkScope", "maxLinkMb", "snapshotRetentionDays",
    "linkCopyCount", "linkAgeDays", "columns",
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
  const records_ = opts.linkCount ?? 0;
  const linked = opts.linkedCount ?? 0;
  const claim: DownloadLinkClaim = {
    ...currentDownloadLinkClaim(),
    enabled: !(opts.reducedMotion ?? false),
    link_count: records_,
    linked_count: linked,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(linked)
      ? records_ - linked : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.linkMode !== undefined
      ? { link_mode: opts.linkMode } : {}),
    ...(opts.linkScope !== undefined
      ? { link_scope: opts.linkScope } : {}),
    ...(opts.maxLinkMb !== undefined
      ? { max_link_mb: opts.maxLinkMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.linkCopyCount !== undefined
      ? { link_copy_count: opts.linkCopyCount } : {}),
    ...(opts.linkAgeDays !== undefined
      ? { link_age_days: opts.linkAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.link_count = 0;
    claim.linked_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadLinkClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadLinkLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadLinkSummary(claim)
      : "下载链环静止（减少动态）",
  };
}
