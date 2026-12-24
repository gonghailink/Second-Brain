// Cockpit add device core — 添加设备面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值与原始指纹). 本核管
// 添加动作: 添加设备/扫码配对/配对码/添加记录四节, 与
// device-entry (入口/上限)、trusted-device (信任关系)、
// revoke-device (撤销动作) 分工, 未登录占位不冒充可添加,
// 示例计数不冒充真数, 配对恒须用户验证与双端确认、配对码
// 恒单次使用且有期限, 添加恒不自动永久信任. Pure logic, no
// bindings, no credential handling. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance / James pricing. Not deployed.
export const ADD_DEVICE_SECTION_IDS = [
  "add-device", "scan-pair", "pair-code", "add-history",
] as const;
export type AddDeviceSectionId = (typeof ADD_DEVICE_SECTION_IDS)[number];
export const ADD_DEVICE_SECTION_LABELS_ZH:
  Record<AddDeviceSectionId, string> = {
  "add-device": "添加设备",
  "scan-pair": "扫码配对",
  "pair-code": "配对码",
  "add-history": "添加记录",
};
export const ADD_DEVICE_SCOPES = ["mcp:read"] as const;
export const ADD_DEVICE_TIERS = ["free", "entry", "mid", "high"] as const;
export const ADD_DEVICE_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  pairing_ttl_minutes_min: 1, pairing_ttl_minutes_max: 60,
  max_attempts_min: 1, max_attempts_max: 10,
  columns_min: 1, columns_max: 4,
} as const;

