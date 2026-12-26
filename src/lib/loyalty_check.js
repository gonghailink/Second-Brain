'use strict';
/** loyalty_check.js — 会员忠诚续费优惠判定（纯逻辑，图纸行:会员系统）
 * 与 coupon（优惠码）/winback（流失召回）/gift（赠送）分工：本件专管
 * 持续付费老用户续费时能不能给忠诚折扣、折多少。铁律：折扣率永不
 * 写死成权益——宿主按策略下发、封顶可配置（草案默认上限 10%），
 * 超上限不静默截断直接停；只认已核验的付费在册时长，免费/试用/
 * 赠送/管理员授予时长不计；已过期走 winback 不走本件；折扣不是
 * 现金、不可转让、不可提现、默认不与优惠码叠加；免费档恒无折扣、
 * 管理员超集不适用。price=null、charge=0、sellable=0，去商店永不
 * 去市场；只判定不落库不真扣款。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'password', 'secret', 'token',
  'cardNumber', 'cvv', 'iban', 'authorization', 'bearer'];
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
  return { ok: false, decision: 'stop', reason, charge: 0, price: null,
    sellable: 0, destination: 'shop', discountApplied: false, ...extra };
}
function validateLoyaltyPolicy(p = {}) {
  const errors = [];
  if (p.cashOut) errors.push('loyalty_never_cash');
  if (p.transferable) errors.push('loyalty_never_transferable');
  if (p.countFreeTenure) errors.push('free_tenure_never_counts');
  if (p.stackWithCoupon) errors.push('loyalty_never_stacks_with_coupon');
  const maxBps = p.maxDiscountBps === undefined ? 1000 : p.maxDiscountBps;
  if (!Number.isInteger(maxBps) || maxBps < 0 || maxBps > 3000)
    errors.push('max_discount_bps_out_of_bounds');
  const minTenure = p.minTenureMonths === undefined ? 12 : p.minTenureMonths;
  if (!Number.isInteger(minTenure) || minTenure < 1 || minTenure > 60)
    errors.push('min_tenure_out_of_bounds');
  return { ok: errors.length === 0, errors, maxDiscountBps: maxBps,
    minTenureMonths: minTenure, requireContinuous: p.requireContinuous !== false,
    charge: 0, price: null, sellable: 0 };
}
function checkLoyaltyDiscount(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateLoyaltyPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!input.userId) return stop('user_id_required');
  if (!TIER_IDS.includes(input.tier)) return stop('unknown_tier');
  if (input.tier === 'free') return stop('free_tier_no_loyalty_discount');
  if (input.isAdmin) return stop('admin_superset_not_applicable');
  if (input.source !== 'paid')
    return stop('paid_source_must_be_proven', { source: input.source || null });
  if (!input.currentlyActive)
    return stop('expired_member_goes_to_winback_not_loyalty');
  if (!input.tenureVerified) return stop('tenure_must_be_verified');
  const tenure = input.paidTenureMonths;
  if (!Number.isInteger(tenure) || tenure < 0) return stop('bad_tenure_months');
  if (tenure < pol.minTenureMonths)
    return stop('tenure_below_minimum',
      { paidTenureMonths: tenure, minTenureMonths: pol.minTenureMonths });
  if (pol.requireContinuous && !input.continuousPaid)
    return stop('continuous_paid_required');
  if (input.couponApplied) return stop('loyalty_never_stacks_with_coupon');
  const bps = input.requestedDiscountBps;
  if (!Number.isInteger(bps) || bps <= 0)
    return stop('host_must_supply_discount_bps');
  if (bps > pol.maxDiscountBps)
    return stop('discount_above_policy_cap_not_silently_capped',
      { requestedDiscountBps: bps, maxDiscountBps: pol.maxDiscountBps });
  const priceCents = input.monthlyPriceCents;
  if (!Number.isInteger(priceCents) || priceCents <= 0)
    return stop('host_must_supply_monthly_price_cents');
  const discountCents = Math.round(priceCents * bps / 10000);
  return { ok: true, decision: 'loyalty_discount_allowed', tier: input.tier,
    paidTenureMonths: tenure, discountBps: bps,
    monthlyPriceCents: priceCents, discountCents,
    payableCents: priceCents - discountCents,
    cashOut: false, transferable: false, stacksWithCoupon: false,
    charge: 0, price: null, sellable: 0, destination: 'shop',
    discountApplied: false,
    note: '判定通过，宿主续费落单后才真生效' };
}
module.exports = { checkLoyaltyDiscount, validateLoyaltyPolicy };
