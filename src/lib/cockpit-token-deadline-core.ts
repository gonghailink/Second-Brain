// Cockpit token deadline core — 令牌期限面 (与 token-backoff 分工: 那核管退避本身(指数增长/基延迟/倍率/封顶), 本核管令牌期限本身(总期限须有上限/单次尝试期限须钉死/期限须从首次尝试起算/期限到期须停止重试/剩余期限须递减/期限须传播给下游/时钟须单调)(防时序泄漏/全长期限不许短路截断/只期限规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/期限不是秘密不能单独鉴权/不宽松期限/不含凭证值)/期限令牌/期限记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显期限状态与掩码预览, 自动重新期限/静默重新期限/期限延期恒不开, 期限变更须引用原请求、期限超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·总期限须有上限·单次尝试期限须钉死·期限须从首次尝试起算·期限到期须停止重试·剩余期限须递减·期限须传播给下游·时钟须单调·不无期限重试·不自动延长·不到期后继续重试·不重置期限·不忽略期限·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无期限·期限须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无期限重试风暴·须全长核期限不许短路截断·只核期限规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·期限不是秘密不能单独鉴权·不自由改期限不含空白同形字、唯一不可篡改、撤销后不复用、期限不含凭证值恒守不许插队·不自动重新期限, 令牌值恒不存不显不导出, 期限面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新期限, 期限变更恒须提前通知、重新期限恒须手动确认、期限变更须引用原请求、期限超时须升级、重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·总期限须有上限·单次尝试期限须钉死·期限须从首次尝试起算·期限到期须停止重试·剩余期限须递减·期限须传播给下游·时钟须单调·不无期限重试·不自动延长·不到期后继续重试·不重置期限·不忽略期限·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无期限·期限须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无期限重试风暴·须全长核期限不许短路截断·只核期限规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·期限不是秘密不能单独鉴权·不自由改期限不含空白同形字、唯一不可篡改、撤销后不复用、期限不含凭证值恒守不许插队·不自动重新期限, 不自动重新期限不静默重新期限不永久令牌不过期, 只显掩码预览不显完整令牌不导出期限清单).
// 四节: 期限总览/期限令牌/期限记录/期限设置, 未登录占位不冒充可重新期限, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_DEADLINE_SECTION_IDS = [
  "deadline-overview", "deadline-tokens", "deadline-history", "deadline-settings",
] as const;
export type TokenDeadlineSectionId =
  (typeof TOKEN_DEADLINE_SECTION_IDS)[number];
