// Cockpit auth entry core — 鉴权入口 + 严格校验 (James
// 2026-12-15 鉴权方向: OAuth 为母舰/驾驶舱主要方式, Token
// 鉴权给公共/开发者用户, 双轨并存、OAuth 优先; 工具级 scope
// 只读起步, 唯一可签 mcp:read、白名单五件、其余全挡, 护栏
// 缺一不开; 凭证值永不进聊天/文件/日志). Pure logic, no
// bindings. Facade is NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null, purchasable=
// false until Commander acceptance. Not deployed, no real auth.
export const AUTH_METHOD_IDS = ["oauth", "token", "passkey"] as const;
export type AuthMethodId = (typeof AUTH_METHOD_IDS)[number];

export const AUTH_METHOD_LABELS_ZH: Record<AuthMethodId, string> = {
  "oauth": "OAuth登录",
  "token": "令牌登录",
  "passkey": "通行密钥",
};

export const AUTH_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  session_days_min: 1, session_days_max: 90,
  columns_min: 1, columns_max: 3,
} as const;

/** 只读起步唯一可签 scope, 写权限冒充拒. */
export const AUTH_READONLY_SCOPE = "mcp:read";

export interface AuthMethodEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AuthEntryClaim {
  enabled: boolean;
  primary_method: string;
  methods: AuthMethodEntry[];
  scope: string;
  write_scope: boolean;
  credential_in_chat: boolean;
  show_register: boolean;
  remember_me: boolean;
  session_days: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface AuthEntryVerdict {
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
  "enabled", "primary_method", "methods", "scope", "write_scope",
  "credential_in_chat", "show_register", "remember_me",
  "session_days", "columns",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "available", "badge_count",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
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

/** 严格校验鉴权入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/
 *  show_register/remember_me 严格 boolean; primary_method 恒
 *  "oauth" (OAuth 优先, 令牌冒充主入口拒); methods 恰三项顺序/
 *  中文标签钉死, available 严格 boolean 且 OAuth 恒可用 (主入口
 *  关着冒充能登录拒), badge_count 整数 0..999; scope 恒
 *  "mcp:read" 只读起步, write_scope 恒严格 false (写权限冒充
 *  拒); credential_in_chat 恒严格 false (凭证值永不进聊天);
 *  session_days 整数 1..90, 不记住我时恒 1 天 (长会话冒充拒);
 *  columns 整数 1..3; 字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price 恒
 *  null. Fail-closed, 不抛错. */
export function validateAuthEntryClaim(input: unknown): AuthEntryVerdict {
  const defects: string[] = [];
  const done = (): AuthEntryVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "show_register", "remember_me"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("primary_method" in rec && rec.primary_method !== "oauth") {
    defects.push("primary-method-not-oauth");
  }
  if ("scope" in rec && rec.scope !== AUTH_READONLY_SCOPE) {
    defects.push("scope-not-readonly");
  }
  if ("write_scope" in rec && rec.write_scope !== false) {
    defects.push("write-scope-claimed");
  }
  if ("credential_in_chat" in rec && rec.credential_in_chat !== false) {
    defects.push("credential-in-chat-claimed");
  }
  let sessionOk = false;
  if ("session_days" in rec) {
    const v = rec.session_days;
    sessionOk = isFiniteNumber(v) && Number.isInteger(v) &&
      v >= AUTH_ENTRY_LIMITS.session_days_min &&
      v <= AUTH_ENTRY_LIMITS.session_days_max;
    if (!sessionOk) defects.push("session-days-out-of-range");
  }
  if (sessionOk && rec.remember_me === false &&
      (rec.session_days as number) > 1) {
    defects.push("long-session-without-remember");
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < AUTH_ENTRY_LIMITS.columns_min ||
        v > AUTH_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("methods" in rec) {
    const methods = rec.methods;
    if (!Array.isArray(methods) ||
        methods.length !== AUTH_METHOD_IDS.length) {
      defects.push("methods-not-three");
    } else {
      methods.forEach((entry, i) => {
        const wantId = AUTH_METHOD_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== AUTH_METHOD_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "oauth" && e.available === false) {
          defects.push("oauth-entry-unavailable");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < AUTH_ENTRY_LIMITS.badge_count_min ||
              v > AUTH_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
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

/** 当前默认声明: OAuth 主入口可用、令牌可用 (公共/开发者)、
 *  通行密钥未开通灰置, 只读 scope, 注册入口开, 记住我关、
 *  会话 1 天, 一列. 示例数字不冒充真数, badge 恒 0 起. */
export function currentAuthEntryClaim(): AuthEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    methods: AUTH_METHOD_IDS.map((id) => ({
      id,
      label_zh: AUTH_METHOD_LABELS_ZH[id],
      available: id !== "passkey",
      badge_count: 0,
    })),
    scope: AUTH_READONLY_SCOPE,
    write_scope: false,
    credential_in_chat: false,
    show_register: true,
    remember_me: false,
    session_days: 1,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 鉴权入口布局: 合法且 enabled 时按列切分可用方式 id 行
 *  (未开通方式不冒充可点); 不合法/disabled 返回空数组. */
export function authEntryLayout(claim: unknown): string[][] {
  if (!validateAuthEntryClaim(claim).ok) return [];
  const c = claim as AuthEntryClaim;
  if (!c.enabled) return [];
  const usable = c.methods.filter((m) => m.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 鉴权入口摘要: 合法启用才出主入口/scope 串, 非法/disabled 空串. */
export function authEntrySummary(claim: unknown): string {
  if (!validateAuthEntryClaim(claim).ok) return "";
  const c = claim as AuthEntryClaim;
  if (!c.enabled) return "";
  return `鉴权入口 · ${AUTH_METHOD_LABELS_ZH.oauth}优先 · ` +
    `${c.scope}只读` + (c.show_register ? " · 可注册" : "");
}

/** 规划鉴权入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAuthEntry(opts: {
  showRegister?: boolean; rememberMe?: boolean;
  sessionDays?: number; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "showRegister", "rememberMe", "sessionDays", "columns",
    "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["showRegister", "rememberMe", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AuthEntryClaim = {
    ...currentAuthEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.showRegister !== undefined
      ? { show_register: opts.showRegister } : {}),
    ...(opts.rememberMe !== undefined
      ? { remember_me: opts.rememberMe } : {}),
    ...(opts.sessionDays !== undefined
      ? { session_days: opts.sessionDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAuthEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: authEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? authEntrySummary(claim)
      : "鉴权入口静止（减少动态）",
  };
}
