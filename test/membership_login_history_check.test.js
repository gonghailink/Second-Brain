'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { validateLoginHistoryPolicy, checkLoginHistory } =
  require('../scripts/membership_login_history_check.js');
const NOW = 1798200000;
const HASH = 'b'.repeat(64);
const entry = (id, over = {}) => ({ id,
  atEpochSeconds: NOW - 3600, outcome: 'success',
  method: 'passkey', deviceKnown: true, ipHash: HASH,
  countryCode: 'SG', ...over });
const base = { venue: 'personal_center', tier: 'free',
  ownerId: 'u1', requesterId: 'u1', nowEpochSeconds: NOW,
  entries: [entry('e1')] };
test('own history free tier allowed, counts derived', () => {
  const r = checkLoginHistory({ ...base, entries: [
    entry('e1'),
    entry('e2', { outcome: 'failure', method: 'password' }),
    entry('e3', { outcome: 'blocked', method: 'password' }),
  ] });
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(
    [r.derived.total, r.derived.success,
     r.derived.failure, r.derived.blocked], [3, 1, 1, 1]);
  assert.strictEqual(r.charge, 0);
});
test('admin never views others raw history', () => {
  for (const tier of ['free', 'advanced', 'admin']) {
    const r = checkLoginHistory({ ...base, tier,
      requesterId: 'someone-else' });
    assert.strictEqual(r.ok, false, tier);
  }
  assert.strictEqual(
    checkLoginHistory({ ...base, tier: 'admin' }).ok, true);
});
test('new device success needs alert, ack clears', () => {
  const r = checkLoginHistory({ ...base,
    marketingOptOut: true,
    entries: [entry('e1', { deviceKnown: false })] });
  assert.strictEqual(r.needsAlert, true);
  assert.deepStrictEqual(r.alertIds, ['e1']);
  assert.strictEqual(r.alertSuppressedByMarketingOptOut, false);
  const ack = checkLoginHistory({ ...base,
    entries: [entry('e1',
      { deviceKnown: false, acknowledged: true })] });
  assert.strictEqual(ack.needsAlert, false);
  assert.strictEqual(ack.derived.newDeviceSuccess, 1);
});
test('failure on new device is not a success alert', () => {
  const r = checkLoginHistory({ ...base, entries: [
    entry('e1', { outcome: 'failure', deviceKnown: false })] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.needsAlert, false);
  assert.strictEqual(r.derived.failure, 1);
});
test('declared counts mismatch stopped with derived', () => {
  const r = checkLoginHistory({ ...base, declaredFailure: 9 });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.derived.failure, 0);
  assert.strictEqual(checkLoginHistory(
    { ...base, declaredTotal: 1, declaredSuccess: 1 }).ok, true);
});
test('expired entries named, visible sorted desc', () => {
  const r = checkLoginHistory({ ...base, entries: [
    entry('old', { atEpochSeconds: NOW - 100 * 86400 }),
    entry('newer', { atEpochSeconds: NOW - 60 }),
    entry('older', { atEpochSeconds: NOW - 7200 }),
  ] });
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.visibleIds, ['newer', 'older']);
  assert.deepStrictEqual(r.expiredIds, ['old']);
  assert.strictEqual(r.retentionDays, 90);
  assert.strictEqual(r.retentionIsDraft, true);
});
test('raw ip and precise location refused no echo', () => {
  const r = checkLoginHistory({ ...base,
    entries: [entry('e1', { ipAddress: '1.2.3.4' })] });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.field, 'ipAddress');
  assert.ok(!JSON.stringify(r).includes('1.2.3.4'));
  assert.strictEqual(checkLoginHistory({ ...base,
    entries: [entry('e1', { latitude: 1.35 })] }).ok, false);
});
test('entry validation: hash, country, dup, future', () => {
  for (const entries of [
    [entry('e1', { ipHash: 'short' })],
    [entry('e1', { countryCode: 'Singapore' })],
    [entry('e1'), entry('e1')],
    [entry('e1', { atEpochSeconds: NOW + 1 })],
    [entry('e1', { outcome: 'maybe' })],
    [entry('e1', { method: 'sms' })],
    [entry('e1', { deviceKnown: 'yes' })],
  ]) assert.strictEqual(
    checkLoginHistory({ ...base, entries }).ok, false);
});
test('export own history allowed all tiers', () => {
  for (const tier of ['free', 'entry', 'medium', 'advanced']) {
    const r = checkLoginHistory(
      { ...base, tier, action: 'export' });
    assert.strictEqual(r.ok, true, tier);
    assert.strictEqual(r.charge, 0);
  }
});
test('policy iron rules and draft range', () => {
  for (const p of [{ paywallForLoginHistory: true },
    { adminViewsOthersRaw: true }, { sellLoginData: true },
    { storeRawIp: true }, { storePreciseLocation: true },
    { hideFailedLogins: true }, { silentDeleteHistory: true },
    { suppressNewDeviceAlert: true },
    { retentionDays: 29 }, { retentionDays: 731 }])
    assert.strictEqual(validateLoginHistoryPolicy(p).ok,
      false, JSON.stringify(p));
  const d = validateLoginHistoryPolicy({});
  assert.strictEqual(d.retentionDays, 90);
  assert.strictEqual(validateLoginHistoryPolicy(
    { retentionDays: 30 }).ok, true);
});
test('venue, tier, action, honest constants', () => {
  assert.strictEqual(checkLoginHistory(
    { ...base, venue: 'market' }).ok, false);
  assert.strictEqual(checkLoginHistory(
    { ...base, tier: 'vip' }).ok, false);
  assert.strictEqual(checkLoginHistory(
    { ...base, action: 'delete_all' }).ok, false);
  const r = checkLoginHistory(base);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.sellable, 0);
  assert.strictEqual(r.loginHistoryDelivered, false);
  assert.strictEqual(r.matrixSocial, 'OFF_RESERVED');
});
test('empty history honest zero', () => {
  const r = checkLoginHistory({ ...base, entries: [] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.derived.total, 0);
  assert.strictEqual(r.needsAlert, false);
});
