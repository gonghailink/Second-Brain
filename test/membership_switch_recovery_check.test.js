'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateRecoveryPolicy, checkSwitchRecovery } =
  require('../scripts/membership_switch_recovery_check.js');
const { deriveMembershipSwitches } =
  require('../src/lib/membership_switch_check.js');
const { derivePlanKey } =
  require('../scripts/membership_switch_reconcile_check.js');
const NOW = '2026-12-25T02:20:00+08:00';
function base() {
  const derived = deriveMembershipSwitches({ tier: 'entry' });
  const observedSwitches = derived.switches
    .map((s) => ({ feature: s.feature, on: s.on }));
  const onCell = derived.switches.find((s) => s.on &&
    s.reason === 'membership_tier_auto_open');
  const driftCells = [{ feature: onCell.feature,
    expectedOn: true, observedOn: false }];
  const planFlips = [{ feature: onCell.feature,
    fromOn: false, toOn: true }];
  const planKey = derivePlanKey('u1', 'entry', planFlips);
  return { userId: 'u1', tier: 'entry', driftCells,
    driftDetectedAt: '2026-12-25T02:15:00+08:00',
    originalPlanKey: 'original-plan-key',
    planFlips, appliedFlips: planFlips,
    planKey, receiptPlanKey: planKey,
    planIssuedAt: '2026-12-25T02:16:00+08:00',
    executedAt: '2026-12-25T02:17:00+08:00',
    observedAt: '2026-12-25T02:17:30+08:00', now: NOW,
    observedSwitches };
}
test('policy rejects skipping reopen or closure', () => {
  assert.strictEqual(validateRecoveryPolicy(
    { skipReopenReconcile: true }).ok, false);
  assert.strictEqual(validateRecoveryPolicy(
    { recoverWithoutClosure: true }).ok, false);
  assert.strictEqual(validateRecoveryPolicy(
    { replayOriginalPlan: true }).ok, false);
  assert.strictEqual(validateRecoveryPolicy({}).ok, true);
});
test('drift fully recovered closes logic only', () => {
  const r = checkSwitchRecovery(base());
  assert.strictEqual(r.ok, true, r.reason);
  assert.strictEqual(r.decision,
    'switch_drift_recovered_logic_only');
  assert.strictEqual(r.recoveryVerified, true);
  assert.strictEqual(r.switchRecoveryDelivered, false);
  assert.strictEqual(r.flipsTrueNumber, false);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.sellable, 0);
  assert.strictEqual(r.matrixSocial, 'OFF_RESERVED');
});
test('no drift means no recovery', () => {
  const b = base(); b.driftCells = [];
  const r = checkSwitchRecovery(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'no_drift_no_recovery_needed');
});
test('uncovered drift cell stops', () => {
  const b = base();
  b.driftCells.push({ feature: 'other_feature',
    expectedOn: true, observedOn: false });
  const r = checkSwitchRecovery(b);
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.uncovered, ['other_feature']);
});
test('flip beyond drift cells stops', () => {
  const b = base();
  b.planFlips = [...b.planFlips,
    { feature: 'extra_feature', fromOn: false, toOn: true }];
  const r = checkSwitchRecovery(b);
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.beyond, ['extra_feature']);
});
test('wrong flip direction stops', () => {
  const b = base();
  b.planFlips = [{ ...b.planFlips[0], toOn: false }];
  const r = checkSwitchRecovery(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason,
    'recovery_flip_direction_mismatch');
});
test('plan before drift detection stops', () => {
  const b = base();
  b.planIssuedAt = '2026-12-25T02:14:00+08:00';
  assert.strictEqual(checkSwitchRecovery(b).ok, false);
});
test('original plan replay stops', () => {
  const b = base(); b.originalPlanKey = b.planKey;
  const r = checkSwitchRecovery(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason,
    'original_plan_replay_never_recovers');
});
test('partial execution never recovers', () => {
  const b = base(); b.appliedFlips = [];
  assert.strictEqual(checkSwitchRecovery(b).ok, false);
});
test('readback still drifted never recovers', () => {
  const b = base();
  b.observedSwitches = b.observedSwitches.map((s) =>
    s.feature === b.driftCells[0].feature
      ? { ...s, on: false } : s);
  assert.strictEqual(checkSwitchRecovery(b).ok, false);
});
test('declared drift count mismatch stops', () => {
  const b = base(); b.declaredDriftCount = 5;
  assert.strictEqual(checkSwitchRecovery(b).ok, false);
});
test('forbidden field rejected without echo', () => {
  const b = base(); b.apiKey = 'x';
  const r = checkSwitchRecovery(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.field, 'apiKey');
});
