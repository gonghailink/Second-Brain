// Cockpit session entry core — 会话入口面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 为母舰/驾驶舱主要方式, Token 给
// 公共/开发者用户, 双轨并存、OAuth 优先; 工具级 scope 只读
// 起步, 唯一可签 mcp:read、白名单五件、其余全挡, 护栏缺一
// 不开; 凭证值永不进聊天/文件/日志, 入口面恒不存不显).
// 本核管驾驶舱会话入口面: 当前会话/登录设备/会话历史/退出
// 全部四节, 未登录占位不冒充已登录, 示例计数不冒充真数,
// 记住我与会话时长对版, 空闲超时不超会话总时长. Pure logic,
// no bindings, no credential handling. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until Commander
// acceptance / James pricing. Not deployed.
export const SESSION_ENTRY_SECTION_IDS = [
  "current-session", "login-devices", "session-history", "revoke-all",
] as const;
export type SessionEntrySectionId =
  (typeof SESSION_ENTRY_SECTION_IDS)[number];

export const SESSION_ENTRY_SECTION_LABELS_ZH:
  Record<SessionEntrySectionId, string> = {
  "current-session": "当前会话",
  "login-devices": "登录设备",
  "session-history": "会话历史",
  "revoke-all": "退出全部",
};

export const SESSION_ENTRY_SCOPES = ["mcp:read"] as const;

export const SESSION_ENTRY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  session_count_min: 0, session_count_max: 999,
  session_ttl_minutes_min: 5,
  session_ttl_minutes_max_remembered: 43200,
  session_ttl_minutes_max_unremembered: 1440,
  idle_timeout_minutes_min: 5, idle_timeout_minutes_max: 43200,
  columns_min: 1, columns_max: 4,
} as const;

