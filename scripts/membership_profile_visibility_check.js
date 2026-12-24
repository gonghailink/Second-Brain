'use strict';
/** membership_profile_visibility_check.js — 会员资料可见性
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_username（用户名唯一）/
 * membership_aggregate_consent（脱敏聚合同意）/
 * membership_data_retention（数据保留）/
 * personal_center（个人中心）分工：本件专管
 * 「本人资料逐字段可见范围——默认私密、放宽须
 * 明示确认、收窄随时、敏感字段永不公开」。
 * 铁律：
 *  - 隐私全档免费，免费/付费同规则，隐私永不
 *    做付费墙；管理员超集同路亲用；
 *  - 默认全部私密、默认不可被搜索发现，永不
 *    强制公开、永不静默放宽可见范围；
 *  - 放宽（私密→会员→公开/开启可发现）必须
 *    本人明示确认，收窄随时生效不需确认；
 *  - 邮箱/手机/存储量/余额/登录记录等敏感字段
 *    永不进入可见字段，任何档位都不公开；
 *  - 档位徽章可隐藏，永不强制展示付费身份；
 *    资料数据永不售卖；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED。纯逻辑不真落账不真渲染。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced', 'admin']);
const FIELDS = Object.freeze([
  'username', 'displayName', 'avatar', 'bio',
  'country', 'tierBadge', 'developerProducts',
  'joinedDate',
]);
const NEVER_VISIBLE = Object.freeze([
  'email', 'phone', 'storageUsage', 'balance',
  'loginHistory', 'apiKeyStatus', 'billingHistory',
]);
const LEVELS = Object.freeze(
  { private: 0, members: 1, public: 2 });
// 草案默认（宿主可配置，未定版不冒充承诺）
const DEFAULTS = Object.freeze({ bioMaxLength: 160 });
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
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason,
    charge: 0, price: null, sellable: 0,
    profileVisibilityDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateVisibilityPolicy(p = {}) {
  const errors = [];
  if (p.paywallForPrivacy)
    errors.push('privacy_never_paywalled_all_tiers');
  if (p.sellProfileData)
    errors.push('profile_data_never_sold');
  if (p.forcePublicProfile)
    errors.push('profile_never_forced_public');
  if (p.silentWidening)
    errors.push('visibility_never_silently_widened');
  if (p.sensitiveFieldsPublic)
    errors.push('sensitive_fields_never_visible');
  if (p.forceTierBadge)
    errors.push('tier_badge_never_forced_shown');
  if (p.discoverableByDefault)
    errors.push('discoverable_never_on_by_default');
  const cfg = { ...DEFAULTS };
  if (p.bioMaxLength !== undefined) {
    if (!Number.isInteger(p.bioMaxLength) ||
        p.bioMaxLength < 0 || p.bioMaxLength > 500)
      errors.push('bio_max_length_out_of_config_range');
    else cfg.bioMaxLength = p.bioMaxLength;
  }
  return { ok: errors.length === 0, errors, cfg,
    configIsDraft: true,
    price: null, sellable: 0,
    profileVisibilityDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function readLevels(obj, label) {
  // 返回 {levels} 或 {error}
  const levels = {};
  for (const f of FIELDS) levels[f] = 'private';
  if (obj === undefined) return { levels };
  if (!obj || typeof obj !== 'object' || Array.isArray(obj))
    return { error: label + '_must_be_object' };
  for (const [k, v] of Object.entries(obj)) {
    if (NEVER_VISIBLE.includes(k))
      return { error: 'sensitive_field_never_visible',
        field: k };
    if (!FIELDS.includes(k))
      return { error: 'unknown_profile_field', field: k };
    if (!(v in LEVELS))
      return { error: 'unknown_visibility_level', field: k };
    levels[k] = v;
  }
  return { levels };
}
function checkProfileVisibility(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateVisibilityPolicy(input.policy);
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
    return stop('profile_visibility_owner_only');
  const cur = readLevels(input.current, 'current');
  if (cur.error) return stop(cur.error, { field: cur.field });
  const req = readLevels(input.requested, 'requested');
  if (req.error) return stop(req.error, { field: req.field });
  // 未请求的字段保持现状，不静默重置也不静默放宽
  const effective = { ...cur.levels };
  if (input.requested) {
    for (const k of Object.keys(input.requested))
      effective[k] = req.levels[k];
  }
  const discoverableNow = input.currentDiscoverable === true;
  const discoverable = input.requestedDiscoverable === undefined
    ? discoverableNow : input.requestedDiscoverable;
  if (typeof discoverable !== 'boolean')
    return stop('discoverable_must_be_boolean');
  // 可发现须用户名至少会员可见，否则自相矛盾
  if (discoverable && effective.username === 'private')
    return stop('discoverable_requires_username_visible');
  // 放宽派生：任一字段等级上升或开启可发现
  const widened = FIELDS.filter(
    (f) => LEVELS[effective[f]] > LEVELS[cur.levels[f]]);
  const discoverableWidened = discoverable && !discoverableNow;
  if ((widened.length > 0 || discoverableWidened) &&
      input.explicitConfirm !== true)
    return stop('widening_requires_explicit_confirm',
      { widened, discoverableWidened });
  let bio = null;
  if (input.bioText !== undefined) {
    if (typeof input.bioText !== 'string')
      return stop('bio_must_be_text');
    bio = input.bioText.trim();
    if ([...bio].length > policy.cfg.bioMaxLength)
      return stop('bio_too_long',
        { bioMaxLength: policy.cfg.bioMaxLength });
  }
  const derived = {
    publicCount: FIELDS.filter(
      (f) => effective[f] === 'public').length,
    membersCount: FIELDS.filter(
      (f) => effective[f] === 'members').length,
    privateCount: FIELDS.filter(
      (f) => effective[f] === 'private').length,
    widenedCount: widened.length,
  };
  if (input.declaredPublicCount !== undefined &&
      input.declaredPublicCount !== derived.publicCount)
    return stop('declared_count_mismatch', { derived });
  return { ok: true, decision: 'allow', tier: input.tier,
    effective, discoverable, bio,
    sensitiveFieldsVisible: [],
    derived, configIsDraft: true, charge: 0,
    price: null, sellable: 0,
    profileVisibilityDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateVisibilityPolicy,
  checkProfileVisibility, VENUES, TIERS, FIELDS,
  NEVER_VISIBLE, LEVELS, DEFAULTS };
