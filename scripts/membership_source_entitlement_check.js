'use strict';
/** membership_source_entitlement_check.js — 会员数据源权益校验
 * （纯逻辑，图纸行:会员系统）
 * 与 quota（用量）/membership_addon（加量）/chart_data
 * （图表数据）分工：本件专管「哪一档能接哪些数据源」，
 * 防免费档被挡头条、入门超自选源数冒充、单买接口没付款
 * 就开通、深数据/转售越档、过期删用户自有源配置。
 * 口径（2026-12-23/24 定版，数字可配置不写死承诺）：
 *  - 免费：头条可见（永不付费墙），自选源 0；
 *  - 入门：自选 1 个数据源；中级：自有数据源（上限草案
 *    默认 5、宿主可配置 1–50，未定版）+ 数据接口单买；
 *  - 高级：深数据 API + 转售资格，接口仍按类单买；
 *  - 单买接口每件须 paymentConfirmed + orderId 才算数，
 *    预览/声明不算开通；过期回落免费，源配置暂停保留
 *    不删除，续费恢复；管理员超集同路；
 *  - 用户源钥匙只存用户层永不进总线；矩阵社交
 *    OFF_RESERVED 不随数据源解锁；入口个人中心，升级/
 *    单买去商店永不去市场；price=null、sellable=0、
 *    sourceAccessGranted=false；凭证字段递归拒绝不回显。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const ACCESS_KINDS = Object.freeze(['headlines',
  'self_chosen_source', 'own_source', 'purchased_interface',
  'deep_data_api', 'resale']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv', 'iban',
  'authorization', 'bearer'];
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
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, sourceAccessGranted: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateSourcePolicy(p = {}) {
  const errors = [];
  if (p.headlinesPaywalled)
    errors.push('headlines_free_every_tier_never_paywall');
  if (p.sourceKeyToBus || p.sourceKeyShared)
    errors.push('user_source_key_user_layer_only_never_bus');
  if (p.deleteSourcesOnExpiry)
    errors.push('expiry_pauses_sources_data_retained');
  if (p.grantWithoutPayment)
    errors.push('purchased_interface_needs_payment_confirmed');
  let mediumOwnCap = 5;
  if (p.mediumOwnCap !== undefined) {
    if (!Number.isInteger(p.mediumOwnCap) ||
        p.mediumOwnCap < 1 || p.mediumOwnCap > 50)
      errors.push('medium_own_cap_must_be_integer_1_50');
    else mediumOwnCap = p.mediumOwnCap;
  }
  let entrySelfChosenCap = 1;
  if (p.entrySelfChosenCap !== undefined) {
    if (!Number.isInteger(p.entrySelfChosenCap) ||
        p.entrySelfChosenCap < 0 || p.entrySelfChosenCap > 10)
      errors.push('entry_self_chosen_cap_must_be_integer_0_10');
    else entrySelfChosenCap = p.entrySelfChosenCap;
  }
  return { ok: errors.length === 0, errors, mediumOwnCap,
    mediumOwnCapIsDraft: p.mediumOwnCap === undefined,
    entrySelfChosenCap,
    entryCapIsDraft: p.entrySelfChosenCap === undefined };
}
function capsFor(tier, policy, isAdmin) {
  if (isAdmin) return { selfChosen: Infinity, own: Infinity,
    purchased: true, deep: true, resale: true };
  switch (tier) {
    case 'free': return { selfChosen: 0, own: 0,
      purchased: false, deep: false, resale: false };
    case 'entry': return {
      selfChosen: policy.entrySelfChosenCap, own: 0,
      purchased: false, deep: false, resale: false };
    case 'medium': return { selfChosen: Infinity,
      own: policy.mediumOwnCap, purchased: true,
      deep: false, resale: false };
    case 'advanced': return { selfChosen: Infinity,
      own: Infinity, purchased: true, deep: true,
      resale: true };
    default: return null;
  }
}
function idList(v, name) {
  if (v === undefined) return { ids: [] };
  if (!Array.isArray(v) ||
      v.some((x) => typeof x !== 'string' || !x.trim()))
    return { error: name + '_must_be_nonempty_string_ids' };
  if (new Set(v).size !== v.length)
    return { error: name + '_duplicate_ids' };
  return { ids: v };
}
function checkSourceEntitlement(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateSourcePolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_source_policy',
    { errors: policy.errors });
  if (!TIER_IDS.includes(input.tier) && !input.isAdmin)
    return stop('unknown_tier');
  if (input.venue !== undefined &&
      input.venue !== 'personal_center')
    return stop('source_entry_personal_center_only');
  // 过期付费回落免费判定，源配置保留暂停不删
  const expired = input.expired === true && !input.isAdmin;
  const effectiveTier = expired ? 'free' : input.tier;
  const caps = capsFor(effectiveTier, policy, input.isAdmin);
  const selfChosen = idList(input.selfChosenSourceIds,
    'self_chosen_sources');
  if (selfChosen.error) return stop(selfChosen.error);
  const own = idList(input.ownSourceIds, 'own_sources');
  if (own.error) return stop(own.error);
  const purchased = input.purchasedInterfaces === undefined
    ? [] : input.purchasedInterfaces;
  if (!Array.isArray(purchased))
    return stop('purchased_interfaces_must_be_array');
  const purchasedIds = [];
  for (const item of purchased) {
    if (!item || typeof item.id !== 'string' ||
        !item.id.trim())
      return stop('purchased_interface_id_required');
    if (purchasedIds.includes(item.id))
      return stop('purchased_interfaces_duplicate_ids');
    purchasedIds.push(item.id);
    if (item.paymentConfirmed !== true ||
        typeof item.orderId !== 'string' ||
        !item.orderId.trim())
      return stop('purchased_interface_needs_payment_and_order',
        { id: item.id });
  }
  const overlap = selfChosen.ids.filter((id) =>
    own.ids.includes(id) || purchasedIds.includes(id));
  if (overlap.length)
    return stop('source_counted_in_two_kinds',
      { ids: overlap });
  // 过期只暂停保留，不按免费 cap 判超（防逼删配置）
  if (!expired && selfChosen.ids.length > caps.selfChosen)
    return stop('self_chosen_sources_over_tier_cap',
      { cap: caps.selfChosen, derived: selfChosen.ids.length,
        upgradeVenue: 'shop' });
  if (!expired && own.ids.length > caps.own)
    return stop('own_sources_over_tier_cap',
      { cap: caps.own === Infinity ? null : caps.own,
        derived: own.ids.length, upgradeVenue: 'shop' });
  if (!expired && purchasedIds.length > 0 && !caps.purchased)
    return stop('purchased_interface_medium_tier_and_up',
      { upgradeVenue: 'shop' });
  if (!expired && input.wantsDeepDataApi && !caps.deep)
    return stop('deep_data_api_advanced_tier_only',
      { upgradeVenue: 'shop' });
  if (!expired && input.wantsResale && !caps.resale)
    return stop('resale_advanced_tier_only',
      { upgradeVenue: 'shop' });
  const activeCount = expired ? 0
    : selfChosen.ids.length + own.ids.length +
      purchasedIds.length;
  const pausedCount = expired
    ? selfChosen.ids.length + own.ids.length +
      purchasedIds.length : 0;
  if (input.declaredActiveCount !== undefined &&
      input.declaredActiveCount !== activeCount)
    return stop('declared_active_count_mismatch',
      { derived: activeCount });
  return { ok: true, decision: 'source_entitlement_computed',
    tier: input.isAdmin ? 'admin' : input.tier,
    effectiveTier: input.isAdmin ? 'admin' : effectiveTier,
    expired, headlines: true,
    selfChosenCount: selfChosen.ids.length,
    selfChosenCap: caps.selfChosen === Infinity
      ? null : caps.selfChosen,
    ownCount: own.ids.length,
    ownCap: caps.own === Infinity ? null : caps.own,
    mediumOwnCapIsDraft: policy.mediumOwnCapIsDraft,
    purchasedCount: purchasedIds.length,
    deepDataApi: caps.deep, resale: caps.resale,
    activeCount, pausedCount, sourcesRetained: true,
    venue: 'personal_center', upgradeVenue: 'shop',
    charge: 0, price: null, sellable: 0,
    sourceAccessGranted: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { ACCESS_KINDS, validateSourcePolicy,
  checkSourceEntitlement };
