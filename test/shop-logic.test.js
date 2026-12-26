'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/shop_logic.js');

test('商店只卖会员、市场只做虚拟世界购物/开店/广告，不混卖', () => {
  assert.deepEqual([...m.SHOP.sells], ['membership_tier']);
  assert.deepEqual([...m.MARKET.zones], ['shopping', 'open_shop', 'advertising']);
  assert.ok(!m.MARKET.sells.includes('membership_tier'));
  assert.equal(m.venueFor('buy_membership'), 'shop');
  assert.equal(m.venueFor('upgrade_tier'), 'shop');
  assert.equal(m.venueFor('buy_virtual_goods'), 'market');
  assert.equal(m.venueFor('open_shop'), 'market');
  assert.equal(m.venueFor('place_ad'), 'market');
  assert.throws(() => m.venueFor('whatever'), RangeError);
});

test('默认 price=null、支付未开：四卡全不可买，原因明标不冒充可售', () => {
  const cards = m.shopCatalog('free');
  assert.equal(cards.length, 4);
  assert.ok(cards.every((c) => !c.purchasable && c.price === null));
  assert.equal(cards[0].buyDisabledReason, 'free_tier');
  assert.equal(cards[1].buyDisabledReason, 'price_pending');
  assert.equal(m.PRICE, null);
});

test('目录状态：当前档/可升级/已包含，高档包含低档', () => {
  const cards = m.shopCatalog('entry');
  assert.deepEqual(cards.map((c) => c.state), ['included', 'current', 'upgrade', 'upgrade']);
  assert.equal(cards[3].chartCount, 6);
  assert.equal(cards[3].deepData, true);
  assert.equal(cards[2].deepData, false);
});

test('管理员超集：看商店同界面，但无购买动作', () => {
  const cards = m.shopCatalog('free', { isAdmin: true, paymentOpen: true, price: 10 });
  assert.ok(cards.every((c) => !c.purchasable && c.buyDisabledReason === 'admin_superset'));
  const v = m.validatePurchaseIntent({
    currentTierId: 'free', targetTierId: 'entry', durationMonths: 1,
    isAdmin: true, paymentOpen: true, monthlyPrice: 10,
  });
  assert.deepEqual(v, { ok: false, reason: 'admin_superset' });
});

test('购买意图 fail-closed：价格未定/支付未开/降档/买免费档/未知时长全拒', () => {
  const base = { currentTierId: 'free', targetTierId: 'entry', durationMonths: 1 };
  assert.equal(m.validatePurchaseIntent(base).reason, 'price_pending');
  assert.equal(m.validatePurchaseIntent({ ...base, monthlyPrice: 10 }).reason, 'payment_not_open');
  assert.equal(m.validatePurchaseIntent({
    currentTierId: 'medium', targetTierId: 'entry', durationMonths: 1,
    paymentOpen: true, monthlyPrice: 10,
  }).reason, 'downgrade_not_sold_in_shop');
  assert.equal(m.validatePurchaseIntent({
    currentTierId: 'entry', targetTierId: 'entry', durationMonths: 1,
    paymentOpen: true, monthlyPrice: 10,
  }).reason, 'already_current');
  assert.equal(m.validatePurchaseIntent({
    currentTierId: 'free', targetTierId: 'free', durationMonths: 1,
    paymentOpen: true, monthlyPrice: 10,
  }).reason, 'free_tier_not_purchasable');
  assert.equal(m.validatePurchaseIntent({
    ...base, durationMonths: 2, paymentOpen: true, monthlyPrice: 10,
  }).reason, 'unknown_duration');
  assert.equal(m.validatePurchaseIntent({
    currentTierId: 'vip', targetTierId: 'entry', durationMonths: 1,
    paymentOpen: true, monthlyPrice: 10,
  }).reason, 'unknown_tier');
});

test('价格已定+支付已开+升级：意图通过且只校验不扣款，venue=shop', () => {
  const v = m.validatePurchaseIntent({
    currentTierId: 'free', targetTierId: 'advanced', durationMonths: 12,
    paymentOpen: true, monthlyPrice: 30,
  });
  assert.equal(v.ok, true);
  assert.equal(v.intent.venue, 'shop');
  assert.equal(v.intent.amount, 300); // 30*12*10/12
  assert.deepEqual({ ...v.intent.entitlements },
    { storage: '10G', chartCount: 6, deepData: true });
});

test('报价：price=null 返回 null，年付 10/12 折算，其余等比', () => {
  assert.equal(m.quote(null, 1), null);
  assert.equal(m.quote(0, 1), null);
  assert.equal(m.quote(-5, 1), null);
  assert.equal(m.quote(10, 1), 10);
  assert.equal(m.quote(10, 3), 30);
  assert.equal(m.quote(10, 6), 60);
  assert.equal(m.quote(10, 12), 100);
  assert.throws(() => m.quote(10, 2), RangeError);
});

test('到期日：按月加、月末夹取、跨年正确', () => {
  assert.equal(m.expiryDate('2026-12-24', 1), '2027-01-24');
  assert.equal(m.expiryDate('2026-01-31', 1), '2026-02-28');
  assert.equal(m.expiryDate('2026-12-24', 12), '2027-12-24');
  assert.throws(() => m.expiryDate('2026-12-24', 5), RangeError);
  assert.throws(() => m.expiryDate('not-a-date', 1), RangeError);
});

test('会员状态：active/宽限只读/expired，宽限天数由宿主配置', () => {
  assert.equal(m.membershipStatus('2027-01-24', '2027-01-24'), 'active');
  assert.equal(m.membershipStatus('2027-01-24', '2027-01-25'), 'expired');
  assert.equal(m.membershipStatus('2027-01-24', '2027-01-25', { graceDays: 7 }), 'grace_readonly');
  assert.equal(m.membershipStatus('2027-01-24', '2027-02-01', { graceDays: 7 }), 'expired');
});

test('未知等级抛错不静默降级；公共面无内部方法名', () => {
  assert.throws(() => m.shopCatalog('vip'), RangeError);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'shop_logic.js'), 'utf8');
  assert.ok(!src.includes('八维'), 'public code must not expose internal method name');
});
