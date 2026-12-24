'use strict';
/** membership_search_history_check.js — 会员搜索历史
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_favorites（收藏）/
 * membership_data_retention（保留）/
 * membership_aggregate_consent（脱敏聚合同意）/
 * personal_center（个人中心）分工：本件专管
 * 「本人搜索历史记录/暂停/删除——全档可用、
 * 默认私密、暂停真不记、清空须明示」。
 * 铁律：
 *  - 搜索历史全档可用，免费/付费同规则，
 *    永不把查看/删除自己历史做成付费墙；
 *    管理员超集同路亲用、永不看他人历史；
 *  - 历史默认私密，永不默认公开、永不售卖
 *    历史数据、永不拿历史做广告定向，
 *    脱敏聚合走 aggregate_consent 另行同意；
 *  - 暂停记录须真不记：暂停期 record 明示
 *    recorded=false，不许表面暂停后台照记；
 *  - 删除单条随时不需确认；批量清空不可逆，
 *    须本人明示确认；
 *  - 容量上限为草案默认、宿主可配置且须
 *    单调不减，未定版不冒充承诺；超限淘汰
 *    最旧须派生点名 evictedCount，不许静默；
 *  - 入口个人中心/设置永不去市场，
 *    矩阵社交 OFF_RESERVED。纯逻辑不真落账。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced', 'admin']);
const ACTIONS = Object.freeze(
  ['record', 'delete_one', 'clear', 'list', 'pause', 'resume']);
// 草案默认（宿主可配置，未定版不冒充承诺）
const DEFAULT_CAPS = Object.freeze({
  free: 200, entry: 1000, medium: 5000, advanced: 20000,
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
    searchHistoryDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateSearchHistoryPolicy(p = {}) {
  const errors = [];
  if (p.paywallForHistory)
    errors.push('history_never_paywalled_all_tiers');
  if (p.sellHistoryData)
    errors.push('history_data_never_sold');
  if (p.publicByDefault)
    errors.push('history_private_by_default');
  if (p.adTargetingFromHistory)
    errors.push('history_never_for_ad_targeting');
  if (p.recordWhilePaused)
    errors.push('paused_must_truly_not_record');
  if (p.clearWithoutConfirm)
    errors.push('history_clear_needs_explicit_confirm');
  if (p.silentEvictOldest)
    errors.push('eviction_must_be_disclosed_not_silent');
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
    searchHistoryDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function normalizeQuery(q) {
  return typeof q === 'string'
    ? q.trim().replace(/\s+/g, ' ').toLowerCase() : '';
}
function checkSearchHistory(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateSearchHistoryPolicy(input.policy);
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
    return stop('search_history_owner_only');
  const action = input.action === undefined
    ? 'list' : input.action;
  if (!ACTIONS.includes(action))
    return stop('unknown_action');
  const paused = input.paused === true;
  const current = input.currentQueries === undefined
    ? [] : input.currentQueries;
  if (!Array.isArray(current) ||
      current.some((x) => !normalizeQuery(x)))
    return stop('current_history_must_be_nonempty_queries');
  const queries = current.map(normalizeQuery);
  const cap = policy.caps[
    input.tier === 'admin' ? 'advanced' : input.tier];
  const countBefore = queries.length;
  let countAfter = countBefore;
  let recorded = false;
  let removed = false;
  let evictedCount = 0;
  let duplicate = false;
  if (action === 'record') {
    const q = normalizeQuery(input.query);
    if (!q) return stop('query_required');
    if (paused) {
      recorded = false; // 暂停真不记，明示
    } else if (queries[queries.length - 1] === q) {
      duplicate = true; // 与最近一条相同，幂等不重复记
      recorded = false;
    } else {
      recorded = true;
      countAfter = countBefore + 1;
      if (countAfter > cap) {
        evictedCount = countAfter - cap;
        countAfter = cap;
      }
    }
  } else if (action === 'delete_one') {
    const q = normalizeQuery(input.query);
    if (!q) return stop('query_required');
    const hits = queries.filter((x) => x === q).length;
    removed = hits > 0;
    countAfter = countBefore - hits;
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
    recorded, removed, evictedCount, duplicate,
    pausedAfter: action === 'pause' ? true
      : action === 'resume' ? false : paused,
  };
  if (input.declaredCountAfter !== undefined &&
      input.declaredCountAfter !== countAfter)
    return stop('declared_count_after_mismatch', { derived });
  if (input.declaredEvictedCount !== undefined &&
      input.declaredEvictedCount !== evictedCount)
    return stop('declared_evicted_mismatch', { derived });
  return { ok: true, decision: 'allow', action,
    tier: input.tier, derived,
    visibility: 'private',
    configIsDraft: true, charge: 0,
    price: null, sellable: 0,
    searchHistoryDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateSearchHistoryPolicy,
  checkSearchHistory, VENUES, TIERS, ACTIONS, DEFAULT_CAPS };
