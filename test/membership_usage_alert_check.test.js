'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkMembershipUsageAlert, validateUsageAlertPolicy } =
  require('../scripts/membership_usage_alert_check.js');
const base = { userId: 'u1', tier: 'entry',
  kind: 'storage', used: 50, quota: 100 };
test('within quota no alert', () => {
  const r = checkMembershipUsageAlert(base);
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'within_quota');
  assert.equal(r.usagePct, 50);
  assert.equal(r.remaining, 50);
  assert.equal(r.mayAlert, false);
  assert.equal(r.charge, 0);
  assert.equal(r.price, null);
});
test('crossing 70 and 90 alerts once each', () => {
  const r = checkMembershipUsageAlert(
    { ...base, used: 95, alertedThresholds: [70] });
  assert.equal(r.decision, 'alert_due');
  assert.deepEqual(r.pendingThresholds, [90]);
  assert.equal(r.mayAlert, true);
});
test('full quota essential beats opt-out, goes shop', () => {
  const r = checkMembershipUsageAlert(
    { ...base, used: 120, alertsOptedOut: true });
  assert.equal(r.decision, 'quota_full');
  assert.equal(r.essential, true);
  assert.equal(r.mayAlert, true);
  assert.equal(r.remaining, 0);
  assert.equal(r.nextAction, 'shop');
  assert.equal(r.autoCharged, false);
});
test('free tier gets alerts too', () => {
  const r = checkMembershipUsageAlert(
    { ...base, tier: 'free', used: 80 });
  assert.equal(r.mayAlert, true);
  assert.deepEqual(r.pendingThresholds, [70]);
});
test('advanced full gives no buy action', () => {
  const r = checkMembershipUsageAlert(
    { ...base, tier: 'advanced', used: 100 });
  assert.equal(r.nextAction, null);
});
test('declared numbers must match derived', () => {
  assert.equal(checkMembershipUsageAlert(
    { ...base, declaredUsagePct: 51 }).reason,
    'declared_usage_pct_must_match_derived');
  assert.equal(checkMembershipUsageAlert(
    { ...base, declaredRemaining: 49 }).reason,
    'declared_remaining_must_match_derived');
});
test('policy rejects scare, auto-charge, paid alerts', () => {
  for (const p of [{ scareCopy: true },
      { fakeCountdown: true }, { hideDismissEntry: true },
      { chargeForAlerts: true }, { freeTierNoAlerts: true },
      { autoChargeOnAlert: true },
      { autoUpgradeOnAlert: true }])
    assert.equal(validateUsageAlertPolicy(p).ok, false);
});
test('thresholds configurable but strictly increasing', () => {
  assert.deepEqual(validateUsageAlertPolicy(
    { thresholdsPct: [50, 80] }).thresholds, [50, 80]);
  for (const t of [[90, 70], [0], [101], [70, 70],
      [10, 20, 30, 40, 50], []])
    assert.equal(validateUsageAlertPolicy(
      { thresholdsPct: t }).ok, false);
});
test('opt-out suppresses non-essential only', () => {
  const r = checkMembershipUsageAlert(
    { ...base, used: 80, alertsOptedOut: true });
  assert.equal(r.mayAlert, false);
  assert.equal(r.decision, 'alert_due');
});
test('unknown tier kind venue rejected', () => {
  assert.equal(checkMembershipUsageAlert(
    { ...base, tier: 'gold' }).ok, false);
  assert.equal(checkMembershipUsageAlert(
    { ...base, kind: 'money' }).ok, false);
  assert.equal(checkMembershipUsageAlert(
    { ...base, venue: 'market' }).ok, false);
});
test('invalid numbers and alerted list rejected', () => {
  assert.equal(checkMembershipUsageAlert(
    { ...base, quota: 0 }).ok, false);
  assert.equal(checkMembershipUsageAlert(
    { ...base, used: -1 }).ok, false);
  assert.equal(checkMembershipUsageAlert(
    { ...base, alertedThresholds: [55] }).ok, false);
  assert.equal(checkMembershipUsageAlert(
    { ...base, alertedThresholds: [70, 70] }).ok, false);
});
test('credentials rejected without echo, matrix off', () => {
  const r = checkMembershipUsageAlert(
    { ...base, nested: { apiKey: 'x' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
  assert.equal(checkMembershipUsageAlert(base)
    .matrixSocial, 'OFF_RESERVED');
});
