// Cockpit revoke device core — 撤销设备面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档数值灵活配置不写死; 凭证值永不进聊天/
// 文件/日志, 本面恒不存不显凭证值与原始指纹). 本核管撤销
// 设备: 可撤销列表/撤销单台/撤销全部/撤销记录四节, 与
// trusted-device 分工 (那核管信任关系, 本核管撤销动作),
// 本机恒不可撤销自身, 撤销恒须用户验证且立即生效, 未登录
// 占位不冒充已撤销, 示例计数不冒充真数. Pure logic, no
// bindings, no credential handling. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance / James pricing. Not deployed.
export const REVOKE_DEVICE_SECTION_IDS = [
  "revoke-list", "revoke-one", "revoke-all", "revoke-history",
] as const;
export type RevokeDeviceSectionId =
  (typeof REVOKE_DEVICE_SECTION_IDS)[number];
export const REVOKE_DEVICE_SECTION_LABELS_ZH:
  Record<RevokeDeviceSectionId, string> = {
  "revoke-list": "可撤销设备",
  "revoke-one": "撤销单台设备",
  "revoke-all": "撤销全部设备",
  "revoke-history": "撤销记录",
};
export const REVOKE_DEVICE_SCOPES = ["mcp:read"] as const;
export const REVOKE_DEVICE_TIERS = ["free", "entry", "mid", "high"] as const;
export const REVOKE_DEVICE_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  columns_min: 1, columns_max: 4,
} as const;

