// Cockpit microphone entry core — 麦克风入口面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与原始音频).
// 本核管麦克风入口: 麦克风总览/已授权麦克风/后台麦克风/麦克风记录四节, 与 permission-entry (权限总览)、location-entry (位置) 与 contacts-entry (通讯录) 分工: 那三核管全部权限/位置/通讯录, 本核只管麦克风,
// 与 scan-pair (扫码配对)、pairing-entry (配对入口)、
// add-device (添加动作)、device-entry (入口/上限) 分工,
// 未登录占位不冒充可授权麦克风, 示例计数不冒充真数, 麦克风授权恒须
// 明确许可/用户验证与双端确认、授权恒可撤销且有期限, 授权
// 恒不自动授予不永久信任、不开后台麦克风不后台录音只许已授权麦克风、不存不显原始音频不共享不售卖麦克风. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const MICROPHONE_ENTRY_SECTION_IDS = [
  "microphone-overview", "granted-microphone", "background-microphone", "microphone-history",
] as const;
export type MicrophoneEntrySectionId =
  (typeof MICROPHONE_ENTRY_SECTION_IDS)[number];
export const MICROPHONE_ENTRY_SECTION_LABELS_ZH:
  Record<MicrophoneEntrySectionId, string> = {
  "microphone-overview": "麦克风总览",
  "granted-microphone": "已授权麦克风",
  "background-microphone": "后台麦克风",
  "microphone-history": "麦克风记录",
};
export const MICROPHONE_ENTRY_SCOPES = ["mcp:read"] as const;
export const MICROPHONE_ENTRY_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const MICROPHONE_ENTRY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  grant_ttl_days_min: 1, grant_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_microphone_grant_count_min: 1, max_microphone_grant_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface MicrophoneEntrySectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface MicrophoneEntryClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: MicrophoneEntrySectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  stores_raw_fingerprint: boolean;
  stores_raw_audio: boolean;
  shows_raw_audio: boolean;
  background_microphone_enabled: boolean;
  audio_upload_enabled: boolean;
  microphone_sharing_opened: boolean;
  sells_audio_data: boolean;
  foreground_only: boolean;
  recording_indicator_required: boolean;
  recording_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  microphone_revocable: boolean;
  auto_grant_microphone: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  pending_microphone_count: number;
  granted_microphone_count: number;
  denied_microphone_count: number;
  grant_ttl_days: number;
  review_interval_days: number;
  max_microphone_grant_count: number;
  microphone_entry_available: boolean;
  grant_available: boolean;
  revoke_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface MicrophoneEntryVerdict {
  ok: boolean; facade_ready: false; defects: string[];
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
  "stores_raw_fingerprint", "stores_raw_audio", "shows_raw_audio",
  "background_microphone_enabled", "audio_upload_enabled",
  "microphone_sharing_opened", "sells_audio_data", "foreground_only",
    "recording_indicator_required", "recording_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "microphone_revocable",
  "auto_grant_microphone", "permanent_trust", "device_count", "max_devices",
  "pending_microphone_count", "granted_microphone_count", "denied_microphone_count",
  "grant_ttl_days", "review_interval_days", "max_microphone_grant_count",
  "microphone_entry_available", "grant_available", "revoke_available", "columns",
  "facade_ready", "accepted", "purchasable", "price",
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

export function validateMicrophoneEntryClaim(
  input: unknown): MicrophoneEntryVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_raw_audio", "shows_raw_audio",
  "background_microphone_enabled", "audio_upload_enabled",
  "microphone_sharing_opened", "sells_audio_data", "foreground_only",
    "recording_indicator_required", "recording_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "microphone_revocable",
    "auto_grant_microphone", "permanent_trust", "microphone_entry_available",
    "grant_available", "revoke_available", "facade_ready", "accepted",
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
      MICROPHONE_ENTRY_LIMITS.whitelist_tool_count_min,
      MICROPHONE_ENTRY_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(MICROPHONE_ENTRY_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹精确麦克风存显/后台麦克风/精确麦克风/麦克风共享售卖/自动授予永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_raw_audio", "shows_raw_audio", "background_microphone_enabled",
    "audio_upload_enabled", "microphone_sharing_opened",
    "sells_audio_data", "recording_enabled", "auto_grant_microphone",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可撤销/只许已授权麦克风
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "microphone_revocable", "foreground_only",
    "recording_indicator_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = MICROPHONE_ENTRY_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["pending_microphone_count", L.count_min, L.count_max],
    ["granted_microphone_count", L.count_min, L.count_max],
    ["denied_microphone_count", L.count_min, L.count_max],
    ["grant_ttl_days", L.grant_ttl_days_min,
      L.grant_ttl_days_max],
    ["review_interval_days", L.review_interval_days_min, L.review_interval_days_max],
    ["max_microphone_grant_count", L.max_microphone_grant_count_min, L.max_microphone_grant_count_max],
    ["columns", L.columns_min, L.columns_max],
  ];
  for (const [k, lo, hi] of intRanges) {
    if (!isIntIn(input[k], lo, hi)) defects.push(`int-out-of-range:${k}`);
  }
  const signedIn = input.signed_in === true;
  const device = input.device_count as number;
  const maxDevices = input.max_devices as number;
  const pending = input.pending_microphone_count as number;
  const granted = input.granted_microphone_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.denied_microphone_count as number;
  const maxPerm = input.max_microphone_grant_count as number;
  if ([granted,pending,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+pending+denied > maxPerm) {
    defects.push("microphone-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 麦克风三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "pending_microphone_count",
      "granted_microphone_count", "denied_microphone_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["microphone_entry_available", "grant_available",
      "revoke_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "microphone-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 麦克风入口可用恒等价已登录; 授权/撤销恒须麦克风入口可用
    const expectAvailable = true;
    if (typeof input.microphone_entry_available === "boolean" &&
        input.microphone_entry_available !== expectAvailable) {
      defects.push("microphone-entry-available-mismatch");
    }
    if (input.grant_available === true &&
        input.microphone_entry_available !== true) {
      defects.push("grant-without-microphone-entry");
    }
    if (input.revoke_available === true &&
        input.microphone_entry_available !== true) {
      defects.push("revoke-without-microphone-entry");
    }
    // 有待授权恒授权可用, 不冒充挂着却无路可走
    if (isIntIn(pending, L.count_min, L.count_max) && pending > 0 &&
        input.grant_available !== true) {
      defects.push("pending-without-grant");
    }
  }
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== MICROPHONE_ENTRY_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = MICROPHONE_ENTRY_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== MICROPHONE_ENTRY_SECTION_LABELS_ZH[wantId]) {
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
    if (!(MICROPHONE_ENTRY_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentMicrophoneEntryClaim(): MicrophoneEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "microphone-overview",
    sections: MICROPHONE_ENTRY_SECTION_IDS.map((id, i) => ({
      id, label_zh: MICROPHONE_ENTRY_SECTION_LABELS_ZH[id],
      badge_count: 0, locked: i > 0,
    })),
    scopes: ["mcp:read"],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_credential_value: false,
    shows_credential_value: false,
    stores_raw_fingerprint: false,
    stores_raw_audio: false,
    shows_raw_audio: false,
    background_microphone_enabled: false,
    audio_upload_enabled: false,
    microphone_sharing_opened: false,
    sells_audio_data: false,
    foreground_only: true,
    recording_indicator_required: true,
    recording_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    microphone_revocable: true,
    auto_grant_microphone: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    pending_microphone_count: 0,
    granted_microphone_count: 0,
    denied_microphone_count: 0,
    grant_ttl_days: 90,
    review_interval_days: 30,
    max_microphone_grant_count: 20,
    microphone_entry_available: false,
    grant_available: false,
    revoke_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function microphoneEntryLayout(claim: unknown): string[][] {
  if (!validateMicrophoneEntryClaim(claim).ok) return [];
  const c = claim as MicrophoneEntryClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function microphoneEntrySummary(claim: unknown): string {
  if (!validateMicrophoneEntryClaim(claim).ok) return "";
  const c = claim as MicrophoneEntryClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无可用麦克风 · 登录后管理麦克风授权";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `已授权麦克风 ${c.granted_microphone_count} · 待授权 ${c.pending_microphone_count}`;
  return c.microphone_entry_available ? `${base} · 可授权或撤销麦克风`
    : `${base} · 麦克风入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "grantTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitMicrophoneEntry(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; grantTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): MicrophoneEntryClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentMicrophoneEntryClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, MICROPHONE_ENTRY_LIMITS.max_devices_min,
        MICROPHONE_ENTRY_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.grantTtlDays !== undefined) {
    if (!isIntIn(opts.grantTtlDays,
        MICROPHONE_ENTRY_LIMITS.grant_ttl_days_min,
        MICROPHONE_ENTRY_LIMITS.grant_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.grant_ttl_days = opts.grantTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, MICROPHONE_ENTRY_LIMITS.review_interval_days_min,
        MICROPHONE_ENTRY_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, MICROPHONE_ENTRY_LIMITS.columns_min,
        MICROPHONE_ENTRY_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.granted_microphone_count = 1;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.microphone_entry_available = available;
    claim.grant_available = available;
    claim.revoke_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateMicrophoneEntryClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
