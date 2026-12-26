'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateWatchPolicy, checkSwitchWatch } =
  require('../scripts/membership_switch_watch_check.js');
const T = (h) => new Date(Date.UTC(2026, 11, 25, h)).toISOString();
function base() {
  return { userId: 'u1', tier: 'entry', now: T(24 * 8),
    unfrozenAt: T(0),
    recurrentCells: [{ feature: 'charts' }],
    watchSamples: [24, 72, 120, 168, 190].map((h) =>
      ({ observedAt: T(h), driftCells: [] })) };
}
test('clean full watch returns to drift patrol logic only', () => {
  const r = checkSwitchWatch(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision,
    'watch_complete_return_drift_patrol_logic_only');
  assert.equal(r.autoReconcileFrozen, false);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.switchWatchDelivered, false);
  assert.equal(r.flipsTrueNumber, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('recurrent cell relapse refreezes on first strike', () => {
  const i = base(); i.watchSamples[1].driftCells = ['charts'];
  const r = checkSwitchWatch(i);
  assert.equal(r.decision,
    'watch_relapse_refreeze_escalate_logic_only');
  assert.equal(r.autoReconcileFrozen, true);
  assert.equal(r.relapse.feature, 'charts');
  assert.equal(r.relapse.sampleIndex, 1);
});
test('other cell drift reopens reconcile not relapse', () => {
  const i = base(); i.watchSamples[2].driftCells = ['iot'];
  const r = checkSwitchWatch(i);
  assert.equal(r.decision,
    'watch_other_drift_reopen_reconcile_logic_only');
  assert.equal(r.autoReconcileFrozen, false);
  assert.equal(r.otherDrift.feature, 'iot');
});
test('relapse wins over earlier other drift', () => {
  const i = base();
  i.watchSamples[0].driftCells = ['iot'];
  i.watchSamples[3].driftCells = ['charts'];
  assert.equal(checkSwitchWatch(i).decision,
    'watch_relapse_refreeze_escalate_logic_only');
});
test('watch still ongoing before window ends', () => {
  const i = base(); i.now = T(100);
  i.watchSamples = i.watchSamples.slice(0, 2);
  assert.equal(checkSwitchWatch(i).decision,
    'watch_ongoing_logic_only');
});
test('too few samples stays ongoing', () => {
  const i = base();
  i.watchSamples = [24, 190].map((h) =>
    ({ observedAt: T(h), driftCells: [] }));
  i.policy = { maxGapMs: 30 * 24 * 3600 * 1000 };
  const r = checkSwitchWatch(i);
  assert.equal(r.decision, 'watch_ongoing_logic_only');
  assert.equal(r.derived.watchSampleCount, 2);
});
test('stale last sample reported not complete', () => {
  const i = base(); i.now = T(24 * 12);
  assert.equal(checkSwitchWatch(i).decision,
    'watch_sample_stale_logic_only');
});
test('no samples is stale not complete', () => {
  const i = base(); i.watchSamples = [];
  assert.equal(checkSwitchWatch(i).decision,
    'watch_sample_stale_logic_only');
});
test('sample before unfreeze stops', () => {
  const i = base();
  i.watchSamples[0] = { observedAt: T(0), driftCells: [] };
  assert.equal(checkSwitchWatch(i).reason,
    'watch_must_follow_unfreeze');
});
test('future sample stops', () => {
  const i = base();
  i.watchSamples.push({ observedAt: T(24 * 9), driftCells: [] });
  assert.equal(checkSwitchWatch(i).reason,
    'watch_sample_from_future');
});
test('gap too wide stops', () => {
  const i = base();
  i.watchSamples = [24, 190].map((h) =>
    ({ observedAt: T(h), driftCells: [] }));
  assert.equal(checkSwitchWatch(i).reason, 'watch_gap_too_wide');
});
test('reserved drift escalates stop', () => {
  const i = base();
  i.watchSamples[0].driftCells = ['matrix_social'];
  const r = checkSwitchWatch(i);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'platform_reserved_drift_escalate');
  assert.equal(r.autoReconcileFrozen, true);
});
test('reserved recurrent cell escalates stop', () => {
  const i = base(); i.recurrentCells = ['matrix_social'];
  assert.equal(checkSwitchWatch(i).reason,
    'platform_reserved_escalate');
});
test('declared count mismatch stops', () => {
  const i = base(); i.declaredWatchSampleCount = 9;
  assert.equal(checkSwitchWatch(i).reason,
    'declared_watch_sample_count_mismatch');
});
test('duplicate drift cell stops', () => {
  const i = base();
  i.watchSamples[0].driftCells = ['iot', 'iot'];
  assert.equal(checkSwitchWatch(i).reason, 'duplicate_drift_cell');
});
test('policy bans skipping watch and waiting threshold', () => {
  assert.equal(validateWatchPolicy({ skipWatch: true }).ok, false);
  assert.equal(validateWatchPolicy(
    { waitForRecurrenceThreshold: true }).ok, false);
  assert.equal(validateWatchPolicy(
    { ignoreOtherDrift: true }).ok, false);
  assert.equal(validateWatchPolicy({}).configIsDraft, true);
});
test('forbidden field rejected by name only', () => {
  const i = base(); i.watchSamples[0].token = 'x';
  const r = checkSwitchWatch(i);
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
