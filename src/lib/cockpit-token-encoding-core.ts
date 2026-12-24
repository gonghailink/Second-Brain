// Cockpit token encoding core — 令牌编码面 (与 token-version 分工: 那核管版本本身(单调递增/兼容窗), 本核管令牌编码本身(算法钉死/规范形式恒守/URL安全无填充/算法钉死无填充·不截断恒守/编码不是秘密不能单独鉴权·不许替代编码/往返无损/严格解码/不自由改编码/不含空白同形字/不含凭证值)/已编码令牌/编码记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显编码状态与掩码预览, 自动重新编码/静默重新编码/编码延期恒不开, 编码变更须引用原请求、编码超时须升级、编码规范固定·编码固定URL安全·规范形式恒守·算法钉死无填充·不截断恒守·编码不是秘密不能单独鉴权·不许替代编码·往返无损·严格解码·不自由改编码不含空白同形字、唯一不可篡改、撤销后不复用、编码不含凭证值恒守不许插队·不自动重新编码, 令牌值恒不存不显不导出, 编码面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新编码, 编码变更恒须提前通知、重新编码恒须手动确认、编码变更须引用原请求、编码超时须升级、编码规范固定·编码固定URL安全·规范形式恒守·算法钉死无填充·不截断恒守·编码不是秘密不能单独鉴权·不许替代编码·往返无损·严格解码·不自由改编码不含空白同形字、唯一不可篡改、撤销后不复用、编码不含凭证值恒守不许插队·不自动重新编码, 不自动重新编码不静默重新编码不永久令牌不过期, 只显掩码预览不显完整令牌不导出编码清单).
// 四节: 编码总览/已编码令牌/编码记录/编码设置, 未登录占位不冒充可重新编码, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_ENCODING_SECTION_IDS = [
  "encoding-overview", "encoding-tokens", "encoding-history", "encoding-settings",
] as const;
export type TokenEncodingSectionId =
  (typeof TOKEN_ENCODING_SECTION_IDS)[number];
