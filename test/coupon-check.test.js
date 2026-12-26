'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/coupon_check.js');

// 合成券/订单仅验逻辑，明标非定价决定：八折券抵合成订单 100
const coupon = { code: 'WELCOME20', kind: 'percent', value: 20,
  tiers: ['entry', 'medium', 'advanced'], startsAt: '2027-01-01',
  expiresAt: '2027-01-31', maxRedemptions: 100, maxPerAccount: 1 };
const order = { coupon, code: 'welcome20', targetTierId: 'medium',
  durationMonths: 12, orderAmount: 100, today: '2027-01-15',
  totalRedeemed: 3, accountRedeemed: 0 };

test('策略：折扣上限可配不可超硬顶，叠加/自动套用拒', () => {
  assert.deepEqual(m.validateCouponPolicy({}),
    { ok: true, maxPercent: 50, stacking: false, autoApply: false });
  assert.equal(m.validateCouponPolicy({ maxPercent: 90 }).ok, true);
  for (const p of [{ maxPercent: 91 }, { maxPercent: 0 }, { maxPercent: 20.5 }]) {
    assert.equal(m.validateCouponPolicy(p).reason, 'bad_max_percent');
  }
  assert.equal(m.validateCouponPolicy({ stacking: true }).reason, 'stacking_forbidden');
  assert.equal(m.validateCouponPolicy({ autoApply: true }).reason, 'auto_apply_forbidden');
});

test('券码归一：去空白转大写，坏码拒', () => {
  assert.deepEqual(m.normalizeCouponCode(' welcome-20 '),
    { ok: true, code: 'WELCOME-20' });
  for (const c of ['', 'ab', 'has space!', '中文券码', 123, null]) {
    assert.equal(m.normalizeCouponCode(c).ok, false, String(c));
  }
});

test('定义校验：适用档/有效期/张数写死，缺省不猜', () => {
  const v = m.validateCouponDefinition(coupon);
  assert.equal(v.ok, true);
  assert.deepEqual([...v.coupon.durations], [1, 3, 6, 12]); // 缺省全时长
  assert.equal(v.coupon.venue, 'shop');
  assert.equal(m.validateCouponDefinition({ ...coupon, tiers: ['free'] }).reason,
    'free_tier_not_discountable');
  assert.equal(m.validateCouponDefinition({ ...coupon, tiers: [] }).reason, 'bad_tiers');
  assert.equal(m.validateCouponDefinition({ ...coupon, tiers: ['vip'] }).reason, 'bad_tiers');
  assert.equal(m.validateCouponDefinition({ ...coupon, value: 80 }).reason, 'bad_percent');
  assert.equal(m.validateCouponDefinition({ ...coupon, value: 80 },
    { maxPercent: 90 }).ok, true);
  const noMax = { ...coupon }; delete noMax.maxRedemptions;
  assert.equal(m.validateCouponDefinition(noMax).reason, 'bad_max_redemptions');
  assert.equal(m.validateCouponDefinition({ ...coupon, maxRedemptions: null }).ok, true);
  assert.equal(m.validateCouponDefinition({ ...coupon, expiresAt: '2026-12-31' }).reason,
    'bad_period');
  assert.equal(m.validateCouponDefinition({ ...coupon, stackable: true }).reason,
    'stacking_forbidden');
  assert.equal(m.validateCouponDefinition({ ...coupon, kind: 'amount', value: 10,
    maxDiscountAmount: 5 }).reason, 'cap_only_for_percent');
});

test('折算：percent 折扣与封顶、amount 定额，应付恒正', () => {
  assert.deepEqual(m.couponQuote(coupon, 100),
    { ok: true, code: 'WELCOME20', kind: 'percent', originalAmount: 100,
      discount: 20, payable: 80, venue: 'shop' });
  const capped = { ...coupon, value: 50, maxDiscountAmount: 30 };
  assert.equal(m.couponQuote(capped, 100).discount, 30);
  const fixed = { ...coupon, kind: 'amount', value: 15 };
  assert.equal(m.couponQuote(fixed, 100).payable, 85);
  // 抵满/超抵不静默夹零，全额免单不走优惠券
  assert.equal(m.couponQuote({ ...fixed, value: 100 }, 100).reason,
    'discount_exceeds_amount');
  assert.equal(m.couponQuote({ ...fixed, value: 150 }, 100).reason,
    'discount_exceeds_amount');
});

test('价格待定阶段：金额未知不折算不冒充可售', () => {
  for (const a of [null, undefined, 0, -5, '100', 10.123, NaN]) {
    const q = m.couponQuote(coupon, a);
    assert.equal(q.ok, false, String(a));
    assert.equal(q.reason, 'price_pending'); assert.equal(q.payable, null);
  }
  assert.equal(m.couponEligibility({ ...order, orderAmount: null }).reason,
    'price_pending');
});

