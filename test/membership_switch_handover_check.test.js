'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateHandoverPolicy, checkSwitchHandover } =
  require('../scripts/membership_switch_handover_check.js');
const T = (h) => new Date(Date.UTC(2026, 11, 25, h)).toISOString();
function base() {
  return { userId: 'u1', tier: 'entry', now: T(72),
    watchCompletedAt: T(0),
    recurrentCells: [{ feature: 'charts' }, 'iot'],
    handover: { handedAt: T(12),
      fromOwnerId: 'watch-owner', toOwnerId: 'patrol-owner',
      watchlistCells: ['iot', 'charts'],
      declaredWatchlistCount: 2,
      carryUntil: T(12 + 24 * 40),
      firstPatrol: { patrolledAt: T(24), driftCells: [] } } };
}
test('clean handover resumes patrol logic only', () => {
  const r = checkSwitchHandover(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision,
    'handover_complete_patrol_resumed_logic_only');
  assert.equal(r.autoReconcileFrozen, false);
  assert.equal(r.derived.watchlistCount, 2);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.switchHandoverDelivered, false);
  assert.equal(r.flipsTrueNumber, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('no handover yet is pending then overdue', () => {
  const i = base(); delete i.handover; i.now = T(24);
  assert.equal(checkSwitchHandover(i).decision,
    'handover_pending_logic_only');
  i.now = T(24 * 5);
  assert.equal(checkSwitchHandover(i).decision,
    'handover_overdue_logic_only');
});
test('handover gap too wide stops', () => {
  const i = base();
  i.handover.handedAt = T(72);
  i.handover.carryUntil = T(72 + 24 * 40);
  i.handover.firstPatrol.patrolledAt = T(80);
  i.now = T(96);
  assert.equal(checkSwitchHandover(i).reason,
    'handover_gap_too_wide');
});
test('handover before watch completion stops', () => {
  const i = base(); i.handover.handedAt = T(0);
  assert.equal(checkSwitchHandover(i).reason,
    'handover_must_follow_watch_completion');
});
test('self handover stops', () => {
  const i = base(); i.handover.toOwnerId = 'watch-owner';
  assert.equal(checkSwitchHandover(i).reason,
    'handover_must_change_owner');
});
test('watchlist missing recurrent cell named stop', () => {
  const i = base(); i.handover.watchlistCells = ['charts'];
  i.handover.declaredWatchlistCount = 1;
  const r = checkSwitchHandover(i);
  assert.equal(r.reason, 'watchlist_missing_recurrent_cells');
  assert.deepEqual(r.missing, ['iot']);
});
test('watchlist extra cell named stop', () => {
  const i = base();
  i.handover.watchlistCells = ['charts', 'iot', 'storage'];
  i.handover.declaredWatchlistCount = 3;
  const r = checkSwitchHandover(i);
  assert.equal(r.reason, 'watchlist_extra_cells');
  assert.deepEqual(r.extra, ['storage']);
});
test('watchlist carry too short stops', () => {
  const i = base(); i.handover.carryUntil = T(12 + 24 * 7);
  assert.equal(checkSwitchHandover(i).reason,
    'watchlist_carry_too_short');
});
test('declared watchlist count mismatch stops', () => {
  const i = base(); i.handover.declaredWatchlistCount = 5;
  assert.equal(checkSwitchHandover(i).reason,
    'declared_watchlist_count_mismatch');
});
test('no first patrol is pending then overdue', () => {
  const i = base(); delete i.handover.firstPatrol;
  i.now = T(24);
  assert.equal(checkSwitchHandover(i).decision,
    'handover_done_first_patrol_pending_logic_only');
  i.now = T(72);
  assert.equal(checkSwitchHandover(i).decision,
    'handover_first_patrol_overdue_logic_only');
});
test('first patrol delay too wide stops', () => {
  const i = base();
  i.handover.firstPatrol.patrolledAt = T(60);
  assert.equal(checkSwitchHandover(i).reason,
    'first_patrol_delay_too_wide');
});
test('first patrol recurrent relapse refreezes', () => {
  const i = base();
  i.handover.firstPatrol.driftCells = ['iot'];
  const r = checkSwitchHandover(i);
  assert.equal(r.decision,
    'handover_relapse_refreeze_escalate_logic_only');
  assert.equal(r.autoReconcileFrozen, true);
  assert.deepEqual(r.relapseCells, ['iot']);
});
test('first patrol other drift reopens reconcile', () => {
  const i = base();
  i.handover.firstPatrol.driftCells = ['storage'];
  const r = checkSwitchHandover(i);
  assert.equal(r.decision,
    'handover_other_drift_reopen_reconcile_logic_only');
  assert.equal(r.autoReconcileFrozen, false);
  assert.deepEqual(r.otherCells, ['storage']);
});
test('relapse wins over other drift in first patrol', () => {
  const i = base();
  i.handover.firstPatrol.driftCells = ['storage', 'charts'];
  assert.equal(checkSwitchHandover(i).decision,
    'handover_relapse_refreeze_escalate_logic_only');
});
test('reserved in watchlist or first patrol escalates', () => {
  const i = base();
  i.handover.watchlistCells = ['charts', 'iot', 'matrix_social'];
  i.handover.declaredWatchlistCount = 3;
  assert.equal(checkSwitchHandover(i).reason,
    'platform_reserved_escalate');
  const j = base();
  j.handover.firstPatrol.driftCells = ['matrix_social'];
  const r = checkSwitchHandover(j);
  assert.equal(r.reason, 'platform_reserved_drift_escalate');
  assert.equal(r.autoReconcileFrozen, true);
});
test('future handover and duplicate cell stop', () => {
  const i = base(); i.handover.handedAt = T(96);
  assert.equal(checkSwitchHandover(i).reason,
    'handover_from_future');
  const j = base();
  j.handover.watchlistCells = ['charts', 'charts', 'iot'];
  j.handover.declaredWatchlistCount = 3;
  assert.equal(checkSwitchHandover(j).reason,
    'duplicate_watchlist_cell');
});
test('policy bans skipping handover and dropping watchlist', () => {
  assert.equal(validateHandoverPolicy(
    { skipHandover: true }).ok, false);
  assert.equal(validateHandoverPolicy(
    { dropWatchlist: true }).ok, false);
  assert.equal(validateHandoverPolicy(
    { selfHandover: true }).ok, false);
  assert.equal(validateHandoverPolicy(
    { minCarryMs: 1 }).ok, false);
  assert.equal(validateHandoverPolicy({}).configIsDraft, true);
});
test('forbidden field rejected by name only', () => {
  const i = base(); i.handover.token = 'x';
  const r = checkSwitchHandover(i);
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
