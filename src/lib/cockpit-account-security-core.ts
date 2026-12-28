// Cockpit account security core — 账号安全面 + 严格校验
// (对齐 2026-12-24 最新界面团队账号/个人资料「账号安全」
// 入口、2026-12-15 鉴权定版 OAuth 主路/Token 副路双轨
// OAuth 优先、scope 只读起步唯一 mcp:read、凭证值永不
// 进聊天、删号 30 天可恢复、管理员超集不设会员门).
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real account data.
export const ACCOUNT_SECURITY_SECTION_IDS = [
  "password", "two-factor", "sessions", "recovery",
] as const;
export type AccountSecuritySectionId =
  (typeof ACCOUNT_SECURITY_SECTION_IDS)[number];

export const ACCOUNT_SECURITY_LABELS_ZH: Record<
  AccountSecuritySectionId, string
> = {
  "password": "登录密码",
  "two-factor": "双重验证",
  "sessions": "登录设备",
  "recovery": "账号恢复",
};

export const ACCOUNT_PASSWORD_STRENGTHS = [
  "none", "weak", "fair", "strong",
] as const;

export const ACCOUNT_TWO_FACTOR_METHODS = [
  "none", "authenticator", "passkey",
] as const;

export const ACCOUNT_SECURITY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 2,
  password_min_length_min: 8, password_min_length_max: 64,
  password_age_days_max: 3650,
  session_count_max: 99, device_count_max: 99,
} as const;

