// Cockpit device entry core — 设备入口面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 为母舰/驾驶舱主要方式, Token 给
// 公共/开发者用户, 双轨并存、OAuth 优先; 工具级 scope 只读
// 起步, 唯一可签 mcp:read、白名单五件、其余全挡; 2026-12-23
// 四档定版: 入门互联 2 台/中级 5 台/高级多台, 档次数值灵活
// 配置不写死; 凭证值永不进聊天/文件/日志, 入口面恒不存不显).
// 本核管驾驶舱设备入口面: 本机设备/已登录设备/设备上限/移除
// 设备四节, 与 session-entry 分工 (那核管会话, 本核管设备),
// 未登录占位不冒充已登录, 示例计数不冒充真数, 本机恒不可
// 移除自身. Pure logic, no bindings, no credential handling.
// Facade is NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null, purchasable=false
// until Commander acceptance / James pricing. Not deployed.
export const DEVICE_ENTRY_SECTION_IDS = [
  "current-device", "signed-in-devices", "device-limit", "remove-device",
] as const;
export type DeviceEntrySectionId =
  (typeof DEVICE_ENTRY_SECTION_IDS)[number];

export const DEVICE_ENTRY_SECTION_LABELS_ZH:
  Record<DeviceEntrySectionId, string> = {
  "current-device": "本机设备",
  "signed-in-devices": "已登录设备",
  "device-limit": "设备上限",
  "remove-device": "移除设备",
};

export const DEVICE_ENTRY_SCOPES = ["mcp:read"] as const;
export const DEVICE_ENTRY_TIERS = ["free", "entry", "mid", "high"] as const;

export const DEVICE_ENTRY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  device_count_min: 0, device_count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  columns_min: 1, columns_max: 4,
} as const;

export interface DeviceEntrySectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface DeviceEntryClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: DeviceEntrySectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  stores_raw_fingerprint: boolean;
  configurable: boolean;
  device_count: number;
  active_device_count: number;
  trusted_device_count: number;
  max_devices: number;
  current_device_removable: boolean;
  remove_device_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface DeviceEntryVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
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
  "enabled", "primary_method", "signed_in", "tier", "active_section",
  "sections", "scopes", "whitelist_tool_count",
  "write_scope_enabled", "stores_credential_value",
  "shows_credential_value", "stores_raw_fingerprint", "configurable",
  "device_count", "active_device_count", "trusted_device_count",
  "max_devices", "current_device_removable", "remove_device_available",
  "columns", "facade_ready", "accepted", "purchasable", "price", "sellable",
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

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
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
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验设备入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键/Symbol 幽灵键一律拒, 折叠
 *  查重); enabled/signed_in/remove_device_available 严格
 *  boolean; primary_method 恒 oauth (双轨 OAuth 优先钉死, Token
 *  冒充主路拒); tier 四档白名单大小写敏感, 未登录恒 free;
 *  active_section 四节白名单大小写敏感且不得为锁定节, 未登录
 *  恒 current-device; sections 恰四节顺序/中文标签钉死, 条目
 *  精确键集, badge_count 整数 0..999, locked 严格 boolean,
 *  本机设备恒未锁定; scopes 恰 ["mcp:read"] 只读起步 (写
 *  scope 冒充已开拒); whitelist_tool_count 整数 0..5 (白名单
 *  五件封顶); write_scope_enabled/stores_credential_value/
 *  shows_credential_value/stores_raw_fingerprint 恒严格 false
 *  (写权限未开、入口面不存不显凭证值与原始指纹);
 *  configurable 恒严格 true (设备上限数值写死冒充拒);
 *  device_count/active_device_count/trusted_device_count 整数
 *  0..999, active/trusted 不超设备总数, max_devices 整数
 *  1..999 且设备数不超上限, 未登录三计数恒 0 且移除恒不可用
 *  (访客不冒充已登录), 已登录恒至少一台设备一台活跃;
 *  current_device_removable 恒严格 false (本机移除自身冒充
 *  拒), 移除可用恒须已登录且设备数大于 1; columns 整数 1..4
 *  (字符串数/NaN/Infinity/boolean/小数冒充拒);
 *  facade_ready/accepted/purchasable 恒严格 false, price 恒
 *  null. Fail-closed, 不抛错. */
