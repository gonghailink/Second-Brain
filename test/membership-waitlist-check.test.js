'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipWaitlistJoin, checkMembershipWaitlistClaim,
  validateWaitlistPolicy } = require('../src/lib/membership_waitlist_check.js');
function join(over = {}) {
  return { userId: 'u1', targetTier: 'medium', capacityFull: true,
    entriesAhead: 4, declaredPosition: 5,
    joinedAt: '2026-12-25T00:00:00+08:00',
    requestedAt: '2026-12-25T00:00:00+08:00', ...over };
}
function claim(over = {}) {
  return { userId: 'u1', targetTier: 'medium', entriesAhead: 0,
    offeredAt: '2026-12-25T00:00:00+08:00',
    requestedAt: '2026-12-26T00:00:00+08:00',
    consentAt: '2026-12-25T12:00:00+08:00',
    paymentConfirmed: true, orderId: 'o1', ...over };
}
test('valid join waitlisted, position derived, no charge', () => {
  const r = checkMembershipWaitlistJoin(join());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'waitlisted');
  assert.equal(r.position, 5);
  assert.equal(r.waitEstimateGuaranteed, false);
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.membershipGranted, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('position mismatch gives derived position', () => {
  const r = checkMembershipWaitlistJoin(join({ declaredPosition: 1 }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'position_mismatch');
  assert.equal(r.derivedPosition, 5);
});
test('capacity open never fake-queues, go direct to shop', () => {
  const r = checkMembershipWaitlistJoin(join({ capacityFull: false }));
  assert.equal(r.reason, 'capacity_open_go_direct_to_shop');
});
test('policy bans pay-to-skip, transfer, auto-charge, guarantee', () => {
  for (const p of [{ payToSkip: true },
      { transferablePosition: true }, { autoChargeOnOffer: true },
      { chargeToJoin: true }, { guaranteedWait: true },
      { holdForever: true }]) {
    assert.equal(validateWaitlistPolicy(p).ok, false);
    assert.equal(checkMembershipWaitlistJoin(join({ policy: p })).reason,
      'invalid_policy');
  }
  assert.equal(validateWaitlistPolicy(
    { claimWindowHours: 12 }).ok, false);
  assert.equal(validateWaitlistPolicy(
    { claimWindowHours: 168 }).claimWindowHours, 168);
});
test('free tier and admin never waitlist, market rejected', () => {
  assert.equal(checkMembershipWaitlistJoin(
    join({ targetTier: 'free' })).reason, 'free_tier_no_waitlist');
  assert.equal(checkMembershipWaitlistJoin(
    join({ isAdmin: true })).reason, 'admin_superset_no_waitlist');
  assert.equal(checkMembershipWaitlistJoin(
    join({ venue: 'market' })).reason,
    'waitlist_only_in_shop_never_market');
});
test('duplicate entry idempotent, other tier stops', () => {
  const same = checkMembershipWaitlistJoin(join({
    existingEntry: { targetTier: 'medium' } }));
  assert.equal(same.decision, 'already_waitlisted');
  const other = checkMembershipWaitlistJoin(join({
    existingEntry: { targetTier: 'advanced' } }));
  assert.equal(other.reason, 'already_waitlisted_for_other_tier');
});
test('timestamps need timezone, joined not in future', () => {
  assert.equal(checkMembershipWaitlistJoin(
    join({ joinedAt: '2026-12-25T00:00:00' })).reason,
    'timestamps_must_carry_timezone');
  assert.equal(checkMembershipWaitlistJoin(join({
    joinedAt: '2026-12-26T00:00:00+08:00' })).reason,
    'joined_at_in_future');
});
test('valid claim ready, expiry derived from window', () => {
  const r = checkMembershipWaitlistClaim(claim());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_claim_membership');
  assert.equal(r.position, 1);
  assert.equal(r.offerExpiresAt, '2026-12-27T16:00:00.000Z');
  assert.equal(r.charge, 0); assert.equal(r.membershipGranted, false);
});
test('not at front cannot claim, no skipping ahead', () => {
  const r = checkMembershipWaitlistClaim(claim({ entriesAhead: 2 }));
  assert.equal(r.reason, 'not_at_front_of_queue');
  assert.equal(r.derivedPosition, 3);
});
test('expired claim window rejoins at tail', () => {
  const r = checkMembershipWaitlistClaim(claim({
    requestedAt: '2026-12-29T00:00:00+08:00',
    consentAt: '2026-12-28T00:00:00+08:00' }));
  assert.equal(r.reason, 'claim_window_expired_rejoin_at_tail');
  const bad = checkMembershipWaitlistClaim(claim({
    declaredOfferExpiresAt: '2027-01-25T00:00:00+08:00' }));
  assert.equal(bad.reason, 'offer_expiry_mismatch');
});
test('claim needs fresh consent and payment confirmation', () => {
  assert.equal(checkMembershipWaitlistClaim(claim({
    consentAt: '2026-12-24T00:00:00+08:00' })).reason,
    'fresh_claim_consent_required');
  assert.equal(checkMembershipWaitlistClaim(
    claim({ paymentConfirmed: false })).reason,
    'payment_confirmation_and_order_required');
  assert.equal(checkMembershipWaitlistClaim(
    claim({ outstandingDebtCents: 100 })).reason,
    'outstanding_debt_settle_first');
});
test('claim idempotent by order, credential field rejected', () => {
  const r = checkMembershipWaitlistClaim(claim({
    previousClaim: { orderId: 'o1', targetTier: 'medium' } }));
  assert.equal(r.decision, 'already_claimed');
  const bad = checkMembershipWaitlistClaim(claim({
    previousClaim: { orderId: 'o1', targetTier: 'advanced' } }));
  assert.equal(bad.reason, 'order_id_reused_with_different_tier');
  const cred = checkMembershipWaitlistJoin(join({
    nested: { token: 'x' } }));
  assert.equal(cred.reason, 'credential_field_rejected');
  assert.equal(cred.field, 'token');
});
