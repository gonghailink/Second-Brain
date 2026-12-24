// Cockpit token retry core — 令牌重试面 (与 token-leak 分工: 那核管防泄漏面, 本核管令牌重试面(重试次数有上限/退避加抖动/幂等/只重试可重试错误/总期限有上限/不无限重试); 与 token-compare 分工: 那核管比对本身(全长/规范形式), 本核管令牌重试本身(无论匹配位置工作量恒等/缺失也须哑比对/无秘密相关分支/耗时不随匹配长度变/不许位置泄漏)(防时序泄漏/全长重试不许短路截断/只重试规范形式/同形字须拒/大小写敏感/不符须阻断/原值保留不改写/重试不是秘密不能单独鉴权/不宽松重试/不含凭证值)/重试令牌/重试记录面; 与 token-entry 分工: 那核管令牌登录入口, 本核只显重试状态与掩码预览, 自动重新重试/静默重新重试/重试延期恒不开, 重试变更须引用原请求、重试超时须升级、重试次数须有上限·重试须退避加抖动·重试须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无退避重试风暴·须全长核重试不许短路截断·只核重试规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·重试不是秘密不能单独鉴权·不自由改重试不含空白同形字、唯一不可篡改、撤销后不复用、重试不含凭证值恒守不许插队·不自动重新重试, 令牌值恒不存不显不导出, 重试面未开通) — 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与令牌值;
// 查看恒须明确许可/用户验证/双端确认/手动重新重试, 重试变更恒须提前通知、重新重试恒须手动确认、重试变更须引用原请求、重试超时须升级、重试次数须有上限·重试须退避加抖动·重试须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无退避重试风暴·须全长核重试不许短路截断·只核重试规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·重试不是秘密不能单独鉴权·不自由改重试不含空白同形字、唯一不可篡改、撤销后不复用、重试不含凭证值恒守不许插队·不自动重新重试, 不自动重新重试不静默重新重试不永久令牌不过期, 只显掩码预览不显完整令牌不导出重试清单).
// 四节: 重试总览/重试令牌/重试记录/重试设置, 未登录占位不冒充可重新重试, 示例计数不冒充真数. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const TOKEN_CHARSET_SECTION_IDS = [
  "retry-overview", "retry-tokens", "retry-history", "retry-settings",
] as const;
export type TokenRetrySectionId =
  (typeof TOKEN_CHARSET_SECTION_IDS)[number];