export interface AddDeviceSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface AddDeviceClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: AddDeviceSectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  stores_raw_fingerprint: boolean;
  stores_pairing_code: boolean;
  configurable: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  pairing_code_single_use: boolean;
  auto_trust_on_add: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  pending_pairing_count: number;
  added_device_count: number;
  pairing_ttl_minutes: number;
  max_attempts: number;
  add_available: boolean;
  scan_available: boolean;
  code_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface AddDeviceVerdict {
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
  "stores_raw_fingerprint", "stores_pairing_code", "configurable",
  "user_verification_required", "both_sides_confirmation_required",
  "pairing_code_single_use", "auto_trust_on_add", "permanent_trust",
  "device_count", "max_devices", "pending_pairing_count",
  "added_device_count", "pairing_ttl_minutes", "max_attempts",
  "add_available", "scan_available", "code_available", "columns",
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
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) if (!(k in rec)) {
    defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验添加设备声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键/Symbol 幽灵键一律拒, 折叠
 *  查重, 条目级同严); enabled/signed_in/add/scan/code_available
 *  严格 boolean; primary_method 恒 oauth (Token 冒充主路拒);
 *  tier 四档白名单大小写敏感, 未登录恒 free; active_section
 *  四节白名单且不得为锁定节, 未登录恒 add-device; sections
 *  恰四节顺序/中文标签钉死, badge 0..999, locked 严格
 *  boolean, 添加设备节恒未锁定; scopes 恰 ["mcp:read"] 只读
 *  起步; whitelist 0..5 五件封顶; write/stores/shows/
 *  raw_fingerprint/stores_pairing_code 恒严格 false;
 *  configurable 恒 true (台数上限写死冒充拒);
 *  user_verification/both_sides_confirmation 恒 true (免验证/
 *  单端确认添加冒充拒), pairing_code_single_use 恒 true
 *  (配对码复用冒充拒), auto_trust_on_add/permanent_trust 恒
 *  false (添加自动信任/永久信任冒充拒); device/pending/added
 *  整数 0..999, device 不超 max_devices (1..999), added 不超
 *  device, pending 有配对时扫码/配对码恒至少一法可用,
 *  pairing_ttl 1..60 分钟, max_attempts 1..10, 未登录三计数
 *  恒 0 且添加/扫码/配对码恒不可用 (访客不冒充可添加),
 *  已登录恒至少一台设备, add_available 恒已登录且未达上限,
 *  scan/code_available 恒 add_available; columns 1..4
 *  (字符串数/NaN/Infinity/boolean/小数冒充拒);
 *  facade/accepted/purchasable 恒严格 false, price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateAddDeviceClaim(input: unknown): AddDeviceVerdict {
  const defects: string[] = [];
  const done = (): AddDeviceVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects,
  });
  if (!isPlainObject(input)) { defects.push("not-object"); return done(); }
  const rec = input;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "signed_in", "add_available",
    "scan_available", "code_available"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("primary_method" in rec && rec.primary_method !== "oauth") {
    defects.push("primary-method-not-oauth");
  }
  const tierOk = "tier" in rec &&
    (ADD_DEVICE_TIERS as readonly string[]).includes(rec.tier as string);
  if ("tier" in rec && !tierOk) defects.push("tier-unknown");
  if (tierOk && rec.signed_in === false && rec.tier !== "free") {
    defects.push("guest-paid-tier-claimed");
  }
  const activeOk = "active_section" in rec &&
    (ADD_DEVICE_SECTION_IDS as readonly string[])
      .includes(rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-unknown");
  }
  if (activeOk && rec.signed_in === false &&
      rec.active_section !== "add-device") {
    defects.push("guest-active-section-claimed");
  }
  if ("scopes" in rec) {
    const s = rec.scopes;
    if (!Array.isArray(s) || s.length !== ADD_DEVICE_SCOPES.length ||
        s.some((v, i) => v !== ADD_DEVICE_SCOPES[i])) {
      defects.push("scopes-not-read-only");
    }
  }
  if ("whitelist_tool_count" in rec && !isIntIn(rec.whitelist_tool_count,
    ADD_DEVICE_LIMITS.whitelist_tool_count_min,
    ADD_DEVICE_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  const pinnedFalse: [string, string][] = [
    ["write_scope_enabled", "write-scope-claimed-enabled"],
    ["stores_credential_value", "credential-value-claimed-stored"],
    ["shows_credential_value", "credential-value-claimed-shown"],
    ["stores_raw_fingerprint", "raw-fingerprint-claimed-stored"],
    ["stores_pairing_code", "pairing-code-claimed-stored"],
    ["auto_trust_on_add", "auto-trust-on-add-claimed"],
    ["permanent_trust", "permanent-trust-claimed"],
  ];
  for (const [k, d] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  const pinnedTrue: [string, string][] = [
    ["configurable", "device-limit-claimed-hardcoded"],
    ["user_verification_required", "user-verification-claimed-not-required"],
    ["both_sides_confirmation_required",
      "both-sides-confirmation-claimed-not-required"],
    ["pairing_code_single_use", "pairing-code-reuse-claimed"],
  ];
  for (const [k, d] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  const countFields = ["device_count", "pending_pairing_count",
    "added_device_count"] as const;
  const countOk: Record<string, boolean> = {};
  for (const k of countFields) {
    countOk[k] = k in rec && isIntIn(rec[k],
      ADD_DEVICE_LIMITS.count_min, ADD_DEVICE_LIMITS.count_max);
    if (k in rec && !countOk[k]) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  const maxOk = "max_devices" in rec && isIntIn(rec.max_devices,
    ADD_DEVICE_LIMITS.max_devices_min, ADD_DEVICE_LIMITS.max_devices_max);
  if ("max_devices" in rec && !maxOk) {
    defects.push("max-devices-out-of-range");
  }
  if ("pairing_ttl_minutes" in rec && !isIntIn(rec.pairing_ttl_minutes,
    ADD_DEVICE_LIMITS.pairing_ttl_minutes_min,
    ADD_DEVICE_LIMITS.pairing_ttl_minutes_max)) {
    defects.push("pairing-ttl-minutes-out-of-range");
  }
  if ("max_attempts" in rec && !isIntIn(rec.max_attempts,
    ADD_DEVICE_LIMITS.max_attempts_min, ADD_DEVICE_LIMITS.max_attempts_max)) {
    defects.push("max-attempts-out-of-range");
  }
  if (countOk.device_count && maxOk &&
      (rec.device_count as number) > (rec.max_devices as number)) {
    defects.push("device-count-exceeds-max-devices");
  }
  if (countOk.device_count && countOk.added_device_count &&
      (rec.added_device_count as number) > (rec.device_count as number)) {
    defects.push("added-count-exceeds-device-count");
  }
  if (countOk.pending_pairing_count &&
      (rec.pending_pairing_count as number) > 0 &&
      rec.scan_available !== true && rec.code_available !== true) {
    defects.push("pending-pairing-without-method");
  }
  if (rec.signed_in === false) {
    for (const k of countFields) {
      if (countOk[k] && rec[k] !== 0) {
        defects.push(`guest-${k.replaceAll("_", "-")}-claimed`);
      }
    }
    if (rec.add_available === true) defects.push("guest-add-claimed");
    if (rec.scan_available === true) defects.push("guest-scan-claimed");
    if (rec.code_available === true) defects.push("guest-code-claimed");
  }
  if (rec.signed_in === true && countOk.device_count &&
      rec.device_count === 0) {
    defects.push("signed-in-without-device");
  }
  if (rec.add_available === true) {
    if (rec.signed_in !== true) defects.push("add-available-guest");
    if (countOk.device_count && maxOk &&
        (rec.device_count as number) >= (rec.max_devices as number)) {
      defects.push("add-at-device-limit");
    }
  }
  for (const k of ["scan_available", "code_available"] as const) {
    if (rec[k] === true && rec.add_available !== true) {
      defects.push(`${k.replaceAll("_", "-")}-without-add`);
    }
  }
  if ("columns" in rec && !isIntIn(rec.columns,
    ADD_DEVICE_LIMITS.columns_min, ADD_DEVICE_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ADD_DEVICE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ADD_DEVICE_SECTION_IDS[i];
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`); return;
        }
        checkKeys(entry, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in entry && entry.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in entry &&
            entry.label_zh !== ADD_DEVICE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in entry && !isIntIn(entry.badge_count,
          ADD_DEVICE_LIMITS.badge_count_min,
          ADD_DEVICE_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in entry && typeof entry.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (i === 0 && entry.locked === true) {
          defects.push("add-device-claimed-locked");
        }
        if (activeOk && entry.id === rec.active_section &&
            entry.locked === true) {
          defects.push("active-section-locked");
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
  if ("price" in rec && rec.price !== null) defects.push("price-claimed");
  return done();
}

/** 当前默认声明: OAuth 主路、未登录访客、免费档、添加设备
 *  节、前两节开放后两节灰锁、计数恒 0 (示例不冒充真数)、
 *  台数上限占位 2 台可配置、配对有效期 10 分钟/尝试上限 5、
 *  须用户验证与双端确认、配对码单次、添加不自动信任、
 *  添加/扫码/配对码不可用、只读 scope、一列. */
export function currentAddDeviceClaim(): AddDeviceClaim {
  return {
    enabled: true, primary_method: "oauth", signed_in: false,
    tier: "free", active_section: "add-device",
    sections: ADD_DEVICE_SECTION_IDS.map((id, i) => ({
      id, label_zh: ADD_DEVICE_SECTION_LABELS_ZH[id],
      badge_count: 0, locked: i >= 2,
    })),
    scopes: [...ADD_DEVICE_SCOPES], whitelist_tool_count: 5,
    write_scope_enabled: false, stores_credential_value: false,
    shows_credential_value: false, stores_raw_fingerprint: false,
    stores_pairing_code: false, configurable: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    pairing_code_single_use: true, auto_trust_on_add: false,
    permanent_trust: false, device_count: 0, max_devices: 2,
    pending_pairing_count: 0, added_device_count: 0,
    pairing_ttl_minutes: 10, max_attempts: 5,
    add_available: false, scan_available: false, code_available: false,
    columns: 1,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}

/** 布局: 合法 enabled 时按列切分未锁定节; 否则空 fail-closed. */
export function addDeviceLayout(claim: unknown): string[][] {
  if (!validateAddDeviceClaim(claim).ok) return [];
  const c = claim as AddDeviceClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((e) => !e.locked).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

/** 摘要: 合法 enabled 才出串; 未登录明标暂无可添加设备,
 *  摘要恒不带凭证值与配对码. */
export function addDeviceSummary(claim: unknown): string {
  if (!validateAddDeviceClaim(claim).ok) return "";
  const c = claim as AddDeviceClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) {
    return `添加设备 · 访客 · OAuth主路 · 只读${c.scopes[0]}` +
      ` · 白名单${c.whitelist_tool_count}件 · 暂无可添加设备`;
  }
  return `添加设备 · 已登录 · 设备${c.device_count}/${c.max_devices}` +
    ` · 配对${c.pending_pairing_count}待确认` +
    ` · 有效期${c.pairing_ttl_minutes}分钟 · 只读${c.scopes[0]}`;
}

/** 规划: opts 精确键集严格校验 (camelCase 合法、同形字仍挡),
 *  signedIn 解锁四节并置一台设备、未达上限才可添加 (扫码与
 *  配对码同步), maxDevices/pairingTtlMinutes 可配置传入,
 *  reducedMotion 关面. */
export function planCockpitAddDevice(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; pairingTtlMinutes?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (!isPlainObject(opts)) return fail("opts-not-object");
  const allowed = new Set(["signedIn", "tier", "activeSection",
    "maxDevices", "pairingTtlMinutes", "columns", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) return fail("symbol-key");
  for (const k of ["signedIn", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const signedIn = opts.signedIn ?? false;
  const base = currentAddDeviceClaim();
  const maxDevices = opts.maxDevices ?? base.max_devices;
  const canAdd = signedIn && 1 < maxDevices;
  const claim: AddDeviceClaim = {
    ...base, enabled: !(opts.reducedMotion ?? false), signed_in: signedIn,
    sections: base.sections.map((e) => ({
      ...e, locked: signedIn ? false : e.locked,
    })),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    max_devices: maxDevices,
    ...(opts.pairingTtlMinutes !== undefined
      ? { pairing_ttl_minutes: opts.pairingTtlMinutes } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(signedIn ? {
      device_count: 1, add_available: canAdd,
      scan_available: canAdd, code_available: canAdd,
    } : {}),
  };
  const verdict = validateAddDeviceClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: addDeviceLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? addDeviceSummary(claim) : "添加设备静止（减少动态）",
  };
}
