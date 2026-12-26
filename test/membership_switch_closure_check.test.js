'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateClosurePolicy, checkSwitchClosure } =
  require('../scripts/membership_switch_closure_check.js');
const { deriveMembershipSwitches } =
  require('../src/lib/membership_switch_check.js');
const { derivePlanKey } =
  require('../scripts/membership_switch_reconcile_check.js');
const NOW = '2026-12-25T02:10:00+08:00';
function base() {
  const derived = deriveMembershipSwitches({ tier: 'entry' });
  const observedSwitches = derived.switches
    .map((s) => ({ feature: s.feature, on: s.on }));
  const onCell = derived.switches.find((s) => s.on &&
    s.reason === 'membership_tier_auto_open');
  const planFlips = [{ feature: onCell.feature,
    fromOn: false, toOn: true }];
  const planKey = derivePlanKey('u1', 'entry', planFlips);
  return { userId: 'u1', tier: 'entry', planFlips,
    appliedFlips: planFlips, planKey, receiptPlanKey: planKey,
    planIssuedAt: '2026-12-25T02:08:00+08:00',
    executedAt: '2026-12-25T02:09:00+08:00',
    observedAt: '2026-12-25T02:09:30+08:00', now: NOW,
    observedSwitches };
}
test('policy rejects skipping either stage', () => {
  assert.strictEqual(validateClosurePolicy(
    { skipPostExecutionReadback: true }).ok, false);
  assert.strictEqual(validateClosurePolicy(
    { skipExecutionReceipt: true }).ok, false);
  assert.strictEqual(validateClosurePolicy({}).ok, true);
});
test('both stages pass closes logic only', () => {
  const r = checkSwitchClosure(base());
  assert.strictEqual(r.ok, true, r.reason);
  assert.strictEqual(r.decision,
    'switch_chain_closed_logic_only');
  assert.strictEqual(r.closureVerified, true);
  assert.strictEqual(r.switchClosureDelivered, false);
  assert.strictEqual(r.flipsTrueNumber, false);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.sellable, 0);
  assert.strictEqual(r.matrixSocial, 'OFF_RESERVED');
});
test('partial execution never closes', () => {
  const b = base(); b.appliedFlips = [];
  const r = checkSwitchClosure(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.stage, 'execution');
});
test('plan key mismatch stops at execution', () => {
  const b = base(); b.receiptPlanKey = 'deadbeef';
  assert.strictEqual(checkSwitchClosure(b).ok, false);
});
test('readback mismatch stops at readback', () => {
  const b = base();
  b.observedSwitches = b.observedSwitches.map((s, i) =>
    i === 0 ? { ...s, on: !s.on } : s);
  const r = checkSwitchClosure(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.stage, 'readback');
});
test('readback before execution is stale snapshot', () => {
  const b = base();
  b.observedAt = '2026-12-25T02:08:30+08:00';
  assert.strictEqual(checkSwitchClosure(b).ok, false);
});
test('reserved read on stops whole chain', () => {
  const b = base();
  b.observedSwitches = b.observedSwitches.map((s) =>
    s.feature === 'matrix_social' ? { ...s, on: true } : s);
  const r = checkSwitchClosure(b);
  assert.strictEqual(r.ok, false);
  assert.ok(r.reason.includes('platform_reserved'));
});
test('missing observed cell stops', () => {
  const b = base();
  b.observedSwitches = b.observedSwitches.slice(1);
  assert.strictEqual(checkSwitchClosure(b).ok, false);
});
test('declared flip count mismatch stops', () => {
  const b = base(); b.declaredFlipCount = 99;
  assert.strictEqual(checkSwitchClosure(b).reason,
    'declared_flip_count_mismatch');
});
test('empty plan noop closes logic only', () => {
  const b = base();
  b.planFlips = []; b.appliedFlips = [];
  b.planKey = derivePlanKey('u1', 'entry', []);
  b.receiptPlanKey = b.planKey;
  const r = checkSwitchClosure(b);
  assert.strictEqual(r.ok, true, r.reason);
  assert.strictEqual(r.decision, 'noop_chain_closed_logic_only');
});
test('credential field rejected without echo', () => {
  const b = base(); b.apiKey = 'x';
  const r = checkSwitchClosure(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.field, 'apiKey');
  assert.ok(!JSON.stringify(r).includes('"x"'));
});
