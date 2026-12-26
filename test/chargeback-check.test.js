'use strict';
const assert = require('node:assert');
const { validateChargebackPolicy, evidenceChecklist, openChargeback,
  resolveChargeback } = require('../src/lib/chargeback_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const OPENED = '2026-12-24T23:00:00+08:00';
const DEADLINE = '2027-01-03T23:00:00+08:00';
const PERIOD_END = '2027-01-24T23:00:00+08:00';
const open = (over = {}) => openChargeback({ disputeId: 'dp1', orderId: 'ord1',
  memberId: 'u1', tier: 'medium', reasonCode: 'general',
  openedAt: OPENED, evidenceDeadline: DEADLINE, ...over });
const resolve = (over = {}) => resolveChargeback({ disputeId: 'dp1',
  memberId: 'u1', tier: 'medium', outcome: 'won', openedAt: OPENED,
  resolvedAt: '2026-12-29T23:00:00+08:00', periodEnd: PERIOD_END, ...over });
t('policy clean', () => assert.strictEqual(validateChargebackPolicy({}).ok, true));
t('policy rejects auto ban delete silent recharge fee blacklist', () => {
  const r = validateChargebackPolicy({ autoBanOnChargeback: true,
    chargebackDeletesData: true, silentDispute: true, rechargeSameMethod: true,
    userPaysDisputeFee: true, blacklistOnFirstChargeback: true,
    evidenceIncludesContent: true, repurchaseAtMarket: true });
  assert.strictEqual(r.errors.length, 8); });
t('paid tier suspended to free switches auto closed data kept', () => {
  const r = open({ singleGrants: ['finance_center'] });
  assert.strictEqual(r.decision, 'suspend_paid_tier');
  assert.strictEqual(r.effectiveTier, 'free');
  assert.ok(r.closed.length > 0); assert.ok(!r.closed.includes('chart_basic'));
  assert.strictEqual(r.manualSteps, 0); assert.strictEqual(r.dataRetained, true);
  assert.strictEqual(r.deleteContent, false); assert.strictEqual(r.autoBan, false);
  assert.strictEqual(r.noticeRequired, true); assert.strictEqual(r.repurchaseGoTo, 'shop');
  assert.strictEqual(r.price, null); assert.strictEqual(r.sellable, 0); });
t('reserved off stays off during dispute', () =>
  assert.ok(open({ tier: 'advanced' }).reservedStillOff.includes('matrix_social')));
t('duplicate dispute id idempotent no double suspend', () => {
  const r = open({ knownDisputeIds: ['dp1'] });
  assert.strictEqual(r.decision, 'duplicate_dispute_idempotent');
  assert.strictEqual(r.action, 'none'); });
t('admin superset unaffected record only', () =>
  assert.strictEqual(open({ isAdmin: true }).reason, 'admin_superset_unaffected'));
t('free tier and admin grant not suspended', () => {
  assert.strictEqual(open({ tier: 'free' }).reason, 'no_paid_membership_to_suspend');
  assert.strictEqual(open({ orderSource: 'admin_grant' }).reason,
    'no_paid_membership_to_suspend'); });
t('expired or cancelled membership record only', () => {
  assert.strictEqual(open({ membershipState: 'expired' }).reason,
    'membership_already_not_active');
  assert.strictEqual(open({ membershipState: 'cancelled' }).action, 'record_only'); });
t('fraud reason security actions not ban', () => {
  const r = open({ reasonCode: 'fraudulent' });
  assert.ok(r.securityActions.includes('suggest_password_reset'));
  assert.strictEqual(r.autoBan, false); });
t('cancelled-subscription evidence checklist metadata only', () => {
  const list = evidenceChecklist('subscription_cancelled');
  assert.ok(list.includes('auto_renew_consent'));
  assert.ok(list.includes('pre_charge_notice'));
  assert.strictEqual(open({ reasonCode: 'subscription_cancelled' })
    .evidenceContentExcluded, true); });
t('evidence days derived from deadline', () =>
  assert.strictEqual(open().evidenceDaysLeft, 10));
t('repeat chargebacks manual review threshold configurable', () => {
  assert.strictEqual(open({ priorChargebackCount: 2 }).manualReview, true);
  assert.strictEqual(open({ priorChargebackCount: 2,
    policy: { repeatReviewThreshold: 5 } }).manualReview, false);
  assert.strictEqual(validateChargebackPolicy({ repeatReviewThreshold: 1 }).ok, false); });
t('won restores tier switches and extends period by suspended days', () => {
  const r = resolve();
  assert.strictEqual(r.decision, 'restore_tier');
  assert.strictEqual(r.effectiveTier, 'medium');
  assert.ok(r.opened.length > 0); assert.strictEqual(r.extensionDays, 5);
  assert.strictEqual(r.newPeriodEnd, '2027-01-29T15:00:00.000Z'); });
t('withdrawn also restores', () =>
  assert.strictEqual(resolve({ outcome: 'withdrawn' }).decision, 'restore_tier'));
t('lost stays free no debt no recharge repurchase at shop', () => {
  const r = resolve({ outcome: 'lost' });
  assert.strictEqual(r.decision, 'stay_free'); assert.strictEqual(r.debt, 0);
  assert.strictEqual(r.charge, 0); assert.strictEqual(r.canRepurchase, true);
  assert.strictEqual(r.repurchaseGoTo, 'shop'); assert.strictEqual(r.autoBan, false); });
t('won with no remaining period record only', () =>
  assert.strictEqual(resolve({ periodEnd: OPENED }).reason,
    'no_remaining_period_to_restore'));
t('bad ids tier reason times rejected', () => {
  assert.strictEqual(open({ disputeId: '' }).reason, 'missing_ids');
  assert.strictEqual(open({ tier: 'gold' }).reason, 'unknown_tier');
  assert.strictEqual(open({ reasonCode: 'angry' }).reason, 'unknown_reason_code');
  assert.strictEqual(open({ evidenceDeadline: OPENED }).reason, 'bad_evidence_deadline');
  assert.strictEqual(resolve({ outcome: 'maybe' }).reason, 'unknown_outcome');
  assert.strictEqual(resolve({ resolvedAt: '2026-12-20T23:00:00+08:00' }).reason,
    'bad_dispute_times'); });
t('credential field rejected no echo', () => {
  const r = open({ cardNumber: 'x' });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.strictEqual(r.field, 'cardNumber'); });
console.log(n + '/18 pass');
