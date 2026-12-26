'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateLifetimePolicy, checkLifetime } =
  require('../scripts/membership_lifetime_check.js');
const base = { tier: 'medium', priceCents: 99900,
  currency: 'USD', monthlyPriceCents: 3500 };

test('preview without payment does not activate or charge', () => {
  const r = checkLifetime({ ...base });
  assert.equal(r.ok, true);
  assert.equal(r.activated, false);
  assert.equal(r.charge, 0);
  assert.equal(r.expiresAt, null);
  assert.equal(r.autoRenew, false);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('payment confirmed with order activates, no expiry', () => {
  const r = checkLifetime({ ...base,
    paymentConfirmed: true, orderId: 'ord-1' });
  assert.equal(r.activated, true);
  assert.equal(r.charge, 99900);
  assert.equal(r.expiresAt, null);
  assert.equal(r.banAndReviewApply, true);
});
test('break-even months derived, mismatch stops', () => {
  const r = checkLifetime({ ...base });
  assert.equal(r.breakEvenMonths, 29); // ceil(99900/3500)
  const bad = checkLifetime({ ...base,
    declaredBreakEvenMonths: 12 });
  assert.equal(bad.ok, false);
  assert.equal(bad.derived, 29);
});
test('free tier and admin cannot buy lifetime', () => {
  assert.equal(checkLifetime({ ...base, tier: 'free' }).ok,
    false);
  assert.match(checkLifetime({ ...base, isAdmin: true })
    .reason, /admin_superset/);
});
test('already lifetime never charged twice', () => {
  const r = checkLifetime({ ...base, alreadyLifetime: true,
    paymentConfirmed: true, orderId: 'ord-2' });
  assert.equal(r.ok, false);
  assert.equal(r.charge, 0);
});
test('active subscription must stop renewal first', () => {
  assert.equal(checkLifetime({ ...base,
    activeSubscription: true }).ok, false);
  const r = checkLifetime({ ...base,
    activeSubscription: true,
    subscriptionAutoRenewStopped: true });
  assert.equal(r.ok, true);
  assert.equal(r.subscriptionStacked, false);
});
test('payment without order id stops', () => {
  assert.equal(checkLifetime({ ...base,
    paymentConfirmed: true }).ok, false);
});
test('refund window draft 30, host configurable 0-90', () => {
  assert.equal(checkLifetime({ ...base,
    daysSincePurchase: 30 }).refundEligible, true);
  assert.equal(checkLifetime({ ...base,
    daysSincePurchase: 31 }).refundEligible, false);
  const r = checkLifetime({ ...base, daysSincePurchase: 60,
    policy: { refundWindowDays: 90 } });
  assert.equal(r.refundEligible, true);
  assert.equal(r.refundWindowIsDraft, false);
});
test('policy dark patterns rejected', () => {
  for (const p of [{ autoRenew: true }, { hasExpiry: true },
      { expiresAfterYears: 10 }, { transferable: true },
      { resaleAllowed: true }, { immunityFromBan: true },
      { includesMatrixSocial: true },
      { stackWithSubscription: true },
      { hiddenFairUseCap: true },
      { refundWindowDays: 365 }]) {
    assert.equal(validateLifetimePolicy(p).ok, false,
      JSON.stringify(p));
  }
});
test('host price and currency required, no hard-coded price', () => {
  assert.equal(checkLifetime({ tier: 'entry',
    currency: 'USD' }).ok, false);
  assert.equal(checkLifetime({ ...base, priceCents: 0 }).ok,
    false);
  assert.equal(checkLifetime({ ...base, priceCents: 1.5 }).ok,
    false);
  assert.equal(checkLifetime({ ...base, currency: 'usd' }).ok,
    false);
});
test('venue shop/personal only, never market', () => {
  assert.equal(checkLifetime({ ...base,
    venue: 'market' }).ok, false);
  assert.equal(checkLifetime({ ...base,
    venue: 'personal_center' }).ok, true);
});
test('credential fields rejected without echo', () => {
  const r = checkLifetime({ ...base,
    nested: { cardNumber: 'should-not-echo' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'cardNumber');
  assert.equal(JSON.stringify(r).includes('should-not'),
    false);
});