export interface AccountSecuritySection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface AccountSecurityClaim {
  enabled: boolean;
  signed_in: boolean;
  admin: boolean;
  membership_gate: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  password_set: boolean;
  password_min_length: number;
  password_strength: string;
  password_age_days: number;
  two_factor_enabled: boolean;
  two_factor_method: string;
  passkey_enabled: boolean;
  session_count: number;
  device_count: number;
  deletion_recovery_days: number;
  active_section: string;
  sections: AccountSecuritySection[];
  total_badge: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface AccountSecurityVerdict {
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
  "enabled", "signed_in", "admin", "membership_gate",
  "primary_method", "scope", "write_scope_enabled",
  "credential_in_chat", "password_set", "password_min_length",
  "password_strength", "password_age_days", "two_factor_enabled",
  "two_factor_method", "passkey_enabled", "session_count",
  "device_count", "deletion_recovery_days", "active_section",
  "sections", "total_badge", "columns", "facade_ready",
  "accepted", "purchasable", "price", "sellable",
]);
const SECTION_KEYS = new Set(["id", "label_zh", "locked", "badge_count"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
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

/** 严格校验账号安全声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled/signed_in/admin/membership_gate/write_scope_
 *  enabled/credential_in_chat/password_set/two_factor_
 *  enabled/passkey_enabled 严格 boolean; primary_method
 *  恒 oauth (Token 冒充主路拒), scope 恒 mcp:read 只读
 *  起步, write_scope_enabled/credential_in_chat 恒严格
 *  false (写权限/凭证进聊天冒充拒); membership_gate 恒
 *  严格 false (账号安全不设会员门, 管理员超集同然);
 *  password_min_length 整数 8..64, password_strength
 *  四值白名单大小写敏感且与 password_set 对版 (没设密码
 *  强度恒 none 且 password_age_days 恒 0, 设了恒非 none),
 *  password_age_days 整数 0..3650; two_factor_method
 *  三值白名单且与 two_factor_enabled 对版 (开恒非 none、
 *  关恒 none), passkey_enabled 恒严格 false 且 method
 *  不许 passkey (通行密钥未开通不冒充); session_count/
 *  device_count 整数 0..99, 未登录恒双 0 且 password_
 *  set/two_factor_enabled/admin 恒 false (访客不冒充已
 *  登录安全态), 已登录 session_count 恒 ≥1 且 device_
 *  count 恒 ≥1; deletion_recovery_days 恒 30; sections
 *  恰四节顺序/中文标签钉死, locked 严格 boolean,
 *  badge_count 整数 0..999, total_badge 恒等于条目徽章
 *  之和; active_section 四节白名单且不得为锁定节;
 *  columns 整数 1..2; 字符串数/NaN/Infinity/boolean/
 *  小数冒充数拒; facade_ready/accepted/purchasable 恒
 *  严格 false; price 恒 null. Fail-closed 不抛错. */
export function validateAccountSecurityClaim(
  input: unknown,
): AccountSecurityVerdict {
  const defects: string[] = [];
  const done = (): AccountSecurityVerdict => ({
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
  for (const k of [
    "enabled", "signed_in", "admin", "membership_gate",
    "write_scope_enabled", "credential_in_chat", "password_set",
    "two_factor_enabled", "passkey_enabled",
  ]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("primary_method" in rec && rec.primary_method !== "oauth") {
    defects.push("primary-method-not-oauth");
  }
  if ("scope" in rec && rec.scope !== "mcp:read") {
    defects.push("scope-not-read-only");
  }
  if ("write_scope_enabled" in rec && rec.write_scope_enabled !== false) {
    defects.push("write-scope-claimed");
  }
  if ("credential_in_chat" in rec && rec.credential_in_chat !== false) {
    defects.push("credential-in-chat-claimed");
  }
  if ("membership_gate" in rec && rec.membership_gate !== false) {
    defects.push("membership-gate-claimed");
  }
  if ("passkey_enabled" in rec && rec.passkey_enabled !== false) {
    defects.push("passkey-claimed-enabled");
  }
  if ("deletion_recovery_days" in rec &&
      rec.deletion_recovery_days !== 30) {
    defects.push("deletion-recovery-not-30");
  }
  if ("password_min_length" in rec && !isIntIn(
    rec.password_min_length,
    ACCOUNT_SECURITY_LIMITS.password_min_length_min,
    ACCOUNT_SECURITY_LIMITS.password_min_length_max,
  )) {
    defects.push("password-min-length-out-of-range");
  }
  if ("password_strength" in rec &&
      !(ACCOUNT_PASSWORD_STRENGTHS as readonly string[])
        .includes(rec.password_strength as string)) {
    defects.push("password-strength-unknown");
  }
  if (rec.password_set === false) {
    if (rec.password_strength !== "none") {
      defects.push("strength-without-password");
    }
    if (rec.password_age_days !== 0) {
      defects.push("password-age-without-password");
    }
  }
  if (rec.password_set === true && rec.password_strength === "none") {
    defects.push("password-without-strength");
  }
  if ("password_age_days" in rec && !isIntIn(
    rec.password_age_days, 0,
    ACCOUNT_SECURITY_LIMITS.password_age_days_max,
  )) {
    defects.push("password-age-out-of-range");
  }
  if ("two_factor_method" in rec &&
      !(ACCOUNT_TWO_FACTOR_METHODS as readonly string[])
        .includes(rec.two_factor_method as string)) {
    defects.push("two-factor-method-unknown");
  }
  if (rec.two_factor_method === "passkey") {
    defects.push("passkey-method-claimed");
  }
  if (rec.two_factor_enabled === true &&
      rec.two_factor_method === "none") {
    defects.push("two-factor-without-method");
  }
  if (rec.two_factor_enabled === false &&
      typeof rec.two_factor_method === "string" &&
      rec.two_factor_method !== "none") {
    defects.push("two-factor-method-while-disabled");
  }
  for (const [k, max] of [
    ["session_count", ACCOUNT_SECURITY_LIMITS.session_count_max],
    ["device_count", ACCOUNT_SECURITY_LIMITS.device_count_max],
  ] as const) {
    if (k in rec && !isIntIn(rec[k], 0, max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (rec.signed_in === false) {
    if (rec.session_count !== 0 || rec.device_count !== 0) {
      defects.push("guest-session-claimed");
    }
    if (rec.password_set === true ||
        rec.two_factor_enabled === true || rec.admin === true) {
      defects.push("guest-security-state-claimed");
    }
  }
  if (rec.signed_in === true) {
    if (isIntIn(rec.session_count, 0, 99) && rec.session_count === 0) {
      defects.push("signed-in-without-session");
    }
    if (isIntIn(rec.device_count, 0, 99) && rec.device_count === 0) {
      defects.push("signed-in-without-device");
    }
  }
  if ("columns" in rec && !isIntIn(
    rec.columns,
    ACCOUNT_SECURITY_LIMITS.columns_min,
    ACCOUNT_SECURITY_LIMITS.columns_max,
  )) {
    defects.push("columns-out-of-range");
  }
  let badgeSum: number | null = null;
  const lockedById = new Map<string, boolean>();
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACCOUNT_SECURITY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      badgeSum = 0;
      sections.forEach((section, i) => {
        const wantId = ACCOUNT_SECURITY_SECTION_IDS[i];
        if (typeof section !== "object" || section === null ||
            Array.isArray(section)) {
          defects.push(`section-not-object:${i}`);
          badgeSum = null;
          return;
        }
        const e = section as Record<string, unknown>;
        checkKeys(e, SECTION_KEYS, defects, `section${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`section-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== ACCOUNT_SECURITY_LABELS_ZH[wantId]) {
          defects.push(`section-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        } else if (typeof e.locked === "boolean") {
          lockedById.set(wantId, e.locked);
        }
        if ("badge_count" in e) {
          if (!isIntIn(
            e.badge_count,
            ACCOUNT_SECURITY_LIMITS.badge_count_min,
            ACCOUNT_SECURITY_LIMITS.badge_count_max,
          )) {
            defects.push(`badge-count-out-of-range:${i}`);
            badgeSum = null;
          } else if (badgeSum !== null) {
            badgeSum += e.badge_count as number;
          }
        }
      });
    }
  }
  if ("total_badge" in rec) {
    if (!isIntIn(rec.total_badge, 0, ACCOUNT_SECURITY_LIMITS.total_badge_max)) {
      defects.push("total-badge-out-of-range");
    } else if (badgeSum !== null && rec.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }
  if ("active_section" in rec) {
    const a = rec.active_section;
    if (!(ACCOUNT_SECURITY_SECTION_IDS as readonly string[])
      .includes(a as string)) {
      defects.push("active-section-unknown");
    } else if (lockedById.get(a as string) === true) {
      defects.push("active-section-locked");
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

/** 当前默认声明: 未登录访客占位, OAuth 主路只读 scope,
 *  未设密码/未开双重验证/通行密钥未开通, 会话设备恒 0
 *  示例不冒充真数, 密码/双重验证/登录设备灰锁、账号
 *  恢复开放 (访客不冒充可进安全设置), 徽章恒 0, 一列. */
export function currentAccountSecurityClaim(): AccountSecurityClaim {
  return {
    enabled: true,
    signed_in: false,
    admin: false,
    membership_gate: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    password_set: false,
    password_min_length: 8,
    password_strength: "none",
    password_age_days: 0,
    two_factor_enabled: false,
    two_factor_method: "none",
    passkey_enabled: false,
    session_count: 0,
    device_count: 0,
    deletion_recovery_days: 30,
    active_section: "recovery",
    sections: ACCOUNT_SECURITY_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACCOUNT_SECURITY_LABELS_ZH[id],
      locked: id !== "recovery",
      badge_count: 0,
    })),
    total_badge: 0,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 安全节布局: 合法且 enabled 时按列切分节 id 行 (灰锁节
 *  保留可见不藏); 不合法/disabled 返回空数组. */
export function accountSecurityLayout(claim: unknown): string[][] {
  if (!validateAccountSecurityClaim(claim).ok) return [];
  const c = claim as AccountSecurityClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.sections.length; i += c.columns) {
    rows.push(c.sections.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 安全摘要: 合法启用才出登录态/双重验证串, 未登录明标
 *  访客, 非法/disabled 空串. */
export function accountSecuritySummary(claim: unknown): string {
  if (!validateAccountSecurityClaim(claim).ok) return "";
  const c = claim as AccountSecurityClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "账号安全 · 访客·未登录 · 仅账号恢复";
  const two = c.two_factor_enabled
    ? `双重验证已开（${c.two_factor_method}）`
    : "双重验证未开";
  return `账号安全 · 已登录 · ${two} · 设备${c.device_count}台`;
}

/** 规划账号安全面: opts 精确键集严格校验, signedIn 时
 *  解锁四节并置已设密码/一会话一设备占位, twoFactorMethod
 *  非 none 时同步开启双重验证, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAccountSecurity(opts: {
  signedIn?: boolean; admin?: boolean; twoFactorMethod?: string;
  sessionCount?: number; deviceCount?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "signedIn", "admin", "twoFactorMethod", "sessionCount",
    "deviceCount", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["signedIn", "admin", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const base = currentAccountSecurityClaim();
  const signedIn = opts.signedIn ?? false;
  const method = opts.twoFactorMethod ?? "none";
  const claim: AccountSecurityClaim = {
    ...base,
    enabled: !(opts.reducedMotion ?? false),
    signed_in: signedIn,
    ...(opts.admin !== undefined ? { admin: opts.admin } : {}),
    password_set: signedIn,
    password_strength: signedIn ? "fair" : "none",
    two_factor_enabled: signedIn && method !== "none",
    two_factor_method: signedIn ? method : "none",
    session_count: signedIn ? (opts.sessionCount ?? 1) : 0,
    device_count: signedIn ? (opts.deviceCount ?? 1) : 0,
    active_section: signedIn ? "password" : "recovery",
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    sections: base.sections.map((e) => ({
      ...e,
      locked: signedIn ? false : e.locked,
    })),
  };
  const verdict = validateAccountSecurityClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: accountSecurityLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? accountSecuritySummary(claim)
      : "账号安全静止（减少动态）",
  };
}
