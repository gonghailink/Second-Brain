'use strict';
/** membership_carryover_check.js — 会员未用配额结转校验
 * （纯逻辑，图纸行:会员系统）
 * 与 quota（超没超）/membership_overage（超额收费同意）/
 * membership_addon（单买加量）/membership_credit（抵扣金）
 * 分工：本件专管「本周期没用完的消耗型配额结转下周期」，
 * 防付费配额静默清零、结转无限滚存、结转变现金/可转让。
 * 铁律：
 *  - 消耗先扣结转入（FIFO），结转入永不二次结转，
 *    无限滚存拒绝；结转上限草案默认下周期配额 50%、
 *    宿主可配置 0–100%（未定版不冒充承诺）；
 *  - 未用/结转出/下周期可用全派生复算，声明对不上即停；
 *  - 结转不下部分（作废量）必须 essential 通知，策略层
 *    静默清零/藏作废通知/免费档排除全拒；
 *  - 结转永不折现/抵扣金/转让/卖市场，charge=0；
 *  - 结转有效期草案默认 1 周期、宿主可配置 1–3 周期；
 *  - 入口个人中心，升级去商店永不去市场；矩阵社交
 *    OFF_RESERVED 不解锁；price=null、sellable=0、
 *    carryoverApplied=false；凭证字段递归拒绝不回显。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const KINDS = Object.freeze(['data_calls', 'compute_units',
  'exports', 'deep_queries']);
const VENUES = Object.freeze(['personal_center']);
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
    price: null, sellable: 0, carryoverApplied: false,
    cashValue: 0, transferable: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isNonNegInt(v) {
  return Number.isInteger(v) && v >= 0;
}
function validateCarryoverPolicy(p = {}) {
  const errors = [];
  if (p.silentForfeit || p.hideForfeitNotice)
    errors.push('forfeit_always_notified_essential');
  if (p.infiniteRollover)
    errors.push('carryover_never_rolls_forever');
  if (p.convertToCash || p.convertToCredit || p.transferable ||
      p.sellOnMarket)
    errors.push('carryover_never_cash_credit_or_transfer');
  if (p.freeTierExcluded)
    errors.push('carryover_same_rules_every_tier');
  let capPct = 50;
  if (p.capPct !== undefined) {
    if (!Number.isInteger(p.capPct) || p.capPct < 0 ||
        p.capPct > 100)
      errors.push('cap_pct_must_be_integer_0_100');
    else capPct = p.capPct;
  }
  let expiryCycles = 1;
  if (p.expiryCycles !== undefined) {
    if (!Number.isInteger(p.expiryCycles) ||
        p.expiryCycles < 1 || p.expiryCycles > 3)
      errors.push('expiry_cycles_must_be_integer_1_3');
    else expiryCycles = p.expiryCycles;
  }
  return { ok: errors.length === 0, errors, capPct,
    expiryCycles, capIsDraft: p.capPct === undefined,
    expiryIsDraft: p.expiryCycles === undefined };
}
function checkCarryover(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateCarryoverPolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_carryover_policy',
    { errors: policy.errors });
  if (!TIER_IDS.includes(input.tier) && !input.isAdmin)
    return stop('unknown_tier');
  if (!KINDS.includes(input.kind))
    return stop('unknown_carryover_kind');
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('carryover_entry_personal_center_only');
  const quota = input.quota;
  const carryIn = input.carryIn === undefined ? 0
    : input.carryIn;
  const used = input.used;
  const nextQuota = input.nextQuota === undefined ? quota
    : input.nextQuota;
  for (const [name, v] of [['quota', quota],
      ['carryIn', carryIn], ['used', used],
      ['nextQuota', nextQuota]]) {
    if (!isNonNegInt(v))
      return stop('amounts_must_be_non_negative_integers',
        { field: name });
  }
  if (quota === 0 && carryIn === 0)
    return stop('nothing_to_carry_over');
  const totalAvailable = quota + carryIn;
  if (used > totalAvailable)
    return stop('used_exceeds_available_overage_is_separate',
      { totalAvailable });
  const unused = totalAvailable - used;
  // FIFO: 结转入先扣，剩余新鲜配额才可结转，防无限滚
  const usedFromBase = Math.max(0, used - carryIn);
  const freshUnused = quota - usedFromBase;
  const capAmount = Math.floor(nextQuota * policy.capPct / 100);
  const carryOut = Math.min(freshUnused, capAmount);
  const forfeited = unused - carryOut;
  const nextAvailable = nextQuota + carryOut;
  const declared = [['declaredUnused', unused],
    ['declaredCarryOut', carryOut],
    ['declaredForfeited', forfeited],
    ['declaredNextAvailable', nextAvailable]];
  for (const [name, derived] of declared) {
    if (input[name] !== undefined && input[name] !== derived)
      return stop('declared_amount_mismatch',
        { field: name, derived });
  }
  return { ok: true, decision: 'carryover_computed',
    tier: input.isAdmin ? 'admin' : input.tier,
    kind: input.kind, quota, carryIn, used, totalAvailable,
    unused, freshUnused, capPct: policy.capPct,
    capIsDraft: policy.capIsDraft, capAmount, carryOut,
    forfeited, forfeitNoticeRequired: forfeited > 0,
    forfeitNoticeEssential: forfeited > 0,
    nextQuota, nextAvailable,
    expiryCycles: policy.expiryCycles,
    expiryIsDraft: policy.expiryIsDraft,
    venue: 'personal_center', upgradeVenue: 'shop',
    charge: 0, price: null, sellable: 0,
    carryoverApplied: false, cashValue: 0,
    transferable: false, matrixSocial: 'OFF_RESERVED' };
}
module.exports = { KINDS, validateCarryoverPolicy,
  checkCarryover };
