'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateOfflinePolicy, checkOfflineAccess } =
  require('../scripts/membership_offline_access_check.js');
const base = { tier: 'medium', deviceEncrypted: true,
  deviceBound: true,
  items: [{ category: 'brain_articles', sizeMB: 100 },
    { category: 'files', sizeMB: 50 }] };

test('own data within derived cap caches, no charge', () => {
  const r = checkOfflineAccess({ ...base });
  assert.equal(r.ok, true);
  assert.equal(r.cached, true);
  assert.equal(r.totalMB, 150);
  assert.equal(r.capMB, 512); // 1024 * 50% draft
  assert.equal(r.remainingMB, 362);
  assert.equal(r.charge, 0);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('free tier basic offline allowed, small derived cap', () => {
  const r = checkOfflineAccess({ ...base, tier: 'free',
    items: [{ category: 'profile', sizeMB: 1 }] });
  assert.equal(r.cached, true);
  assert.equal(r.capMB, 2); // 4 * 50%
  assert.equal(r.expiryCleanupMB, 0);
});
test('over cap trims or upgrades via shop, never market', () => {
  const r = checkOfflineAccess({ ...base, tier: 'entry',
    items: [{ category: 'files', sizeMB: 200 }] });
  assert.equal(r.cached, false);
  assert.equal(r.capMB, 150); // 300 * 50%
  assert.equal(r.overMB, 50);
  assert.equal(r.action, 'shop');
});
test('declared total mismatch stops with derived value', () => {
  const r = checkOfflineAccess({ ...base,
    declaredTotalMB: 10 });
  assert.equal(r.ok, false);
  assert.equal(r.derived, 150);
});
test('unencrypted or unbound device never caches', () => {
  assert.equal(checkOfflineAccess({ ...base,
    deviceEncrypted: false }).ok, false);
  assert.equal(checkOfflineAccess({ ...base,
    deviceBound: undefined }).ok, false);
});
test('others data and unknown/duplicate categories stop', () => {
  assert.equal(checkOfflineAccess({ ...base,
    ownerId: 'a', requesterId: 'b' }).ok, false);
  assert.equal(checkOfflineAccess({ ...base,
    items: [{ category: 'others_brain', sizeMB: 1 }] }).ok,
    false);
  assert.equal(checkOfflineAccess({ ...base,
    items: [{ category: 'files', sizeMB: 1 },
      { category: 'files', sizeMB: 2 }] }).ok, false);
  assert.equal(checkOfflineAccess({ ...base,
    items: [{ category: 'files', sizeMB: -1 }] }).ok, false);
});
test('expiry cleanup is notice only, never auto-delete', () => {
  const r = checkOfflineAccess({ ...base });
  assert.equal(r.expiryCleanupMB, 148); // 150 - free cap 2
  assert.equal(r.autoDeleteOnExpiry, false);
  assert.equal(r.onlineDataRetainedOnExpiry, true);
  assert.equal(r.expiryGraceDays, 30);
  assert.equal(r.expiryGraceIsDraft, true);
});
test('offline edits keep both on conflict, count validated', () => {
  const r = checkOfflineAccess({ ...base,
    pendingOfflineEdits: 3 });
  assert.equal(r.conflictHandling, 'keep_both_user_chooses');
  assert.equal(r.remoteWipeOnLogoutOrBan, true);
  assert.equal(checkOfflineAccess({ ...base,
    pendingOfflineEdits: -1 }).ok, false);
});
test('admin superset uses advanced cap same path', () => {
  const r = checkOfflineAccess({ ...base, tier: 'free',
    isAdmin: true,
    items: [{ category: 'files', sizeMB: 4000 }] });
  assert.equal(r.tier, 'advanced');
  assert.equal(r.capMB, 5120); // 10240 * 50%
  assert.equal(r.cached, true);
});
test('host cap pct and grace configurable within bounds', () => {
  const r = checkOfflineAccess({ ...base,
    policy: { capPctOfStorage: 100, expiryGraceDays: 0 } });
  assert.equal(r.capMB, 1024);
  assert.equal(r.capIsDraft, false);
  assert.equal(r.expiryGraceDays, 0);
  assert.equal(validateOfflinePolicy(
    { capPctOfStorage: 5 }).ok, false);
  assert.equal(validateOfflinePolicy(
    { expiryGraceDays: 365 }).ok, false);
});
test('policy dark patterns rejected', () => {
  for (const p of [{ paywallBasicOffline: true },
      { freeTierExcluded: true }, { cacheOthersData: true },
      { includesMatrixSocial: true },
      { plaintextAllowed: true },
      { silentOverwrite: true },
      { silentAutoDeleteOnExpiry: true },
      { noRemoteWipe: true }]) {
    assert.equal(validateOfflinePolicy(p).ok, false,
      JSON.stringify(p));
  }
});
test('venue personal center only; credentials not echoed', () => {
  assert.equal(checkOfflineAccess({ ...base,
    venue: 'market' }).ok, false);
  const r = checkOfflineAccess({ ...base,
    nested: { token: 'should-not-echo' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('should-not'),
    false);
});
