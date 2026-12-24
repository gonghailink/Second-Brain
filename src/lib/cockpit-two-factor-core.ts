// Cockpit two-factor core — 双重验证面 + 严格校验
// (对齐 2026-12-24 账号安全「双重验证」节、2026-12-15
// 鉴权定版 OAuth 主路/Token 副路、通行密钥未开通灰置、
// scope 只读起步唯一 mcp:read、凭证值永不进聊天/文件).
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real account data,
// no secret/code values ever stored or shown here.
export const TWO_FACTOR_METHOD_IDS = [
  "authenticator", "sms", "passkey",
] as const;
export type TwoFactorMethodId = (typeof TWO_FACTOR_METHOD_IDS)[number];

export const TWO_FACTOR_LABELS_ZH: Record<TwoFactorMethodId, string> = {
  "authenticator": "验证器应用",
  "sms": "短信验证码",
  "passkey": "通行密钥",
};

export const TWO_FACTOR_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 2997,
  columns_min: 1, columns_max: 3,
  recovery_code_count_max: 99,
  code_length_min: 6, code_length_max: 8,
  code_ttl_seconds_min: 30, code_ttl_seconds_max: 600,
  max_attempts_min: 1, max_attempts_max: 10,
} as const;

export interface TwoFactorMethod {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface TwoFactorClaim {
  enabled: boolean;
  signed_in: boolean;
  two_factor_enabled: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  passkey_enabled: boolean;
  sms_enabled: boolean;
  active_method: string;
  methods: TwoFactorMethod[];
  total_badge: number;
  columns: number;
  recovery_codes_generated: boolean;
  recovery_code_count: number;
  recovery_codes_shown: boolean;
  code_length: number;
  code_ttl_seconds: number;
  max_attempts: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface TwoFactorVerdict {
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
  "enabled", "signed_in", "two_factor_enabled", "primary_method",
  "scope", "write_scope_enabled", "credential_in_chat",
  "passkey_enabled", "sms_enabled", "active_method", "methods",
  "total_badge", "columns", "recovery_codes_generated",
  "recovery_code_count", "recovery_codes_shown", "code_length",
  "code_ttl_seconds", "max_attempts", "facade_ready", "accepted",
  "purchasable", "price",
]);
const METHOD_KEYS = new Set(["id", "label_zh", "locked", "badge_count"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
}
function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Map<string, string>();
  for (const k of Object.keys(rec)) {
    const f = foldKey(k);
    if (seen.has(f)) defects.push(`${prefix}duplicate-folded-key:${f}`);
    seen.set(f, k);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!Object.prototype.hasOwnProperty.call(rec, k)) {
      defects.push(`${prefix}missing-key:${k}`);
    }
  }
  for (const s of Object.getOwnPropertySymbols(rec)) {
    defects.push(`${prefix}symbol-key:${String(s)}`);
  }
}

