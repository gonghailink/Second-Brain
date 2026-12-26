'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { validateUsernamePolicy, checkUsername } =
  require('../scripts/membership_username_check.js');
const base = { venue: 'settings', tier: 'free',
  ownerId: 'u1', requesterId: 'u1',
  requestedUsername: 'James.Yoon' };
test('normalized unique name free tier', () => {
  const r = checkUsername(base);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.username, 'james.yoon');
  assert.strictEqual(r.charge, 0);
  assert.strictEqual(r.derived.isRename, false);
});
test('all tiers incl admin same path', () => {
  for (const tier of
    ['free', 'entry', 'medium', 'advanced', 'admin']) {
    const r = checkUsername({ ...base, tier });
    assert.strictEqual(r.ok, true, tier);
  }
});
test('taken case-insensitive, own current exempt', () => {
  assert.strictEqual(checkUsername({ ...base,
    takenUsernames: ['JAMES.YOON'] }).ok, false);
  const own = checkUsername({ ...base,
    currentUsername: 'james.yoon',
    takenUsernames: ['james.yoon'] });
  assert.strictEqual(own.ok, true);
  assert.strictEqual(own.derived.isRename, false);
});
test('reserved names never issued any case', () => {
  for (const n of ['admin', 'Admin', 'nexusprime',
    'official', 'deeprhys'])
    assert.strictEqual(checkUsername(
      { ...base, requestedUsername: n }).ok, false, n);
  assert.strictEqual(checkUsername({ ...base,
    policy: { extraReserved: ['vipname'] },
    requestedUsername: 'VIPName' }).ok, false);
});
test('charset and length gates', () => {
  for (const n of ['ab', 'a'.repeat(21), '-abc',
    'abc-', 'a..bc', 'a__bc', '中文名', 'a b c'])
    assert.strictEqual(checkUsername(
      { ...base, requestedUsername: n }).ok, false, n);
  assert.strictEqual(checkUsername(
    { ...base, requestedUsername: 'abc' }).ok, true);
});
test('rename cooldown derived, old name held', () => {
  const r = checkUsername({ ...base,
    currentUsername: 'old.name',
    requestedUsername: 'new.name',
    daysSinceLastChange: 10 });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.cooldownRemainingDays, 20);
  const ok = checkUsername({ ...base,
    currentUsername: 'old.name',
    requestedUsername: 'new.name',
    daysSinceLastChange: 30 });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.oldName, 'old.name');
  assert.ok(ok.oldNameHoldDays > 0);
});
test('host config governs cooldown and length draft', () => {
  const policy = { changeCooldownDays: 0, maxLength: 30 };
  const r = checkUsername({ ...base, policy,
    currentUsername: 'old.name',
    requestedUsername: 'a'.repeat(25),
    daysSinceLastChange: 0 });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.configIsDraft, true);
  assert.strictEqual(validateUsernamePolicy(
    { maxLength: 2, minLength: 5 }).ok, false);
  assert.strictEqual(validateUsernamePolicy(
    { changeCooldownDays: 999 }).ok, false);
});
test('display name separate, duplicates allowed', () => {
  const r = checkUsername({ ...base,
    displayName: '  James  ' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.displayName, 'James');
  assert.strictEqual(r.displayNameUnique, false);
  assert.strictEqual(checkUsername({ ...base,
    displayName: 'x'.repeat(41) }).ok, false);
  assert.strictEqual(checkUsername({ ...base,
    displayName: '   ' }).ok, false);
});
test('declared normalized and counts mismatch stopped', () => {
  const r = checkUsername({ ...base,
    declaredNormalized: 'James.Yoon' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.derivedNormalized, 'james.yoon');
  assert.strictEqual(checkUsername({ ...base,
    takenUsernames: ['someone'], declaredTakenCount: 9,
  }).ok, false);
});
test('owner only, venue and tier gates', () => {
  assert.strictEqual(checkUsername(
    { ...base, requesterId: 'other' }).ok, false);
  assert.strictEqual(checkUsername(
    { ...base, venue: 'market' }).ok, false);
  assert.strictEqual(checkUsername(
    { ...base, tier: 'vip' }).ok, false);
});
test('policy iron rules', () => {
  for (const p of [{ paywallForUsername: true },
    { sellUsernames: true },
    { allowReservedNames: true },
    { caseSensitiveUniqueness: true },
    { silentRename: true },
    { displayNameAsIdentity: true },
    { releaseOldNameImmediately: true }])
    assert.strictEqual(validateUsernamePolicy(p).ok,
      false, JSON.stringify(p));
  assert.strictEqual(validateUsernamePolicy({}).ok, true);
});
test('forbidden fields and honest constants', () => {
  const r = checkUsername({ ...base, token: 'x' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.field, 'token');
  const ok = checkUsername(base);
  assert.strictEqual(ok.price, null);
  assert.strictEqual(ok.sellable, 0);
  assert.strictEqual(ok.usernameDelivered, false);
  assert.strictEqual(ok.matrixSocial, 'OFF_RESERVED');
});
