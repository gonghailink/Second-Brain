// Cockpit token error core — 令牌错误处理面 (与 token-leak 分工: 那核管防泄漏面, 本核管令牌错误面(错误信息统一/错误码钉死/不区分存在性/不含堆栈/日志脱敏/可重试分类); 与 token-compare 分工: 那核管比对本身(全长/规范形式), 本核管令牌错误处理本身(无论匹配位置工作量恒等/缺失也须哑比对/无秘密相关分支/耗时不随匹配长度变/不许位置泄漏)(防时序泄漏/全长错误处理不许短路截断/只错误处理规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/错误处理不是秘密不能单独鉴权/不宽松错误处理/不含凭证值)/错误令牌/错误记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显错误处理状态与掩码预览, 自动重新核错误/静默重新核错误/错误处理延期恒不开, 错误处理变更须引用原请求、错误处理超时须升级、错误信息统一不泄漏细节·错误码钉死·错误不区分存在性·错误不含堆栈·错误日志须脱敏·错误须可重试分类·须全长核错误不许短路截断·只核错误规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·错误处理不是秘密不能单独鉴权·不自由改错误处理不含空白同形字、唯一不可篡改、撤销后不复用、错误处理不含凭证值恒守不许插队·不自动重新核错误, 令牌值恒不存不显不导出, 错误处理面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新核错误, 错误处理变更恒须提前通知、重新核错误恒须手动确认、错误处理变更须引用原请求、错误处理超时须升级、错误信息统一不泄漏细节·错误码钉死·错误不区分存在性·错误不含堆栈·错误日志须脱敏·错误须可重试分类·须全长核错误不许短路截断·只核错误规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·错误处理不是秘密不能单独鉴权·不自由改错误处理不含空白同形字、唯一不可篡改、撤销后不复用、错误处理不含凭证值恒守不许插队·不自动重新核错误, 不自动重新核错误不静默重新核错误不永久令牌不过期, 只显掩码预览不显完整令牌不导出错误处理清单).
// 四节: 错误总览/错误令牌/错误记录/错误设置, 未登录占位不冒充可重新核错误, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_CHARSET_SECTION_IDS = [
  "error-overview", "error-tokens", "error-history", "error-settings",
] as const;
export type TokenErrorSectionId =
  (typeof TOKEN_CHARSET_SECTION_IDS)[number];