export const TOKEN_ENCODING_SECTION_LABELS_ZH:
  Record<TokenEncodingSectionId, string> = {
  "encoding-overview": "编码总览",
  "encoding-tokens": "已编码令牌",
  "encoding-history": "编码记录",
  "encoding-settings": "编码设置",
};
export const TOKEN_ENCODING_SCOPES = ["mcp:read"] as const;
export const TOKEN_ENCODING_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const TOKEN_ENCODING_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  token_ttl_days_min: 1, token_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_token_count_min: 1, max_token_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface TokenEncodingSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenEncodingClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenEncodingSectionEntry[];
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
  token_encoding_required: boolean;
  masked_preview_only: boolean;
  encoding_notice_lead_required: boolean;
  encoding_reference_required: boolean;
  encoding_timeout_escalation_required: boolean;
  encoding_spec_required: boolean;
  encoding_checksum_required: boolean;
  encoding_unique_required: boolean;
  encoding_no_reuse_after_revoke_required: boolean;
  encoding_immutable_required: boolean;
  encoding_audit_trail_required: boolean;
  encoding_name_required: boolean;
  encoding_algorithm_pinned_required: boolean;
  encoding_canonical_form_required: boolean;
  encoding_length_pinned_required: boolean;
  encoding_url_safe_required: boolean;
  encoding_roundtrip_lossless_required: boolean;
  encoding_strict_decode_required: boolean;
  encoding_no_padding_required: boolean;
  encoding_no_truncation_required: boolean;
  encoding_not_secret_required: boolean;
  encoding_alternate_allowed_enabled: boolean;
  encoding_duplicate_allowed: boolean;
  encoding_reuse_after_revoke_enabled: boolean;
  encoding_contains_credential_enabled: boolean;
  encoding_freeform_enabled: boolean;
  encoding_whitespace_allowed_enabled: boolean;
  encoding_homoglyph_allowed_enabled: boolean;
  priority_jumping_enabled: boolean;
  auto_reencode_without_confirmation: boolean;
  encoding_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_encoding_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  encoding_pagination_required: boolean;
  export_token_encoding_enabled: boolean;
  encoding_notice_required: boolean;
  silent_reencode_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  encoding_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  encoding_deadline_days: number;
  encoding_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_encoding_available: boolean;
  history_available: boolean;
  reencode_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenEncodingVerdict {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_encoding_required", "masked_preview_only", "encoding_notice_lead_required", "encoding_reference_required", "encoding_timeout_escalation_required", "encoding_spec_required", "encoding_checksum_required", "encoding_unique_required", "encoding_no_reuse_after_revoke_required", "encoding_immutable_required", "encoding_audit_trail_required", "encoding_name_required", "encoding_algorithm_pinned_required", "encoding_canonical_form_required", "encoding_length_pinned_required", "encoding_url_safe_required", "encoding_roundtrip_lossless_required", "encoding_strict_decode_required", "encoding_no_padding_required", "encoding_no_truncation_required", "encoding_not_secret_required", "encoding_alternate_allowed_enabled", "encoding_duplicate_allowed", "encoding_reuse_after_revoke_enabled", "encoding_contains_credential_enabled", "encoding_freeform_enabled", "encoding_whitespace_allowed_enabled", "encoding_homoglyph_allowed_enabled", "priority_jumping_enabled", "auto_reencode_without_confirmation", "encoding_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_encoding_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "encoding_pagination_required", "export_token_encoding_enabled", "encoding_notice_required", "silent_reencode_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "encoding_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "encoding_deadline_days", "encoding_window_days", "review_interval_days", "max_token_count",
  "token_encoding_available", "history_available", "reencode_available", "columns",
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

export function validateTokenEncodingClaim(
  input: unknown): TokenEncodingVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_encoding_required", "masked_preview_only", "encoding_notice_lead_required", "encoding_reference_required", "encoding_timeout_escalation_required", "encoding_spec_required", "encoding_checksum_required", "encoding_unique_required", "encoding_no_reuse_after_revoke_required", "encoding_immutable_required", "encoding_audit_trail_required", "encoding_name_required", "encoding_algorithm_pinned_required", "encoding_canonical_form_required", "encoding_length_pinned_required", "encoding_url_safe_required", "encoding_roundtrip_lossless_required", "encoding_strict_decode_required", "encoding_no_padding_required", "encoding_no_truncation_required", "encoding_not_secret_required", "encoding_alternate_allowed_enabled", "encoding_duplicate_allowed", "encoding_reuse_after_revoke_enabled", "encoding_contains_credential_enabled", "encoding_freeform_enabled", "encoding_whitespace_allowed_enabled", "encoding_homoglyph_allowed_enabled", "priority_jumping_enabled", "auto_reencode_without_confirmation", "encoding_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_encoding_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "encoding_pagination_required", "export_token_encoding_enabled", "encoding_notice_required", "silent_reencode_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_encoding_available",
    "history_available", "reencode_available", "facade_ready", "accepted",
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
      TOKEN_ENCODING_LIMITS.whitelist_tool_count_min,
      TOKEN_ENCODING_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(TOKEN_ENCODING_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/编码超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_encoding_opened", "token_selling_opened",
    "never_expires", "encoding_contains_credential_enabled", "encoding_alternate_allowed_enabled", "encoding_freeform_enabled", "encoding_whitespace_allowed_enabled", "encoding_homoglyph_allowed_enabled", "encoding_duplicate_allowed", "encoding_reuse_after_revoke_enabled", "export_token_encoding_enabled", "silent_reencode_enabled", "full_token_display_enabled", "auto_reencode_without_confirmation", "priority_jumping_enabled", "encoding_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新编码/编码提前通知/重新编码须确认/编码须引用原请求/编码超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "encoding_pagination_required", "encoding_notice_required", "token_encoding_required", "masked_preview_only", "encoding_notice_lead_required", "encoding_reference_required", "encoding_timeout_escalation_required", "encoding_spec_required", "encoding_checksum_required", "encoding_unique_required", "encoding_no_reuse_after_revoke_required", "encoding_immutable_required", "encoding_audit_trail_required", "encoding_name_required", "encoding_algorithm_pinned_required", "encoding_canonical_form_required", "encoding_length_pinned_required", "encoding_url_safe_required", "encoding_roundtrip_lossless_required", "encoding_strict_decode_required", "encoding_no_padding_required", "encoding_no_truncation_required", "encoding_not_secret_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_ENCODING_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["encoding_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["encoding_deadline_days", 0, 365],
    ["encoding_window_days", 1, 90],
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
  const encoding = input.encoding_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,encoding,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+encoding+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌编码三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "encoding_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_encoding_available", "history_available",
      "reencode_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "encoding-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌编码入口可用恒等价已登录; 记录/重新编码恒须令牌编码入口可用
    const expectAvailable = true;
    if (typeof input.token_encoding_available === "boolean" &&
        input.token_encoding_available !== expectAvailable) {
      defects.push("token-encoding-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_encoding_available !== true) {
      defects.push("encoding-history-without-token-entry");
    }
    if (input.reencode_available === true &&
        input.token_encoding_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有已编码令牌恒重新编码可用, 不冒充挂着却无路可走
    if (isIntIn(encoding, L.count_min, L.count_max) && encoding > 0 &&
        input.reencode_available !== true) {
      defects.push("encoding-without-reencode");
    }
  }
  // 顺序专有: 编码期限不超 TTL, 有已编码令牌时期限恒在重新编码窗内, 访客期限恒0
  if (isIntIn(input.encoding_deadline_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.encoding_deadline_days as number) > (input.token_ttl_days as number)) defects.push("encoding-deadline-over-ttl");
  if (isIntIn(input.encoding_token_count,0,999) && (input.encoding_token_count as number)>0 && isIntIn(input.encoding_deadline_days,0,365) && isIntIn(input.encoding_window_days,1,90) && (input.encoding_deadline_days as number) > (input.encoding_window_days as number)) defects.push("encoding-outside-window");
  if (!signedIn && input.encoding_deadline_days !== 0) defects.push("guest-encoding-deadline-nonzero");
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== TOKEN_ENCODING_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = TOKEN_ENCODING_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== TOKEN_ENCODING_SECTION_LABELS_ZH[wantId]) {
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
    if (!(TOKEN_ENCODING_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTokenEncodingClaim(): TokenEncodingClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "encoding-overview",
    sections: TOKEN_ENCODING_SECTION_IDS.map((id, i) => ({
      id, label_zh: TOKEN_ENCODING_SECTION_LABELS_ZH[id],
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
    token_encoding_required: true,
    masked_preview_only: true,
    encoding_notice_lead_required: true,
    encoding_reference_required: true,
    encoding_timeout_escalation_required: true,
    encoding_spec_required: true, encoding_checksum_required: true, encoding_unique_required: true, encoding_no_reuse_after_revoke_required: true, encoding_immutable_required: true, encoding_audit_trail_required: true, encoding_name_required: true, encoding_algorithm_pinned_required: true, encoding_canonical_form_required: true, encoding_length_pinned_required: true, encoding_url_safe_required: true, encoding_roundtrip_lossless_required: true, encoding_strict_decode_required: true, encoding_no_padding_required: true, encoding_no_truncation_required: true, encoding_not_secret_required: true, encoding_alternate_allowed_enabled: false, encoding_duplicate_allowed: false, encoding_reuse_after_revoke_enabled: false, encoding_contains_credential_enabled: false, encoding_freeform_enabled: false, encoding_whitespace_allowed_enabled: false, encoding_homoglyph_allowed_enabled: false, priority_jumping_enabled: false,
    auto_reencode_without_confirmation: false,
    encoding_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_encoding_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    encoding_pagination_required: true,
    export_token_encoding_enabled: false,
    encoding_notice_required: true,
    silent_reencode_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    encoding_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    encoding_deadline_days: 0,
    encoding_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_encoding_available: false,
    history_available: false,
    reencode_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenEncodingLayout(claim: unknown): string[][] {
  if (!validateTokenEncodingClaim(claim).ok) return [];
  const c = claim as TokenEncodingClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenEncodingSummary(claim: unknown): string {
  if (!validateTokenEncodingClaim(claim).ok) return "";
  const c = claim as TokenEncodingClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无已编码令牌 · 登录后手动重新编码令牌（只读 mcp:read·编码提前通知·重新编码须手动确认·编码须引用原请求·编码超时须升级·编码规范固定·编码固定URL安全·规范形式恒守·算法钉死无填充·不截断恒守·编码不是秘密不能单独鉴权·不许替代编码·往返无损·严格解码·不自由改编码不含空白同形字、唯一不可篡改、撤销后不复用、编码不含凭证值恒守不许插队·不自动重新编码·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 已编码令牌 ${c.encoding_token_count}`;
  return c.token_encoding_available ? `${base} · 可手动重新编码令牌`
    : `${base} · 令牌编码入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenEncoding(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenEncodingClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenEncodingClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_ENCODING_LIMITS.max_devices_min,
        TOKEN_ENCODING_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_ENCODING_LIMITS.token_ttl_days_min,
        TOKEN_ENCODING_LIMITS.token_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_ENCODING_LIMITS.review_interval_days_min,
        TOKEN_ENCODING_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_ENCODING_LIMITS.columns_min,
        TOKEN_ENCODING_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.encoding_deadline_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_encoding_available = available;
    claim.history_available = available;
    claim.reencode_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenEncodingClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
