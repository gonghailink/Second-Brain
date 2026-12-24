// Cockpit token skew core — 令牌时钟偏差面 (与 token-idempotency 分工: 那核管幂等键同键同结果, 本核管令牌时钟偏差本身(容忍钉死/双向对称/实测/来源钉死/超偏差拒绝/封顶/单调时钟/不无界不自动放宽不忽略)(时钟偏差键每请求唯一/同键同结果/键绑请求体/skew复用返原结果/同键不并发执行/保留期钉死/同键异体阻断)(防时序泄漏/全长时钟偏差不许短路截断/只时钟偏差规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/时钟偏差不是秘密不能单独鉴权/不宽松时钟偏差/不含凭证值)/时钟偏差令牌/时钟偏差记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显时钟偏差状态与掩码预览, 自动重新生成时钟偏差/静默重新生成时钟偏差/时钟偏差延期恒不开, 时钟偏差变更须引用原请求、时钟偏差超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·时钟偏差键须每请求唯一·同键须同结果·时钟偏差键须绑请求体·skew复用须返原结果·同键不许并发执行·时钟偏差键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·时钟偏差须全程生效·只重试可重试错误·时钟偏差键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核时钟偏差不许短路截断·只核时钟偏差规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·时钟偏差不是秘密不能单独鉴权·不自由改时钟偏差不含空白同形字、唯一不可篡改、撤销后不复用、时钟偏差不含凭证值恒守不许插队·不自动重新生成时钟偏差, 令牌值恒不存不显不导出, 时钟偏差面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新生成时钟偏差, 时钟偏差变更恒须提前通知、重新生成时钟偏差恒须手动确认、时钟偏差变更须引用原请求、时钟偏差超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·时钟偏差键须每请求唯一·同键须同结果·时钟偏差键须绑请求体·skew复用须返原结果·同键不许并发执行·时钟偏差键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·时钟偏差须全程生效·只重试可重试错误·时钟偏差键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核时钟偏差不许短路截断·只核时钟偏差规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·时钟偏差不是秘密不能单独鉴权·不自由改时钟偏差不含空白同形字、唯一不可篡改、撤销后不复用、时钟偏差不含凭证值恒守不许插队·不自动重新生成时钟偏差, 不自动重新生成时钟偏差不静默重新生成时钟偏差不永久令牌不过期, 只显掩码预览不显完整令牌不导出时钟偏差清单).
// 四节: 时钟偏差总览/时钟偏差令牌/时钟偏差记录/时钟偏差设置, 未登录占位不冒充可重新生成时钟偏差, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_REPLAY_SECTION_IDS = [
  "skew-overview", "skew-tokens", "skew-history", "skew-settings",
] as const;
export type TokenSkewSectionId =
  (typeof TOKEN_REPLAY_SECTION_IDS)[number];
