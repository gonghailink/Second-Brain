// Cockpit token decode core — 令牌解码面 (与 token-encoding 分工: 那核管编码本身, 本核管严格解码(非规范形式拒/解码不等于验证), 本核管令牌解码本身(解码表钉死/ASCII恒守/URL安全无填充/解码表钉死无填充·规范形式恒守/解码不等于验证不能单独鉴权·不许非ASCII字符/无易混字符/大小写敏感/不自由改解码/不含空白同形字/不含凭证值)/已解码令牌/解码记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显解码状态与掩码预览, 自动重新解码/静默重新解码/解码延期恒不开, 解码变更须引用原请求、解码超时须升级、解码规范固定·解码固定URL安全·解码表钉死无填充·规范形式恒守·解码不等于验证不能单独鉴权·不许非ASCII字符·无易混字符·大小写敏感·不自由改解码不含空白同形字、唯一不可篡改、撤销后不复用、解码不含凭证值恒守不许插队·不自动重新解码, 令牌值恒不存不显不导出, 解码面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新解码, 解码变更恒须提前通知、重新解码恒须手动确认、解码变更须引用原请求、解码超时须升级、解码规范固定·解码固定URL安全·解码表钉死无填充·规范形式恒守·解码不等于验证不能单独鉴权·不许非ASCII字符·无易混字符·大小写敏感·不自由改解码不含空白同形字、唯一不可篡改、撤销后不复用、解码不含凭证值恒守不许插队·不自动重新解码, 不自动重新解码不静默重新解码不永久令牌不过期, 只显掩码预览不显完整令牌不导出解码清单).
// 四节: 解码总览/已解码令牌/解码记录/解码设置, 未登录占位不冒充可重新解码, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_DECODE_SECTION_IDS = [
  "decode-overview", "decode-tokens", "decode-history", "decode-settings",
] as const;
export type TokenDecodeSectionId =
  (typeof TOKEN_DECODE_SECTION_IDS)[number];
