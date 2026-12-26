'use strict';
const assert = require('node:assert');
const { SWITCH_LABEL, validateProductClickPolicy,
  checkProductClick, checkProductInterest } =
  require('../src/lib/product_click_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const base = { userId: 'u1', productId: 'p1', sellerId: 's1',
  source: 'promo', placement: 'dev_market_main_top',
  receiveDevProducts: true, labelledPromo: true,
  productStatus: 'listed', reviewed: true };
t('label no ad word', () => {
  assert.strictEqual(SWITCH_LABEL, '📣开发者商品');
  assert.ok(!SWITCH_LABEL.includes('广告'));
});
t('curious click views free', () => {
  const r = checkProductClick(base);
  assert.strictEqual(r.decision, 'view_product');
  assert.strictEqual(r.charge, 0);
  assert.strictEqual(r.purchased, false);
  assert.strictEqual(r.countsAsInterest, true);
});
t('switch off hides promo organic ok', () => {
  const r = checkProductClick({ ...base, receiveDevProducts: false });
  assert.strictEqual(r.decision, 'hidden');
  assert.strictEqual(r.organicUnaffected, true);
  assert.strictEqual(checkProductClick({ ...base, source: 'organic',
    receiveDevProducts: false }).decision, 'view_product');
});
t('external share not governed', () => {
  const r = checkProductClick({ ...base, source: 'external_share',
    receiveDevProducts: false, placement: null });
  assert.strictEqual(r.decision, 'view_product');
  assert.strictEqual(r.governedBySwitch, false);
});
t('chat placement rejected', () => {
  assert.strictEqual(checkProductClick({ ...base,
    placement: 'main_chat' }).ok, false);
});
t('unlabelled or unreviewed rejected', () => {
  assert.strictEqual(checkProductClick({ ...base,
    labelledPromo: false }).ok, false);
  assert.strictEqual(checkProductClick({ ...base,
    reviewed: false }).ok, false);
  assert.strictEqual(checkProductClick({ ...base,
    productStatus: 'draft' }).ok, false);
});
t('self click not interest', () => {
  const r = checkProductClick({ ...base, userId: 's1' });
  assert.strictEqual(r.selfClick, true);
  assert.strictEqual(r.countsAsInterest, false);
});
t('policy rejects ad word and dark patterns', () => {
  assert.strictEqual(validateProductClickPolicy(
    { switchLabel: '📣开发者商品广告开关' }).ok, false);
  assert.strictEqual(validateProductClickPolicy(
    { clickAutoBuys: true }).ok, false);
  assert.strictEqual(validateProductClickPolicy(
    { fakeCountdown: true }).ok, false);
  assert.strictEqual(validateProductClickPolicy({}).ok, true);
});
t('interest only detail explicit', () => {
  assert.strictEqual(checkProductInterest({ userId: 'u1',
    productId: 'p1', fromSurface: 'promo',
    action: 'interest' }).ok, false);
  const r = checkProductInterest({ userId: 'u1', productId: 'p1',
    fromSurface: 'product_detail', action: 'interest' });
  assert.strictEqual(r.decision, 'interest');
  assert.strictEqual(r.purchased, false);
});
t('buy needs confirm and price null not executable', () => {
  assert.strictEqual(checkProductInterest({ userId: 'u1',
    productId: 'p1', fromSurface: 'product_detail',
    action: 'buy' }).ok, false);
  const r = checkProductInterest({ userId: 'u1', productId: 'p1',
    fromSurface: 'product_detail', action: 'buy',
    explicitConfirm: true });
  assert.strictEqual(r.decision, 'buy_intent');
  assert.strictEqual(r.executable, false);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.commission, null);
});
t('credential and payment rejected not echoed', () => {
  const r = checkProductClick({ ...base, nested: { token: 'x' } });
  assert.strictEqual(r.ok, false);
  assert.ok(!JSON.stringify(r).includes('"x"'));
  assert.strictEqual(checkProductClick({ ...base,
    amount: 1 }).ok, false);
});
t('switch state boolean required', () => {
  assert.strictEqual(checkProductClick({ ...base,
    receiveDevProducts: 'yes' }).ok, false);
});
console.log(`product_click ${n}/${n} pass`);