export function validateTwoFactorClaim(input: unknown): TwoFactorVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "two_factor_enabled",
    "write_scope_enabled", "credential_in_chat", "passkey_enabled",
    "sms_enabled", "recovery_codes_generated", "recovery_codes_shown",
    "facade_ready", "accepted", "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`not-boolean:${k}`);
  }
  // 钉死护栏：OAuth 主路、只读 scope、写权限/凭证进聊天拒、
  // 通行密钥未开通恒 false、恢复码值永不展示恒 false。
  if (input.primary_method !== "oauth") defects.push("primary-method-not-oauth");
  if (input.scope !== "mcp:read") defects.push("scope-not-mcp-read");
  if (input.write_scope_enabled !== false) defects.push("write-scope-claimed");
  if (input.credential_in_chat !== false) defects.push("credential-in-chat-claimed");
  if (input.passkey_enabled !== false) defects.push("passkey-claimed-enabled");
  if (input.recovery_codes_shown !== false) defects.push("recovery-codes-shown-claimed");
  if (input.facade_ready !== false) defects.push("facade-ready-claimed");
  if (input.accepted !== false) defects.push("accepted-claimed");
  if (input.purchasable !== false) defects.push("purchasable-claimed");
  if (input.price !== null) defects.push("price-not-null");

  if (!isIntIn(input.columns, TWO_FACTOR_LIMITS.columns_min,
    TWO_FACTOR_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, TWO_FACTOR_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.recovery_code_count, 0,
    TWO_FACTOR_LIMITS.recovery_code_count_max)) {
    defects.push("recovery-code-count-out-of-range");
  }
  if (!isIntIn(input.code_length, TWO_FACTOR_LIMITS.code_length_min,
    TWO_FACTOR_LIMITS.code_length_max)) defects.push("code-length-out-of-range");
  if (!isIntIn(input.code_ttl_seconds, TWO_FACTOR_LIMITS.code_ttl_seconds_min,
    TWO_FACTOR_LIMITS.code_ttl_seconds_max)) defects.push("code-ttl-out-of-range");
  if (!isIntIn(input.max_attempts, TWO_FACTOR_LIMITS.max_attempts_min,
    TWO_FACTOR_LIMITS.max_attempts_max)) defects.push("max-attempts-out-of-range");

  // 方法三项顺序/标签钉死，徽章和对版。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const methods = input.methods;
  if (!Array.isArray(methods) || methods.length !== TWO_FACTOR_METHOD_IDS.length) {
    defects.push("methods-not-exactly-three");
  } else {
    methods.forEach((m, i) => {
      if (!isPlainObject(m)) { defects.push(`method-not-object:${i}`); return; }
      checkKeys(m, METHOD_KEYS, defects, `method${i}:`);
      const wantId = TWO_FACTOR_METHOD_IDS[i];
      if (m.id !== wantId) defects.push(`method-id-order:${i}`);
      if (m.label_zh !== TWO_FACTOR_LABELS_ZH[wantId]) {
        defects.push(`method-label-mismatch:${i}`);
      }
      if (typeof m.locked !== "boolean") defects.push(`method-not-boolean-locked:${i}`);
      if (!isIntIn(m.badge_count, TWO_FACTOR_LIMITS.badge_count_min,
        TWO_FACTOR_LIMITS.badge_count_max)) {
        defects.push(`method-badge-out-of-range:${i}`);
      } else {
        badgeSum += m.badge_count as number;
      }
      if (m.id === input.active_method && typeof m.locked === "boolean") {
        activeLocked = m.locked;
      }
      // 通行密钥恒灰锁（未开通不冒充开放）。
      if (wantId === "passkey" && m.locked !== true) {
        defects.push("passkey-not-grey-locked");
      }
      // 短信开关与灰锁对版。
      if (wantId === "sms" && typeof input.sms_enabled === "boolean"
        && typeof m.locked === "boolean"
        && m.locked === input.sms_enabled) {
        defects.push("sms-lock-mismatch");
      }
    });
    if (isIntIn(input.total_badge, 0, TWO_FACTOR_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_method;
  if (active !== "none"
    && !(TWO_FACTOR_METHOD_IDS as readonly string[]).includes(active as string)) {
    defects.push("active-method-unknown");
  }
  if (activeLocked === true) defects.push("active-method-locked");
  // 双重验证开关与当前方法对版：开了恒有当前方法，关了恒 none。
  if (input.two_factor_enabled === true && active === "none") {
    defects.push("two-factor-on-no-method");
  }
  if (input.two_factor_enabled === false && active !== "none") {
    defects.push("two-factor-off-with-method");
  }
  if (active === "passkey") defects.push("active-passkey-not-open");
  if (active === "sms" && input.sms_enabled !== true) {
    defects.push("active-sms-not-enabled");
  }
  // 未登录访客不冒充已开双重验证/已生成恢复码。
  if (input.signed_in === false) {
    if (input.two_factor_enabled !== false) defects.push("guest-two-factor-claimed");
    if (input.recovery_codes_generated !== false) {
      defects.push("guest-recovery-codes-claimed");
    }
    if (input.recovery_code_count !== 0) defects.push("guest-recovery-count-nonzero");
  }
  // 恢复码生成与计数对版：生成了恒有计数，没生成恒 0；
  // 双重验证没开不许生成恢复码冒充已保护。
  if (input.recovery_codes_generated === true
    && isIntIn(input.recovery_code_count, 0,
      TWO_FACTOR_LIMITS.recovery_code_count_max)
    && (input.recovery_code_count as number) < 1) {
    defects.push("recovery-generated-zero-count");
  }
  if (input.recovery_codes_generated === false
    && input.recovery_code_count !== 0) {
    defects.push("recovery-not-generated-with-count");
  }
  if (input.two_factor_enabled === false
    && input.recovery_codes_generated === true) {
    defects.push("recovery-without-two-factor");
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTwoFactorClaim(): TwoFactorClaim {
  return {
    enabled: true,
    signed_in: false,
    two_factor_enabled: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    passkey_enabled: false,
    sms_enabled: false,
    active_method: "none",
    methods: [
      { id: "authenticator", label_zh: "验证器应用", locked: true, badge_count: 0 },
      { id: "sms", label_zh: "短信验证码", locked: true, badge_count: 0 },
      { id: "passkey", label_zh: "通行密钥", locked: true, badge_count: 0 },
    ],
    total_badge: 0,
    columns: 1,
    recovery_codes_generated: false,
    recovery_code_count: 0,
    recovery_codes_shown: false,
    code_length: 6,
    code_ttl_seconds: 30,
    max_attempts: 5,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function twoFactorLayout(
  claim: TwoFactorClaim,
): TwoFactorMethod[][] {
  const v = validateTwoFactorClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: TwoFactorMethod[][] = [];
  for (let i = 0; i < claim.methods.length; i += claim.columns) {
    rows.push(claim.methods.slice(i, i + claim.columns));
  }
  return rows;
}

export function twoFactorSummary(claim: TwoFactorClaim): string {
  const v = validateTwoFactorClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "双重验证·未登录·通行密钥未开通";
  if (!claim.two_factor_enabled) return "双重验证·未开启";
  const label = TWO_FACTOR_LABELS_ZH[claim.active_method as TwoFactorMethodId];
  const rec = claim.recovery_codes_generated
    ? `恢复码${claim.recovery_code_count}个` : "恢复码未生成";
  return `双重验证·已开启·${label}·${rec}`;
}

export interface PlanTwoFactorOpts {
  signedIn?: boolean;
  authenticator?: boolean;
  sms?: boolean;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "authenticator", "sms", "columns", "reducedMotion",
]);

export function planCockpitTwoFactor(
  opts: PlanTwoFactorOpts = {},
): TwoFactorClaim {
  if (!isPlainObject(opts as unknown)) throw new Error("plan-opts-not-plain-object");
  const defects: string[] = [];
  const seen = new Map<string, string>();
  for (const k of Object.keys(opts)) {
    const f = foldKey(k);
    if (seen.has(f)) defects.push(`duplicate-folded-key:${f}`);
    seen.set(f, k);
    if (!PLAN_KEYS.has(k)) defects.push(`unknown-key:${k}`);
  }
  for (const s of Object.getOwnPropertySymbols(opts)) {
    defects.push(`symbol-key:${String(s)}`);
  }
  for (const k of ["signedIn", "authenticator", "sms", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      defects.push(`not-boolean:${k}`);
    }
  }
  if (opts.columns !== undefined
    && !isIntIn(opts.columns, TWO_FACTOR_LIMITS.columns_min,
      TWO_FACTOR_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentTwoFactorClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后验证器可开；短信按开关；通行密钥恒灰锁不解锁。
    claim.methods[0].locked = false;
    if (opts.sms) {
      claim.sms_enabled = true;
      claim.methods[1].locked = false;
    }
    if (opts.authenticator) {
      claim.two_factor_enabled = true;
      claim.active_method = "authenticator";
      claim.recovery_codes_generated = true;
      claim.recovery_code_count = 10;
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
