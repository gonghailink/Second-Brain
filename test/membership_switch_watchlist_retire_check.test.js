'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateRetirePolicy, checkSwitchWatchlistRetire } =
  require('../scripts/membership_switch_watchlist_retire_check.js');
const D = (d) => new Date(Date.UTC(2026, 11, 25 + d)).toISOString();
function base() {
  return { userId: 'u1', tier: 'entry', now: D(45),
    handedAt: D(0), carryUntil: D(30),
    watchlistCells: ['charts', 'iot'],
    declaredWatchlistCount: 2,
    patrolSamples: [7, 14, 21, 28].map((d) => ({
      observedAt: D(d), driftCells: [] })),
    declaredPatrolSampleCount: 4,
    retirement: { requestedAt: D(31),
      requestedBy: 'patrol-owner', approvedBy: 'duty-lead' } };
}
test('full carry plus evidence retires logic only', () => {
  const r = checkSwitchWatchlistRetire(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'watchlist_retired_logic_only');
  assert.equal(r.autoReconcileFrozen, false);
  assert.equal(r.derived.patrolSampleCount, 4);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.switchWatchlistRetireDelivered, false);
  assert.equal(r.flipsTrueNumber, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('no retirement request is eligible or not', () => {
  const i = base(); delete i.retirement;
  assert.equal(checkSwitchWatchlistRetire(i).decision,
    'watchlist_retire_eligible_logic_only');
  i.now = D(20);
  i.patrolSamples = i.patrolSamples.slice(0, 2);
  i.declaredPatrolSampleCount = 2;
  assert.equal(checkSwitchWatchlistRetire(i).decision,
    'watchlist_retire_not_eligible_logic_only');
});
test('early retirement request stops', () => {
  const i = base(); i.retirement.requestedAt = D(29);
  assert.equal(checkSwitchWatchlistRetire(i).reason,
    'early_retirement_forbidden');
});
test('self approval stops', () => {
  const i = base(); i.retirement.approvedBy = 'patrol-owner';
  assert.equal(checkSwitchWatchlistRetire(i).reason,
    'retirement_must_be_dual_approved');
});
test('insufficient patrol evidence stops retirement', () => {
  const i = base();
  i.patrolSamples = i.patrolSamples.slice(0, 3);
  i.declaredPatrolSampleCount = 3;
  assert.equal(checkSwitchWatchlistRetire(i).reason,
    'patrol_evidence_insufficient');
});
test('watchlist relapse refreezes, other drift reopens', () => {
  const i = base();
  i.patrolSamples[2].driftCells = ['iot'];
  const r = checkSwitchWatchlistRetire(i);
  assert.equal(r.decision,
    'watchlist_relapse_refreeze_escalate_logic_only');
  assert.equal(r.autoReconcileFrozen, true);
  assert.deepEqual(r.relapse, { sampleIndex: 2, feature: 'iot' });
  const j = base();
  j.patrolSamples[1].driftCells = ['storage'];
  assert.equal(checkSwitchWatchlistRetire(j).decision,
    'watchlist_other_drift_reopen_reconcile_logic_only');
});
test('patrol gap too wide and pre-handover sample stop', () => {
  const i = base();
  i.patrolSamples[3].observedAt = D(44);
  assert.equal(checkSwitchWatchlistRetire(i).reason,
    'patrol_gap_too_wide');
  const j = base();
  j.patrolSamples[0].observedAt = D(0);
  assert.equal(checkSwitchWatchlistRetire(j).reason,
    'patrol_must_follow_handover');
});
test('declared counts mismatch stops', () => {
  const i = base(); i.declaredPatrolSampleCount = 9;
  assert.equal(checkSwitchWatchlistRetire(i).reason,
    'declared_patrol_sample_count_mismatch');
  const j = base(); j.declaredWatchlistCount = 3;
  assert.equal(checkSwitchWatchlistRetire(j).reason,
    'declared_watchlist_count_mismatch');
});
test('reserved in watchlist or sample escalates', () => {
  const i = base();
  i.watchlistCells = ['charts', 'matrix_social'];
  assert.equal(checkSwitchWatchlistRetire(i).reason,
    'platform_reserved_escalate');
  const j = base();
  j.patrolSamples[0].driftCells = ['matrix_social'];
  const r = checkSwitchWatchlistRetire(j);
  assert.equal(r.reason, 'platform_reserved_drift_escalate');
  assert.equal(r.autoReconcileFrozen, true);
});
test('future retirement and duplicate cell stop', () => {
  const i = base(); i.retirement.requestedAt = D(50);
  assert.equal(checkSwitchWatchlistRetire(i).reason,
    'retirement_from_future');
  const j = base();
  j.watchlistCells = ['charts', 'charts'];
  assert.equal(checkSwitchWatchlistRetire(j).reason,
    'duplicate_watchlist_cell');
});
test('policy bans early retire and self approval', () => {
  assert.equal(validateRetirePolicy(
    { earlyRetire: true }).ok, false);
  assert.equal(validateRetirePolicy(
    { retireWithoutPatrolEvidence: true }).ok, false);
  assert.equal(validateRetirePolicy(
    { selfApprove: true }).ok, false);
  assert.equal(validateRetirePolicy(
    { minPatrolSamples: 0 }).ok, false);
  assert.equal(validateRetirePolicy({}).configIsDraft, true);
});
test('forbidden field rejected by name only', () => {
  const i = base(); i.retirement.token = 'x';
  const r = checkSwitchWatchlistRetire(i);
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