test('资格通过：含首尾日、剩余张数、核销在支付成功后', () => {
  const el = m.couponEligibility(order);
  assert.equal(el.eligible, true); assert.equal(el.venue, 'shop');
  assert.equal(el.discount, 20); assert.equal(el.payable, 80);
  assert.equal(el.remainingRedemptions, 97); assert.equal(el.accountRemaining, 1);
  assert.equal(el.redeemOn, 'payment_success');
  assert.equal(m.couponEligibility({ ...order, today: '2027-01-01' }).eligible, true);
  assert.equal(m.couponEligibility({ ...order, today: '2027-01-31' }).eligible, true);
});

test('资格拒绝：码错/未开始/过期/停用/档位时长不适用', () => {
  assert.equal(m.couponEligibility({ ...order, code: 'OTHER99' }).reason, 'code_mismatch');
  assert.equal(m.couponEligibility({ ...order, today: '2026-12-31' }).reason, 'not_started');
  assert.equal(m.couponEligibility({ ...order, today: '2027-02-01' }).reason, 'expired');
  assert.equal(m.couponEligibility({ ...order,
    coupon: { ...coupon, status: 'disabled' } }).reason, 'coupon_disabled');
  assert.equal(m.couponEligibility({ ...order,
    coupon: { ...coupon, tiers: ['entry'] } }).reason, 'tier_not_applicable');
  assert.equal(m.couponEligibility({ ...order,
    coupon: { ...coupon, durations: [1] } }).reason, 'duration_not_applicable');
  assert.equal(m.couponEligibility({ ...order, targetTierId: 'free' }).reason,
    'free_tier_not_discountable');
  assert.equal(m.couponEligibility({ ...order, isAdmin: true }).reason, 'admin_superset');
  assert.throws(() => m.couponEligibility({ ...order, targetTierId: 'vip' }), RangeError);
});

test('兑换历史未知拒绝，总张数/每账号上限/首购/门槛', () => {
  const noHist = { ...order }; delete noHist.totalRedeemed;
  assert.equal(m.couponEligibility(noHist).reason, 'redemption_history_unknown');
  assert.equal(m.couponEligibility({ ...order, accountRedeemed: -1 }).reason,
    'redemption_history_unknown');
  assert.equal(m.couponEligibility({ ...order, totalRedeemed: 100 }).reason, 'exhausted');
  assert.equal(m.couponEligibility({ ...order, accountRedeemed: 1 }).reason,
    'account_limit_reached');
  const first = { ...order, coupon: { ...coupon, firstPurchaseOnly: true } };
  assert.equal(m.couponEligibility(first).reason, 'first_purchase_only');
  assert.equal(m.couponEligibility({ ...first, isFirstPurchase: true }).eligible, true);
  const min = { ...order, coupon: { ...coupon, minAmount: 200 } };
  assert.equal(m.couponEligibility(min).reason, 'below_min_amount');
  const unlimited = m.couponEligibility({ ...order,
    coupon: { ...coupon, maxRedemptions: null }, totalRedeemed: 99999 });
  assert.equal(unlimited.eligible, true);
  assert.equal(unlimited.remainingRedemptions, null);
});

test('券状态：upcoming/active/expired/exhausted/disabled/unknown', () => {
  assert.equal(m.couponState(coupon, '2026-12-31', 0).state, 'upcoming');
  assert.deepEqual(m.couponState(coupon, '2027-01-15', 3),
    { state: 'active', code: 'WELCOME20', remainingRedemptions: 97 });
  assert.equal(m.couponState(coupon, '2027-02-01', 0).state, 'expired');
  assert.equal(m.couponState(coupon, '2027-01-15', 100).state, 'exhausted');
  assert.equal(m.couponState({ ...coupon, status: 'disabled' },
    '2027-01-15', 0).state, 'disabled');
  assert.equal(m.couponState(coupon, '2027-01-15').state, 'unknown');
  assert.equal(m.couponState({ ...coupon, value: 99 }, '2027-01-15', 0).state, 'invalid');
});

test('套券意图：叠加拒、支付未开拒，全过才出 shop intent', () => {
  assert.equal(m.validateCouponIntent({ ...order, paymentOpen: true,
    otherCouponCode: 'SECOND1' }).reason, 'stacking_forbidden');
  assert.equal(m.validateCouponIntent({ ...order, paymentOpen: true,
    appliedCouponCodes: ['SECOND1'] }).reason, 'stacking_forbidden');
  assert.equal(m.validateCouponIntent(order).reason, 'payment_not_open'); // 默认未开
  const v = m.validateCouponIntent({ ...order, paymentOpen: true });
  assert.equal(v.ok, true);
  assert.deepEqual(v.intent, { action: 'apply_coupon', venue: 'shop',
    code: 'WELCOME20', targetTierId: 'medium', durationMonths: 12,
    originalAmount: 100, discount: 20, payable: 80,
    redeemOn: 'payment_success' });
});

test('公共面无内部方法名', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'coupon_check.js'), 'utf8');
  assert.equal(/八维|gw\.|octafuse/i.test(src), false);
});
