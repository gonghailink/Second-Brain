// Cockpit recovery-entry core — 账号恢复入口面 + 严格校验
// (对齐 2026-12-24 账号安全「账号恢复」节、双重验证恢复码
// 不展示、删号 30 天可恢复、2026-12-15 鉴权定版 OAuth 主路/
// Token 副路、scope 只读起步唯一 mcp:read、找回走恢复码
// 不留云端后门、凭证值永不进聊天/文件).
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real account data,
// no recovery-code/secret values ever stored or shown here.
export const RECOVERY_SECTION_IDS = [
  "recovery-codes", "email-recovery", "identity-verify",
  "deletion-recovery",
] as const;
export type RecoverySectionId = (typeof RECOVERY_SECTION_IDS)[number];

export const RECOVERY_LABELS_ZH: Record<RecoverySectionId, string> = {
  "recovery-codes": "恢复码",
  "email-recovery": "邮箱恢复",
  "identity-verify": "身份核验",
  "deletion-recovery": "删除恢复",
};

export const RECOVERY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_code_count_max: 99,
  recovery_window_days: 30,
  deletion_days_remaining_max: 30,
  code_length_min: 6, code_length_max: 8,
  link_ttl_minutes_min: 5, link_ttl_minutes_max: 1440,
  max_attempts_min: 1, max_attempts_max: 10,
} as const;

export interface RecoverySection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface RecoveryEntryClaim {
  enabled: boolean;
  signed_in: boolean;
  email_verified: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  cloud_backdoor: boolean;
  recovery_codes_shown: boolean;
  active_section: string;
  sections: RecoverySection[];
  total_badge: number;
  columns: number;
  recovery_codes_generated: boolean;
  recovery_code_count: number;
  recovery_window_days: number;
  deletion_pending: boolean;
  deletion_days_remaining: number;
  code_length: number;
  link_ttl_minutes: number;
  max_attempts: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface RecoveryEntryVerdict {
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
  "enabled", "signed_in", "email_verified", "primary_method",
  "scope", "write_scope_enabled", "credential_in_chat",
  "cloud_backdoor", "recovery_codes_shown", "active_section",
  "sections", "total_badge", "columns", "recovery_codes_generated",
  "recovery_code_count", "recovery_window_days", "deletion_pending",
  "deletion_days_remaining", "code_length", "link_ttl_minutes",
  "max_attempts", "facade_ready", "accepted", "purchasable", "price",
]);
const SECTION_KEYS = new Set(["id", "label_zh", "locked", "badge_count"]);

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

