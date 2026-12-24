// Cockpit token attempt core — 令牌尝试面 (与 token-deadline 分工: 那核管重试期限本身(总期限/到期停止), 本核管令牌尝试本身(尝试序号单调递增/每次尝试唯一号/绑幂等键/结果分类/同幂等键不并发/超时取消/失败不冒充成功)(防时序泄漏/全长尝试不许短路截断/只尝试规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/尝试不是秘密不能单独鉴权/不宽松尝试/不含凭证值)/尝试令牌/尝试记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显尝试状态与掩码预览, 自动重新尝试/静默重新尝试/尝试延期恒不开, 尝试变更须引用原请求、尝试超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·尝试序号须单调递增·每次尝试须有唯一号·每次尝试须绑幂等键·尝试结果须分类·同幂等键不许并发尝试·尝试超时须取消·尝试失败不冒充成功·不无上限尝试·不复用尝试序号·不并发重复尝试·不失败冒充成功·不忽略尝试结果·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无上限尝试·尝试须幂等·只重试可重试错误·尝试次数须封顶·不无限重试·不重试不可重试错误·不无上限尝试风暴·须全长核尝试不许短路截断·只核尝试规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·尝试不是秘密不能单独鉴权·不自由改尝试不含空白同形字、唯一不可篡改、撤销后不复用、尝试不含凭证值恒守不许插队·不自动重新尝试, 令牌值恒不存不显不导出, 尝试面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新尝试, 尝试变更恒须提前通知、重新尝试恒须手动确认、尝试变更须引用原请求、尝试超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·尝试序号须单调递增·每次尝试须有唯一号·每次尝试须绑幂等键·尝试结果须分类·同幂等键不许并发尝试·尝试超时须取消·尝试失败不冒充成功·不无上限尝试·不复用尝试序号·不并发重复尝试·不失败冒充成功·不忽略尝试结果·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无上限尝试·尝试须幂等·只重试可重试错误·尝试次数须封顶·不无限重试·不重试不可重试错误·不无上限尝试风暴·须全长核尝试不许短路截断·只核尝试规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·尝试不是秘密不能单独鉴权·不自由改尝试不含空白同形字、唯一不可篡改、撤销后不复用、尝试不含凭证值恒守不许插队·不自动重新尝试, 不自动重新尝试不静默重新尝试不永久令牌不过期, 只显掩码预览不显完整令牌不导出尝试清单).
// 四节: 尝试总览/尝试令牌/尝试记录/尝试设置, 未登录占位不冒充可重新尝试, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_DEADLINE_SECTION_IDS = [
  "attempt-overview", "attempt-tokens", "attempt-history", "attempt-settings",
] as const;
export type TokenAttemptSectionId =
  (typeof TOKEN_DEADLINE_SECTION_IDS)[number];
