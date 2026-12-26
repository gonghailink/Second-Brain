'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { validateAvatarPolicy, checkAvatar } =
  require('../scripts/membership_avatar_check.js');
const base = { venue: 'personal_center', tier: 'free',
  ownerId: 'u1', requesterId: 'u1' };
const img = { format: 'png', bytes: 204800,
  width: 512, height: 512, metadataStripped: true };
test('keep by default, remove back to default anytime', () => {
  const keep = checkAvatar(base);
  assert.strictEqual(keep.ok, true);
  assert.strictEqual(keep.effective, 'unchanged');
  const rm = checkAvatar({ ...base, action: 'remove' });
  assert.strictEqual(rm.ok, true);
  assert.strictEqual(rm.effective, 'default');
  assert.strictEqual(rm.derived.isDefault, true);
  assert.strictEqual(rm.charge, 0);
});
test('all tiers incl admin same path, set allowed', () => {
  for (const tier of
    ['free', 'entry', 'medium', 'advanced', 'admin']) {
    const r = checkAvatar({ ...base, tier,
      action: 'set', image: img });
    assert.strictEqual(r.ok, true, tier);
    assert.strictEqual(r.effective, 'custom');
  }
});
test('format whitelist, svg/gif/script never', () => {
  for (const format of ['svg', 'gif', 'html', 'exe']) {
    const r = checkAvatar({ ...base, action: 'set',
      image: { ...img, format } });
    assert.strictEqual(r.ok, false, format);
    assert.deepStrictEqual(r.allowedFormats,
      ['png', 'jpeg', 'webp']);
  }
  for (const format of ['png', 'jpeg', 'webp'])
    assert.strictEqual(checkAvatar({ ...base,
      action: 'set', image: { ...img, format } }).ok,
      true, format);
});
test('size and edge draft config enforced', () => {
  assert.strictEqual(checkAvatar({ ...base,
    action: 'set',
    image: { ...img, bytes: 3 * 1024 * 1024 } }).ok,
    false);
  assert.strictEqual(checkAvatar({ ...base,
    action: 'set',
    image: { ...img, bytes: 3 * 1024 * 1024 },
    policy: { maxBytes: 5 * 1024 * 1024 } }).ok, true);
  assert.strictEqual(checkAvatar({ ...base,
    action: 'set', image: { ...img, width: 32 } }).ok,
    false);
  assert.strictEqual(checkAvatar({ ...base,
    action: 'set', image: { ...img, height: 8192 } }).ok,
    false);
  assert.strictEqual(checkAvatar({ ...base,
    action: 'set', image: { ...img, bytes: 0 } }).ok,
    false);
  assert.strictEqual(validateAvatarPolicy(
    { maxBytes: 10 }).ok, false);
  assert.strictEqual(validateAvatarPolicy(
    { minEdge: 512, maxEdge: 256 }).ok, false);
});
test('metadata must be stripped, location never stored', () => {
  assert.strictEqual(checkAvatar({ ...base,
    action: 'set',
    image: { ...img, metadataStripped: false } }).ok,
    false);
  const noFlag = { ...img };
  delete noFlag.metadataStripped;
  assert.strictEqual(checkAvatar({ ...base,
    action: 'set', image: noFlag }).ok, false);
  assert.strictEqual(checkAvatar({ ...base,
    action: 'set',
    image: { ...img, hasLocationMetadata: true } }).ok,
    false);
  const ok = checkAvatar({ ...base, action: 'set',
    image: img });
  assert.strictEqual(ok.metadataStored, false);
  assert.strictEqual(ok.faceRecognition, false);
});
test('derived pixels/aspect recomputed, mismatch stopped', () => {
  const r = checkAvatar({ ...base, action: 'set',
    image: { ...img, width: 800, height: 400 },
    declaredPixels: 320000 });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.derived.pixels, 320000);
  assert.strictEqual(r.derived.aspectRatio, 2);
  assert.strictEqual(r.derived.isSquare, false);
  const bad = checkAvatar({ ...base, action: 'set',
    image: img, declaredPixels: 999 });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.derived.pixels, 262144);
});
test('owner only, venue/tier/action gates', () => {
  assert.strictEqual(checkAvatar(
    { ...base, requesterId: 'other' }).ok, false);
  assert.strictEqual(checkAvatar(
    { ...base, venue: 'market' }).ok, false);
  assert.strictEqual(checkAvatar(
    { ...base, tier: 'vip' }).ok, false);
  assert.strictEqual(checkAvatar(
    { ...base, action: 'steal' }).ok, false);
  assert.strictEqual(checkAvatar(
    { ...base, action: 'set' }).ok, false);
});
test('policy iron rules and honest constants', () => {
  for (const p of [{ paywallForAvatar: true },
    { sellAvatarData: true },
    { faceRecognition: true },
    { forceRealPhoto: true },
    { keepExifMetadata: true },
    { allowSvgOrScript: true }])
    assert.strictEqual(validateAvatarPolicy(p).ok,
      false, JSON.stringify(p));
  assert.strictEqual(validateAvatarPolicy({}).ok, true);
  const bad = checkAvatar({ ...base,
    faceTemplate: 'x' });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.field, 'faceTemplate');
  const ok = checkAvatar({ ...base, action: 'set',
    image: img });
  assert.strictEqual(ok.price, null);
  assert.strictEqual(ok.sellable, 0);
  assert.strictEqual(ok.avatarDelivered, false);
  assert.strictEqual(ok.matrixSocial, 'OFF_RESERVED');
  assert.strictEqual(ok.configIsDraft, true);
});
