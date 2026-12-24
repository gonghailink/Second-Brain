// Cockpit token replay core — 令牌防重放面 (与 token-idempotency 分工: 那核管幂等键同键同结果, 本核管令牌防重放本身(窗口钉死/nonce唯一/时间戳新鲜/已见缓存/重复拒绝/时钟偏差封顶/一次性使用)(防重放键每请求唯一/同键同结果/键绑请求体/重放返原结果/同键不并发执行/保留期钉死/同键异体阻断)(防时序泄漏/全长防重放不许短路截断/只防重放规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/防重放不是秘密不能单独鉴权/不宽松防重放/不含凭证值)/防重放令牌/防重放记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显防重放状态与掩码预览, 自动重新防重放/静默重新防重放/防重放延期恒不开, 防重放变更须引用原请求、防重放超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·防重放键须每请求唯一·同键须同结果·防重放键须绑请求体·重放须返原结果·同键不许并发执行·防重放键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·防重放须全程生效·只重试可重试错误·防重放键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核防重放不许短路截断·只核防重放规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·防重放不是秘密不能单独鉴权·不自由改防重放不含空白同形字、唯一不可篡改、撤销后不复用、防重放不含凭证值恒守不许插队·不自动重新防重放, 令牌值恒不存不显不导出, 防重放面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新防重放, 防重放变更恒须提前通知、重新防重放恒须手动确认、防重放变更须引用原请求、防重放超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·防重放键须每请求唯一·同键须同结果·防重放键须绑请求体·重放须返原结果·同键不许并发执行·防重放键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·防重放须全程生效·只重试可重试错误·防重放键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核防重放不许短路截断·只核防重放规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·防重放不是秘密不能单独鉴权·不自由改防重放不含空白同形字、唯一不可篡改、撤销后不复用、防重放不含凭证值恒守不许插队·不自动重新防重放, 不自动重新防重放不静默重新防重放不永久令牌不过期, 只显掩码预览不显完整令牌不导出防重放清单).
// 四节: 防重放总览/防重放令牌/防重放记录/防重放设置, 未登录占位不冒充可重新防重放, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_REPLAY_SECTION_IDS = [
  "replay-overview", "replay-tokens", "replay-history", "replay-settings",
] as const;
export type TokenReplaySectionId =
  (typeof TOKEN_REPLAY_SECTION_IDS)[number];