export const TOKEN_DEADLINE_SECTION_LABELS_ZH:
  Record<TokenAttemptSectionId, string> = {
  "attempt-overview": "尝试总览",
  "attempt-tokens": "尝试令牌",
  "attempt-history": "尝试记录",
  "attempt-settings": "尝试设置",
};
export const TOKEN_DEADLINE_SCOPES = ["mcp:read"] as const;
export const TOKEN_DEADLINE_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const TOKEN_DEADLINE_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  token_ttl_days_min: 1, token_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_token_count_min: 1, max_token_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface TokenAttemptSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenAttemptClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenAttemptSectionEntry[];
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
  token_attempt_required: boolean;
  masked_preview_only: boolean;
  attempt_notice_lead_required: boolean;
  attempt_reference_required: boolean;
  attempt_timeout_escalation_required: boolean;
  attempt_bounded_required: boolean;
  attempt_checksum_required: boolean;
  attempt_unique_required: boolean;
  attempt_no_reuse_after_revoke_required: boolean;
  attempt_immutable_required: boolean;
  attempt_audit_trail_required: boolean;
  attempt_full_length_required: boolean;
  attempt_canonical_only_required: boolean;
  attempt_zero_width_stripped_required: boolean;
  attempt_whitespace_trimmed_required: boolean;
  attempt_homoglyph_rejected_required: boolean;
  attempt_case_sensitive_required: boolean;
  attempt_hard_cap_required: boolean;
  attempt_original_preserved_required: boolean;
  attempt_mismatch_blocks_required: boolean;
  attempt_not_secret_required: boolean;
  attempt_delay_required: boolean;
  attempt_randomized_required: boolean;
  attempt_exponential_required: boolean;
  attempt_base_delay_pinned_required: boolean;
  attempt_max_delay_capped_required: boolean;
  attempt_multiplier_pinned_required: boolean;
  attempt_full_attempt_required: boolean;
  attempt_respect_retry_after_required: boolean;
  attempt_cap_monotonic_required: boolean;
  attempt_idempotency_required: boolean;
  attempt_only_retryable_required: boolean;
  attempt_number_monotonic_required: boolean;
  attempt_unique_id_required: boolean;
  attempt_idempotency_key_bound_required: boolean;
  attempt_outcome_classified_required: boolean;
  attempt_no_concurrent_duplicate_required: boolean;
  attempt_timeout_cancels_required: boolean;
  attempt_failure_not_success_required: boolean;
  attempt_infinite_opened: boolean;
  attempt_non_retryable_opened: boolean;
  attempt_early_exit_opened: boolean;
  attempt_duplicate_allowed: boolean;
  attempt_reuse_after_revoke_enabled: boolean;
  attempt_contains_credential_enabled: boolean;
  attempt_loose_enabled: boolean;
  attempt_truncated_enabled: boolean;
  attempt_immediate_storm_opened: boolean;
  attempt_fixed_interval_opened: boolean;
  attempt_immediate_opened: boolean;
  attempt_unbounded_delay_opened: boolean;
  attempt_no_attempt_opened: boolean;
  attempt_unbounded_opened: boolean;
  attempt_number_reuse_opened: boolean;
  attempt_concurrent_duplicate_opened: boolean;
  attempt_success_on_failure_opened: boolean;
  attempt_outcome_ignored_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_attempt_recheck_without_confirmation: boolean;
  attempt_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_attempt_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  attempt_pagination_required: boolean;
  export_token_attempt_enabled: boolean;
  attempt_notice_required: boolean;
  silent_attempt_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  attempt_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  attempt_total_days: number;
  attempt_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_attempt_available: boolean;
  history_available: boolean;
  attempt_recheck_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenAttemptVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function attemptKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_attempt_required", "masked_preview_only", "attempt_notice_lead_required", "attempt_reference_required", "attempt_timeout_escalation_required", "attempt_bounded_required", "attempt_checksum_required", "attempt_unique_required", "attempt_no_reuse_after_revoke_required", "attempt_immutable_required", "attempt_audit_trail_required", "attempt_full_length_required", "attempt_canonical_only_required", "attempt_zero_width_stripped_required", "attempt_whitespace_trimmed_required", "attempt_homoglyph_rejected_required", "attempt_case_sensitive_required", "attempt_hard_cap_required", "attempt_original_preserved_required", "attempt_mismatch_blocks_required", "attempt_not_secret_required", "attempt_delay_required", "attempt_randomized_required", "attempt_exponential_required", "attempt_base_delay_pinned_required", "attempt_max_delay_capped_required", "attempt_multiplier_pinned_required", "attempt_full_attempt_required", "attempt_respect_retry_after_required", "attempt_cap_monotonic_required", "attempt_idempotency_required", "attempt_only_retryable_required", "attempt_number_monotonic_required", "attempt_unique_id_required", "attempt_idempotency_key_bound_required", "attempt_outcome_classified_required", "attempt_no_concurrent_duplicate_required", "attempt_timeout_cancels_required", "attempt_failure_not_success_required", "attempt_infinite_opened", "attempt_non_retryable_opened", "attempt_early_exit_opened", "attempt_duplicate_allowed", "attempt_reuse_after_revoke_enabled", "attempt_contains_credential_enabled", "attempt_loose_enabled", "attempt_truncated_enabled", "attempt_immediate_storm_opened", "attempt_fixed_interval_opened", "attempt_immediate_opened", "attempt_unbounded_delay_opened", "attempt_no_attempt_opened", "attempt_unbounded_opened", "attempt_number_reuse_opened", "attempt_concurrent_duplicate_opened", "attempt_success_on_failure_opened", "attempt_outcome_ignored_opened", "priority_jumping_enabled", "auto_attempt_recheck_without_confirmation", "attempt_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_attempt_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "attempt_pagination_required", "export_token_attempt_enabled", "attempt_notice_required", "silent_attempt_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "attempt_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "attempt_total_days", "attempt_window_days", "review_interval_days", "max_token_count",
  "token_attempt_available", "history_available", "attempt_recheck_available", "columns",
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
    const attemptd = attemptKey(k);
    if (seen.has(attemptd)) defects.push(`${prefix}duplicate-key:${attemptd}`);
    seen.add(attemptd);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenAttemptClaim(
  input: unknown): TokenAttemptVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_attempt_required", "masked_preview_only", "attempt_notice_lead_required", "attempt_reference_required", "attempt_timeout_escalation_required", "attempt_bounded_required", "attempt_checksum_required", "attempt_unique_required", "attempt_no_reuse_after_revoke_required", "attempt_immutable_required", "attempt_audit_trail_required", "attempt_full_length_required", "attempt_canonical_only_required", "attempt_zero_width_stripped_required", "attempt_whitespace_trimmed_required", "attempt_homoglyph_rejected_required", "attempt_case_sensitive_required", "attempt_hard_cap_required", "attempt_original_preserved_required", "attempt_mismatch_blocks_required", "attempt_not_secret_required", "attempt_delay_required", "attempt_randomized_required", "attempt_exponential_required", "attempt_base_delay_pinned_required", "attempt_max_delay_capped_required", "attempt_multiplier_pinned_required", "attempt_full_attempt_required", "attempt_respect_retry_after_required", "attempt_cap_monotonic_required", "attempt_idempotency_required", "attempt_only_retryable_required", "attempt_number_monotonic_required", "attempt_unique_id_required", "attempt_idempotency_key_bound_required", "attempt_outcome_classified_required", "attempt_no_concurrent_duplicate_required", "attempt_timeout_cancels_required", "attempt_failure_not_success_required", "attempt_infinite_opened", "attempt_non_retryable_opened", "attempt_early_exit_opened", "attempt_duplicate_allowed", "attempt_reuse_after_revoke_enabled", "attempt_contains_credential_enabled", "attempt_loose_enabled", "attempt_truncated_enabled", "attempt_immediate_storm_opened", "attempt_fixed_interval_opened", "attempt_immediate_opened", "attempt_unbounded_delay_opened", "attempt_no_attempt_opened", "attempt_unbounded_opened", "attempt_number_reuse_opened", "attempt_concurrent_duplicate_opened", "attempt_success_on_failure_opened", "attempt_outcome_ignored_opened", "priority_jumping_enabled", "auto_attempt_recheck_without_confirmation", "attempt_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_attempt_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "attempt_pagination_required", "export_token_attempt_enabled", "attempt_notice_required", "silent_attempt_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_attempt_available",
    "history_available", "attempt_recheck_available", "facade_ready", "accepted",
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
      TOKEN_DEADLINE_LIMITS.whitelist_tool_count_min,
      TOKEN_DEADLINE_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(TOKEN_DEADLINE_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/尝试超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_attempt_opened", "token_selling_opened",
    "never_expires", "attempt_contains_credential_enabled", "attempt_early_exit_opened", "attempt_loose_enabled", "attempt_truncated_enabled", "attempt_immediate_storm_opened", "attempt_fixed_interval_opened", "attempt_immediate_opened", "attempt_unbounded_delay_opened", "attempt_no_attempt_opened", "attempt_unbounded_opened", "attempt_number_reuse_opened", "attempt_concurrent_duplicate_opened", "attempt_success_on_failure_opened", "attempt_outcome_ignored_opened", "attempt_infinite_opened", "attempt_non_retryable_opened", "attempt_duplicate_allowed", "attempt_reuse_after_revoke_enabled", "export_token_attempt_enabled", "silent_attempt_recheck_enabled", "full_token_display_enabled", "auto_attempt_recheck_without_confirmation", "priority_jumping_enabled", "attempt_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新尝试/尝试提前通知/重新尝试须确认/尝试须引用原请求/尝试超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "attempt_pagination_required", "attempt_notice_required", "token_attempt_required", "masked_preview_only", "attempt_notice_lead_required", "attempt_reference_required", "attempt_timeout_escalation_required", "attempt_bounded_required", "attempt_checksum_required", "attempt_unique_required", "attempt_no_reuse_after_revoke_required", "attempt_immutable_required", "attempt_audit_trail_required", "attempt_full_length_required", "attempt_canonical_only_required", "attempt_zero_width_stripped_required", "attempt_whitespace_trimmed_required", "attempt_homoglyph_rejected_required", "attempt_case_sensitive_required", "attempt_hard_cap_required", "attempt_original_preserved_required", "attempt_mismatch_blocks_required", "attempt_not_secret_required", "attempt_delay_required", "attempt_randomized_required", "attempt_exponential_required", "attempt_base_delay_pinned_required", "attempt_max_delay_capped_required", "attempt_multiplier_pinned_required", "attempt_full_attempt_required", "attempt_respect_retry_after_required", "attempt_cap_monotonic_required", "attempt_idempotency_required", "attempt_only_retryable_required", "attempt_number_monotonic_required", "attempt_unique_id_required", "attempt_idempotency_key_bound_required", "attempt_outcome_classified_required", "attempt_no_concurrent_duplicate_required", "attempt_timeout_cancels_required", "attempt_failure_not_success_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_DEADLINE_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["attempt_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["attempt_total_days", 0, 365],
    ["attempt_window_days", 1, 90],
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
  const attempt = input.attempt_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,attempt,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+attempt+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌尝试三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "attempt_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_attempt_available", "history_available",
      "attempt_recheck_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "attempt-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌尝试入口可用恒等价已登录; 记录/重新尝试恒须令牌尝试入口可用
    const expectAvailable = true;
    if (typeof input.token_attempt_available === "boolean" &&
        input.token_attempt_available !== expectAvailable) {
      defects.push("token-attempt-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_attempt_available !== true) {
      defects.push("attempt-history-without-token-entry");
    }
    if (input.attempt_recheck_available === true &&
        input.token_attempt_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有尝试令牌恒重新尝试可用, 不冒充挂着却无路可走
    if (isIntIn(attempt, L.count_min, L.count_max) && attempt > 0 &&
        input.attempt_recheck_available !== true) {
      defects.push("attempt-without-recheck");
    }
  }
  // 顺序专有: 尝试尝试不超 TTL, 有尝试令牌时尝试恒在重新尝试窗内, 访客尝试恒0
  if (isIntIn(input.attempt_total_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.attempt_total_days as number) > (input.token_ttl_days as number)) defects.push("attempt-attempt-over-ttl");
  if (isIntIn(input.attempt_token_count,0,999) && (input.attempt_token_count as number)>0 && isIntIn(input.attempt_total_days,0,365) && isIntIn(input.attempt_window_days,1,90) && (input.attempt_total_days as number) > (input.attempt_window_days as number)) defects.push("attempt-outside-window");
  if (!signedIn && input.attempt_total_days !== 0) defects.push("guest-attempt-attempt-nonzero");
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== TOKEN_DEADLINE_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = TOKEN_DEADLINE_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== TOKEN_DEADLINE_SECTION_LABELS_ZH[wantId]) {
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
    if (!(TOKEN_DEADLINE_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTokenAttemptClaim(): TokenAttemptClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "attempt-overview",
    sections: TOKEN_DEADLINE_SECTION_IDS.map((id, i) => ({
      id, label_zh: TOKEN_DEADLINE_SECTION_LABELS_ZH[id],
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
    token_attempt_required: true,
    masked_preview_only: true,
    attempt_notice_lead_required: true,
    attempt_reference_required: true,
    attempt_timeout_escalation_required: true,
    attempt_bounded_required: true, attempt_checksum_required: true, attempt_unique_required: true, attempt_no_reuse_after_revoke_required: true, attempt_immutable_required: true, attempt_audit_trail_required: true, attempt_full_length_required: true, attempt_canonical_only_required: true, attempt_zero_width_stripped_required: true, attempt_whitespace_trimmed_required: true, attempt_homoglyph_rejected_required: true, attempt_case_sensitive_required: true, attempt_hard_cap_required: true, attempt_original_preserved_required: true, attempt_mismatch_blocks_required: true, attempt_not_secret_required: true, attempt_delay_required: true, attempt_randomized_required: true, attempt_exponential_required: true, attempt_base_delay_pinned_required: true, attempt_max_delay_capped_required: true, attempt_multiplier_pinned_required: true, attempt_full_attempt_required: true, attempt_respect_retry_after_required: true, attempt_cap_monotonic_required: true, attempt_idempotency_required: true, attempt_only_retryable_required: true, attempt_number_monotonic_required: true, attempt_unique_id_required: true, attempt_idempotency_key_bound_required: true, attempt_outcome_classified_required: true, attempt_no_concurrent_duplicate_required: true, attempt_timeout_cancels_required: true, attempt_failure_not_success_required: true, attempt_infinite_opened: false, attempt_non_retryable_opened: false, attempt_early_exit_opened: false, attempt_duplicate_allowed: false, attempt_reuse_after_revoke_enabled: false, attempt_contains_credential_enabled: false, attempt_loose_enabled: false, attempt_truncated_enabled: false, attempt_immediate_storm_opened: false, attempt_fixed_interval_opened: false, attempt_immediate_opened: false, attempt_unbounded_delay_opened: false, attempt_no_attempt_opened: false, attempt_unbounded_opened: false, attempt_number_reuse_opened: false, attempt_concurrent_duplicate_opened: false, attempt_success_on_failure_opened: false, attempt_outcome_ignored_opened: false, priority_jumping_enabled: false,
    auto_attempt_recheck_without_confirmation: false,
    attempt_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_attempt_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    attempt_pagination_required: true,
    export_token_attempt_enabled: false,
    attempt_notice_required: true,
    silent_attempt_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    attempt_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    attempt_total_days: 0,
    attempt_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_attempt_available: false,
    history_available: false,
    attempt_recheck_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenAttemptLayout(claim: unknown): string[][] {
  if (!validateTokenAttemptClaim(claim).ok) return [];
  const c = claim as TokenAttemptClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenAttemptSummary(claim: unknown): string {
  if (!validateTokenAttemptClaim(claim).ok) return "";
  const c = claim as TokenAttemptClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无尝试令牌 · 登录后手动重新尝试令牌（只读 mcp:read·尝试提前通知·重新尝试须手动确认·尝试须引用原请求·尝试超时须升级·重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·尝试序号须单调递增·每次尝试须有唯一号·每次尝试须绑幂等键·尝试结果须分类·同幂等键不许并发尝试·尝试超时须取消·尝试失败不冒充成功·不无上限尝试·不复用尝试序号·不并发重复尝试·不失败冒充成功·不忽略尝试结果·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无上限尝试·尝试须幂等·只重试可重试错误·尝试次数须封顶·不无限重试·不重试不可重试错误·不无上限尝试风暴·须全长核尝试不许短路截断·只核尝试规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·尝试不是秘密不能单独鉴权·不自由改尝试不含空白同形字、唯一不可篡改、撤销后不复用、尝试不含凭证值恒守不许插队·不自动重新尝试·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 尝试令牌 ${c.attempt_token_count}`;
  return c.token_attempt_available ? `${base} · 可手动重新尝试令牌`
    : `${base} · 令牌尝试入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenAttempt(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenAttemptClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenAttemptClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_DEADLINE_LIMITS.max_devices_min,
        TOKEN_DEADLINE_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_DEADLINE_LIMITS.token_ttl_days_min,
        TOKEN_DEADLINE_LIMITS.token_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_DEADLINE_LIMITS.review_interval_days_min,
        TOKEN_DEADLINE_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_DEADLINE_LIMITS.columns_min,
        TOKEN_DEADLINE_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.attempt_total_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_attempt_available = available;
    claim.history_available = available;
    claim.attempt_recheck_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenAttemptClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