export const TOKEN_DECODE_SECTION_LABELS_ZH:
  Record<TokenDecodeSectionId, string> = {
  "decode-overview": "解码总览",
  "decode-tokens": "已解码令牌",
  "decode-history": "解码记录",
  "decode-settings": "解码设置",
};
export const TOKEN_DECODE_SCOPES = ["mcp:read"] as const;
export const TOKEN_DECODE_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const TOKEN_DECODE_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  token_ttl_days_min: 1, token_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_token_count_min: 1, max_token_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface TokenDecodeSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenDecodeClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenDecodeSectionEntry[];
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
  token_decode_required: boolean;
  masked_preview_only: boolean;
  decode_notice_lead_required: boolean;
  decode_reference_required: boolean;
  decode_timeout_escalation_required: boolean;
  decode_spec_required: boolean;
  decode_checksum_required: boolean;
  decode_unique_required: boolean;
  decode_no_reuse_after_revoke_required: boolean;
  decode_immutable_required: boolean;
  decode_audit_trail_required: boolean;
  decode_name_required: boolean;
  decode_alphabet_pinned_required: boolean;
  decode_ascii_only_required: boolean;
  decode_length_pinned_required: boolean;
  decode_url_safe_required: boolean;
  decode_no_ambiguous_chars_required: boolean;
  decode_case_sensitive_required: boolean;
  decode_no_padding_required: boolean;
  decode_canonical_form_required: boolean;
  decode_not_auth_required: boolean;
  decode_unicode_allowed_enabled: boolean;
  decode_duplicate_allowed: boolean;
  decode_reuse_after_revoke_enabled: boolean;
  decode_contains_credential_enabled: boolean;
  decode_freeform_enabled: boolean;
  decode_whitespace_allowed_enabled: boolean;
  decode_homoglyph_allowed_enabled: boolean;
  priority_jumping_enabled: boolean;
  auto_redecode_without_confirmation: boolean;
  decode_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_decode_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  decode_pagination_required: boolean;
  export_token_decode_enabled: boolean;
  decode_notice_required: boolean;
  silent_redecode_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  decode_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  decode_deadline_days: number;
  decode_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_decode_available: boolean;
  history_available: boolean;
  redecode_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenDecodeVerdict {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_decode_required", "masked_preview_only", "decode_notice_lead_required", "decode_reference_required", "decode_timeout_escalation_required", "decode_spec_required", "decode_checksum_required", "decode_unique_required", "decode_no_reuse_after_revoke_required", "decode_immutable_required", "decode_audit_trail_required", "decode_name_required", "decode_alphabet_pinned_required", "decode_ascii_only_required", "decode_length_pinned_required", "decode_url_safe_required", "decode_no_ambiguous_chars_required", "decode_case_sensitive_required", "decode_no_padding_required", "decode_canonical_form_required", "decode_not_auth_required", "decode_unicode_allowed_enabled", "decode_duplicate_allowed", "decode_reuse_after_revoke_enabled", "decode_contains_credential_enabled", "decode_freeform_enabled", "decode_whitespace_allowed_enabled", "decode_homoglyph_allowed_enabled", "priority_jumping_enabled", "auto_redecode_without_confirmation", "decode_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_decode_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "decode_pagination_required", "export_token_decode_enabled", "decode_notice_required", "silent_redecode_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "decode_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "decode_deadline_days", "decode_window_days", "review_interval_days", "max_token_count",
  "token_decode_available", "history_available", "redecode_available", "columns",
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

export function validateTokenDecodeClaim(
  input: unknown): TokenDecodeVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_decode_required", "masked_preview_only", "decode_notice_lead_required", "decode_reference_required", "decode_timeout_escalation_required", "decode_spec_required", "decode_checksum_required", "decode_unique_required", "decode_no_reuse_after_revoke_required", "decode_immutable_required", "decode_audit_trail_required", "decode_name_required", "decode_alphabet_pinned_required", "decode_ascii_only_required", "decode_length_pinned_required", "decode_url_safe_required", "decode_no_ambiguous_chars_required", "decode_case_sensitive_required", "decode_no_padding_required", "decode_canonical_form_required", "decode_not_auth_required", "decode_unicode_allowed_enabled", "decode_duplicate_allowed", "decode_reuse_after_revoke_enabled", "decode_contains_credential_enabled", "decode_freeform_enabled", "decode_whitespace_allowed_enabled", "decode_homoglyph_allowed_enabled", "priority_jumping_enabled", "auto_redecode_without_confirmation", "decode_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_decode_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "decode_pagination_required", "export_token_decode_enabled", "decode_notice_required", "silent_redecode_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_decode_available",
    "history_available", "redecode_available", "facade_ready", "accepted",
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
      TOKEN_DECODE_LIMITS.whitelist_tool_count_min,
      TOKEN_DECODE_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(TOKEN_DECODE_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/解码超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_decode_opened", "token_selling_opened",
    "never_expires", "decode_contains_credential_enabled", "decode_unicode_allowed_enabled", "decode_freeform_enabled", "decode_whitespace_allowed_enabled", "decode_homoglyph_allowed_enabled", "decode_duplicate_allowed", "decode_reuse_after_revoke_enabled", "export_token_decode_enabled", "silent_redecode_enabled", "full_token_display_enabled", "auto_redecode_without_confirmation", "priority_jumping_enabled", "decode_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新解码/解码提前通知/重新解码须确认/解码须引用原请求/解码超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "decode_pagination_required", "decode_notice_required", "token_decode_required", "masked_preview_only", "decode_notice_lead_required", "decode_reference_required", "decode_timeout_escalation_required", "decode_spec_required", "decode_checksum_required", "decode_unique_required", "decode_no_reuse_after_revoke_required", "decode_immutable_required", "decode_audit_trail_required", "decode_name_required", "decode_alphabet_pinned_required", "decode_ascii_only_required", "decode_length_pinned_required", "decode_url_safe_required", "decode_no_ambiguous_chars_required", "decode_case_sensitive_required", "decode_no_padding_required", "decode_canonical_form_required", "decode_not_auth_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_DECODE_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["decode_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["decode_deadline_days", 0, 365],
    ["decode_window_days", 1, 90],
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
  const decode = input.decode_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,decode,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+decode+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌解码三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "decode_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_decode_available", "history_available",
      "redecode_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "decode-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌解码入口可用恒等价已登录; 记录/重新解码恒须令牌解码入口可用
    const expectAvailable = true;
    if (typeof input.token_decode_available === "boolean" &&
        input.token_decode_available !== expectAvailable) {
      defects.push("token-decode-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_decode_available !== true) {
      defects.push("decode-history-without-token-entry");
    }
    if (input.redecode_available === true &&
        input.token_decode_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有已解码令牌恒重新解码可用, 不冒充挂着却无路可走
    if (isIntIn(decode, L.count_min, L.count_max) && decode > 0 &&
        input.redecode_available !== true) {
      defects.push("decode-without-redecode");
    }
  }
  // 顺序专有: 解码期限不超 TTL, 有已解码令牌时期限恒在重新解码窗内, 访客期限恒0
  if (isIntIn(input.decode_deadline_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.decode_deadline_days as number) > (input.token_ttl_days as number)) defects.push("decode-deadline-over-ttl");
  if (isIntIn(input.decode_token_count,0,999) && (input.decode_token_count as number)>0 && isIntIn(input.decode_deadline_days,0,365) && isIntIn(input.decode_window_days,1,90) && (input.decode_deadline_days as number) > (input.decode_window_days as number)) defects.push("decode-outside-window");
  if (!signedIn && input.decode_deadline_days !== 0) defects.push("guest-decode-deadline-nonzero");
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== TOKEN_DECODE_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = TOKEN_DECODE_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== TOKEN_DECODE_SECTION_LABELS_ZH[wantId]) {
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
    if (!(TOKEN_DECODE_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTokenDecodeClaim(): TokenDecodeClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "decode-overview",
    sections: TOKEN_DECODE_SECTION_IDS.map((id, i) => ({
      id, label_zh: TOKEN_DECODE_SECTION_LABELS_ZH[id],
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
    token_decode_required: true,
    masked_preview_only: true,
    decode_notice_lead_required: true,
    decode_reference_required: true,
    decode_timeout_escalation_required: true,
    decode_spec_required: true, decode_checksum_required: true, decode_unique_required: true, decode_no_reuse_after_revoke_required: true, decode_immutable_required: true, decode_audit_trail_required: true, decode_name_required: true, decode_alphabet_pinned_required: true, decode_ascii_only_required: true, decode_length_pinned_required: true, decode_url_safe_required: true, decode_no_ambiguous_chars_required: true, decode_case_sensitive_required: true, decode_no_padding_required: true, decode_canonical_form_required: true, decode_not_auth_required: true, decode_unicode_allowed_enabled: false, decode_duplicate_allowed: false, decode_reuse_after_revoke_enabled: false, decode_contains_credential_enabled: false, decode_freeform_enabled: false, decode_whitespace_allowed_enabled: false, decode_homoglyph_allowed_enabled: false, priority_jumping_enabled: false,
    auto_redecode_without_confirmation: false,
    decode_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_decode_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    decode_pagination_required: true,
    export_token_decode_enabled: false,
    decode_notice_required: true,
    silent_redecode_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    decode_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    decode_deadline_days: 0,
    decode_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_decode_available: false,
    history_available: false,
    redecode_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenDecodeLayout(claim: unknown): string[][] {
  if (!validateTokenDecodeClaim(claim).ok) return [];
  const c = claim as TokenDecodeClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenDecodeSummary(claim: unknown): string {
  if (!validateTokenDecodeClaim(claim).ok) return "";
  const c = claim as TokenDecodeClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无已解码令牌 · 登录后手动重新解码令牌（只读 mcp:read·解码提前通知·重新解码须手动确认·解码须引用原请求·解码超时须升级·解码规范固定·解码固定URL安全·解码表钉死无填充·规范形式恒守·解码不等于验证不能单独鉴权·不许非ASCII字符·无易混字符·大小写敏感·不自由改解码不含空白同形字、唯一不可篡改、撤销后不复用、解码不含凭证值恒守不许插队·不自动重新解码·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 已解码令牌 ${c.decode_token_count}`;
  return c.token_decode_available ? `${base} · 可手动重新解码令牌`
    : `${base} · 令牌解码入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenDecode(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenDecodeClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenDecodeClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_DECODE_LIMITS.max_devices_min,
        TOKEN_DECODE_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_DECODE_LIMITS.token_ttl_days_min,
        TOKEN_DECODE_LIMITS.token_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_DECODE_LIMITS.review_interval_days_min,
        TOKEN_DECODE_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_DECODE_LIMITS.columns_min,
        TOKEN_DECODE_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.decode_deadline_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_decode_available = available;
    claim.history_available = available;
    claim.redecode_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenDecodeClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
