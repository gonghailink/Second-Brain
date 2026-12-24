// Cockpit passkey entry core — 通行密钥入口面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 为母舰/驾驶舱主要方式, Token 给
// 公共/开发者用户, 双轨并存、OAuth 优先; 通行密钥默认未开通
// 灰置, 不冒充已可用; 工具级 scope 只读起步, 唯一可签
// mcp:read、白名单五件、其余全挡, 护栏缺一不开). 本核管驾驶舱
// 通行密钥入口面: 恒副路不冒充主路、未开通不冒充可用、计数
// 占位示例数不冒充真数; 私钥永不离开设备、入口面恒不存不显
// 凭证值. Pure logic, no bindings, no credential handling.
// Facade is NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null, purchasable=false
// until Commander acceptance / James pricing. Not deployed.
export const PASSKEY_ENTRY_KIND_IDS = [
  "platform", "cross-device", "security-key",
] as const;
export type PasskeyEntryKindId = (typeof PASSKEY_ENTRY_KIND_IDS)[number];

export const PASSKEY_ENTRY_KIND_LABELS_ZH: Record<PasskeyEntryKindId, string> = {
  "platform": "平台通行密钥",
  "cross-device": "跨设备通行密钥",
  "security-key": "安全密钥",
};

export const PASSKEY_ENTRY_SCOPES = ["mcp:read"] as const;
export const PASSKEY_ENTRY_ACTIVE_KINDS = ["none", ...PASSKEY_ENTRY_KIND_IDS] as const;

export const PASSKEY_ENTRY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  passkey_count_min: 0, passkey_count_max: 999,
  columns_min: 1, columns_max: 3,
} as const;

