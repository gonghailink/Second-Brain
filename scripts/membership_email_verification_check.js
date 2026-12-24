'use strict';
/** membership_email_verification_check.js — 会员邮箱验证
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_two_factor（第二因素）/membership_password_reset
 * （密码重置）/membership_trusted_device（可信设备）/
 * account_center（账号中心入口）分工：本件专管「注册邮箱
 * 有没有真验过归属、一邮箱一账号别名归一、验证链接/
 * 验证码过期与重发冷却、换邮箱要不要复验」。
 * 铁律：
 *  - 一邮箱一账号：别名变体（+tag、点号）归一后查重，
 *    归一键派生复算不许自报；已占用永不新建第二账号；
 *  - 基础使用不锁：未验证只限高风险动作（开通付费/
 *    开店/收款变更/转会员），免费基础功能全档照常，
 *    验证永不做付费墙，管理员超集同路不绕过；
 *  - 验证凭据只许哈希登记、明文字段递归拒绝只报字段
 *    名；有效期草案默认 24 小时、宿主可配置 1–72，
 *    过期凭据永不通过；重发冷却草案默认 60 秒、宿主
 *    可配置 0–600，每日重发上限草案默认 5、宿主可
 *    配置 1–20（未定版不冒充承诺）；
 *  - 换邮箱须旧邮箱确认或步进验证（草案默认 10 分钟
 *    内，宿主可配置 1–60），新邮箱复验通过前旧邮箱
 *    仍为账号邮箱，永不静默切换；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED。纯逻辑不真发信不真验证。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const HIGH_RISK = Object.freeze([
  'paid_activation', 'open_shop', 'payout_change',
  'transfer_membership',
]);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'verificationCode', 'verificationLink', 'codePlain',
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
function normalizeEmail(email) {
  if (typeof email !== 'string') return null;
  const m = email.trim().toLowerCase()
    .match(/^([^@\s]+)@([^@\s]+\.[^@\s]+)$/);
  if (!m) return null;
  let local = m[1].split('+')[0].replace(/\./g, '');
  if (!local) return null;
  return `${local}@${m[2]}`;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason,
    verified: false, basicUseLocked: false, charge: 0,
    price: null, sellable: 0, emailDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateEmailVerificationPolicy(p = {}) {
  const errors = [];
  if (p.paywallForVerification)
    errors.push('verification_never_paywalled_all_tiers');
  if (p.adminBypass)
    errors.push('admin_superset_same_path_never_bypass');
  if (p.allowDuplicateEmailAccounts)
    errors.push('one_email_one_account_alias_normalized');
  if (p.lockBasicUseWhenUnverified)
    errors.push('basic_use_never_locked_by_verification');
  if (p.plaintextVerificationCodes)
    errors.push('verification_credentials_hashed_only');
  if (p.silentEmailSwitch)
    errors.push('email_switch_never_silent_reverify_first');
  let linkTtlHours = 24; // 草案默认
  if (p.linkTtlHours !== undefined) {
    if (!Number.isInteger(p.linkTtlHours) ||
        p.linkTtlHours < 1 || p.linkTtlHours > 72)
      errors.push('link_ttl_hours_integer_1_to_72');
    else linkTtlHours = p.linkTtlHours;
  }
  let resendCooldownSeconds = 60; // 草案默认
  if (p.resendCooldownSeconds !== undefined) {
    if (!Number.isInteger(p.resendCooldownSeconds) ||
        p.resendCooldownSeconds < 0 ||
        p.resendCooldownSeconds > 600)
      errors.push('resend_cooldown_seconds_integer_0_to_600');
    else resendCooldownSeconds = p.resendCooldownSeconds;
  }
  let resendDailyCap = 5; // 草案默认
  if (p.resendDailyCap !== undefined) {
    if (!Number.isInteger(p.resendDailyCap) ||
        p.resendDailyCap < 1 || p.resendDailyCap > 20)
      errors.push('resend_daily_cap_integer_1_to_20');
    else resendDailyCap = p.resendDailyCap;
  }
  let reauthWindowMinutes = 10; // 草案默认
  if (p.reauthWindowMinutes !== undefined) {
    if (!Number.isInteger(p.reauthWindowMinutes) ||
        p.reauthWindowMinutes < 1 ||
        p.reauthWindowMinutes > 60)
      errors.push('reauth_window_minutes_integer_1_to_60');
    else reauthWindowMinutes = p.reauthWindowMinutes;
  }
  return { ok: errors.length === 0, errors,
    linkTtlHours, resendCooldownSeconds, resendDailyCap,
    reauthWindowMinutes, price: null, sellable: 0,
    emailDelivered: false, matrixSocial: 'OFF_RESERVED' };
}
function checkEmailVerification(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateEmailVerificationPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (!VENUES.includes(input.venue))
    return stop('venue_must_be_personal_center_or_settings');
  const normalized = normalizeEmail(input.email);
  if (!normalized) return stop('email_invalid');
  if (input.declaredNormalizedEmail !== undefined &&
      input.declaredNormalizedEmail !== normalized)
    return stop('declared_normalized_email_mismatch',
      { normalizedEmail: normalized });
  const taken = Array.isArray(input.takenNormalizedEmails)
    ? input.takenNormalizedEmails : [];
  const isSelf = input.ownNormalizedEmail === normalized;
  if (taken.includes(normalized) && !isSelf)
    return stop('email_already_registered_one_account',
      { normalizedEmail: normalized });
  const now = input.nowEpochSeconds;
  if (!Number.isFinite(now)) return stop('now_required');
  const verified = input.verified === true;
  // 高风险动作未验证即停，基础使用永不锁
  if (input.action !== undefined) {
    if (HIGH_RISK.includes(input.action) && !verified)
      return stop('high_risk_action_requires_verified_email',
        { normalizedEmail: normalized, action: input.action });
    if (!HIGH_RISK.includes(input.action) &&
        input.action !== 'basic_use' &&
        input.action !== 'verify' &&
        input.action !== 'resend' &&
        input.action !== 'change_email')
      return stop('unknown_action');
  }
  // 凭据过期判定：已发凭据须带哈希与发出时刻
  let credentialExpired = false;
  if (input.credentialIssuedAtEpochSeconds !== undefined) {
    if (typeof input.credentialHash !== 'string' ||
        !/^[0-9a-f]{64}$/.test(input.credentialHash))
      return stop('credential_hash_64hex_required');
    const issued = input.credentialIssuedAtEpochSeconds;
    if (!Number.isFinite(issued) || issued > now)
      return stop('credential_issued_at_invalid');
    credentialExpired =
      now - issued > policy.linkTtlHours * 3600;
    if (input.action === 'verify' && credentialExpired)
      return stop('verification_credential_expired_resend',
        { normalizedEmail: normalized, credentialExpired });
  }
  // 重发冷却与每日上限派生
  let resendAllowed = true;
  if (input.action === 'resend') {
    const sentToday = input.resendsToday ?? 0;
    if (!Number.isInteger(sentToday) || sentToday < 0)
      return stop('resends_today_non_negative_integer');
    if (sentToday >= policy.resendDailyCap)
      return stop('resend_daily_cap_reached',
        { normalizedEmail: normalized,
          resendDailyCap: policy.resendDailyCap });
    if (input.lastResendAtEpochSeconds !== undefined) {
      const last = input.lastResendAtEpochSeconds;
      if (!Number.isFinite(last) || last > now)
        return stop('last_resend_at_invalid');
      if (now - last < policy.resendCooldownSeconds)
        return stop('resend_cooldown_active',
          { normalizedEmail: normalized,
            retryAfterSeconds:
              policy.resendCooldownSeconds - (now - last) });
    }
  }
  // 换邮箱：新邮箱归一查重 + 旧确认/步进 + 复验前不切换
  let pendingEmail = null;
  if (input.action === 'change_email') {
    pendingEmail = normalizeEmail(input.newEmail);
    if (!pendingEmail) return stop('new_email_invalid');
    if (pendingEmail === normalized)
      return stop('new_email_same_as_current');
    if (taken.includes(pendingEmail))
      return stop('new_email_already_registered_one_account',
        { normalizedEmail: pendingEmail });
    const reauthAt = input.reauthAtEpochSeconds;
    const reauthOk = Number.isFinite(reauthAt) &&
      reauthAt <= now &&
      now - reauthAt <= policy.reauthWindowMinutes * 60;
    if (!input.oldEmailConfirmed && !reauthOk)
      return stop('email_change_requires_old_confirm_or_reauth',
        { normalizedEmail: normalized, pendingEmail });
  }
  return { ok: true, decision: 'allow',
    normalizedEmail: normalized, verified,
    pendingEmail, accountEmailUnchanged: true,
    credentialExpired, resendAllowed,
    linkTtlHours: policy.linkTtlHours,
    resendCooldownSeconds: policy.resendCooldownSeconds,
    resendDailyCap: policy.resendDailyCap,
    basicUseLocked: false, charge: 0,
    price: null, sellable: 0, emailDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateEmailVerificationPolicy,
  checkEmailVerification, normalizeEmail, VENUES, HIGH_RISK };
