// Cockpit token confirm core — 令牌确认面 (与 token-renew 分工: 那核管令牌续期动作, 本核管令牌确认动作/待确认/确认记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显确认状态与掩码预览, 自动确认/静默确认/确认延期恒不开, 确认须引用原请求、确认超时须升级, 令牌值恒不存不显不导出, 确认面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动确认, 确认恒须提前通知、确认恒须手动确认、确认须引用原请求、确认超时须升级, 不自动确认不静默确认不永久令牌不过期, 只显掩码预览不显完整令牌不导出确认清单).
// 四节: 确认总览/待确认令牌/确认记录/确认设置, 未登录占位不冒充可确认, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_CONFIRM_SECTION_IDS = [
  "confirm-overview", "pending-confirm", "confirm-history", "confirm-settings",
] as const;
export type TokenConfirmSectionId =
  (typeof TOKEN_CONFIRM_SECTION_IDS)[number];
export const TOKEN_CONFIRM_SECTION_LABELS_ZH:
  Record<TokenConfirmSectionId, string> = {
  "confirm-overview": "确认总览",
  "pending-confirm": "待确认令牌",
  "confirm-history": "确认记录",
  "confirm-settings": "确认设置",
};
export const TOKEN_CONFIRM_SCOPES = ["mcp:read"] as const;
export const TOKEN_CONFIRM_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const TOKEN_CONFIRM_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  token_ttl_days_min: 1, token_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_token_count_min: 1, max_token_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface TokenConfirmSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenConfirmClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenConfirmSectionEntry[];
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
  token_confirm_required: boolean;
  masked_preview_only: boolean;
  confirm_notice_lead_required: boolean;
  confirm_reference_required: boolean;
  confirm_timeout_escalation_required: boolean;
  auto_confirm_without_confirmation: boolean;
  confirm_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_confirm_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  confirm_pagination_required: boolean;
  export_token_confirm_enabled: boolean;
  confirm_notice_required: boolean;
  silent_confirm_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  pending_confirm_count: number;
  active_token_count: number;
  confirmed_token_count: number;
  token_ttl_days: number;
  confirm_deadline_days: number;
  confirm_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_confirm_available: boolean;
  history_available: boolean;
  confirm_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenConfirmVerdict {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_confirm_required", "masked_preview_only", "confirm_notice_lead_required", "confirm_reference_required", "confirm_timeout_escalation_required", "auto_confirm_without_confirmation", "confirm_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_confirm_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "confirm_pagination_required", "export_token_confirm_enabled", "confirm_notice_required", "silent_confirm_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "pending_confirm_count", "active_token_count", "confirmed_token_count",
  "token_ttl_days", "confirm_deadline_days", "confirm_window_days", "review_interval_days", "max_token_count",
  "token_confirm_available", "history_available", "confirm_available", "columns",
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

export function validateTokenConfirmClaim(
  input: unknown): TokenConfirmVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_confirm_required", "masked_preview_only", "confirm_notice_lead_required", "confirm_reference_required", "confirm_timeout_escalation_required", "auto_confirm_without_confirmation", "confirm_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_confirm_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "confirm_pagination_required", "export_token_confirm_enabled", "confirm_notice_required", "silent_confirm_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_confirm_available",
    "history_available", "confirm_available", "facade_ready", "accepted",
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
      TOKEN_CONFIRM_LIMITS.whitelist_tool_count_min,
      TOKEN_CONFIRM_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(TOKEN_CONFIRM_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/确认不引用原请求/确认超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_confirm_opened", "token_selling_opened",
    "never_expires", "export_token_confirm_enabled", "silent_confirm_enabled", "full_token_display_enabled", "auto_confirm_without_confirmation", "confirm_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可确认/确认提前通知/确认须确认/确认须引用原请求/确认超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "confirm_pagination_required", "confirm_notice_required", "token_confirm_required", "masked_preview_only", "confirm_notice_lead_required", "confirm_reference_required", "confirm_timeout_escalation_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_CONFIRM_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["pending_confirm_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["confirmed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["confirm_deadline_days", 0, 365],
    ["confirm_window_days", 1, 90],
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
  const pending = input.pending_confirm_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.confirmed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,pending,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+pending+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌确认三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "pending_confirm_count",
      "active_token_count", "confirmed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_confirm_available", "history_available",
      "confirm_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "confirm-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌确认入口可用恒等价已登录; 记录/确认恒须令牌确认入口可用
    const expectAvailable = true;
    if (typeof input.token_confirm_available === "boolean" &&
        input.token_confirm_available !== expectAvailable) {
      defects.push("token-confirm-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_confirm_available !== true) {
      defects.push("confirm-history-without-token-entry");
    }
    if (input.confirm_available === true &&
        input.token_confirm_available !== true) {
      defects.push("confirm-without-token-entry");
    }
    // 有待确认令牌恒确认可用, 不冒充挂着却无路可走
    if (isIntIn(pending, L.count_min, L.count_max) && pending > 0 &&
        input.confirm_available !== true) {
      defects.push("pending-confirm-without-confirm");
    }
  }
  // 确认专有: 确认期限不超 TTL, 有待确认时确认期限恒在确认窗内, 访客确认期限恒0
  if (isIntIn(input.confirm_deadline_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.confirm_deadline_days as number) > (input.token_ttl_days as number)) defects.push("confirm-deadline-over-ttl");
  if (isIntIn(input.pending_confirm_count,0,999) && (input.pending_confirm_count as number)>0 && isIntIn(input.confirm_deadline_days,0,365) && isIntIn(input.confirm_window_days,1,90) && (input.confirm_deadline_days as number) > (input.confirm_window_days as number)) defects.push("pending-confirm-outside-window");
  if (!signedIn && input.confirm_deadline_days !== 0) defects.push("guest-confirm-deadline-nonzero");
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== TOKEN_CONFIRM_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = TOKEN_CONFIRM_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== TOKEN_CONFIRM_SECTION_LABELS_ZH[wantId]) {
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
    if (!(TOKEN_CONFIRM_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTokenConfirmClaim(): TokenConfirmClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "confirm-overview",
    sections: TOKEN_CONFIRM_SECTION_IDS.map((id, i) => ({
      id, label_zh: TOKEN_CONFIRM_SECTION_LABELS_ZH[id],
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
    token_confirm_required: true,
    masked_preview_only: true,
    confirm_notice_lead_required: true,
    confirm_reference_required: true,
    confirm_timeout_escalation_required: true,
    auto_confirm_without_confirmation: false,
    confirm_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_confirm_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    confirm_pagination_required: true,
    export_token_confirm_enabled: false,
    confirm_notice_required: true,
    silent_confirm_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    pending_confirm_count: 0,
    active_token_count: 0,
    confirmed_token_count: 0,
    token_ttl_days: 90,
    confirm_deadline_days: 0,
    confirm_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_confirm_available: false,
    history_available: false,
    confirm_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenConfirmLayout(claim: unknown): string[][] {
  if (!validateTokenConfirmClaim(claim).ok) return [];
  const c = claim as TokenConfirmClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenConfirmSummary(claim: unknown): string {
  if (!validateTokenConfirmClaim(claim).ok) return "";
  const c = claim as TokenConfirmClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无可确认令牌 · 登录后手动确认令牌（只读 mcp:read·确认提前通知·确认须手动确认·确认须引用原请求·确认超时须升级·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 待确认令牌 ${c.pending_confirm_count}`;
  return c.token_confirm_available ? `${base} · 可手动确认令牌`
    : `${base} · 令牌确认入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenConfirm(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenConfirmClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenConfirmClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_CONFIRM_LIMITS.max_devices_min,
        TOKEN_CONFIRM_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_CONFIRM_LIMITS.token_ttl_days_min,
        TOKEN_CONFIRM_LIMITS.token_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_CONFIRM_LIMITS.review_interval_days_min,
        TOKEN_CONFIRM_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_CONFIRM_LIMITS.columns_min,
        TOKEN_CONFIRM_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.confirm_deadline_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_confirm_available = available;
    claim.history_available = available;
    claim.confirm_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenConfirmClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