export interface PasskeyEntryKindEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface PasskeyEntryClaim {
  enabled: boolean;
  primary_method: string;
  method: string;
  available: boolean;
  active_kind: string;
  kinds: PasskeyEntryKindEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_private_key: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  user_verification_required: boolean;
  passkey_count: number;
  active_passkey_count: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface PasskeyEntryVerdict {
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
  "enabled", "primary_method", "method", "available", "active_kind",
  "kinds", "scopes", "whitelist_tool_count", "write_scope_enabled",
  "stores_private_key", "stores_credential_value",
  "shows_credential_value", "user_verification_required",
  "passkey_count", "active_passkey_count", "columns",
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

/** 严格校验通行密钥入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角伪装键/Symbol 幽灵键一律拒,
 *  折叠查重); enabled 严格 boolean; primary_method 恒 oauth、
 *  method 恒 passkey (双轨 OAuth 优先钉死, 通行密钥冒充主路拒);
 *  available 恒严格 false (默认未开通灰置, 声称已可用拒);
 *  active_kind 恒 none (未开通不冒充正在用某类, 未知值同拒);
 *  kinds 恰三类顺序/中文标签钉死, 条目精确键集, badge_count
 *  整数 0..999 且未开通恒 0, locked 严格 boolean 且恒 true
 *  (灰置不冒充开放); scopes 恰 ["mcp:read"] 只读起步 (写
 *  scope 冒充已开拒); whitelist_tool_count 整数 0..5 (白名单
 *  五件封顶); write_scope_enabled/stores_private_key/
 *  stores_credential_value/shows_credential_value 恒严格 false
 *  (写权限未开、私钥不离设备、入口面不存不显凭证值),
 *  user_verification_required 恒严格 true (生物/ PIN 验证不许关);
 *  passkey_count/active_passkey_count 整数 0..999 且未开通恒 0、
 *  active 不超总数 (计数冒充拒), columns 整数 1..3 (字符串数/
 *  NaN/Infinity/boolean/小数冒充拒); facade_ready/accepted/
 *  purchasable 恒严格 false, price 恒 null. Fail-closed. */
export function validatePasskeyEntryClaim(input: unknown): PasskeyEntryVerdict {
  const defects: string[] = [];
  const done = (): PasskeyEntryVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (!isPlainObject(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if ("primary_method" in rec && rec.primary_method !== "oauth") {
    defects.push("primary-method-not-oauth");
  }
  if ("method" in rec && rec.method !== "passkey") {
    defects.push("method-not-passkey");
  }
  if ("available" in rec && rec.available !== false) {
    defects.push("passkey-claimed-available");
  }
  if ("active_kind" in rec && rec.active_kind !== "none") {
    defects.push("active-kind-claimed");
  }
  if ("scopes" in rec) {
    const scopes = rec.scopes;
    if (!Array.isArray(scopes) ||
        scopes.length !== PASSKEY_ENTRY_SCOPES.length ||
        scopes.some((s, i) => s !== PASSKEY_ENTRY_SCOPES[i])) {
      defects.push("scopes-not-read-only");
    }
  }
  if ("whitelist_tool_count" in rec && !isIntIn(
    rec.whitelist_tool_count,
    PASSKEY_ENTRY_LIMITS.whitelist_tool_count_min,
    PASSKEY_ENTRY_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if ("write_scope_enabled" in rec && rec.write_scope_enabled !== false) {
    defects.push("write-scope-claimed-enabled");
  }
  if ("stores_private_key" in rec && rec.stores_private_key !== false) {
    defects.push("private-key-claimed-stored");
  }
  if ("stores_credential_value" in rec &&
      rec.stores_credential_value !== false) {
    defects.push("credential-value-claimed-stored");
  }
  if ("shows_credential_value" in rec &&
      rec.shows_credential_value !== false) {
    defects.push("credential-value-claimed-shown");
  }
  if ("user_verification_required" in rec &&
      rec.user_verification_required !== true) {
    defects.push("user-verification-not-required");
  }
  const countOk = "passkey_count" in rec && isIntIn(
    rec.passkey_count, PASSKEY_ENTRY_LIMITS.passkey_count_min,
    PASSKEY_ENTRY_LIMITS.passkey_count_max);
  if ("passkey_count" in rec && !countOk) {
    defects.push("passkey-count-out-of-range");
  }
  if (countOk && rec.passkey_count !== 0) {
    defects.push("passkey-count-claimed-unopened");
  }
  const activeCountOk = "active_passkey_count" in rec && isIntIn(
    rec.active_passkey_count, PASSKEY_ENTRY_LIMITS.passkey_count_min,
    PASSKEY_ENTRY_LIMITS.passkey_count_max);
  if ("active_passkey_count" in rec && !activeCountOk) {
    defects.push("active-passkey-count-out-of-range");
  }
  if (activeCountOk && rec.active_passkey_count !== 0) {
    defects.push("active-passkey-count-claimed-unopened");
  }
  if (countOk && activeCountOk &&
      (rec.active_passkey_count as number) > (rec.passkey_count as number)) {
    defects.push("active-passkey-count-exceeds-passkey-count");
  }
  if ("columns" in rec && !isIntIn(
    rec.columns, PASSKEY_ENTRY_LIMITS.columns_min,
    PASSKEY_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("kinds" in rec) {
    const kinds = rec.kinds;
    if (!Array.isArray(kinds) ||
        kinds.length !== PASSKEY_ENTRY_KIND_IDS.length) {
      defects.push("kinds-not-three");
    } else {
      kinds.forEach((entry, i) => {
        const wantId = PASSKEY_ENTRY_KIND_IDS[i];
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        checkKeys(entry, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in entry && entry.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in entry &&
            entry.label_zh !== PASSKEY_ENTRY_KIND_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in entry && !isIntIn(
          entry.badge_count, PASSKEY_ENTRY_LIMITS.badge_count_min,
          PASSKEY_ENTRY_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        } else if ("badge_count" in entry && entry.badge_count !== 0) {
          defects.push(`badge-count-claimed-unopened:${i}`);
        }
        if ("locked" in entry && typeof entry.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        } else if ("locked" in entry && entry.locked !== true) {
          defects.push(`kind-claimed-unlocked:${i}`);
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

/** 当前默认声明: OAuth 主路、通行密钥副路未开通灰置、无当前
 *  类、三类全灰锁无徽章、计数恒 0 占位 (示例数不冒充真数)、
 *  只读 scope、白名单五件、写关、私钥不离设备、不存不显凭证
 *  值、用户验证必开、一列. */
export function currentPasskeyEntryClaim(): PasskeyEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    method: "passkey",
    available: false,
    active_kind: "none",
    kinds: PASSKEY_ENTRY_KIND_IDS.map((id) => ({
      id,
      label_zh: PASSKEY_ENTRY_KIND_LABELS_ZH[id],
      badge_count: 0,
      locked: true,
    })),
    scopes: [...PASSKEY_ENTRY_SCOPES],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_private_key: false,
    stores_credential_value: false,
    shows_credential_value: false,
    user_verification_required: true,
    passkey_count: 0,
    active_passkey_count: 0,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 入口布局: 合法且 enabled 时按列切分通行密钥类 id 行 (灰锁
 *  类保留展示不藏); 不合法/disabled 返回空数组 fail-closed. */
export function passkeyEntryLayout(claim: unknown): string[][] {
  if (!validatePasskeyEntryClaim(claim).ok) return [];
  const c = claim as PasskeyEntryClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.kinds.length; i += c.columns) {
    rows.push(c.kinds.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 入口摘要: 合法且 enabled 才出串, 非法/disabled 空串.
 *  摘要恒明标未开通灰置, 不带凭证值. */
export function passkeyEntrySummary(claim: unknown): string {
  if (!validatePasskeyEntryClaim(claim).ok) return "";
  const c = claim as PasskeyEntryClaim;
  if (!c.enabled) return "";
  return `通行密钥 · 未开通灰置 · OAuth主路 · 只读${c.scopes[0]}` +
    ` · 白名单${c.whitelist_tool_count}件 · 暂无通行密钥`;
}

/** 规划通行密钥入口: opts 精确键集严格校验 (camelCase 合法、
 *  同形字键仍挡), reducedMotion 关面. 非法返回 ok=false +
 *  reason, 不抛错, price 恒 null, purchasable 恒 false.
 *  activeKind 规划到任一类都会被未开通闸拒, 不解锁. */
export function planCockpitPasskeyEntry(opts: {
  activeKind?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (!isPlainObject(opts)) return fail("opts-not-object");
  const allowed = new Set(["activeKind", "columns", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: PasskeyEntryClaim = {
    ...currentPasskeyEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeKind !== undefined
      ? { active_kind: opts.activeKind } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validatePasskeyEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: passkeyEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? passkeyEntrySummary(claim)
      : "通行密钥入口静止（减少动态）",
  };
}
