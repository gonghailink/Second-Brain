'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { derivePlanKey } =
  require('../scripts/membership_switch_reconcile_check.js');
const { validateExecutionPolicy, checkSwitchExecution } =
  require('../scripts/membership_switch_execution_check.js');

const FLIPS = [
  { feature: 'charts6', fromOn: false, toOn: true },
  { feature: 'shop_open', fromOn: true, toOn: false },
];
function base(over = {}) {
  const planKey = derivePlanKey('u1', 'entry',
    [...FLIPS].sort((a, b) => a.feature.localeCompare(b.feature)));
  return { userId: 'u1', tier: 'entry', planFlips: FLIPS,
    appliedFlips: FLIPS.map((f) => ({ ...f })),
    planKey, receiptPlanKey: planKey,
    planIssuedAt: '2026-12-25T02:00:00+08:00',
    executedAt: '2026-12-25T02:01:00+08:00',
    now: '2026-12-25T02:02:00+08:00', ...over };
}

test('exact receipt matches plan but still requires readback', () => {
  const r = checkSwitchExecution(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision,
    'execution_receipt_matches_plan_require_readback');
  assert.equal(r.executionReceiptVerified, true);
  assert.equal(r.switchExecutionDelivered, false);
  assert.equal(r.requiresReadback, true);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});

test('policy rejects partial-done / skip-readback / reserved', () => {
  const r = validateExecutionPolicy({ partialCountsDone: true,
    skipReadbackAfterExecution: true, executeReservedLayer: true,
    trustHostReceipt: true, maxReceiptAgeMs: 10 });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 5);
});

test('plan key mismatch: derivation wins over host claim', () => {
  const r = checkSwitchExecution(base({ planKey: 'deadbeef' }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'plan_key_mismatch_derivation_wins');
});

test('receipt for another plan is stopped', () => {
  const r = checkSwitchExecution(base({ receiptPlanKey: 'other' }));
  assert.equal(r.reason, 'receipt_plan_key_mismatch');
});

test('partial execution never claims done and names missing', () => {
  const r = checkSwitchExecution(base({
    appliedFlips: [FLIPS[0]] }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'partial_execution_never_claim_done');
  assert.deepEqual(r.missing, ['shop_open']);
});

test('executing beyond plan is stopped and named', () => {
  const r = checkSwitchExecution(base({ appliedFlips: [
    ...FLIPS,
    { feature: 'matrix_social', fromOn: false, toOn: true }] }));
  assert.equal(r.reason, 'executed_beyond_plan_never_allowed');
  assert.deepEqual(r.extra, ['matrix_social']);
});

test('flip direction mismatch is stopped', () => {
  const r = checkSwitchExecution(base({ appliedFlips: [
    { feature: 'charts6', fromOn: true, toOn: false },
    FLIPS[1]] }));
  assert.equal(r.reason, 'executed_flip_direction_mismatch');
  assert.deepEqual(r.mismatched, ['charts6']);
});

test('duplicate or no-change flips are stopped', () => {
  assert.equal(checkSwitchExecution(base({
    appliedFlips: [FLIPS[0], FLIPS[0], FLIPS[1]] })).reason,
    'applied_flip_duplicated');
  assert.equal(checkSwitchExecution(base({
    planFlips: [{ feature: 'x', fromOn: true, toOn: true }] })).reason,
    'plan_flip_must_change_state');
});

test('receipt before plan / from future / stale all stop', () => {
  assert.equal(checkSwitchExecution(base({
    executedAt: '2026-12-25T01:59:00+08:00' })).reason,
    'receipt_before_plan_issued');
  assert.equal(checkSwitchExecution(base({
    executedAt: '2026-12-25T02:03:00+08:00' })).reason,
    'receipt_from_future');
  assert.equal(checkSwitchExecution(base({
    now: '2026-12-25T02:20:00+08:00' })).reason, 'receipt_stale');
});

test('declared applied count mismatch is stopped', () => {
  const r = checkSwitchExecution(base({ declaredAppliedCount: 5 }));
  assert.equal(r.reason, 'declared_applied_count_mismatch');
  assert.equal(r.derived.appliedFlipCount, 2);
});

test('empty plan only verifies zero-execution noop receipt', () => {
  const planKey = derivePlanKey('u1', 'free', []);
  const r = checkSwitchExecution(base({ tier: 'free',
    planFlips: [], appliedFlips: [], planKey,
    receiptPlanKey: planKey }));
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'noop_receipt_verified');
  assert.equal(r.switchExecutionDelivered, false);
});

test('forbidden credential field rejected without echo', () => {
  const r = checkSwitchExecution(base({ receipt: { token: 'x' } }));
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
