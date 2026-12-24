// Cockpit OAuth entry core — 登录入口面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 为母舰/驾驶舱主要方式, Token 给
// 公共/开发者用户, 双轨并存、OAuth 优先; 工具级 scope 只读
// 起步, 唯一可签 mcp:read、白名单五件、其余全挡, 护栏缺一
// 不开; Gemini 只能标准 OAuth 在其 APP 内接 MCP). 本核管驾驶舱
// 登录入口面: OAuth/Token 双入口、白名单计数占位, 示例数不
// 冒充真数; 凭证值永不进聊天/文件/日志, 入口面恒不存凭证值.
// Pure logic, no bindings, no credential handling.
// Facade is NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null, purchasable=false
// until Commander acceptance / James pricing. Not deployed.
export const OAUTH_ENTRY_METHOD_IDS = ["oauth", "token"] as const;
export type OauthEntryMethodId = (typeof OAUTH_ENTRY_METHOD_IDS)[number];

export const OAUTH_ENTRY_METHOD_LABELS_ZH: Record<OauthEntryMethodId, string> = {
  "oauth": "账号授权登录",
  "token": "开发者令牌",
};

export const OAUTH_ENTRY_SCOPES = ["mcp:read"] as const;

export const OAUTH_ENTRY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  session_ttl_minutes_min: 5, session_ttl_minutes_max: 1440,
  columns_min: 1, columns_max: 2,
} as const;

