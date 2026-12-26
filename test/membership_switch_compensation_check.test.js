'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateCompensationPolicy, checkCompensation } =
  require('../scripts/membership_switch_compensation_check.js');
const H = (h) => new Date(Date.UTC(2026, 11, 25) +
  h * 3600 * 1000).toISOString();
function base() {
  return { userId: 'u1', caseId: 'case-1', tier: 'entry',
    now: H(72), affectedFrom: H(0), correctedAt: H(24),
    affectedCells: ['charts'],
    declaredAffectedMs: 24 * 3600 * 1000,
    grants: [{ caseId: 'case-1', userId: 'u1',
      kind: 'extension_days', days: 2, grantedAt: H(30),
      userVisible: true }] };
}
test('grant covering owed days logic only', () => {
  const r = checkCompensation(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'compensation_granted_logic_only');
  assert.equal(r.derived.owedDays, 2);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.switchCompensationDelivered, false);
  assert.equal(r.flipsTrueNumber, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('no grant yet means owed', () => {
  const i = base(); i.grants = [];
  assert.equal(checkCompensation(i).decision,
    'compensation_owed_logic_only');
});
test('below min affected only recorded', () => {
  const i = base();
  i.correctedAt = H(0.5); i.declaredAffectedMs = 30 * 60 * 1000;
  i.grants = [];
  assert.equal(checkCompensation(i).decision,
    'below_min_affected_recorded_logic_only');
});
test('grant below owed days stops', () => {
  const i = base(); i.grants[0].days = 1;
  assert.equal(checkCompensation(i).reason,
    'grant_below_owed_days');
});
test('duplicate compensation stops', () => {
  const i = base();
  i.grants.push({ ...i.grants[0] });
  assert.equal(checkCompensation(i).reason,
    'duplicate_compensation_for_case');
});
test('declared affected mismatch stops', () => {
  const i = base(); i.declaredAffectedMs = 1;
  assert.equal(checkCompensation(i).reason,
    'declared_affected_mismatch');
});
test('cash kind never allowed', () => {
  const i = base(); i.grants[0].kind = 'cash';
  assert.equal(checkCompensation(i).reason,
    'grant_kind_must_be_extension_or_quota');
});
test('free tier recorded as quota credit', () => {
  const i = base(); i.tier = 'free';
  assert.equal(checkCompensation(i).reason,
    'free_tier_compensation_must_be_quota_credit');
  i.grants[0].kind = 'quota_credit';
  assert.equal(checkCompensation(i).decision,
    'compensation_granted_logic_only');
});
test('invisible grant does not count', () => {
  const i = base(); i.grants[0].userVisible = false;
  assert.equal(checkCompensation(i).reason,
    'compensation_must_be_user_visible');
});
test('reserved affected cell escalates', () => {
  const i = base(); i.affectedCells = ['matrix_social'];
  assert.equal(checkCompensation(i).reason,
    'platform_reserved_escalate');
});
test('policy bans cash and free-tier exclusion', () => {
  assert.equal(validateCompensationPolicy(
    { cashCompensation: true }).ok, false);
  assert.equal(validateCompensationPolicy(
    { freeTierNoCompensation: true }).ok, false);
  assert.equal(validateCompensationPolicy(
    { compensationMultiplier: 0.5 }).ok, false);
  assert.equal(validateCompensationPolicy({}).configIsDraft,
    true);
});
test('forbidden field rejected by name only', () => {
  const i = base(); i.grants[0].cardNumber = 'x';
  const r = checkCompensation(i);
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'cardNumber');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
