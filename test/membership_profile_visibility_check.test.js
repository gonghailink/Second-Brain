'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { validateVisibilityPolicy, checkProfileVisibility } =
  require('../scripts/membership_profile_visibility_check.js');
const base = { venue: 'settings', tier: 'free',
  ownerId: 'u1', requesterId: 'u1' };
test('default all private, not discoverable, free', () => {
  const r = checkProfileVisibility(base);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.derived.privateCount, 8);
  assert.strictEqual(r.derived.publicCount, 0);
  assert.strictEqual(r.discoverable, false);
  assert.strictEqual(r.charge, 0);
});
test('all tiers incl admin same path', () => {
  for (const tier of
    ['free', 'entry', 'medium', 'advanced', 'admin']) {
    const r = checkProfileVisibility({ ...base, tier });
    assert.strictEqual(r.ok, true, tier);
  }
});
test('widening needs explicit confirm, derived list', () => {
  const r = checkProfileVisibility({ ...base,
    requested: { username: 'public', avatar: 'members' } });
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.widened.sort(),
    ['avatar', 'username']);
  const ok = checkProfileVisibility({ ...base,
    requested: { username: 'public', avatar: 'members' },
    explicitConfirm: true });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.derived.publicCount, 1);
  assert.strictEqual(ok.derived.membersCount, 1);
  assert.strictEqual(ok.derived.widenedCount, 2);
});
test('narrowing anytime without confirm', () => {
  const r = checkProfileVisibility({ ...base,
    current: { username: 'public', bio: 'members' },
    requested: { username: 'private', bio: 'private' } });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.derived.publicCount, 0);
  assert.strictEqual(r.derived.widenedCount, 0);
});
test('unrequested fields keep current, never reset', () => {
  const r = checkProfileVisibility({ ...base,
    current: { country: 'members' },
    requested: { bio: 'members' },
    explicitConfirm: true });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.effective.country, 'members');
  assert.strictEqual(r.effective.bio, 'members');
  assert.strictEqual(r.effective.avatar, 'private');
});
test('sensitive fields never visible any level', () => {
  for (const f of ['email', 'phone', 'storageUsage',
    'balance', 'loginHistory', 'billingHistory']) {
    const r = checkProfileVisibility({ ...base,
      requested: { [f]: 'private' },
      explicitConfirm: true });
    assert.strictEqual(r.ok, false, f);
    assert.strictEqual(r.field, f);
  }
});
test('unknown field and level stopped', () => {
  assert.strictEqual(checkProfileVisibility({ ...base,
    requested: { nickname: 'public' } }).ok, false);
  assert.strictEqual(checkProfileVisibility({ ...base,
    requested: { bio: 'everyone' } }).ok, false);
  assert.strictEqual(checkProfileVisibility({ ...base,
    requested: 'public' }).ok, false);
});
test('discoverable opt-in only, needs username visible', () => {
  assert.strictEqual(checkProfileVisibility({ ...base,
    requestedDiscoverable: true,
    explicitConfirm: true }).ok, false);
  const noConfirm = checkProfileVisibility({ ...base,
    current: { username: 'members' },
    requestedDiscoverable: true });
  assert.strictEqual(noConfirm.ok, false);
  assert.strictEqual(noConfirm.discoverableWidened, true);
  const ok = checkProfileVisibility({ ...base,
    current: { username: 'members' },
    requestedDiscoverable: true, explicitConfirm: true });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.discoverable, true);
  const off = checkProfileVisibility({ ...base,
    current: { username: 'members' },
    currentDiscoverable: true,
    requestedDiscoverable: false });
  assert.strictEqual(off.ok, true);
  assert.strictEqual(off.discoverable, false);
});
test('tier badge hideable, bio length draft config', () => {
  const r = checkProfileVisibility({ ...base,
    current: { tierBadge: 'public' },
    requested: { tierBadge: 'private' },
    bioText: '  hello brain  ' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.effective.tierBadge, 'private');
  assert.strictEqual(r.bio, 'hello brain');
  assert.strictEqual(checkProfileVisibility({ ...base,
    bioText: 'x'.repeat(161) }).ok, false);
  assert.strictEqual(checkProfileVisibility({ ...base,
    policy: { bioMaxLength: 200 },
    bioText: 'x'.repeat(161) }).ok, true);
  assert.strictEqual(validateVisibilityPolicy(
    { bioMaxLength: 999 }).ok, false);
});
test('declared public count mismatch stopped', () => {
  const r = checkProfileVisibility({ ...base,
    current: { username: 'public' },
    declaredPublicCount: 5 });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.derived.publicCount, 1);
  assert.strictEqual(checkProfileVisibility({ ...base,
    current: { username: 'public' },
    declaredPublicCount: 1 }).ok, true);
});
test('owner only, venue and tier gates', () => {
  assert.strictEqual(checkProfileVisibility(
    { ...base, requesterId: 'other' }).ok, false);
  assert.strictEqual(checkProfileVisibility(
    { ...base, venue: 'market' }).ok, false);
  assert.strictEqual(checkProfileVisibility(
    { ...base, tier: 'vip' }).ok, false);
});
test('policy iron rules and honest constants', () => {
  for (const p of [{ paywallForPrivacy: true },
    { sellProfileData: true },
    { forcePublicProfile: true },
    { silentWidening: true },
    { sensitiveFieldsPublic: true },
    { forceTierBadge: true },
    { discoverableByDefault: true }])
    assert.strictEqual(validateVisibilityPolicy(p).ok,
      false, JSON.stringify(p));
  assert.strictEqual(validateVisibilityPolicy({}).ok, true);
  const bad = checkProfileVisibility(
    { ...base, token: 'x' });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.field, 'token');
  const ok = checkProfileVisibility(base);
  assert.strictEqual(ok.price, null);
  assert.strictEqual(ok.sellable, 0);
  assert.strictEqual(ok.profileVisibilityDelivered, false);
  assert.strictEqual(ok.matrixSocial, 'OFF_RESERVED');
  assert.deepStrictEqual(ok.sensitiveFieldsVisible, []);
});
