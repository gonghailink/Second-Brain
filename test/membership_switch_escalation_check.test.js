'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateEscalationPolicy, checkSwitchEscalation } =
  require('../scripts/membership_switch_escalation_check.js');
const T = (h) => new Date(Date.UTC(2026, 11, 25, h)).toISOString();
function base() {
  return { userId: 'u1', tier: 'entry', now: T(72),
    escalation: { escalatedAt: T(0),
      recurrentCells: [{ feature: 'charts', countInWindow: 3 }] },
    resolution: { rootCause: 'stale config cache overwrote switch',
      resolvedAt: T(2), resolverId: 'op-a', approverId: 'op-b',
      fixPlanKey: 'fix-1' },
    probationSamples: [24, 48, 70].map((h) =>
      ({ observedAt: T(h), driftCells: [] })) };
}
test('clean probation unfreezes logic only', () => {
  const r = checkSwitchEscalation(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision,
    'escalation_resolved_unfreeze_auto_logic_only');
  assert.equal(r.autoReconcileFrozen, false);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.switchEscalationDelivered, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('no resolution stays frozen', () => {
  const i = base(); delete i.resolution;
  const r = checkSwitchEscalation(i);
  assert.equal(r.decision, 'escalation_open_auto_frozen_logic_only');
  assert.equal(r.autoReconcileFrozen, true);
});
test('placeholder root cause stops', () => {
  const i = base(); i.resolution.rootCause = 'unknown';
  assert.equal(checkSwitchEscalation(i).reason,
    'root_cause_must_be_real_text');
});
test('self approve stops', () => {
  const i = base(); i.resolution.approverId = 'op-a';
  assert.equal(checkSwitchEscalation(i).reason,
    'resolver_must_not_self_approve');
});
test('probation drift stays frozen stop', () => {
  const i = base(); i.probationSamples[1].driftCells = ['charts'];
  const r = checkSwitchEscalation(i);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'probation_drift_stays_frozen');
  assert.equal(r.autoReconcileFrozen, true);
});
test('reserved drift escalates', () => {
  const i = base();
  i.probationSamples[0].driftCells = ['matrix_social'];
  assert.equal(checkSwitchEscalation(i).reason,
    'platform_reserved_drift_escalate');
});
test('reserved recurrent cell escalates', () => {
  const i = base();
  i.escalation.recurrentCells = [{ feature: 'matrix_social' }];
  assert.equal(checkSwitchEscalation(i).reason,
    'platform_reserved_escalate');
});
test('too few samples probation incomplete', () => {
  const i = base(); i.probationSamples = i.probationSamples.slice(0, 2);
  const r = checkSwitchEscalation(i);
  assert.equal(r.decision,
    'probation_incomplete_auto_frozen_logic_only');
  assert.equal(r.derived.probationSampleCount, 2);
});
test('cooldown not met probation incomplete', () => {
  const i = base(); i.now = T(10);
  i.probationSamples = [3, 5, 9].map((h) =>
    ({ observedAt: T(h), driftCells: [] }));
  assert.equal(checkSwitchEscalation(i).decision,
    'probation_incomplete_auto_frozen_logic_only');
});
test('declared count mismatch stops', () => {
  const i = base(); i.declaredProbationSampleCount = 9;
  assert.equal(checkSwitchEscalation(i).reason,
    'declared_probation_sample_count_mismatch');
});
test('sample before resolution stops', () => {
  const i = base(); i.probationSamples[0].observedAt = T(1);
  assert.equal(checkSwitchEscalation(i).reason,
    'probation_must_follow_resolution');
});
test('policy auto unfreeze rejected, config draft', () => {
  const p = validateEscalationPolicy({ autoUnfreeze: true,
    minProbationSamples: 0 });
  assert.equal(p.ok, false); assert.equal(p.configIsDraft, true);
  assert.ok(p.errors.includes('escalation_must_not_auto_unfreeze'));
});
test('forbidden field not echoed', () => {
  const i = base(); i.resolution.token = 'x';
  const r = checkSwitchEscalation(i);
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'token');
});
