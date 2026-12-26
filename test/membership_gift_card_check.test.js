'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateGiftCardPolicy, checkGiftCard } =
  require('../scripts/membership_gift_card_check.js');
const base = { faceCents: 5000, currency: 'USD',
  codeHash: 'a'.repeat(64) };
const bought = { ...base, paymentConfirmed: true,
  orderId: 'ord-gc-1' };

test('preview without payment does not activate or charge', () => {
  const r = checkGiftCard({ ...base });
  assert.equal(r.ok, true);
  assert.equal(r.activated, false);
  assert.equal(r.charge, 0);
  assert.equal(r.remainingCents, 5000);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('payment confirmed with order activates at face value', () => {
  const r = checkGiftCard({ ...bought });
  assert.equal(r.activated, true);
  assert.equal(r.charge, 5000);
  assert.equal(r.grantsTierDirectly, false);
});
test('partial redemption keeps remainder, derived balance', () => {
  const r = checkGiftCard({ ...bought,
    alreadyRedeemedCents: 1500, redeemNowCents: 2000 });
  assert.equal(r.ok, true);
  assert.equal(r.redeemedTotalCents, 3500);
  assert.equal(r.remainingCents, 1500);
  assert.equal(r.remainderKept, true);
  assert.equal(r.appliesToCheckoutOnly, true);
  assert.equal(r.charge, 0);
});
test('declared remaining mismatch stops with derived', () => {
  const r = checkGiftCard({ ...bought, redeemNowCents: 1000,
    declaredRemainingCents: 5000 });
  assert.equal(r.ok, false);
  assert.equal(r.derived, 4000);
});
test('redemption beyond face stops, unactivated cannot redeem', () => {
  assert.equal(checkGiftCard({ ...bought,
    alreadyRedeemedCents: 4000, redeemNowCents: 2000 }).ok,
    false);
  assert.equal(checkGiftCard({ ...base,
    redeemNowCents: 100 }).ok, false);
});
test('payment without order id stops; frozen cannot redeem', () => {
  assert.equal(checkGiftCard({ ...base,
    paymentConfirmed: true }).ok, false);
  assert.equal(checkGiftCard({ ...bought, cardFrozen: true,
    redeemNowCents: 100 }).ok, false);
});
test('expiry draft none, if set at least 1825 days', () => {
  const r = checkGiftCard({ ...bought });
  assert.equal(r.expiryDays, null);
  assert.equal(r.expiryIsDraft, true);
  assert.equal(validateGiftCardPolicy(
    { expiryDays: 365 }).ok, false);
  assert.equal(validateGiftCardPolicy(
    { expiryDays: 1825 }).ok, true);
});
test('policy dark patterns rejected', () => {
  for (const p of [{ cashOutAllowed: true },
      { resaleAllowed: true }, { sellOnMarket: true },
      { maintenanceFee: true }, { grantsTierDirectly: true },
      { includesMatrixSocial: true },
      { forfeitRemainderOnPartialUse: true },
      { storeFullCode: true }]) {
    assert.equal(validateGiftCardPolicy(p).ok, false,
      JSON.stringify(p));
  }
});
test('host face, currency and code hash required', () => {
  assert.equal(checkGiftCard({ currency: 'USD',
    codeHash: 'a'.repeat(64) }).ok, false);
  assert.equal(checkGiftCard({ ...base, faceCents: 0 }).ok,
    false);
  assert.equal(checkGiftCard({ ...base, faceCents: 1.5 }).ok,
    false);
  assert.equal(checkGiftCard({ ...base, currency: 'usd' }).ok,
    false);
  assert.equal(checkGiftCard({ ...base,
    codeHash: 'plain-code' }).ok, false);
});
test('admin no purchase, venue shop/personal never market', () => {
  assert.match(checkGiftCard({ ...base, isAdmin: true })
    .reason, /admin_superset/);
  assert.equal(checkGiftCard({ ...base, venue: 'market' }).ok,
    false);
  assert.equal(checkGiftCard({ ...base,
    venue: 'personal_center' }).ok, true);
});
test('negative or fractional redemption rejected', () => {
  assert.equal(checkGiftCard({ ...bought,
    redeemNowCents: -1 }).ok, false);
  assert.equal(checkGiftCard({ ...bought,
    redeemNowCents: 1.5 }).ok, false);
});
test('full code and credential fields rejected without echo', () => {
  const r = checkGiftCard({ ...base,
    nested: { giftCardCode: 'should-not-echo' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'giftCardCode');
  assert.equal(JSON.stringify(r).includes('should-not'),
    false);
});
