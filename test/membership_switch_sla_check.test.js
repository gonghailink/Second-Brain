'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateSlaPolicy, checkSwitchSla } =
  require('../scripts/membership_switch_sla_check.js');
const H = (h) => new Date(Date.UTC(2026, 11, 25, h)).toISOString();
function base() {
  return { userId: 'u1', caseId: 'case-1', tier: 'entry',
    now: H(24 * 20), caseCells: ['charts', 'iot'],
    milestones: { detectedAt: H(0), reconciledAt: H(12),
      recoveredAt: H(48), closedAt: H(24 * 10) },
    declaredDurations: { reconcile: 12 * 3600 * 1000,
      recover: 48 * 3600 * 1000,
      close: 24 * 10 * 3600 * 1000 } };
}
test('all legs within draft limits meets sla logic only', () => {
  const r = checkSwitchSla(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'sla_met_logic_only');
  assert.deepEqual(r.derived.breaches, []);
  assert.equal(r.derived.legs.reconcile.durationMs,
    12 * 3600 * 1000);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.switchSlaDelivered, false);
  assert.equal(r.flipsTrueNumber, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('exactly at limit still meets sla', () => {
  const i = base();
  i.milestones.reconciledAt = H(24);
  i.declaredDurations.reconcile = 24 * 3600 * 1000;
  assert.equal(checkSwitchSla(i).decision, 'sla_met_logic_only');
});
test('breached leg named and escalates', () => {
  const i = base();
  i.milestones.reconciledAt = H(30);
  delete i.declaredDurations;
  const r = checkSwitchSla(i);
  assert.equal(r.decision, 'sla_breached_escalate_logic_only');
  assert.equal(r.autoReconcileFrozen, true);
  assert.deepEqual(r.derived.breaches, ['reconcile']);
});
test('multiple breaches all named', () => {
  const i = base();
  i.milestones = { detectedAt: H(0), reconciledAt: H(30),
    recoveredAt: H(100), closedAt: H(24 * 40) };
  i.now = H(24 * 50);
  delete i.declaredDurations;
  assert.deepEqual(checkSwitchSla(i).derived.breaches,
    ['reconcile', 'recover', 'close']);
});
test('pending leg in progress then overdue', () => {
  const i = base();
  delete i.milestones.closedAt;
  delete i.declaredDurations;
  i.now = H(24 * 5);
  assert.equal(checkSwitchSla(i).decision,
    'sla_in_progress_logic_only');
  i.now = H(24 * 40);
  const r = checkSwitchSla(i);
  assert.equal(r.decision, 'sla_overdue_escalate_logic_only');
  assert.deepEqual(r.derived.overdueLegs, ['close']);
});
test('milestone gap and disorder stop', () => {
  const i = base();
  delete i.milestones.recoveredAt;
  assert.equal(checkSwitchSla(i).reason,
    'milestone_gap_before_close');
  const j = base();
  j.milestones.recoveredAt = H(6);
  assert.equal(checkSwitchSla(j).reason,
    'milestones_must_be_strictly_increasing');
});
test('declared duration mismatch stops', () => {
  const i = base();
  i.declaredDurations.recover = 1;
  const r = checkSwitchSla(i);
  assert.equal(r.reason, 'declared_duration_mismatch');
  assert.equal(r.leg, 'recover');
});
test('future milestone stops', () => {
  const i = base(); i.now = H(24);
  assert.equal(checkSwitchSla(i).reason,
    'milestone_from_future');
});
test('custom draft limits apply and order enforced', () => {
  const i = base();
  i.policy = { maxReconcileMs: 6 * 3600 * 1000 };
  assert.deepEqual(checkSwitchSla(i).derived.breaches,
    ['reconcile']);
  assert.equal(validateSlaPolicy(
    { maxRecoverMs: 60 * 1000 }).ok, false);
});
test('reserved case cell escalates', () => {
  const i = base();
  i.caseCells = ['charts', 'matrix_social'];
  const r = checkSwitchSla(i);
  assert.equal(r.reason, 'platform_reserved_escalate');
  assert.equal(r.autoReconcileFrozen, true);
});
test('policy bans waiving sla breach', () => {
  assert.equal(validateSlaPolicy({ waiveSla: true }).ok, false);
  assert.equal(validateSlaPolicy(
    { ignoreBreach: true }).ok, false);
  assert.equal(validateSlaPolicy(
    { maxCloseMs: 1 }).ok, false);
  assert.equal(validateSlaPolicy({}).configIsDraft, true);
});
test('forbidden field rejected by name only', () => {
  const i = base(); i.milestones.token = 'x';
  const r = checkSwitchSla(i);
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
