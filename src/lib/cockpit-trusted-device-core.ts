// Cockpit trusted device core — 可信设备面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值与原始指纹). 本核管
// 可信设备: 可信列表/添加可信/验证要求/撤销可信四节, 与
// device-entry 分工 (那核管设备入口/上限, 本核管信任关系),
// 未登录占位不冒充已信任, 示例计数不冒充真数, 添加/撤销
// 恒须用户验证, 信任恒有期限不冒充永久. Pure logic, no
// bindings, no credential handling. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance / James pricing. Not deployed.
export const TRUSTED_DEVICE_SECTION_IDS = [
  "trusted-list", "add-trusted", "verification", "revoke-trusted",
] as const;
export type TrustedDeviceSectionId =
  (typeof TRUSTED_DEVICE_SECTION_IDS)[number];
export const TRUSTED_DEVICE_SECTION_LABELS_ZH:
  Record<TrustedDeviceSectionId, string> = {
  "trusted-list": "可信设备",
  "add-trusted": "添加可信设备",
  "verification": "验证要求",
  "revoke-trusted": "撤销可信设备",
};
export const TRUSTED_DEVICE_SCOPES = ["mcp:read"] as const;
export const TRUSTED_DEVICE_TIERS = ["free", "entry", "mid", "high"] as const;
export const TRUSTED_DEVICE_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_trusted_min: 1, max_trusted_max: 999,
  trust_days_min: 1, trust_days_max: 365,
  columns_min: 1, columns_max: 4,
} as const;

