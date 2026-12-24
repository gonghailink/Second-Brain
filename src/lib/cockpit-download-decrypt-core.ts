// Cockpit download decrypt core — 下载解密面 + 严格解密
// (数据工具/数据中心「下载解密」入口面, 与 download-progress 分工: 那核管下载进度面, 本核管下载解密面; 亦与 download-confirm 分工:
// 那核管下载前确认面, 本核管下载解密面（解密清单/解密结果）; 对齐用户仓全
// Cloudflare/R2 加密冷仓至多两份/真建仓等点头, 下载须解密+完整性校验+
// 完整性解密+确认, 源数据保留不删, 示例标示例, 真数据未接线不冒充真数;
// 下载解密未开通不冒充可查看/已生效, 不可变购买不冒充已开).
// Pure logic, no bindings, no real download. Facade NOT finished:
// facade_ready pinned strictly false — 门面未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const DOWNLOAD_DECRYPT_SECTION_IDS = [
  "decrypt-overview", "decrypt-details",
  "decrypt-check", "decrypt-view",
] as const;
export type DownloadDecryptSectionId =
  (typeof DOWNLOAD_DECRYPT_SECTION_IDS)[number];

export const DOWNLOAD_DECRYPT_SECTION_LABELS_ZH:
  Record<DownloadDecryptSectionId, string> = {
  "decrypt-overview": "解密总览",
  "decrypt-details": "解密信息",
  "decrypt-check": "解密结果",
  "decrypt-view": "查看解密",
};

export const DOWNLOAD_DECRYPT_MODES = [
  "manual", "scheduled", "point-in-time", "full",
] as const;
export type DownloadDecryptMode = (typeof DOWNLOAD_DECRYPT_MODES)[number];

export const DOWNLOAD_DECRYPT_SCOPES = [
  "brain", "user-data", "team", "system",
] as const;
export type DownloadDecryptScope = (typeof DOWNLOAD_DECRYPT_SCOPES)[number];

export const DOWNLOAD_DECRYPT_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  decrypt_count_min: 0, decrypt_count_max: 99999,
  decrypted_count_min: 0, decrypted_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  file_count_min: 0, file_count_max: 99999,
  max_decrypt_mb_min: 1, max_decrypt_mb_max: 1024,
  snapshot_retention_days_min: 1, snapshot_retention_days_max: 3650,
  decrypt_copy_count_min: 0, decrypt_copy_count_max: 2,
  decrypt_age_days_min: 0, decrypt_age_days_max: 3650,
  recovery_window_days_min: 30, recovery_window_days_max: 30,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真冷仓未接线, real-brain 冒充拒. */
export const DOWNLOAD_DECRYPT_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const DOWNLOAD_DECRYPT_JUDGMENT = "pending";
/** 冷仓存储恒 Cloudflare R2: 电报/GitHub 冷仓冒充拒. */
export const DOWNLOAD_DECRYPT_STORAGE_PROVIDER = "cloudflare-r2";

