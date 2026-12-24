'use strict';
/** membership_concurrent_session_check.js — 会员并发登录
 * 会话校验（纯逻辑，图纸行:会员系统）
 * 与 activation（万物智联设备数）/download（下载并发）/
 * seat_allocation（团队席位）/addon（加买容量）分工：
 * 本件专管「同一账号同时能有几台设备登录」的档位判定，
 * 防免费档被压到登不进去、防超限静默踢人、防安全/申诉
 * 入口被会话上限堵死。
 * 铁律：
 *  - 会话上限表宿主下发、须全档齐、单调不减、有界
 *    （草案默认 free1/entry2/medium3/advanced5，宿主可
 *    配置，未定版不冒充承诺），免费档恒 >=1 永不为零；
 *  - 在线设备数派生复算：按 activeSessions 的唯一
 *    deviceId 计数，声明数/声明上限对不上判错给派生值；
 *    同设备重复登录幂等 already_active 不重复占位，
 *    同 sessionId 换设备判错；
 *  - 超限永不静默踢最旧会话：停下让用户自己选撤销
 *    哪台或去商店升档，数据不丢；会话位不在本件出售，
 *    加购走 addon/商店，永不去市场；
 *  - essential 入口（安全设置/账号恢复/申诉）永不被
 *    会话上限堵：超限、被封账号照样可进，但只限
 *    essential 范围不解锁完整功能、不占会话位；
 *  - 付费期已失效（membershipActive=false）按免费档
 *    上限判定新登录，不追溯杀掉已有会话；
 *  - 管理员超集走内部通道不按档位限；矩阵社交
 *    OFF_RESERVED 不因登录解锁；price=null、sellable=0、
 *    charge=0；凭证字段递归拒绝只报字段名。
 * 本件只判定不落库不真登录不真踢人。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const DEFAULT_LIMITS = Object.freeze(
  { free: 1, entry: 2, medium: 3, advanced: 5 });
const MAX_LIMIT = 20;
const ESSENTIAL_PURPOSES = ['security', 'recovery', 'appeal'];
const PURPOSES = ['full', ...ESSENTIAL_PURPOSES];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization',
  'bearer', 'sessionToken', 'cookie'];

function findCredential(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const hit = findCredential(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, destination: 'shop',
    sessionGranted: false, silentKick: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function limitTable(overrides) {
  const table = { ...DEFAULT_LIMITS, ...(overrides || {}) };
  let prev = 0;
  for (const id of TIER_IDS) {
    const v = table[id];
    if (!Number.isInteger(v) || v < 1 || v > MAX_LIMIT) return null;
    if (v < prev) return null;
    prev = v;
  }
  return table;
}
function validateSessionPolicy(p = {}) {
  const errors = [];
  if (p.silentKickOldest) errors.push('silent_kick_never_allowed');
  if (p.zeroFreeSessions) errors.push('free_tier_keeps_one_session');
  if (p.essentialCountsTowardLimit)
    errors.push('essential_never_blocked_by_session_limit');
  if (p.sellSessionSlotHere)
    errors.push('extra_session_via_addon_shop_not_here');
  const limits = limitTable(p.limits);
  if (!limits) errors.push('limits_must_be_bounded_monotonic_min_one');
  return { ok: errors.length === 0, errors, limits,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipConcurrentSession(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateSessionPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('session_upgrade_only_in_shop_never_market');
  if (!isId(input.accountId) || !isId(input.deviceId) ||
      !isId(input.sessionId))
    return stop('account_device_and_session_id_required');
  if (!TIER_IDS.includes(input.tier)) return stop('unknown_tier');
  const purpose = input.purpose === undefined ? 'full' : input.purpose;
  if (!PURPOSES.includes(purpose)) return stop('unknown_purpose');
  if (input.isAdmin)
    return stop('admin_superset_uses_internal_channel');
  const essential = ESSENTIAL_PURPOSES.includes(purpose);
  if (input.accountBanned && !essential)
    return stop('banned_account_use_appeal_or_security_first');
  const sessions = input.activeSessions === undefined
    ? [] : input.activeSessions;
  if (!Array.isArray(sessions)) return stop('active_sessions_must_be_list');
  const seenSessions = new Set();
  const devices = new Set();
  for (const s of sessions) {
    if (!s || !isId(s.sessionId) || !isId(s.deviceId))
      return stop('active_session_entry_needs_ids');
    if (seenSessions.has(s.sessionId))
      return stop('duplicate_active_session_id');
    seenSessions.add(s.sessionId);
    devices.add(s.deviceId);
    if (s.sessionId === input.sessionId &&
        s.deviceId !== input.deviceId)
      return stop('session_id_reused_on_different_device');
  }
  const derivedActiveDevices = devices.size;
  if (input.declaredActiveDevices !== undefined &&
      input.declaredActiveDevices !== derivedActiveDevices)
    return stop('declared_active_devices_mismatch',
      { derivedActiveDevices });
  const effectiveTier = (input.tier !== 'free' &&
      input.membershipActive === false) ? 'free' : input.tier;
  const derivedLimit = pol.limits[effectiveTier];
  if (input.declaredLimit !== undefined &&
      input.declaredLimit !== derivedLimit)
    return stop('declared_limit_mismatch', { derivedLimit });
  if (essential) {
    return { ok: true, decision: 'ready_essential_only', charge: 0,
      price: null, sellable: 0, destination: 'shop',
      sessionGranted: false, silentKick: false, essential: true,
      essentialOnly: true, countsTowardLimit: false,
      effectiveTier, derivedLimit, derivedActiveDevices,
      matrixSocial: 'OFF_RESERVED' };
  }
  if (devices.has(input.deviceId)) {
    return { ok: true, decision: 'already_active', charge: 0,
      price: null, sellable: 0, destination: 'shop',
      sessionGranted: false, silentKick: false, essential: false,
      effectiveTier, derivedLimit, derivedActiveDevices,
      matrixSocial: 'OFF_RESERVED' };
  }
  if (derivedActiveDevices >= derivedLimit) {
    return stop('session_limit_reached', {
      effectiveTier, derivedLimit, derivedActiveDevices,
      nextStep: 'choose_session_to_revoke_or_upgrade_in_shop' });
  }
  return { ok: true, decision: 'ready_to_start', charge: 0,
    price: null, sellable: 0, destination: 'shop',
    sessionGranted: false, silentKick: false, essential: false,
    effectiveTier, derivedLimit, derivedActiveDevices,
    remainingAfter: derivedLimit - derivedActiveDevices - 1,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipConcurrentSession,
  validateSessionPolicy, DEFAULT_LIMITS, ESSENTIAL_PURPOSES,
  PURPOSES };
