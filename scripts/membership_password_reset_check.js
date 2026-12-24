'use strict';
/** membership_password_reset_check.js — 会员密码重置
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 account_center（账号中心入口）/membership_two_factor
 * （第二因素）/membership_audit_log（本人安全日志）分工：
 * 本件专管「忘记密码找回——申请重置与凭令牌重设」，
 * 防枚举账号（回话泄漏账号在不在）、重置令牌明文入册/
 * 过期还能用/一枚多用、重置后旧会话不撤销、管理员替
 * 他人重置或看令牌、拿账号找回当付费墙。
 * 铁律：
 *  - 账号找回是基础安全，全档免费，免费/付费同规则，
 *    管理员超集同路亲用、永不替他人重置、永不见令牌；
 *  - 申请回话恒为通用句：账号在不在回话一模一样，限流
 *    时对外回话也不变（防枚举），只内部分类；
 *  - 重置令牌只许 64hex 哈希登记、单次使用、过期作废：
 *    有效期草案默认 60 分钟、宿主可配置 5–1440（未定版
 *    不冒充承诺）；每小时申请上限草案默认 5、宿主可
 *    配置 1–20，剩余次数派生复算；
 *  - 重设成功必须撤销其他会话并通知本人；已登记双因素
 *    者重置后仍须步进验证，重置永不绕过双因素；
 *  - 入口登录页/个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED，新密码/令牌明文字段递归拒绝只报
 *    字段名不回显。纯逻辑不真发信不真重置。 */
const VENUES = Object.freeze(
  ['login', 'personal_center', 'settings']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'newPassword', 'oldPassword', 'secret',
  'token', 'resetToken', 'tokenPlain', 'authorization',
  'bearer', 'privateKey', 'seedPhrase', 'recoveryCode'];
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
    outwardReply: 'if_account_exists_reset_link_sent',
    basicUseLocked: false, charge: 0,
    price: null, sellable: 0, passwordResetDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validatePasswordResetPolicy(p = {}) {
  const errors = [];
  if (p.paywallForPasswordReset)
    errors.push('password_reset_never_paywalled_all_tiers');
  if (p.adminResetsOthers || p.adminSeesToken)
    errors.push('admin_never_resets_others_or_sees_token');
  if (p.revealAccountExists)
    errors.push('reply_never_reveals_account_existence');
  if (p.plaintextToken)
    errors.push('reset_token_hashed_only');
  if (p.tokenReusable)
    errors.push('reset_token_single_use_only');
  if (p.keepOldSessions)
    errors.push('reset_must_revoke_other_sessions');
  if (p.bypassTwoFactor)
    errors.push('reset_never_bypasses_two_factor');
  let tokenExpiryMinutes = 60; // 草案默认
  if (p.tokenExpiryMinutes !== undefined) {
    if (!Number.isInteger(p.tokenExpiryMinutes) ||
        p.tokenExpiryMinutes < 5 ||
        p.tokenExpiryMinutes > 1440)
      errors.push('token_expiry_integer_5_to_1440');
    else tokenExpiryMinutes = p.tokenExpiryMinutes;
  }
  let maxRequestsPerHour = 5; // 草案默认
  if (p.maxRequestsPerHour !== undefined) {
    if (!Number.isInteger(p.maxRequestsPerHour) ||
        p.maxRequestsPerHour < 1 ||
        p.maxRequestsPerHour > 20)
      errors.push('max_requests_integer_1_to_20');
    else maxRequestsPerHour = p.maxRequestsPerHour;
  }
  return { ok: errors.length === 0, errors,
    tokenExpiryMinutes, maxRequestsPerHour,
    expiryIsDraft: p.tokenExpiryMinutes === undefined,
    rateLimitIsDraft: p.maxRequestsPerHour === undefined };
}
function checkPasswordReset(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validatePasswordResetPolicy(
    input.policy || {});
  if (!policy.ok) return stop('invalid_password_reset_policy',
    { errors: policy.errors });
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('reset_entry_login_personal_center_or_settings');
  const base = {
    outwardReply: 'if_account_exists_reset_link_sent',
    tokenExpiryMinutes: policy.tokenExpiryMinutes,
    expiryIsDraft: policy.expiryIsDraft,
    maxRequestsPerHour: policy.maxRequestsPerHour,
    rateLimitIsDraft: policy.rateLimitIsDraft,
    basicUseLocked: false, adminBypass: false,
    venue: input.venue || 'login',
    charge: 0, price: null, sellable: 0,
    passwordResetDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
  if (input.phase === 'request') {
    const used = input.requestsInWindow;
    if (!Number.isInteger(used) || used < 0)
      return stop('requests_in_window_integer_required');
    const remaining =
      Math.max(0, policy.maxRequestsPerHour - used);
    if (input.declaredRemaining !== undefined &&
        input.declaredRemaining !== remaining)
      return stop('declared_remaining_mismatch',
        { derived: remaining });
    // 账号在不在、是否限流，对外回话恒同（防枚举）；
    // 是否真发信只内部分类，永不进对外回话。
    const rateLimited = used >= policy.maxRequestsPerHour;
    return { ok: true,
      decision: rateLimited
        ? 'request_rate_limited_generic_reply'
        : 'request_accepted_generic_reply',
      sendResetLink: !rateLimited &&
        input.accountExists === true,
      rateLimited, requestsRemaining: remaining, ...base };
  }
  if (input.phase === 'redeem') {
    if (typeof input.tokenHash !== 'string' ||
        !/^[0-9a-f]{64}$/.test(input.tokenHash))
      return stop('token_hash_64hex_required');
    if (input.hashedOnly !== true)
      return stop('reset_token_hashed_only');
    if (input.alreadyUsed === true)
      return stop('reset_token_single_use_only');
    const age = input.issuedMinutesAgo;
    if (!Number.isFinite(age) || age < 0)
      return stop('issued_minutes_ago_required');
    if (age > policy.tokenExpiryMinutes)
      return stop('reset_token_expired',
        { tokenExpiryMinutes: policy.tokenExpiryMinutes });
    if (input.newPasswordPolicyOk !== true)
      return stop('new_password_must_meet_policy');
    return { ok: true,
      decision: 'reset_allowed_revoke_sessions',
      revokeOtherSessions: true,
      notifyOwner: true,
      stepUpRequired: input.twoFactorEnrolled === true,
      ...base };
  }
  return stop('phase_request_or_redeem_required');
}
module.exports = {
  validatePasswordResetPolicy, checkPasswordReset };