export function validateDeviceEntryClaim(
  input: unknown,
): DeviceEntryVerdict {
  const defects: string[] = [];
  const done = (): DeviceEntryVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (!isPlainObject(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "signed_in", "remove_device_available"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("primary_method" in rec && rec.primary_method !== "oauth") {
    defects.push("primary-method-not-oauth");
  }
  const tierOk = "tier" in rec &&
    (DEVICE_ENTRY_TIERS as readonly string[]).includes(rec.tier as string);
  if ("tier" in rec && !tierOk) defects.push("tier-unknown");
  if (tierOk && rec.signed_in === false && rec.tier !== "free") {
    defects.push("guest-paid-tier-claimed");
  }
  const activeOk = "active_section" in rec &&
    (DEVICE_ENTRY_SECTION_IDS as readonly string[])
      .includes(rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-unknown");
  }
  if (activeOk && rec.signed_in === false &&
      rec.active_section !== "current-device") {
    defects.push("guest-active-section-claimed");
  }
  if ("scopes" in rec) {
    const scopes = rec.scopes;
    if (!Array.isArray(scopes) ||
        scopes.length !== DEVICE_ENTRY_SCOPES.length ||
        scopes.some((s, i) => s !== DEVICE_ENTRY_SCOPES[i])) {
      defects.push("scopes-not-read-only");
    }
  }
  if ("whitelist_tool_count" in rec && !isIntIn(
    rec.whitelist_tool_count,
    DEVICE_ENTRY_LIMITS.whitelist_tool_count_min,
    DEVICE_ENTRY_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if ("write_scope_enabled" in rec && rec.write_scope_enabled !== false) {
    defects.push("write-scope-claimed-enabled");
  }
  if ("stores_credential_value" in rec &&
      rec.stores_credential_value !== false) {
    defects.push("credential-value-claimed-stored");
  }
  if ("shows_credential_value" in rec &&
      rec.shows_credential_value !== false) {
    defects.push("credential-value-claimed-shown");
  }
  if ("stores_raw_fingerprint" in rec &&
      rec.stores_raw_fingerprint !== false) {
    defects.push("raw-fingerprint-claimed-stored");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("device-limit-claimed-hardcoded");
  }
  if ("current_device_removable" in rec &&
      rec.current_device_removable !== false) {
    defects.push("current-device-claimed-removable");
  }
  const countFields = ["device_count", "active_device_count",
    "trusted_device_count"] as const;
  const countOk: Record<string, boolean> = {};
  for (const k of countFields) {
    countOk[k] = k in rec && isIntIn(
      rec[k], DEVICE_ENTRY_LIMITS.device_count_min,
      DEVICE_ENTRY_LIMITS.device_count_max);
    if (k in rec && !countOk[k]) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  const maxOk = "max_devices" in rec && isIntIn(
    rec.max_devices, DEVICE_ENTRY_LIMITS.max_devices_min,
    DEVICE_ENTRY_LIMITS.max_devices_max);
  if ("max_devices" in rec && !maxOk) {
    defects.push("max-devices-out-of-range");
  }
  if (countOk.device_count && countOk.active_device_count &&
      (rec.active_device_count as number) >
        (rec.device_count as number)) {
    defects.push("active-device-count-exceeds-device-count");
  }
  if (countOk.device_count && countOk.trusted_device_count &&
      (rec.trusted_device_count as number) >
        (rec.device_count as number)) {
    defects.push("trusted-device-count-exceeds-device-count");
  }
  if (countOk.device_count && maxOk &&
      (rec.device_count as number) > (rec.max_devices as number)) {
    defects.push("device-count-exceeds-max-devices");
  }
  if (rec.signed_in === false) {
    for (const k of countFields) {
      if (countOk[k] && rec[k] !== 0) {
        defects.push(`guest-${k.replaceAll("_", "-")}-claimed`);
      }
    }
    if (rec.remove_device_available === true) {
      defects.push("guest-remove-device-claimed");
    }
  }
  if (rec.signed_in === true) {
    if (countOk.device_count && rec.device_count === 0) {
      defects.push("signed-in-without-device");
    }
    if (countOk.active_device_count && rec.active_device_count === 0) {
      defects.push("signed-in-without-active-device");
    }
  }
  if (rec.remove_device_available === true &&
      countOk.device_count && (rec.device_count as number) <= 1) {
    defects.push("remove-device-without-other-device");
  }
  if ("columns" in rec && !isIntIn(
    rec.columns, DEVICE_ENTRY_LIMITS.columns_min,
    DEVICE_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DEVICE_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DEVICE_ENTRY_SECTION_IDS[i];
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        checkKeys(entry, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in entry && entry.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in entry &&
            entry.label_zh !== DEVICE_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in entry && !isIntIn(
          entry.badge_count, DEVICE_ENTRY_LIMITS.badge_count_min,
          DEVICE_ENTRY_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in entry && typeof entry.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (i === 0 && entry.locked === true) {
          defects.push("current-device-claimed-locked");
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
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

/** 当前默认声明: OAuth 主路、未登录访客占位、免费档、本机
 *  设备节、前两节开放后两节灰锁、计数恒 0 (示例数不冒充真
 *  数)、上限占位 1 台可配置、只读 scope、白名单五件、写关、
 *  不存不显凭证值与原始指纹、本机不可移除、一列. */
export function currentDeviceEntryClaim(): DeviceEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "current-device",
    sections: DEVICE_ENTRY_SECTION_IDS.map((id, i) => ({
      id,
      label_zh: DEVICE_ENTRY_SECTION_LABELS_ZH[id],
      badge_count: 0,
      locked: i >= 2,
    })),
    scopes: [...DEVICE_ENTRY_SCOPES],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_credential_value: false,
    shows_credential_value: false,
    stores_raw_fingerprint: false,
    configurable: true,
    device_count: 0,
    active_device_count: 0,
    trusted_device_count: 0,
    max_devices: 1,
    current_device_removable: false,
    remove_device_available: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 入口布局: 合法且 enabled 时按列切分未锁定节 id 行 (灰锁
 *  节不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function deviceEntryLayout(claim: unknown): string[][] {
  if (!validateDeviceEntryClaim(claim).ok) return [];
  const c = claim as DeviceEntryClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((e) => !e.locked).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

/** 入口摘要: 合法且 enabled 才出串, 非法/disabled 空串.
 *  未登录明标访客暂无设备, 摘要恒不带凭证值. */
export function deviceEntrySummary(claim: unknown): string {
  if (!validateDeviceEntryClaim(claim).ok) return "";
  const c = claim as DeviceEntryClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) {
    return `设备 · 访客 · OAuth主路 · 只读${c.scopes[0]}` +
      ` · 白名单${c.whitelist_tool_count}件 · 暂无设备`;
  }
  return `设备 · 已登录 · 活跃${c.active_device_count}` +
    `/${c.device_count} · 上限${c.max_devices}` +
    ` · 只读${c.scopes[0]}`;
}

/** 规划设备入口: opts 精确键集严格校验 (camelCase 合法、
 *  同形字键仍挡), signedIn 解锁上限/移除节并置一台活跃设备
 *  占位, maxDevices 可配置传入 (不写死档次数), reducedMotion
 *  关面. 非法返回 ok=false + reason, 不抛错, price 恒 null,
 *  purchasable 恒 false. */
export function planCockpitDeviceEntry(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (!isPlainObject(opts)) return fail("opts-not-object");
  const allowed = new Set(["signedIn", "tier", "activeSection",
    "maxDevices", "columns", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["signedIn", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const signedIn = opts.signedIn ?? false;
  const base = currentDeviceEntryClaim();
  const claim: DeviceEntryClaim = {
    ...base,
    enabled: !(opts.reducedMotion ?? false),
    signed_in: signedIn,
    sections: base.sections.map((e) => ({
      ...e, locked: signedIn ? false : e.locked,
    })),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.maxDevices !== undefined
      ? { max_devices: opts.maxDevices } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(signedIn ? {
      device_count: 1, active_device_count: 1,
    } : {}),
  };
  const verdict = validateDeviceEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: deviceEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? deviceEntrySummary(claim)
      : "设备入口静止（减少动态）",
  };
}
