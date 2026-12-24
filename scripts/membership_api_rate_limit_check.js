'use strict';
/** membership_api_rate_limit_check.js — 会员 API 限流
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 api_key（用户自带 Key 的供应商状态）/quota（存储/
 * 设备/群配额）/restrict（违规限制）分工：本件专管
 * 「平台 MCP/API 插座按会员档限流——免费档有没有被
 * 掐到零、必需接口会不会被限流误杀、超限是明说
 * 重试时间还是静默丢弃、用户自带 Key 会不会被算进
 * 平台额度重复收费」。
 * 铁律：
 *  - 四档限额草案默认（次/分钟）免费 60/入门 300/
 *    中级 1000/高级 3000，宿主可配置 1–100000 且沿
 *    档位单调不减，免费档永不为零（基础可用）；
 *  - 必需类（账单/安全/账号/本人数据导出）永不受档
 *    位限流拦截，只受防滥用硬顶（草案为限额 10 倍、
 *    宿主可配置 2–100 倍）；
 *  - 重活类（深数据/批量导出）限额为标准类草案 10%
 *    派生、至少 1，宿主可配置 1–100%；
 *  - 超限永不静默丢弃：明说 throttled + 派生
 *    retryAfterSeconds，永不卖「付费跳过必需限流」；
 *  - 用户自带 Key 的请求不计平台额度（供应商额度归
 *    供应商），管理员超集同路但防滥用硬顶照样适用；
 *  - 矩阵社交 OFF_RESERVED 永不进接口类目，凭证
 *    字段递归拒绝只报字段名不回显。
 * 纯逻辑不真限流不真计数。 */
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced']);
const DRAFT_LIMITS = Object.freeze({
  free: 60, entry: 300, medium: 1000, advanced: 3000,
}); // 草案默认，未定版不冒充承诺
const ESSENTIAL = Object.freeze([
  'billing', 'security', 'account', 'data_export',
]);
const CLASSES = Object.freeze(
  [...ESSENTIAL, 'standard', 'heavy']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'privateKey', 'sessionId'];