export interface OauthEntryMethodEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface OauthEntryClaim {
  enabled: boolean;
  primary_method: string;
  secondary_method: string;
  active_method: string;
  methods: OauthEntryMethodEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  pkce_required: boolean;
  session_ttl_minutes: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface OauthEntryVerdict {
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
  "enabled", "primary_method", "secondary_method", "active_method",
  "methods", "scopes", "whitelist_tool_count", "write_scope_enabled",
  "stores_credential_value", "pkce_required", "session_ttl_minutes",
  "columns", "facade_ready", "accepted", "purchasable", "price",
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

/** 严格校验 OAuth 入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键/Symbol 幽灵键一律拒, 折叠查重);
 *  enabled 严格 boolean; primary_method 恒 oauth、secondary_method
 *  恒 token (双轨 OAuth 优先钉死, Token 冒充主路拒); active_method
 *  双入口白名单大小写敏感且不得为锁定入口; methods 恰两入口顺序/
 *  中文标签钉死, 条目精确键集, badge_count 整数 0..999, locked
 *  严格 boolean, OAuth 入口恒未锁定 (主路锁住冒充可用拒); scopes
 *  恰 ["mcp:read"] 只读起步 (写 scope 冒充已开拒);
 *  whitelist_tool_count 整数 0..5 (白名单五件封顶, 超报拒);
 *  write_scope_enabled/stores_credential_value 恒严格 false
 *  (写权限未开、入口面不存凭证值); pkce_required 恒严格 true
 *  (标准 OAuth 护栏缺一不开); session_ttl_minutes 整数 5..1440,
 *  columns 整数 1..2 (字符串数/NaN/Infinity/boolean/小数冒充拒);
 *  facade_ready/accepted/purchasable 恒严格 false, price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateOauthEntryClaim(input: unknown): OauthEntryVerdict {
  const defects: string[] = [];
  const done = (): OauthEntryVerdict => ({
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
  if ("secondary_method" in rec && rec.secondary_method !== "token") {
    defects.push("secondary-method-not-token");
  }
  const activeMethodOk = "active_method" in rec &&
    (OAUTH_ENTRY_METHOD_IDS as readonly string[]).includes(
      rec.active_method as string);
  if ("active_method" in rec && !activeMethodOk) {
    defects.push("active-method-not-allowed");
  }
  if ("scopes" in rec) {
    const scopes = rec.scopes;
    if (!Array.isArray(scopes) ||
        scopes.length !== OAUTH_ENTRY_SCOPES.length ||
        scopes.some((s, i) => s !== OAUTH_ENTRY_SCOPES[i])) {
      defects.push("scopes-not-read-only");
    }
  }
  if ("whitelist_tool_count" in rec && !isIntIn(
    rec.whitelist_tool_count,
    OAUTH_ENTRY_LIMITS.whitelist_tool_count_min,
    OAUTH_ENTRY_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if ("write_scope_enabled" in rec && rec.write_scope_enabled !== false) {
    defects.push("write-scope-claimed-enabled");
  }
  if ("stores_credential_value" in rec &&
      rec.stores_credential_value !== false) {
    defects.push("credential-value-claimed-stored");
  }
  if ("pkce_required" in rec && rec.pkce_required !== true) {
    defects.push("pkce-not-required");
  }
  if ("session_ttl_minutes" in rec && !isIntIn(
    rec.session_ttl_minutes,
    OAUTH_ENTRY_LIMITS.session_ttl_minutes_min,
    OAUTH_ENTRY_LIMITS.session_ttl_minutes_max)) {
    defects.push("session-ttl-out-of-range");
  }
  if ("columns" in rec && !isIntIn(
    rec.columns, OAUTH_ENTRY_LIMITS.columns_min,
    OAUTH_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("methods" in rec) {
    const methods = rec.methods;
    if (!Array.isArray(methods) ||
        methods.length !== OAUTH_ENTRY_METHOD_IDS.length) {
      defects.push("methods-not-two");
    } else {
      methods.forEach((entry, i) => {
        const wantId = OAUTH_ENTRY_METHOD_IDS[i];
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        checkKeys(entry, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in entry && entry.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in entry &&
            entry.label_zh !== OAUTH_ENTRY_METHOD_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in entry && !isIntIn(
          entry.badge_count, OAUTH_ENTRY_LIMITS.badge_count_min,
          OAUTH_ENTRY_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in entry && typeof entry.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "oauth" && entry.locked === true) {
          defects.push("oauth-entry-locked");
        }
        if (activeMethodOk && rec.active_method === wantId &&
            entry.locked === true) {
          defects.push("active-method-locked");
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

/** 当前默认声明: OAuth 主路当前入口、Token 副路未锁定、无徽章
 *  占位 (示例数不冒充真数)、只读 scope、白名单五件、写关、
 *  不存凭证值、PKCE 必开、会话 60 分钟、一列. */
export function currentOauthEntryClaim(): OauthEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    secondary_method: "token",
    active_method: "oauth",
    methods: OAUTH_ENTRY_METHOD_IDS.map((id) => ({
      id,
      label_zh: OAUTH_ENTRY_METHOD_LABELS_ZH[id],
      badge_count: 0,
      locked: false,
    })),
    scopes: [...OAUTH_ENTRY_SCOPES],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_credential_value: false,
    pkce_required: true,
    session_ttl_minutes: 60,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 入口布局: 合法且 enabled 时按列切分入口 id 行; 不合法/
 *  disabled 返回空数组 fail-closed. */
export function oauthEntryLayout(claim: unknown): string[][] {
  if (!validateOauthEntryClaim(claim).ok) return [];
  const c = claim as OauthEntryClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.methods.length; i += c.columns) {
    rows.push(c.methods.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 入口摘要: 合法且 enabled 才出串, 非法/disabled 空串. */
export function oauthEntrySummary(claim: unknown): string {
  if (!validateOauthEntryClaim(claim).ok) return "";
  const c = claim as OauthEntryClaim;
  if (!c.enabled) return "";
  const label =
    OAUTH_ENTRY_METHOD_LABELS_ZH[c.active_method as OauthEntryMethodId];
  return `登录入口 · 当前${label} · 只读${c.scopes[0]}` +
    ` · 白名单${c.whitelist_tool_count}件`;
}

/** 规划 OAuth 入口: opts 精确键集严格校验 (camelCase 合法、
 *  同形字键仍挡), reducedMotion 关面. 非法返回 ok=false +
 *  reason, 不抛错, price 恒 null, purchasable 恒 false. */
export function planCockpitOauthEntry(opts: {
  activeMethod?: string; sessionTtlMinutes?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (!isPlainObject(opts)) return fail("opts-not-object");
  const allowed = new Set([
    "activeMethod", "sessionTtlMinutes", "columns", "reducedMotion",
  ]);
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
  const claim: OauthEntryClaim = {
    ...currentOauthEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeMethod !== undefined
      ? { active_method: opts.activeMethod } : {}),
    ...(opts.sessionTtlMinutes !== undefined
      ? { session_ttl_minutes: opts.sessionTtlMinutes } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateOauthEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: oauthEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? oauthEntrySummary(claim)
      : "登录入口静止（减少动态）",
  };
}