export interface TrustedDeviceSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TrustedDeviceClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TrustedDeviceSectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  stores_raw_fingerprint: boolean;
  configurable: boolean;
  user_verification_required: boolean;
  permanent_trust: boolean;
  device_count: number;
  trusted_device_count: number;
  expired_trusted_count: number;
  max_trusted_devices: number;
  trust_days: number;
  current_device_trusted: boolean;
  add_trusted_available: boolean;
  revoke_trusted_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TrustedDeviceVerdict {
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
  "stores_raw_fingerprint", "configurable",
  "user_verification_required", "permanent_trust", "device_count",
  "trusted_device_count", "expired_trusted_count",
  "max_trusted_devices", "trust_days", "current_device_trusted",
  "add_trusted_available", "revoke_trusted_available", "columns",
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

/** 严格校验可信设备声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键/Symbol 幽灵键一律拒, 折叠
 *  查重, 条目级同严); enabled/signed_in/current_device_trusted/
 *  add/revoke_available 严格 boolean; primary_method 恒 oauth
 *  (Token 冒充主路拒); tier 四档白名单大小写敏感, 未登录恒
 *  free; active_section 四节白名单且不得为锁定节, 未登录恒
 *  trusted-list; sections 恰四节顺序/中文标签钉死, badge
 *  0..999, locked 严格 boolean, 可信列表恒未锁定; scopes 恰
 *  ["mcp:read"] 只读起步; whitelist 0..5 五件封顶;
 *  write/stores/shows/raw_fingerprint 恒严格 false;
 *  configurable 恒 true (上限/期限写死冒充拒);
 *  user_verification_required 恒 true (免验证添加/撤销冒充
 *  拒), permanent_trust 恒 false (永久信任冒充拒);
 *  device/trusted/expired 整数 0..999, trusted 不超设备总数
 *  与可信上限, expired 不超 trusted, max_trusted 1..999,
 *  trust_days 1..365, 未登录三计数恒 0 且本机未信任/添加撤销
 *  恒不可用 (访客不冒充已信任), 已登录恒至少一台设备,
 *  本机已信任恒计入 trusted, 添加可用恒未达上限, 撤销可用
 *  恒有可信设备; columns 1..4 (字符串数/NaN/Infinity/
 *  boolean/小数冒充拒); facade/accepted/purchasable 恒严格
 *  false, price 恒 null. Fail-closed, 不抛错. */
export function validateTrustedDeviceClaim(
  input: unknown,
): TrustedDeviceVerdict {
  const defects: string[] = [];
  const done = (): TrustedDeviceVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects,
  });
  if (!isPlainObject(input)) { defects.push("not-object"); return done(); }
  const rec = input;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "signed_in", "current_device_trusted",
    "add_trusted_available", "revoke_trusted_available"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("primary_method" in rec && rec.primary_method !== "oauth") {
    defects.push("primary-method-not-oauth");
  }
  const tierOk = "tier" in rec &&
    (TRUSTED_DEVICE_TIERS as readonly string[]).includes(rec.tier as string);
  if ("tier" in rec && !tierOk) defects.push("tier-unknown");
  if (tierOk && rec.signed_in === false && rec.tier !== "free") {
    defects.push("guest-paid-tier-claimed");
  }
  const activeOk = "active_section" in rec &&
    (TRUSTED_DEVICE_SECTION_IDS as readonly string[])
      .includes(rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-unknown");
  }
  if (activeOk && rec.signed_in === false &&
      rec.active_section !== "trusted-list") {
    defects.push("guest-active-section-claimed");
  }
  if ("scopes" in rec) {
    const s = rec.scopes;
    if (!Array.isArray(s) || s.length !== TRUSTED_DEVICE_SCOPES.length ||
        s.some((v, i) => v !== TRUSTED_DEVICE_SCOPES[i])) {
      defects.push("scopes-not-read-only");
    }
  }
  if ("whitelist_tool_count" in rec && !isIntIn(rec.whitelist_tool_count,
    TRUSTED_DEVICE_LIMITS.whitelist_tool_count_min,
    TRUSTED_DEVICE_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  const pinnedFalse: [string, string][] = [
    ["write_scope_enabled", "write-scope-claimed-enabled"],
    ["stores_credential_value", "credential-value-claimed-stored"],
    ["shows_credential_value", "credential-value-claimed-shown"],
    ["stores_raw_fingerprint", "raw-fingerprint-claimed-stored"],
    ["permanent_trust", "permanent-trust-claimed"],
  ];
  for (const [k, d] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("trust-limit-claimed-hardcoded");
  }
  if ("user_verification_required" in rec &&
      rec.user_verification_required !== true) {
    defects.push("user-verification-claimed-not-required");
  }
  const countFields = ["device_count", "trusted_device_count",
    "expired_trusted_count"] as const;
  const countOk: Record<string, boolean> = {};
  for (const k of countFields) {
    countOk[k] = k in rec && isIntIn(rec[k],
      TRUSTED_DEVICE_LIMITS.count_min, TRUSTED_DEVICE_LIMITS.count_max);
    if (k in rec && !countOk[k]) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  const maxOk = "max_trusted_devices" in rec && isIntIn(
    rec.max_trusted_devices, TRUSTED_DEVICE_LIMITS.max_trusted_min,
    TRUSTED_DEVICE_LIMITS.max_trusted_max);
  if ("max_trusted_devices" in rec && !maxOk) {
    defects.push("max-trusted-devices-out-of-range");
  }
  if ("trust_days" in rec && !isIntIn(rec.trust_days,
    TRUSTED_DEVICE_LIMITS.trust_days_min,
    TRUSTED_DEVICE_LIMITS.trust_days_max)) {
    defects.push("trust-days-out-of-range");
  }
  if (countOk.device_count && countOk.trusted_device_count &&
      (rec.trusted_device_count as number) > (rec.device_count as number)) {
    defects.push("trusted-count-exceeds-device-count");
  }
  if (countOk.trusted_device_count && maxOk &&
      (rec.trusted_device_count as number) >
        (rec.max_trusted_devices as number)) {
    defects.push("trusted-count-exceeds-max-trusted");
  }
  if (countOk.trusted_device_count && countOk.expired_trusted_count &&
      (rec.expired_trusted_count as number) >
        (rec.trusted_device_count as number)) {
    defects.push("expired-count-exceeds-trusted-count");
  }
  if (rec.signed_in === false) {
    for (const k of countFields) {
      if (countOk[k] && rec[k] !== 0) {
        defects.push(`guest-${k.replaceAll("_", "-")}-claimed`);
      }
    }
    if (rec.current_device_trusted === true) {
      defects.push("guest-current-device-trusted-claimed");
    }
    if (rec.add_trusted_available === true) {
      defects.push("guest-add-trusted-claimed");
    }
    if (rec.revoke_trusted_available === true) {
      defects.push("guest-revoke-trusted-claimed");
    }
  }
  if (rec.signed_in === true && countOk.device_count &&
      rec.device_count === 0) {
    defects.push("signed-in-without-device");
  }
  if (rec.current_device_trusted === true &&
      countOk.trusted_device_count && rec.trusted_device_count === 0) {
    defects.push("current-trusted-not-counted");
  }
  if (rec.add_trusted_available === true && countOk.trusted_device_count &&
      maxOk && (rec.trusted_device_count as number) >=
        (rec.max_trusted_devices as number)) {
    defects.push("add-trusted-at-limit");
  }
  if (rec.revoke_trusted_available === true &&
      countOk.trusted_device_count && rec.trusted_device_count === 0) {
    defects.push("revoke-without-trusted-device");
  }
  if ("columns" in rec && !isIntIn(rec.columns,
    TRUSTED_DEVICE_LIMITS.columns_min, TRUSTED_DEVICE_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== TRUSTED_DEVICE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = TRUSTED_DEVICE_SECTION_IDS[i];
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`); return;
        }
        checkKeys(entry, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in entry && entry.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in entry &&
            entry.label_zh !== TRUSTED_DEVICE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in entry && !isIntIn(entry.badge_count,
          TRUSTED_DEVICE_LIMITS.badge_count_min,
          TRUSTED_DEVICE_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in entry && typeof entry.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (i === 0 && entry.locked === true) {
          defects.push("trusted-list-claimed-locked");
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

/** 当前默认声明: OAuth 主路、未登录访客、免费档、可信列表
 *  节、前两节开放后两节灰锁、计数恒 0 (示例不冒充真数)、
 *  可信上限占位 1 台/期限 30 天可配置、须用户验证、非永久
 *  信任、本机未信任、添加撤销不可用、只读 scope、一列. */
export function currentTrustedDeviceClaim(): TrustedDeviceClaim {
  return {
    enabled: true, primary_method: "oauth", signed_in: false,
    tier: "free", active_section: "trusted-list",
    sections: TRUSTED_DEVICE_SECTION_IDS.map((id, i) => ({
      id, label_zh: TRUSTED_DEVICE_SECTION_LABELS_ZH[id],
      badge_count: 0, locked: i >= 2,
    })),
    scopes: [...TRUSTED_DEVICE_SCOPES], whitelist_tool_count: 5,
    write_scope_enabled: false, stores_credential_value: false,
    shows_credential_value: false, stores_raw_fingerprint: false,
    configurable: true, user_verification_required: true,
    permanent_trust: false, device_count: 0, trusted_device_count: 0,
    expired_trusted_count: 0, max_trusted_devices: 1, trust_days: 30,
    current_device_trusted: false, add_trusted_available: false,
    revoke_trusted_available: false, columns: 1,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}

/** 布局: 合法 enabled 时按列切分未锁定节; 否则空 fail-closed. */
export function trustedDeviceLayout(claim: unknown): string[][] {
  if (!validateTrustedDeviceClaim(claim).ok) return [];
  const c = claim as TrustedDeviceClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((e) => !e.locked).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

/** 摘要: 合法 enabled 才出串; 未登录明标暂无可信设备,
 *  摘要恒不带凭证值. */
export function trustedDeviceSummary(claim: unknown): string {
  if (!validateTrustedDeviceClaim(claim).ok) return "";
  const c = claim as TrustedDeviceClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) {
    return `可信设备 · 访客 · OAuth主路 · 只读${c.scopes[0]}` +
      ` · 白名单${c.whitelist_tool_count}件 · 暂无可信设备`;
  }
  return `可信设备 · 已登录 · 可信${c.trusted_device_count}` +
    `/${c.max_trusted_devices} · 期限${c.trust_days}天` +
    ` · 只读${c.scopes[0]}`;
}

/** 规划: opts 精确键集严格校验 (camelCase 合法、同形字仍挡),
 *  signedIn 解锁验证/撤销节并置一台设备可添加占位,
 *  maxTrustedDevices/trustDays 可配置传入, reducedMotion 关面. */
export function planCockpitTrustedDevice(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxTrustedDevices?: number; trustDays?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (!isPlainObject(opts)) return fail("opts-not-object");
  const allowed = new Set(["signedIn", "tier", "activeSection",
    "maxTrustedDevices", "trustDays", "columns", "reducedMotion"]);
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
  const base = currentTrustedDeviceClaim();
  const claim: TrustedDeviceClaim = {
    ...base, enabled: !(opts.reducedMotion ?? false), signed_in: signedIn,
    sections: base.sections.map((e) => ({
      ...e, locked: signedIn ? false : e.locked,
    })),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.maxTrustedDevices !== undefined
      ? { max_trusted_devices: opts.maxTrustedDevices } : {}),
    ...(opts.trustDays !== undefined ? { trust_days: opts.trustDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(signedIn ? { device_count: 1, add_trusted_available: true } : {}),
  };
  const verdict = validateTrustedDeviceClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: trustedDeviceLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? trustedDeviceSummary(claim) : "可信设备静止（减少动态）",
  };
}
