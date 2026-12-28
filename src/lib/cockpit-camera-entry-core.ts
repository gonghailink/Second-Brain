// Cockpit camera entry core — 相机入口面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹、照片与视频).
// 本核管相机入口: 相机总览/相机权限/相机预览/相机记录四节,
// 与 scan-pair (扫码配对)、pairing-entry (配对入口)、
// add-device (添加动作)、device-entry (入口/上限) 分工,
// 未登录占位不冒充可开相机, 示例计数不冒充真数, 开相机恒须
// 相机权限/用户验证与双端确认、预览会话恒单次使用且有期限, 开相机
// 恒不自动永久信任、不拍照不录像不存照片视频. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const CAMERA_ENTRY_SECTION_IDS = [
  "camera-overview", "camera-permission", "camera-preview", "camera-history",
] as const;
export type CameraEntrySectionId =
  (typeof CAMERA_ENTRY_SECTION_IDS)[number];
export const CAMERA_ENTRY_SECTION_LABELS_ZH:
  Record<CameraEntrySectionId, string> = {
  "camera-overview": "相机总览",
  "camera-permission": "相机权限",
  "camera-preview": "相机预览",
  "camera-history": "相机记录",
};
export const CAMERA_ENTRY_SCOPES = ["mcp:read"] as const;
export const CAMERA_ENTRY_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const CAMERA_ENTRY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  preview_ttl_minutes_min: 1, preview_ttl_minutes_max: 60,
  code_length_min: 6, code_length_max: 12,
  max_attempts_min: 1, max_attempts_max: 10,
  columns_min: 1, columns_max: 4,
} as const;

export interface CameraEntrySectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface CameraEntryClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: CameraEntrySectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  stores_raw_fingerprint: boolean;
  stores_photo: boolean;
  stores_video: boolean;
  recording_enabled: boolean;
  photo_capture_enabled: boolean;
  configurable: boolean;
  camera_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  preview_single_use: boolean;
  auto_trust_on_camera: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  pending_permission_count: number;
  granted_device_count: number;
  denied_permission_count: number;
  preview_ttl_minutes: number;
  code_length: number;
  max_attempts: number;
  camera_entry_available: boolean;
  preview_available: boolean;
  camera_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}
export interface CameraEntryVerdict {
  ok: boolean; facade_ready: false; defects: string[]; sellable: 0;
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
  "enabled", "primary_method", "signed_in", "tier", "active_section",
  "sections", "scopes", "whitelist_tool_count", "write_scope_enabled",
  "stores_credential_value", "shows_credential_value",
  "stores_raw_fingerprint", "stores_photo", "stores_video",
  "recording_enabled", "photo_capture_enabled",
  "configurable", "camera_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "preview_single_use",
  "auto_trust_on_camera", "permanent_trust", "device_count", "max_devices",
  "pending_permission_count", "granted_device_count", "denied_permission_count",
  "preview_ttl_minutes", "code_length", "max_attempts",
  "camera_entry_available", "preview_available", "camera_available", "columns",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "badge_count", "locked"]);