export const TOKEN_CHARSET_SECTION_LABELS_ZH:
  Record<TokenRetrySectionId, string> = {
  "retry-overview": "重试总览",
  "retry-tokens": "重试令牌",
  "retry-history": "重试记录",
  "retry-settings": "重试设置",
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

export interface TokenRetrySectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface TokenRetryClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: TokenRetrySectionEntry[];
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
  token_retry_required: boolean;
  masked_preview_only: boolean;
  retry_notice_lead_required: boolean;
  retry_reference_required: boolean;
  retry_timeout_escalation_required: boolean;
  retry_bounded_required: boolean;
  retry_checksum_required: boolean;
  retry_unique_required: boolean;
  retry_no_reuse_after_revoke_required: boolean;
  retry_immutable_required: boolean;
  retry_audit_trail_required: boolean;
  retry_full_length_required: boolean;
  retry_canonical_only_required: boolean;
  retry_zero_width_stripped_required: boolean;
  retry_whitespace_trimmed_required: boolean;
  retry_homoglyph_rejected_required: boolean;
  retry_case_sensitive_required: boolean;
  retry_deadline_capped_required: boolean;
  retry_original_preserved_required: boolean;
  retry_mismatch_blocks_required: boolean;
  retry_not_secret_required: boolean;
  retry_backoff_required: boolean;
  retry_jitter_required: boolean;
  retry_idempotency_required: boolean;
  retry_only_retryable_required: boolean;
  retry_infinite_opened: boolean;
  retry_non_retryable_opened: boolean;
  retry_early_exit_opened: boolean;
  retry_duplicate_allowed: boolean;
  retry_reuse_after_revoke_enabled: boolean;
  retry_contains_credential_enabled: boolean;
  retry_loose_enabled: boolean;
  retry_truncated_enabled: boolean;
  retry_immediate_storm_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_retry_recheck_without_confirmation: boolean;
  retry_extension_enabled: boolean;
  full_token_display_enabled: boolean;
  permanent_token_enabled: boolean;
  token_retry_opened: boolean;
  token_selling_opened: boolean;
  never_expires: boolean;
  immediate_effect_required: boolean;
  confirmation_required: boolean;
  retry_pagination_required: boolean;
  export_token_retry_enabled: boolean;
  retry_notice_required: boolean;
  silent_retry_recheck_enabled: boolean;
  configurable: boolean;
  explicit_permission_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  token_revocable: boolean;
  auto_refresh_without_confirmation: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  retry_token_count: number;
  active_token_count: number;
  processed_token_count: number;
  token_ttl_days: number;
  retry_deadline_days: number;
  retry_window_days: number;
  review_interval_days: number;
  max_token_count: number;
  token_retry_available: boolean;
  history_available: boolean;
  reretry_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface TokenRetryVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function retryKey(k: string): string {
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
  "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_retry_required", "masked_preview_only", "retry_notice_lead_required", "retry_reference_required", "retry_timeout_escalation_required", "retry_bounded_required", "retry_checksum_required", "retry_unique_required", "retry_no_reuse_after_revoke_required", "retry_immutable_required", "retry_audit_trail_required", "retry_full_length_required", "retry_canonical_only_required", "retry_zero_width_stripped_required", "retry_whitespace_trimmed_required", "retry_homoglyph_rejected_required", "retry_case_sensitive_required", "retry_deadline_capped_required", "retry_original_preserved_required", "retry_mismatch_blocks_required", "retry_not_secret_required", "retry_backoff_required", "retry_jitter_required", "retry_idempotency_required", "retry_only_retryable_required", "retry_infinite_opened", "retry_non_retryable_opened", "retry_early_exit_opened", "retry_duplicate_allowed", "retry_reuse_after_revoke_enabled", "retry_contains_credential_enabled", "retry_loose_enabled", "retry_truncated_enabled", "retry_immediate_storm_opened", "priority_jumping_enabled", "auto_retry_recheck_without_confirmation", "retry_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_retry_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "retry_pagination_required", "export_token_retry_enabled", "retry_notice_required", "silent_retry_recheck_enabled",
  "configurable", "explicit_permission_required", "user_verification_required",
  "both_sides_confirmation_required", "token_revocable",
  "auto_refresh_without_confirmation", "permanent_trust", "device_count", "max_devices",
  "retry_token_count", "active_token_count", "processed_token_count",
  "token_ttl_days", "retry_deadline_days", "retry_window_days", "review_interval_days", "max_token_count",
  "token_retry_available", "history_available", "reretry_available", "columns",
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
    const retryd = retryKey(k);
    if (seen.has(retryd)) defects.push(`${prefix}duplicate-key:${retryd}`);
    seen.add(retryd);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateTokenRetryClaim(
  input: unknown): TokenRetryVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "token_retry_required", "masked_preview_only", "retry_notice_lead_required", "retry_reference_required", "retry_timeout_escalation_required", "retry_bounded_required", "retry_checksum_required", "retry_unique_required", "retry_no_reuse_after_revoke_required", "retry_immutable_required", "retry_audit_trail_required", "retry_full_length_required", "retry_canonical_only_required", "retry_zero_width_stripped_required", "retry_whitespace_trimmed_required", "retry_homoglyph_rejected_required", "retry_case_sensitive_required", "retry_deadline_capped_required", "retry_original_preserved_required", "retry_mismatch_blocks_required", "retry_not_secret_required", "retry_backoff_required", "retry_jitter_required", "retry_idempotency_required", "retry_only_retryable_required", "retry_infinite_opened", "retry_non_retryable_opened", "retry_early_exit_opened", "retry_duplicate_allowed", "retry_reuse_after_revoke_enabled", "retry_contains_credential_enabled", "retry_loose_enabled", "retry_truncated_enabled", "retry_immediate_storm_opened", "priority_jumping_enabled", "auto_retry_recheck_without_confirmation", "retry_extension_enabled", "full_token_display_enabled",
  "permanent_token_enabled", "token_retry_opened",
  "token_selling_opened", "never_expires", "immediate_effect_required",
    "confirmation_required", "retry_pagination_required", "export_token_retry_enabled", "retry_notice_required", "silent_retry_recheck_enabled",
    "configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required", "token_revocable",
    "auto_refresh_without_confirmation", "permanent_trust", "token_retry_available",
    "history_available", "reretry_available", "facade_ready", "accepted",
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
  // 恒严格 false: 写权限/凭证指纹令牌值历史存显/顺序不引用原请求/重试超时不升级/令牌共享售卖/自动确认永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_token_value", "shows_token_value", "stores_token_history", "shows_token_history", "token_sharing_opened", "permanent_token_enabled",
    "token_retry_opened", "token_selling_opened",
    "never_expires", "retry_contains_credential_enabled", "retry_early_exit_opened", "retry_loose_enabled", "retry_truncated_enabled", "retry_immediate_storm_opened", "retry_infinite_opened", "retry_non_retryable_opened", "retry_duplicate_allowed", "retry_reuse_after_revoke_enabled", "export_token_retry_enabled", "silent_retry_recheck_enabled", "full_token_display_enabled", "auto_retry_recheck_without_confirmation", "priority_jumping_enabled", "retry_extension_enabled", "auto_refresh_without_confirmation",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/明确许可/用户验证/双端确认/授权可重新重试/重试提前通知/重新重试须确认/重试须引用原请求/重试超时须升级
  for (const k of ["configurable", "explicit_permission_required", "user_verification_required",
    "both_sides_confirmation_required",
    "token_revocable", "immediate_effect_required",
    "confirmation_required", "retry_pagination_required", "retry_notice_required", "token_retry_required", "masked_preview_only", "retry_notice_lead_required", "retry_reference_required", "retry_timeout_escalation_required", "retry_bounded_required", "retry_checksum_required", "retry_unique_required", "retry_no_reuse_after_revoke_required", "retry_immutable_required", "retry_audit_trail_required", "retry_full_length_required", "retry_canonical_only_required", "retry_zero_width_stripped_required", "retry_whitespace_trimmed_required", "retry_homoglyph_rejected_required", "retry_case_sensitive_required", "retry_deadline_capped_required", "retry_original_preserved_required", "retry_mismatch_blocks_required", "retry_not_secret_required", "retry_backoff_required", "retry_jitter_required", "retry_idempotency_required", "retry_only_retryable_required"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = TOKEN_CHARSET_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["retry_token_count", L.count_min, L.count_max],
    ["active_token_count", L.count_min, L.count_max],
    ["processed_token_count", L.count_min, L.count_max],
    ["token_ttl_days", L.token_ttl_days_min,
      L.token_ttl_days_max],
    ["retry_deadline_days", 0, 365],
    ["retry_window_days", 1, 90],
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
  const retry = input.retry_token_count as number;
  const granted = input.active_token_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  const denied = input.processed_token_count as number;
  const maxPerm = input.max_token_count as number;
  if ([granted,retry,denied].every(v=>isIntIn(v,L.count_min,L.count_max)) &&
      isIntIn(maxPerm,1,99) && granted+retry+denied > maxPerm) {
    defects.push("token-over-max");
  }
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 令牌重试三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "retry_token_count",
      "active_token_count", "processed_token_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["token_retry_available", "history_available",
      "reretry_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "retry-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 令牌重试入口可用恒等价已登录; 记录/重新重试恒须令牌重试入口可用
    const expectAvailable = true;
    if (typeof input.token_retry_available === "boolean" &&
        input.token_retry_available !== expectAvailable) {
      defects.push("token-retry-available-mismatch");
    }
    if (input.history_available === true &&
        input.token_retry_available !== true) {
      defects.push("retry-history-without-token-entry");
    }
    if (input.reretry_available === true &&
        input.token_retry_available !== true) {
      defects.push("process-without-token-entry");
    }
    // 有重试令牌恒重新重试可用, 不冒充挂着却无路可走
    if (isIntIn(retry, L.count_min, L.count_max) && retry > 0 &&
        input.reretry_available !== true) {
      defects.push("retry-without-reretry");
    }
  }
  // 顺序专有: 重试期限不超 TTL, 有重试令牌时期限恒在重新重试窗内, 访客期限恒0
  if (isIntIn(input.retry_deadline_days,0,365) && isIntIn(input.token_ttl_days,1,365) && (input.retry_deadline_days as number) > (input.token_ttl_days as number)) defects.push("retry-deadline-over-ttl");
  if (isIntIn(input.retry_token_count,0,999) && (input.retry_token_count as number)>0 && isIntIn(input.retry_deadline_days,0,365) && isIntIn(input.retry_window_days,1,90) && (input.retry_deadline_days as number) > (input.retry_window_days as number)) defects.push("retry-outside-window");
  if (!signedIn && input.retry_deadline_days !== 0) defects.push("guest-retry-deadline-nonzero");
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

export function currentTokenRetryClaim(): TokenRetryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "retry-overview",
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
    token_retry_required: true,
    masked_preview_only: true,
    retry_notice_lead_required: true,
    retry_reference_required: true,
    retry_timeout_escalation_required: true,
    retry_bounded_required: true, retry_checksum_required: true, retry_unique_required: true, retry_no_reuse_after_revoke_required: true, retry_immutable_required: true, retry_audit_trail_required: true, retry_full_length_required: true, retry_canonical_only_required: true, retry_zero_width_stripped_required: true, retry_whitespace_trimmed_required: true, retry_homoglyph_rejected_required: true, retry_case_sensitive_required: true, retry_deadline_capped_required: true, retry_original_preserved_required: true, retry_mismatch_blocks_required: true, retry_not_secret_required: true, retry_backoff_required: true, retry_jitter_required: true, retry_idempotency_required: true, retry_only_retryable_required: true, retry_infinite_opened: false, retry_non_retryable_opened: false, retry_early_exit_opened: false, retry_duplicate_allowed: false, retry_reuse_after_revoke_enabled: false, retry_contains_credential_enabled: false, retry_loose_enabled: false, retry_truncated_enabled: false, retry_immediate_storm_opened: false, priority_jumping_enabled: false,
    auto_retry_recheck_without_confirmation: false,
    retry_extension_enabled: false,
    full_token_display_enabled: false,
    permanent_token_enabled: false,
    token_retry_opened: false,
    token_selling_opened: false,
    never_expires: false,
    immediate_effect_required: true,
    confirmation_required: true,
    retry_pagination_required: true,
    export_token_retry_enabled: false,
    retry_notice_required: true,
    silent_retry_recheck_enabled: false,
    configurable: true,
    explicit_permission_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    token_revocable: true,
    auto_refresh_without_confirmation: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    retry_token_count: 0,
    active_token_count: 0,
    processed_token_count: 0,
    token_ttl_days: 90,
    retry_deadline_days: 0,
    retry_window_days: 7,
    review_interval_days: 30,
    max_token_count: 20,
    token_retry_available: false,
    history_available: false,
    reretry_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function tokenRetryLayout(claim: unknown): string[][] {
  if (!validateTokenRetryClaim(claim).ok) return [];
  const c = claim as TokenRetryClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function tokenRetrySummary(claim: unknown): string {
  if (!validateTokenRetryClaim(claim).ok) return "";
  const c = claim as TokenRetryClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无重试令牌 · 登录后手动重新重试令牌（只读 mcp:read·重试提前通知·重新重试须手动确认·重试须引用原请求·重试超时须升级·重试次数须有上限·重试须退避加抖动·重试须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无退避重试风暴·须全长核重试不许短路截断·只核重试规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·重试不是秘密不能单独鉴权·不自由改重试不含空白同形字、唯一不可篡改、撤销后不复用、重试不含凭证值恒守不许插队·不自动重新重试·仅掩码预览）";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `生效中 ${c.active_token_count} · 重试令牌 ${c.retry_token_count}`;
  return c.token_retry_available ? `${base} · 可手动重新重试令牌`
    : `${base} · 令牌重试入口不可用`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "tokenTtlDays", "reviewIntervalDays", "columns",
  "reducedMotion"]);
export function planCockpitTokenRetry(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; tokenTtlDays?: number; reviewIntervalDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): TokenRetryClaim {
  if (!isPlainObject(opts)) throw new Retry("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Retry(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Retry("plan-symbol-key");
  }
  const claim = currentTokenRetryClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, TOKEN_CHARSET_LIMITS.max_devices_min,
        TOKEN_CHARSET_LIMITS.max_devices_max)) {
      throw new Retry("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.tokenTtlDays !== undefined) {
    if (!isIntIn(opts.tokenTtlDays,
        TOKEN_CHARSET_LIMITS.token_ttl_days_min,
        TOKEN_CHARSET_LIMITS.token_ttl_days_max)) {
      throw new Retry("plan-grant-ttl-out-of-range");
    }
    claim.token_ttl_days = opts.tokenTtlDays;
  }
  if (opts.reviewIntervalDays !== undefined) {
    if (!isIntIn(opts.reviewIntervalDays, TOKEN_CHARSET_LIMITS.review_interval_days_min,
        TOKEN_CHARSET_LIMITS.review_interval_days_max)) {
      throw new Retry("plan-review-interval-out-of-range");
    }
    claim.review_interval_days = opts.reviewIntervalDays;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, TOKEN_CHARSET_LIMITS.columns_min,
        TOKEN_CHARSET_LIMITS.columns_max)) {
      throw new Retry("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.active_token_count = 1;
    claim.retry_deadline_days = 30;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = true;
    claim.token_retry_available = available;
    claim.history_available = available;
    claim.reretry_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateTokenRetryClaim(claim);
  if (!verdict.ok) throw new Retry(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