export interface DownloadDecryptSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DownloadDecryptClaim {
  enabled: boolean;
  active_section: string;
  sections: DownloadDecryptSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  integrity_check_required: boolean;
  confirmation_required: boolean;
  encryption_required: boolean;
  decryption_key_not_stored: boolean;
  plaintext_retention_opened: boolean;
  official_bite_required: boolean;
  judgment: string;
  decrypt_mode: string;
  decrypt_scope: string;
  storage_provider: string;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  decrypt_opened: boolean;
  decrypt_available: boolean;
  decrypt_count: number;
  decrypted_count: number;
  pending_count: number;
  file_count: number;
  max_decrypt_mb: number;
  snapshot_retention_days: number;
  decrypt_copy_count: number;
  decrypt_age_days: number;
  point_in_time_required: boolean;
  future_point_allowed: boolean;
  recovery_window_days: number;
  immutable_purchased: boolean;
  delete_source_after_decrypt: boolean;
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

export interface DownloadDecryptVerdict {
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
  "encryption_required", "decryption_key_not_stored",
  "plaintext_retention_opened", "official_bite_required", "judgment", "decrypt_mode",
  "decrypt_scope", "storage_provider", "warehouse_created",
  "real_creation_requires_james_nod",
  "decrypt_opened", "decrypt_available",
  "decrypt_count", "decrypted_count", "pending_count",
  "file_count", "max_decrypt_mb", "snapshot_retention_days",
  "decrypt_copy_count", "decrypt_age_days", "point_in_time_required",
  "future_point_allowed", "recovery_window_days",
  "immutable_purchased", "delete_source_after_decrypt", "overwrite_existing", "source_retained",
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

/** 严格解密下载解密声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/
 *  integrity_check_required/official_bite_required/
 *  decrypt_opened/decrypt_available/locked 严格 boolean;
 *  sections 恰四节顺序/中文标签钉死, badge_count 整数
 *  0..999, 查看解密恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  integrity_check_required/confirmation_required/encryption_required/
 *  official_bite_required 恒严格
 *  true (冷仓不加密/不解密完整性/无官方咬合冒充可下结论拒);
 *  judgment 恒 pending; decrypt_mode 四格式/decrypt_scope
 *  四范围白名单大小写敏感; decrypt_opened/
 *  decrypt_available 恒严格 false (下载解密未开通冒充可
 *  执行真冷仓/启用拒); copy/decrypted/pending/file 整数
 *  0..99999 且 decrypted+pending 恒等于 copy (对不上
 *  拒), file 不超 decrypted 且 decrypted>0 时 file 恒
 *  >0 (解密了却没文件/没解密冒充有文件拒);
 *  max_decrypt_mb 整数 1..1024; snapshot_retention_days 整数 1..3650; decrypt_copy_count 0..2
 *  (R2 冷仓至多两份, 无解密冷仓不许有冷副本); recovery_window_days 恒30;
 *  immutable_purchased/delete_source_after_decrypt/overwrite_existing 恒严格 false (不可变已购/下载后删源/覆盖现有数据冒充拒),
 *  source_retained/export_offered/configurable 恒严格 true; columns 整数 1..2; 关面时
 *  四计数恒 0; 字符串数/NaN/Infinity/boolean/小数冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDownloadDecryptClaim(
  input: unknown,
): DownloadDecryptVerdict {
  const defects: string[] = [];
  const done = (): DownloadDecryptVerdict => ({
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
    "encryption_required", "decryption_key_not_stored",
    "plaintext_retention_opened", "official_bite_required",
    "warehouse_created", "real_creation_requires_james_nod",
    "decrypt_opened", "decrypt_available", "immutable_purchased",
    "delete_source_after_decrypt", "overwrite_existing", "source_retained", "export_offered",
    "configurable", "point_in_time_required", "future_point_allowed"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== DOWNLOAD_DECRYPT_DATA_SOURCE) {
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
  if ("decryption_key_not_stored" in rec &&
      rec.decryption_key_not_stored !== true) {
    defects.push("decryption-key-stored");
  }
  if ("plaintext_retention_opened" in rec &&
      rec.plaintext_retention_opened !== false) {
    defects.push("plaintext-retention-opened");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== DOWNLOAD_DECRYPT_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("decrypt_mode" in rec &&
      !(DOWNLOAD_DECRYPT_MODES as readonly string[])
        .includes(rec.decrypt_mode as string)) {
    defects.push("decrypt-mode-unknown");
  }
  if ("decrypt_scope" in rec &&
      !(DOWNLOAD_DECRYPT_SCOPES as readonly string[])
        .includes(rec.decrypt_scope as string)) {
    defects.push("decrypt-scope-unknown");
  }
  if ("storage_provider" in rec &&
      rec.storage_provider !== DOWNLOAD_DECRYPT_STORAGE_PROVIDER) {
    defects.push("storage-provider-not-cloudflare-r2");
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-claimed-created");
  }
  if ("real_creation_requires_james_nod" in rec &&
      rec.real_creation_requires_james_nod !== true) {
    defects.push("real-creation-nod-not-pinned");
  }
  if ("decrypt_opened" in rec && rec.decrypt_opened !== false) {
    defects.push("decrypt-claimed-opened");
  }
  if ("decrypt_available" in rec && rec.decrypt_available !== false) {
    defects.push("decrypt-claimed-available");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["decrypt_count", "decrypted_count", "pending_count",
    "file_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        DOWNLOAD_DECRYPT_LIMITS[`${k}_min`],
        DOWNLOAD_DECRYPT_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.decrypt_count && counts.decrypted_count &&
      counts.pending_count &&
      (rec.decrypted_count as number) + (rec.pending_count as number) !==
        rec.decrypt_count) {
    defects.push("decrypted-plus-pending-mismatch");
  }
  if (counts.decrypted_count && counts.file_count) {
    const decrypted = rec.decrypted_count as number;
    const files = rec.file_count as number;
    if (files > decrypted) {
      defects.push("files-exceed-decrypted");
    }
    if (decrypted > 0 && files === 0) {
      defects.push("decrypted-without-files");
    }
  }
  if ("max_decrypt_mb" in rec &&
      !isIntIn(rec.max_decrypt_mb,
        DOWNLOAD_DECRYPT_LIMITS.max_decrypt_mb_min,
        DOWNLOAD_DECRYPT_LIMITS.max_decrypt_mb_max)) {
    defects.push("max-file-mb-out-of-range");
  }
  if ("snapshot_retention_days" in rec &&
      !isIntIn(rec.snapshot_retention_days,
        DOWNLOAD_DECRYPT_LIMITS.snapshot_retention_days_min,
        DOWNLOAD_DECRYPT_LIMITS.snapshot_retention_days_max)) {
    defects.push("snapshot-retention-days-out-of-range");
  }
  if ("decrypt_copy_count" in rec &&
      !isIntIn(rec.decrypt_copy_count,
        DOWNLOAD_DECRYPT_LIMITS.decrypt_copy_count_min,
        DOWNLOAD_DECRYPT_LIMITS.decrypt_copy_count_max)) {
    defects.push("file-copy-count-out-of-range");
  }
  if (isIntIn(rec.decrypt_copy_count, 0, 2) &&
      counts.decrypted_count &&
      (rec.decrypt_copy_count as number) > 0 &&
      (rec.decrypted_count as number) === 0) {
    defects.push("decrypt-copy-without-decrypted");
  }
  if ("decrypt_age_days" in rec &&
      !isIntIn(rec.decrypt_age_days,
        DOWNLOAD_DECRYPT_LIMITS.decrypt_age_days_min,
        DOWNLOAD_DECRYPT_LIMITS.decrypt_age_days_max)) {
    defects.push("file-age-days-out-of-range");
  }
  if (isIntIn(rec.decrypt_age_days, 0, 3650) &&
      isIntIn(rec.snapshot_retention_days, 1, 3650) &&
      (rec.decrypt_age_days as number) >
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
  if ("delete_source_after_decrypt" in rec && rec.delete_source_after_decrypt !== false) {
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
    for (const k of ["decrypt_count", "decrypted_count",
      "pending_count", "file_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        DOWNLOAD_DECRYPT_LIMITS.columns_min,
        DOWNLOAD_DECRYPT_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (DOWNLOAD_DECRYPT_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNLOAD_DECRYPT_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNLOAD_DECRYPT_SECTION_IDS[i];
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
            e.label_zh !== DOWNLOAD_DECRYPT_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "decrypt-view" && "locked" in e &&
            e.locked !== true) {
          defects.push("decrypt-view-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              DOWNLOAD_DECRYPT_LIMITS.badge_count_min,
              DOWNLOAD_DECRYPT_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 解密总览为当前节、前三节开放查看解密
 *  灰锁, 示例明标, 下载解密未开通, 判定待补, 计数恒 0 起
 *  (示例不冒充真数). */
export function currentDownloadDecryptClaim(): DownloadDecryptClaim {
  return {
    enabled: true,
    active_section: "decrypt-overview",
    sections: DOWNLOAD_DECRYPT_SECTION_IDS.map((id) => ({
      id,
      label_zh: DOWNLOAD_DECRYPT_SECTION_LABELS_ZH[id],
      locked: id === "decrypt-view",
      badge_count: 0,
    })),
    data_source: DOWNLOAD_DECRYPT_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    integrity_check_required: true,
    confirmation_required: true,
    encryption_required: true,
    decryption_key_not_stored: true,
    plaintext_retention_opened: false,
    official_bite_required: true,
    judgment: DOWNLOAD_DECRYPT_JUDGMENT,
    decrypt_mode: "point-in-time",
    decrypt_scope: "brain",
    storage_provider: DOWNLOAD_DECRYPT_STORAGE_PROVIDER,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    decrypt_opened: false,
    decrypt_available: false,
    decrypt_count: 0,
    decrypted_count: 0,
    pending_count: 0,
    file_count: 0,
    max_decrypt_mb: 100,
    snapshot_retention_days: 365,
    decrypt_copy_count: 0,
    decrypt_age_days: 0,
    point_in_time_required: true,
    future_point_allowed: false,
    recovery_window_days: 30,
    immutable_purchased: false,
    delete_source_after_decrypt: false,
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

/** 下载解密布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁查看解密不冒充可点); 不合法/disabled 返回空数组. */
export function downloadDecryptLayout(claim: unknown): string[][] {
  if (!validateDownloadDecryptClaim(claim).ok) return [];
  const c = claim as DownloadDecryptClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 下载解密摘要: 合法启用才出当前节/计数串 (恒带示例、
 *  未开通与待补字样, 空记录明标暂无), 非法/disabled 空串. */
export function downloadDecryptSummary(claim: unknown): string {
  if (!validateDownloadDecryptClaim(claim).ok) return "";
  const c = claim as DownloadDecryptClaim;
  if (!c.enabled) return "";
  const label = DOWNLOAD_DECRYPT_SECTION_LABELS_ZH[
    c.active_section as DownloadDecryptSectionId];
  const records_ = c.decrypt_count > 0
    ? `示例解密记录 ${c.decrypt_count}（文件 ${c.file_count} · ` +
      `已解密 ${c.decrypted_count} · 待处理 ${c.pending_count}）`
    : "暂无解密记录";
  return `下载解密 · ${label} · ${records_} · R2加密冷仓至多两份 · 时点距今 ${c.decrypt_age_days} 天 · 不许未来时点 · 下载解密未开通 · 解密密钥不存 · 明文不留存 · 真建仓待点头 · 源数据保留不删 · 判定待补`;
}

/** 规划下载解密: opts 精确键集严格解密, pending 自动重算
 *  (copy-decrypted), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null. */
/** 解密百分比:合法启用且有记录才出;无记录/非法/disabled 返 null,不冒充 0%。 */
export function downloadDecryptPct(claim: unknown): number | null {
  const verdict = validateDownloadDecryptClaim(claim);
  if (!verdict.ok) return null;
  const c = claim as DownloadDecryptClaim;
  if (!c.enabled || c.decrypt_count === 0) return null;
  return Math.round((c.decrypted_count / c.decrypt_count) * 100);
}

export function planCockpitDownloadDecrypt(opts: {
  decryptCount?: number; decryptedCount?: number;
  fileCount?: number; decryptMode?: string;
  decryptScope?: string; maxDecryptMb?: number; snapshotRetentionDays?: number; decryptAgeDays?: number; decryptCopyCount?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "decryptCount", "decryptedCount", "fileCount",
    "decryptMode", "decryptScope", "maxDecryptMb", "snapshotRetentionDays",
    "decryptCopyCount", "decryptAgeDays", "columns",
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
  const records_ = opts.decryptCount ?? 0;
  const decrypted = opts.decryptedCount ?? 0;
  const claim: DownloadDecryptClaim = {
    ...currentDownloadDecryptClaim(),
    enabled: !(opts.reducedMotion ?? false),
    decrypt_count: records_,
    decrypted_count: decrypted,
    pending_count: isFiniteNumber(records_) && isFiniteNumber(decrypted)
      ? records_ - decrypted : 0,
    ...(opts.fileCount !== undefined
      ? { file_count: opts.fileCount } : {}),
    ...(opts.decryptMode !== undefined
      ? { decrypt_mode: opts.decryptMode } : {}),
    ...(opts.decryptScope !== undefined
      ? { decrypt_scope: opts.decryptScope } : {}),
    ...(opts.maxDecryptMb !== undefined
      ? { max_decrypt_mb: opts.maxDecryptMb } : {}),
    ...(opts.snapshotRetentionDays !== undefined
      ? { snapshot_retention_days: opts.snapshotRetentionDays } : {}),
    ...(opts.decryptCopyCount !== undefined
      ? { decrypt_copy_count: opts.decryptCopyCount } : {}),
    ...(opts.decryptAgeDays !== undefined
      ? { decrypt_age_days: opts.decryptAgeDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.decrypt_count = 0;
    claim.decrypted_count = 0;
    claim.pending_count = 0;
    claim.file_count = 0;
  }
  const verdict = validateDownloadDecryptClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downloadDecryptLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? downloadDecryptSummary(claim)
      : "下载解密静止（减少动态）",
  };
}