function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}
function isIntIn(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isFinite(v) &&
    Number.isInteger(v) && v >= min && v <= max;
}
function checkKeys(rec: Record<string, unknown>, allowed: Set<string>,
  defects: string[], prefix: string): void {
  if (Object.getOwnPropertySymbols(rec).length > 0) {
    defects.push(`${prefix}symbol-key`);
  }
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (seen.has(folded)) defects.push(`${prefix}duplicate-key:${folded}`);
    seen.add(folded);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateCameraEntryClaim(
  input: unknown): CameraEntryVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"], sellable: 0 };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_photo", "stores_video",
  "recording_enabled", "photo_capture_enabled",
    "configurable", "camera_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "preview_single_use",
    "auto_trust_on_camera", "permanent_trust", "camera_entry_available",
    "preview_available", "camera_available", "facade_ready", "accepted",
    "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`non-boolean:${k}`);
  }
  // 鉴权钉死: OAuth 主路, scope 只读起步恰 mcp:read, 白名单五件封顶
  if (input.primary_method !== "oauth") defects.push("primary-not-oauth");
  if (!Array.isArray(input.scopes) || input.scopes.length !== 1 ||
      input.scopes[0] !== "mcp:read") defects.push("scopes-not-read-only");
  if (!isIntIn(input.whitelist_tool_count,
      CAMERA_ENTRY_LIMITS.whitelist_tool_count_min,
      CAMERA_ENTRY_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(CAMERA_ENTRY_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹照片视频存显/拍照录像/自动永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_photo", "stores_video", "recording_enabled",
    "photo_capture_enabled", "auto_trust_on_camera",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  if (input.sellable !== 0) defects.push("sellable-claimed");
  // 恒严格 true: 数值可配置/用户验证/双端确认/预览单次
  for (const k of ["configurable", "camera_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "preview_single_use"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = CAMERA_ENTRY_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["pending_permission_count", L.count_min, L.count_max],
    ["granted_device_count", L.count_min, L.count_max],
    ["denied_permission_count", L.count_min, L.count_max],
    ["preview_ttl_minutes", L.preview_ttl_minutes_min,
      L.preview_ttl_minutes_max],
    ["code_length", L.code_length_min, L.code_length_max],
    ["max_attempts", L.max_attempts_min, L.max_attempts_max],
    ["columns", L.columns_min, L.columns_max],
  ];
  for (const [k, lo, hi] of intRanges) {
    if (!isIntIn(input[k], lo, hi)) defects.push(`int-out-of-range:${k}`);
  }
  const signedIn = input.signed_in === true;
  const device = input.device_count as number;
  const maxDevices = input.max_devices as number;
  const pending = input.pending_permission_count as number;
  const paired = input.granted_device_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  if (isIntIn(paired, L.count_min, L.count_max) &&
      isIntIn(device, L.count_min, L.count_max) &&
      paired > device) defects.push("paired-over-device");
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 配对三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "pending_permission_count",
      "granted_device_count", "denied_permission_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["camera_entry_available", "preview_available",
      "camera_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "camera-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 相机入口可用恒等价已登录且未达上限; 预览/相机恒须相机入口可用
    const expectAvailable = isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device < maxDevices;
    if (typeof input.camera_entry_available === "boolean" &&
        input.camera_entry_available !== expectAvailable) {
      defects.push("camera-entry-available-mismatch");
    }
    if (input.preview_available === true &&
        input.camera_entry_available !== true) {
      defects.push("preview-without-camera-entry");
    }
    if (input.camera_available === true &&
        input.camera_entry_available !== true) {
      defects.push("camera-without-camera-entry");
    }
    // 有待授权恒相机可用, 不冒充挂着却无路可走
    if (isIntIn(pending, L.count_min, L.count_max) && pending > 0 &&
        input.camera_available !== true) {
      defects.push("pending-without-permission");
    }
  }
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== CAMERA_ENTRY_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = CAMERA_ENTRY_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== CAMERA_ENTRY_SECTION_LABELS_ZH[wantId]) {
        defects.push(`section-label:${i}`);
      }
      if (!isIntIn(entry.badge_count, L.badge_count_min,
          L.badge_count_max)) defects.push(`section-badge:${i}`);
      if (typeof entry.locked !== "boolean") {
        defects.push(`section-locked-non-boolean:${i}`);
      }
      if (i === 0 && entry.locked !== false) {
        defects.push("overview-locked");
      }
      if (!signedIn && i > 0 && entry.locked !== true) {
        defects.push(`guest-section-unlocked:${i}`);
      }
    });
    const active = input.sections.find(
      (e) => isPlainObject(e) && e.id === input.active_section);
    if (!(CAMERA_ENTRY_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects, sellable: 0 };
}

export function currentCameraEntryClaim(): CameraEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "camera-overview",
    sections: CAMERA_ENTRY_SECTION_IDS.map((id, i) => ({
      id, label_zh: CAMERA_ENTRY_SECTION_LABELS_ZH[id],
      badge_count: 0, locked: i > 0,
    })),
    scopes: ["mcp:read"],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_credential_value: false,
    shows_credential_value: false,
    stores_raw_fingerprint: false,
    stores_photo: false,
    stores_video: false,
    recording_enabled: false,
    photo_capture_enabled: false,
    configurable: true,
    camera_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    preview_single_use: true,
    auto_trust_on_camera: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    pending_permission_count: 0,
    granted_device_count: 0,
    denied_permission_count: 0,
    preview_ttl_minutes: 10,
    code_length: 8,
    max_attempts: 5,
    camera_entry_available: false,
    preview_available: false,
    camera_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

export function cameraEntryLayout(claim: unknown): string[][] {
  if (!validateCameraEntryClaim(claim).ok) return [];
  const c = claim as CameraEntryClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function cameraEntrySummary(claim: unknown): string {
  if (!validateCameraEntryClaim(claim).ok) return "";
  const c = claim as CameraEntryClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无可用相机 · 登录后开启相机";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `已授权相机 ${c.granted_device_count} · 待授权 ${c.pending_permission_count}`;
  return c.camera_entry_available ? `${base} · 可打开相机预览`
    : `${base} · 已达设备上限`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "previewTtlMinutes", "codeLength", "columns",
  "reducedMotion"]);
export function planCockpitCameraEntry(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; previewTtlMinutes?: number; codeLength?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): CameraEntryClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentCameraEntryClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, CAMERA_ENTRY_LIMITS.max_devices_min,
        CAMERA_ENTRY_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.previewTtlMinutes !== undefined) {
    if (!isIntIn(opts.previewTtlMinutes,
        CAMERA_ENTRY_LIMITS.preview_ttl_minutes_min,
        CAMERA_ENTRY_LIMITS.preview_ttl_minutes_max)) {
      throw new Error("plan-ttl-out-of-range");
    }
    claim.preview_ttl_minutes = opts.previewTtlMinutes;
  }
  if (opts.codeLength !== undefined) {
    if (!isIntIn(opts.codeLength, CAMERA_ENTRY_LIMITS.code_length_min,
        CAMERA_ENTRY_LIMITS.code_length_max)) {
      throw new Error("plan-code-length-out-of-range");
    }
    claim.code_length = opts.codeLength;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, CAMERA_ENTRY_LIMITS.columns_min,
        CAMERA_ENTRY_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.granted_device_count = 1;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = claim.device_count < claim.max_devices;
    claim.camera_entry_available = available;
    claim.preview_available = available;
    claim.camera_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateCameraEntryClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
