// Cockpit token backoff core — 令牌退避面 (与 token-leak 分工: 那核管防泄漏面, 本核管令牌退避面(退避次数有上限/退避加抖动/幂等/只重试可重试错误/总期限有上限/不无限重试); 与 token-compare 分工: 那核管比对本身(全长/规范形式), 本核管令牌退避本身(无论匹配位置工作量恒等/缺失也须哑比对/无秘密相关分支/耗时不随匹配长度变/不许位置泄漏)(防时序泄漏/全长退避不许短路截断/只退避规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/退避不是秘密不能单独鉴权/不宽松退避/不含凭证值)/退避令牌/退避记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显退避状态与掩码预览, 自动重新退避/静默重新退避/退避延期恒不开, 退避变更须引用原请求、退避超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·须尊重Retry-After·延迟单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动·退避须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无退避重试风暴·须全长核退避不许短路截断·只核退避规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·退避不是秘密不能单独鉴权·不自由改退避不含空白同形字、唯一不可篡改、撤销后不复用、退避不含凭证值恒守不许插队·不自动重新退避, 令牌值恒不存不显不导出, 退避面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新退避, 退避变更恒须提前通知、重新退避恒须手动确认、退避变更须引用原请求、退避超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·须尊重Retry-After·延迟单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动·退避须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无退避重试风暴·须全长核退避不许短路截断·只核退避规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·退避不是秘密不能单独鉴权·不自由改退避不含空白同形字、唯一不可篡改、撤销后不复用、退避不含凭证值恒守不许插队·不自动重新退避, 不自动重新退避不静默重新退避不永久令牌不过期, 只显掩码预览不显完整令牌不导出退避清单).
// 四节: 退避总览/退避令牌/退避记录/退避设置, 未登录占位不冒充可重新退避, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_CHARSET_SECTION_IDS = [
  "backoff-overview", "backoff-tokens", "backoff-history", "backoff-settings",
] as const;
export type TokenBackoffSectionId =
  (typeof TOKEN_CHARSET_SECTION_IDS)[number];
