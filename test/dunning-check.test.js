'use strict';
const assert = require('node:assert');
const { validateDunningPolicy, planRetry, resolveDunning } =
  require('../src/lib/dunning_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const FAILED = '2026-12-24T23:00:00+08:00';
const PERIOD_END = '2026-12-24T23:00:00+08:00';
const plan = (over = {}) => planRetry({ attemptId: 'at1', memberId: 'u1',
  tier: 'medium', declineCode: 'insufficient_funds', failedAttempts: 1,
  failedAt: FAILED, periodEnd: PERIOD_END, autoRenewConsent: true, ...over });
const resolve = (over = {}) => resolveDunning({ memberId: 'u1',
  tier: 'medium', outcome: 'success', resolvedAt: '2026-12-26T23:00:00+08:00',
  periodEnd: PERIOD_END, newPeriodEnd: '2027-01-24T23:00:00+08:00',
  paymentConfirmed: true, ...over });
t('policy clean', () => assert.strictEqual(validateDunningPolicy({}).ok, true));
t('policy rejects cutoff silent cancel hard delete latefee market', () => {
  const r = validateDunningPolicy({ immediateCutoffOnFirstFailure: true,
    silentRetry: true, retryAfterCancel: true, retryWithoutConsent: true,
    retryHardDeclineSameMethod: true, deleteDataOnFailure: true,
    basicLockedDuringDunning: true, resetRetryCountOnMethodUpdate: true,
    chargeLateFee: true, repurchaseAtMarket: true });
  assert.strictEqual(r.errors.length, 10); });
t('policy config bounds enforced', () => {
  assert.strictEqual(validateDunningPolicy({ maxRetryAttempts: 0 }).ok, false);
  assert.strictEqual(validateDunningPolicy({ maxRetryAttempts: 6 }).ok, false);
  assert.strictEqual(validateDunningPolicy(
    { retryIntervalDays: [3, 3, 7] }).ok, false);
  assert.strictEqual(validateDunningPolicy({ graceDays: 0 }).ok, false);
  assert.strictEqual(validateDunningPolicy({ maxRetryAttempts: 2,
    retryIntervalDays: [2, 5], graceDays: 10 }).ok, true); });
t('first soft failure schedules retry tier kept in grace', () => {
  const r = plan();
  assert.strictEqual(r.decision, 'schedule_retry');
  assert.strictEqual(r.effectiveTier, 'medium');
  assert.strictEqual(r.retryNumber, 1);
  assert.strictEqual(r.retriesRemainingAfterThis, 2);
  assert.strictEqual(r.nextRetryAt, '2026-12-25T15:00:00.000Z');
  assert.strictEqual(r.graceEndsAt, '2027-01-07T15:00:00.000Z');
  assert.strictEqual(r.noticeRequired, true);
  assert.strictEqual(r.updatePaymentPrompt, true);
  assert.strictEqual(r.dataRetained, true); assert.strictEqual(r.lateFee, 0);
  assert.strictEqual(r.price, null); assert.strictEqual(r.sellable, 0); });
t('retry intervals escalate 1 3 7 configurable', () => {
  assert.strictEqual(plan({ failedAttempts: 2 }).nextRetryAt,
    '2026-12-27T15:00:00.000Z');
  assert.strictEqual(plan({ failedAttempts: 3 }).nextRetryAt,
    '2026-12-31T15:00:00.000Z');
  assert.strictEqual(plan({ policy: { maxRetryAttempts: 1,
    retryIntervalDays: [2], graceDays: 10 } }).nextRetryAt,
    '2026-12-26T15:00:00.000Z'); });
t('retries exhausted expire after grace switches preview data kept', () => {
  const r = plan({ failedAttempts: 4, singleGrants: ['finance_center'] });
  assert.strictEqual(r.decision, 'retries_exhausted');
  assert.strictEqual(r.effectiveTier, 'medium');
  assert.strictEqual(r.effectiveTierAfterGrace, 'free');
  assert.ok(r.closedAfterGrace.length > 0);
  assert.ok(!r.closedAfterGrace.includes('chart_basic'));
  assert.strictEqual(r.manualSteps, 0); assert.strictEqual(r.deleteContent, false);
  assert.strictEqual(r.repurchaseGoTo, 'shop'); });
t('reserved off stays off on exhaustion', () =>
  assert.ok(plan({ tier: 'advanced', failedAttempts: 4 })
    .reservedStillOff.includes('matrix_social')));
t('hard decline never retries same method awaits update', () => {
  const r = plan({ declineCode: 'stolen_card' });
  assert.strictEqual(r.decision, 'stop_retry_hard_decline');
  assert.strictEqual(r.declineKind, 'hard');
  assert.strictEqual(r.effectiveTier, 'medium');
  assert.strictEqual(r.tierKeptUntil, r.graceEndsAt); });
t('payment method update allows immediate retry cap not reset', () => {
  const r = plan({ declineCode: 'account_closed', failedAttempts: 3,
    paymentMethodUpdated: true });
  assert.strictEqual(r.decision, 'schedule_retry_immediate');
  assert.strictEqual(r.nextRetryAt, '2026-12-24T15:00:00.000Z');
  assert.strictEqual(r.retriesRemainingAfterThis, 0); });
t('cancelled or no consent never retries', () => {
  assert.strictEqual(plan({ cancelled: true }).decision, 'stop_retry_no_consent');
  assert.strictEqual(plan({ cancelled: true }).reason, 'owner_cancelled');
  assert.strictEqual(plan({ autoRenewConsent: false }).reason,
    'no_auto_renew_consent');
  assert.strictEqual(plan({ autoRenewConsent: undefined }).action, 'no_retry'); });
t('duplicate attempt id idempotent', () => {
  const r = plan({ knownAttemptIds: ['at1'] });
  assert.strictEqual(r.decision, 'duplicate_attempt_idempotent');
  assert.strictEqual(r.action, 'none'); });
t('admin free and admin grant record only', () => {
  assert.strictEqual(plan({ isAdmin: true }).reason, 'admin_superset_unaffected');
  assert.strictEqual(plan({ tier: 'free' }).reason, 'no_paid_membership_to_renew');
  assert.strictEqual(plan({ orderSource: 'admin_grant' }).action, 'record_only'); });
t('next retry beyond grace exhausts instead of scheduling late', () => {
  const r = plan({ failedAttempts: 3,
    policy: { maxRetryAttempts: 3, retryIntervalDays: [1, 3, 7], graceDays: 3 } });
  assert.strictEqual(r.decision, 'retries_exhausted');
  assert.strictEqual(r.reason, 'next_retry_beyond_grace'); });
t('success continues tier switches auto new period', () => {
  const r = resolve({ singleGrants: ['finance_center'] });
  assert.strictEqual(r.decision, 'continue_tier');
  assert.strictEqual(r.effectiveTier, 'medium');
  assert.ok(r.opened.length > 0); assert.strictEqual(r.manualSteps, 0);
  assert.strictEqual(r.newPeriodEnd, '2027-01-24T15:00:00.000Z');
  assert.strictEqual(r.charge, 0); assert.strictEqual(r.price, null); });
t('success requires payment confirmation and future period', () => {
  assert.strictEqual(resolve({ paymentConfirmed: false }).reason,
    'payment_confirmation_required');
  assert.strictEqual(resolve({ newPeriodEnd: PERIOD_END }).reason,
    'bad_new_period_end'); });
t('final failure expires to free data kept repurchase at shop', () => {
  const r = resolve({ outcome: 'final_failure' });
  assert.strictEqual(r.decision, 'expire_to_free');
  assert.strictEqual(r.effectiveTier, 'free');
  assert.ok(r.closed.length > 0); assert.strictEqual(r.manualSteps, 0);
  assert.strictEqual(r.dataRetained, true); assert.strictEqual(r.lateFee, 0);
  assert.strictEqual(r.canRepurchase, true);
  assert.strictEqual(r.repurchaseGoTo, 'shop'); });
t('owner cancelled resolve stops retry tier kept to period end', () => {
  const r = resolve({ outcome: 'owner_cancelled' });
  assert.strictEqual(r.decision, 'stop_retry_owner_cancelled');
  assert.strictEqual(r.tierKeptUntil, '2026-12-24T15:00:00.000Z');
  assert.strictEqual(r.charge, 0); });
t('bad ids tier decline attempts times outcome rejected', () => {
  assert.strictEqual(plan({ attemptId: '' }).reason, 'missing_ids');
  assert.strictEqual(plan({ tier: 'gold' }).reason, 'unknown_tier');
  assert.strictEqual(plan({ declineCode: 'angry' }).reason, 'unknown_decline_code');
  assert.strictEqual(plan({ failedAttempts: 0 }).reason, 'bad_failed_attempts');
  assert.strictEqual(plan({ failedAttempts: 1.5 }).reason, 'bad_failed_attempts');
  assert.strictEqual(plan({ failedAt: 'x' }).reason, 'bad_failed_at');
  assert.strictEqual(resolve({ outcome: 'maybe' }).reason, 'unknown_outcome');
  assert.strictEqual(resolve({ tier: 'free' }).reason, 'unknown_tier'); });
t('credential field rejected no echo', () => {
  const r = plan({ cardNumber: 'x' });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.strictEqual(r.field, 'cardNumber');
  assert.strictEqual(resolve({ nested: { token: 'x' } }).field, 'token'); });
console.log(n + '/19 pass');
