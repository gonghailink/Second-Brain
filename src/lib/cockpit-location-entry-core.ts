// Cockpit location entry core — 位置入口面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹、位置与通讯录).
// 本核管位置入口: 位置总览/粗略位置/后台位置/位置记录四节, 与 permission-entry (权限总览) 分工: 那核管全部权限, 本核只管位置,
// 与 scan-pair (扫码配对)、pairing-entry (配对入口)、
// add-device (添加动作)、device-entry (入口/上限) 分工,
// 未登录占位不冒充可授权位置, 示例计数不冒充真数, 位置授权恒须
// 明确许可/用户验证与双端确认、授权恒可撤销且有期限, 授权
// 恒不自动授予不永久信任、不开后台位置不取精确位置只许粗略位置、不存不显精确位置不共享不售卖位置. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const LOCATION_ENTRY_SECTION_IDS = [
  "location-overview", "approximate-location", "background-location", "location-history",
] as const;
export type LocationEntrySectionId =
  (typeof LOCATION_ENTRY_SECTION_IDS)[number];
export const LOCATION_ENTRY_SECTION_LABELS_ZH:
  Record<LocationEntrySectionId, string> = {
  "location-overview": "位置总览",
  "approximate-location": "粗略位置",
  "background-location": "后台位置",
  "location-history": "位置记录",
};
export const LOCATION_ENTRY_SCOPES = ["mcp:read"] as const;
export const LOCATION_ENTRY_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const LOCATION_ENTRY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  grant_ttl_days_min: 1, grant_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_location_grant_count_min: 1, max_location_grant_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface LocationEntrySectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface LocationEntryClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: LocationEntrySectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  stores_raw_fingerprint: boolean;
  stores_precise_location: boolean;
  shows_precise_location: boolean;
  background_location_enabled: boolean;
  precise_location_enabled: boolean;
  location_sharing_opened: boolean;
  sells_location_data: boolean;
  approximate_only: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  location_revocable: boolean;
  auto_grant_location: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  pending_location_count: number;
  granted_location_count: number;
  denied_location_count: number;
  grant_ttl_days: number;
  review_interval_days: number;
  max_location_grant_count: number;
  location_entry_available: boolean;
  grant_available: boolean;
  revoke_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface LocationEntryVerdict {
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
  "stores_raw_fingerprint", "stores_precise_location", "shows_precise_location",
  "background_location_enabled", "precise_location_enabled",
  "location_sharing_opened", "sells_location_data", "approximate_only",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "location_revocable",
  "auto_grant_location", "permanent_trust", "device_count", "max_devices",
  "pending_location_count", "granted_location_count", "denied_location_count",
  "grant_ttl_days", "review_interval_days", "max_location_grant_count",
  "location_entry_available", "grant_available", "revoke_available", "columns",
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

export function validateLocationEntryClaim(
  input: unknown): LocationEntryVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_precise_location", "shows_precise_location",
  "background_location_enabled", "precise_location_enabled",
  "location_sharing_opened", "sells_location_data", "approximate_only",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "location_revocable",
    "auto_grant_location", "permanent_trust", "location_entry_available",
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
      LOCATION_ENTRY_LIMITS.whitelist_tool_count_min,
      LOCATION_ENTRY_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(LOCATION_ENTRY_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹精确位置存显/后台位置/精确位置/位置共享售卖/自动授予永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_precise_location", "shows_precise_location", "background_location_enabled",
    "precise_location_enabled", "location_sharing_opened",
    "sells_location_data", "auto_grant_location",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可撤销/只许粗略位置
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "location_revocable", "approximate_only"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = LOCATION_ENTRY_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["pending_location_count", L.count_min, L.count_max],
    ["granted_location_count", L.count_min, L.count_max],
    ["denied_location_count", L.count_min, L.count_max],
    ["grant_ttl_days", L.grant_ttl_days_min,
      L.grant_ttl_days_max],
    ["review_interval_days", L.review_interval_days_min, L.review_interval_days_max],
    ["max_location_grant_count", L.max_location_grant_count_min, L.max_location_grant_count_max],
    ["columns", L.columns_min, L.columns_max],
  ];
  for (const [k, lo, hi] of intRanges) {
    if (!isIntIn(input[k], lo, hi)) defects.push(`int-out-of-range:${k}`);
  }
  const signedIn = input.signed_in === true;
  const device = input.device_count as number;
  const maxDevices = input.max_devices as number;
  const pending = input.pending_location_count as number;
  const granted = input.granted_location_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.denied_location_count as number;
  const maxPerm = input.max_location_grant_count as number;
  if ([granted,pending,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+pending+denied > maxPerm) {
    defects.push("location-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 位置三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "pending_location_count",
      "granted_location_count", "denied_location_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["location_entry_available", "grant_available",
      "revoke_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "location-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 位置入口可用恒等价已登录; 授权/撤销恒须位置入口可用
    const expectAvailable = true;
    if (typeof input.location_entry_available === "boolean" &&
        input.location_entry_available !== expectAvailable) {
      defects.push("location-entry-available-mismatch");
    }
    if (input.grant_available === true &&
        input.location_entry_available !== true) {
      defects.push("grant-without-location-entry");
    }
    if (input.revoke_available === true &&
        input.location_entry_available !== true) {
      defects.push("revoke-without-location-entry");
    }
    // 有待授权恒授权可用, 不冒充挂着却无路可走
    if (isIntIn(pending, L.count_min, L.count_max) && pending > 0 &&
        input.grant_available !== true) {
      defects.push("pending-without-grant");
    }
  }
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== LOCATION_ENTRY_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = LOCATION_ENTRY_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== LOCATION_ENTRY_SECTION_LABELS_ZH[wantId]) {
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
    if (!(LOCATION_ENTRY_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentLocationEntryClaim(): LocationEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "location-overview",
    sections: LOCATION_ENTRY_SECTION_IDS.map((id, i) => ({
      id, label_zh: LOCATION_ENTRY_SECTION_LABELS_ZH[id],
      badge_count: 0, locked: i > 0,
    })),
    scopes: ["mcp:read"],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_credential_value: false,
    shows_credential_value: false,
    stores_raw_fingerprint: false,
    stores_precise_location: false,
    shows_precise_location: false,
    background_location_enabled: false,
    precise_location_enabled: false,
    location_sharing_opened: false,
    sells_location_data: false,
    approximate_only: true,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    location_revocable: true,
    auto_grant_location: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    pending_location_count: 0,
    granted_location_count: 0,
    denied_location_count: 0,
    grant_ttl_days: 90,
    review_interval_days: 30,
    max_location_grant_count: 20,
    location_entry_available: false,
    grant_available: false,
    revoke_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function locationEntryLayout(claim: unknown): string[][] {
  if (!validateLocationEntryClaim(claim).ok) return [];
  const c = claim as LocationEntryClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function locationEntrySummary(claim: unknown): string {
  if (!validateLocationEntryClaim(claim).ok) return "";
  const c = claim as LocationEntryClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无可用位置 · 登录后管理位置授权";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `已授权位置 ${c.granted_location_count} · 待授权 ${c.pending_location_count}`;
  return c.location_entry_available ? `${base} · 可授权或撤销位置`
    : `${base} · 位置入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "grantTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitLocationEntry(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; grantTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): LocationEntryClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentLocationEntryClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, LOCATION_ENTRY_LIMITS.max_devices_min,
        LOCATION_ENTRY_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.grantTtlDays !== undefined) {
    if (!isIntIn(opts.grantTtlDays,
        LOCATION_ENTRY_LIMITS.grant_ttl_days_min,
        LOCATION_ENTRY_LIMITS.grant_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.grant_ttl_days = opts.grantTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, LOCATION_ENTRY_LIMITS.review_interval_days_min,
        LOCATION_ENTRY_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, LOCATION_ENTRY_LIMITS.columns_min,
        LOCATION_ENTRY_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.granted_location_count = 1;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.location_entry_available = available;
    claim.grant_available = available;
    claim.revoke_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateLocationEntryClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
