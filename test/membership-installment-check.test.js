'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipInstallment, validateInstallmentPolicy } =
  require('../src/lib/membership_installment_check.js');
function plan(over = {}) {
  // medium 年费宿主下发 36000 分 + 明示费用 0，12 期每月 3000
  const schedule = [];
  for (let i = 0; i < 12; i++) {
    const m = String(((11 + i) % 12) + 1).padStart(2, '0');
    const y = 2026 + Math.floor((11 + i) / 12);
    schedule.push({ seq: i + 1, amountCents: 3000,
      dueAt: `${y}-${m}-25T00:00:00+08:00` });
  }
  return { userId: 'u1', targetTier: 'medium',
    totalCents: 36000, feeCents: 0, declaredGrandTotalCents: 36000,
    installmentCount: 12, schedule,
    requestedAt: '2026-12-25T00:00:00+08:00',
    membershipExpiresAt: '2027-12-25T00:00:00+08:00',
    consentAt: '2026-12-25T00:00:00+08:00',
    consentGrandTotalCents: 36000, consentInstallmentCount: 12,
    paymentConfirmed: true, orderId: 'o1', firstPaymentCents: 3000,
    ...over };
}
test('valid plan ready, totals derived, early payoff no penalty', () => {
  const r = checkMembershipInstallment(plan());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_start_installment');
  assert.equal(r.grandTotalCents, 36000);
  assert.equal(r.remainingCents, 33000);
  assert.equal(r.earlyPayoffCents, 33000);
  assert.equal(r.earlyPayoffPenaltyCents, 0);
  assert.equal(r.onMissedInstallment, 'dunning_flow_data_retained');
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.membershipGranted, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('disclosed fee joins grand total, mismatch gives derived', () => {
  const s = plan().schedule.map((x) => ({ ...x, amountCents: 3050 }));
  const r = checkMembershipInstallment(plan({ feeCents: 600,
    declaredGrandTotalCents: 36600, schedule: s,
    consentGrandTotalCents: 36600, firstPaymentCents: 3050 }));
  assert.equal(r.ok, true); assert.equal(r.grandTotalCents, 36600);
  const bad = checkMembershipInstallment(plan({ feeCents: 600 }));
  assert.equal(bad.reason, 'grand_total_mismatch');
  assert.equal(bad.derivedGrandTotalCents, 36600);
});
test('schedule sum, seq, gap and term bounds enforced', () => {
  const s1 = plan().schedule; s1[11] = { ...s1[11], amountCents: 2999 };
  assert.equal(checkMembershipInstallment(plan({ schedule: s1 })).reason,
    'schedule_sum_mismatch');
  const s2 = plan().schedule; s2[3] = { ...s2[3], seq: 9 };
  assert.equal(checkMembershipInstallment(plan({ schedule: s2 })).reason,
    'schedule_seq_must_be_contiguous');
  const s3 = plan().schedule;
  s3[1] = { ...s3[1], dueAt: '2026-12-30T00:00:00+08:00' };
  assert.equal(checkMembershipInstallment(plan({ schedule: s3 })).reason,
    'schedule_gap_out_of_bounds');
  assert.equal(checkMembershipInstallment(plan(
    { membershipExpiresAt: '2027-06-25T00:00:00+08:00' })).reason,
    'installments_must_end_within_membership_term');
  assert.equal(checkMembershipInstallment(plan(
    { schedule: plan().schedule.slice(0, 11) })).reason,
    'schedule_must_match_installment_count');
});
test('count capped, cap configurable within bounds', () => {
  assert.equal(checkMembershipInstallment(plan(
    { installmentCount: 13 })).reason,
    'installment_count_over_cap');
  assert.equal(validateInstallmentPolicy(
    { maxInstallments: 24 }).ok, true);
  assert.equal(validateInstallmentPolicy(
    { maxInstallments: 99 }).ok, false);
  assert.equal(checkMembershipInstallment(plan(
    { installmentCount: 1 })).reason,
    'installment_count_at_least_two');
});
test('free, admin, market venue rejected', () => {
  assert.equal(checkMembershipInstallment(plan(
    { targetTier: 'free' })).reason, 'free_tier_no_installment');
  assert.equal(checkMembershipInstallment(plan(
    { isAdmin: true })).reason, 'admin_superset_no_installment');
  assert.equal(checkMembershipInstallment(plan(
    { venue: 'market' })).reason,
    'installment_only_in_shop_never_market');
});
test('consent binds grand total and count', () => {
  assert.equal(checkMembershipInstallment(plan(
    { consentGrandTotalCents: 35000 })).reason,
    'installment_consent_terms_mismatch');
  assert.equal(checkMembershipInstallment(plan(
    { consentInstallmentCount: 6 })).reason,
    'installment_consent_terms_mismatch');
  assert.equal(checkMembershipInstallment(plan(
    { consentAt: '2026-12-26T00:00:00+08:00' })).reason,
    'installment_consent_required');
});
test('first payment must match schedule and be confirmed', () => {
  assert.equal(checkMembershipInstallment(plan(
    { firstPaymentCents: 2999 })).reason,
    'first_payment_must_match_schedule');
  assert.equal(checkMembershipInstallment(plan(
    { paymentConfirmed: false })).reason,
    'first_payment_confirmation_and_order_required');
});
test('no stacking, debt/chargeback/ban settle first', () => {
  assert.equal(checkMembershipInstallment(plan(
    { hasActiveInstallmentPlan: true })).reason,
    'active_installment_plan_exists_no_stacking');
  assert.equal(checkMembershipInstallment(plan(
    { outstandingDebtCents: 100 })).reason,
    'outstanding_debt_settle_first');
  assert.equal(checkMembershipInstallment(plan(
    { chargebackOpen: true })).reason,
    'open_chargeback_settle_first');
  assert.equal(checkMembershipInstallment(plan(
    { accountBanned: true })).reason,
    'banned_account_use_appeal_first');
});
test('same order idempotent, reused with different terms rejected', () => {
  const prev = { orderId: 'o1', grandTotalCents: 36000,
    installmentCount: 12 };
  assert.equal(checkMembershipInstallment(plan(
    { previousPlan: prev })).decision, 'already_started');
  assert.equal(checkMembershipInstallment(plan(
    { previousPlan: { ...prev, installmentCount: 6 } })).reason,
    'order_id_reused_with_different_plan');
});
test('policy bans hidden fees, payoff penalty, pre-activation', () => {
  for (const p of [{ hiddenInterest: true }, { hiddenFees: true },
    { earlyPayoffPenalty: true },
    { activationBeforeFirstPayment: true },
    { allowStackedPlans: true }, { outlivesMembershipTerm: true }])
    assert.equal(validateInstallmentPolicy(p).ok, false);
  assert.equal(checkMembershipInstallment(plan(
    { policy: { hiddenInterest: true } })).reason, 'invalid_policy');
});
test('credential fields rejected by name only, tz required', () => {
  const r = checkMembershipInstallment(plan({ cardNumber: 'x' }));
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'cardNumber');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
  assert.equal(checkMembershipInstallment(plan(
    { requestedAt: '2026-12-25T00:00:00' })).reason,
    'timestamps_must_carry_timezone');
});
