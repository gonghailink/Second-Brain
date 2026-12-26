'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipReactivation, validateReactivationPolicy } =
  require('../src/lib/membership_reactivation_check.js');
function back(over = {}) {
  // 上一段 medium 2026-11-25 到期，12-25 回来：空档 30 天
  return { userId: 'u1', previousTier: 'medium', currentTier: 'free',
    requestedTier: 'medium', previousSource: 'paid',
    previousTermEndedAt: '2026-11-25T00:00:00+08:00',
    requestedAt: '2026-12-25T00:00:00+08:00',
    paymentConfirmed: true, orderId: 'o1', dataRetained: true,
    paidMonthsBefore: 8, ...over };
}
test('within window paid return keeps continuity, grants nothing here', () => {
  const r = checkMembershipReactivation(back());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_reactivate_with_continuity');
  assert.equal(r.gapDays, 30); assert.equal(r.continuityPreserved, true);
  assert.equal(r.paidMonthsCarried, 8); assert.equal(r.manualSteps, 0);
  assert.equal(r.switchesAutoOpen, true);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.charge, 0); assert.equal(r.gapChargeCents, 0);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.destination, 'shop');
  assert.equal(r.membershipGranted, false);
});
test('beyond window or non-paid previous is new purchase, tenure reset', () => {
  const late = checkMembershipReactivation(back(
    { requestedAt: '2027-06-25T00:00:00+08:00' }));
  assert.equal(late.decision, 'ready_to_reactivate_as_new_purchase');
  assert.equal(late.continuityPreserved, false);
  assert.equal(late.paidMonthsCarried, 0);
  const trial = checkMembershipReactivation(back(
    { previousSource: 'trial' }));
  assert.equal(trial.continuityPreserved, false);
  assert.equal(trial.paidMonthsCarried, 0);
  const wide = checkMembershipReactivation(back(
    { requestedAt: '2027-03-25T00:00:00+08:00',
      policy: { continuityWindowDays: 365 } }));
  assert.equal(wide.continuityPreserved, true);
  assert.equal(validateReactivationPolicy(
    { continuityWindowDays: 999 }).ok, false);
});
test('term not ended goes undo-cancel, active needs no reactivation', () => {
  assert.equal(checkMembershipReactivation(back(
    { requestedAt: '2026-11-20T00:00:00+08:00' })).reason,
    'term_not_ended_use_undo_cancel_no_double_charge');
  assert.equal(checkMembershipReactivation(back(
    { currentTier: 'entry' })).reason,
    'already_active_no_reactivation_needed');
  assert.equal(checkMembershipReactivation(back(
    { previousTier: 'free' })).reason, 'previous_paid_tier_required');
});
test('new cycle needs payment confirmation and order id', () => {
  assert.equal(checkMembershipReactivation(back(
    { paymentConfirmed: false })).reason,
    'payment_confirmation_and_order_required');
  const noOrder = back(); delete noOrder.orderId;
  assert.equal(checkMembershipReactivation(noOrder).reason,
    'payment_confirmation_and_order_required');
});
test('gap never back-billed, no fee, no new trial, policy locked', () => {
  assert.equal(checkMembershipReactivation(back(
    { gapChargeCents: 500 })).reason, 'gap_period_never_back_billed');
  assert.equal(checkMembershipReactivation(back(
    { requestsTrial: true })).reason, 'reactivation_no_new_trial');
  for (const p of [{ reactivationFee: true }, { backBillGap: true },
      { grantNewTrial: true }, { restoreAutoRenewSilently: true },
      { deleteDataWhileExpired: true }, { penalizeReturning: true }])
    assert.equal(validateReactivationPolicy(p).ok, false);
});
test('declared gap must match derived', () => {
  assert.equal(checkMembershipReactivation(back(
    { declaredGapDays: 30 })).ok, true);
  const r = checkMembershipReactivation(back({ declaredGapDays: 5 }));
  assert.equal(r.reason, 'gap_days_mismatch');
  assert.equal(r.derivedGapDays, 30);
});
test('auto-renew needs fresh consent bound to tier', () => {
  assert.equal(checkMembershipReactivation(back(
    { autoRenew: true })).reason, 'auto_renew_fresh_consent_required');
  assert.equal(checkMembershipReactivation(back({ autoRenew: true,
    autoRenewConsentAt: '2026-11-01T00:00:00+08:00',
    autoRenewConsentTier: 'medium' })).reason,
    'auto_renew_consent_must_be_fresh');
  assert.equal(checkMembershipReactivation(back({ autoRenew: true,
    autoRenewConsentAt: '2026-12-25T00:00:00+08:00',
    autoRenewConsentTier: 'entry' })).reason,
    'auto_renew_consent_tier_mismatch');
  const ok = checkMembershipReactivation(back({ autoRenew: true,
    autoRenewConsentAt: '2026-12-25T00:00:00+08:00',
    autoRenewConsentTier: 'medium' }));
  assert.equal(ok.ok, true); assert.equal(ok.autoRenew, true);
  assert.equal(checkMembershipReactivation(back()).autoRenew, false);
});
test('debt, chargeback, ban and unconfirmed data block first', () => {
  assert.equal(checkMembershipReactivation(back(
    { outstandingDebtCents: 100 })).reason,
    'outstanding_debt_settle_first');
  assert.equal(checkMembershipReactivation(back(
    { chargebackOpen: true })).reason, 'open_chargeback_settle_first');
  assert.equal(checkMembershipReactivation(back(
    { accountBanned: true })).reason, 'banned_account_use_appeal_first');
  assert.equal(checkMembershipReactivation(back(
    { dataRetained: false })).reason,
    'data_retention_must_be_confirmed');
});
test('same order idempotent, reused order with new tier refused', () => {
  const prev = { orderId: 'o1', tier: 'medium' };
  assert.equal(checkMembershipReactivation(back(
    { previousReactivation: prev })).decision, 'already_reactivated');
  assert.equal(checkMembershipReactivation(back(
    { previousReactivation: { orderId: 'o1', tier: 'entry' } })).reason,
    'order_id_reused_with_different_tier');
});
test('tier change on return allowed, free/admin/market refused', () => {
  assert.equal(checkMembershipReactivation(back(
    { requestedTier: 'entry' })).ok, true);
  assert.equal(checkMembershipReactivation(back(
    { requestedTier: 'free' })).reason, 'requested_paid_tier_required');
  assert.equal(checkMembershipReactivation(back(
    { isAdmin: true })).reason, 'admin_superset_no_reactivation');
  assert.equal(checkMembershipReactivation(back(
    { venue: 'market' })).reason,
    'reactivation_only_in_shop_never_market');
  assert.equal(checkMembershipReactivation(back(
    { previousTermEndedAt: '2026-11-25T00:00:00' })).reason,
    'timestamps_must_carry_timezone');
});
test('credential fields rejected without echo', () => {
  const r = checkMembershipReactivation(
    { ...back(), nested: { cardNumber: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'cardNumber');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
