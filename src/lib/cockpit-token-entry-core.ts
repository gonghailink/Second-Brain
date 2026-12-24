// Cockpit token entry core — 令牌入口面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 为母舰/驾驶舱主要方式, Token 给
// 公共/开发者用户, 双轨并存、OAuth 优先; 工具级 scope 只读
// 起步, 唯一可签 mcp:read、白名单五件、其余全挡, 护栏缺一
// 不开; 密钥只因真故轮换、不按日历轮换). 本核管驾驶舱令牌
// 入口面: Token 恒副路不冒充主路、计数占位示例数不冒充真数;
// 凭证值永不进聊天/文件/日志, 入口面恒不存不显凭证值、只许
// 脱敏预览. Pure logic, no bindings, no credential handling.
// Facade is NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null, purchasable=false
// until Commander acceptance / James pricing. Not deployed.
export const TOKEN_ENTRY_KIND_IDS = [
  "personal-access", "developer-api",
] as const;
export type TokenEntryKindId = (typeof TOKEN_ENTRY_KIND_IDS)[number];

export const TOKEN_ENTRY_KIND_LABELS_ZH: Record<TokenEntryKindId, string> = {
  "personal-access": "个人访问令牌",
  "developer-api": "开发者接口令牌",
};

export const TOKEN_ENTRY_SCOPES = ["mcp:read"] as const;
export const TOKEN_ENTRY_AUDIENCES = ["public", "developer"] as const;

export const TOKEN_ENTRY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  token_count_min: 0, token_count_max: 999,
  expiry_days_min: 1, expiry_days_max: 365,
  columns_min: 1, columns_max: 2,
} as const;