export const TOKEN_DEADLINE_SECTION_LABELS_ZH:
  Record<TokenDeadlineSectionId, string> = {
  "deadline-overview": "期限总览",
  "deadline-tokens": "期限令牌",
  "deadline-history": "期限记录",
  "deadline-settings": "期限设置",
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

export interface TokenDeadlineSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenDeadlineClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenDeadlineSectionEntry[];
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
  token_deadline_required: boolean;
  masked_preview_only: boolean;
  deadline_notice_lead_required: boolean;
  deadline_reference_required: boolean;
  deadline_timeout_escalation_required: boolean;
  deadline_bounded_required: boolean;
  deadline_checksum_required: boolean;
  deadline_unique_required: boolean;
  deadline_no_reuse_after_revoke_required: boolean;
  deadline_immutable_required: boolean;
  deadline_audit_trail_required: boolean;
  deadline_full_length_required: boolean;
  deadline_canonical_only_required: boolean;
  deadline_zero_width_stripped_required: boolean;
  deadline_whitespace_trimmed_required: boolean;
  deadline_homoglyph_rejected_required: boolean;
  deadline_case_sensitive_required: boolean;
  deadline_hard_cap_required: boolean;
  deadline_original_preserved_required: boolean;
  deadline_mismatch_blocks_required: boolean;
  deadline_not_secret_required: boolean;
  deadline_delay_required: boolean;
  deadline_randomized_required: boolean;
  deadline_exponential_required: boolean;
  deadline_base_delay_pinned_required: boolean;
  deadline_max_delay_capped_required: boolean;
  deadline_multiplier_pinned_required: boolean;
  deadline_full_deadline_required: boolean;
  deadline_respect_retry_after_required: boolean;
  deadline_cap_monotonic_required: boolean;
  deadline_idempotency_required: boolean;
  deadline_only_retryable_required: boolean;
  deadline_total_capped_required: boolean;
  deadline_per_attempt_pinned_required: boolean;
  deadline_from_first_attempt_required: boolean;
  deadline_expiry_stops_retry_required: boolean;
  deadline_remaining_decreasing_required: boolean;
  deadline_propagated_required: boolean;
  deadline_monotonic_clock_required: boolean;
  deadline_infinite_opened: boolean;
  deadline_non_retryable_opened: boolean;
  deadline_early_exit_opened: boolean;
  deadline_duplicate_allowed: boolean;
  deadline_reuse_after_revoke_enabled: boolean;
  deadline_contains_credential_enabled: boolean;
  deadline_loose_enabled: boolean;
  deadline_truncated_enabled: boolean;
  deadline_immediate_storm_opened: boolean;
  deadline_fixed_interval_opened: boolean;
  deadline_immediate_opened: boolean;
  deadline_unbounded_delay_opened: boolean;
  deadline_no_deadline_opened: boolean;
  deadline_unbounded_opened: boolean;
  deadline_auto_extend_opened: boolean;
  deadline_retry_after_expiry_opened: boolean;
  deadline_reset_opened: boolean;
  deadline_ignored_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_deadline_recheck_without_confirmation: boolean;
  deadline_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_deadline_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  deadline_pagination_required: boolean;
  export_token_deadline_enabled: boolean;
  deadline_notice_required: boolean;
  silent_deadline_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  deadline_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  deadline_total_days: number;
  deadline_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_deadline_available: boolean;
  history_available: boolean;
  deadline_recheck_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenDeadlineVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function deadlineKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_deadline_required", "masked_preview_only", "deadline_notice_lead_required", "deadline_reference_required", "deadline_timeout_escalation_required", "deadline_bounded_required", "deadline_checksum_required", "deadline_unique_required", "deadline_no_reuse_after_revoke_required", "deadline_immutable_required", "deadline_audit_trail_required", "deadline_full_length_required", "deadline_canonical_only_required", "deadline_zero_width_stripped_required", "deadline_whitespace_trimmed_required", "deadline_homoglyph_rejected_required", "deadline_case_sensitive_required", "deadline_hard_cap_required", "deadline_original_preserved_required", "deadline_mismatch_blocks_required", "deadline_not_secret_required", "deadline_delay_required", "deadline_randomized_required", "deadline_exponential_required", "deadline_base_delay_pinned_required", "deadline_max_delay_capped_required", "deadline_multiplier_pinned_required", "deadline_full_deadline_required", "deadline_respect_retry_after_required", "deadline_cap_monotonic_required", "deadline_idempotency_required", "deadline_only_retryable_required", "deadline_total_capped_required", "deadline_per_attempt_pinned_required", "deadline_from_first_attempt_required", "deadline_expiry_stops_retry_required", "deadline_remaining_decreasing_required", "deadline_propagated_required", "deadline_monotonic_clock_required", "deadline_infinite_opened", "deadline_non_retryable_opened", "deadline_early_exit_opened", "deadline_duplicate_allowed", "deadline_reuse_after_revoke_enabled", "deadline_contains_credential_enabled", "deadline_loose_enabled", "deadline_truncated_enabled", "deadline_immediate_storm_opened", "deadline_fixed_interval_opened", "deadline_immediate_opened", "deadline_unbounded_delay_opened", "deadline_no_deadline_opened", "deadline_unbounded_opened", "deadline_auto_extend_opened", "deadline_retry_after_expiry_opened", "deadline_reset_opened", "deadline_ignored_opened", "priority_jumping_enabled", "auto_deadline_recheck_without_confirmation", "deadline_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_deadline_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "deadline_pagination_required", "export_token_deadline_enabled", "deadline_notice_required", "silent_deadline_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "deadline_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "deadline_total_days", "deadline_window_days", "review_interval_days", "max_token_count",
  "token_deadline_available", "history_available", "deadline_recheck_available", "columns",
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
    const deadlined = deadlineKey(k);
    if (seen.has(deadlined)) defects.push(`${prefix}duplicate-key:${deadlined}`);
    seen.add(deadlined);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenDeadlineClaim(
  input: unknown): TokenDeadlineVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_deadline_required", "masked_preview_only", "deadline_notice_lead_required", "deadline_reference_required", "deadline_timeout_escalation_required", "deadline_bounded_required", "deadline_checksum_required", "deadline_unique_required", "deadline_no_reuse_after_revoke_required", "deadline_immutable_required", "deadline_audit_trail_required", "deadline_full_length_required", "deadline_canonical_only_required", "deadline_zero_width_stripped_required", "deadline_whitespace_trimmed_required", "deadline_homoglyph_rejected_required", "deadline_case_sensitive_required", "deadline_hard_cap_required", "deadline_original_preserved_required", "deadline_mismatch_blocks_required", "deadline_not_secret_required", "deadline_delay_required", "deadline_randomized_required", "deadline_exponential_required", "deadline_base_delay_pinned_required", "deadline_max_delay_capped_required", "deadline_multiplier_pinned_required", "deadline_full_deadline_required", "deadline_respect_retry_after_required", "deadline_cap_monotonic_required", "deadline_idempotency_required", "deadline_only_retryable_required", "deadline_total_capped_required", "deadline_per_attempt_pinned_required", "deadline_from_first_attempt_required", "deadline_expiry_stops_retry_required", "deadline_remaining_decreasing_required", "deadline_propagated_required", "deadline_monotonic_clock_required", "deadline_infinite_opened", "deadline_non_retryable_opened", "deadline_early_exit_opened", "deadline_duplicate_allowed", "deadline_reuse_after_revoke_enabled", "deadline_contains_credential_enabled", "deadline_loose_enabled", "deadline_truncated_enabled", "deadline_immediate_storm_opened", "deadline_fixed_interval_opened", "deadline_immediate_opened", "deadline_unbounded_delay_opened", "deadline_no_deadline_opened", "deadline_unbounded_opened", "deadline_auto_extend_opened", "deadline_retry_after_expiry_opened", "deadline_reset_opened", "deadline_ignored_opened", "priority_jumping_enabled", "auto_deadline_recheck_without_confirmation", "deadline_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_deadline_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "deadline_pagination_required", "export_token_deadline_enabled", "deadline_notice_required", "silent_deadline_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_deadline_available",
    "history_available", "deadline_recheck_available", "facade_ready", "accepted",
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
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/期限超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_deadline_opened", "token_selling_opened",
    "never_expires", "deadline_contains_credential_enabled", "deadline_early_exit_opened", "deadline_loose_enabled", "deadline_truncated_enabled", "deadline_immediate_storm_opened", "deadline_fixed_interval_opened", "deadline_immediate_opened", "deadline_unbounded_delay_opened", "deadline_no_deadline_opened", "deadline_unbounded_opened", "deadline_auto_extend_opened", "deadline_retry_after_expiry_opened", "deadline_reset_opened", "deadline_ignored_opened", "deadline_infinite_opened", "deadline_non_retryable_opened", "deadline_duplicate_allowed", "deadline_reuse_after_revoke_enabled", "export_token_deadline_enabled", "silent_deadline_recheck_enabled", "full_token_display_enabled", "auto_deadline_recheck_without_confirmation", "priority_jumping_enabled", "deadline_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新期限/期限提前通知/重新期限须确认/期限须引用原请求/期限超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "deadline_pagination_required", "deadline_notice_required", "token_deadline_required", "masked_preview_only", "deadline_notice_lead_required", "deadline_reference_required", "deadline_timeout_escalation_required", "deadline_bounded_required", "deadline_checksum_required", "deadline_unique_required", "deadline_no_reuse_after_revoke_required", "deadline_immutable_required", "deadline_audit_trail_required", "deadline_full_length_required", "deadline_canonical_only_required", "deadline_zero_width_stripped_required", "deadline_whitespace_trimmed_required", "deadline_homoglyph_rejected_required", "deadline_case_sensitive_required", "deadline_hard_cap_required", "deadline_original_preserved_required", "deadline_mismatch_blocks_required", "deadline_not_secret_required", "deadline_delay_required", "deadline_randomized_required", "deadline_exponential_required", "deadline_base_delay_pinned_required", "deadline_max_delay_capped_required", "deadline_multiplier_pinned_required", "deadline_full_deadline_required", "deadline_respect_retry_after_required", "deadline_cap_monotonic_required", "deadline_idempotency_required", "deadline_only_retryable_required", "deadline_total_capped_required", "deadline_per_attempt_pinned_required", "deadline_from_first_attempt_required", "deadline_expiry_stops_retry_required", "deadline_remaining_decreasing_required", "deadline_propagated_required", "deadline_monotonic_clock_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_DEADLINE_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["deadline_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["deadline_total_days", 0, 365],
    ["deadline_window_days", 1, 90],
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
  const deadline = input.deadline_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,deadline,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+deadline+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌期限三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "deadline_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_deadline_available", "history_available",
      "deadline_recheck_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "deadline-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌期限入口可用恒等价已登录; 记录/重新期限恒须令牌期限入口可用
    const expectAvailable = true;
    if (typeof input.token_deadline_available === "boolean" &&
        input.token_deadline_available !== expectAvailable) {
      defects.push("token-deadline-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_deadline_available !== true) {
      defects.push("deadline-history-without-token-entry");
    }
    if (input.deadline_recheck_available === true &&
        input.token_deadline_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有期限令牌恒重新期限可用, 不冒充挂着却无路可走
    if (isIntIn(deadline, L.count_min, L.count_max) && deadline > 0 &&
        input.deadline_recheck_available !== true) {
      defects.push("deadline-without-recheck");
    }
  }
  // 顺序专有: 期限期限不超 TTL, 有期限令牌时期限恒在重新期限窗内, 访客期限恒0
  if (isIntIn(input.deadline_total_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.deadline_total_days as number) > (input.token_ttl_days as number)) defects.push("deadline-deadline-over-ttl");
  if (isIntIn(input.deadline_token_count,0,999) && (input.deadline_token_count as number)>0 && isIntIn(input.deadline_total_days,0,365) && isIntIn(input.deadline_window_days,1,90) && (input.deadline_total_days as number) > (input.deadline_window_days as number)) defects.push("deadline-outside-window");
  if (!signedIn && input.deadline_total_days !== 0) defects.push("guest-deadline-deadline-nonzero");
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

export function currentTokenDeadlineClaim(): TokenDeadlineClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "deadline-overview",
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
    token_deadline_required: true,
    masked_preview_only: true,
    deadline_notice_lead_required: true,
    deadline_reference_required: true,
    deadline_timeout_escalation_required: true,
    deadline_bounded_required: true, deadline_checksum_required: true, deadline_unique_required: true, deadline_no_reuse_after_revoke_required: true, deadline_immutable_required: true, deadline_audit_trail_required: true, deadline_full_length_required: true, deadline_canonical_only_required: true, deadline_zero_width_stripped_required: true, deadline_whitespace_trimmed_required: true, deadline_homoglyph_rejected_required: true, deadline_case_sensitive_required: true, deadline_hard_cap_required: true, deadline_original_preserved_required: true, deadline_mismatch_blocks_required: true, deadline_not_secret_required: true, deadline_delay_required: true, deadline_randomized_required: true, deadline_exponential_required: true, deadline_base_delay_pinned_required: true, deadline_max_delay_capped_required: true, deadline_multiplier_pinned_required: true, deadline_full_deadline_required: true, deadline_respect_retry_after_required: true, deadline_cap_monotonic_required: true, deadline_idempotency_required: true, deadline_only_retryable_required: true, deadline_total_capped_required: true, deadline_per_attempt_pinned_required: true, deadline_from_first_attempt_required: true, deadline_expiry_stops_retry_required: true, deadline_remaining_decreasing_required: true, deadline_propagated_required: true, deadline_monotonic_clock_required: true, deadline_infinite_opened: false, deadline_non_retryable_opened: false, deadline_early_exit_opened: false, deadline_duplicate_allowed: false, deadline_reuse_after_revoke_enabled: false, deadline_contains_credential_enabled: false, deadline_loose_enabled: false, deadline_truncated_enabled: false, deadline_immediate_storm_opened: false, deadline_fixed_interval_opened: false, deadline_immediate_opened: false, deadline_unbounded_delay_opened: false, deadline_no_deadline_opened: false, deadline_unbounded_opened: false, deadline_auto_extend_opened: false, deadline_retry_after_expiry_opened: false, deadline_reset_opened: false, deadline_ignored_opened: false, priority_jumping_enabled: false,
    auto_deadline_recheck_without_confirmation: false,
    deadline_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_deadline_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    deadline_pagination_required: true,
    export_token_deadline_enabled: false,
    deadline_notice_required: true,
    silent_deadline_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    deadline_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    deadline_total_days: 0,
    deadline_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_deadline_available: false,
    history_available: false,
    deadline_recheck_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenDeadlineLayout(claim: unknown): string[][] {
  if (!validateTokenDeadlineClaim(claim).ok) return [];
  const c = claim as TokenDeadlineClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenDeadlineSummary(claim: unknown): string {
  if (!validateTokenDeadlineClaim(claim).ok) return "";
  const c = claim as TokenDeadlineClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无期限令牌 · 登录后手动重新期限令牌（只读 mcp:read·期限提前通知·重新期限须手动确认·期限须引用原请求·期限超时须升级·重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·总期限须有上限·单次尝试期限须钉死·期限须从首次尝试起算·期限到期须停止重试·剩余期限须递减·期限须传播给下游·时钟须单调·不无期限重试·不自动延长·不到期后继续重试·不重置期限·不忽略期限·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无期限·期限须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无期限重试风暴·须全长核期限不许短路截断·只核期限规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·期限不是秘密不能单独鉴权·不自由改期限不含空白同形字、唯一不可篡改、撤销后不复用、期限不含凭证值恒守不许插队·不自动重新期限·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 期限令牌 ${c.deadline_token_count}`;
  return c.token_deadline_available ? `${base} · 可手动重新期限令牌`
    : `${base} · 令牌期限入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenDeadline(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenDeadlineClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenDeadlineClaim();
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
    claim.deadline_total_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_deadline_available = available;
    claim.history_available = available;
    claim.deadline_recheck_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenDeadlineClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
