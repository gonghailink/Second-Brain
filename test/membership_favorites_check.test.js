'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { validateFavoritesPolicy, checkFavorites } =
  require('../scripts/membership_favorites_check.js');
const base = { venue: 'favorites', tier: 'free',
  ownerId: 'u1', requesterId: 'u1',
  currentFavoriteIds: ['a1', 'a2'] };
const item = { id: 'a3', type: 'article' };
test('list by default, derived counts recomputed', () => {
  const r = checkFavorites(base);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.action, 'list');
  assert.strictEqual(r.derived.countBefore, 2);
  assert.strictEqual(r.derived.countAfter, 2);
  assert.strictEqual(r.derived.cap, 100);
  assert.strictEqual(r.derived.remaining, 98);
  assert.strictEqual(r.derived.usagePct, 2);
  assert.strictEqual(r.visibility, 'private');
  assert.strictEqual(r.charge, 0);
});
test('add across all tiers incl admin same path', () => {
  const caps = { free: 100, entry: 500, medium: 2000,
    advanced: 10000, admin: 10000 };
  for (const [tier, cap] of Object.entries(caps)) {
    const r = checkFavorites({ ...base, tier,
      action: 'add', item });
    assert.strictEqual(r.ok, true, tier);
    assert.strictEqual(r.derived.countAfter, 3, tier);
    assert.strictEqual(r.derived.cap, cap, tier);
  }
  for (const type of
    ['article', 'chart', 'data_source', 'product', 'note'])
    assert.strictEqual(checkFavorites({ ...base,
      action: 'add', item: { id: 'x', type } }).ok,
      true, type);
});
test('duplicate add idempotent, remove anytime', () => {
  const dup = checkFavorites({ ...base, action: 'add',
    item: { id: ' a1 ', type: 'article' } });
  assert.strictEqual(dup.ok, true);
  assert.strictEqual(dup.derived.alreadyFavorited, true);
  assert.strictEqual(dup.derived.countAfter, 2);
  const rm = checkFavorites({ ...base, action: 'remove',
    item: { id: 'a1', type: 'article' } });
  assert.strictEqual(rm.ok, true);
  assert.strictEqual(rm.derived.removed, true);
  assert.strictEqual(rm.derived.countAfter, 1);
  const rmMissing = checkFavorites({ ...base,
    action: 'remove', item });
  assert.strictEqual(rmMissing.ok, true);
  assert.strictEqual(rmMissing.derived.removed, false);
  assert.strictEqual(rmMissing.derived.countAfter, 2);
});
test('cap reached honest stop, never silent evict', () => {
  const full = Array.from({ length: 100 },
    (_, i) => 'id' + i);
  const r = checkFavorites({ ...base,
    currentFavoriteIds: full, action: 'add', item });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'favorites_cap_reached');
  assert.strictEqual(r.derived.remaining, 0);
  // 宿主调高草案上限后可加
  const raised = checkFavorites({ ...base,
    currentFavoriteIds: full, action: 'add', item,
    policy: { caps: { free: 200 } } });
  assert.strictEqual(raised.ok, true);
  assert.strictEqual(raised.derived.countAfter, 101);
  // 已收藏条目在满额时重复加仍幂等放行
  const dupFull = checkFavorites({ ...base,
    currentFavoriteIds: full, action: 'add',
    item: { id: 'id0', type: 'note' } });
  assert.strictEqual(dupFull.ok, true);
  assert.strictEqual(dupFull.derived.alreadyFavorited, true);
});
test('clear needs explicit confirm, empty clear free', () => {
  assert.strictEqual(checkFavorites({ ...base,
    action: 'clear' }).ok, false);
  const ok = checkFavorites({ ...base, action: 'clear',
    explicitConfirm: true });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.derived.countAfter, 0);
  assert.strictEqual(ok.derived.removed, true);
  const empty = checkFavorites({ ...base,
    currentFavoriteIds: [], action: 'clear' });
  assert.strictEqual(empty.ok, true);
  assert.strictEqual(empty.derived.removed, false);
});
test('caps draft config monotonic and range gated', () => {
  assert.strictEqual(validateFavoritesPolicy(
    { caps: { free: 600 } }).ok, false); // 超入门500逆序
  assert.strictEqual(validateFavoritesPolicy(
    { caps: { free: 0 } }).ok, false);
  assert.strictEqual(validateFavoritesPolicy(
    { caps: { vip: 10 } }).ok, false);
  assert.strictEqual(validateFavoritesPolicy(
    { caps: { entry: 800, medium: 3000 } }).ok, true);
  assert.strictEqual(validateFavoritesPolicy({}).ok, true);
});
test('owner/venue/tier/item gates and dirty current', () => {
  assert.strictEqual(checkFavorites(
    { ...base, requesterId: 'other' }).ok, false);
  assert.strictEqual(checkFavorites(
    { ...base, venue: 'market' }).ok, false);
  assert.strictEqual(checkFavorites(
    { ...base, tier: 'vip' }).ok, false);
  assert.strictEqual(checkFavorites({ ...base,
    action: 'add', item: { id: 'x', type: 'video' } }).ok,
    false);
  assert.strictEqual(checkFavorites({ ...base,
    action: 'add', item: { id: '  ', type: 'note' } }).ok,
    false);
  assert.strictEqual(checkFavorites({ ...base,
    currentFavoriteIds: ['a1', ' a1'] }).ok, false);
  assert.strictEqual(checkFavorites({ ...base,
    action: 'steal' }).ok, false);
});
test('declared mismatch stopped with derived truth', () => {
  const bad = checkFavorites({ ...base, action: 'add',
    item, declaredCountAfter: 99 });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.derived.countAfter, 3);
  assert.strictEqual(checkFavorites({ ...base,
    action: 'add', item, declaredCountAfter: 3 }).ok, true);
});
test('policy iron rules and honest constants', () => {
  for (const p of [{ paywallForFavorites: true },
    { sellFavoritesData: true },
    { publicByDefault: true },
    { silentEvictOldest: true },
    { clearWithoutConfirm: true }])
    assert.strictEqual(validateFavoritesPolicy(p).ok,
      false, JSON.stringify(p));
  const bad = checkFavorites({ ...base, token: 'x' });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.field, 'token');
  const ok = checkFavorites({ ...base, action: 'add', item });
  assert.strictEqual(ok.price, null);
  assert.strictEqual(ok.sellable, 0);
  assert.strictEqual(ok.favoritesDelivered, false);
  assert.strictEqual(ok.matrixSocial, 'OFF_RESERVED');
  assert.strictEqual(ok.configIsDraft, true);
});