export const TOKEN_REPLAY_SECTION_LABELS_ZH:
  Record<TokenSkewSectionId, string> = {
  "skew-overview": "时钟偏差总览",
  "skew-tokens": "时钟偏差令牌",
  "skew-history": "时钟偏差记录",
  "skew-settings": "时钟偏差设置",
};
export const TOKEN_REPLAY_SCOPES = ["mcp:read"] as const;
export const TOKEN_REPLAY_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const TOKEN_REPLAY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  token_ttl_days_min: 1, token_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_token_count_min: 1, max_token_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface TokenSkewSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenSkewClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenSkewSectionEntry[];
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
  token_skew_required: boolean;
  masked_preview_only: boolean;
  skew_notice_lead_required: boolean;
  skew_reference_required: boolean;
  skew_timeout_escalation_required: boolean;
  skew_bounded_required: boolean;
  skew_checksum_required: boolean;
  skew_unique_required: boolean;
  skew_no_reuse_after_revoke_required: boolean;
  skew_immutable_required: boolean;
  skew_audit_trail_required: boolean;
  skew_full_length_required: boolean;
  skew_canonical_only_required: boolean;
  skew_zero_width_stripped_required: boolean;
  skew_whitespace_trimmed_required: boolean;
  skew_homoglyph_rejected_required: boolean;
  skew_case_sensitive_required: boolean;
  skew_hard_cap_required: boolean;
  skew_original_preserved_required: boolean;
  skew_mismatch_blocks_required: boolean;
  skew_not_secret_required: boolean;
  skew_delay_required: boolean;
  skew_randomized_required: boolean;
  skew_exponential_required: boolean;
  skew_base_delay_pinned_required: boolean;
  skew_max_delay_capped_required: boolean;
  skew_multiplier_pinned_required: boolean;
  skew_full_coverage_required: boolean;
  skew_respect_retry_after_required: boolean;
  skew_cap_monotonic_required: boolean;
  skew_core_required: boolean;
  skew_only_retryable_required: boolean;
  skew_key_unique_per_request_required: boolean;
  skew_same_key_same_result_required: boolean;
  skew_key_bound_to_payload_required: boolean;
  skew_reuse_returns_original_required: boolean;
  skew_no_concurrent_duplicate_required: boolean;
  skew_key_expiry_pinned_required: boolean;
  skew_conflict_blocks_required: boolean;
  skew_tolerance_pinned_required: boolean;
  skew_bidirectional_required: boolean;
  skew_measured_required: boolean;
  skew_source_pinned_required: boolean;
  skew_reject_beyond_required: boolean;
  skew_capped_required: boolean;
  skew_monotonic_clock_required: boolean;
  skew_beyond_accepted_opened: boolean;
  skew_unbounded_opened: boolean;
  skew_auto_widen_opened: boolean;
  skew_reset_opened: boolean;
  skew_ignored_opened: boolean;
  skew_infinite_opened: boolean;
  skew_non_retryable_opened: boolean;
  skew_early_exit_opened: boolean;
  skew_duplicate_allowed: boolean;
  skew_reuse_after_revoke_enabled: boolean;
  skew_contains_credential_enabled: boolean;
  skew_loose_enabled: boolean;
  skew_truncated_enabled: boolean;
  skew_immediate_storm_opened: boolean;
  skew_fixed_interval_opened: boolean;
  skew_immediate_opened: boolean;
  skew_unbounded_delay_opened: boolean;
  skew_no_coverage_opened: boolean;
  skew_key_reuse_opened: boolean;
  skew_result_mutated_opened: boolean;
  skew_concurrent_execute_opened: boolean;
  skew_conflict_ignored_opened: boolean;
  skew_no_expiry_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_skew_recheck_without_confirmation: boolean;
  skew_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_skew_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  skew_pagination_required: boolean;
  export_token_skew_enabled: boolean;
  skew_notice_required: boolean;
  silent_skew_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  skew_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  skew_total_days: number;
  skew_span_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_skew_available: boolean;
  history_available: boolean;
  skew_recheck_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenSkewVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function skewKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_skew_required", "masked_preview_only", "skew_notice_lead_required", "skew_reference_required", "skew_timeout_escalation_required", "skew_bounded_required", "skew_checksum_required", "skew_unique_required", "skew_no_reuse_after_revoke_required", "skew_immutable_required", "skew_audit_trail_required", "skew_full_length_required", "skew_canonical_only_required", "skew_zero_width_stripped_required", "skew_whitespace_trimmed_required", "skew_homoglyph_rejected_required", "skew_case_sensitive_required", "skew_hard_cap_required", "skew_original_preserved_required", "skew_mismatch_blocks_required", "skew_not_secret_required", "skew_delay_required", "skew_randomized_required", "skew_exponential_required", "skew_base_delay_pinned_required", "skew_max_delay_capped_required", "skew_multiplier_pinned_required", "skew_full_coverage_required", "skew_respect_retry_after_required", "skew_cap_monotonic_required", "skew_core_required", "skew_only_retryable_required", "skew_key_unique_per_request_required", "skew_same_key_same_result_required", "skew_key_bound_to_payload_required", "skew_reuse_returns_original_required", "skew_no_concurrent_duplicate_required", "skew_key_expiry_pinned_required", "skew_conflict_blocks_required", "skew_tolerance_pinned_required", "skew_bidirectional_required", "skew_measured_required", "skew_source_pinned_required", "skew_reject_beyond_required", "skew_capped_required", "skew_monotonic_clock_required", "skew_beyond_accepted_opened", "skew_unbounded_opened", "skew_auto_widen_opened", "skew_reset_opened", "skew_ignored_opened", "skew_infinite_opened", "skew_non_retryable_opened", "skew_early_exit_opened", "skew_duplicate_allowed", "skew_reuse_after_revoke_enabled", "skew_contains_credential_enabled", "skew_loose_enabled", "skew_truncated_enabled", "skew_immediate_storm_opened", "skew_fixed_interval_opened", "skew_immediate_opened", "skew_unbounded_delay_opened", "skew_no_coverage_opened", "skew_key_reuse_opened", "skew_result_mutated_opened", "skew_concurrent_execute_opened", "skew_conflict_ignored_opened", "skew_no_expiry_opened", "priority_jumping_enabled", "auto_skew_recheck_without_confirmation", "skew_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_skew_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "skew_pagination_required", "export_token_skew_enabled", "skew_notice_required", "silent_skew_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "skew_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "skew_total_days", "skew_span_days", "review_interval_days", "max_token_count",
  "token_skew_available", "history_available", "skew_recheck_available", "columns",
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
    const skewd = skewKey(k);
    if (seen.has(skewd)) defects.push(`${prefix}duplicate-key:${skewd}`);
    seen.add(skewd);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenSkewClaim(
  input: unknown): TokenSkewVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_skew_required", "masked_preview_only", "skew_notice_lead_required", "skew_reference_required", "skew_timeout_escalation_required", "skew_bounded_required", "skew_checksum_required", "skew_unique_required", "skew_no_reuse_after_revoke_required", "skew_immutable_required", "skew_audit_trail_required", "skew_full_length_required", "skew_canonical_only_required", "skew_zero_width_stripped_required", "skew_whitespace_trimmed_required", "skew_homoglyph_rejected_required", "skew_case_sensitive_required", "skew_hard_cap_required", "skew_original_preserved_required", "skew_mismatch_blocks_required", "skew_not_secret_required", "skew_delay_required", "skew_randomized_required", "skew_exponential_required", "skew_base_delay_pinned_required", "skew_max_delay_capped_required", "skew_multiplier_pinned_required", "skew_full_coverage_required", "skew_respect_retry_after_required", "skew_cap_monotonic_required", "skew_core_required", "skew_only_retryable_required", "skew_key_unique_per_request_required", "skew_same_key_same_result_required", "skew_key_bound_to_payload_required", "skew_reuse_returns_original_required", "skew_no_concurrent_duplicate_required", "skew_key_expiry_pinned_required", "skew_conflict_blocks_required", "skew_tolerance_pinned_required", "skew_bidirectional_required", "skew_measured_required", "skew_source_pinned_required", "skew_reject_beyond_required", "skew_capped_required", "skew_monotonic_clock_required", "skew_beyond_accepted_opened", "skew_unbounded_opened", "skew_auto_widen_opened", "skew_reset_opened", "skew_ignored_opened", "skew_infinite_opened", "skew_non_retryable_opened", "skew_early_exit_opened", "skew_duplicate_allowed", "skew_reuse_after_revoke_enabled", "skew_contains_credential_enabled", "skew_loose_enabled", "skew_truncated_enabled", "skew_immediate_storm_opened", "skew_fixed_interval_opened", "skew_immediate_opened", "skew_unbounded_delay_opened", "skew_no_coverage_opened", "skew_key_reuse_opened", "skew_result_mutated_opened", "skew_concurrent_execute_opened", "skew_conflict_ignored_opened", "skew_no_expiry_opened", "priority_jumping_enabled", "auto_skew_recheck_without_confirmation", "skew_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_skew_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "skew_pagination_required", "export_token_skew_enabled", "skew_notice_required", "silent_skew_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_skew_available",
    "history_available", "skew_recheck_available", "facade_ready", "accepted",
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
      TOKEN_REPLAY_LIMITS.whitelist_tool_count_min,
      TOKEN_REPLAY_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(TOKEN_REPLAY_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/时钟偏差超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_skew_opened", "token_selling_opened",
    "never_expires", "skew_contains_credential_enabled", "skew_early_exit_opened", "skew_loose_enabled", "skew_truncated_enabled", "skew_immediate_storm_opened", "skew_fixed_interval_opened", "skew_immediate_opened", "skew_unbounded_delay_opened", "skew_no_coverage_opened", "skew_key_reuse_opened", "skew_result_mutated_opened", "skew_concurrent_execute_opened", "skew_conflict_ignored_opened", "skew_no_expiry_opened", "skew_infinite_opened", "skew_non_retryable_opened", "skew_duplicate_allowed", "skew_reuse_after_revoke_enabled", "export_token_skew_enabled", "silent_skew_recheck_enabled", "full_token_display_enabled", "auto_skew_recheck_without_confirmation", "priority_jumping_enabled", "skew_extension_enabled", "auto_refresh_without_confirmation",
    "skew_beyond_accepted_opened", "skew_unbounded_opened", "skew_auto_widen_opened", "skew_reset_opened", "skew_ignored_opened", "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新生成时钟偏差/时钟偏差提前通知/重新生成时钟偏差须确认/时钟偏差须引用原请求/时钟偏差超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "skew_pagination_required", "skew_notice_required", "token_skew_required", "masked_preview_only", "skew_notice_lead_required", "skew_reference_required", "skew_timeout_escalation_required", "skew_bounded_required", "skew_checksum_required", "skew_unique_required", "skew_no_reuse_after_revoke_required", "skew_immutable_required", "skew_audit_trail_required", "skew_full_length_required", "skew_canonical_only_required", "skew_zero_width_stripped_required", "skew_whitespace_trimmed_required", "skew_homoglyph_rejected_required", "skew_case_sensitive_required", "skew_hard_cap_required", "skew_original_preserved_required", "skew_mismatch_blocks_required", "skew_not_secret_required", "skew_delay_required", "skew_randomized_required", "skew_exponential_required", "skew_base_delay_pinned_required", "skew_max_delay_capped_required", "skew_multiplier_pinned_required", "skew_full_coverage_required", "skew_respect_retry_after_required", "skew_cap_monotonic_required", "skew_core_required", "skew_only_retryable_required", "skew_key_unique_per_request_required", "skew_same_key_same_result_required", "skew_key_bound_to_payload_required", "skew_reuse_returns_original_required", "skew_no_concurrent_duplicate_required", "skew_key_expiry_pinned_required", "skew_conflict_blocks_required", "skew_tolerance_pinned_required", "skew_bidirectional_required", "skew_measured_required", "skew_source_pinned_required", "skew_reject_beyond_required", "skew_capped_required", "skew_monotonic_clock_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_REPLAY_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["skew_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["skew_total_days", 0, 365],
    ["skew_span_days", 1, 90],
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
  const skew = input.skew_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,skew,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+skew+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌时钟偏差三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "skew_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_skew_available", "history_available",
      "skew_recheck_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "skew-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌时钟偏差入口可用恒等价已登录; 记录/重新生成时钟偏差恒须令牌时钟偏差入口可用
    const expectAvailable = true;
    if (typeof input.token_skew_available === "boolean" &&
        input.token_skew_available !== expectAvailable) {
      defects.push("token-skew-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_skew_available !== true) {
      defects.push("skew-history-without-token-entry");
    }
    if (input.skew_recheck_available === true &&
        input.token_skew_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有时钟偏差令牌恒重新生成时钟偏差可用, 不冒充挂着却无路可走
    if (isIntIn(skew, L.count_min, L.count_max) && skew > 0 &&
        input.skew_recheck_available !== true) {
      defects.push("skew-without-recheck");
    }
  }
  // 顺序专有: 时钟偏差不超 TTL, 有时钟偏差令牌时时钟偏差恒在重新生成时钟偏差窗内, 访客时钟偏差恒0
  if (isIntIn(input.skew_total_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.skew_total_days as number) > (input.token_ttl_days as number)) defects.push("skew-over-ttl");
  if (isIntIn(input.skew_token_count,0,999) && (input.skew_token_count as number)>0 && isIntIn(input.skew_total_days,0,365) && isIntIn(input.skew_span_days,1,90) && (input.skew_total_days as number) > (input.skew_span_days as number)) defects.push("skew-outside-skew");
  if (!signedIn && input.skew_total_days !== 0) defects.push("guest-skew-nonzero");
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== TOKEN_REPLAY_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = TOKEN_REPLAY_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== TOKEN_REPLAY_SECTION_LABELS_ZH[wantId]) {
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
    if (!(TOKEN_REPLAY_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTokenSkewClaim(): TokenSkewClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "skew-overview",
    sections: TOKEN_REPLAY_SECTION_IDS.map((id, i) => ({
      id, label_zh: TOKEN_REPLAY_SECTION_LABELS_ZH[id],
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
    token_skew_required: true,
    masked_preview_only: true,
    skew_notice_lead_required: true,
    skew_reference_required: true,
    skew_timeout_escalation_required: true,
    skew_bounded_required: true, skew_checksum_required: true, skew_unique_required: true, skew_no_reuse_after_revoke_required: true, skew_immutable_required: true, skew_audit_trail_required: true, skew_full_length_required: true, skew_canonical_only_required: true, skew_zero_width_stripped_required: true, skew_whitespace_trimmed_required: true, skew_homoglyph_rejected_required: true, skew_case_sensitive_required: true, skew_hard_cap_required: true, skew_original_preserved_required: true, skew_mismatch_blocks_required: true, skew_not_secret_required: true, skew_delay_required: true, skew_randomized_required: true, skew_exponential_required: true, skew_base_delay_pinned_required: true, skew_max_delay_capped_required: true, skew_multiplier_pinned_required: true, skew_full_coverage_required: true, skew_respect_retry_after_required: true, skew_cap_monotonic_required: true, skew_core_required: true, skew_only_retryable_required: true, skew_key_unique_per_request_required: true, skew_same_key_same_result_required: true, skew_key_bound_to_payload_required: true, skew_reuse_returns_original_required: true, skew_no_concurrent_duplicate_required: true, skew_key_expiry_pinned_required: true, skew_conflict_blocks_required: true, skew_tolerance_pinned_required: true, skew_bidirectional_required: true, skew_measured_required: true, skew_source_pinned_required: true, skew_reject_beyond_required: true, skew_capped_required: true, skew_monotonic_clock_required: true, skew_beyond_accepted_opened: false, skew_unbounded_opened: false, skew_auto_widen_opened: false, skew_reset_opened: false, skew_ignored_opened: false, skew_infinite_opened: false, skew_non_retryable_opened: false, skew_early_exit_opened: false, skew_duplicate_allowed: false, skew_reuse_after_revoke_enabled: false, skew_contains_credential_enabled: false, skew_loose_enabled: false, skew_truncated_enabled: false, skew_immediate_storm_opened: false, skew_fixed_interval_opened: false, skew_immediate_opened: false, skew_unbounded_delay_opened: false, skew_no_coverage_opened: false, skew_key_reuse_opened: false, skew_result_mutated_opened: false, skew_concurrent_execute_opened: false, skew_conflict_ignored_opened: false, skew_no_expiry_opened: false, priority_jumping_enabled: false,
    auto_skew_recheck_without_confirmation: false,
    skew_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_skew_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    skew_pagination_required: true,
    export_token_skew_enabled: false,
    skew_notice_required: true,
    silent_skew_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    skew_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    skew_total_days: 0,
    skew_span_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_skew_available: false,
    history_available: false,
    skew_recheck_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenSkewLayout(claim: unknown): string[][] {
  if (!validateTokenSkewClaim(claim).ok) return [];
  const c = claim as TokenSkewClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenSkewSummary(claim: unknown): string {
  if (!validateTokenSkewClaim(claim).ok) return "";
  const c = claim as TokenSkewClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无时钟偏差令牌 · 登录后手动重新生成时钟偏差令牌（只读 mcp:read·时钟偏差提前通知·重新生成时钟偏差须手动确认·时钟偏差须引用原请求·时钟偏差超时须升级·重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·时钟偏差键须每请求唯一·同键须同结果·时钟偏差键须绑请求体·skew复用须返原结果·同键不许并发执行·时钟偏差键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·时钟偏差须全程生效·只重试可重试错误·时钟偏差键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核时钟偏差不许短路截断·只核时钟偏差规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·时钟偏差不是秘密不能单独鉴权·不自由改时钟偏差不含空白同形字、唯一不可篡改、撤销后不复用、时钟偏差不含凭证值恒守不许插队·不自动重新生成时钟偏差·时钟偏差容忍须钉死·时钟偏差须双向对称·时钟偏差须实测·时钟偏差来源须钉死·超偏差须拒绝·时钟偏差须封顶·时钟须单调·不接受超偏差·不无界偏差·不自动放宽偏差·不重置偏差·不忽略时钟偏差·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 时钟偏差令牌 ${c.skew_token_count}`;
  return c.token_skew_available ? `${base} · 可手动重新生成时钟偏差令牌`
    : `${base} · 令牌时钟偏差入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenSkew(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenSkewClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenSkewClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_REPLAY_LIMITS.max_devices_min,
        TOKEN_REPLAY_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_REPLAY_LIMITS.token_ttl_days_min,
        TOKEN_REPLAY_LIMITS.token_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_REPLAY_LIMITS.review_interval_days_min,
        TOKEN_REPLAY_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_REPLAY_LIMITS.columns_min,
        TOKEN_REPLAY_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.skew_total_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_skew_available = available;
    claim.history_available = available;
    claim.skew_recheck_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenSkewClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
