'use strict';
/** membership_trusted_device_check.js — 会员可信设备
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_concurrent_session（同时在线上限）/
 * membership_two_factor（第二因素方法）/membership_audit_log
 * （本人安全日志）分工：本件专管「本人哪些设备被信任、
 * 信任有没有过期、撤销有没有真生效」，防未验证设备冒充
 * 可信、信任永不过期、满额静默踢掉旧设备、撤销他人
 * 设备、设备指纹明文入册、拿安全当付费墙。
 * 铁律：
 *  - 基础安全全档免费：免费档与付费档同规则，管理员
 *    超集同路亲用、永不绕过；
 *  - 只有已验证、指纹哈希登记、未撤销、未过期的设备
 *    算可信；信任期草案默认 30 天、宿主可配置 1–90，
 *    可信上限草案默认 5 台、宿主可配置 1–20（未定版
 *    不冒充承诺），满额须先撤销一台、永不静默踢旧；
 *  - 新设备永不静默信任：须先验证并通知本人；未信任
 *    永不锁基础使用，只走验证；
 *  - 撤销只许本人设备；撤销其他全部须保留当前设备，
 *    撤销数全派生复算；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED，凭证/指纹明文字段递归拒绝只报
 *    字段名不回显。纯逻辑不真信任不真撤销。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const ACTIONS = Object.freeze([
  'trust_device', 'revoke_device', 'revoke_others',
  'untrusted_login',
]);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'deviceToken', 'sessionToken', 'cookie', 'fingerprint',
  'fingerprintPlain', 'deviceFingerprintRaw', 'privateKey'];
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
    trustedCount: 0, basicUseLocked: false, charge: 0,
    price: null, sellable: 0, trustedDeviceDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateTrustedDevicePolicy(p = {}) {
  const errors = [];
  if (p.paywallForTrustedDevice)
    errors.push('trusted_device_never_paywalled_all_tiers');
  if (p.adminBypass)
    errors.push('admin_superset_same_path_never_bypass');
  if (p.trustWithoutVerification)
    errors.push('trust_requires_verification');
  if (p.plaintextFingerprint)
    errors.push('fingerprint_hashed_only');
  if (p.lockBasicUseWhenUntrusted)
    errors.push('basic_use_never_locked_by_trust');
  if (p.silentEvictOldestWhenFull)
    errors.push('never_silently_evict_oldest_device');
  if (p.silentTrustExtension)
    errors.push('trust_never_silently_extended');
  let trustDurationDays = 30; // 草案默认
  if (p.trustDurationDays !== undefined) {
    if (!Number.isInteger(p.trustDurationDays) ||
        p.trustDurationDays < 1 || p.trustDurationDays > 90)
      errors.push('trust_duration_integer_1_to_90');
    else trustDurationDays = p.trustDurationDays;
  }
  let maxTrustedDevices = 5; // 草案默认
  if (p.maxTrustedDevices !== undefined) {
    if (!Number.isInteger(p.maxTrustedDevices) ||
        p.maxTrustedDevices < 1 || p.maxTrustedDevices > 20)
      errors.push('max_trusted_integer_1_to_20');
    else maxTrustedDevices = p.maxTrustedDevices;
  }
  return { ok: errors.length === 0, errors,
    trustDurationDays, maxTrustedDevices,
    trustDurationIsDraft: p.trustDurationDays === undefined,
    maxTrustedIsDraft: p.maxTrustedDevices === undefined };
}
function checkTrustedDevice(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateTrustedDevicePolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_trusted_device_policy',
    { errors: policy.errors });
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('trusted_device_entry_personal_center_or_settings');
  if (!Array.isArray(input.devices))
    return stop('devices_array_required');
  const ids = new Set();
  const trusted = [];
  const excluded = [];
  let currentCount = 0;
  for (const d of input.devices) {
    if (!d || typeof d.id !== 'string' || d.id.length === 0)
      return stop('device_id_required');
    if (ids.has(d.id)) return stop('duplicate_device',
      { device: d.id });
    ids.add(d.id);
    if (typeof d.verified !== 'boolean' ||
        typeof d.fingerprintHashed !== 'boolean')
      return stop('verified_and_hashed_boolean_required',
        { device: d.id });
    if (!Number.isFinite(d.trustedAgeDays) ||
        d.trustedAgeDays < 0)
      return stop('trusted_age_days_required',
        { device: d.id });
    if (d.current === true) currentCount += 1;
    if (d.revoked === true) excluded.push(
      { id: d.id, why: 'revoked' });
    else if (!d.verified) excluded.push(
      { id: d.id, why: 'not_verified' });
    else if (!d.fingerprintHashed) excluded.push(
      { id: d.id, why: 'fingerprint_not_hashed' });
    else if (d.trustedAgeDays > policy.trustDurationDays)
      excluded.push({ id: d.id, why: 'trust_expired' });
    else trusted.push(d);
  }
  if (currentCount > 1)
    return stop('at_most_one_current_device');
  if (input.declaredTrustedCount !== undefined &&
      input.declaredTrustedCount !== trusted.length)
    return stop('declared_trusted_mismatch',
      { derived: trusted.length });
  let decision;
  let notificationRequired = false;
  let revokedCount = 0;
  if (input.action !== undefined) {
    if (!ACTIONS.includes(input.action))
      return stop('unknown_trusted_device_action');
    if (input.action === 'trust_device') {
      const c = input.candidate || {};
      if (c.verified !== true)
        return stop('trust_requires_verification');
      if (c.fingerprintHashed !== true)
        return stop('fingerprint_hashed_only');
      if (typeof c.id !== 'string' || ids.has(c.id))
        return stop('candidate_id_new_required');
      if (trusted.length >= policy.maxTrustedDevices)
        decision = 'at_limit_revoke_one_first';
      else {
        decision = 'trust_allowed_after_verification';
        notificationRequired = true;
      }
    } else if (input.action === 'revoke_device') {
      const target = input.devices.find(
        (d) => d.id === input.targetDeviceId);
      if (!target) return stop('target_device_not_found');
      if (target.ownerSelf !== true)
        return stop('revoke_own_device_only');
      revokedCount = target.revoked === true ? 0 : 1;
      decision = revokedCount > 0
        ? 'revoke_allowed' : 'already_revoked';
    } else if (input.action === 'revoke_others') {
      if (currentCount !== 1)
        return stop('current_device_required');
      revokedCount = input.devices.filter(
        (d) => d.current !== true && d.revoked !== true).length;
      decision = 'revoke_others_keep_current';
    } else {
      decision = 'untrusted_verify_and_notify';
      notificationRequired = true;
    }
  } else if (trusted.length > policy.maxTrustedDevices) {
    decision = 'over_trusted_limit_review';
  } else if (excluded.some((e) => e.why === 'trust_expired')) {
    decision = 'some_trust_expired_reverify';
  } else {
    decision = trusted.length > 0
      ? 'trusted_devices_registered' : 'no_trusted_device';
  }
  return { ok: true, decision,
    trustedCount: trusted.length,
    trustedIds: trusted.map((d) => d.id),
    excluded, revokedCount, notificationRequired,
    trustDurationDays: policy.trustDurationDays,
    trustDurationIsDraft: policy.trustDurationIsDraft,
    maxTrustedDevices: policy.maxTrustedDevices,
    maxTrustedIsDraft: policy.maxTrustedIsDraft,
    basicUseLocked: false, adminBypass: false,
    venue: input.venue || 'personal_center',
    charge: 0, price: null, sellable: 0,
    trustedDeviceDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = {
  validateTrustedDevicePolicy, checkTrustedDevice };