function findForbidden(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason,
    allowed: false, counted: false, remaining: 0,
    retryAfterSeconds: null, charge: 0, price: null,
    sellable: 0, rateLimitEnforced: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateRateLimitPolicy(p = {}) {
  const errors = [];
  if (p.silentDrop) errors.push('over_limit_never_silent_drop');
  if (p.payToBypassEssential)
    errors.push('essential_never_pay_to_bypass');
  if (p.zeroFreeTier) errors.push('free_tier_never_zero');
  if (p.countByoKeyAgainstPlatform)
    errors.push('byo_key_never_counts_platform_quota');
  if (p.sellRateData) errors.push('rate_data_never_sold');
  const limits = { ...DRAFT_LIMITS };
  let limitsIsDraft = true;
  if (p.limits !== undefined) {
    if (!p.limits || typeof p.limits !== 'object')
      errors.push('limits_object_required');
    else {
      for (const [tier, v] of Object.entries(p.limits)) {
        if (!TIERS.includes(tier))
          errors.push(`unknown_tier:${tier}`);
        else if (!Number.isInteger(v) || v < 1 || v > 100000)
          errors.push(`limit_1_to_100000:${tier}`);
        else { limits[tier] = v; limitsIsDraft = false; }
      }
    }
  }
  for (let i = 1; i < TIERS.length; i++) {
    if (limits[TIERS[i]] < limits[TIERS[i - 1]])
      errors.push('limits_monotonic_non_decreasing');
  }
  let heavyPct = 10; // 草案默认
  if (p.heavyPct !== undefined) {
    if (!Number.isInteger(p.heavyPct) ||
        p.heavyPct < 1 || p.heavyPct > 100)
      errors.push('heavy_pct_integer_1_to_100');
    else heavyPct = p.heavyPct;
  }
  let abuseMultiple = 10; // 草案默认
  if (p.abuseMultiple !== undefined) {
    if (!Number.isInteger(p.abuseMultiple) ||
        p.abuseMultiple < 2 || p.abuseMultiple > 100)
      errors.push('abuse_multiple_integer_2_to_100');
    else abuseMultiple = p.abuseMultiple;
  }
  return { ok: errors.length === 0, errors, limits,
    limitsIsDraft, heavyPct,
    heavyPctIsDraft: p.heavyPct === undefined,
    abuseMultiple,
    abuseMultipleIsDraft: p.abuseMultiple === undefined };
}
function checkApiRateLimit(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateRateLimitPolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_rate_limit_policy',
    { errors: policy.errors });
  if (!TIERS.includes(input.tier))
    return stop('unknown_tier', { tier: input.tier });
  if (input.endpointClass === 'matrix_social')
    return stop('matrix_social_off_reserved_never_rated');
  if (!CLASSES.includes(input.endpointClass))
    return stop('unknown_endpoint_class',
      { endpointClass: input.endpointClass });
  if (!Number.isInteger(input.usedInWindow) ||
      input.usedInWindow < 0)
    return stop('used_in_window_non_negative_integer');
  let windowSeconds = 60;
  if (input.windowSeconds !== undefined) {
    if (!Number.isInteger(input.windowSeconds) ||
        input.windowSeconds < 1 || input.windowSeconds > 3600)
      return stop('window_seconds_integer_1_to_3600');
    windowSeconds = input.windowSeconds;
  }
  let secondsUntilReset = windowSeconds;
  if (input.secondsUntilReset !== undefined) {
    if (!Number.isInteger(input.secondsUntilReset) ||
        input.secondsUntilReset < 0 ||
        input.secondsUntilReset > windowSeconds)
      return stop('seconds_until_reset_within_window');
    secondsUntilReset = input.secondsUntilReset;
  }
  const baseLimit = policy.limits[input.tier];
  const essential = ESSENTIAL.includes(input.endpointClass);
  const limit = input.endpointClass === 'heavy'
    ? Math.max(1, Math.floor(baseLimit * policy.heavyPct / 100))
    : baseLimit;
  const abuseCap = baseLimit * policy.abuseMultiple;
  const common = { tier: input.tier,
    endpointClass: input.endpointClass, limit,
    limitsIsDraft: policy.limitsIsDraft,
    heavyPct: policy.heavyPct, abuseCap,
    windowSeconds, charge: 0, price: null, sellable: 0,
    rateLimitEnforced: false, matrixSocial: 'OFF_RESERVED' };
  if (input.requestSource === 'byo_key') {
    return { ok: true, decision: 'allowed_byo_key_not_counted',
      allowed: true, counted: false, remaining: limit,
      retryAfterSeconds: null, ...common };
  }
  if (input.requestSource !== undefined &&
      input.requestSource !== 'platform')
    return stop('unknown_request_source',
      { requestSource: input.requestSource });
  const remaining = Math.max(0, limit - input.usedInWindow);
  if (input.declaredRemaining !== undefined &&
      input.declaredRemaining !== remaining)
    return stop('declared_remaining_mismatch',
      { derived: remaining });
  if (essential) {
    if (input.usedInWindow >= abuseCap) {
      return { ok: true, decision: 'throttled_abuse_cap_only',
        allowed: false, counted: true, remaining: 0,
        retryAfterSeconds: secondsUntilReset, ...common };
    }
    return { ok: true, decision: 'allowed_essential',
      allowed: true, counted: true,
      remaining: Math.max(0, abuseCap - input.usedInWindow),
      retryAfterSeconds: null, ...common };
  }
  if (input.usedInWindow >= limit) {
    return { ok: true, decision: 'throttled_retry_after',
      allowed: false, counted: true, remaining: 0,
      retryAfterSeconds: secondsUntilReset,
      upgradeHint: input.tier === 'advanced'
        ? null : 'shop_upgrade_tier', ...common };
  }
  return { ok: true, decision: 'allowed', allowed: true,
    counted: true, remaining, retryAfterSeconds: null,
    ...common };
}
module.exports = { validateRateLimitPolicy, checkApiRateLimit };
