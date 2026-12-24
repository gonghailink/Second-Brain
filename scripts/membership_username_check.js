'use strict';
/** membership_username_check.js — 会员用户名/显示名
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 account_center（账号中心入口）/
 * membership_email_verification（一邮箱一账号）/
 * membership_language（界面语言）/
 * personal_center（个人中心）分工：本件专管
 * 「本人用户名唯一归一、防冒充保留名、改名冷却、
 * 显示名与用户名分离」。
 * 铁律：
 *  - 用户名/显示名全档免费，免费/付费同规则；
 *    管理员超集同路亲用、永不冒用他人名；
 *  - 用户名归一后全站唯一（大小写不敏感），
 *    已占用永不重复发放、永不静默改名；
 *  - 保留名（admin/system/nexus 等）永不发放，
 *    防冒充官方/管理员；
 *  - 显示名可重名、与用户名分离，永不拿显示名
 *    冒充唯一身份、永不卖用户名；
 *  - 改名有冷却（草案宿主可配置），旧名保留期
 *    内永不发给他人，防冒充接管；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED。纯逻辑不真落账不真改名。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced', 'admin']);
// 草案默认（宿主可配置，未定版不冒充承诺）
const DEFAULTS = Object.freeze({
  minLength: 3, maxLength: 20,
  changeCooldownDays: 30, oldNameHoldDays: 90,
  displayNameMaxLength: 40,
});
const RESERVED = Object.freeze([
  'admin', 'administrator', 'system', 'nexus',
  'nexusprime', 'official', 'support', 'help',
  'moderator', 'root', 'brain', 'deeprhys',
]);
const USERNAME_RE = /^[a-z0-9][a-z0-9._]*[a-z0-9]$|^[a-z0-9]{3}$/;
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'privateKey', 'seedPhrase', 'cookie', 'sessionId'];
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
function normalize(name) {
  return typeof name === 'string'
    ? name.trim().toLowerCase() : null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason,
    charge: 0, price: null, sellable: 0,
    usernameDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function intIn(v, lo, hi) {
  return Number.isInteger(v) && v >= lo && v <= hi;
}
function validateUsernamePolicy(p = {}) {
  const errors = [];
  if (p.paywallForUsername)
    errors.push('username_never_paywalled_all_tiers');
  if (p.sellUsernames)
    errors.push('usernames_never_sold');
  if (p.allowReservedNames)
    errors.push('reserved_names_never_issued');
  if (p.caseSensitiveUniqueness)
    errors.push('uniqueness_never_case_sensitive');
  if (p.silentRename)
    errors.push('username_never_silently_renamed');
  if (p.displayNameAsIdentity)
    errors.push('display_name_never_unique_identity');
  if (p.releaseOldNameImmediately)
    errors.push('old_name_never_released_immediately');
  const cfg = { ...DEFAULTS };
  const ranges = {
    minLength: [1, 10], maxLength: [3, 50],
    changeCooldownDays: [0, 365],
    oldNameHoldDays: [0, 730],
    displayNameMaxLength: [1, 100],
  };
  for (const [key, [lo, hi]] of Object.entries(ranges)) {
    if (p[key] !== undefined) {
      if (!intIn(p[key], lo, hi))
        errors.push(key + '_out_of_config_range');
      else cfg[key] = p[key];
    }
  }
  if (cfg.maxLength < cfg.minLength)
    errors.push('max_length_below_min_length');
  let extraReserved = [];
  if (p.extraReserved !== undefined) {
    if (!Array.isArray(p.extraReserved) ||
        p.extraReserved.some(
          (n) => typeof n !== 'string' || !normalize(n)))
      errors.push('extra_reserved_must_be_names');
    else extraReserved = p.extraReserved.map(normalize);
  }
  return { ok: errors.length === 0, errors, cfg,
    reserved: [...RESERVED, ...extraReserved],
    configIsDraft: true,
    price: null, sellable: 0, usernameDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkUsername(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateUsernamePolicy(input.policy);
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
  if (input.requesterId !== input.ownerId)
    return stop('username_owner_only');
  const cfg = policy.cfg;
  const requested = normalize(input.requestedUsername);
  if (!requested)
    return stop('requested_username_required');
  // 派生归一复算：自报归一键对不上即停
  if (input.declaredNormalized !== undefined &&
      input.declaredNormalized !== requested)
    return stop('declared_normalized_mismatch',
      { derivedNormalized: requested });
  if (requested.length < cfg.minLength ||
      requested.length > cfg.maxLength)
    return stop('username_length_out_of_range',
      { minLength: cfg.minLength, maxLength: cfg.maxLength });
  if (!USERNAME_RE.test(requested) ||
      requested.includes('..') ||
      requested.includes('__') ||
      requested.includes('._') ||
      requested.includes('_.'))
    return stop('username_charset_invalid');
  if (policy.reserved.includes(requested))
    return stop('reserved_name_never_issued');
  // 占用派生：归一后比对，本人现名除外
  const taken = input.takenUsernames ?? [];
  if (!Array.isArray(taken) ||
      taken.some((n) => typeof n !== 'string'))
    return stop('taken_usernames_must_be_names');
  const current = normalize(input.currentUsername);
  const takenNorm = taken.map(normalize);
  const isOwnCurrent = current !== null &&
    requested === current;
  if (!isOwnCurrent && takenNorm.includes(requested))
    return stop('username_already_taken');
  // 改名冷却：有现名且换新名才计
  let cooldownRemainingDays = 0;
  if (current && !isOwnCurrent) {
    const since = input.daysSinceLastChange;
    if (since !== undefined &&
        (!Number.isInteger(since) || since < 0))
      return stop('days_since_last_change_invalid');
    const elapsed = since ?? cfg.changeCooldownDays;
    cooldownRemainingDays =
      Math.max(0, cfg.changeCooldownDays - elapsed);
    if (cooldownRemainingDays > 0)
      return stop('username_change_cooldown',
        { cooldownRemainingDays });
  }
  // 显示名分离：可重名，只限长度与非空
  let displayName = null;
  if (input.displayName !== undefined) {
    if (typeof input.displayName !== 'string' ||
        !input.displayName.trim())
      return stop('display_name_must_be_text');
    displayName = input.displayName.trim();
    if ([...displayName].length > cfg.displayNameMaxLength)
      return stop('display_name_too_long',
        { displayNameMaxLength: cfg.displayNameMaxLength });
  }
  const derived = {
    normalized: requested,
    takenCount: takenNorm.length,
    isRename: Boolean(current && !isOwnCurrent),
  };
  if (input.declaredTakenCount !== undefined &&
      input.declaredTakenCount !== derived.takenCount)
    return stop('declared_count_mismatch', { derived });
  return { ok: true, decision: 'allow', tier: input.tier,
    username: requested, displayName,
    displayNameUnique: false,
    oldName: derived.isRename ? current : null,
    oldNameHoldDays: derived.isRename
      ? cfg.oldNameHoldDays : 0,
    cooldownRemainingDays: 0,
    derived, configIsDraft: true, charge: 0,
    price: null, sellable: 0, usernameDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateUsernamePolicy, checkUsername,
  normalize, VENUES, TIERS, DEFAULTS, RESERVED };
