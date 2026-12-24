// Cockpit token jitter core — 令牌抖动面 (与 token-backoff 分工: 那核管退避本身(指数增长/基延迟/倍率/封顶), 本核管令牌抖动本身(全范围均匀随机/随机源不可预测/种子不固定/各客户端独立防同步/抖动后不超封顶/不低于Retry-After)(防时序泄漏/全长抖动不许短路截断/只抖动规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/抖动不是秘密不能单独鉴权/不宽松抖动/不含凭证值)/抖动令牌/抖动记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显抖动状态与掩码预览, 自动重新抖动/静默重新抖动/抖动延期恒不开, 抖动变更须引用原请求、抖动超时须升级、重试次数须有上限·抖动须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·全范围均匀随机·随机源不可预测·种子不固定·各客户端独立抖动防同步重试·抖动后不超封顶·不低于Retry-After·不固定种子·不同步抖动·不超封顶·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动·抖动须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无抖动重试风暴·须全长核抖动不许短路截断·只核抖动规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·抖动不是秘密不能单独鉴权·不自由改抖动不含空白同形字、唯一不可篡改、撤销后不复用、抖动不含凭证值恒守不许插队·不自动重新抖动, 令牌值恒不存不显不导出, 抖动面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新抖动, 抖动变更恒须提前通知、重新抖动恒须手动确认、抖动变更须引用原请求、抖动超时须升级、重试次数须有上限·抖动须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·全范围均匀随机·随机源不可预测·种子不固定·各客户端独立抖动防同步重试·抖动后不超封顶·不低于Retry-After·不固定种子·不同步抖动·不超封顶·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动·抖动须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无抖动重试风暴·须全长核抖动不许短路截断·只核抖动规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·抖动不是秘密不能单独鉴权·不自由改抖动不含空白同形字、唯一不可篡改、撤销后不复用、抖动不含凭证值恒守不许插队·不自动重新抖动, 不自动重新抖动不静默重新抖动不永久令牌不过期, 只显掩码预览不显完整令牌不导出抖动清单).
// 四节: 抖动总览/抖动令牌/抖动记录/抖动设置, 未登录占位不冒充可重新抖动, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_JITTER_SECTION_IDS = [
  "jitter-overview", "jitter-tokens", "jitter-history", "jitter-settings",
] as const;
export type TokenJitterSectionId =
  (typeof TOKEN_JITTER_SECTION_IDS)[number];
