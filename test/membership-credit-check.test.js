'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkCreditApplication, checkCreditGrant, validateCreditPolicy }
  = require('../src/lib/membership_credit_check.js');

const credit = (over = {}) => ({ creditId: 'c1', ownerId: 'u1',
  source: 'proration', status: 'active', amountCents: 1000,
  remainingCents: 1000, currency: 'USD',
  issuedAt: '2026-12-01T00:00:00Z', expiresAt: null, ...over });
const base = { userId: 'u1', orderId: 'o1', targetTier: 'entry',
  purpose: 'renewal', chargeCents: 1500, currency: 'USD',
  now: '2026-12-25T00:00:00Z', credits: [credit()], appliedOrderIds: [] };

test('applies own credit, remainder charge stays payable', () => {
  const r = checkCreditApplication(base);
  assert.equal(r.ok, true); assert.equal(r.decision, 'credit_applied');
  assert.equal(r.appliedCents, 1000);
  assert.equal(r.remainingChargeCents, 500);
  assert.equal(r.creditRemainingCents, 0);
  assert.deepEqual(r.allocations, [{ creditId: 'c1',
    appliedCents: 1000, remainingAfterCents: 0 }]);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.charge, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.cashOutCents, 0); assert.equal(r.transferable, false);
});
test('never offsets more than the charge, leftover stays on account', () => {
  const r = checkCreditApplication({ ...base, chargeCents: 600 });
  assert.equal(r.appliedCents, 600);
  assert.equal(r.remainingChargeCents, 0);
  assert.equal(r.creditRemainingCents, 400);
  assert.equal(r.allocations[0].remainingAfterCents, 400);
});
test('earliest expiry consumed first, no-expiry last', () => {
  const r = checkCreditApplication({ ...base, chargeCents: 1200, credits: [
    credit({ creditId: 'never', remainingCents: 1000 }),
    credit({ creditId: 'soon', source: 'promo', remainingCents: 500,
      amountCents: 500, expiresAt: '2027-01-01T00:00:00Z' }),
    credit({ creditId: 'later', source: 'goodwill', remainingCents: 500,
      amountCents: 500, expiresAt: '2027-06-01T00:00:00Z' }),
  ] });
  assert.deepEqual(r.allocations.map((a) => a.creditId),
    ['soon', 'later', 'never']);
  assert.equal(r.allocations[2].appliedCents, 200);
});
test('expired credit never usable and is reported, not swallowed', () => {
  const r = checkCreditApplication({ ...base, credits: [
    credit({ source: 'promo', expiresAt: '2026-12-25T00:00:00Z' })] });
  assert.equal(r.decision, 'no_credit_available');
  assert.equal(r.appliedCents, 0); assert.equal(r.expiredCents, 1000);
});
test('revoked/redeemed/zero credits excluded as inactive', () => {
  const r = checkCreditApplication({ ...base, credits: [
    credit({ creditId: 'a', status: 'revoked' }),
    credit({ creditId: 'b', status: 'redeemed', remainingCents: 0 }),
  ] });
  assert.equal(r.appliedCents, 0); assert.equal(r.inactiveCents, 1000);
});
test('other currency credit excluded and reported, never mixed', () => {
  const r = checkCreditApplication({ ...base, credits: [
    credit({ currency: 'EUR' })] });
  assert.equal(r.appliedCents, 0);
  assert.equal(r.excludedCurrencyCents, 1000);
});
test('someone elses credit refused outright', () => {
  const r = checkCreditApplication({ ...base, credits: [
    credit({ ownerId: 'u2' })] });
  assert.equal(r.ok, false); assert.equal(r.reason, 'not_own_credit');
});
test('duplicate order is idempotent, never double-offsets', () => {
  const r = checkCreditApplication({ ...base, appliedOrderIds: ['o1'] });
  assert.equal(r.ok, true); assert.equal(r.decision, 'already_applied');
  assert.equal(r.duplicate, true); assert.equal(r.appliedCents, 0);
});
test('unknown credits or history refused fail-closed', () => {
  const { credits, ...noCredits } = base;
  assert.equal(checkCreditApplication(noCredits).reason,
    'credits_unknown_refused');
  const { appliedOrderIds, ...noHist } = base;
  assert.equal(checkCreditApplication(noHist).reason,
    'applied_history_unknown_refused');
});
test('free tier and admin superset not applicable', () => {
  assert.equal(checkCreditApplication({ ...base, targetTier: 'free' }).reason,
    'free_tier_no_charge_to_offset');
  assert.equal(checkCreditApplication({ ...base, isAdmin: true }).reason,
    'admin_superset_not_applicable');
});
test('host cap limits single-order offset share', () => {
  const r = checkCreditApplication({ ...base,
    policy: { maxApplyBps: 5000 } });
  assert.equal(r.appliedCents, 750);
  assert.equal(r.remainingChargeCents, 750);
});
test('declared applied mismatch rejected with derived value', () => {
  const r = checkCreditApplication({ ...base, declaredAppliedCents: 1500 });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'declared_applied_mismatch');
  assert.equal(r.derivedAppliedCents, 1000);
});
test('policy forbids cash-out, transfer, market use, expired use', () => {
  for (const p of [{ allowCashOut: true }, { allowTransfer: true },
    { applyToMarket: true }, { allowExpiredUse: true }]) {
    assert.equal(validateCreditPolicy(p).ok, false);
    assert.equal(checkCreditApplication({ ...base, policy: p }).reason,
      'invalid_policy');
  }
  assert.equal(validateCreditPolicy({ maxApplyBps: 0 }).ok, false);
  assert.equal(validateCreditPolicy({ maxValidityDays: 9999 }).ok, false);
});
test('granted credit must expire and carry a reason', () => {
  const g = { userId: 'u1', creditId: 'g1', source: 'goodwill',
    amountCents: 500, currency: 'USD', issuedAt: '2026-12-25T00:00:00Z' };
  assert.equal(checkCreditGrant(g).reason, 'grant_reason_required');
  assert.equal(checkCreditGrant({ ...g, reason: 'outage_comp' }).reason,
    'granted_credit_must_expire');
  const ok = checkCreditGrant({ ...g, reason: 'outage_comp',
    expiresAt: '2027-06-01T00:00:00Z' });
  assert.equal(ok.ok, true); assert.equal(ok.decision, 'grant_allowed');
  assert.equal(ok.cashOutCents, 0); assert.equal(ok.transferable, false);
});
test('grant validity beyond host cap and cash-out flag refused', () => {
  const g = { userId: 'u1', creditId: 'g1', source: 'promo', reason: 'launch',
    amountCents: 500, currency: 'USD', issuedAt: '2026-12-25T00:00:00Z',
    expiresAt: '2028-06-01T00:00:00Z' };
  assert.equal(checkCreditGrant(g).reason, 'validity_too_long');
  assert.equal(checkCreditGrant({ ...g, expiresAt: '2027-06-01T00:00:00Z',
    cashOut: true }).reason, 'credit_never_cash_out_or_transfer');
});
test('proration credit may have no expiry', () => {
  const ok = checkCreditGrant({ userId: 'u1', creditId: 'g2',
    source: 'proration', amountCents: 300, currency: 'USD',
    issuedAt: '2026-12-25T00:00:00Z', expiresAt: null });
  assert.equal(ok.ok, true);
});
test('bad amounts and duplicate credit ids refused', () => {
  assert.equal(checkCreditApplication({ ...base, credits: [
    credit({ remainingCents: 2000 })] }).reason, 'bad_credit_amount');
  assert.equal(checkCreditApplication({ ...base, credits: [
    credit(), credit()] }).reason, 'bad_credit_record');
  assert.equal(checkCreditApplication({ ...base, chargeCents: 0 }).reason,
    'invalid_charge');
});
test('credential fields rejected by name only, never echoed', () => {
  const r = checkCreditApplication({ ...base, credits: [
    credit({ token: 'should-not-echo' })] });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('should-not-echo'), false);
});
