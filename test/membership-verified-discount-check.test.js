'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipVerifiedDiscount,
  validateVerifiedDiscountPolicy } =
  require('../src/lib/membership_verified_discount_check.js');
function claim(over = {}) {
  return { userId: 'u1', tier: 'medium', termSource: 'paid',
    category: 'student', declaredDiscountBps: 1500,
    policy: { discountBpsByCategory: { student: 1500, teacher: 1000 } },
    requestedAt: '2026-12-25T00:00:00+08:00',
    effectiveAt: '2027-01-25T00:00:00+08:00',
    consentAt: '2026-12-24T12:00:00+08:00',
    consentCategory: 'student', consentDiscountBps: 1500,
    verification: { status: 'verified', verifierType: 'third_party',
      verifiedAt: '2026-12-20T00:00:00+08:00',
      expiresAt: '2027-06-20T00:00:00+08:00' },
    claimId: 'c1', ...over };
}
test('valid claim ready, derived bps, no charge no retroactive', () => {
  const r = checkMembershipVerifiedDiscount(claim());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_apply_verified_discount');
  assert.equal(r.discountBps, 1500);
  assert.equal(r.retroactiveRefundCents, 0);
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.discountApplied, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('declared bps mismatch gives derived value', () => {
  const r = checkMembershipVerifiedDiscount(
    claim({ declaredDiscountBps: 2000 }));
  assert.equal(r.reason, 'discount_bps_mismatch');
  assert.equal(r.derivedDiscountBps, 1500);
});
test('policy bans stacking, retroactive, unlock, cap raise', () => {
  const p = validateVerifiedDiscountPolicy({
    discountBpsByCategory: { student: 2500 },
    stackWithCoupon: true, retroactiveRefund: true, maxBps: 3000 });
  assert.equal(p.ok, false);
  assert.ok(p.errors.includes('never_stack_with_coupon'));
  assert.ok(p.errors.includes('never_retroactive_refund'));
  assert.ok(p.errors.some((e) => e.startsWith('max_bps')));
  assert.ok(p.errors.some((e) => e.startsWith('discount_bps_invalid')));
});
test('expired verification before effective must reverify', () => {
  const r = checkMembershipVerifiedDiscount(claim({
    verification: { status: 'verified', verifierType: 'host',
      verifiedAt: '2026-12-20T00:00:00+08:00',
      expiresAt: '2027-01-01T00:00:00+08:00' } }));
  assert.equal(r.reason,
    'verification_expires_before_effective_reverify_first');
});
test('unverified, unknown category, free, trial rejected', () => {
  assert.equal(checkMembershipVerifiedDiscount(claim({
    verification: { status: 'pending', verifierType: 'host',
      verifiedAt: '2026-12-20T00:00:00+08:00',
      expiresAt: '2027-06-20T00:00:00+08:00' } })).reason,
    'verification_must_be_verified_by_host');
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ category: 'vip' })).reason, 'unknown_discount_category');
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ tier: 'free' })).reason, 'free_tier_no_verified_discount');
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ termSource: 'trial' })).reason,
    'non_paid_term_no_verified_discount');
});
test('never stacks with coupon or loyalty', () => {
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ couponApplied: true })).reason, 'never_stack_with_coupon');
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ loyaltyApplied: true })).reason, 'never_stack_with_loyalty');
});
test('effective must be future cycle, consent bound to terms', () => {
  assert.equal(checkMembershipVerifiedDiscount(claim({
    effectiveAt: '2026-12-24T00:00:00+08:00' })).reason,
    'discount_effective_next_cycle_only_never_retroactive');
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ consentDiscountBps: 1000 })).reason,
    'fresh_consent_bound_to_category_and_bps_required');
});
test('sensitive proof fields rejected by name only', () => {
  const r = checkMembershipVerifiedDiscount(
    claim({ verification: { status: 'verified', studentId: 'x' } }));
  assert.equal(r.reason, 'sensitive_field_rejected');
  assert.equal(r.field, 'studentId');
});
test('idempotent claim, same id different terms rejected', () => {
  const prev = { claimId: 'c1', category: 'student',
    tier: 'medium', discountBps: 1500 };
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ previousClaim: prev })).decision, 'already_claimed');
  assert.equal(checkMembershipVerifiedDiscount(claim({
    previousClaim: { ...prev, discountBps: 1000 } })).reason,
    'claim_id_reused_with_different_terms');
});
test('market venue, debt, chargeback blocked', () => {
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ venue: 'market' })).reason,
    'verified_discount_only_in_shop_never_market');
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ outstandingDebtCents: 5 })).reason,
    'outstanding_debt_settle_first');
  assert.equal(checkMembershipVerifiedDiscount(
    claim({ chargebackOpen: true })).reason,
    'open_chargeback_settle_first');
});
