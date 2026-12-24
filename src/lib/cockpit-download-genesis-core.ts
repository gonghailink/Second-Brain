// Cockpit download genesis core — 下载创世面 + 严格创世核查
// (数据工具/数据中心「下载创世」入口面, 与 download-chain 分工: 那核管下载链条面, 本核管下载创世面（创世信息/创世结果, 创世须为链首第一环无前环哈希不许改写创世、创世须带哈希核对、创世须重算比对、创世不匹配须阻断、创世不可篡改、不自动建创世不永久删除）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 下载须创世核查核查+创世核查校验+
// 创世核查核查+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载创世未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_GENESIS_SECTION_IDS = [
  "genesis-overview", "genesis-details",
  "genesis-check", "genesis-view",
] as const;
export type DownloadGenesisSectionId =
  (typeof DOWNLOAD_GENESIS_SECTION_IDS)[number];

export const DOWNLOAD_GENESIS_SECTION_LABELS_ZH:
  Record<DownloadGenesisSectionId, string> = {
  "genesis-overview": "创世总览",
  "genesis-details": "创世信息",
  "genesis-check": "创世结果",
  "genesis-view": "查看创世",
};

export const DOWNLOAD_GENESIS_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadGenesisMode = (typeof DOWNLOAD_GENESIS_MODES)[number];

export const DOWNLOAD_GENESIS_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadGenesisScope = (typeof DOWNLOAD_GENESIS_SCOPES)[number];

export const DOWNLOAD_GENESIS_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  genesis_count_min: 0, genesis_count_max: 99999,
  founded_count_min: 0, founded_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_genesis_mb_min: 1, max_genesis_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  genesis_copy_count_min: 0, genesis_copy_count_max: 2,
  genesis_age_days_min: 0, genesis_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_GENESIS_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_GENESIS_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_GENESIS_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadGenesisSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadGenesisClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadGenesisSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  genesis_first_link_required: boolean;
  genesis_no_prev_hash_required: boolean;
  genesis_mismatch_blocks_required: boolean;
  genesis_hash_required: boolean;
  genesis_recompute_required: boolean;
  genesis_immutable_required: boolean;
  auto_genesis_opened: boolean;
  genesis_rewrite_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  genesis_mode: string;
  genesis_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  genesis_opened: boolean;
  genesis_available: boolean;
  genesis_count: number;
  founded_count: number;
  pending_count: number;
  file_count: number;
  max_genesis_mb: number;
  snapshot_retention_days: number;
  genesis_copy_count: number;
  genesis_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_genesis: boolean;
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

