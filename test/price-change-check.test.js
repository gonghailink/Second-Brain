'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkPriceChange, validatePriceChangePolicy }
  = require('../src/lib/price_change_check.js');

const base = { userId: 'u1', tier: 'entry', source: 'paid_subscription',
  oldMonthlyCents: 1500, newMonthlyCents: 1650, currency: 'USD',
  noticeDaysGiven: 30, daysUntilRenewal: 12 };

test('small increase applies at renewal, never mid-cycle', () => {
  const r = checkPriceChange(base);
  assert.equal(r.ok, true); assert.equal(r.decision, 'apply_at_renewal');
  assert.equal(r.chargeNow, 0); assert.equal(r.effectiveInDays, 12);
  assert.equal(r.effectiveMonthlyCents, 1650);
  assert.equal(r.changePercent, 10); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
});
test('insufficient notice blocks increase', () => {
  const r = checkPriceChange({ ...base, noticeDaysGiven: 29 });
  assert.equal(r.ok, false); assert.equal(r.reason, 'insufficient_notice');
});
test('grandfather cycles keep old price and decrement', () => {
  const r = checkPriceChange({ ...base, grandfatherCyclesRemaining: 2 });
  assert.equal(r.decision, 'grandfather_keep_old');
  assert.equal(r.effectiveMonthlyCents, 1500);
  assert.equal(r.grandfatherCyclesRemainingAfter, 1);
});
test('policy grandfather default applies when remaining omitted', () => {
  const r = checkPriceChange({ ...base, policy: { grandfatherCycles: 3 } });
  assert.equal(r.decision, 'grandfather_keep_old');
  assert.equal(r.grandfatherCyclesRemainingAfter, 2);
});
test('over-cap increase needs explicit consent, pauses auto-renew', () => {
  const r = checkPriceChange({ ...base, newMonthlyCents: 2000 });
  assert.equal(r.ok, false); assert.equal(r.decision, 'consent_required');
  assert.equal(r.autoRenewPaused, true);
  assert.equal(r.fallbackTierAtExpiry, 'free');
  assert.equal(r.dataRetained, true); assert.equal(r.chargeNow, 0);
});
test('over-cap increase with consent applies at renewal', () => {
  const r = checkPriceChange({ ...base, newMonthlyCents: 2000,
    explicitConsent: true });
  assert.equal(r.ok, true); assert.equal(r.effectiveMonthlyCents, 2000);
});
test('decrease benefits at renewal without notice gate', () => {
  const r = checkPriceChange({ ...base, newMonthlyCents: 1200,
    noticeDaysGiven: 0 });
  assert.equal(r.ok, true); assert.equal(r.changePercent, -20);
  assert.equal(r.effectiveMonthlyCents, 1200);
});
test('same price is no_change', () => {
  const r = checkPriceChange({ ...base, newMonthlyCents: 1500 });
  assert.equal(r.decision, 'no_change'); assert.equal(r.ok, true);
});
test('free tier must stay free', () => {
  const r = checkPriceChange({ ...base, tier: 'free',
    oldMonthlyCents: 0, newMonthlyCents: 500 });
  assert.equal(r.ok, false); assert.equal(r.reason, 'free_must_stay_free');
  const okFree = checkPriceChange({ ...base, tier: 'free',
    oldMonthlyCents: 0, newMonthlyCents: 0 });
  assert.equal(okFree.decision, 'no_change');
});
test('gift/trial/admin-grant have no price-change charge', () => {
  for (const source of ['gift', 'trial', 'admin_grant']) {
    const r = checkPriceChange({ ...base, source });
    assert.equal(r.decision, 'not_applicable'); assert.equal(r.charge, 0);
  }
});
test('admin superset not charged', () => {
  const r = checkPriceChange({ ...base, isAdmin: true });
  assert.equal(r.decision, 'not_applicable');
});
test('currency change rejected as separate flow', () => {
  const r = checkPriceChange({ ...base, newCurrency: 'EUR' });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'currency_change_needs_reconsent');
});
test('declared percent mismatch rejected, derived wins', () => {
  const r = checkPriceChange({ ...base, declaredChangePercent: 5 });
  assert.equal(r.ok, false); assert.equal(r.changePercent, 10);
  assert.equal(checkPriceChange({ ...base,
    declaredChangePercent: 10 }).ok, true);
});
test('bool/float amounts rejected', () => {
  assert.equal(checkPriceChange({ ...base,
    newMonthlyCents: true }).ok, false);
  assert.equal(checkPriceChange({ ...base,
    newMonthlyCents: 1650.5 }).ok, false);
});
test('credential fields rejected without echo', () => {
  const r = checkPriceChange({ ...base, nested: { cardNumber: 'x' } });
  assert.equal(r.ok, false); assert.equal(r.field, 'cardNumber');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
test('policy bounds fail-closed', () => {
  assert.equal(validatePriceChangePolicy({ minNoticeDays: 6 }).ok, false);
  assert.equal(validatePriceChangePolicy({ minNoticeDays: 91 }).ok, false);
  assert.equal(validatePriceChangePolicy(
    { maxIncreasePercentWithoutConsent: 0 }).ok, false);
  assert.equal(validatePriceChangePolicy(
    { grandfatherCycles: 13 }).ok, false);
  assert.equal(validatePriceChangePolicy({ unknown: 1 }).ok, false);
  assert.equal(validatePriceChangePolicy().ok, true);
  assert.equal(checkPriceChange({ ...base,
    policy: { minNoticeDays: 7 }, noticeDaysGiven: 7 }).ok, true);
});
test('invalid tier/source/currency rejected', () => {
  assert.equal(checkPriceChange({ ...base, tier: 'gold' }).ok, false);
  assert.equal(checkPriceChange({ ...base, source: 'magic' }).ok, false);
  assert.equal(checkPriceChange({ ...base, currency: 'usd' }).ok, false);
});