export const TOKEN_CHARSET_SECTION_LABELS_ZH:
  Record<TokenBackoffSectionId, string> = {
  "backoff-overview": "退避总览",
  "backoff-tokens": "退避令牌",
  "backoff-history": "退避记录",
  "backoff-settings": "退避设置",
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

export interface TokenBackoffSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenBackoffClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenBackoffSectionEntry[];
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
  token_backoff_required: boolean;
  masked_preview_only: boolean;
  backoff_notice_lead_required: boolean;
  backoff_reference_required: boolean;
  backoff_timeout_escalation_required: boolean;
  backoff_bounded_required: boolean;
  backoff_checksum_required: boolean;
  backoff_unique_required: boolean;
  backoff_no_reuse_after_revoke_required: boolean;
  backoff_immutable_required: boolean;
  backoff_audit_trail_required: boolean;
  backoff_full_length_required: boolean;
  backoff_canonical_only_required: boolean;
  backoff_zero_width_stripped_required: boolean;
  backoff_whitespace_trimmed_required: boolean;
  backoff_homoglyph_rejected_required: boolean;
  backoff_case_sensitive_required: boolean;
  backoff_deadline_capped_required: boolean;
  backoff_original_preserved_required: boolean;
  backoff_mismatch_blocks_required: boolean;
  backoff_not_secret_required: boolean;
  backoff_delay_required: boolean;
  backoff_jitter_required: boolean;
  backoff_exponential_required: boolean;
  backoff_base_delay_pinned_required: boolean;
  backoff_max_delay_capped_required: boolean;
  backoff_multiplier_pinned_required: boolean;
  backoff_full_jitter_required: boolean;
  backoff_respect_retry_after_required: boolean;
  backoff_monotonic_required: boolean;
  backoff_idempotency_required: boolean;
  backoff_only_retryable_required: boolean;
  backoff_infinite_opened: boolean;
  backoff_non_retryable_opened: boolean;
  backoff_early_exit_opened: boolean;
  backoff_duplicate_allowed: boolean;
  backoff_reuse_after_revoke_enabled: boolean;
  backoff_contains_credential_enabled: boolean;
  backoff_loose_enabled: boolean;
  backoff_truncated_enabled: boolean;
  backoff_immediate_storm_opened: boolean;
  backoff_fixed_interval_opened: boolean;
  backoff_immediate_opened: boolean;
  backoff_unbounded_delay_opened: boolean;
  backoff_no_jitter_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_backoff_recheck_without_confirmation: boolean;
  backoff_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_backoff_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  backoff_pagination_required: boolean;
  export_token_backoff_enabled: boolean;
  backoff_notice_required: boolean;
  silent_backoff_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  backoff_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  backoff_deadline_days: number;
  backoff_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_backoff_available: boolean;
  history_available: boolean;
  rebackoff_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenBackoffVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function backoffKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_backoff_required", "masked_preview_only", "backoff_notice_lead_required", "backoff_reference_required", "backoff_timeout_escalation_required", "backoff_bounded_required", "backoff_checksum_required", "backoff_unique_required", "backoff_no_reuse_after_revoke_required", "backoff_immutable_required", "backoff_audit_trail_required", "backoff_full_length_required", "backoff_canonical_only_required", "backoff_zero_width_stripped_required", "backoff_whitespace_trimmed_required", "backoff_homoglyph_rejected_required", "backoff_case_sensitive_required", "backoff_deadline_capped_required", "backoff_original_preserved_required", "backoff_mismatch_blocks_required", "backoff_not_secret_required", "backoff_delay_required", "backoff_jitter_required", "backoff_exponential_required", "backoff_base_delay_pinned_required", "backoff_max_delay_capped_required", "backoff_multiplier_pinned_required", "backoff_full_jitter_required", "backoff_respect_retry_after_required", "backoff_monotonic_required", "backoff_idempotency_required", "backoff_only_retryable_required", "backoff_infinite_opened", "backoff_non_retryable_opened", "backoff_early_exit_opened", "backoff_duplicate_allowed", "backoff_reuse_after_revoke_enabled", "backoff_contains_credential_enabled", "backoff_loose_enabled", "backoff_truncated_enabled", "backoff_immediate_storm_opened", "backoff_fixed_interval_opened", "backoff_immediate_opened", "backoff_unbounded_delay_opened", "backoff_no_jitter_opened", "priority_jumping_enabled", "auto_backoff_recheck_without_confirmation", "backoff_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_backoff_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "backoff_pagination_required", "export_token_backoff_enabled", "backoff_notice_required", "silent_backoff_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "backoff_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "backoff_deadline_days", "backoff_window_days", "review_interval_days", "max_token_count",
  "token_backoff_available", "history_available", "rebackoff_available", "columns",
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
    const backoffd = backoffKey(k);
    if (seen.has(backoffd)) defects.push(`${prefix}duplicate-key:${backoffd}`);
    seen.add(backoffd);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenBackoffClaim(
  input: unknown): TokenBackoffVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_backoff_required", "masked_preview_only", "backoff_notice_lead_required", "backoff_reference_required", "backoff_timeout_escalation_required", "backoff_bounded_required", "backoff_checksum_required", "backoff_unique_required", "backoff_no_reuse_after_revoke_required", "backoff_immutable_required", "backoff_audit_trail_required", "backoff_full_length_required", "backoff_canonical_only_required", "backoff_zero_width_stripped_required", "backoff_whitespace_trimmed_required", "backoff_homoglyph_rejected_required", "backoff_case_sensitive_required", "backoff_deadline_capped_required", "backoff_original_preserved_required", "backoff_mismatch_blocks_required", "backoff_not_secret_required", "backoff_delay_required", "backoff_jitter_required", "backoff_exponential_required", "backoff_base_delay_pinned_required", "backoff_max_delay_capped_required", "backoff_multiplier_pinned_required", "backoff_full_jitter_required", "backoff_respect_retry_after_required", "backoff_monotonic_required", "backoff_idempotency_required", "backoff_only_retryable_required", "backoff_infinite_opened", "backoff_non_retryable_opened", "backoff_early_exit_opened", "backoff_duplicate_allowed", "backoff_reuse_after_revoke_enabled", "backoff_contains_credential_enabled", "backoff_loose_enabled", "backoff_truncated_enabled", "backoff_immediate_storm_opened", "backoff_fixed_interval_opened", "backoff_immediate_opened", "backoff_unbounded_delay_opened", "backoff_no_jitter_opened", "priority_jumping_enabled", "auto_backoff_recheck_without_confirmation", "backoff_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_backoff_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "backoff_pagination_required", "export_token_backoff_enabled", "backoff_notice_required", "silent_backoff_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_backoff_available",
    "history_available", "rebackoff_available", "facade_ready", "accepted",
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
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/退避超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_backoff_opened", "token_selling_opened",
    "never_expires", "backoff_contains_credential_enabled", "backoff_early_exit_opened", "backoff_loose_enabled", "backoff_truncated_enabled", "backoff_immediate_storm_opened", "backoff_fixed_interval_opened", "backoff_immediate_opened", "backoff_unbounded_delay_opened", "backoff_no_jitter_opened", "backoff_infinite_opened", "backoff_non_retryable_opened", "backoff_duplicate_allowed", "backoff_reuse_after_revoke_enabled", "export_token_backoff_enabled", "silent_backoff_recheck_enabled", "full_token_display_enabled", "auto_backoff_recheck_without_confirmation", "priority_jumping_enabled", "backoff_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新退避/退避提前通知/重新退避须确认/退避须引用原请求/退避超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "backoff_pagination_required", "backoff_notice_required", "token_backoff_required", "masked_preview_only", "backoff_notice_lead_required", "backoff_reference_required", "backoff_timeout_escalation_required", "backoff_bounded_required", "backoff_checksum_required", "backoff_unique_required", "backoff_no_reuse_after_revoke_required", "backoff_immutable_required", "backoff_audit_trail_required", "backoff_full_length_required", "backoff_canonical_only_required", "backoff_zero_width_stripped_required", "backoff_whitespace_trimmed_required", "backoff_homoglyph_rejected_required", "backoff_case_sensitive_required", "backoff_deadline_capped_required", "backoff_original_preserved_required", "backoff_mismatch_blocks_required", "backoff_not_secret_required", "backoff_delay_required", "backoff_jitter_required", "backoff_exponential_required", "backoff_base_delay_pinned_required", "backoff_max_delay_capped_required", "backoff_multiplier_pinned_required", "backoff_full_jitter_required", "backoff_respect_retry_after_required", "backoff_monotonic_required", "backoff_idempotency_required", "backoff_only_retryable_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_CHARSET_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["backoff_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["backoff_deadline_days", 0, 365],
    ["backoff_window_days", 1, 90],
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
  const backoff = input.backoff_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,backoff,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+backoff+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌退避三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "backoff_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_backoff_available", "history_available",
      "rebackoff_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "backoff-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌退避入口可用恒等价已登录; 记录/重新退避恒须令牌退避入口可用
    const expectAvailable = true;
    if (typeof input.token_backoff_available === "boolean" &&
        input.token_backoff_available !== expectAvailable) {
      defects.push("token-backoff-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_backoff_available !== true) {
      defects.push("backoff-history-without-token-entry");
    }
    if (input.rebackoff_available === true &&
        input.token_backoff_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有退避令牌恒重新退避可用, 不冒充挂着却无路可走
    if (isIntIn(backoff, L.count_min, L.count_max) && backoff > 0 &&
        input.rebackoff_available !== true) {
      defects.push("backoff-without-rebackoff");
    }
  }
  // 顺序专有: 退避期限不超 TTL, 有退避令牌时期限恒在重新退避窗内, 访客期限恒0
  if (isIntIn(input.backoff_deadline_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.backoff_deadline_days as number) > (input.token_ttl_days as number)) defects.push("backoff-deadline-over-ttl");
  if (isIntIn(input.backoff_token_count,0,999) && (input.backoff_token_count as number)>0 && isIntIn(input.backoff_deadline_days,0,365) && isIntIn(input.backoff_window_days,1,90) && (input.backoff_deadline_days as number) > (input.backoff_window_days as number)) defects.push("backoff-outside-window");
  if (!signedIn && input.backoff_deadline_days !== 0) defects.push("guest-backoff-deadline-nonzero");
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

export function currentTokenBackoffClaim(): TokenBackoffClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "backoff-overview",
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
    token_backoff_required: true,
    masked_preview_only: true,
    backoff_notice_lead_required: true,
    backoff_reference_required: true,
    backoff_timeout_escalation_required: true,
    backoff_bounded_required: true, backoff_checksum_required: true, backoff_unique_required: true, backoff_no_reuse_after_revoke_required: true, backoff_immutable_required: true, backoff_audit_trail_required: true, backoff_full_length_required: true, backoff_canonical_only_required: true, backoff_zero_width_stripped_required: true, backoff_whitespace_trimmed_required: true, backoff_homoglyph_rejected_required: true, backoff_case_sensitive_required: true, backoff_deadline_capped_required: true, backoff_original_preserved_required: true, backoff_mismatch_blocks_required: true, backoff_not_secret_required: true, backoff_delay_required: true, backoff_jitter_required: true, backoff_exponential_required: true, backoff_base_delay_pinned_required: true, backoff_max_delay_capped_required: true, backoff_multiplier_pinned_required: true, backoff_full_jitter_required: true, backoff_respect_retry_after_required: true, backoff_monotonic_required: true, backoff_idempotency_required: true, backoff_only_retryable_required: true, backoff_infinite_opened: false, backoff_non_retryable_opened: false, backoff_early_exit_opened: false, backoff_duplicate_allowed: false, backoff_reuse_after_revoke_enabled: false, backoff_contains_credential_enabled: false, backoff_loose_enabled: false, backoff_truncated_enabled: false, backoff_immediate_storm_opened: false, backoff_fixed_interval_opened: false, backoff_immediate_opened: false, backoff_unbounded_delay_opened: false, backoff_no_jitter_opened: false, priority_jumping_enabled: false,
    auto_backoff_recheck_without_confirmation: false,
    backoff_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_backoff_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    backoff_pagination_required: true,
    export_token_backoff_enabled: false,
    backoff_notice_required: true,
    silent_backoff_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    backoff_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    backoff_deadline_days: 0,
    backoff_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_backoff_available: false,
    history_available: false,
    rebackoff_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenBackoffLayout(claim: unknown): string[][] {
  if (!validateTokenBackoffClaim(claim).ok) return [];
  const c = claim as TokenBackoffClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenBackoffSummary(claim: unknown): string {
  if (!validateTokenBackoffClaim(claim).ok) return "";
  const c = claim as TokenBackoffClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无退避令牌 · 登录后手动重新退避令牌（只读 mcp:read·退避提前通知·重新退避须手动确认·退避须引用原请求·退避超时须升级·重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·须尊重Retry-After·延迟单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动·退避须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无退避重试风暴·须全长核退避不许短路截断·只核退避规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·退避不是秘密不能单独鉴权·不自由改退避不含空白同形字、唯一不可篡改、撤销后不复用、退避不含凭证值恒守不许插队·不自动重新退避·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 退避令牌 ${c.backoff_token_count}`;
  return c.token_backoff_available ? `${base} · 可手动重新退避令牌`
    : `${base} · 令牌退避入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenBackoff(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenBackoffClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenBackoffClaim();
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
    claim.backoff_deadline_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_backoff_available = available;
    claim.history_available = available;
    claim.rebackoff_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenBackoffClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
