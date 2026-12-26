'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkLoyaltyDiscount, validateLoyaltyPolicy } = require('../src/lib/loyalty_check.js');

const base = { userId: 'u1', tier: 'medium', source: 'paid',
  currentlyActive: true, tenureVerified: true, paidTenureMonths: 18,
  continuousPaid: true, requestedDiscountBps: 1000, monthlyPriceCents: 3500 };

test('持续付费老用户通过，派生折扣与应付', () => {
  const r = checkLoyaltyDiscount(base);
  assert.equal(r.ok, true);
  assert.equal(r.discountCents, 350);
  assert.equal(r.payableCents, 3150);
  assert.equal(r.charge, 0); assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.destination, 'shop'); assert.equal(r.discountApplied, false);
});
test('免费档无折扣', () => {
  assert.equal(checkLoyaltyDiscount({ ...base, tier: 'free' }).reason,
    'free_tier_no_loyalty_discount');
});
test('管理员超集不适用', () => {
  assert.equal(checkLoyaltyDiscount({ ...base, isAdmin: true }).reason,
    'admin_superset_not_applicable');
});
test('试用/赠送来源不计', () => {
  assert.equal(checkLoyaltyDiscount({ ...base, source: 'trial' }).reason,
    'paid_source_must_be_proven');
  assert.equal(checkLoyaltyDiscount({ ...base, source: 'gift' }).reason,
    'paid_source_must_be_proven');
});
test('已过期走 winback 不走忠诚', () => {
  assert.equal(checkLoyaltyDiscount({ ...base, currentlyActive: false }).reason,
    'expired_member_goes_to_winback_not_loyalty');
});
test('时长未核验 fail-closed', () => {
  assert.equal(checkLoyaltyDiscount({ ...base, tenureVerified: false }).reason,
    'tenure_must_be_verified');
});
test('时长不足停并报门槛', () => {
  const r = checkLoyaltyDiscount({ ...base, paidTenureMonths: 6 });
  assert.equal(r.reason, 'tenure_below_minimum');
  assert.equal(r.minTenureMonths, 12);
});
test('断续付费默认不算持续', () => {
  assert.equal(checkLoyaltyDiscount({ ...base, continuousPaid: false }).reason,
    'continuous_paid_required');
});
test('宿主可配置放宽持续要求与门槛', () => {
  const r = checkLoyaltyDiscount({ ...base, continuousPaid: false,
    paidTenureMonths: 6, policy: { requireContinuous: false, minTenureMonths: 6 } });
  assert.equal(r.ok, true);
});
test('不与优惠码叠加', () => {
  assert.equal(checkLoyaltyDiscount({ ...base, couponApplied: true }).reason,
    'loyalty_never_stacks_with_coupon');
});
test('超封顶不静默截断', () => {
  const r = checkLoyaltyDiscount({ ...base, requestedDiscountBps: 2000 });
  assert.equal(r.reason, 'discount_above_policy_cap_not_silently_capped');
  assert.equal(r.maxDiscountBps, 1000);
});
test('宿主不下发折扣率/价格停', () => {
  assert.equal(checkLoyaltyDiscount({ ...base, requestedDiscountBps: undefined }).reason,
    'host_must_supply_discount_bps');
  assert.equal(checkLoyaltyDiscount({ ...base, monthlyPriceCents: 0 }).reason,
    'host_must_supply_monthly_price_cents');
});
test('策略层禁提现/转让/计免费时长/叠码', () => {
  const p = validateLoyaltyPolicy({ cashOut: true, transferable: true,
    countFreeTenure: true, stackWithCoupon: true });
  assert.equal(p.ok, false);
  assert.equal(p.errors.length, 4);
});
test('凭证字段递归拒绝只报字段名', () => {
  const r = checkLoyaltyDiscount({ ...base, nested: { token: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'token');
});
test('分位四舍五入派生', () => {
  const r = checkLoyaltyDiscount({ ...base, tier: 'entry',
    monthlyPriceCents: 1500, requestedDiscountBps: 333 });
  assert.equal(r.discountCents, 50);
  assert.equal(r.payableCents, 1450);
});
