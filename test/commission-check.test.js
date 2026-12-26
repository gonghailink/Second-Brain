'use strict';
const assert = require('node:assert');
const { DEFAULT_COMMISSION_RATE, SETTING_HOME,
  validateCommissionPolicy, checkCommissionSetting,
  checkSaleCommission } = require('../src/lib/commission_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const sale = { event: 'sale_completed', buyerId: 'u1',
  sellerId: 's1', productId: 'p1', grossCents: 10000 };
t('default ten percent configurable in shop', () => {
  assert.strictEqual(DEFAULT_COMMISSION_RATE, 0.10);
  assert.strictEqual(SETTING_HOME, 'shop_settings');
  const r = validateCommissionPolicy({});
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.commission, 0.10);
  assert.strictEqual(r.developerShare, 0.9);
  assert.strictEqual(r.commissionConfigurable, true);
});
t('no ad fee no listing fee', () => {
  assert.strictEqual(validateCommissionPolicy({ adFee: 5 }).ok, false);
  assert.strictEqual(validateCommissionPolicy({ listingFee: 5 }).ok, false);
  assert.strictEqual(validateCommissionPolicy({}).adFee, 0);
});
t('no sale no charge click view free', () => {
  for (const event of ['view', 'click', 'listing', undefined]) {
    const r = checkSaleCommission({ event });
    assert.strictEqual(r.decision, 'no_charge');
    assert.strictEqual(r.platformCents, 0);
  }
  assert.strictEqual(validateCommissionPolicy(
    { chargeOnClick: true }).ok, false);
});
t('sale splits ninety ten', () => {
  const r = checkSaleCommission(sale);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.platformCents, 1000);
  assert.strictEqual(r.developerCents, 9000);
  assert.strictEqual(r.executed, false);
  assert.strictEqual(r.price, null);
});
t('configured rate applies', () => {
  const r = checkSaleCommission({ ...sale, commissionRate: 0.15 });
  assert.strictEqual(r.platformCents, 1500);
  assert.strictEqual(r.developerCents, 8500);
  const zero = checkSaleCommission({ ...sale, commissionRate: 0 });
  assert.strictEqual(zero.platformCents, 0);
  assert.strictEqual(zero.developerCents, 10000);
});
t('invalid rate rejected', () => {
  for (const commissionRate of [-0.1, 1, 1.5, '10%', NaN]) {
    assert.strictEqual(checkSaleCommission(
      { ...sale, commissionRate }).ok, false);
  }
});
t('rounding remainder to developer sums gross', () => {
  const r = checkSaleCommission({ ...sale, grossCents: 999 });
  assert.strictEqual(r.platformCents, 99);
  assert.strictEqual(r.developerCents, 900);
  assert.strictEqual(r.platformCents + r.developerCents, 999);
});
t('refund reduces commission proportionally', () => {
  const r = checkSaleCommission({ ...sale, refundCents: 4000 });
  assert.strictEqual(r.netCents, 6000);
  assert.strictEqual(r.platformCents, 600);
  assert.strictEqual(r.developerCents, 5400);
  const full = checkSaleCommission({ ...sale, refundCents: 10000 });
  assert.strictEqual(full.platformCents, 0);
  assert.strictEqual(checkSaleCommission(
    { ...sale, refundCents: 10001 }).ok, false);
});
t('self purchase rejected', () => {
  assert.strictEqual(checkSaleCommission(
    { ...sale, buyerId: 's1' }).ok, false);
});
t('gross must positive integer cents', () => {
  for (const grossCents of [0, -5, 10.5, '100']) {
    assert.strictEqual(checkSaleCommission(
      { ...sale, grossCents }).ok, false);
  }
});
t('only platform sets rate in shop disclosed audited', () => {
  const ok = checkCommissionSetting({ actorRole: 'platform',
    surface: 'shop_settings', commissionRate: 0.12,
    disclosed: true, auditId: 'a1' });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.appliesTo, 'future_sales_only');
  assert.strictEqual(checkCommissionSetting({ actorRole: 'seller',
    commissionRate: 0, disclosed: true, auditId: 'a1' }).ok, false);
  assert.strictEqual(checkCommissionSetting({ actorRole: 'platform',
    surface: 'dev_market', commissionRate: 0.12,
    disclosed: true, auditId: 'a1' }).ok, false);
  assert.strictEqual(checkCommissionSetting({ actorRole: 'platform',
    commissionRate: 0.12, disclosed: false,
    auditId: 'a1' }).ok, false);
  assert.strictEqual(checkCommissionSetting({ actorRole: 'platform',
    commissionRate: 0.12, disclosed: true }).ok, false);
});
t('rate change never retroactive snapshot kept', () => {
  assert.strictEqual(checkCommissionSetting({ actorRole: 'platform',
    commissionRate: 0.2, disclosed: true, auditId: 'a2',
    retroactive: true }).ok, false);
  assert.strictEqual(validateCommissionPolicy(
    { retroactiveRateChange: true }).ok, false);
  assert.strictEqual(checkSaleCommission(sale).rateSnapshot, 0.10);
});
t('hardcoded or hidden commission rejected', () => {
  assert.strictEqual(validateCommissionPolicy(
    { commissionConfigurable: false }).ok, false);
  assert.strictEqual(validateCommissionPolicy(
    { hiddenCommission: true }).ok, false);
});
t('credential and payment fields rejected not echoed', () => {
  const r = checkSaleCommission({ ...sale, apiKey: 'x' });
  assert.strictEqual(r.ok, false);
  assert.ok(!JSON.stringify(r).includes('"x"'));
  assert.strictEqual(checkSaleCommission(
    { ...sale, cardNumber: '1' }).ok, false);
});
console.log(n + ' tests passed');
