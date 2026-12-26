'use strict';
const assert = require('node:assert');
const { DEFAULT_COMMISSION_RATE, SETTING_HOME,
  validatePayoutPolicy, checkPayoutIntent } = require('../src/lib/payout_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const base = { sellerId: 's1', actorId: 's1', requestId: 'r1',
  settledDeveloperCents: 9000, minPayoutCents: 1000 };
t('default ten percent configurable disclosed in shop', () => {
  assert.strictEqual(DEFAULT_COMMISSION_RATE, 0.10);
  assert.strictEqual(SETTING_HOME, 'shop_settings');
  const r = validatePayoutPolicy({});
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.commission, 0.10);
  assert.strictEqual(r.developerShare, 0.9);
  assert.strictEqual(r.price, null);
});
t('commission deducted once at sale never again at payout', () => {
  assert.strictEqual(validatePayoutPolicy(
    { deductCommissionAtPayout: true }).ok, false);
  assert.strictEqual(checkPayoutIntent(
    { ...base, deductCommissionAgain: true }).ok, false);
  const r = checkPayoutIntent(base);
  assert.strictEqual(r.payoutCommissionCents, 0);
  assert.strictEqual(r.payoutCents, 9000);
});
t('no ad fee no listing fee no hidden fee', () => {
  assert.strictEqual(validatePayoutPolicy({ adFee: 5 }).ok, false);
  assert.strictEqual(validatePayoutPolicy({ listingFee: 5 }).ok, false);
  assert.strictEqual(validatePayoutPolicy(
    { hiddenPayoutFee: true }).ok, false);
});
t('only seller payouts own earnings', () => {
  assert.strictEqual(checkPayoutIntent(
    { ...base, actorId: 'other' }).ok, false);
  assert.strictEqual(checkPayoutIntent(
    { ...base, actorId: undefined }).ok, false);
});
t('request id required idempotent', () => {
  assert.strictEqual(checkPayoutIntent(
    { ...base, requestId: undefined }).ok, false);
  assert.strictEqual(checkPayoutIntent(base).requestId, 'r1');
});
t('refund hold withheld from available', () => {
  const r = checkPayoutIntent({ ...base, refundHoldCents: 2000 });
  assert.strictEqual(r.availableCents, 7000);
  assert.strictEqual(r.payoutCents, 7000);
  assert.strictEqual(checkPayoutIntent(
    { ...base, refundHoldCents: 9001 }).ok, false);
});
t('below host minimum accumulates not forfeited', () => {
  const r = checkPayoutIntent(
    { ...base, settledDeveloperCents: 500 });
  assert.strictEqual(r.decision, 'accumulate');
  assert.strictEqual(r.payoutCents, 0);
  assert.strictEqual(r.fundsRetained, true);
});
t('minimum is host configured not hardcoded', () => {
  assert.strictEqual(checkPayoutIntent(
    { ...base, minPayoutCents: undefined }).ok, false);
  assert.strictEqual(checkPayoutIntent(
    { ...base, minPayoutCents: -1 }).ok, false);
  const r = checkPayoutIntent({ ...base, minPayoutCents: 0,
    settledDeveloperCents: 1 });
  assert.strictEqual(r.payoutCents, 1);
});
t('no settled earnings no payout', () => {
  const r = checkPayoutIntent(
    { ...base, settledDeveloperCents: 0, minPayoutCents: 0 });
  assert.strictEqual(r.decision, 'no_payout');
  assert.strictEqual(r.payoutCents, 0);
});
t('partial payout leaves remainder', () => {
  const r = checkPayoutIntent({ ...base, requestedCents: 4000 });
  assert.strictEqual(r.payoutCents, 4000);
  assert.strictEqual(r.remainingCents, 5000);
  assert.strictEqual(checkPayoutIntent(
    { ...base, requestedCents: 9001 }).ok, false);
  assert.strictEqual(checkPayoutIntent(
    { ...base, requestedCents: 0 }).ok, false);
});
t('security hold pauses payout funds retained', () => {
  for (const accountStatus of ['security_hold', 'suspended']) {
    const r = checkPayoutIntent({ ...base, accountStatus });
    assert.strictEqual(r.decision, 'hold');
    assert.strictEqual(r.payoutCents, 0);
    assert.strictEqual(r.availableCents, 9000);
    assert.strictEqual(r.fundsRetained, true);
  }
  assert.strictEqual(validatePayoutPolicy(
    { confiscateOnHold: true }).ok, false);
});
t('configured rate snapshot shown invalid rejected', () => {
  const r = checkPayoutIntent({ ...base, commissionRate: 0.15 });
  assert.strictEqual(r.commission, 0.15);
  assert.strictEqual(r.developerShare, 0.85);
  assert.strictEqual(r.payoutCents, 9000);
  for (const commissionRate of [-0.1, 1, 1.5, '10%', NaN]) {
    assert.strictEqual(checkPayoutIntent(
      { ...base, commissionRate }).ok, false);
  }
});
t('settled cents nonnegative integer required', () => {
  for (const settledDeveloperCents of [-5, 10.5, '9000', undefined]) {
    assert.strictEqual(checkPayoutIntent(
      { ...base, settledDeveloperCents }).ok, false);
  }
});
t('credential and payment fields rejected not echoed', () => {
  const r = checkPayoutIntent({ ...base, apiKey: 'x' });
  assert.strictEqual(r.ok, false);
  assert.ok(!JSON.stringify(r).includes('"x"'));
  assert.strictEqual(checkPayoutIntent(
    { ...base, bankAccount: '1' }).ok, false);
  assert.strictEqual(checkPayoutIntent(
    { ...base, nested: { payoutAccount: '1' } }).ok, false);
});
t('intent only never executed', () => {
  const r = checkPayoutIntent(base);
  assert.strictEqual(r.decision, 'payout_intent');
  assert.strictEqual(r.executed, false);
  assert.strictEqual(r.price, null);
});
console.log(n + ' tests passed');