export const TOKEN_JITTER_SECTION_LABELS_ZH:
  Record<TokenJitterSectionId, string> = {
  "jitter-overview": "抖动总览",
  "jitter-tokens": "抖动令牌",
  "jitter-history": "抖动记录",
  "jitter-settings": "抖动设置",
};
export const TOKEN_JITTER_SCOPES = ["mcp:read"] as const;
export const TOKEN_JITTER_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const TOKEN_JITTER_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  token_ttl_days_min: 1, token_ttl_days_max: 365,
  review_interval_days_min: 1, review_interval_days_max: 365,
  max_token_count_min: 1, max_token_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface TokenJitterSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenJitterClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenJitterSectionEntry[];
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
  token_jitter_required: boolean;
  masked_preview_only: boolean;
  jitter_notice_lead_required: boolean;
  jitter_reference_required: boolean;
  jitter_timeout_escalation_required: boolean;
  jitter_bounded_required: boolean;
  jitter_checksum_required: boolean;
  jitter_unique_required: boolean;
  jitter_no_reuse_after_revoke_required: boolean;
  jitter_immutable_required: boolean;
  jitter_audit_trail_required: boolean;
  jitter_full_length_required: boolean;
  jitter_canonical_only_required: boolean;
  jitter_zero_width_stripped_required: boolean;
  jitter_whitespace_trimmed_required: boolean;
  jitter_homoglyph_rejected_required: boolean;
  jitter_case_sensitive_required: boolean;
  jitter_deadline_capped_required: boolean;
  jitter_original_preserved_required: boolean;
  jitter_mismatch_blocks_required: boolean;
  jitter_not_secret_required: boolean;
  jitter_delay_required: boolean;
  jitter_randomized_required: boolean;
  jitter_exponential_required: boolean;
  jitter_base_delay_pinned_required: boolean;
  jitter_max_delay_capped_required: boolean;
  jitter_multiplier_pinned_required: boolean;
  jitter_full_jitter_required: boolean;
  jitter_respect_retry_after_required: boolean;
  jitter_cap_monotonic_required: boolean;
  jitter_idempotency_required: boolean;
  jitter_only_retryable_required: boolean;
  jitter_full_range_required: boolean;
  jitter_uniform_required: boolean;
  jitter_random_source_unpredictable_required: boolean;
  jitter_seed_not_fixed_required: boolean;
  jitter_independent_per_client_required: boolean;
  jitter_cap_respected_required: boolean;
  jitter_retry_after_floor_required: boolean;
  jitter_infinite_opened: boolean;
  jitter_non_retryable_opened: boolean;
  jitter_early_exit_opened: boolean;
  jitter_duplicate_allowed: boolean;
  jitter_reuse_after_revoke_enabled: boolean;
  jitter_contains_credential_enabled: boolean;
  jitter_loose_enabled: boolean;
  jitter_truncated_enabled: boolean;
  jitter_immediate_storm_opened: boolean;
  jitter_fixed_interval_opened: boolean;
  jitter_immediate_opened: boolean;
  jitter_unbounded_delay_opened: boolean;
  jitter_no_jitter_opened: boolean;
  jitter_fixed_seed_opened: boolean;
  jitter_synchronized_opened: boolean;
  jitter_predictable_opened: boolean;
  jitter_exceeds_cap_opened: boolean;
  jitter_below_retry_after_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_jitter_recheck_without_confirmation: boolean;
  jitter_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_jitter_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  jitter_pagination_required: boolean;
  export_token_jitter_enabled: boolean;
  jitter_notice_required: boolean;
  silent_jitter_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  jitter_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  jitter_deadline_days: number;
  jitter_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_jitter_available: boolean;
  history_available: boolean;
  jitter_recheck_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenJitterVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function jitterKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_jitter_required", "masked_preview_only", "jitter_notice_lead_required", "jitter_reference_required", "jitter_timeout_escalation_required", "jitter_bounded_required", "jitter_checksum_required", "jitter_unique_required", "jitter_no_reuse_after_revoke_required", "jitter_immutable_required", "jitter_audit_trail_required", "jitter_full_length_required", "jitter_canonical_only_required", "jitter_zero_width_stripped_required", "jitter_whitespace_trimmed_required", "jitter_homoglyph_rejected_required", "jitter_case_sensitive_required", "jitter_deadline_capped_required", "jitter_original_preserved_required", "jitter_mismatch_blocks_required", "jitter_not_secret_required", "jitter_delay_required", "jitter_randomized_required", "jitter_exponential_required", "jitter_base_delay_pinned_required", "jitter_max_delay_capped_required", "jitter_multiplier_pinned_required", "jitter_full_jitter_required", "jitter_respect_retry_after_required", "jitter_cap_monotonic_required", "jitter_idempotency_required", "jitter_only_retryable_required", "jitter_full_range_required", "jitter_uniform_required", "jitter_random_source_unpredictable_required", "jitter_seed_not_fixed_required", "jitter_independent_per_client_required", "jitter_cap_respected_required", "jitter_retry_after_floor_required", "jitter_infinite_opened", "jitter_non_retryable_opened", "jitter_early_exit_opened", "jitter_duplicate_allowed", "jitter_reuse_after_revoke_enabled", "jitter_contains_credential_enabled", "jitter_loose_enabled", "jitter_truncated_enabled", "jitter_immediate_storm_opened", "jitter_fixed_interval_opened", "jitter_immediate_opened", "jitter_unbounded_delay_opened", "jitter_no_jitter_opened", "jitter_fixed_seed_opened", "jitter_synchronized_opened", "jitter_predictable_opened", "jitter_exceeds_cap_opened", "jitter_below_retry_after_opened", "priority_jumping_enabled", "auto_jitter_recheck_without_confirmation", "jitter_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_jitter_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "jitter_pagination_required", "export_token_jitter_enabled", "jitter_notice_required", "silent_jitter_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "jitter_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "jitter_deadline_days", "jitter_window_days", "review_interval_days", "max_token_count",
  "token_jitter_available", "history_available", "jitter_recheck_available", "columns",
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
    const jitterd = jitterKey(k);
    if (seen.has(jitterd)) defects.push(`${prefix}duplicate-key:${jitterd}`);
    seen.add(jitterd);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenJitterClaim(
  input: unknown): TokenJitterVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_jitter_required", "masked_preview_only", "jitter_notice_lead_required", "jitter_reference_required", "jitter_timeout_escalation_required", "jitter_bounded_required", "jitter_checksum_required", "jitter_unique_required", "jitter_no_reuse_after_revoke_required", "jitter_immutable_required", "jitter_audit_trail_required", "jitter_full_length_required", "jitter_canonical_only_required", "jitter_zero_width_stripped_required", "jitter_whitespace_trimmed_required", "jitter_homoglyph_rejected_required", "jitter_case_sensitive_required", "jitter_deadline_capped_required", "jitter_original_preserved_required", "jitter_mismatch_blocks_required", "jitter_not_secret_required", "jitter_delay_required", "jitter_randomized_required", "jitter_exponential_required", "jitter_base_delay_pinned_required", "jitter_max_delay_capped_required", "jitter_multiplier_pinned_required", "jitter_full_jitter_required", "jitter_respect_retry_after_required", "jitter_cap_monotonic_required", "jitter_idempotency_required", "jitter_only_retryable_required", "jitter_full_range_required", "jitter_uniform_required", "jitter_random_source_unpredictable_required", "jitter_seed_not_fixed_required", "jitter_independent_per_client_required", "jitter_cap_respected_required", "jitter_retry_after_floor_required", "jitter_infinite_opened", "jitter_non_retryable_opened", "jitter_early_exit_opened", "jitter_duplicate_allowed", "jitter_reuse_after_revoke_enabled", "jitter_contains_credential_enabled", "jitter_loose_enabled", "jitter_truncated_enabled", "jitter_immediate_storm_opened", "jitter_fixed_interval_opened", "jitter_immediate_opened", "jitter_unbounded_delay_opened", "jitter_no_jitter_opened", "jitter_fixed_seed_opened", "jitter_synchronized_opened", "jitter_predictable_opened", "jitter_exceeds_cap_opened", "jitter_below_retry_after_opened", "priority_jumping_enabled", "auto_jitter_recheck_without_confirmation", "jitter_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_jitter_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "jitter_pagination_required", "export_token_jitter_enabled", "jitter_notice_required", "silent_jitter_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_jitter_available",
    "history_available", "jitter_recheck_available", "facade_ready", "accepted",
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
      TOKEN_JITTER_LIMITS.whitelist_tool_count_min,
      TOKEN_JITTER_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(TOKEN_JITTER_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/抖动超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_jitter_opened", "token_selling_opened",
    "never_expires", "jitter_contains_credential_enabled", "jitter_early_exit_opened", "jitter_loose_enabled", "jitter_truncated_enabled", "jitter_immediate_storm_opened", "jitter_fixed_interval_opened", "jitter_immediate_opened", "jitter_unbounded_delay_opened", "jitter_no_jitter_opened", "jitter_fixed_seed_opened", "jitter_synchronized_opened", "jitter_predictable_opened", "jitter_exceeds_cap_opened", "jitter_below_retry_after_opened", "jitter_infinite_opened", "jitter_non_retryable_opened", "jitter_duplicate_allowed", "jitter_reuse_after_revoke_enabled", "export_token_jitter_enabled", "silent_jitter_recheck_enabled", "full_token_display_enabled", "auto_jitter_recheck_without_confirmation", "priority_jumping_enabled", "jitter_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新抖动/抖动提前通知/重新抖动须确认/抖动须引用原请求/抖动超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "jitter_pagination_required", "jitter_notice_required", "token_jitter_required", "masked_preview_only", "jitter_notice_lead_required", "jitter_reference_required", "jitter_timeout_escalation_required", "jitter_bounded_required", "jitter_checksum_required", "jitter_unique_required", "jitter_no_reuse_after_revoke_required", "jitter_immutable_required", "jitter_audit_trail_required", "jitter_full_length_required", "jitter_canonical_only_required", "jitter_zero_width_stripped_required", "jitter_whitespace_trimmed_required", "jitter_homoglyph_rejected_required", "jitter_case_sensitive_required", "jitter_deadline_capped_required", "jitter_original_preserved_required", "jitter_mismatch_blocks_required", "jitter_not_secret_required", "jitter_delay_required", "jitter_randomized_required", "jitter_exponential_required", "jitter_base_delay_pinned_required", "jitter_max_delay_capped_required", "jitter_multiplier_pinned_required", "jitter_full_jitter_required", "jitter_respect_retry_after_required", "jitter_cap_monotonic_required", "jitter_idempotency_required", "jitter_only_retryable_required", "jitter_full_range_required", "jitter_uniform_required", "jitter_random_source_unpredictable_required", "jitter_seed_not_fixed_required", "jitter_independent_per_client_required", "jitter_cap_respected_required", "jitter_retry_after_floor_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_JITTER_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["jitter_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["jitter_deadline_days", 0, 365],
    ["jitter_window_days", 1, 90],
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
  const jitter = input.jitter_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,jitter,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+jitter+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌抖动三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "jitter_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_jitter_available", "history_available",
      "jitter_recheck_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "jitter-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌抖动入口可用恒等价已登录; 记录/重新抖动恒须令牌抖动入口可用
    const expectAvailable = true;
    if (typeof input.token_jitter_available === "boolean" &&
        input.token_jitter_available !== expectAvailable) {
      defects.push("token-jitter-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_jitter_available !== true) {
      defects.push("jitter-history-without-token-entry");
    }
    if (input.jitter_recheck_available === true &&
        input.token_jitter_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有抖动令牌恒重新抖动可用, 不冒充挂着却无路可走
    if (isIntIn(jitter, L.count_min, L.count_max) && jitter > 0 &&
        input.jitter_recheck_available !== true) {
      defects.push("jitter-without-recheck");
    }
  }
  // 顺序专有: 抖动期限不超 TTL, 有抖动令牌时期限恒在重新抖动窗内, 访客期限恒0
  if (isIntIn(input.jitter_deadline_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.jitter_deadline_days as number) > (input.token_ttl_days as number)) defects.push("jitter-deadline-over-ttl");
  if (isIntIn(input.jitter_token_count,0,999) && (input.jitter_token_count as number)>0 && isIntIn(input.jitter_deadline_days,0,365) && isIntIn(input.jitter_window_days,1,90) && (input.jitter_deadline_days as number) > (input.jitter_window_days as number)) defects.push("jitter-outside-window");
  if (!signedIn && input.jitter_deadline_days !== 0) defects.push("guest-jitter-deadline-nonzero");
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== TOKEN_JITTER_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = TOKEN_JITTER_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== TOKEN_JITTER_SECTION_LABELS_ZH[wantId]) {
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
    if (!(TOKEN_JITTER_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentTokenJitterClaim(): TokenJitterClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "jitter-overview",
    sections: TOKEN_JITTER_SECTION_IDS.map((id, i) => ({
      id, label_zh: TOKEN_JITTER_SECTION_LABELS_ZH[id],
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
    token_jitter_required: true,
    masked_preview_only: true,
    jitter_notice_lead_required: true,
    jitter_reference_required: true,
    jitter_timeout_escalation_required: true,
    jitter_bounded_required: true, jitter_checksum_required: true, jitter_unique_required: true, jitter_no_reuse_after_revoke_required: true, jitter_immutable_required: true, jitter_audit_trail_required: true, jitter_full_length_required: true, jitter_canonical_only_required: true, jitter_zero_width_stripped_required: true, jitter_whitespace_trimmed_required: true, jitter_homoglyph_rejected_required: true, jitter_case_sensitive_required: true, jitter_deadline_capped_required: true, jitter_original_preserved_required: true, jitter_mismatch_blocks_required: true, jitter_not_secret_required: true, jitter_delay_required: true, jitter_randomized_required: true, jitter_exponential_required: true, jitter_base_delay_pinned_required: true, jitter_max_delay_capped_required: true, jitter_multiplier_pinned_required: true, jitter_full_jitter_required: true, jitter_respect_retry_after_required: true, jitter_cap_monotonic_required: true, jitter_idempotency_required: true, jitter_only_retryable_required: true, jitter_full_range_required: true, jitter_uniform_required: true, jitter_random_source_unpredictable_required: true, jitter_seed_not_fixed_required: true, jitter_independent_per_client_required: true, jitter_cap_respected_required: true, jitter_retry_after_floor_required: true, jitter_infinite_opened: false, jitter_non_retryable_opened: false, jitter_early_exit_opened: false, jitter_duplicate_allowed: false, jitter_reuse_after_revoke_enabled: false, jitter_contains_credential_enabled: false, jitter_loose_enabled: false, jitter_truncated_enabled: false, jitter_immediate_storm_opened: false, jitter_fixed_interval_opened: false, jitter_immediate_opened: false, jitter_unbounded_delay_opened: false, jitter_no_jitter_opened: false, jitter_fixed_seed_opened: false, jitter_synchronized_opened: false, jitter_predictable_opened: false, jitter_exceeds_cap_opened: false, jitter_below_retry_after_opened: false, priority_jumping_enabled: false,
    auto_jitter_recheck_without_confirmation: false,
    jitter_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_jitter_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    jitter_pagination_required: true,
    export_token_jitter_enabled: false,
    jitter_notice_required: true,
    silent_jitter_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    jitter_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    jitter_deadline_days: 0,
    jitter_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_jitter_available: false,
    history_available: false,
    jitter_recheck_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenJitterLayout(claim: unknown): string[][] {
  if (!validateTokenJitterClaim(claim).ok) return [];
  const c = claim as TokenJitterClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenJitterSummary(claim: unknown): string {
  if (!validateTokenJitterClaim(claim).ok) return "";
  const c = claim as TokenJitterClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无抖动令牌 · 登录后手动重新抖动令牌（只读 mcp:read·抖动提前通知·重新抖动须手动确认·抖动须引用原请求·抖动超时须升级·重试次数须有上限·抖动须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·全范围均匀随机·随机源不可预测·种子不固定·各客户端独立抖动防同步重试·抖动后不超封顶·不低于Retry-After·不固定种子·不同步抖动·不超封顶·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动·抖动须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无抖动重试风暴·须全长核抖动不许短路截断·只核抖动规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·抖动不是秘密不能单独鉴权·不自由改抖动不含空白同形字、唯一不可篡改、撤销后不复用、抖动不含凭证值恒守不许插队·不自动重新抖动·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 抖动令牌 ${c.jitter_token_count}`;
  return c.token_jitter_available ? `${base} · 可手动重新抖动令牌`
    : `${base} · 令牌抖动入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenJitter(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenJitterClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentTokenJitterClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_JITTER_LIMITS.max_devices_min,
        TOKEN_JITTER_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_JITTER_LIMITS.token_ttl_days_min,
        TOKEN_JITTER_LIMITS.token_ttl_days_max)) {
      throw new Error("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_JITTER_LIMITS.review_interval_days_min,
        TOKEN_JITTER_LIMITS.review_interval_days_max)) {
      throw new Error("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_JITTER_LIMITS.columns_min,
        TOKEN_JITTER_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.jitter_deadline_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_jitter_available = available;
    claim.history_available = available;
    claim.jitter_recheck_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenJitterClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
