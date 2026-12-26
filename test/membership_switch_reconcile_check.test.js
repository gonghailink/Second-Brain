'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { deriveMembershipSwitches } =
  require('../src/lib/membership_switch_check.js');
const { validateReconcilePolicy, checkSwitchReconcile } =
  require('../scripts/membership_switch_reconcile_check.js');

function observedFor(tier, extra = {}) {
  const r = deriveMembershipSwitches({ tier, ...extra });
  assert.equal(r.ok, true);
  return r.switches.map((s) => ({ feature: s.feature, on: s.on }));
}
function flipped(tier, feature) {
  return observedFor(tier).map((s) =>
    s.feature === feature ? { ...s, on: !s.on } : s);
}
function base(over = {}) {
  return { userId: 'u1', tier: 'entry',
    observedSwitches: observedFor('entry'), ...over };
}

test('all matching readback is noop with zero flips', () => {
  const r = checkSwitchReconcile(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'noop');
  assert.equal(r.reconcileNeeded, false);
  assert.deepEqual(r.flips, []);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.switchReconcileDelivered, false);
});

test('policy rejects flip-all / host flips / unbounded retry', () => {
  const r = validateReconcilePolicy({ flipAllSwitches: true,
    trustHostFlips: true, retryUnbounded: true,
    deleteDataOnClose: true, maxAttempts: 99 });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 5);
});

test('one mismatched cell flips only that cell', () => {
  const obs = observedFor('entry');
  const target = obs.find((s) => s.on).feature;
  const r = checkSwitchReconcile(base(
    { observedSwitches: flipped('entry', target) }));
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'reconcile_plan');
  assert.equal(r.flips.length, 1);
  assert.equal(r.flips[0].feature, target);
  assert.equal(r.flips[0].fromOn, false);
  assert.equal(r.flips[0].toOn, true);
  assert.equal(r.derived.matchedCount,
    r.derived.expectedCount - 1);
  assert.equal(r.dataRetained, true);
});

test('planKey is deterministic and declared mismatch stops', () => {
  const obs = flipped('entry', observedFor('entry')[0].feature);
  const a = checkSwitchReconcile(base({ observedSwitches: obs }));
  const b = checkSwitchReconcile(base({ observedSwitches: obs }));
  assert.equal(a.planKey, b.planKey);
  const bad = checkSwitchReconcile(base(
    { observedSwitches: obs, declaredPlanKey: 'deadbeef' }));
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'declared_plan_key_mismatch');
});

test('already executed planKey never flips twice', () => {
  const obs = flipped('entry', observedFor('entry')[0].feature);
  const a = checkSwitchReconcile(base({ observedSwitches: obs }));
  const r = checkSwitchReconcile(base({ observedSwitches: obs,
    alreadyExecutedPlanKey: a.planKey }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'plan_already_executed_no_second_flip');
});

test('missing or extra cell stops, never guesses', () => {
  const miss = checkSwitchReconcile(base(
    { observedSwitches: observedFor('entry').slice(1) }));
  assert.equal(miss.ok, false);
  assert.equal(miss.missing.length, 1);
  const extra = checkSwitchReconcile(base({ observedSwitches:
    [...observedFor('entry'), { feature: 'made_up', on: true }] }));
  assert.equal(extra.ok, false);
  assert.deepEqual(extra.extra, ['made_up']);
});

test('reserved matrix_social on escalates to platform', () => {
  const obs = observedFor('advanced').map((s) =>
    s.feature === 'matrix_social' ? { ...s, on: true } : s);
  const r = checkSwitchReconcile(base(
    { tier: 'advanced', observedSwitches: obs }));
  assert.equal(r.ok, false);
  assert.equal(r.reason,
    'platform_reserved_read_on_escalate_platform');
  assert.deepEqual(r.reservedReadOn, ['matrix_social']);
  assert.equal(r.flips.some(
    (f) => f.feature === 'matrix_social'), false);
});

test('retry cap exceeded stops and escalates', () => {
  const obs = flipped('entry', observedFor('entry')[0].feature);
  const r = checkSwitchReconcile(base(
    { observedSwitches: obs, attempt: 4 }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'reconcile_retry_cap_exceeded_escalate');
  const ok = checkSwitchReconcile(base(
    { observedSwitches: obs, attempt: 3 }));
  assert.equal(ok.ok, true);
});

test('declared flip count mismatch stops', () => {
  const obs = flipped('entry', observedFor('entry')[0].feature);
  const r = checkSwitchReconcile(base(
    { observedSwitches: obs, declaredFlipCount: 5 }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'declared_flip_count_mismatch');
  assert.equal(r.derived.flipCount, 1);
});

test('duplicate cell and credential field rejected', () => {
  const obs = observedFor('entry');
  const dup = checkSwitchReconcile(base(
    { observedSwitches: [...obs, obs[0]] }));
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'observed_switch_duplicated');
  const cred = checkSwitchReconcile(base({ apiKey: 'x' }));
  assert.equal(cred.ok, false);
  assert.equal(cred.field, 'apiKey');
  assert.equal(JSON.stringify(cred).includes('"x"'), false);
});
