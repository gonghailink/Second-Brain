// Cockpit token idempotency core — 令牌幂等面 (与 token-attempt 分工: 那核管尝试本身(序号单调/唯一号/超时取消), 本核管令牌幂等本身(幂等键每请求唯一/同键同结果/键绑请求体/重放返原结果/同键不并发执行/保留期钉死/同键异体阻断)(防时序泄漏/全长幂等不许短路截断/只幂等规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/幂等不是秘密不能单独鉴权/不宽松幂等/不含凭证值)/幂等令牌/幂等记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显幂等状态与掩码预览, 自动重新幂等/静默重新幂等/幂等延期恒不开, 幂等变更须引用原请求、幂等超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·幂等键须每请求唯一·同键须同结果·幂等键须绑请求体·重放须返原结果·同键不许并发执行·幂等键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·幂等须全程生效·只重试可重试错误·幂等键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核幂等不许短路截断·只核幂等规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·幂等不是秘密不能单独鉴权·不自由改幂等不含空白同形字、唯一不可篡改、撤销后不复用、幂等不含凭证值恒守不许插队·不自动重新幂等, 令牌值恒不存不显不导出, 幂等面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新幂等, 幂等变更恒须提前通知、重新幂等恒须手动确认、幂等变更须引用原请求、幂等超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·幂等键须每请求唯一·同键须同结果·幂等键须绑请求体·重放须返原结果·同键不许并发执行·幂等键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·幂等须全程生效·只重试可重试错误·幂等键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核幂等不许短路截断·只核幂等规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·幂等不是秘密不能单独鉴权·不自由改幂等不含空白同形字、唯一不可篡改、撤销后不复用、幂等不含凭证值恒守不许插队·不自动重新幂等, 不自动重新幂等不静默重新幂等不永久令牌不过期, 只显掩码预览不显完整令牌不导出幂等清单).
// 四节: 幂等总览/幂等令牌/幂等记录/幂等设置, 未登录占位不冒充可重新幂等, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_IDEMPOTENCY_SECTION_IDS = [
  "idempotency-overview", "idempotency-tokens", "idempotency-history", "idempotency-settings",
] as const;
export type TokenIdempotencySectionId =
  (typeof TOKEN_IDEMPOTENCY_SECTION_IDS)[number];
