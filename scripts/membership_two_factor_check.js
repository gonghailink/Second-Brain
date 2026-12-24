'use strict';
/** membership_two_factor_check.js — 会员双因素认证
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 account_center（账号中心入口）/membership_audit_log
 * （本人安全日志）/api_key（接口钥匙）分工：本件专管
 * 「本人账号第二因素有没有真登记、恢复码还剩多少、
 * 敏感操作要不要步进验证」，防拿安全当付费墙、未验证
 * 方法冒充已保护、恢复码明文入册、管理员绕过、关掉
 * 双因素不重新验身份。
 * 铁律：
 *  - 基础安全全档免费：免费档与付费档同规则，管理员
 *    超集同路亲用、永不绕过（不走后门简化版）；
 *  - 只有已验证方法算已登记；强方法为 passkey/totp/
 *    hardware_key，sms/email_code 只算弱方法（草案口径，
 *    宿主可配置是否接受弱方法单独保护，未定版不冒充
 *    承诺），弱方法永不冒充强方法；
 *  - 恢复码只许哈希登记，总数/剩余全派生复算，剩余
 *    低水位草案默认 2、宿主可配置 0–10，只提醒不锁
 *    基础使用；
 *  - 敏感操作（改密/改邮箱/改收款/建 API Key/删账号/
 *    关双因素/转会员）已登记者须步进验证；关双因素
 *    须在草案默认 10 分钟内重新验过身份（宿主可配置
 *    1–60）；未登记者只建议登记、永不锁基础功能；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED，凭证/种子/恢复码明文字段递归拒绝
 *    只报字段名不回显。纯逻辑不真登记不真验证。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const STRONG = Object.freeze(['passkey', 'totp', 'hardware_key']);
const WEAK = Object.freeze(['sms', 'email_code']);
const SENSITIVE = Object.freeze([
  'change_password', 'change_email', 'payout_change',
  'api_key_create', 'delete_account', 'disable_two_factor',
  'transfer_membership',
]);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'totpSecret', 'otpSeed', 'recoveryCode', 'recoveryCodesPlain',
  'privateKey', 'seedPhrase'];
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
    enrolledCount: 0, strongCount: 0,
    basicUseLocked: false, charge: 0,
    price: null, sellable: 0, twoFactorDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateTwoFactorPolicy(p = {}) {
  const errors = [];
  if (p.paywallForTwoFactor)
    errors.push('two_factor_never_paywalled_all_tiers');
  if (p.adminBypass)
    errors.push('admin_superset_same_path_never_bypass');
  if (p.weakCountsAsStrong)
    errors.push('weak_method_never_counts_as_strong');
  if (p.plaintextRecoveryCodes)
    errors.push('recovery_codes_hashed_only');
  if (p.lockBasicUseWhenNotEnrolled)
    errors.push('basic_use_never_locked_by_enrollment');
  let recoveryLowThreshold = 2; // 草案默认
  if (p.recoveryLowThreshold !== undefined) {
    if (!Number.isInteger(p.recoveryLowThreshold) ||
        p.recoveryLowThreshold < 0 ||
        p.recoveryLowThreshold > 10)
      errors.push('recovery_low_threshold_integer_0_to_10');
    else recoveryLowThreshold = p.recoveryLowThreshold;
  }
  let reauthWindowMinutes = 10; // 草案默认
  if (p.reauthWindowMinutes !== undefined) {
    if (!Number.isInteger(p.reauthWindowMinutes) ||
        p.reauthWindowMinutes < 1 ||
        p.reauthWindowMinutes > 60)
      errors.push('reauth_window_integer_1_to_60');
    else reauthWindowMinutes = p.reauthWindowMinutes;
  }
  return { ok: errors.length === 0, errors,
    recoveryLowThreshold, reauthWindowMinutes,
    acceptWeakOnly: p.acceptWeakOnly === true,
    recoveryThresholdIsDraft:
      p.recoveryLowThreshold === undefined,
    reauthWindowIsDraft: p.reauthWindowMinutes === undefined };
}
function checkTwoFactor(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateTwoFactorPolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_two_factor_policy',
    { errors: policy.errors });
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('two_factor_entry_personal_center_or_settings');
  if (!Array.isArray(input.methods))
    return stop('methods_array_required');
  const ids = new Set();
  const enrolled = [];
  const excluded = [];
  for (const m of input.methods) {
    if (!m || typeof m.id !== 'string' || m.id.length === 0)
      return stop('method_id_required');
    if (ids.has(m.id)) return stop('duplicate_method',
      { method: m.id });
    ids.add(m.id);
    if (!STRONG.includes(m.type) && !WEAK.includes(m.type))
      return stop('unknown_method_type', { method: m.id });
    if (typeof m.verified !== 'boolean')
      return stop('verified_boolean_required',
        { method: m.id });
    if (!m.verified) excluded.push(
      { id: m.id, why: 'not_verified' });
    else enrolled.push(m);
  }
  const strongCount =
    enrolled.filter((m) => STRONG.includes(m.type)).length;
  const weakCount = enrolled.length - strongCount;
  if (input.declaredEnrolledCount !== undefined &&
      input.declaredEnrolledCount !== enrolled.length)
    return stop('declared_enrolled_mismatch',
      { derived: enrolled.length });
  const rc = input.recoveryCodes || { total: 0, remaining: 0 };
  if (!Number.isInteger(rc.total) || rc.total < 0 ||
      !Number.isInteger(rc.remaining) || rc.remaining < 0 ||
      rc.remaining > rc.total)
    return stop('recovery_counts_invalid');
  if (rc.total > 0 && rc.hashedOnly !== true)
    return stop('recovery_codes_hashed_only');
  const recoveryLow = rc.total > 0 &&
    rc.remaining <= policy.recoveryLowThreshold;
  const protectedAccount = strongCount > 0 ||
    (policy.acceptWeakOnly && weakCount > 0);
  let decision;
  let stepUpRequired = false;
  if (input.action !== undefined) {
    if (!SENSITIVE.includes(input.action))
      return stop('unknown_sensitive_action');
    if (input.action === 'disable_two_factor') {
      const mins = input.reauthenticatedMinutesAgo;
      if (!Number.isFinite(mins) || mins < 0 ||
          mins > policy.reauthWindowMinutes)
        return stop('disable_requires_fresh_reauth',
          { reauthWindowMinutes: policy.reauthWindowMinutes });
      decision = 'disable_allowed_after_reauth';
    } else if (protectedAccount) {
      stepUpRequired = true;
      decision = 'step_up_verification_required';
    } else {
      decision = 'not_enrolled_recommend_enroll';
    }
  } else if (!protectedAccount) {
    decision = enrolled.length > 0
      ? 'weak_only_not_strong_protection'
      : 'not_enrolled_recommend_enroll';
  } else if (recoveryLow) {
    decision = 'protected_recovery_codes_low';
  } else {
    decision = 'protected';
  }
  return { ok: true, decision,
    enrolledCount: enrolled.length,
    strongCount, weakCount, excluded,
    protectedAccount,
    recoveryTotal: rc.total,
    recoveryRemaining: rc.remaining,
    recoveryLow,
    recoveryLowThreshold: policy.recoveryLowThreshold,
    recoveryThresholdIsDraft: policy.recoveryThresholdIsDraft,
    reauthWindowMinutes: policy.reauthWindowMinutes,
    reauthWindowIsDraft: policy.reauthWindowIsDraft,
    stepUpRequired,
    basicUseLocked: false,
    adminBypass: false,
    venue: input.venue || 'personal_center',
    charge: 0, price: null, sellable: 0,
    twoFactorDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateTwoFactorPolicy, checkTwoFactor };
