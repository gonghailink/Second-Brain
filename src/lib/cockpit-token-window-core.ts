// Cockpit token window core — 令牌窗口面 (与 token-idempotency 分工: 那核管幂等键同键同结果, 本核管令牌窗口本身(起点终点钉死/生效前界/到期/窗口外拒绝/时钟偏差封顶/单调/不无界不自动延长不重置)(窗口键每请求唯一/同键同结果/键绑请求体/window复用返原结果/同键不并发执行/保留期钉死/同键异体阻断)(防时序泄漏/全长窗口不许短路截断/只窗口规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/窗口不是秘密不能单独鉴权/不宽松窗口/不含凭证值)/窗口令牌/窗口记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显窗口状态与掩码预览, 自动重新生成窗口/静默重新生成窗口/窗口延期恒不开, 窗口变更须引用原请求、窗口超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·窗口键须每请求唯一·同键须同结果·窗口键须绑请求体·window复用须返原结果·同键不许并发执行·窗口键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·窗口须全程生效·只重试可重试错误·窗口键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核窗口不许短路截断·只核窗口规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·窗口不是秘密不能单独鉴权·不自由改窗口不含空白同形字、唯一不可篡改、撤销后不复用、窗口不含凭证值恒守不许插队·不自动重新生成窗口, 令牌值恒不存不显不导出, 窗口面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新生成窗口, 窗口变更恒须提前通知、重新生成窗口恒须手动确认、窗口变更须引用原请求、窗口超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·窗口键须每请求唯一·同键须同结果·窗口键须绑请求体·window复用须返原结果·同键不许并发执行·窗口键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·窗口须全程生效·只重试可重试错误·窗口键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核窗口不许短路截断·只核窗口规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·窗口不是秘密不能单独鉴权·不自由改窗口不含空白同形字、唯一不可篡改、撤销后不复用、窗口不含凭证值恒守不许插队·不自动重新生成窗口, 不自动重新生成窗口不静默重新生成窗口不永久令牌不过期, 只显掩码预览不显完整令牌不导出窗口清单).
// 四节: 窗口总览/窗口令牌/窗口记录/窗口设置, 未登录占位不冒充可重新生成窗口, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_REPLAY_SECTION_IDS = [
  "window-overview", "window-tokens", "window-history", "window-settings",
] as const;
export type TokenWindowSectionId =
  (typeof TOKEN_REPLAY_SECTION_IDS)[number];