export interface TokenEntryKindEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface TokenEntryClaim {
  enabled: boolean;
  primary_method: string;
  method: string;
  audience: string;
  active_kind: string;
  kinds: TokenEntryKindEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  masked_preview: boolean;
  token_count: number;
  active_token_count: number;
  expiry_days: number;
  rotation_mode: string;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface TokenEntryVerdict {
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
  "enabled", "primary_method", "method", "audience", "active_kind",
  "kinds", "scopes", "whitelist_tool_count", "write_scope_enabled",
  "stores_credential_value", "shows_credential_value", "masked_preview",
  "token_count", "active_token_count", "expiry_days", "rotation_mode",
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

/** 严格校验令牌入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键/Symbol 幽灵键一律拒, 折叠查重);
 *  enabled 严格 boolean; primary_method 恒 oauth、method 恒 token
 *  (双轨 OAuth 优先钉死, Token 冒充主路拒); audience 公共/开发者
 *  两值白名单大小写敏感; active_kind 两类白名单且不得为锁定类;
 *  kinds 恰两类顺序/中文标签钉死, 条目精确键集, badge_count
 *  整数 0..999, locked 严格 boolean; scopes 恰 ["mcp:read"]
 *  只读起步 (写 scope 冒充已开拒); whitelist_tool_count 整数
 *  0..5 (白名单五件封顶, 超报拒); write_scope_enabled/
 *  stores_credential_value/shows_credential_value 恒严格 false
 *  (写权限未开、入口面不存不显凭证值), masked_preview 恒严格
 *  true (只许脱敏预览); token_count/active_token_count 整数
 *  0..999 且 active 不超 token (计数冒充拒), expiry_days 整数
 *  1..365, columns 整数 1..2 (字符串数/NaN/Infinity/boolean/
 *  小数冒充拒); rotation_mode 恒 on-cause-only (只因真故轮换,
 *  按日历轮换冒充拒); facade_ready/accepted/purchasable 恒
 *  严格 false, price 恒 null. Fail-closed, 不抛错. */
export function validateTokenEntryClaim(input: unknown): TokenEntryVerdict {
  const defects: string[] = [];
  const done = (): TokenEntryVerdict => ({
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
  if ("method" in rec && rec.method !== "token") {
    defects.push("method-not-token");
  }
  if ("audience" in rec &&
      !(TOKEN_ENTRY_AUDIENCES as readonly string[]).includes(
        rec.audience as string)) {
    defects.push("audience-not-allowed");
  }
  const activeKindOk = "active_kind" in rec &&
    (TOKEN_ENTRY_KIND_IDS as readonly string[]).includes(
      rec.active_kind as string);
  if ("active_kind" in rec && !activeKindOk) {
    defects.push("active-kind-not-allowed");
  }
  if ("scopes" in rec) {
    const scopes = rec.scopes;
    if (!Array.isArray(scopes) ||
        scopes.length !== TOKEN_ENTRY_SCOPES.length ||
        scopes.some((s, i) => s !== TOKEN_ENTRY_SCOPES[i])) {
      defects.push("scopes-not-read-only");
    }
  }
  if ("whitelist_tool_count" in rec && !isIntIn(
    rec.whitelist_tool_count,
    TOKEN_ENTRY_LIMITS.whitelist_tool_count_min,
    TOKEN_ENTRY_LIMITS.whitelist_tool_count_max)) {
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
  if ("masked_preview" in rec && rec.masked_preview !== true) {
    defects.push("masked-preview-not-required");
  }
  const tokenCountOk = "token_count" in rec && isIntIn(
    rec.token_count, TOKEN_ENTRY_LIMITS.token_count_min,
    TOKEN_ENTRY_LIMITS.token_count_max);
  if ("token_count" in rec && !tokenCountOk) {
    defects.push("token-count-out-of-range");
  }
  const activeCountOk = "active_token_count" in rec && isIntIn(
    rec.active_token_count, TOKEN_ENTRY_LIMITS.token_count_min,
    TOKEN_ENTRY_LIMITS.token_count_max);
  if ("active_token_count" in rec && !activeCountOk) {
    defects.push("active-token-count-out-of-range");
  }
  if (tokenCountOk && activeCountOk &&
      (rec.active_token_count as number) > (rec.token_count as number)) {
    defects.push("active-token-count-exceeds-token-count");
  }
  if ("expiry_days" in rec && !isIntIn(
    rec.expiry_days, TOKEN_ENTRY_LIMITS.expiry_days_min,
    TOKEN_ENTRY_LIMITS.expiry_days_max)) {
    defects.push("expiry-days-out-of-range");
  }
  if ("rotation_mode" in rec && rec.rotation_mode !== "on-cause-only") {
    defects.push("rotation-mode-not-on-cause-only");
  }
  if ("columns" in rec && !isIntIn(
    rec.columns, TOKEN_ENTRY_LIMITS.columns_min,
    TOKEN_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("kinds" in rec) {
    const kinds = rec.kinds;
    if (!Array.isArray(kinds) ||
        kinds.length !== TOKEN_ENTRY_KIND_IDS.length) {
      defects.push("kinds-not-two");
    } else {
      kinds.forEach((entry, i) => {
        const wantId = TOKEN_ENTRY_KIND_IDS[i];
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        checkKeys(entry, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in entry && entry.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in entry &&
            entry.label_zh !== TOKEN_ENTRY_KIND_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in entry && !isIntIn(
          entry.badge_count, TOKEN_ENTRY_LIMITS.badge_count_min,
          TOKEN_ENTRY_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in entry && typeof entry.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (activeKindOk && rec.active_kind === wantId &&
            entry.locked === true) {
          defects.push("active-kind-locked");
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

/** 当前默认声明: OAuth 主路、Token 副路面向开发者、个人访问
 *  令牌当前类、无徽章无令牌占位 (示例数不冒充真数)、只读
 *  scope、白名单五件、写关、不存不显凭证值只脱敏预览、有效期
 *  90 天、只因真故轮换、一列. */
export function currentTokenEntryClaim(): TokenEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    method: "token",
    audience: "developer",
    active_kind: "personal-access",
    kinds: TOKEN_ENTRY_KIND_IDS.map((id) => ({
      id,
      label_zh: TOKEN_ENTRY_KIND_LABELS_ZH[id],
      badge_count: 0,
      locked: false,
    })),
    scopes: [...TOKEN_ENTRY_SCOPES],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_credential_value: false,
    shows_credential_value: false,
    masked_preview: true,
    token_count: 0,
    active_token_count: 0,
    expiry_days: 90,
    rotation_mode: "on-cause-only",
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 入口布局: 合法且 enabled 时按列切分令牌类 id 行; 不合法/
 *  disabled 返回空数组 fail-closed. */
export function tokenEntryLayout(claim: unknown): string[][] {
  if (!validateTokenEntryClaim(claim).ok) return [];
  const c = claim as TokenEntryClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.kinds.length; i += c.columns) {
    rows.push(c.kinds.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 入口摘要: 合法且 enabled 才出串, 非法/disabled 空串.
 *  摘要恒不带凭证值, 无令牌明标暂无. */
export function tokenEntrySummary(claim: unknown): string {
  if (!validateTokenEntryClaim(claim).ok) return "";
  const c = claim as TokenEntryClaim;
  if (!c.enabled) return "";
  const label =
    TOKEN_ENTRY_KIND_LABELS_ZH[c.active_kind as TokenEntryKindId];
  const counts = c.token_count === 0
    ? "暂无令牌"
    : `令牌${c.active_token_count}/${c.token_count}有效`;
  return `令牌入口 · 当前${label} · 只读${c.scopes[0]}` +
    ` · 白名单${c.whitelist_tool_count}件 · ${counts}`;
}

/** 规划令牌入口: opts 精确键集严格校验 (camelCase 合法、
 *  同形字键仍挡), reducedMotion 关面. 非法返回 ok=false +
 *  reason, 不抛错, price 恒 null, purchasable 恒 false. */
export function planCockpitTokenEntry(opts: {
  audience?: string; activeKind?: string; expiryDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (!isPlainObject(opts)) return fail("opts-not-object");
  const allowed = new Set([
    "audience", "activeKind", "expiryDays", "columns", "reducedMotion",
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
  const claim: TokenEntryClaim = {
    ...currentTokenEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.audience !== undefined ? { audience: opts.audience } : {}),
    ...(opts.activeKind !== undefined
      ? { active_kind: opts.activeKind } : {}),
    ...(opts.expiryDays !== undefined
      ? { expiry_days: opts.expiryDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateTokenEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: tokenEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? tokenEntrySummary(claim)
      : "令牌入口静止（减少动态）",
  };
}
