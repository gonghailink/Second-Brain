// Cockpit token nonce core — 令牌随机数面 (与 token-idempotency 分工: 那核管幂等键同键同结果, 本核管令牌随机数本身(熵充足/唯一不可预测/新鲜过期钉死/已见缓存/复用拒绝/不顺序生成/一次性使用)(随机数键每请求唯一/同键同结果/键绑请求体/nonce复用返原结果/同键不并发执行/保留期钉死/同键异体阻断)(防时序泄漏/全长随机数不许短路截断/只随机数规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/随机数不是秘密不能单独鉴权/不宽松随机数/不含凭证值)/随机数令牌/随机数记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显随机数状态与掩码预览, 自动重新生成随机数/静默重新生成随机数/随机数延期恒不开, 随机数变更须引用原请求、随机数超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·随机数键须每请求唯一·同键须同结果·随机数键须绑请求体·nonce复用须返原结果·同键不许并发执行·随机数键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·随机数须全程生效·只重试可重试错误·随机数键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核随机数不许短路截断·只核随机数规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·随机数不是秘密不能单独鉴权·不自由改随机数不含空白同形字、唯一不可篡改、撤销后不复用、随机数不含凭证值恒守不许插队·不自动重新生成随机数, 令牌值恒不存不显不导出, 随机数面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新生成随机数, 随机数变更恒须提前通知、重新生成随机数恒须手动确认、随机数变更须引用原请求、随机数超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·随机数键须每请求唯一·同键须同结果·随机数键须绑请求体·nonce复用须返原结果·同键不许并发执行·随机数键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·随机数须全程生效·只重试可重试错误·随机数键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核随机数不许短路截断·只核随机数规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·随机数不是秘密不能单独鉴权·不自由改随机数不含空白同形字、唯一不可篡改、撤销后不复用、随机数不含凭证值恒守不许插队·不自动重新生成随机数, 不自动重新生成随机数不静默重新生成随机数不永久令牌不过期, 只显掩码预览不显完整令牌不导出随机数清单).
// 四节: 随机数总览/随机数令牌/随机数记录/随机数设置, 未登录占位不冒充可重新生成随机数, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_REPLAY_SECTION_IDS = [
  "nonce-overview", "nonce-tokens", "nonce-history", "nonce-settings",
] as const;
export type TokenNonceSectionId =
  (typeof TOKEN_REPLAY_SECTION_IDS)[number];
