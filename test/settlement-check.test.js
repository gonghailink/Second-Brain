'use strict';
const assert = require('node:assert');
const { DEFAULT_COMMISSION_RATE, DEFAULT_HOLD_DAYS, SETTING_HOME,
  validateSettlementPolicy, checkSettlementIntent,
  checkReleaseIntent, checkRefundClawback } =
  require('../src/lib/settlement_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const sale = { orderId: 'o1', buyerId: 'b1', sellerId: 's1',
  productId: 'p1', grossCents: 10000,
  paidAt: '2026-12-24T00:00:00.000Z' };
t('defaults ten percent seven day hold disclosed in shop', () => {
  assert.strictEqual(DEFAULT_COMMISSION_RATE, 0.10);
  assert.strictEqual(DEFAULT_HOLD_DAYS, 7);
  assert.strictEqual(SETTING_HOME, 'shop_settings');
  const r = validateSettlementPolicy({});
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.commission, 0.10);
  assert.strictEqual(r.developerShare, 0.9);
  assert.strictEqual(r.holdDays, 7);
  assert.strictEqual(r.price, null);
});
t('buyer pays platform split immediately 90 10', () => {
  const r = checkSettlementIntent(sale);
  assert.strictEqual(r.decision, 'settlement_intent');
  assert.strictEqual(r.buyerPays, 'platform');
  assert.strictEqual(r.splitAtSale, true);
  assert.strictEqual(r.platformCents, 1000);
  assert.strictEqual(r.developerCents, 9000);
  assert.strictEqual(r.platformCents + r.developerCents, 10000);
  assert.strictEqual(checkSettlementIntent(
    { ...sale, buyerPays: 'seller' }).ok, false);
  assert.strictEqual(validateSettlementPolicy(
    { buyerPaysSellerDirect: true }).ok, false);
  assert.strictEqual(validateSettlementPolicy(
    { manualSplitLater: true }).ok, false);
});
t('split remainder goes to developer sum conserved', () => {
  const r = checkSettlementIntent({ ...sale, grossCents: 999 });
  assert.strictEqual(r.platformCents, 99);
  assert.strictEqual(r.developerCents, 900);
  assert.strictEqual(r.platformCents + r.developerCents, 999);
});
t('rate snapshot configurable not hardcoded not retroactive', () => {
  const r = checkSettlementIntent({ ...sale, commissionRate: 0.15 });
  assert.strictEqual(r.platformCents, 1500);
  assert.strictEqual(r.developerCents, 8500);
  assert.strictEqual(r.rateSnapshot, 0.15);
  assert.strictEqual(r.retroactive, false);
  for (const commissionRate of [-0.1, 1, 1.5, '10%', NaN]) {
    assert.strictEqual(checkSettlementIntent(
      { ...sale, commissionRate }).ok, false);
  }
  assert.strictEqual(validateSettlementPolicy(
    { hardcodedRate: true }).ok, false);
  assert.strictEqual(validateSettlementPolicy(
    { retroactiveRateChange: true }).ok, false);
});
t('frozen seven days by default release date derived', () => {
  const r = checkSettlementIntent(sale);
  assert.strictEqual(r.status, 'frozen');
  assert.strictEqual(r.holdDays, 7);
  assert.strictEqual(r.releaseAt, '2026-12-31T00:00:00.000Z');
});
t('hold days configurable zero releasable invalid rejected', () => {
  const r = checkSettlementIntent({ ...sale, holdDays: 0 });
  assert.strictEqual(r.status, 'releasable');
  assert.strictEqual(r.releaseAt, sale.paidAt);
  const r30 = checkSettlementIntent({ ...sale, holdDays: 30 });
  assert.strictEqual(r30.releaseAt, '2027-01-23T00:00:00.000Z');
  for (const holdDays of [-1, 1.5, '7', 366]) {
    assert.strictEqual(checkSettlementIntent(
      { ...sale, holdDays }).ok, false);
  }
  assert.strictEqual(validateSettlementPolicy(
    { hardcodedHoldDays: true }).ok, false);
});
t('release blocked inside hold funds retained', () => {
  const r = checkReleaseIntent({ orderId: 'o1',
    developerCents: 9000, minPayoutCents: 1000,
    paidAt: sale.paidAt, nowAt: '2026-12-30T23:59:59.000Z' });
  assert.strictEqual(r.decision, 'frozen');
  assert.strictEqual(r.releasableCents, 0);
  assert.strictEqual(r.fundsRetained, true);
  assert.strictEqual(validateSettlementPolicy(
    { confiscateFrozen: true }).ok, false);
});
t('release at hold expiry when threshold met', () => {
  const r = checkReleaseIntent({ orderId: 'o1',
    developerCents: 9000, minPayoutCents: 1000,
    paidAt: sale.paidAt, nowAt: '2026-12-31T00:00:00.000Z' });
  assert.strictEqual(r.decision, 'release_intent');
  assert.strictEqual(r.releasableCents, 9000);
});
t('below configurable payout threshold accumulates', () => {
  const r = checkReleaseIntent({ orderId: 'o1',
    developerCents: 500, minPayoutCents: 1000,
    paidAt: sale.paidAt, nowAt: '2027-01-01T00:00:00.000Z' });
  assert.strictEqual(r.decision, 'accumulate');
  assert.strictEqual(r.releasableCents, 0);
  assert.strictEqual(r.fundsRetained, true);
  const zero = checkReleaseIntent({ orderId: 'o1',
    developerCents: 1, minPayoutCents: 0,
    paidAt: sale.paidAt, nowAt: '2027-01-01T00:00:00.000Z' });
  assert.strictEqual(zero.decision, 'release_intent');
});
t('payout threshold host configured required not hardcoded', () => {
  assert.strictEqual(checkReleaseIntent({ orderId: 'o1',
    developerCents: 9000, paidAt: sale.paidAt,
    nowAt: '2027-01-01T00:00:00.000Z' }).ok, false);
  assert.strictEqual(checkReleaseIntent({ orderId: 'o1',
    developerCents: 9000, minPayoutCents: -1,
    paidAt: sale.paidAt,
    nowAt: '2027-01-01T00:00:00.000Z' }).ok, false);
  assert.strictEqual(validateSettlementPolicy(
    { hardcodedMinPayout: true }).ok, false);
});
t('release uses snapshot rate current rate ignored', () => {
  const r = checkReleaseIntent({ orderId: 'o1',
    developerCents: 8500, minPayoutCents: 1000,
    rateSnapshot: 0.15, commissionRate: 0.10,
    paidAt: sale.paidAt, nowAt: '2027-01-01T00:00:00.000Z' });
  assert.strictEqual(r.rateSnapshot, 0.15);
  assert.strictEqual(r.commission, 0.15);
  assert.strictEqual(r.releasableCents, 8500);
});
t('partial refund clawback both sides by snapshot', () => {
  const r = checkRefundClawback({ orderId: 'o1',
    grossCents: 10000, refundCents: 2000 });
  assert.strictEqual(r.decision, 'refund_clawback_intent');
  assert.strictEqual(r.platformClawbackCents, 200);
  assert.strictEqual(r.developerClawbackCents, 1800);
  assert.strictEqual(r.platformNetCents, 800);
  assert.strictEqual(r.developerNetCents, 7200);
  assert.strictEqual(r.clawbackSource, 'frozen_balance');
  assert.strictEqual(r.developerDebtCents, 0);
  assert.strictEqual(validateSettlementPolicy(
    { platformKeepsCommissionOnRefund: true }).ok, false);
  assert.strictEqual(validateSettlementPolicy(
    { refundSellerBearsAll: true }).ok, false);
});
t('full refund zeroes both sides', () => {
  const r = checkRefundClawback({ orderId: 'o1',
    grossCents: 999, refundCents: 999 });
  assert.strictEqual(r.platformNetCents, 0);
  assert.strictEqual(r.developerNetCents, 0);
  assert.strictEqual(r.platformClawbackCents +
    r.developerClawbackCents, 999);
});
t('refund after release clawed from future earnings', () => {
  const r = checkRefundClawback({ orderId: 'o1',
    grossCents: 10000, refundCents: 5000, alreadyReleased: true });
  assert.strictEqual(r.clawbackSource, 'future_earnings');
  assert.strictEqual(r.developerClawbackCents, 4500);
  assert.strictEqual(r.developerDebtCents, 4500);
  assert.strictEqual(r.platformClawbackCents, 500);
});
t('refund beyond gross and bad amounts rejected', () => {
  for (const refundCents of [0, -5, 10001, 10.5]) {
    assert.strictEqual(checkRefundClawback({ orderId: 'o1',
      grossCents: 10000, refundCents }).ok, false);
  }
  for (const grossCents of [0, -5, 10.5, '10000', undefined]) {
    assert.strictEqual(checkSettlementIntent(
      { ...sale, grossCents }).ok, false);
  }
});
t('order id required self purchase rejected', () => {
  assert.strictEqual(checkSettlementIntent(
    { ...sale, orderId: undefined }).ok, false);
  assert.strictEqual(checkSettlementIntent(
    { ...sale, buyerId: 's1' }).ok, false);
  assert.strictEqual(checkSettlementIntent(
    { ...sale, paidAt: 'not-a-date' }).ok, false);
});
t('no ad fee no listing fee hidden terms rejected', () => {
  assert.strictEqual(validateSettlementPolicy({ adFee: 5 }).ok, false);
  assert.strictEqual(validateSettlementPolicy(
    { listingFee: 5 }).ok, false);
  assert.strictEqual(validateSettlementPolicy(
    { hiddenCommission: true }).ok, false);
});
t('credential and payment fields rejected not echoed', () => {
  const r = checkSettlementIntent({ ...sale, apiKey: 'x' });
  assert.strictEqual(r.ok, false);
  assert.ok(!JSON.stringify(r).includes('"x"'));
  assert.strictEqual(checkSettlementIntent(
    { ...sale, cardNumber: '1' }).ok, false);
  assert.strictEqual(checkRefundClawback({ orderId: 'o1',
    grossCents: 100, refundCents: 10,
    nested: { bankAccount: '1' } }).ok, false);
});
t('intent only never executed', () => {
  const r = checkSettlementIntent(sale);
  assert.strictEqual(r.executed, false);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.adFee, 0);
  assert.strictEqual(r.listingFee, 0);
});
console.log(n + ' tests passed');