export const TOKEN_CHARSET_SECTION_LABELS_ZH:
  Record<TokenErrorSectionId, string> = {
  "error-overview": "错误总览",
  "error-tokens": "错误令牌",
  "error-history": "错误记录",
  "error-settings": "错误设置",
};
export const TOKEN_CHARSET_SCOPES = ["mcp:read"] as const;
export const TOKEN_CHARSET_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const TOKEN_CHARSET_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  token_ttl_days_min: 1, token_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_token_count_min: 1, max_token_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface TokenErrorSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenErrorClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenErrorSectionEntry[];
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
  token_error_required: boolean;
  masked_preview_only: boolean;
  error_notice_lead_required: boolean;
  error_reference_required: boolean;
  error_timeout_escalation_required: boolean;
  error_uniform_message_required: boolean;
  error_checksum_required: boolean;
  error_unique_required: boolean;
  error_no_reuse_after_revoke_required: boolean;
  error_immutable_required: boolean;
  error_audit_trail_required: boolean;
  error_full_length_required: boolean;
  error_canonical_only_required: boolean;
  error_zero_width_stripped_required: boolean;
  error_whitespace_trimmed_required: boolean;
  error_homoglyph_rejected_required: boolean;
  error_case_sensitive_required: boolean;
  error_retryable_classified_required: boolean;
  error_original_preserved_required: boolean;
  error_mismatch_blocks_required: boolean;
  error_not_secret_required: boolean;
  error_no_detail_required: boolean;
  error_no_existence_distinction_required: boolean;
  error_log_redacted_required: boolean;
  error_code_pinned_required: boolean;
  error_stack_shown_opened: boolean;
  error_detail_shown_opened: boolean;
  error_early_exit_opened: boolean;
  error_duplicate_allowed: boolean;
  error_reuse_after_revoke_enabled: boolean;
  error_contains_credential_enabled: boolean;
  error_loose_enabled: boolean;
  error_truncated_enabled: boolean;
  error_existence_distinction_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_error_recheck_without_confirmation: boolean;
  error_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_error_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  error_pagination_required: boolean;
  export_token_error_enabled: boolean;
  error_notice_required: boolean;
  silent_error_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  error_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  error_deadline_days: number;
  error_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_error_available: boolean;
  history_available: boolean;
  reerror_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenErrorVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function errorKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_error_required", "masked_preview_only", "error_notice_lead_required", "error_reference_required", "error_timeout_escalation_required", "error_uniform_message_required", "error_checksum_required", "error_unique_required", "error_no_reuse_after_revoke_required", "error_immutable_required", "error_audit_trail_required", "error_full_length_required", "error_canonical_only_required", "error_zero_width_stripped_required", "error_whitespace_trimmed_required", "error_homoglyph_rejected_required", "error_case_sensitive_required", "error_retryable_classified_required", "error_original_preserved_required", "error_mismatch_blocks_required", "error_not_secret_required", "error_no_detail_required", "error_no_existence_distinction_required", "error_log_redacted_required", "error_code_pinned_required", "error_stack_shown_opened", "error_detail_shown_opened", "error_early_exit_opened", "error_duplicate_allowed", "error_reuse_after_revoke_enabled", "error_contains_credential_enabled", "error_loose_enabled", "error_truncated_enabled", "error_existence_distinction_opened", "priority_jumping_enabled", "auto_error_recheck_without_confirmation", "error_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_error_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "error_pagination_required", "export_token_error_enabled", "error_notice_required", "silent_error_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "error_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "error_deadline_days", "error_window_days", "review_interval_days", "max_token_count",
  "token_error_available", "history_available", "reerror_available", "columns",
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
    const errord = errorKey(k);
    if (seen.has(errord)) defects.push(`${prefix}duplicate-key:${errord}`);
    seen.add(errord);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenErrorClaim(
  input: unknown): TokenErrorVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_error_required", "masked_preview_only", "error_notice_lead_required", "error_reference_required", "error_timeout_escalation_required", "error_uniform_message_required", "error_checksum_required", "error_unique_required", "error_no_reuse_after_revoke_required", "error_immutable_required", "error_audit_trail_required", "error_full_length_required", "error_canonical_only_required", "error_zero_width_stripped_required", "error_whitespace_trimmed_required", "error_homoglyph_rejected_required", "error_case_sensitive_required", "error_retryable_classified_required", "error_original_preserved_required", "error_mismatch_blocks_required", "error_not_secret_required", "error_no_detail_required", "error_no_existence_distinction_required", "error_log_redacted_required", "error_code_pinned_required", "error_stack_shown_opened", "error_detail_shown_opened", "error_early_exit_opened", "error_duplicate_allowed", "error_reuse_after_revoke_enabled", "error_contains_credential_enabled", "error_loose_enabled", "error_truncated_enabled", "error_existence_distinction_opened", "priority_jumping_enabled", "auto_error_recheck_without_confirmation", "error_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_error_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "error_pagination_required", "export_token_error_enabled", "error_notice_required", "silent_error_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_error_available",
    "history_available", "reerror_available", "facade_ready", "accepted",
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
      TOKEN_CHARSET_LIMITS.whitelist_tool_count_min,
      TOKEN_CHARSET_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(TOKEN_CHARSET_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/错误处理超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_error_opened", "token_selling_opened",
    "never_expires", "error_contains_credential_enabled", "error_early_exit_opened", "error_loose_enabled", "error_truncated_enabled", "error_existence_distinction_opened", "error_stack_shown_opened", "error_detail_shown_opened", "error_duplicate_allowed", "error_reuse_after_revoke_enabled", "export_token_error_enabled", "silent_error_recheck_enabled", "full_token_display_enabled", "auto_error_recheck_without_confirmation", "priority_jumping_enabled", "error_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新核错误/错误处理提前通知/重新核错误须确认/错误处理须引用原请求/错误处理超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "error_pagination_required", "error_notice_required", "token_error_required", "masked_preview_only", "error_notice_lead_required", "error_reference_required", "error_timeout_escalation_required", "error_uniform_message_required", "error_checksum_required", "error_unique_required", "error_no_reuse_after_revoke_required", "error_immutable_required", "error_audit_trail_required", "error_full_length_required", "error_canonical_only_required", "error_zero_width_stripped_required", "error_whitespace_trimmed_required", "error_homoglyph_rejected_required", "error_case_sensitive_required", "error_retryable_classified_required", "error_original_preserved_required", "error_mismatch_blocks_required", "error_not_secret_required", "error_no_detail_required", "error_no_existence_distinction_required", "error_log_redacted_required", "error_code_pinned_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_CHARSET_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["error_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["error_deadline_days", 0, 365],
    ["error_window_days", 1, 90],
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
  const error = input.error_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,error,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+error+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌错误处理三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "error_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_error_available", "history_available",
      "reerror_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "error-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌错误处理入口可用恒等价已登录; 记录/重新核错误恒须令牌错误处理入口可用
    const expectAvailable = true;
    if (typeof input.token_error_available === "boolean" &&
        input.token_error_available !== expectAvailable) {
      defects.push("token-error-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_error_available !== true) {
      defects.push("error-history-without-token-entry");
    }
    if (input.reerror_available === true &&
        input.token_error_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有错误令牌恒重新核错误可用, 不冒充挂着却无路可走
    if (isIntIn(error, L.count_min, L.count_max) && error > 0 &&
        input.reerror_available !== true) {
      defects.push("error-without-reerror");
    }
  }
  // 顺序专有: 错误处理期限不超 TTL, 有错误令牌时期限恒在重新核错误窗内, 访客期限恒0
  if (isIntIn(input.error_deadline_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.error_deadline_days as number) > (input.token_ttl_days as number)) defects.push("error-deadline-over-ttl");
  if (isIntIn(input.error_token_count,0,999) && (input.error_token_count as number)>0 && isIntIn(input.error_deadline_days,0,365) && isIntIn(input.error_window_days,1,90) && (input.error_deadline_days as number) > (input.error_window_days as number)) defects.push("error-outside-window");
  if (!signedIn && input.error_deadline_days !== 0) defects.push("guest-error-deadline-nonzero");
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== TOKEN_CHARSET_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = TOKEN_CHARSET_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== TOKEN_CHARSET_SECTION_LABELS_ZH[wantId]) {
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
    if (!(TOKEN_CHARSET_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTokenErrorClaim(): TokenErrorClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "error-overview",
    sections: TOKEN_CHARSET_SECTION_IDS.map((id, i) => ({
      id, label_zh: TOKEN_CHARSET_SECTION_LABELS_ZH[id],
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
    token_error_required: true,
    masked_preview_only: true,
    error_notice_lead_required: true,
    error_reference_required: true,
    error_timeout_escalation_required: true,
    error_uniform_message_required: true, error_checksum_required: true, error_unique_required: true, error_no_reuse_after_revoke_required: true, error_immutable_required: true, error_audit_trail_required: true, error_full_length_required: true, error_canonical_only_required: true, error_zero_width_stripped_required: true, error_whitespace_trimmed_required: true, error_homoglyph_rejected_required: true, error_case_sensitive_required: true, error_retryable_classified_required: true, error_original_preserved_required: true, error_mismatch_blocks_required: true, error_not_secret_required: true, error_no_detail_required: true, error_no_existence_distinction_required: true, error_log_redacted_required: true, error_code_pinned_required: true, error_stack_shown_opened: false, error_detail_shown_opened: false, error_early_exit_opened: false, error_duplicate_allowed: false, error_reuse_after_revoke_enabled: false, error_contains_credential_enabled: false, error_loose_enabled: false, error_truncated_enabled: false, error_existence_distinction_opened: false, priority_jumping_enabled: false,
    auto_error_recheck_without_confirmation: false,
    error_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_error_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    error_pagination_required: true,
    export_token_error_enabled: false,
    error_notice_required: true,
    silent_error_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    error_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    error_deadline_days: 0,
    error_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_error_available: false,
    history_available: false,
    reerror_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenErrorLayout(claim: unknown): string[][] {
  if (!validateTokenErrorClaim(claim).ok) return [];
  const c = claim as TokenErrorClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenErrorSummary(claim: unknown): string {
  if (!validateTokenErrorClaim(claim).ok) return "";
  const c = claim as TokenErrorClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无错误令牌 · 登录后手动重新核错误令牌（只读 mcp:read·错误处理提前通知·重新核错误须手动确认·错误处理须引用原请求·错误处理超时须升级·错误信息统一不泄漏细节·错误码钉死·错误不区分存在性·错误不含堆栈·错误日志须脱敏·错误须可重试分类·须全长核错误不许短路截断·只核错误规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·错误处理不是秘密不能单独鉴权·不自由改错误处理不含空白同形字、唯一不可篡改、撤销后不复用、错误处理不含凭证值恒守不许插队·不自动重新核错误·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 错误令牌 ${c.error_token_count}`;
  return c.token_error_available ? `${base} · 可手动重新核错误令牌`
    : `${base} · 令牌错误处理入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenError(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenErrorClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenErrorClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_CHARSET_LIMITS.max_devices_min,
        TOKEN_CHARSET_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_CHARSET_LIMITS.token_ttl_days_min,
        TOKEN_CHARSET_LIMITS.token_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_CHARSET_LIMITS.review_interval_days_min,
        TOKEN_CHARSET_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_CHARSET_LIMITS.columns_min,
        TOKEN_CHARSET_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.error_deadline_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_error_available = available;
    claim.history_available = available;
    claim.reerror_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenErrorClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