export const TOKEN_REPLAY_SECTION_LABELS_ZH:
  Record<TokenNonceSectionId, string> = {
  "nonce-overview": "随机数总览",
  "nonce-tokens": "随机数令牌",
  "nonce-history": "随机数记录",
  "nonce-settings": "随机数设置",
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

export interface TokenNonceSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenNonceClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenNonceSectionEntry[];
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
  token_nonce_required: boolean;
  masked_preview_only: boolean;
  nonce_notice_lead_required: boolean;
  nonce_reference_required: boolean;
  nonce_timeout_escalation_required: boolean;
  nonce_bounded_required: boolean;
  nonce_checksum_required: boolean;
  nonce_unique_required: boolean;
  nonce_no_reuse_after_revoke_required: boolean;
  nonce_immutable_required: boolean;
  nonce_audit_trail_required: boolean;
  nonce_full_length_required: boolean;
  nonce_canonical_only_required: boolean;
  nonce_zero_width_stripped_required: boolean;
  nonce_whitespace_trimmed_required: boolean;
  nonce_homoglyph_rejected_required: boolean;
  nonce_case_sensitive_required: boolean;
  nonce_hard_cap_required: boolean;
  nonce_original_preserved_required: boolean;
  nonce_mismatch_blocks_required: boolean;
  nonce_not_secret_required: boolean;
  nonce_delay_required: boolean;
  nonce_randomized_required: boolean;
  nonce_exponential_required: boolean;
  nonce_base_delay_pinned_required: boolean;
  nonce_max_delay_capped_required: boolean;
  nonce_multiplier_pinned_required: boolean;
  nonce_full_coverage_required: boolean;
  nonce_respect_retry_after_required: boolean;
  nonce_cap_monotonic_required: boolean;
  nonce_core_required: boolean;
  nonce_only_retryable_required: boolean;
  nonce_key_unique_per_request_required: boolean;
  nonce_same_key_same_result_required: boolean;
  nonce_key_bound_to_payload_required: boolean;
  nonce_reuse_returns_original_required: boolean;
  nonce_no_concurrent_duplicate_required: boolean;
  nonce_key_expiry_pinned_required: boolean;
  nonce_conflict_blocks_required: boolean;
  nonce_entropy_sufficient_required: boolean;
  nonce_value_unique_required: boolean;
  nonce_freshness_required: boolean;
  nonce_seen_cache_required: boolean;
  nonce_reject_reuse_required: boolean;
  nonce_expiry_pinned_required: boolean;
  nonce_one_time_use_required: boolean;
  nonce_reuse_accepted_opened: boolean;
  nonce_low_entropy_opened: boolean;
  nonce_predictable_opened: boolean;
  nonce_sequential_opened: boolean;
  nonce_cache_bypass_opened: boolean;
  nonce_infinite_opened: boolean;
  nonce_non_retryable_opened: boolean;
  nonce_early_exit_opened: boolean;
  nonce_duplicate_allowed: boolean;
  nonce_reuse_after_revoke_enabled: boolean;
  nonce_contains_credential_enabled: boolean;
  nonce_loose_enabled: boolean;
  nonce_truncated_enabled: boolean;
  nonce_immediate_storm_opened: boolean;
  nonce_fixed_interval_opened: boolean;
  nonce_immediate_opened: boolean;
  nonce_unbounded_delay_opened: boolean;
  nonce_no_coverage_opened: boolean;
  nonce_key_reuse_opened: boolean;
  nonce_result_mutated_opened: boolean;
  nonce_concurrent_execute_opened: boolean;
  nonce_conflict_ignored_opened: boolean;
  nonce_no_expiry_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_nonce_recheck_without_confirmation: boolean;
  nonce_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_nonce_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  nonce_pagination_required: boolean;
  export_token_nonce_enabled: boolean;
  nonce_notice_required: boolean;
  silent_nonce_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  nonce_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  nonce_total_days: number;
  nonce_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_nonce_available: boolean;
  history_available: boolean;
  nonce_recheck_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenNonceVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function nonceKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_nonce_required", "masked_preview_only", "nonce_notice_lead_required", "nonce_reference_required", "nonce_timeout_escalation_required", "nonce_bounded_required", "nonce_checksum_required", "nonce_unique_required", "nonce_no_reuse_after_revoke_required", "nonce_immutable_required", "nonce_audit_trail_required", "nonce_full_length_required", "nonce_canonical_only_required", "nonce_zero_width_stripped_required", "nonce_whitespace_trimmed_required", "nonce_homoglyph_rejected_required", "nonce_case_sensitive_required", "nonce_hard_cap_required", "nonce_original_preserved_required", "nonce_mismatch_blocks_required", "nonce_not_secret_required", "nonce_delay_required", "nonce_randomized_required", "nonce_exponential_required", "nonce_base_delay_pinned_required", "nonce_max_delay_capped_required", "nonce_multiplier_pinned_required", "nonce_full_coverage_required", "nonce_respect_retry_after_required", "nonce_cap_monotonic_required", "nonce_core_required", "nonce_only_retryable_required", "nonce_key_unique_per_request_required", "nonce_same_key_same_result_required", "nonce_key_bound_to_payload_required", "nonce_reuse_returns_original_required", "nonce_no_concurrent_duplicate_required", "nonce_key_expiry_pinned_required", "nonce_conflict_blocks_required", "nonce_entropy_sufficient_required", "nonce_value_unique_required", "nonce_freshness_required", "nonce_seen_cache_required", "nonce_reject_reuse_required", "nonce_expiry_pinned_required", "nonce_one_time_use_required", "nonce_reuse_accepted_opened", "nonce_low_entropy_opened", "nonce_predictable_opened", "nonce_sequential_opened", "nonce_cache_bypass_opened", "nonce_infinite_opened", "nonce_non_retryable_opened", "nonce_early_exit_opened", "nonce_duplicate_allowed", "nonce_reuse_after_revoke_enabled", "nonce_contains_credential_enabled", "nonce_loose_enabled", "nonce_truncated_enabled", "nonce_immediate_storm_opened", "nonce_fixed_interval_opened", "nonce_immediate_opened", "nonce_unbounded_delay_opened", "nonce_no_coverage_opened", "nonce_key_reuse_opened", "nonce_result_mutated_opened", "nonce_concurrent_execute_opened", "nonce_conflict_ignored_opened", "nonce_no_expiry_opened", "priority_jumping_enabled", "auto_nonce_recheck_without_confirmation", "nonce_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_nonce_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "nonce_pagination_required", "export_token_nonce_enabled", "nonce_notice_required", "silent_nonce_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "nonce_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "nonce_total_days", "nonce_window_days", "review_interval_days", "max_token_count",
  "token_nonce_available", "history_available", "nonce_recheck_available", "columns",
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
    const nonced = nonceKey(k);
    if (seen.has(nonced)) defects.push(`${prefix}duplicate-key:${nonced}`);
    seen.add(nonced);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenNonceClaim(
  input: unknown): TokenNonceVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_nonce_required", "masked_preview_only", "nonce_notice_lead_required", "nonce_reference_required", "nonce_timeout_escalation_required", "nonce_bounded_required", "nonce_checksum_required", "nonce_unique_required", "nonce_no_reuse_after_revoke_required", "nonce_immutable_required", "nonce_audit_trail_required", "nonce_full_length_required", "nonce_canonical_only_required", "nonce_zero_width_stripped_required", "nonce_whitespace_trimmed_required", "nonce_homoglyph_rejected_required", "nonce_case_sensitive_required", "nonce_hard_cap_required", "nonce_original_preserved_required", "nonce_mismatch_blocks_required", "nonce_not_secret_required", "nonce_delay_required", "nonce_randomized_required", "nonce_exponential_required", "nonce_base_delay_pinned_required", "nonce_max_delay_capped_required", "nonce_multiplier_pinned_required", "nonce_full_coverage_required", "nonce_respect_retry_after_required", "nonce_cap_monotonic_required", "nonce_core_required", "nonce_only_retryable_required", "nonce_key_unique_per_request_required", "nonce_same_key_same_result_required", "nonce_key_bound_to_payload_required", "nonce_reuse_returns_original_required", "nonce_no_concurrent_duplicate_required", "nonce_key_expiry_pinned_required", "nonce_conflict_blocks_required", "nonce_entropy_sufficient_required", "nonce_value_unique_required", "nonce_freshness_required", "nonce_seen_cache_required", "nonce_reject_reuse_required", "nonce_expiry_pinned_required", "nonce_one_time_use_required", "nonce_reuse_accepted_opened", "nonce_low_entropy_opened", "nonce_predictable_opened", "nonce_sequential_opened", "nonce_cache_bypass_opened", "nonce_infinite_opened", "nonce_non_retryable_opened", "nonce_early_exit_opened", "nonce_duplicate_allowed", "nonce_reuse_after_revoke_enabled", "nonce_contains_credential_enabled", "nonce_loose_enabled", "nonce_truncated_enabled", "nonce_immediate_storm_opened", "nonce_fixed_interval_opened", "nonce_immediate_opened", "nonce_unbounded_delay_opened", "nonce_no_coverage_opened", "nonce_key_reuse_opened", "nonce_result_mutated_opened", "nonce_concurrent_execute_opened", "nonce_conflict_ignored_opened", "nonce_no_expiry_opened", "priority_jumping_enabled", "auto_nonce_recheck_without_confirmation", "nonce_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_nonce_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "nonce_pagination_required", "export_token_nonce_enabled", "nonce_notice_required", "silent_nonce_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_nonce_available",
    "history_available", "nonce_recheck_available", "facade_ready", "accepted",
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
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/随机数超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_nonce_opened", "token_selling_opened",
    "never_expires", "nonce_contains_credential_enabled", "nonce_early_exit_opened", "nonce_loose_enabled", "nonce_truncated_enabled", "nonce_immediate_storm_opened", "nonce_fixed_interval_opened", "nonce_immediate_opened", "nonce_unbounded_delay_opened", "nonce_no_coverage_opened", "nonce_key_reuse_opened", "nonce_result_mutated_opened", "nonce_concurrent_execute_opened", "nonce_conflict_ignored_opened", "nonce_no_expiry_opened", "nonce_infinite_opened", "nonce_non_retryable_opened", "nonce_duplicate_allowed", "nonce_reuse_after_revoke_enabled", "export_token_nonce_enabled", "silent_nonce_recheck_enabled", "full_token_display_enabled", "auto_nonce_recheck_without_confirmation", "priority_jumping_enabled", "nonce_extension_enabled", "auto_refresh_without_confirmation",
    "nonce_reuse_accepted_opened", "nonce_low_entropy_opened", "nonce_predictable_opened", "nonce_sequential_opened", "nonce_cache_bypass_opened", "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新生成随机数/随机数提前通知/重新生成随机数须确认/随机数须引用原请求/随机数超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "nonce_pagination_required", "nonce_notice_required", "token_nonce_required", "masked_preview_only", "nonce_notice_lead_required", "nonce_reference_required", "nonce_timeout_escalation_required", "nonce_bounded_required", "nonce_checksum_required", "nonce_unique_required", "nonce_no_reuse_after_revoke_required", "nonce_immutable_required", "nonce_audit_trail_required", "nonce_full_length_required", "nonce_canonical_only_required", "nonce_zero_width_stripped_required", "nonce_whitespace_trimmed_required", "nonce_homoglyph_rejected_required", "nonce_case_sensitive_required", "nonce_hard_cap_required", "nonce_original_preserved_required", "nonce_mismatch_blocks_required", "nonce_not_secret_required", "nonce_delay_required", "nonce_randomized_required", "nonce_exponential_required", "nonce_base_delay_pinned_required", "nonce_max_delay_capped_required", "nonce_multiplier_pinned_required", "nonce_full_coverage_required", "nonce_respect_retry_after_required", "nonce_cap_monotonic_required", "nonce_core_required", "nonce_only_retryable_required", "nonce_key_unique_per_request_required", "nonce_same_key_same_result_required", "nonce_key_bound_to_payload_required", "nonce_reuse_returns_original_required", "nonce_no_concurrent_duplicate_required", "nonce_key_expiry_pinned_required", "nonce_conflict_blocks_required", "nonce_entropy_sufficient_required", "nonce_value_unique_required", "nonce_freshness_required", "nonce_seen_cache_required", "nonce_reject_reuse_required", "nonce_expiry_pinned_required", "nonce_one_time_use_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_REPLAY_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["nonce_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["nonce_total_days", 0, 365],
    ["nonce_window_days", 1, 90],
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
  const nonce = input.nonce_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,nonce,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+nonce+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌随机数三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "nonce_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_nonce_available", "history_available",
      "nonce_recheck_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "nonce-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌随机数入口可用恒等价已登录; 记录/重新生成随机数恒须令牌随机数入口可用
    const expectAvailable = true;
    if (typeof input.token_nonce_available === "boolean" &&
        input.token_nonce_available !== expectAvailable) {
      defects.push("token-nonce-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_nonce_available !== true) {
      defects.push("nonce-history-without-token-entry");
    }
    if (input.nonce_recheck_available === true &&
        input.token_nonce_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有随机数令牌恒重新生成随机数可用, 不冒充挂着却无路可走
    if (isIntIn(nonce, L.count_min, L.count_max) && nonce > 0 &&
        input.nonce_recheck_available !== true) {
      defects.push("nonce-without-recheck");
    }
  }
  // 顺序专有: 随机数不超 TTL, 有随机数令牌时随机数恒在重新生成随机数窗内, 访客随机数恒0
  if (isIntIn(input.nonce_total_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.nonce_total_days as number) > (input.token_ttl_days as number)) defects.push("nonce-over-ttl");
  if (isIntIn(input.nonce_token_count,0,999) && (input.nonce_token_count as number)>0 && isIntIn(input.nonce_total_days,0,365) && isIntIn(input.nonce_window_days,1,90) && (input.nonce_total_days as number) > (input.nonce_window_days as number)) defects.push("nonce-outside-window");
  if (!signedIn && input.nonce_total_days !== 0) defects.push("guest-nonce-nonzero");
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

export function currentTokenNonceClaim(): TokenNonceClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "nonce-overview",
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
    token_nonce_required: true,
    masked_preview_only: true,
    nonce_notice_lead_required: true,
    nonce_reference_required: true,
    nonce_timeout_escalation_required: true,
    nonce_bounded_required: true, nonce_checksum_required: true, nonce_unique_required: true, nonce_no_reuse_after_revoke_required: true, nonce_immutable_required: true, nonce_audit_trail_required: true, nonce_full_length_required: true, nonce_canonical_only_required: true, nonce_zero_width_stripped_required: true, nonce_whitespace_trimmed_required: true, nonce_homoglyph_rejected_required: true, nonce_case_sensitive_required: true, nonce_hard_cap_required: true, nonce_original_preserved_required: true, nonce_mismatch_blocks_required: true, nonce_not_secret_required: true, nonce_delay_required: true, nonce_randomized_required: true, nonce_exponential_required: true, nonce_base_delay_pinned_required: true, nonce_max_delay_capped_required: true, nonce_multiplier_pinned_required: true, nonce_full_coverage_required: true, nonce_respect_retry_after_required: true, nonce_cap_monotonic_required: true, nonce_core_required: true, nonce_only_retryable_required: true, nonce_key_unique_per_request_required: true, nonce_same_key_same_result_required: true, nonce_key_bound_to_payload_required: true, nonce_reuse_returns_original_required: true, nonce_no_concurrent_duplicate_required: true, nonce_key_expiry_pinned_required: true, nonce_conflict_blocks_required: true, nonce_entropy_sufficient_required: true, nonce_value_unique_required: true, nonce_freshness_required: true, nonce_seen_cache_required: true, nonce_reject_reuse_required: true, nonce_expiry_pinned_required: true, nonce_one_time_use_required: true, nonce_reuse_accepted_opened: false, nonce_low_entropy_opened: false, nonce_predictable_opened: false, nonce_sequential_opened: false, nonce_cache_bypass_opened: false, nonce_infinite_opened: false, nonce_non_retryable_opened: false, nonce_early_exit_opened: false, nonce_duplicate_allowed: false, nonce_reuse_after_revoke_enabled: false, nonce_contains_credential_enabled: false, nonce_loose_enabled: false, nonce_truncated_enabled: false, nonce_immediate_storm_opened: false, nonce_fixed_interval_opened: false, nonce_immediate_opened: false, nonce_unbounded_delay_opened: false, nonce_no_coverage_opened: false, nonce_key_reuse_opened: false, nonce_result_mutated_opened: false, nonce_concurrent_execute_opened: false, nonce_conflict_ignored_opened: false, nonce_no_expiry_opened: false, priority_jumping_enabled: false,
    auto_nonce_recheck_without_confirmation: false,
    nonce_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_nonce_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    nonce_pagination_required: true,
    export_token_nonce_enabled: false,
    nonce_notice_required: true,
    silent_nonce_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    nonce_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    nonce_total_days: 0,
    nonce_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_nonce_available: false,
    history_available: false,
    nonce_recheck_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenNonceLayout(claim: unknown): string[][] {
  if (!validateTokenNonceClaim(claim).ok) return [];
  const c = claim as TokenNonceClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenNonceSummary(claim: unknown): string {
  if (!validateTokenNonceClaim(claim).ok) return "";
  const c = claim as TokenNonceClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无随机数令牌 · 登录后手动重新生成随机数令牌（只读 mcp:read·随机数提前通知·重新生成随机数须手动确认·随机数须引用原请求·随机数超时须升级·重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·随机数键须每请求唯一·同键须同结果·随机数键须绑请求体·nonce复用须返原结果·同键不许并发执行·随机数键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·随机数须全程生效·只重试可重试错误·随机数键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核随机数不许短路截断·只核随机数规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·随机数不是秘密不能单独鉴权·不自由改随机数不含空白同形字、唯一不可篡改、撤销后不复用、随机数不含凭证值恒守不许插队·不自动重新生成随机数·nonce熵须充足·nonce须唯一·nonce须新鲜·已见缓存须查·nonce复用须拒绝·nonce过期须钉死·nonce须一次性使用·不接受nonce复用·不低熵nonce·不可预测nonce·不顺序nonce·不绕过已见缓存·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 随机数令牌 ${c.nonce_token_count}`;
  return c.token_nonce_available ? `${base} · 可手动重新生成随机数令牌`
    : `${base} · 令牌随机数入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenNonce(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenNonceClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenNonceClaim();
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
    claim.nonce_total_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_nonce_available = available;
    claim.history_available = available;
    claim.nonce_recheck_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenNonceClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