export interface SessionEntrySectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface SessionEntryClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  active_section: string;
  sections: SessionEntrySectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  remember_me: boolean;
  session_ttl_minutes: number;
  idle_timeout_minutes: number;
  session_count: number;
  active_session_count: number;
  device_count: number;
  revoke_all_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface SessionEntryVerdict {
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
  "enabled", "primary_method", "signed_in", "active_section",
  "sections", "scopes", "whitelist_tool_count",
  "write_scope_enabled", "stores_credential_value",
  "shows_credential_value", "remember_me", "session_ttl_minutes",
  "idle_timeout_minutes", "session_count", "active_session_count",
  "device_count", "revoke_all_available", "columns",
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

/** 严格校验会话入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键/Symbol 幽灵键一律拒, 折叠
 *  查重); enabled/signed_in/remember_me/revoke_all_available
 *  严格 boolean; primary_method 恒 oauth (双轨 OAuth 优先钉死,
 *  Token 冒充主路拒); active_section 四节白名单大小写敏感且
 *  不得为锁定节 (锁着的节不冒充正在用), 未登录恒 current-
 *  session; sections 恰四节顺序/中文标签钉死, 条目精确键集,
 *  badge_count 整数 0..999, locked 严格 boolean, 当前会话恒
 *  未锁定; scopes 恰 ["mcp:read"] 只读起步 (写 scope 冒充已
 *  开拒); whitelist_tool_count 整数 0..5 (白名单五件封顶);
 *  write_scope_enabled/stores_credential_value/
 *  shows_credential_value 恒严格 false (写权限未开、入口面不存
 *  不显凭证值); session_ttl_minutes 整数 5..43200, 不记住我
 *  恒 ≤1440 (长会话冒充拒); idle_timeout_minutes 整数
 *  5..43200 且恒不超 session_ttl_minutes; session_count/
 *  active_session_count/device_count 整数 0..999, active 不超
 *  总数、设备不超会话总数, 未登录三计数恒 0 且退出全部恒不可
 *  用 (访客不冒充已登录), 已登录恒至少一个活跃会话一个设备;
 *  columns 整数 1..4 (字符串数/NaN/Infinity/boolean/小数冒充
 *  拒); facade_ready/accepted/purchasable 恒严格 false, price
 *  恒 null. Fail-closed, 不抛错. */
export function validateSessionEntryClaim(
  input: unknown,
): SessionEntryVerdict {
  const defects: string[] = [];
  const done = (): SessionEntryVerdict => ({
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
  for (const k of ["enabled", "signed_in", "remember_me",
    "revoke_all_available"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("primary_method" in rec && rec.primary_method !== "oauth") {
    defects.push("primary-method-not-oauth");
  }
  const activeOk = "active_section" in rec &&
    (SESSION_ENTRY_SECTION_IDS as readonly string[])
      .includes(rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-unknown");
  }
  if (activeOk && rec.signed_in === false &&
      rec.active_section !== "current-session") {
    defects.push("guest-active-section-claimed");
  }
  if ("scopes" in rec) {
    const scopes = rec.scopes;
    if (!Array.isArray(scopes) ||
        scopes.length !== SESSION_ENTRY_SCOPES.length ||
        scopes.some((s, i) => s !== SESSION_ENTRY_SCOPES[i])) {
      defects.push("scopes-not-read-only");
    }
  }
  if ("whitelist_tool_count" in rec && !isIntIn(
    rec.whitelist_tool_count,
    SESSION_ENTRY_LIMITS.whitelist_tool_count_min,
    SESSION_ENTRY_LIMITS.whitelist_tool_count_max)) {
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
  const ttlOk = "session_ttl_minutes" in rec && isIntIn(
    rec.session_ttl_minutes,
    SESSION_ENTRY_LIMITS.session_ttl_minutes_min,
    SESSION_ENTRY_LIMITS.session_ttl_minutes_max_remembered);
  if ("session_ttl_minutes" in rec && !ttlOk) {
    defects.push("session-ttl-out-of-range");
  }
  if (ttlOk && rec.remember_me === false &&
      (rec.session_ttl_minutes as number) >
        SESSION_ENTRY_LIMITS.session_ttl_minutes_max_unremembered) {
    defects.push("unremembered-long-session-claimed");
  }
  const idleOk = "idle_timeout_minutes" in rec && isIntIn(
    rec.idle_timeout_minutes,
    SESSION_ENTRY_LIMITS.idle_timeout_minutes_min,
    SESSION_ENTRY_LIMITS.idle_timeout_minutes_max);
  if ("idle_timeout_minutes" in rec && !idleOk) {
    defects.push("idle-timeout-out-of-range");
  }
  if (ttlOk && idleOk &&
      (rec.idle_timeout_minutes as number) >
        (rec.session_ttl_minutes as number)) {
    defects.push("idle-timeout-exceeds-session-ttl");
  }
  const countFields = ["session_count", "active_session_count",
    "device_count"] as const;
  const countOk: Record<string, boolean> = {};
  for (const k of countFields) {
    countOk[k] = k in rec && isIntIn(
      rec[k], SESSION_ENTRY_LIMITS.session_count_min,
      SESSION_ENTRY_LIMITS.session_count_max);
    if (k in rec && !countOk[k]) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (countOk.session_count && countOk.active_session_count &&
      (rec.active_session_count as number) >
        (rec.session_count as number)) {
    defects.push("active-session-count-exceeds-session-count");
  }
  if (countOk.session_count && countOk.device_count &&
      (rec.device_count as number) > (rec.session_count as number)) {
    defects.push("device-count-exceeds-session-count");
  }
  if (rec.signed_in === false) {
    for (const k of countFields) {
      if (countOk[k] && rec[k] !== 0) {
        defects.push(`guest-${k.replaceAll("_", "-")}-claimed`);
      }
    }
    if (rec.revoke_all_available === true) {
      defects.push("guest-revoke-all-claimed");
    }
  }
  if (rec.signed_in === true) {
    if (countOk.active_session_count &&
        rec.active_session_count === 0) {
      defects.push("signed-in-without-active-session");
    }
    if (countOk.device_count && rec.device_count === 0) {
      defects.push("signed-in-without-device");
    }
  }
  if ("columns" in rec && !isIntIn(
    rec.columns, SESSION_ENTRY_LIMITS.columns_min,
    SESSION_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== SESSION_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = SESSION_ENTRY_SECTION_IDS[i];
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        checkKeys(entry, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in entry && entry.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in entry &&
            entry.label_zh !== SESSION_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in entry && !isIntIn(
          entry.badge_count, SESSION_ENTRY_LIMITS.badge_count_min,
          SESSION_ENTRY_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in entry && typeof entry.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (i === 0 && entry.locked === true) {
          defects.push("current-session-claimed-locked");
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
  return done();
}

/** 当前默认声明: OAuth 主路、未登录访客占位、当前会话节、
 *  前两节开放后两节灰锁、计数恒 0 (示例数不冒充真数)、
 *  只读 scope、白名单五件、写关、不存不显凭证值、不记住我
 *  一天会话、空闲一小时、一列. */
export function currentSessionEntryClaim(): SessionEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    active_section: "current-session",
    sections: SESSION_ENTRY_SECTION_IDS.map((id, i) => ({
      id,
      label_zh: SESSION_ENTRY_SECTION_LABELS_ZH[id],
      badge_count: 0,
      locked: i >= 2,
    })),
    scopes: [...SESSION_ENTRY_SCOPES],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_credential_value: false,
    shows_credential_value: false,
    remember_me: false,
    session_ttl_minutes: 1440,
    idle_timeout_minutes: 60,
    session_count: 0,
    active_session_count: 0,
    device_count: 0,
    revoke_all_available: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 入口布局: 合法且 enabled 时按列切分未锁定节 id 行 (灰锁
 *  节不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function sessionEntryLayout(claim: unknown): string[][] {
  if (!validateSessionEntryClaim(claim).ok) return [];
  const c = claim as SessionEntryClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((e) => !e.locked).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

/** 入口摘要: 合法且 enabled 才出串, 非法/disabled 空串.
 *  未登录明标访客暂无会话, 摘要恒不带凭证值. */
export function sessionEntrySummary(claim: unknown): string {
  if (!validateSessionEntryClaim(claim).ok) return "";
  const c = claim as SessionEntryClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) {
    return `会话 · 访客 · OAuth主路 · 只读${c.scopes[0]}` +
      ` · 白名单${c.whitelist_tool_count}件 · 暂无会话`;
  }
  return `会话 · 已登录 · 活跃${c.active_session_count}` +
    `/${c.session_count} · 设备${c.device_count}` +
    ` · 只读${c.scopes[0]}`;
}

/** 规划会话入口: opts 精确键集严格校验 (camelCase 合法、
 *  同形字键仍挡), signedIn 解锁历史/退出全部并置一活跃会话
 *  一设备占位, reducedMotion 关面. 非法返回 ok=false +
 *  reason, 不抛错, price 恒 null, purchasable 恒 false. */
export function planCockpitSessionEntry(opts: {
  signedIn?: boolean; activeSection?: string; columns?: number;
  rememberMe?: boolean; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (!isPlainObject(opts)) return fail("opts-not-object");
  const allowed = new Set(["signedIn", "activeSection", "columns",
    "rememberMe", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["signedIn", "rememberMe", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const signedIn = opts.signedIn ?? false;
  const base = currentSessionEntryClaim();
  const claim: SessionEntryClaim = {
    ...base,
    enabled: !(opts.reducedMotion ?? false),
    signed_in: signedIn,
    sections: base.sections.map((e) => ({
      ...e, locked: signedIn ? false : e.locked,
    })),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.rememberMe !== undefined
      ? {
        remember_me: opts.rememberMe,
        session_ttl_minutes: opts.rememberMe ? 43200 : 1440,
      } : {}),
    ...(signedIn ? {
      session_count: 1, active_session_count: 1, device_count: 1,
      revoke_all_available: true,
    } : {}),
  };
  const verdict = validateSessionEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: sessionEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? sessionEntrySummary(claim)
      : "会话入口静止（减少动态）",
  };
}
