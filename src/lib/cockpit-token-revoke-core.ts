// Cockpit token revoke core — 令牌撤销面 (与 token-rotate 分工: 那核管令牌轮换动作, 本核管令牌撤销动作; 与 token-entry 分工: 那核管令牌登录入口, 本核管撤销令牌, 令牌值恒不存不显, 撤销未开通, 撤销恒立即生效且不可恢复) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 撤销恒须明确许可/用户验证/双端确认/手动确认, 不自动撤销不静默撤销不永久令牌不过期, 撤销恒立即生效不可恢复且须通知).
// 四节: 撤销总览/待撤销令牌/撤销记录/撤销设置, 未登录占位不冒充可撤销, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_REVOKE_SECTION_IDS = [
  "revocation-overview", "pending-revocation", "revocation-history", "revocation-settings",
] as const;
export type TokenRevokeSectionId =
  (typeof TOKEN_REVOKE_SECTION_IDS)[number];
export const TOKEN_REVOKE_SECTION_LABELS_ZH:
  Record<TokenRevokeSectionId, string> = {
  "revocation-overview": "撤销总览",
  "pending-revocation": "待撤销令牌",
  "revocation-history": "撤销记录",
  "revocation-settings": "撤销设置",
};
export const TOKEN_REVOKE_SCOPES = ["mcp:read"] as const;
export const TOKEN_REVOKE_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const TOKEN_REVOKE_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  token_ttl_days_min: 1, token_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_token_count_min: 1, max_token_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface TokenRevokeSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenRevokeClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenRevokeSectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  stores_raw_fingerprint: boolean;
  stores_token_value: boolean;
  shows_token_value: boolean;
  stores_token_history: boolean;
  shows_token_history: boolean;
  token_sharing_opened: boolean;
  token_revocation_required: boolean;
  revoke_on_cause_only: boolean;
  calendar_revocation_enabled: boolean;
  permanent_token_enabled: boolean;
  revocation_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  irreversible_revocation: boolean;
  restore_after_revocation_enabled: boolean;
  revocation_notice_required: boolean;
  silent_revocation_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_revoke_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  pending_revocation_count: number;
  active_token_count: number;
  revoked_token_count: number;
  token_ttl_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_revoke_available: boolean;
  revoke_all_available: boolean;
  revoke_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenRevokeVerdict {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_revocation_required", "revoke_on_cause_only", "calendar_revocation_enabled",
  "permanent_token_enabled", "revocation_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "irreversible_revocation", "restore_after_revocation_enabled", "revocation_notice_required", "silent_revocation_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_revoke_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "pending_revocation_count", "active_token_count", "revoked_token_count",
  "token_ttl_days", "review_interval_days", "max_token_count",
  "token_revoke_available", "revoke_all_available", "revoke_available", "columns",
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
    if (seen.has(folded)) defects.push(`${prefix}duplicate-key:${folded}`);
    seen.add(folded);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenRevokeClaim(
  input: unknown): TokenRevokeVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_revocation_required", "revoke_on_cause_only", "calendar_revocation_enabled",
  "permanent_token_enabled", "revocation_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "irreversible_revocation", "restore_after_revocation_enabled", "revocation_notice_required", "silent_revocation_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_revoke_without_confirmation", "permanent_trust", "token_revoke_available",
    "revoke_all_available", "revoke_available", "facade_ready", "accepted",
    "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`non-boolean:${k}`);
  }
  // 鉴权钉死: OAuth 主路, scope 只读起步恰 mcp:read, 白名单五件封顶
  if (input.primary_method !== "oauth") defects.push("primary-not-oauth");
  if (!Array.isArray(input.scopes) || input.scopes.length !== 1 ||
      input.scopes[0] !== "mcp:read") defects.push("scopes-not-read-only");
  if (!isIntIn(input.whitelist_tool_count,
      TOKEN_REVOKE_LIMITS.whitelist_tool_count_min,
      TOKEN_REVOKE_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(TOKEN_REVOKE_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/撤销后恢复/令牌共享售卖/自动撤销永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "revocation_opened", "token_selling_opened",
    "never_expires", "restore_after_revocation_enabled", "silent_revocation_enabled", "calendar_revocation_enabled", "auto_revoke_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可撤销/只许待撤销令牌
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "irreversible_revocation", "revocation_notice_required", "token_revocation_required", "revoke_on_cause_only"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_REVOKE_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["pending_revocation_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["revoked_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["review_interval_days", L.review_interval_days_min, L.review_interval_days_max],
    ["max_token_count", L.max_token_count_min, L.max_token_count_max],
    ["columns", L.columns_min, L.columns_max],
  ];
  for (const [k, lo, hi] of intRanges) {
    if (!isIntIn(input[k], lo, hi)) defects.push(`int-out-of-range:${k}`);
  }
  const signedIn = input.signed_in === true;
  const device = input.device_count as number;
  const maxDevices = input.max_devices as number;
  const pending = input.pending_revocation_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.revoked_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,pending,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+pending+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌撤销三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "pending_revocation_count",
      "active_token_count", "revoked_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_revoke_available", "revoke_all_available",
      "revoke_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "revocation-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌撤销入口可用恒等价已登录; 撤销/全部撤销恒须令牌撤销入口可用
    const expectAvailable = true;
    if (typeof input.token_revoke_available === "boolean" &&
        input.token_revoke_available !== expectAvailable) {
      defects.push("token-revoke-available-mismatch");
    }
    if (input.revoke_all_available === true &&
        input.token_revoke_available !== true) {
      defects.push("revoke-all-without-token-entry");
    }
    if (input.revoke_available === true &&
        input.token_revoke_available !== true) {
      defects.push("revoke-without-token-entry");
    }
    // 有待撤销恒撤销可用, 不冒充挂着却无路可走
    if (isIntIn(pending, L.count_min, L.count_max) && pending > 0 &&
        input.revoke_available !== true) {
      defects.push("pending-without-revoke");
    }
  }
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== TOKEN_REVOKE_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = TOKEN_REVOKE_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== TOKEN_REVOKE_SECTION_LABELS_ZH[wantId]) {
        defects.push(`section-label:${i}`);
      }
      if (!isIntIn(entry.badge_count, L.badge_count_min,
          L.badge_count_max)) defects.push(`section-badge:${i}`);
      if (typeof entry.locked !== "boolean") {
        defects.push(`section-locked-non-boolean:${i}`);
      }
      if (i === 0 && entry.locked !== false) {
        defects.push("overview-locked");
      }
      if (!signedIn && i > 0 && entry.locked !== true) {
        defects.push(`guest-section-unlocked:${i}`);
      }
    });
    const active = input.sections.find(
      (e) => isPlainObject(e) && e.id === input.active_section);
    if (!(TOKEN_REVOKE_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTokenRevokeClaim(): TokenRevokeClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "revocation-overview",
    sections: TOKEN_REVOKE_SECTION_IDS.map((id, i) => ({
      id, label_zh: TOKEN_REVOKE_SECTION_LABELS_ZH[id],
      badge_count: 0, locked: i > 0,
    })),
    scopes: ["mcp:read"],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_credential_value: false,
    shows_credential_value: false,
    stores_raw_fingerprint: false,
    stores_token_value: false,
    shows_token_value: false,
    stores_token_history: false,
    shows_token_history: false,
    token_sharing_opened: false,
    token_revocation_required: true,
    revoke_on_cause_only: true,
    calendar_revocation_enabled: false,
    permanent_token_enabled: false,
    revocation_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    irreversible_revocation: true,
    restore_after_revocation_enabled: false,
    revocation_notice_required: true,
    silent_revocation_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_revoke_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    pending_revocation_count: 0,
    active_token_count: 0,
    revoked_token_count: 0,
    token_ttl_days: 90,
    review_interval_days: 30,
    max_token_count: 20,
    token_revoke_available: false,
    revoke_all_available: false,
    revoke_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenRevokeLayout(claim: unknown): string[][] {
  if (!validateTokenRevokeClaim(claim).ok) return [];
  const c = claim as TokenRevokeClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenRevokeSummary(claim: unknown): string {
  if (!validateTokenRevokeClaim(claim).ok) return "";
  const c = claim as TokenRevokeClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无可撤销令牌 · 登录后管理令牌撤销";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 待撤销 ${c.pending_revocation_count}`;
  return c.token_revoke_available ? `${base} · 可撤销令牌`
    : `${base} · 令牌撤销入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenRevoke(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenRevokeClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenRevokeClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_REVOKE_LIMITS.max_devices_min,
        TOKEN_REVOKE_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_REVOKE_LIMITS.token_ttl_days_min,
        TOKEN_REVOKE_LIMITS.token_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_REVOKE_LIMITS.review_interval_days_min,
        TOKEN_REVOKE_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_REVOKE_LIMITS.columns_min,
        TOKEN_REVOKE_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_revoke_available = available;
    claim.revoke_all_available = available;
    claim.revoke_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenRevokeClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
