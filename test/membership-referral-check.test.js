'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipReferralReward, validateReferralPolicy } =
  require('../src/lib/membership_referral_check.js');
function base(over = {}) {
  return { referrerId: 'u1', refereeId: 'u2',
    referrerTier: 'medium', refereeTier: 'entry',
    clickedAt: '2026-12-01T00:00:00+08:00',
    refereeRegisteredAt: '2026-12-02T00:00:00+08:00',
    paidAt: '2026-12-02T01:00:00+08:00',
    requestedAt: '2026-12-20T00:00:00+08:00',
    paymentConfirmed: true, orderId: 'o1',
    hostRewardDays: 7, declaredRewardDays: 7,
    rewardsThisPeriod: 2, ...over };
}
test('valid referral ready, reward is extension days never cash', () => {
  const r = checkMembershipReferralReward(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_grant_reward');
  assert.equal(r.rewardDays, 7);
  assert.equal(r.rewardKind, 'membership_extension_days');
  assert.equal(r.cashOutCents, 0);
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.rewardGranted, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('self referral and same-identity signal never rewarded', () => {
  assert.equal(checkMembershipReferralReward(
    base({ refereeId: 'u1' })).reason,
    'self_referral_never_rewarded');
  assert.equal(checkMembershipReferralReward(
    base({ sameIdentitySignal: true })).reason,
    'same_identity_signal_manual_review_first');
});
test('policy bans cash-out, transfer, pre-payment, free signup', () => {
  for (const p of [{ allowSelfReferral: true },
      { cashOutReward: true }, { transferableReward: true },
      { rewardBeforePayment: true }, { rewardFreeSignup: true },
      { unlimitedPerPeriod: true }]) {
    assert.equal(validateReferralPolicy(p).ok, false);
    assert.equal(checkMembershipReferralReward(
      base({ policy: p })).reason, 'invalid_policy');
  }
  assert.equal(validateReferralPolicy(
    { maxRewardDays: 31 }).ok, false);
  assert.equal(validateReferralPolicy(
    { maxRewardDays: 14 }).maxRewardDays, 14);
});
test('only paid referrer and paid new referee trigger reward', () => {
  assert.equal(checkMembershipReferralReward(
    base({ referrerTier: 'free' })).reason,
    'referrer_must_be_paid_member');
  assert.equal(checkMembershipReferralReward(
    base({ refereeTier: 'free' })).reason,
    'free_signup_never_triggers_reward');
  assert.equal(checkMembershipReferralReward(
    base({ refereeExistingAccount: true })).reason,
    'referee_must_be_new_account');
  assert.equal(checkMembershipReferralReward(
    base({ refereeTermKind: 'trial' })).reason,
    'only_paid_term_triggers_reward');
  assert.equal(checkMembershipReferralReward(
    base({ venue: 'market' })).reason,
    'referral_only_in_shop_never_market');
});
test('attribution window: click precedes registration, not stale', () => {
  assert.equal(checkMembershipReferralReward(base({
    clickedAt: '2026-12-03T00:00:00+08:00' })).reason,
    'referral_click_must_precede_registration');
  assert.equal(checkMembershipReferralReward(base({
    clickedAt: '2026-10-01T00:00:00+08:00' })).reason,
    'attribution_window_expired');
});
test('payment confirmation required, refund kills reward', () => {
  assert.equal(checkMembershipReferralReward(
    base({ paymentConfirmed: false })).reason,
    'payment_confirmation_and_order_required');
  assert.equal(checkMembershipReferralReward(
    base({ refunded: true })).reason,
    'refunded_or_chargeback_no_reward');
  assert.equal(checkMembershipReferralReward(
    base({ chargebackOpen: true })).reason,
    'refunded_or_chargeback_no_reward');
});
test('hold period must elapse before reward release', () => {
  const r = checkMembershipReferralReward(base({
    requestedAt: '2026-12-05T00:00:00+08:00' }));
  assert.equal(r.reason, 'reward_hold_period_not_elapsed');
  assert.equal(r.derivedReleaseAt, '2026-12-15T17:00:00.000Z');
});
test('reward days host-bounded, declared mismatch gives derived', () => {
  assert.equal(checkMembershipReferralReward(
    base({ hostRewardDays: 31 })).reason,
    'host_reward_days_out_of_bounds');
  const r = checkMembershipReferralReward(
    base({ declaredRewardDays: 30 }));
  assert.equal(r.reason, 'reward_days_mismatch');
  assert.equal(r.derivedRewardDays, 7);
});
test('per-period cap stops farming, no debt carried', () => {
  const r = checkMembershipReferralReward(
    base({ rewardsThisPeriod: 10 }));
  assert.equal(r.reason, 'per_period_reward_cap_reached');
  assert.equal(r.maxPerPeriod, 10);
});
test('idempotent by order, credential field rejected', () => {
  const r = checkMembershipReferralReward(base({
    previousReward: { orderId: 'o1', refereeId: 'u2' } }));
  assert.equal(r.decision, 'already_rewarded');
  const bad = checkMembershipReferralReward(base({
    previousReward: { orderId: 'o1', refereeId: 'u9' } }));
  assert.equal(bad.reason, 'order_id_reused_with_different_referee');
  const cred = checkMembershipReferralReward(base({
    nested: { token: 'x' } }));
  assert.equal(cred.reason, 'credential_field_rejected');
  assert.equal(cred.field, 'token');
  assert.equal(checkMembershipReferralReward(base({
    paidAt: '2026-12-02T01:00:00' })).reason,
    'timestamps_must_carry_timezone');
});