export function validateRecoveryEntryClaim(
  input: unknown,
): RecoveryEntryVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "email_verified", "write_scope_enabled",
    "credential_in_chat", "cloud_backdoor", "recovery_codes_shown",
    "recovery_codes_generated", "deletion_pending",
    "facade_ready", "accepted", "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`not-boolean:${k}`);
  }
  // 钉死护栏：OAuth 主路、只读 scope、写权限/凭证进聊天拒、
  // 不留云端后门、恢复码值永不展示恒 false。
  if (input.primary_method !== "oauth") defects.push("primary-method-not-oauth");
  if (input.scope !== "mcp:read") defects.push("scope-not-mcp-read");
  if (input.write_scope_enabled !== false) defects.push("write-scope-claimed");
  if (input.credential_in_chat !== false) defects.push("credential-in-chat-claimed");
  if (input.cloud_backdoor !== false) defects.push("cloud-backdoor-claimed");
  if (input.recovery_codes_shown !== false) {
    defects.push("recovery-codes-shown-claimed");
  }
  if (input.facade_ready !== false) defects.push("facade-ready-claimed");
  if (input.accepted !== false) defects.push("accepted-claimed");
  if (input.purchasable !== false) defects.push("purchasable-claimed");
  if (input.price !== null) defects.push("price-not-null");
  // 删除恢复窗口恒 30 天（删号 30 天可恢复定版）。
  if (input.recovery_window_days !== RECOVERY_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, RECOVERY_LIMITS.columns_min,
    RECOVERY_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, RECOVERY_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.recovery_code_count, 0,
    RECOVERY_LIMITS.recovery_code_count_max)) {
    defects.push("recovery-code-count-out-of-range");
  }
  if (!isIntIn(input.deletion_days_remaining, 0,
    RECOVERY_LIMITS.deletion_days_remaining_max)) {
    defects.push("deletion-days-remaining-out-of-range");
  }
  if (!isIntIn(input.code_length, RECOVERY_LIMITS.code_length_min,
    RECOVERY_LIMITS.code_length_max)) defects.push("code-length-out-of-range");
  if (!isIntIn(input.link_ttl_minutes, RECOVERY_LIMITS.link_ttl_minutes_min,
    RECOVERY_LIMITS.link_ttl_minutes_max)) defects.push("link-ttl-out-of-range");
  if (!isIntIn(input.max_attempts, RECOVERY_LIMITS.max_attempts_min,
    RECOVERY_LIMITS.max_attempts_max)) defects.push("max-attempts-out-of-range");

  // 四节顺序/标签钉死，徽章和对版；邮箱恢复恒可见（访客找回入口）。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== RECOVERY_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = RECOVERY_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== RECOVERY_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, RECOVERY_LIMITS.badge_count_min,
        RECOVERY_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "email-recovery" && s.locked !== false) {
        defects.push("email-recovery-not-visible");
      }
    });
    if (isIntIn(input.total_badge, 0, RECOVERY_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(RECOVERY_SECTION_IDS as readonly string[]).includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客：只许邮箱恢复，不冒充已生成恢复码/邮箱已验证/
  // 删除待恢复（没账号不冒充有可恢复的删除）。
  if (input.signed_in === false) {
    if (active !== "email-recovery") defects.push("guest-active-not-email");
    if (input.email_verified !== false) defects.push("guest-email-verified-claimed");
    if (input.recovery_codes_generated !== false) {
      defects.push("guest-recovery-codes-claimed");
    }
    if (input.recovery_code_count !== 0) defects.push("guest-recovery-count-nonzero");
    if (input.deletion_pending !== false) defects.push("guest-deletion-pending-claimed");
  }
  // 恢复码生成与计数对版：生成了恒有计数，没生成恒 0。
  if (input.recovery_codes_generated === true
    && isIntIn(input.recovery_code_count, 0,
      RECOVERY_LIMITS.recovery_code_count_max)
    && (input.recovery_code_count as number) < 1) {
    defects.push("recovery-generated-zero-count");
  }
  if (input.recovery_codes_generated === false
    && input.recovery_code_count !== 0) {
    defects.push("recovery-not-generated-with-count");
  }
  // 删除待恢复与剩余天数对版：待恢复恒 1..30 天内可恢复，
  // 不待恢复恒 0（过期/未删不冒充还能恢复）。
  if (input.deletion_pending === true
    && isIntIn(input.deletion_days_remaining, 0,
      RECOVERY_LIMITS.deletion_days_remaining_max)
    && (input.deletion_days_remaining as number) < 1) {
    defects.push("deletion-pending-zero-days");
  }
  if (input.deletion_pending === false
    && input.deletion_days_remaining !== 0) {
    defects.push("deletion-not-pending-with-days");
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentRecoveryEntryClaim(): RecoveryEntryClaim {
  return {
    enabled: true,
    signed_in: false,
    email_verified: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    cloud_backdoor: false,
    recovery_codes_shown: false,
    active_section: "email-recovery",
    sections: [
      { id: "recovery-codes", label_zh: "恢复码", locked: true, badge_count: 0 },
      { id: "email-recovery", label_zh: "邮箱恢复", locked: false, badge_count: 0 },
      { id: "identity-verify", label_zh: "身份核验", locked: true, badge_count: 0 },
      { id: "deletion-recovery", label_zh: "删除恢复", locked: true, badge_count: 0 },
    ],
    total_badge: 0,
    columns: 1,
    recovery_codes_generated: false,
    recovery_code_count: 0,
    recovery_window_days: 30,
    deletion_pending: false,
    deletion_days_remaining: 0,
    code_length: 6,
    link_ttl_minutes: 60,
    max_attempts: 5,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function recoveryEntryLayout(
  claim: RecoveryEntryClaim,
): RecoverySection[][] {
  const v = validateRecoveryEntryClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: RecoverySection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function recoveryEntrySummary(claim: RecoveryEntryClaim): string {
  const v = validateRecoveryEntryClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "账号恢复·未登录·邮箱恢复可用·无云端后门";
  if (claim.deletion_pending) {
    return `账号恢复·删除待恢复·剩${claim.deletion_days_remaining}天`;
  }
  const rec = claim.recovery_codes_generated
    ? `恢复码${claim.recovery_code_count}个` : "恢复码未生成";
  return `账号恢复·已登录·${rec}·删除恢复30天`;
}

export interface PlanRecoveryEntryOpts {
  signedIn?: boolean;
  recoveryCodes?: boolean;
  deletionPending?: boolean;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "recoveryCodes", "deletionPending", "columns",
  "reducedMotion",
]);

export function planCockpitRecoveryEntry(
  opts: PlanRecoveryEntryOpts = {},
): RecoveryEntryClaim {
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
  for (const k of ["signedIn", "recoveryCodes", "deletionPending",
    "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      defects.push(`not-boolean:${k}`);
    }
  }
  if (opts.columns !== undefined
    && !isIntIn(opts.columns, RECOVERY_LIMITS.columns_min,
      RECOVERY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentRecoveryEntryClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.signedIn) {
    claim.signed_in = true;
    claim.email_verified = true;
    // 登录后四节全解锁；访客规划不解锁、不生成、不待恢复。
    for (const s of claim.sections) s.locked = false;
    if (opts.recoveryCodes) {
      claim.recovery_codes_generated = true;
      claim.recovery_code_count = 10;
    }
    if (opts.deletionPending) {
      claim.deletion_pending = true;
      claim.deletion_days_remaining = 30;
      claim.active_section = "deletion-recovery";
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