export interface RevokeDeviceSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface RevokeDeviceClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: RevokeDeviceSectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  stores_raw_fingerprint: boolean;
  configurable: boolean;
  user_verification_required: boolean;
  immediate_effect: boolean;
  current_device_revocable: boolean;
  device_count: number;
  revocable_device_count: number;
  revoked_device_count: number;
  pending_revoke_count: number;
  revoke_one_available: boolean;
  revoke_all_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface RevokeDeviceVerdict {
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
  "user_verification_required", "immediate_effect",
  "current_device_revocable", "device_count",
  "revocable_device_count", "revoked_device_count",
  "pending_revoke_count", "revoke_one_available",
  "revoke_all_available", "columns",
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

/** 严格校验撤销设备声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键/Symbol 幽灵键一律拒, 折叠
 *  查重, 条目级同严); enabled/signed_in/revoke_one/all_available
 *  严格 boolean; primary_method 恒 oauth (Token 冒充主路拒);
 *  tier 四档白名单大小写敏感, 未登录恒 free; active_section
 *  四节白名单且不得为锁定节, 未登录恒 revoke-list; sections
 *  恰四节顺序/中文标签钉死, badge 0..999, locked 严格
 *  boolean, 可撤销列表恒未锁定; scopes 恰 ["mcp:read"] 只读
 *  起步; whitelist 0..5 五件封顶; write/stores/shows/
 *  raw_fingerprint 恒严格 false; configurable 恒 true (数值
 *  写死冒充拒); user_verification_required 恒 true (免验证
 *  撤销冒充拒), immediate_effect 恒 true (撤销延迟生效冒充
 *  拒), current_device_revocable 恒 false (撤销本机自身拒);
 *  device/revocable/revoked/pending 整数 0..999, revocable
 *  不超设备总数且已登录时不超总数减本机一台, pending 不超
 *  revocable, 未登录四计数恒 0 且撤销单台/全部恒不可用
 *  (访客不冒充已撤销), 已登录恒至少一台设备, 撤销单台
 *  可用恒等价 revocable>0, 撤销全部可用恒等价 revocable>1
 *  (只有一台冒充批量撤销拒); columns 1..4 (字符串数/NaN/
 *  Infinity/boolean/小数冒充拒); facade/accepted/purchasable
 *  恒严格 false, price 恒 null. Fail-closed, 不抛错. */
export function validateRevokeDeviceClaim(
  input: unknown,
): RevokeDeviceVerdict {
  const defects: string[] = [];
  const done = (): RevokeDeviceVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects,
  });
  if (!isPlainObject(input)) { defects.push("not-object"); return done(); }
  const rec = input;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "signed_in", "revoke_one_available",
    "revoke_all_available"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("primary_method" in rec && rec.primary_method !== "oauth") {
    defects.push("primary-method-not-oauth");
  }
  const tierOk = "tier" in rec &&
    (REVOKE_DEVICE_TIERS as readonly string[]).includes(rec.tier as string);
  if ("tier" in rec && !tierOk) defects.push("tier-unknown");
  if (tierOk && rec.signed_in === false && rec.tier !== "free") {
    defects.push("guest-paid-tier-claimed");
  }
  const activeOk = "active_section" in rec &&
    (REVOKE_DEVICE_SECTION_IDS as readonly string[])
      .includes(rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-unknown");
  }
  if (activeOk && rec.signed_in === false &&
      rec.active_section !== "revoke-list") {
    defects.push("guest-active-section-claimed");
  }
  if ("scopes" in rec) {
    const s = rec.scopes;
    if (!Array.isArray(s) || s.length !== REVOKE_DEVICE_SCOPES.length ||
        s.some((v, i) => v !== REVOKE_DEVICE_SCOPES[i])) {
      defects.push("scopes-not-read-only");
    }
  }
  if ("whitelist_tool_count" in rec && !isIntIn(rec.whitelist_tool_count,
    REVOKE_DEVICE_LIMITS.whitelist_tool_count_min,
    REVOKE_DEVICE_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  const pinnedFalse: [string, string][] = [
    ["write_scope_enabled", "write-scope-claimed-enabled"],
    ["stores_credential_value", "credential-value-claimed-stored"],
    ["shows_credential_value", "credential-value-claimed-shown"],
    ["stores_raw_fingerprint", "raw-fingerprint-claimed-stored"],
    ["current_device_revocable", "current-device-revocable-claimed"],
  ];
  for (const [k, d] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("revoke-limit-claimed-hardcoded");
  }
  if ("user_verification_required" in rec &&
      rec.user_verification_required !== true) {
    defects.push("user-verification-claimed-not-required");
  }
  if ("immediate_effect" in rec && rec.immediate_effect !== true) {
    defects.push("revoke-delayed-effect-claimed");
  }
  const countFields = ["device_count", "revocable_device_count",
    "revoked_device_count", "pending_revoke_count"] as const;
  const countOk: Record<string, boolean> = {};
  for (const k of countFields) {
    countOk[k] = k in rec && isIntIn(rec[k],
      REVOKE_DEVICE_LIMITS.count_min, REVOKE_DEVICE_LIMITS.count_max);
    if (k in rec && !countOk[k]) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (countOk.device_count && countOk.revocable_device_count &&
      (rec.revocable_device_count as number) >
        (rec.device_count as number)) {
    defects.push("revocable-count-exceeds-device-count");
  }
  if (rec.signed_in === true && countOk.device_count &&
      countOk.revocable_device_count &&
      (rec.revocable_device_count as number) >
        Math.max(0, (rec.device_count as number) - 1)) {
    defects.push("revocable-count-includes-current-device");
  }
  if (countOk.revocable_device_count && countOk.pending_revoke_count &&
      (rec.pending_revoke_count as number) >
        (rec.revocable_device_count as number)) {
    defects.push("pending-count-exceeds-revocable-count");
  }
  if (rec.signed_in === false) {
    for (const k of countFields) {
      if (countOk[k] && rec[k] !== 0) {
        defects.push(`guest-${k.replaceAll("_", "-")}-claimed`);
      }
    }
    if (rec.revoke_one_available === true) {
      defects.push("guest-revoke-one-claimed");
    }
    if (rec.revoke_all_available === true) {
      defects.push("guest-revoke-all-claimed");
    }
  }
  if (rec.signed_in === true && countOk.device_count &&
      rec.device_count === 0) {
    defects.push("signed-in-without-device");
  }
  if (typeof rec.revoke_one_available === "boolean" &&
      countOk.revocable_device_count &&
      rec.revoke_one_available !==
        ((rec.revocable_device_count as number) > 0)) {
    defects.push("revoke-one-availability-mismatch");
  }
  if (typeof rec.revoke_all_available === "boolean" &&
      countOk.revocable_device_count &&
      rec.revoke_all_available !==
        ((rec.revocable_device_count as number) > 1)) {
    defects.push("revoke-all-availability-mismatch");
  }
  if ("columns" in rec && !isIntIn(rec.columns,
    REVOKE_DEVICE_LIMITS.columns_min, REVOKE_DEVICE_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== REVOKE_DEVICE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = REVOKE_DEVICE_SECTION_IDS[i];
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`); return;
        }
        checkKeys(entry, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in entry && entry.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in entry &&
            entry.label_zh !== REVOKE_DEVICE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in entry && !isIntIn(entry.badge_count,
          REVOKE_DEVICE_LIMITS.badge_count_min,
          REVOKE_DEVICE_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in entry && typeof entry.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (i === 0 && entry.locked === true) {
          defects.push("revoke-list-claimed-locked");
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

/** 当前默认声明: OAuth 主路、未登录访客、免费档、可撤销
 *  列表节、首节开放余节灰锁、计数恒 0 (示例不冒充真数)、
 *  须用户验证、立即生效、本机不可撤销、撤销不可用、只读
 *  scope、一列. */
export function currentRevokeDeviceClaim(): RevokeDeviceClaim {
  return {
    enabled: true, primary_method: "oauth", signed_in: false,
    tier: "free", active_section: "revoke-list",
    sections: REVOKE_DEVICE_SECTION_IDS.map((id, i) => ({
      id, label_zh: REVOKE_DEVICE_SECTION_LABELS_ZH[id],
      badge_count: 0, locked: i >= 1,
    })),
    scopes: [...REVOKE_DEVICE_SCOPES], whitelist_tool_count: 5,
    write_scope_enabled: false, stores_credential_value: false,
    shows_credential_value: false, stores_raw_fingerprint: false,
    configurable: true, user_verification_required: true,
    immediate_effect: true, current_device_revocable: false,
    device_count: 0, revocable_device_count: 0,
    revoked_device_count: 0, pending_revoke_count: 0,
    revoke_one_available: false, revoke_all_available: false,
    columns: 1,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}

/** 布局: 合法 enabled 时按列切分未锁定节; 否则空 fail-closed. */
export function revokeDeviceLayout(claim: unknown): string[][] {
  if (!validateRevokeDeviceClaim(claim).ok) return [];
  const c = claim as RevokeDeviceClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((e) => !e.locked).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

/** 摘要: 合法 enabled 才出串; 未登录明标暂无可撤销设备,
 *  摘要恒不带凭证值. */
export function revokeDeviceSummary(claim: unknown): string {
  if (!validateRevokeDeviceClaim(claim).ok) return "";
  const c = claim as RevokeDeviceClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) {
    return `撤销设备 · 访客 · OAuth主路 · 只读${c.scopes[0]}` +
      ` · 白名单${c.whitelist_tool_count}件 · 暂无可撤销设备`;
  }
  return `撤销设备 · 已登录 · 可撤销${c.revocable_device_count}` +
    `/${c.device_count} · 已撤销${c.revoked_device_count}` +
    ` · 只读${c.scopes[0]}`;
}

/** 规划: opts 精确键集严格校验 (camelCase 合法、同形字仍挡),
 *  signedIn 解锁四节并置本机一台占位, deviceCount/
 *  revocableDeviceCount 可配置传入且可用性自动对版,
 *  reducedMotion 关面. */
export function planCockpitRevokeDevice(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  deviceCount?: number; revocableDeviceCount?: number;
  revokedDeviceCount?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (!isPlainObject(opts)) return fail("opts-not-object");
  const allowed = new Set(["signedIn", "tier", "activeSection",
    "deviceCount", "revocableDeviceCount", "revokedDeviceCount",
    "columns", "reducedMotion"]);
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
  const base = currentRevokeDeviceClaim();
  const revocable = signedIn ? (opts.revocableDeviceCount ?? 0) : 0;
  const claim: RevokeDeviceClaim = {
    ...base, enabled: !(opts.reducedMotion ?? false), signed_in: signedIn,
    sections: base.sections.map((e) => ({
      ...e, locked: signedIn ? false : e.locked,
    })),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(signedIn ? {
      device_count: opts.deviceCount ?? 1,
      revocable_device_count: revocable,
      revoked_device_count: opts.revokedDeviceCount ?? 0,
      revoke_one_available: revocable > 0,
      revoke_all_available: revocable > 1,
    } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateRevokeDeviceClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: revokeDeviceLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? revokeDeviceSummary(claim) : "撤销设备静止（减少动态）",
  };
}