export const TOKEN_IDEMPOTENCY_SECTION_LABELS_ZH:
  Record<TokenIdempotencySectionId, string> = {
  "idempotency-overview": "幂等总览",
  "idempotency-tokens": "幂等令牌",
  "idempotency-history": "幂等记录",
  "idempotency-settings": "幂等设置",
};
export const TOKEN_IDEMPOTENCY_SCOPES = ["mcp:read"] as const;
export const TOKEN_IDEMPOTENCY_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const TOKEN_IDEMPOTENCY_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  token_ttl_days_min: 1, token_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_token_count_min: 1, max_token_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface TokenIdempotencySectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenIdempotencyClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenIdempotencySectionEntry[];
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
  token_idempotency_required: boolean;
  masked_preview_only: boolean;
  idempotency_notice_lead_required: boolean;
  idempotency_reference_required: boolean;
  idempotency_timeout_escalation_required: boolean;
  idempotency_bounded_required: boolean;
  idempotency_checksum_required: boolean;
  idempotency_unique_required: boolean;
  idempotency_no_reuse_after_revoke_required: boolean;
  idempotency_immutable_required: boolean;
  idempotency_audit_trail_required: boolean;
  idempotency_full_length_required: boolean;
  idempotency_canonical_only_required: boolean;
  idempotency_zero_width_stripped_required: boolean;
  idempotency_whitespace_trimmed_required: boolean;
  idempotency_homoglyph_rejected_required: boolean;
  idempotency_case_sensitive_required: boolean;
  idempotency_hard_cap_required: boolean;
  idempotency_original_preserved_required: boolean;
  idempotency_mismatch_blocks_required: boolean;
  idempotency_not_secret_required: boolean;
  idempotency_delay_required: boolean;
  idempotency_randomized_required: boolean;
  idempotency_exponential_required: boolean;
  idempotency_base_delay_pinned_required: boolean;
  idempotency_max_delay_capped_required: boolean;
  idempotency_multiplier_pinned_required: boolean;
  idempotency_full_coverage_required: boolean;
  idempotency_respect_retry_after_required: boolean;
  idempotency_cap_monotonic_required: boolean;
  idempotency_core_required: boolean;
  idempotency_only_retryable_required: boolean;
  idempotency_key_unique_per_request_required: boolean;
  idempotency_same_key_same_result_required: boolean;
  idempotency_key_bound_to_payload_required: boolean;
  idempotency_replay_returns_original_required: boolean;
  idempotency_no_concurrent_duplicate_required: boolean;
  idempotency_key_expiry_pinned_required: boolean;
  idempotency_conflict_blocks_required: boolean;
  idempotency_infinite_opened: boolean;
  idempotency_non_retryable_opened: boolean;
  idempotency_early_exit_opened: boolean;
  idempotency_duplicate_allowed: boolean;
  idempotency_reuse_after_revoke_enabled: boolean;
  idempotency_contains_credential_enabled: boolean;
  idempotency_loose_enabled: boolean;
  idempotency_truncated_enabled: boolean;
  idempotency_immediate_storm_opened: boolean;
  idempotency_fixed_interval_opened: boolean;
  idempotency_immediate_opened: boolean;
  idempotency_unbounded_delay_opened: boolean;
  idempotency_no_coverage_opened: boolean;
  idempotency_key_reuse_opened: boolean;
  idempotency_result_mutated_opened: boolean;
  idempotency_concurrent_execute_opened: boolean;
  idempotency_conflict_ignored_opened: boolean;
  idempotency_no_expiry_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_idempotency_recheck_without_confirmation: boolean;
  idempotency_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_idempotency_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  idempotency_pagination_required: boolean;
  export_token_idempotency_enabled: boolean;
  idempotency_notice_required: boolean;
  silent_idempotency_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  idempotency_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  idempotency_total_days: number;
  idempotency_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_idempotency_available: boolean;
  history_available: boolean;
  idempotency_recheck_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenIdempotencyVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function idempotencyKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_idempotency_required", "masked_preview_only", "idempotency_notice_lead_required", "idempotency_reference_required", "idempotency_timeout_escalation_required", "idempotency_bounded_required", "idempotency_checksum_required", "idempotency_unique_required", "idempotency_no_reuse_after_revoke_required", "idempotency_immutable_required", "idempotency_audit_trail_required", "idempotency_full_length_required", "idempotency_canonical_only_required", "idempotency_zero_width_stripped_required", "idempotency_whitespace_trimmed_required", "idempotency_homoglyph_rejected_required", "idempotency_case_sensitive_required", "idempotency_hard_cap_required", "idempotency_original_preserved_required", "idempotency_mismatch_blocks_required", "idempotency_not_secret_required", "idempotency_delay_required", "idempotency_randomized_required", "idempotency_exponential_required", "idempotency_base_delay_pinned_required", "idempotency_max_delay_capped_required", "idempotency_multiplier_pinned_required", "idempotency_full_coverage_required", "idempotency_respect_retry_after_required", "idempotency_cap_monotonic_required", "idempotency_core_required", "idempotency_only_retryable_required", "idempotency_key_unique_per_request_required", "idempotency_same_key_same_result_required", "idempotency_key_bound_to_payload_required", "idempotency_replay_returns_original_required", "idempotency_no_concurrent_duplicate_required", "idempotency_key_expiry_pinned_required", "idempotency_conflict_blocks_required", "idempotency_infinite_opened", "idempotency_non_retryable_opened", "idempotency_early_exit_opened", "idempotency_duplicate_allowed", "idempotency_reuse_after_revoke_enabled", "idempotency_contains_credential_enabled", "idempotency_loose_enabled", "idempotency_truncated_enabled", "idempotency_immediate_storm_opened", "idempotency_fixed_interval_opened", "idempotency_immediate_opened", "idempotency_unbounded_delay_opened", "idempotency_no_coverage_opened", "idempotency_key_reuse_opened", "idempotency_result_mutated_opened", "idempotency_concurrent_execute_opened", "idempotency_conflict_ignored_opened", "idempotency_no_expiry_opened", "priority_jumping_enabled", "auto_idempotency_recheck_without_confirmation", "idempotency_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_idempotency_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "idempotency_pagination_required", "export_token_idempotency_enabled", "idempotency_notice_required", "silent_idempotency_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "idempotency_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "idempotency_total_days", "idempotency_window_days", "review_interval_days", "max_token_count",
  "token_idempotency_available", "history_available", "idempotency_recheck_available", "columns",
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
    const idempotencyd = idempotencyKey(k);
    if (seen.has(idempotencyd)) defects.push(`${prefix}duplicate-key:${idempotencyd}`);
    seen.add(idempotencyd);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenIdempotencyClaim(
  input: unknown): TokenIdempotencyVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_idempotency_required", "masked_preview_only", "idempotency_notice_lead_required", "idempotency_reference_required", "idempotency_timeout_escalation_required", "idempotency_bounded_required", "idempotency_checksum_required", "idempotency_unique_required", "idempotency_no_reuse_after_revoke_required", "idempotency_immutable_required", "idempotency_audit_trail_required", "idempotency_full_length_required", "idempotency_canonical_only_required", "idempotency_zero_width_stripped_required", "idempotency_whitespace_trimmed_required", "idempotency_homoglyph_rejected_required", "idempotency_case_sensitive_required", "idempotency_hard_cap_required", "idempotency_original_preserved_required", "idempotency_mismatch_blocks_required", "idempotency_not_secret_required", "idempotency_delay_required", "idempotency_randomized_required", "idempotency_exponential_required", "idempotency_base_delay_pinned_required", "idempotency_max_delay_capped_required", "idempotency_multiplier_pinned_required", "idempotency_full_coverage_required", "idempotency_respect_retry_after_required", "idempotency_cap_monotonic_required", "idempotency_core_required", "idempotency_only_retryable_required", "idempotency_key_unique_per_request_required", "idempotency_same_key_same_result_required", "idempotency_key_bound_to_payload_required", "idempotency_replay_returns_original_required", "idempotency_no_concurrent_duplicate_required", "idempotency_key_expiry_pinned_required", "idempotency_conflict_blocks_required", "idempotency_infinite_opened", "idempotency_non_retryable_opened", "idempotency_early_exit_opened", "idempotency_duplicate_allowed", "idempotency_reuse_after_revoke_enabled", "idempotency_contains_credential_enabled", "idempotency_loose_enabled", "idempotency_truncated_enabled", "idempotency_immediate_storm_opened", "idempotency_fixed_interval_opened", "idempotency_immediate_opened", "idempotency_unbounded_delay_opened", "idempotency_no_coverage_opened", "idempotency_key_reuse_opened", "idempotency_result_mutated_opened", "idempotency_concurrent_execute_opened", "idempotency_conflict_ignored_opened", "idempotency_no_expiry_opened", "priority_jumping_enabled", "auto_idempotency_recheck_without_confirmation", "idempotency_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_idempotency_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "idempotency_pagination_required", "export_token_idempotency_enabled", "idempotency_notice_required", "silent_idempotency_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_idempotency_available",
    "history_available", "idempotency_recheck_available", "facade_ready", "accepted",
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
      TOKEN_IDEMPOTENCY_LIMITS.whitelist_tool_count_min,
      TOKEN_IDEMPOTENCY_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(TOKEN_IDEMPOTENCY_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/幂等超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_idempotency_opened", "token_selling_opened",
    "never_expires", "idempotency_contains_credential_enabled", "idempotency_early_exit_opened", "idempotency_loose_enabled", "idempotency_truncated_enabled", "idempotency_immediate_storm_opened", "idempotency_fixed_interval_opened", "idempotency_immediate_opened", "idempotency_unbounded_delay_opened", "idempotency_no_coverage_opened", "idempotency_key_reuse_opened", "idempotency_result_mutated_opened", "idempotency_concurrent_execute_opened", "idempotency_conflict_ignored_opened", "idempotency_no_expiry_opened", "idempotency_infinite_opened", "idempotency_non_retryable_opened", "idempotency_duplicate_allowed", "idempotency_reuse_after_revoke_enabled", "export_token_idempotency_enabled", "silent_idempotency_recheck_enabled", "full_token_display_enabled", "auto_idempotency_recheck_without_confirmation", "priority_jumping_enabled", "idempotency_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新幂等/幂等提前通知/重新幂等须确认/幂等须引用原请求/幂等超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "idempotency_pagination_required", "idempotency_notice_required", "token_idempotency_required", "masked_preview_only", "idempotency_notice_lead_required", "idempotency_reference_required", "idempotency_timeout_escalation_required", "idempotency_bounded_required", "idempotency_checksum_required", "idempotency_unique_required", "idempotency_no_reuse_after_revoke_required", "idempotency_immutable_required", "idempotency_audit_trail_required", "idempotency_full_length_required", "idempotency_canonical_only_required", "idempotency_zero_width_stripped_required", "idempotency_whitespace_trimmed_required", "idempotency_homoglyph_rejected_required", "idempotency_case_sensitive_required", "idempotency_hard_cap_required", "idempotency_original_preserved_required", "idempotency_mismatch_blocks_required", "idempotency_not_secret_required", "idempotency_delay_required", "idempotency_randomized_required", "idempotency_exponential_required", "idempotency_base_delay_pinned_required", "idempotency_max_delay_capped_required", "idempotency_multiplier_pinned_required", "idempotency_full_coverage_required", "idempotency_respect_retry_after_required", "idempotency_cap_monotonic_required", "idempotency_core_required", "idempotency_only_retryable_required", "idempotency_key_unique_per_request_required", "idempotency_same_key_same_result_required", "idempotency_key_bound_to_payload_required", "idempotency_replay_returns_original_required", "idempotency_no_concurrent_duplicate_required", "idempotency_key_expiry_pinned_required", "idempotency_conflict_blocks_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_IDEMPOTENCY_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["idempotency_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["idempotency_total_days", 0, 365],
    ["idempotency_window_days", 1, 90],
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
  const idempotency = input.idempotency_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,idempotency,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+idempotency+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌幂等三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "idempotency_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_idempotency_available", "history_available",
      "idempotency_recheck_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "idempotency-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌幂等入口可用恒等价已登录; 记录/重新幂等恒须令牌幂等入口可用
    const expectAvailable = true;
    if (typeof input.token_idempotency_available === "boolean" &&
        input.token_idempotency_available !== expectAvailable) {
      defects.push("token-idempotency-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_idempotency_available !== true) {
      defects.push("idempotency-history-without-token-entry");
    }
    if (input.idempotency_recheck_available === true &&
        input.token_idempotency_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有幂等令牌恒重新幂等可用, 不冒充挂着却无路可走
    if (isIntIn(idempotency, L.count_min, L.count_max) && idempotency > 0 &&
        input.idempotency_recheck_available !== true) {
      defects.push("idempotency-without-recheck");
    }
  }
  // 顺序专有: 幂等幂等不超 TTL, 有幂等令牌时幂等恒在重新幂等窗内, 访客幂等恒0
  if (isIntIn(input.idempotency_total_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.idempotency_total_days as number) > (input.token_ttl_days as number)) defects.push("idempotency-idempotency-over-ttl");
  if (isIntIn(input.idempotency_token_count,0,999) && (input.idempotency_token_count as number)>0 && isIntIn(input.idempotency_total_days,0,365) && isIntIn(input.idempotency_window_days,1,90) && (input.idempotency_total_days as number) > (input.idempotency_window_days as number)) defects.push("idempotency-outside-window");
  if (!signedIn && input.idempotency_total_days !== 0) defects.push("guest-idempotency-idempotency-nonzero");
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== TOKEN_IDEMPOTENCY_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = TOKEN_IDEMPOTENCY_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== TOKEN_IDEMPOTENCY_SECTION_LABELS_ZH[wantId]) {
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
    if (!(TOKEN_IDEMPOTENCY_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTokenIdempotencyClaim(): TokenIdempotencyClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "idempotency-overview",
    sections: TOKEN_IDEMPOTENCY_SECTION_IDS.map((id, i) => ({
      id, label_zh: TOKEN_IDEMPOTENCY_SECTION_LABELS_ZH[id],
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
    token_idempotency_required: true,
    masked_preview_only: true,
    idempotency_notice_lead_required: true,
    idempotency_reference_required: true,
    idempotency_timeout_escalation_required: true,
    idempotency_bounded_required: true, idempotency_checksum_required: true, idempotency_unique_required: true, idempotency_no_reuse_after_revoke_required: true, idempotency_immutable_required: true, idempotency_audit_trail_required: true, idempotency_full_length_required: true, idempotency_canonical_only_required: true, idempotency_zero_width_stripped_required: true, idempotency_whitespace_trimmed_required: true, idempotency_homoglyph_rejected_required: true, idempotency_case_sensitive_required: true, idempotency_hard_cap_required: true, idempotency_original_preserved_required: true, idempotency_mismatch_blocks_required: true, idempotency_not_secret_required: true, idempotency_delay_required: true, idempotency_randomized_required: true, idempotency_exponential_required: true, idempotency_base_delay_pinned_required: true, idempotency_max_delay_capped_required: true, idempotency_multiplier_pinned_required: true, idempotency_full_coverage_required: true, idempotency_respect_retry_after_required: true, idempotency_cap_monotonic_required: true, idempotency_core_required: true, idempotency_only_retryable_required: true, idempotency_key_unique_per_request_required: true, idempotency_same_key_same_result_required: true, idempotency_key_bound_to_payload_required: true, idempotency_replay_returns_original_required: true, idempotency_no_concurrent_duplicate_required: true, idempotency_key_expiry_pinned_required: true, idempotency_conflict_blocks_required: true, idempotency_infinite_opened: false, idempotency_non_retryable_opened: false, idempotency_early_exit_opened: false, idempotency_duplicate_allowed: false, idempotency_reuse_after_revoke_enabled: false, idempotency_contains_credential_enabled: false, idempotency_loose_enabled: false, idempotency_truncated_enabled: false, idempotency_immediate_storm_opened: false, idempotency_fixed_interval_opened: false, idempotency_immediate_opened: false, idempotency_unbounded_delay_opened: false, idempotency_no_coverage_opened: false, idempotency_key_reuse_opened: false, idempotency_result_mutated_opened: false, idempotency_concurrent_execute_opened: false, idempotency_conflict_ignored_opened: false, idempotency_no_expiry_opened: false, priority_jumping_enabled: false,
    auto_idempotency_recheck_without_confirmation: false,
    idempotency_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_idempotency_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    idempotency_pagination_required: true,
    export_token_idempotency_enabled: false,
    idempotency_notice_required: true,
    silent_idempotency_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    idempotency_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    idempotency_total_days: 0,
    idempotency_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_idempotency_available: false,
    history_available: false,
    idempotency_recheck_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenIdempotencyLayout(claim: unknown): string[][] {
  if (!validateTokenIdempotencyClaim(claim).ok) return [];
  const c = claim as TokenIdempotencyClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenIdempotencySummary(claim: unknown): string {
  if (!validateTokenIdempotencyClaim(claim).ok) return "";
  const c = claim as TokenIdempotencyClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无幂等令牌 · 登录后手动重新幂等令牌（只读 mcp:read·幂等提前通知·重新幂等须手动确认·幂等须引用原请求·幂等超时须升级·重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·幂等键须每请求唯一·同键须同结果·幂等键须绑请求体·重放须返原结果·同键不许并发执行·幂等键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·幂等须全程生效·只重试可重试错误·幂等键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核幂等不许短路截断·只核幂等规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·幂等不是秘密不能单独鉴权·不自由改幂等不含空白同形字、唯一不可篡改、撤销后不复用、幂等不含凭证值恒守不许插队·不自动重新幂等·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 幂等令牌 ${c.idempotency_token_count}`;
  return c.token_idempotency_available ? `${base} · 可手动重新幂等令牌`
    : `${base} · 令牌幂等入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenIdempotency(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenIdempotencyClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenIdempotencyClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_IDEMPOTENCY_LIMITS.max_devices_min,
        TOKEN_IDEMPOTENCY_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_IDEMPOTENCY_LIMITS.token_ttl_days_min,
        TOKEN_IDEMPOTENCY_LIMITS.token_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_IDEMPOTENCY_LIMITS.review_interval_days_min,
        TOKEN_IDEMPOTENCY_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_IDEMPOTENCY_LIMITS.columns_min,
        TOKEN_IDEMPOTENCY_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.idempotency_total_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_idempotency_available = available;
    claim.history_available = available;
    claim.idempotency_recheck_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenIdempotencyClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