export const TOKEN_REPLAY_SECTION_LABELS_ZH:
  Record<TokenReplaySectionId, string> = {
  "replay-overview": "防重放总览",
  "replay-tokens": "防重放令牌",
  "replay-history": "防重放记录",
  "replay-settings": "防重放设置",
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

export interface TokenReplaySectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenReplayClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenReplaySectionEntry[];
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
  token_replay_required: boolean;
  masked_preview_only: boolean;
  replay_notice_lead_required: boolean;
  replay_reference_required: boolean;
  replay_timeout_escalation_required: boolean;
  replay_bounded_required: boolean;
  replay_checksum_required: boolean;
  replay_unique_required: boolean;
  replay_no_reuse_after_revoke_required: boolean;
  replay_immutable_required: boolean;
  replay_audit_trail_required: boolean;
  replay_full_length_required: boolean;
  replay_canonical_only_required: boolean;
  replay_zero_width_stripped_required: boolean;
  replay_whitespace_trimmed_required: boolean;
  replay_homoglyph_rejected_required: boolean;
  replay_case_sensitive_required: boolean;
  replay_hard_cap_required: boolean;
  replay_original_preserved_required: boolean;
  replay_mismatch_blocks_required: boolean;
  replay_not_secret_required: boolean;
  replay_delay_required: boolean;
  replay_randomized_required: boolean;
  replay_exponential_required: boolean;
  replay_base_delay_pinned_required: boolean;
  replay_max_delay_capped_required: boolean;
  replay_multiplier_pinned_required: boolean;
  replay_full_coverage_required: boolean;
  replay_respect_retry_after_required: boolean;
  replay_cap_monotonic_required: boolean;
  replay_core_required: boolean;
  replay_only_retryable_required: boolean;
  replay_key_unique_per_request_required: boolean;
  replay_same_key_same_result_required: boolean;
  replay_key_bound_to_payload_required: boolean;
  replay_replay_returns_original_required: boolean;
  replay_no_concurrent_duplicate_required: boolean;
  replay_key_expiry_pinned_required: boolean;
  replay_conflict_blocks_required: boolean;
  replay_window_pinned_required: boolean;
  replay_nonce_unique_required: boolean;
  replay_timestamp_freshness_required: boolean;
  replay_seen_cache_required: boolean;
  replay_reject_duplicate_required: boolean;
  replay_clock_skew_capped_required: boolean;
  replay_one_time_use_required: boolean;
  replay_accepted_opened: boolean;
  replay_window_unbounded_opened: boolean;
  replay_nonce_reuse_opened: boolean;
  replay_stale_accepted_opened: boolean;
  replay_cache_bypass_opened: boolean;
  replay_infinite_opened: boolean;
  replay_non_retryable_opened: boolean;
  replay_early_exit_opened: boolean;
  replay_duplicate_allowed: boolean;
  replay_reuse_after_revoke_enabled: boolean;
  replay_contains_credential_enabled: boolean;
  replay_loose_enabled: boolean;
  replay_truncated_enabled: boolean;
  replay_immediate_storm_opened: boolean;
  replay_fixed_interval_opened: boolean;
  replay_immediate_opened: boolean;
  replay_unbounded_delay_opened: boolean;
  replay_no_coverage_opened: boolean;
  replay_key_reuse_opened: boolean;
  replay_result_mutated_opened: boolean;
  replay_concurrent_execute_opened: boolean;
  replay_conflict_ignored_opened: boolean;
  replay_no_expiry_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_replay_recheck_without_confirmation: boolean;
  replay_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_replay_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  replay_pagination_required: boolean;
  export_token_replay_enabled: boolean;
  replay_notice_required: boolean;
  silent_replay_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  replay_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  replay_total_days: number;
  replay_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_replay_available: boolean;
  history_available: boolean;
  replay_recheck_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenReplayVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function replayKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_replay_required", "masked_preview_only", "replay_notice_lead_required", "replay_reference_required", "replay_timeout_escalation_required", "replay_bounded_required", "replay_checksum_required", "replay_unique_required", "replay_no_reuse_after_revoke_required", "replay_immutable_required", "replay_audit_trail_required", "replay_full_length_required", "replay_canonical_only_required", "replay_zero_width_stripped_required", "replay_whitespace_trimmed_required", "replay_homoglyph_rejected_required", "replay_case_sensitive_required", "replay_hard_cap_required", "replay_original_preserved_required", "replay_mismatch_blocks_required", "replay_not_secret_required", "replay_delay_required", "replay_randomized_required", "replay_exponential_required", "replay_base_delay_pinned_required", "replay_max_delay_capped_required", "replay_multiplier_pinned_required", "replay_full_coverage_required", "replay_respect_retry_after_required", "replay_cap_monotonic_required", "replay_core_required", "replay_only_retryable_required", "replay_key_unique_per_request_required", "replay_same_key_same_result_required", "replay_key_bound_to_payload_required", "replay_replay_returns_original_required", "replay_no_concurrent_duplicate_required", "replay_key_expiry_pinned_required", "replay_conflict_blocks_required", "replay_window_pinned_required", "replay_nonce_unique_required", "replay_timestamp_freshness_required", "replay_seen_cache_required", "replay_reject_duplicate_required", "replay_clock_skew_capped_required", "replay_one_time_use_required", "replay_accepted_opened", "replay_window_unbounded_opened", "replay_nonce_reuse_opened", "replay_stale_accepted_opened", "replay_cache_bypass_opened", "replay_infinite_opened", "replay_non_retryable_opened", "replay_early_exit_opened", "replay_duplicate_allowed", "replay_reuse_after_revoke_enabled", "replay_contains_credential_enabled", "replay_loose_enabled", "replay_truncated_enabled", "replay_immediate_storm_opened", "replay_fixed_interval_opened", "replay_immediate_opened", "replay_unbounded_delay_opened", "replay_no_coverage_opened", "replay_key_reuse_opened", "replay_result_mutated_opened", "replay_concurrent_execute_opened", "replay_conflict_ignored_opened", "replay_no_expiry_opened", "priority_jumping_enabled", "auto_replay_recheck_without_confirmation", "replay_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_replay_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "replay_pagination_required", "export_token_replay_enabled", "replay_notice_required", "silent_replay_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "replay_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "replay_total_days", "replay_window_days", "review_interval_days", "max_token_count",
  "token_replay_available", "history_available", "replay_recheck_available", "columns",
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
    const replayd = replayKey(k);
    if (seen.has(replayd)) defects.push(`${prefix}duplicate-key:${replayd}`);
    seen.add(replayd);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenReplayClaim(
  input: unknown): TokenReplayVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_replay_required", "masked_preview_only", "replay_notice_lead_required", "replay_reference_required", "replay_timeout_escalation_required", "replay_bounded_required", "replay_checksum_required", "replay_unique_required", "replay_no_reuse_after_revoke_required", "replay_immutable_required", "replay_audit_trail_required", "replay_full_length_required", "replay_canonical_only_required", "replay_zero_width_stripped_required", "replay_whitespace_trimmed_required", "replay_homoglyph_rejected_required", "replay_case_sensitive_required", "replay_hard_cap_required", "replay_original_preserved_required", "replay_mismatch_blocks_required", "replay_not_secret_required", "replay_delay_required", "replay_randomized_required", "replay_exponential_required", "replay_base_delay_pinned_required", "replay_max_delay_capped_required", "replay_multiplier_pinned_required", "replay_full_coverage_required", "replay_respect_retry_after_required", "replay_cap_monotonic_required", "replay_core_required", "replay_only_retryable_required", "replay_key_unique_per_request_required", "replay_same_key_same_result_required", "replay_key_bound_to_payload_required", "replay_replay_returns_original_required", "replay_no_concurrent_duplicate_required", "replay_key_expiry_pinned_required", "replay_conflict_blocks_required", "replay_window_pinned_required", "replay_nonce_unique_required", "replay_timestamp_freshness_required", "replay_seen_cache_required", "replay_reject_duplicate_required", "replay_clock_skew_capped_required", "replay_one_time_use_required", "replay_accepted_opened", "replay_window_unbounded_opened", "replay_nonce_reuse_opened", "replay_stale_accepted_opened", "replay_cache_bypass_opened", "replay_infinite_opened", "replay_non_retryable_opened", "replay_early_exit_opened", "replay_duplicate_allowed", "replay_reuse_after_revoke_enabled", "replay_contains_credential_enabled", "replay_loose_enabled", "replay_truncated_enabled", "replay_immediate_storm_opened", "replay_fixed_interval_opened", "replay_immediate_opened", "replay_unbounded_delay_opened", "replay_no_coverage_opened", "replay_key_reuse_opened", "replay_result_mutated_opened", "replay_concurrent_execute_opened", "replay_conflict_ignored_opened", "replay_no_expiry_opened", "priority_jumping_enabled", "auto_replay_recheck_without_confirmation", "replay_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_replay_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "replay_pagination_required", "export_token_replay_enabled", "replay_notice_required", "silent_replay_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_replay_available",
    "history_available", "replay_recheck_available", "facade_ready", "accepted",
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
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/防重放超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_replay_opened", "token_selling_opened",
    "never_expires", "replay_contains_credential_enabled", "replay_early_exit_opened", "replay_loose_enabled", "replay_truncated_enabled", "replay_immediate_storm_opened", "replay_fixed_interval_opened", "replay_immediate_opened", "replay_unbounded_delay_opened", "replay_no_coverage_opened", "replay_key_reuse_opened", "replay_result_mutated_opened", "replay_concurrent_execute_opened", "replay_conflict_ignored_opened", "replay_no_expiry_opened", "replay_infinite_opened", "replay_non_retryable_opened", "replay_duplicate_allowed", "replay_reuse_after_revoke_enabled", "export_token_replay_enabled", "silent_replay_recheck_enabled", "full_token_display_enabled", "auto_replay_recheck_without_confirmation", "priority_jumping_enabled", "replay_extension_enabled", "auto_refresh_without_confirmation",
    "replay_accepted_opened", "replay_window_unbounded_opened", "replay_nonce_reuse_opened", "replay_stale_accepted_opened", "replay_cache_bypass_opened", "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新防重放/防重放提前通知/重新防重放须确认/防重放须引用原请求/防重放超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "replay_pagination_required", "replay_notice_required", "token_replay_required", "masked_preview_only", "replay_notice_lead_required", "replay_reference_required", "replay_timeout_escalation_required", "replay_bounded_required", "replay_checksum_required", "replay_unique_required", "replay_no_reuse_after_revoke_required", "replay_immutable_required", "replay_audit_trail_required", "replay_full_length_required", "replay_canonical_only_required", "replay_zero_width_stripped_required", "replay_whitespace_trimmed_required", "replay_homoglyph_rejected_required", "replay_case_sensitive_required", "replay_hard_cap_required", "replay_original_preserved_required", "replay_mismatch_blocks_required", "replay_not_secret_required", "replay_delay_required", "replay_randomized_required", "replay_exponential_required", "replay_base_delay_pinned_required", "replay_max_delay_capped_required", "replay_multiplier_pinned_required", "replay_full_coverage_required", "replay_respect_retry_after_required", "replay_cap_monotonic_required", "replay_core_required", "replay_only_retryable_required", "replay_key_unique_per_request_required", "replay_same_key_same_result_required", "replay_key_bound_to_payload_required", "replay_replay_returns_original_required", "replay_no_concurrent_duplicate_required", "replay_key_expiry_pinned_required", "replay_conflict_blocks_required", "replay_window_pinned_required", "replay_nonce_unique_required", "replay_timestamp_freshness_required", "replay_seen_cache_required", "replay_reject_duplicate_required", "replay_clock_skew_capped_required", "replay_one_time_use_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_REPLAY_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["replay_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["replay_total_days", 0, 365],
    ["replay_window_days", 1, 90],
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
  const replay = input.replay_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,replay,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+replay+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌防重放三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "replay_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_replay_available", "history_available",
      "replay_recheck_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "replay-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌防重放入口可用恒等价已登录; 记录/重新防重放恒须令牌防重放入口可用
    const expectAvailable = true;
    if (typeof input.token_replay_available === "boolean" &&
        input.token_replay_available !== expectAvailable) {
      defects.push("token-replay-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_replay_available !== true) {
      defects.push("replay-history-without-token-entry");
    }
    if (input.replay_recheck_available === true &&
        input.token_replay_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有防重放令牌恒重新防重放可用, 不冒充挂着却无路可走
    if (isIntIn(replay, L.count_min, L.count_max) && replay > 0 &&
        input.replay_recheck_available !== true) {
      defects.push("replay-without-recheck");
    }
  }
  // 顺序专有: 防重放防重放不超 TTL, 有防重放令牌时防重放恒在重新防重放窗内, 访客防重放恒0
  if (isIntIn(input.replay_total_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.replay_total_days as number) > (input.token_ttl_days as number)) defects.push("replay-replay-over-ttl");
  if (isIntIn(input.replay_token_count,0,999) && (input.replay_token_count as number)>0 && isIntIn(input.replay_total_days,0,365) && isIntIn(input.replay_window_days,1,90) && (input.replay_total_days as number) > (input.replay_window_days as number)) defects.push("replay-outside-window");
  if (!signedIn && input.replay_total_days !== 0) defects.push("guest-replay-replay-nonzero");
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

export function currentTokenReplayClaim(): TokenReplayClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "replay-overview",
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
    token_replay_required: true,
    masked_preview_only: true,
    replay_notice_lead_required: true,
    replay_reference_required: true,
    replay_timeout_escalation_required: true,
    replay_bounded_required: true, replay_checksum_required: true, replay_unique_required: true, replay_no_reuse_after_revoke_required: true, replay_immutable_required: true, replay_audit_trail_required: true, replay_full_length_required: true, replay_canonical_only_required: true, replay_zero_width_stripped_required: true, replay_whitespace_trimmed_required: true, replay_homoglyph_rejected_required: true, replay_case_sensitive_required: true, replay_hard_cap_required: true, replay_original_preserved_required: true, replay_mismatch_blocks_required: true, replay_not_secret_required: true, replay_delay_required: true, replay_randomized_required: true, replay_exponential_required: true, replay_base_delay_pinned_required: true, replay_max_delay_capped_required: true, replay_multiplier_pinned_required: true, replay_full_coverage_required: true, replay_respect_retry_after_required: true, replay_cap_monotonic_required: true, replay_core_required: true, replay_only_retryable_required: true, replay_key_unique_per_request_required: true, replay_same_key_same_result_required: true, replay_key_bound_to_payload_required: true, replay_replay_returns_original_required: true, replay_no_concurrent_duplicate_required: true, replay_key_expiry_pinned_required: true, replay_conflict_blocks_required: true, replay_window_pinned_required: true, replay_nonce_unique_required: true, replay_timestamp_freshness_required: true, replay_seen_cache_required: true, replay_reject_duplicate_required: true, replay_clock_skew_capped_required: true, replay_one_time_use_required: true, replay_accepted_opened: false, replay_window_unbounded_opened: false, replay_nonce_reuse_opened: false, replay_stale_accepted_opened: false, replay_cache_bypass_opened: false, replay_infinite_opened: false, replay_non_retryable_opened: false, replay_early_exit_opened: false, replay_duplicate_allowed: false, replay_reuse_after_revoke_enabled: false, replay_contains_credential_enabled: false, replay_loose_enabled: false, replay_truncated_enabled: false, replay_immediate_storm_opened: false, replay_fixed_interval_opened: false, replay_immediate_opened: false, replay_unbounded_delay_opened: false, replay_no_coverage_opened: false, replay_key_reuse_opened: false, replay_result_mutated_opened: false, replay_concurrent_execute_opened: false, replay_conflict_ignored_opened: false, replay_no_expiry_opened: false, priority_jumping_enabled: false,
    auto_replay_recheck_without_confirmation: false,
    replay_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_replay_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    replay_pagination_required: true,
    export_token_replay_enabled: false,
    replay_notice_required: true,
    silent_replay_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    replay_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    replay_total_days: 0,
    replay_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_replay_available: false,
    history_available: false,
    replay_recheck_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenReplayLayout(claim: unknown): string[][] {
  if (!validateTokenReplayClaim(claim).ok) return [];
  const c = claim as TokenReplayClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenReplaySummary(claim: unknown): string {
  if (!validateTokenReplayClaim(claim).ok) return "";
  const c = claim as TokenReplayClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无防重放令牌 · 登录后手动重新防重放令牌（只读 mcp:read·防重放提前通知·重新防重放须手动确认·防重放须引用原请求·防重放超时须升级·重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·防重放键须每请求唯一·同键须同结果·防重放键须绑请求体·重放须返原结果·同键不许并发执行·防重放键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·防重放须全程生效·只重试可重试错误·防重放键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核防重放不许短路截断·只核防重放规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·防重放不是秘密不能单独鉴权·不自由改防重放不含空白同形字、唯一不可篡改、撤销后不复用、防重放不含凭证值恒守不许插队·不自动重新防重放·防重放窗口须钉死·nonce须唯一·时间戳须新鲜·已见缓存须查·重复请求须拒绝·时钟偏差须封顶·令牌须一次性使用·不接受重放·不无界窗口·不复用nonce·不接受过期时间戳·不绕过已见缓存·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 防重放令牌 ${c.replay_token_count}`;
  return c.token_replay_available ? `${base} · 可手动重新防重放令牌`
    : `${base} · 令牌防重放入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenReplay(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenReplayClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenReplayClaim();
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
    claim.replay_total_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_replay_available = available;
    claim.history_available = available;
    claim.replay_recheck_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenReplayClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