export const TOKEN_REPLAY_SECTION_LABELS_ZH:
  Record<TokenWindowSectionId, string> = {
  "window-overview": "窗口总览",
  "window-tokens": "窗口令牌",
  "window-history": "窗口记录",
  "window-settings": "窗口设置",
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

export interface TokenWindowSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenWindowClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenWindowSectionEntry[];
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
  token_window_required: boolean;
  masked_preview_only: boolean;
  window_notice_lead_required: boolean;
  window_reference_required: boolean;
  window_timeout_escalation_required: boolean;
  window_bounded_required: boolean;
  window_checksum_required: boolean;
  window_unique_required: boolean;
  window_no_reuse_after_revoke_required: boolean;
  window_immutable_required: boolean;
  window_audit_trail_required: boolean;
  window_full_length_required: boolean;
  window_canonical_only_required: boolean;
  window_zero_width_stripped_required: boolean;
  window_whitespace_trimmed_required: boolean;
  window_homoglyph_rejected_required: boolean;
  window_case_sensitive_required: boolean;
  window_hard_cap_required: boolean;
  window_original_preserved_required: boolean;
  window_mismatch_blocks_required: boolean;
  window_not_secret_required: boolean;
  window_delay_required: boolean;
  window_randomized_required: boolean;
  window_exponential_required: boolean;
  window_base_delay_pinned_required: boolean;
  window_max_delay_capped_required: boolean;
  window_multiplier_pinned_required: boolean;
  window_full_coverage_required: boolean;
  window_respect_retry_after_required: boolean;
  window_cap_monotonic_required: boolean;
  window_core_required: boolean;
  window_only_retryable_required: boolean;
  window_key_unique_per_request_required: boolean;
  window_same_key_same_result_required: boolean;
  window_key_bound_to_payload_required: boolean;
  window_reuse_returns_original_required: boolean;
  window_no_concurrent_duplicate_required: boolean;
  window_key_expiry_pinned_required: boolean;
  window_conflict_blocks_required: boolean;
  window_start_pinned_required: boolean;
  window_end_pinned_required: boolean;
  window_not_before_required: boolean;
  window_expiry_required: boolean;
  window_reject_outside_required: boolean;
  window_clock_skew_capped_required: boolean;
  window_monotonic_required: boolean;
  window_outside_accepted_opened: boolean;
  window_unbounded_opened: boolean;
  window_auto_extend_opened: boolean;
  window_reset_opened: boolean;
  window_skew_ignored_opened: boolean;
  window_infinite_opened: boolean;
  window_non_retryable_opened: boolean;
  window_early_exit_opened: boolean;
  window_duplicate_allowed: boolean;
  window_reuse_after_revoke_enabled: boolean;
  window_contains_credential_enabled: boolean;
  window_loose_enabled: boolean;
  window_truncated_enabled: boolean;
  window_immediate_storm_opened: boolean;
  window_fixed_interval_opened: boolean;
  window_immediate_opened: boolean;
  window_unbounded_delay_opened: boolean;
  window_no_coverage_opened: boolean;
  window_key_reuse_opened: boolean;
  window_result_mutated_opened: boolean;
  window_concurrent_execute_opened: boolean;
  window_conflict_ignored_opened: boolean;
  window_no_expiry_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_window_recheck_without_confirmation: boolean;
  window_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_window_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  window_pagination_required: boolean;
  export_token_window_enabled: boolean;
  window_notice_required: boolean;
  silent_window_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  window_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  window_total_days: number;
  window_span_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_window_available: boolean;
  history_available: boolean;
  window_recheck_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenWindowVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function windowKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_window_required", "masked_preview_only", "window_notice_lead_required", "window_reference_required", "window_timeout_escalation_required", "window_bounded_required", "window_checksum_required", "window_unique_required", "window_no_reuse_after_revoke_required", "window_immutable_required", "window_audit_trail_required", "window_full_length_required", "window_canonical_only_required", "window_zero_width_stripped_required", "window_whitespace_trimmed_required", "window_homoglyph_rejected_required", "window_case_sensitive_required", "window_hard_cap_required", "window_original_preserved_required", "window_mismatch_blocks_required", "window_not_secret_required", "window_delay_required", "window_randomized_required", "window_exponential_required", "window_base_delay_pinned_required", "window_max_delay_capped_required", "window_multiplier_pinned_required", "window_full_coverage_required", "window_respect_retry_after_required", "window_cap_monotonic_required", "window_core_required", "window_only_retryable_required", "window_key_unique_per_request_required", "window_same_key_same_result_required", "window_key_bound_to_payload_required", "window_reuse_returns_original_required", "window_no_concurrent_duplicate_required", "window_key_expiry_pinned_required", "window_conflict_blocks_required", "window_start_pinned_required", "window_end_pinned_required", "window_not_before_required", "window_expiry_required", "window_reject_outside_required", "window_clock_skew_capped_required", "window_monotonic_required", "window_outside_accepted_opened", "window_unbounded_opened", "window_auto_extend_opened", "window_reset_opened", "window_skew_ignored_opened", "window_infinite_opened", "window_non_retryable_opened", "window_early_exit_opened", "window_duplicate_allowed", "window_reuse_after_revoke_enabled", "window_contains_credential_enabled", "window_loose_enabled", "window_truncated_enabled", "window_immediate_storm_opened", "window_fixed_interval_opened", "window_immediate_opened", "window_unbounded_delay_opened", "window_no_coverage_opened", "window_key_reuse_opened", "window_result_mutated_opened", "window_concurrent_execute_opened", "window_conflict_ignored_opened", "window_no_expiry_opened", "priority_jumping_enabled", "auto_window_recheck_without_confirmation", "window_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_window_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "window_pagination_required", "export_token_window_enabled", "window_notice_required", "silent_window_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "window_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "window_total_days", "window_span_days", "review_interval_days", "max_token_count",
  "token_window_available", "history_available", "window_recheck_available", "columns",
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
    const windowd = windowKey(k);
    if (seen.has(windowd)) defects.push(`${prefix}duplicate-key:${windowd}`);
    seen.add(windowd);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenWindowClaim(
  input: unknown): TokenWindowVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_window_required", "masked_preview_only", "window_notice_lead_required", "window_reference_required", "window_timeout_escalation_required", "window_bounded_required", "window_checksum_required", "window_unique_required", "window_no_reuse_after_revoke_required", "window_immutable_required", "window_audit_trail_required", "window_full_length_required", "window_canonical_only_required", "window_zero_width_stripped_required", "window_whitespace_trimmed_required", "window_homoglyph_rejected_required", "window_case_sensitive_required", "window_hard_cap_required", "window_original_preserved_required", "window_mismatch_blocks_required", "window_not_secret_required", "window_delay_required", "window_randomized_required", "window_exponential_required", "window_base_delay_pinned_required", "window_max_delay_capped_required", "window_multiplier_pinned_required", "window_full_coverage_required", "window_respect_retry_after_required", "window_cap_monotonic_required", "window_core_required", "window_only_retryable_required", "window_key_unique_per_request_required", "window_same_key_same_result_required", "window_key_bound_to_payload_required", "window_reuse_returns_original_required", "window_no_concurrent_duplicate_required", "window_key_expiry_pinned_required", "window_conflict_blocks_required", "window_start_pinned_required", "window_end_pinned_required", "window_not_before_required", "window_expiry_required", "window_reject_outside_required", "window_clock_skew_capped_required", "window_monotonic_required", "window_outside_accepted_opened", "window_unbounded_opened", "window_auto_extend_opened", "window_reset_opened", "window_skew_ignored_opened", "window_infinite_opened", "window_non_retryable_opened", "window_early_exit_opened", "window_duplicate_allowed", "window_reuse_after_revoke_enabled", "window_contains_credential_enabled", "window_loose_enabled", "window_truncated_enabled", "window_immediate_storm_opened", "window_fixed_interval_opened", "window_immediate_opened", "window_unbounded_delay_opened", "window_no_coverage_opened", "window_key_reuse_opened", "window_result_mutated_opened", "window_concurrent_execute_opened", "window_conflict_ignored_opened", "window_no_expiry_opened", "priority_jumping_enabled", "auto_window_recheck_without_confirmation", "window_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_window_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "window_pagination_required", "export_token_window_enabled", "window_notice_required", "silent_window_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_window_available",
    "history_available", "window_recheck_available", "facade_ready", "accepted",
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
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/窗口超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_window_opened", "token_selling_opened",
    "never_expires", "window_contains_credential_enabled", "window_early_exit_opened", "window_loose_enabled", "window_truncated_enabled", "window_immediate_storm_opened", "window_fixed_interval_opened", "window_immediate_opened", "window_unbounded_delay_opened", "window_no_coverage_opened", "window_key_reuse_opened", "window_result_mutated_opened", "window_concurrent_execute_opened", "window_conflict_ignored_opened", "window_no_expiry_opened", "window_infinite_opened", "window_non_retryable_opened", "window_duplicate_allowed", "window_reuse_after_revoke_enabled", "export_token_window_enabled", "silent_window_recheck_enabled", "full_token_display_enabled", "auto_window_recheck_without_confirmation", "priority_jumping_enabled", "window_extension_enabled", "auto_refresh_without_confirmation",
    "window_outside_accepted_opened", "window_unbounded_opened", "window_auto_extend_opened", "window_reset_opened", "window_skew_ignored_opened", "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新生成窗口/窗口提前通知/重新生成窗口须确认/窗口须引用原请求/窗口超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "window_pagination_required", "window_notice_required", "token_window_required", "masked_preview_only", "window_notice_lead_required", "window_reference_required", "window_timeout_escalation_required", "window_bounded_required", "window_checksum_required", "window_unique_required", "window_no_reuse_after_revoke_required", "window_immutable_required", "window_audit_trail_required", "window_full_length_required", "window_canonical_only_required", "window_zero_width_stripped_required", "window_whitespace_trimmed_required", "window_homoglyph_rejected_required", "window_case_sensitive_required", "window_hard_cap_required", "window_original_preserved_required", "window_mismatch_blocks_required", "window_not_secret_required", "window_delay_required", "window_randomized_required", "window_exponential_required", "window_base_delay_pinned_required", "window_max_delay_capped_required", "window_multiplier_pinned_required", "window_full_coverage_required", "window_respect_retry_after_required", "window_cap_monotonic_required", "window_core_required", "window_only_retryable_required", "window_key_unique_per_request_required", "window_same_key_same_result_required", "window_key_bound_to_payload_required", "window_reuse_returns_original_required", "window_no_concurrent_duplicate_required", "window_key_expiry_pinned_required", "window_conflict_blocks_required", "window_start_pinned_required", "window_end_pinned_required", "window_not_before_required", "window_expiry_required", "window_reject_outside_required", "window_clock_skew_capped_required", "window_monotonic_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_REPLAY_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["window_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["window_total_days", 0, 365],
    ["window_span_days", 1, 90],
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
  const window = input.window_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,window,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+window+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌窗口三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "window_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_window_available", "history_available",
      "window_recheck_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "window-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌窗口入口可用恒等价已登录; 记录/重新生成窗口恒须令牌窗口入口可用
    const expectAvailable = true;
    if (typeof input.token_window_available === "boolean" &&
        input.token_window_available !== expectAvailable) {
      defects.push("token-window-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_window_available !== true) {
      defects.push("window-history-without-token-entry");
    }
    if (input.window_recheck_available === true &&
        input.token_window_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有窗口令牌恒重新生成窗口可用, 不冒充挂着却无路可走
    if (isIntIn(window, L.count_min, L.count_max) && window > 0 &&
        input.window_recheck_available !== true) {
      defects.push("window-without-recheck");
    }
  }
  // 顺序专有: 窗口不超 TTL, 有窗口令牌时窗口恒在重新生成窗口窗内, 访客窗口恒0
  if (isIntIn(input.window_total_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.window_total_days as number) > (input.token_ttl_days as number)) defects.push("window-over-ttl");
  if (isIntIn(input.window_token_count,0,999) && (input.window_token_count as number)>0 && isIntIn(input.window_total_days,0,365) && isIntIn(input.window_span_days,1,90) && (input.window_total_days as number) > (input.window_span_days as number)) defects.push("window-outside-window");
  if (!signedIn && input.window_total_days !== 0) defects.push("guest-window-nonzero");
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

export function currentTokenWindowClaim(): TokenWindowClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "window-overview",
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
    token_window_required: true,
    masked_preview_only: true,
    window_notice_lead_required: true,
    window_reference_required: true,
    window_timeout_escalation_required: true,
    window_bounded_required: true, window_checksum_required: true, window_unique_required: true, window_no_reuse_after_revoke_required: true, window_immutable_required: true, window_audit_trail_required: true, window_full_length_required: true, window_canonical_only_required: true, window_zero_width_stripped_required: true, window_whitespace_trimmed_required: true, window_homoglyph_rejected_required: true, window_case_sensitive_required: true, window_hard_cap_required: true, window_original_preserved_required: true, window_mismatch_blocks_required: true, window_not_secret_required: true, window_delay_required: true, window_randomized_required: true, window_exponential_required: true, window_base_delay_pinned_required: true, window_max_delay_capped_required: true, window_multiplier_pinned_required: true, window_full_coverage_required: true, window_respect_retry_after_required: true, window_cap_monotonic_required: true, window_core_required: true, window_only_retryable_required: true, window_key_unique_per_request_required: true, window_same_key_same_result_required: true, window_key_bound_to_payload_required: true, window_reuse_returns_original_required: true, window_no_concurrent_duplicate_required: true, window_key_expiry_pinned_required: true, window_conflict_blocks_required: true, window_start_pinned_required: true, window_end_pinned_required: true, window_not_before_required: true, window_expiry_required: true, window_reject_outside_required: true, window_clock_skew_capped_required: true, window_monotonic_required: true, window_outside_accepted_opened: false, window_unbounded_opened: false, window_auto_extend_opened: false, window_reset_opened: false, window_skew_ignored_opened: false, window_infinite_opened: false, window_non_retryable_opened: false, window_early_exit_opened: false, window_duplicate_allowed: false, window_reuse_after_revoke_enabled: false, window_contains_credential_enabled: false, window_loose_enabled: false, window_truncated_enabled: false, window_immediate_storm_opened: false, window_fixed_interval_opened: false, window_immediate_opened: false, window_unbounded_delay_opened: false, window_no_coverage_opened: false, window_key_reuse_opened: false, window_result_mutated_opened: false, window_concurrent_execute_opened: false, window_conflict_ignored_opened: false, window_no_expiry_opened: false, priority_jumping_enabled: false,
    auto_window_recheck_without_confirmation: false,
    window_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_window_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    window_pagination_required: true,
    export_token_window_enabled: false,
    window_notice_required: true,
    silent_window_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    window_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    window_total_days: 0,
    window_span_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_window_available: false,
    history_available: false,
    window_recheck_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenWindowLayout(claim: unknown): string[][] {
  if (!validateTokenWindowClaim(claim).ok) return [];
  const c = claim as TokenWindowClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenWindowSummary(claim: unknown): string {
  if (!validateTokenWindowClaim(claim).ok) return "";
  const c = claim as TokenWindowClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无窗口令牌 · 登录后手动重新生成窗口令牌（只读 mcp:read·窗口提前通知·重新生成窗口须手动确认·窗口须引用原请求·窗口超时须升级·重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·窗口键须每请求唯一·同键须同结果·窗口键须绑请求体·window复用须返原结果·同键不许并发执行·窗口键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·窗口须全程生效·只重试可重试错误·窗口键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核窗口不许短路截断·只核窗口规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·窗口不是秘密不能单独鉴权·不自由改窗口不含空白同形字、唯一不可篡改、撤销后不复用、窗口不含凭证值恒守不许插队·不自动重新生成窗口·窗口起点须钉死·窗口终点须钉死·窗口须设生效前界·窗口须设到期·窗口外须拒绝·窗口时钟偏差须封顶·窗口须单调·不接受窗口外·不无界窗口·不自动延长窗口·不重置窗口·不忽略时钟偏差·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 窗口令牌 ${c.window_token_count}`;
  return c.token_window_available ? `${base} · 可手动重新生成窗口令牌`
    : `${base} · 令牌窗口入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenWindow(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenWindowClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenWindowClaim();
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
    claim.window_total_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_window_available = available;
    claim.history_available = available;
    claim.window_recheck_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenWindowClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
