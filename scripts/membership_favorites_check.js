'use strict';
/** membership_favorites_check.js — 会员收藏
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_profile_visibility（资料可见性）/
 * share（分享）/membership_data_retention（保留）/
 * personal_center（个人中心）分工：本件专管
 * 「本人收藏（驾驶舱⭐收藏记忆）增删——全档
 * 可收藏、默认私密、去重幂等、清空须明示」。
 * 铁律：
 *  - 收藏全档可用，免费/付费同规则，永不把
 *    基本收藏做成付费墙；管理员超集同路亲用；
 *  - 收藏默认私密，永不默认公开、永不售卖
 *    收藏数据，分享走 share 面另行明示；
 *  - 同一条目归一后去重，重复收藏幂等不
 *    重复计数；移除随时生效不需确认；
 *  - 批量清空不可逆，须本人明示确认；
 *  - 容量上限为草案默认、宿主可配置且须
 *    单调不减（高档不许比低档少），未定版
 *    不冒充承诺；超限诚实停报剩余名额，
 *    永不静默丢弃旧收藏腾位；
 *  - 入口收藏记忆/个人中心永不去市场，
 *    矩阵社交 OFF_RESERVED。纯逻辑不真落账。 */
const VENUES = Object.freeze(['favorites', 'personal_center']);
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced', 'admin']);
const ITEM_TYPES = Object.freeze(
  ['article', 'chart', 'data_source', 'product', 'note']);
const ACTIONS = Object.freeze(['add', 'remove', 'clear', 'list']);
// 草案默认（宿主可配置，未定版不冒充承诺）
const DEFAULT_CAPS = Object.freeze({
  free: 100, entry: 500, medium: 2000, advanced: 10000,
});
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
    favoritesDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateFavoritesPolicy(p = {}) {
  const errors = [];
  if (p.paywallForFavorites)
    errors.push('favorites_never_paywalled_all_tiers');
  if (p.sellFavoritesData)
    errors.push('favorites_data_never_sold');
  if (p.publicByDefault)
    errors.push('favorites_private_by_default');
  if (p.silentEvictOldest)
    errors.push('favorites_never_silently_evict_oldest');
  if (p.clearWithoutConfirm)
    errors.push('favorites_clear_needs_explicit_confirm');
  const caps = { ...DEFAULT_CAPS };
  if (p.caps !== undefined) {
    if (!p.caps || typeof p.caps !== 'object' ||
        Array.isArray(p.caps))
      errors.push('caps_must_be_object');
    else {
      for (const [k, v] of Object.entries(p.caps)) {
        if (!(k in DEFAULT_CAPS))
          errors.push('unknown_cap_tier:' + k);
        else if (!Number.isInteger(v) || v < 1 || v > 100000)
          errors.push('cap_out_of_config_range:' + k);
        else caps[k] = v;
      }
    }
  }
  const order = ['free', 'entry', 'medium', 'advanced'];
  for (let i = 1; i < order.length; i++)
    if (caps[order[i]] < caps[order[i - 1]])
      errors.push('caps_must_be_monotonic_non_decreasing');
  return { ok: errors.length === 0, errors, caps,
    configIsDraft: true,
    price: null, sellable: 0,
    favoritesDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function normalizeId(id) {
  return typeof id === 'string' ? id.trim() : '';
}
function checkFavorites(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateFavoritesPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (!VENUES.includes(input.venue))
    return stop('venue_must_be_favorites_or_personal_center');
  if (!TIERS.includes(input.tier))
    return stop('unknown_tier');
  if (typeof input.ownerId !== 'string' || !input.ownerId ||
      typeof input.requesterId !== 'string' ||
      !input.requesterId)
    return stop('owner_and_requester_required');
  if (input.requesterId !== input.ownerId)
    return stop('favorites_owner_only');
  const action = input.action === undefined
    ? 'list' : input.action;
  if (!ACTIONS.includes(action))
    return stop('unknown_action');
  const current = input.currentFavoriteIds === undefined
    ? [] : input.currentFavoriteIds;
  if (!Array.isArray(current) ||
      current.some((x) => !normalizeId(x)))
    return stop('current_favorites_must_be_nonempty_ids');
  const ids = current.map(normalizeId);
  if (new Set(ids).size !== ids.length)
    return stop('current_favorites_have_duplicates');
  // 管理员超集同路：容量按高级档草案
  const cap = policy.caps[
    input.tier === 'admin' ? 'advanced' : input.tier];
  const countBefore = ids.length;
  let countAfter = countBefore;
  let alreadyFavorited = false;
  let removed = false;
  if (action === 'add' || action === 'remove') {
    const item = input.item;
    if (!item || typeof item !== 'object' ||
        Array.isArray(item))
      return stop('item_required');
    const itemId = normalizeId(item.id);
    if (!itemId) return stop('item_id_required');
    if (!ITEM_TYPES.includes(item.type))
      return stop('unknown_item_type',
        { allowedTypes: [...ITEM_TYPES] });
    if (action === 'add') {
      if (ids.includes(itemId)) {
        alreadyFavorited = true; // 幂等，不重复计数
      } else if (countBefore >= cap) {
        return stop('favorites_cap_reached',
          { derived: { countBefore, cap, remaining: 0 } });
      } else countAfter = countBefore + 1;
    } else if (ids.includes(itemId)) {
      removed = true;
      countAfter = countBefore - 1;
    }
    // 移除不存在条目幂等放行，removed=false 明示
  } else if (action === 'clear') {
    if (countBefore > 0 && input.explicitConfirm !== true)
      return stop('clear_needs_explicit_confirm',
        { derived: { countBefore } });
    removed = countBefore > 0;
    countAfter = 0;
  }
  const derived = {
    countBefore, countAfter, cap,
    remaining: Math.max(0, cap - countAfter),
    usagePct: Math.round((countAfter * 1000) / cap) / 10,
    alreadyFavorited, removed,
  };
  if (input.declaredCountAfter !== undefined &&
      input.declaredCountAfter !== countAfter)
    return stop('declared_count_after_mismatch', { derived });
  return { ok: true, decision: 'allow', action,
    tier: input.tier, derived,
    visibility: 'private',
    configIsDraft: true, charge: 0,
    price: null, sellable: 0,
    favoritesDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateFavoritesPolicy, checkFavorites,
  VENUES, TIERS, ITEM_TYPES, ACTIONS, DEFAULT_CAPS };
