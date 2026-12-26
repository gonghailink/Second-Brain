'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateRecurrencePolicy, checkSwitchRecurrence } =
  require('../scripts/membership_switch_recurrence_check.js');
const NOW = '2026-12-25T02:16:00+08:00';
function ep(day, cells, key) {
  const d = String(day).padStart(2, '0');
  return { driftDetectedAt: `2026-12-${d}T01:00:00+08:00`,
    driftCells: cells,
    recoveredAt: `2026-12-${d}T02:00:00+08:00`,
    recoveryPlanKey: key };
}
function base(episodes, extra) {
  return { userId: 'u1', tier: 'entry', now: NOW,
    episodes, ...(extra || {}) };
}
test('no episodes no recurrence logic only', () => {
  const r = checkSwitchRecurrence(base([]));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.decision, 'no_recurrence_logic_only');
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.sellable, 0);
  assert.strictEqual(r.switchRecurrenceDelivered, false);
  assert.strictEqual(r.flipsTrueNumber, false);
});
test('same cell 3x in window escalates', () => {
  const r = checkSwitchRecurrence(base([
    ep(20, ['charts'], 'k1'), ep(22, ['charts'], 'k2'),
    ep(24, ['charts'], 'k3')]));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.decision,
    'recurrence_escalate_freeze_auto_reconcile_logic_only');
  assert.strictEqual(r.recurrentCells[0].feature, 'charts');
  assert.strictEqual(r.recurrentCells[0].countInWindow, 3);
});
test('same cell 2x below threshold no escalate', () => {
  const r = checkSwitchRecurrence(base([
    ep(20, ['charts'], 'k1'), ep(24, ['charts'], 'k2')]));
  assert.strictEqual(r.decision, 'no_recurrence_logic_only');
});
test('old episodes outside window not counted', () => {
  const old = { driftDetectedAt: '2026-10-01T01:00:00+08:00',
    driftCells: ['charts'],
    recoveredAt: '2026-10-01T02:00:00+08:00',
    recoveryPlanKey: 'k0' };
  const r = checkSwitchRecurrence(base([old,
    ep(22, ['charts'], 'k2'), ep(24, ['charts'], 'k3')]));
  assert.strictEqual(r.decision, 'no_recurrence_logic_only');
});
test('plan replay stops', () => {
  const r = checkSwitchRecurrence(base([
    ep(20, ['charts'], 'k1'), ep(24, ['charts'], 'k1')]));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'recovery_plan_replay_never_counts');
});
test('reserved drift escalates stop', () => {
  const r = checkSwitchRecurrence(base([
    ep(24, ['matrix_social'], 'k1')]));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'platform_reserved_drift_escalate');
  assert.strictEqual(r.matrixSocial, 'OFF_RESERVED');
});
test('declared recurrent count mismatch stops', () => {
  const r = checkSwitchRecurrence(base([
    ep(20, ['charts'], 'k1'), ep(22, ['charts'], 'k2'),
    ep(24, ['charts'], 'k3')], { declaredRecurrentCount: 0 }));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'declared_recurrent_count_mismatch');
});
test('latest unrecovered pending', () => {
  const e = ep(24, ['charts'], 'k1');
  delete e.recoveredAt; delete e.recoveryPlanKey;
  const r = checkSwitchRecurrence(base([e]));
  assert.strictEqual(r.decision, 'recovery_pending_logic_only');
});
test('non-latest unrecovered stops', () => {
  const e = ep(20, ['charts'], 'k1');
  delete e.recoveredAt; delete e.recoveryPlanKey;
  const r = checkSwitchRecurrence(base([e,
    ep(24, ['charts'], 'k2')]));
  assert.strictEqual(r.ok, false);
});
test('episodes not increasing stops', () => {
  const r = checkSwitchRecurrence(base([
    ep(24, ['charts'], 'k1'), ep(20, ['charts'], 'k2')]));
  assert.strictEqual(r.ok, false);
});
test('policy auto recover forever rejected', () => {
  const p = validateRecurrencePolicy({ autoRecoverForever: true });
  assert.strictEqual(p.ok, false);
  const p2 = validateRecurrencePolicy({ threshold: 1 });
  assert.strictEqual(p2.ok, false);
  assert.strictEqual(p2.configIsDraft, true);
});
test('forbidden field rejected without echo', () => {
  const r = checkSwitchRecurrence(base([], { token: 'x' }));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.field, 'token');
  assert.strictEqual(JSON.stringify(r).includes('"x"'), false);
});