export interface DownloadGenesisVerdict {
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
  "encryption_required", "genesis_first_link_required", "genesis_no_prev_hash_required", "genesis_mismatch_blocks_required",
  "auto_genesis_opened", "genesis_rewrite_opened",
  "genesis_hash_required", "genesis_recompute_required", "genesis_immutable_required", "official_bite_required", "judgment", "genesis_mode",
  "genesis_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "genesis_opened", "genesis_available",
  "genesis_count", "founded_count", "pending_count",
  "file_count", "max_genesis_mb", "snapshot_retention_days",
  "genesis_copy_count", "genesis_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_genesis", "overwrite_existing", "source_retained",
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

/** 严格校验下载创世声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  genesis_opened/genesis_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看创世恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不核创世核查/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; genesis_mode 四格式/genesis_scope
 *  四范围白名单大小写敏感; genesis_opened/
 *  genesis_available 恒严格 false (下载创世未开通冒充可
 *  执行真冷仓/启用拒); copy/founded/pending/file 整数
 *  0..99999 且 founded+pending 恒等于 copy (对不上
 *  拒), file 不超 founded 且 founded>0 时 file 恒
 *  >0 (创世落定了却没文件/没创世落定冒充有文件拒);
 *  max_genesis_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; genesis_copy_count 0..2
 *  (R2 冷仓至多两份, 无创世核查冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_genesis/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadGenesisClaim(
  input: unknown,
): DownloadGenesisVerdict {
  const defects: string[] = [];
  const done = (): DownloadGenesisVerdict => ({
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
    "encryption_required", "genesis_first_link_required", "genesis_no_prev_hash_required", "genesis_mismatch_blocks_required",
    "auto_genesis_opened", "genesis_rewrite_opened",
    "genesis_hash_required", "genesis_recompute_required", "genesis_immutable_required", "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "genesis_opened", "genesis_available", "immutable_purchased",
    "delete_source_after_genesis", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_GENESIS_DATA_SOURCE) {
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
    defects.push("genesis-check-not-required");
  }
  if ("confirmation_required" in rec &&
      rec.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if ("encryption_required" in rec &&
      rec.encryption_required !== true) {
    defects.push("encryption-not-required");
  }
  if ("genesis_first_link_required" in rec &&
      rec.genesis_first_link_required !== true) {
    defects.push("genesis-not-first-link");
  }
  if ("genesis_no_prev_hash_required" in rec &&
      rec.genesis_no_prev_hash_required !== true) {
    defects.push("genesis-prev-hash-claimed");
  }
  if ("genesis_mismatch_blocks_required" in rec &&
      rec.genesis_mismatch_blocks_required !== true) {
    defects.push("genesis-mismatch-not-blocking");
  }
  if ("auto_genesis_opened" in rec &&
      rec.auto_genesis_opened !== false) {
    defects.push("auto-genesis-opened");
  }
  if ("genesis_rewrite_opened" in rec &&
      rec.genesis_rewrite_opened !== false) {
    defects.push("genesis-rewrite-opened");
  }
  if ("genesis_hash_required" in rec &&
      rec.genesis_hash_required !== true) {
    defects.push("genesis-hash-not-required");
  }
  if ("genesis_recompute_required" in rec &&
      rec.genesis_recompute_required !== true) {
    defects.push("genesis-recompute-not-required");
  }
  if ("genesis_immutable_required" in rec &&
      rec.genesis_immutable_required !== true) {
    defects.push("genesis-not-immutable");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_GENESIS_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("genesis_mode" in rec &&
      !(DOWNLOAD_GENESIS_MODES as readonly string[])
        .includes(rec.genesis_mode as string)) {
    defects.push("genesis-mode-unknown");
  }
  if ("genesis_scope" in rec &&
      !(DOWNLOAD_GENESIS_SCOPES as readonly string[])
        .includes(rec.genesis_scope as string)) {
    defects.push("genesis-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_GENESIS_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("genesis_opened" in rec && rec.genesis_opened !== false) {
    defects.push("genesis-claimed-opened");
  }
  if ("genesis_available" in rec && rec.genesis_available !== false) {
    defects.push("genesis-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["genesis_count", "founded_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_GENESIS_LIMITS[`${k}_min`],
        DOWNLOAD_GENESIS_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.genesis_count && counts.founded_count &&
      counts.pending_count &&
      (rec.founded_count as number) + (rec.pending_count as number) !==
        rec.genesis_count) {
    defects.push("founded-plus-pending-mismatch");
  }
  if (counts.founded_count && counts.file_count) {
    const founded = rec.founded_count as number;
    const files = rec.file_count as number;
    if (files > founded) {
      defects.push("files-exceed-founded");
    }
    if (founded > 0 && files === 0) {
      defects.push("founded-without-files");
    }
  }
  if ("max_genesis_mb" in rec &&
      !isIntIn(rec.max_genesis_mb,
        DOWNLOAD_GENESIS_LIMITS.max_genesis_mb_min,
        DOWNLOAD_GENESIS_LIMITS.max_genesis_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_GENESIS_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_GENESIS_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("genesis_copy_count" in rec &&
      !isIntIn(rec.genesis_copy_count,
        DOWNLOAD_GENESIS_LIMITS.genesis_copy_count_min,
        DOWNLOAD_GENESIS_LIMITS.genesis_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.genesis_copy_count, 0, 2) &&
      counts.founded_count &&
      (rec.genesis_copy_count as number) > 0 &&
      (rec.founded_count as number) === 0) {
    defects.push("genesis-copy-without-founded");
  }
  if ("genesis_age_days" in rec &&
      !isIntIn(rec.genesis_age_days,
        DOWNLOAD_GENESIS_LIMITS.genesis_age_days_min,
        DOWNLOAD_GENESIS_LIMITS.genesis_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.genesis_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.genesis_age_days as number) >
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
  if ("delete_source_after_genesis" in rec && rec.delete_source_after_genesis !== false) {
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
    for (const k of ["genesis_count", "founded_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_GENESIS_LIMITS.columns_min,
        DOWNLOAD_GENESIS_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_GENESIS_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_GENESIS_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_GENESIS_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_GENESIS_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "genesis-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("genesis-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_GENESIS_LIMITS.badge_count_min,
              DOWNLOAD_GENESIS_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 创世总览为当前节、前三节开放查看创世
 *  灰锁, 示例明标, 下载创世未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadGenesisClaim(): DownloadGenesisClaim {
  return {
    enabled: true,
    active_section: "genesis-overview",
    sections: DOWNLOAD_GENESIS_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_GENESIS_SECTION_LABELS_ZH[id],
      locked: id === "genesis-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_GENESIS_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    genesis_first_link_required: true,
    genesis_no_prev_hash_required: true,
    genesis_mismatch_blocks_required: true,
    auto_genesis_opened: false,
    genesis_rewrite_opened: false,
    genesis_hash_required: true,
    genesis_recompute_required: true,
    genesis_immutable_required: true,
    official_bite_required: true,
    judgment: DOWNLOAD_GENESIS_JUDGMENT,
    genesis_mode: "point-in-time",
    genesis_scope: "brain",
    storage_provider: DOWNLOAD_GENESIS_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    genesis_opened: false,
    genesis_available: false,
    genesis_count: 0,
    founded_count: 0,
    pending_count: 0,
    file_count: 0,
    max_genesis_mb: 100,
    snapshot_retention_days: 365,
    genesis_copy_count: 0,
    genesis_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_genesis: false,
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

/** 下载创世布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看创世不冒充可点); 不合法/disabled 返回空数组. */
export function downloadGenesisLayout(claim: unknown): string[][] {
  if (!validateDownloadGenesisClaim(claim).ok) return [];
  const c = claim as DownloadGenesisClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载创世摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadGenesisSummary(claim: unknown): string {
  if (!validateDownloadGenesisClaim(claim).ok) return "";
  const c = claim as DownloadGenesisClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_GENESIS_SECTION_LABELS_ZH[
    c.active_section as DownloadGenesisSectionId];
  const records_ = c.genesis_count > 0
    ? `示例创世记录 ${c.genesis_count}（文件 ${c.file_count} · ` +
      `已创世落定 ${c.founded_count} · 待处理 ${c.pending_count}）`
    : "暂无创世记录";
  return `下载创世 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.genesis_age_days} 天 · 不许未来时点 · 下载创世未开通 · 创世须为链首第一环无前环哈希不许改写创世 · 创世须带哈希核对 · 创世须重算比对 · 创世不匹配须阻断 · 创世不可篡改 · 不自动建创世不永久删除 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载创世: opts 精确键集严格创世核查, pending 自动重算
 *  (copy-founded), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 创世核查百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadGenesisPct(claim: unknown): number | null {
  const verdict = validateDownloadGenesisClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadGenesisClaim;
  if (!c.enabled || c.genesis_count === 0) return null;
  return Math.round((c.founded_count / c.genesis_count) * 100);
}

export function planCockpitDownloadGenesis(opts: {
  genesisCount?: number; foundedCount?: number;
  fileCount?: number; genesisMode?: string;
  genesisScope?: string; maxGenesisMb?: number; snapshotRetentionDays?: number; genesisCopyCount?: number; genesisAgeDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "genesisCount", "foundedCount", "fileCount",
    "genesisMode", "genesisScope", "maxGenesisMb", "snapshotRetentionDays",
    "genesisCopyCount", "genesisAgeDays", "columns",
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
  const records_ = opts.genesisCount ?? 0;
  const founded = opts.foundedCount ?? 0;
  const claim: DownloadGenesisClaim = {
    ...currentDownloadGenesisClaim(),
    enabled: !(opts.reducedMotion ?? false),
    genesis_count: records_,
    founded_count: founded,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(founded)
      ? records_ - founded : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.genesisMode !== undefined
      ? { genesis_mode: opts.genesisMode } : {}),
    ...(opts.genesisScope !== undefined
      ? { genesis_scope: opts.genesisScope } : {}),
    ...(opts.maxGenesisMb !== undefined
      ? { max_genesis_mb: opts.maxGenesisMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.genesisCopyCount !== undefined
      ? { genesis_copy_count: opts.genesisCopyCount } : {}),
    ...(opts.genesisAgeDays !== undefined
      ? { genesis_age_days: opts.genesisAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.genesis_count = 0;
    claim.founded_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadGenesisClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadGenesisLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadGenesisSummary(claim)
      : "下载创世静止（减少动态）",
  };
}
