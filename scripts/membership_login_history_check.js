'use strict';
/** membership_login_history_check.js — 会员登录历史
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_audit_log（本人安全日志）/
 * membership_trusted_device（可信设备）/
 * membership_notification_preferences（通知偏好）/
 * membership_two_factor（第二因素）分工：本件专管
 * 「本人登录历史——成功/失败/被拦有没有如实呈现、
 * 新设备成功登录有没有提醒、原始 IP 与精确位置有
 * 没有被存下、管理员能不能看他人原始记录」。
 * 铁律：
 *  - 登录历史是基础安全，全档免费，免费/付费同规则；
 *    管理员超集同路亲用，只看本人，永不看他人原始
 *    登录记录；
 *  - 只存粗粒度：国家码 + IP 哈希，原始 IP、精确
 *    位置、凭证字段递归拒绝只报字段名不回显；
 *  - 失败/被拦记录永不隐藏（藏失败=藏攻击痕迹）；
 *    成功/失败/被拦/新设备数全派生复算，声明对不上
 *    即停回派生值；
 *  - 新设备成功登录未确认即须提醒本人，营销退订
 *    永不拦截此必需安全提醒；
 *  - 保留期草案默认 90 天、宿主可配置 30–730
 *    （未定版不冒充承诺）；过期条目派生点名待清理，
 *    永不静默删除、永不冒充当前记录；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED。纯逻辑不真落账不真提醒。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced', 'admin']);
const OUTCOMES = Object.freeze(['success', 'failure', 'blocked']);
const METHODS = Object.freeze(
  ['password', 'passkey', 'oauth', 'two_factor']);
const ACTIONS = Object.freeze(
  ['view', 'export', 'acknowledge_alert']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'ip', 'ipAddress', 'rawIp', 'latitude', 'longitude',
  'preciseLocation', 'gps', 'privateKey', 'seedPhrase',
  'sessionId', 'cookie'];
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
    charge: 0, price: null, sellable: 0,
    loginHistoryDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateLoginHistoryPolicy(p = {}) {
  const errors = [];
  if (p.paywallForLoginHistory)
    errors.push('login_history_never_paywalled_all_tiers');
  if (p.adminViewsOthersRaw)
    errors.push('admin_never_views_others_raw_login_history');
  if (p.sellLoginData)
    errors.push('login_data_never_sold');
  if (p.storeRawIp)
    errors.push('raw_ip_never_stored_hash_only');
  if (p.storePreciseLocation)
    errors.push('precise_location_never_stored_coarse_only');
  if (p.hideFailedLogins)
    errors.push('failed_logins_never_hidden');
  if (p.silentDeleteHistory)
    errors.push('login_history_never_silently_deleted');
  if (p.suppressNewDeviceAlert)
    errors.push('new_device_alert_essential_never_suppressed');
  let retentionDays = 90; // 草案默认
  if (p.retentionDays !== undefined) {
    if (!Number.isInteger(p.retentionDays) ||
        p.retentionDays < 30 || p.retentionDays > 730)
      errors.push('retention_days_integer_30_to_730');
    else retentionDays = p.retentionDays;
  }
  return { ok: errors.length === 0, errors, retentionDays,
    retentionIsDraft: true, price: null, sellable: 0,
    loginHistoryDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkLoginHistory(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateLoginHistoryPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (!VENUES.includes(input.venue))
    return stop('venue_must_be_personal_center_or_settings');
  if (!TIERS.includes(input.tier))
    return stop('unknown_tier');
  if (typeof input.ownerId !== 'string' || !input.ownerId ||
      typeof input.requesterId !== 'string' ||
      !input.requesterId)
    return stop('owner_and_requester_required');
  // 本人专属：管理员亦不看他人原始记录
  if (input.requesterId !== input.ownerId)
    return stop('login_history_owner_only_admin_included');
  const action = input.action ?? 'view';
  if (!ACTIONS.includes(action)) return stop('unknown_action');
  const now = input.nowEpochSeconds;
  if (!Number.isFinite(now)) return stop('now_required');
  const entries = input.entries ?? [];
  if (!Array.isArray(entries)) return stop('entries_must_be_array');
  const seenIds = new Set();
  const cutoff = now - policy.retentionDays * 86400;
  let success = 0, failure = 0, blocked = 0;
  let newDeviceSuccess = 0;
  const visibleIds = [], expiredIds = [], alertIds = [];
  const sorted = [...entries].sort(
    (a, b) => (b?.atEpochSeconds ?? 0) - (a?.atEpochSeconds ?? 0));
  for (const e of sorted) {
    if (!e || typeof e !== 'object')
      return stop('entry_must_be_object');
    if (typeof e.id !== 'string' || !e.id)
      return stop('entry_id_required');
    if (seenIds.has(e.id))
      return stop('duplicate_entry_id', { entryId: e.id });
    seenIds.add(e.id);
    if (!Number.isFinite(e.atEpochSeconds) ||
        e.atEpochSeconds > now)
      return stop('entry_time_invalid', { entryId: e.id });
    if (!OUTCOMES.includes(e.outcome))
      return stop('unknown_outcome', { entryId: e.id });
    if (!METHODS.includes(e.method))
      return stop('unknown_method', { entryId: e.id });
    if (typeof e.deviceKnown !== 'boolean')
      return stop('device_known_boolean_required',
        { entryId: e.id });
    if (typeof e.ipHash !== 'string' ||
        !/^[0-9a-f]{64}$/.test(e.ipHash))
      return stop('ip_hash_64hex_required', { entryId: e.id });
    if (e.countryCode !== undefined &&
        (typeof e.countryCode !== 'string' ||
         !/^[A-Z]{2}$/.test(e.countryCode)))
      return stop('country_code_coarse_two_letters',
        { entryId: e.id });
    if (e.outcome === 'success') success += 1;
    else if (e.outcome === 'failure') failure += 1;
    else blocked += 1;
    const isNewDeviceSuccess =
      e.outcome === 'success' && e.deviceKnown === false;
    if (isNewDeviceSuccess) {
      newDeviceSuccess += 1;
      if (e.acknowledged !== true) alertIds.push(e.id);
    }
    if (e.atEpochSeconds < cutoff) expiredIds.push(e.id);
    else visibleIds.push(e.id);
  }
  const derived = { total: entries.length, success, failure,
    blocked, newDeviceSuccess,
    visible: visibleIds.length, expired: expiredIds.length };
  for (const [key, declared] of [
    ['total', input.declaredTotal],
    ['success', input.declaredSuccess],
    ['failure', input.declaredFailure],
    ['blocked', input.declaredBlocked],
    ['newDeviceSuccess', input.declaredNewDeviceSuccess],
  ]) {
    if (declared !== undefined && declared !== derived[key])
      return stop('declared_count_mismatch', { derived });
  }
  // 必需安全提醒：营销退订永不拦截
  const needsAlert = alertIds.length > 0;
  return { ok: true, decision: 'allow', action,
    tier: input.tier, derived, visibleIds, expiredIds,
    alertIds, needsAlert,
    alertSuppressedByMarketingOptOut: false,
    retentionDays: policy.retentionDays,
    retentionIsDraft: true, charge: 0,
    price: null, sellable: 0, loginHistoryDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateLoginHistoryPolicy,
  checkLoginHistory, VENUES, TIERS, OUTCOMES, METHODS };
