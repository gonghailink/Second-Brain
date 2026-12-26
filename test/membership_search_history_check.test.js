'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSearchHistoryPolicy, checkSearchHistory } =
  require('../scripts/membership_search_history_check.js');
const base = { venue: 'personal_center', tier: 'free',
  ownerId: 'u1', requesterId: 'u1' };

test('policy rejects paywall/sell/ad/pause-fake', () => {
  for (const p of [{ paywallForHistory: true },
    { sellHistoryData: true }, { publicByDefault: true },
    { adTargetingFromHistory: true },
    { recordWhilePaused: true },
    { clearWithoutConfirm: true },
    { silentEvictOldest: true }])
    assert.equal(validateSearchHistoryPolicy(p).ok, false);
  assert.equal(validateSearchHistoryPolicy({}).ok, true);
});

test('caps monotonic, draft flagged', () => {
  const r = validateSearchHistoryPolicy(
    { caps: { free: 5000, entry: 100 } });
  assert.equal(r.ok, false);
  assert.equal(validateSearchHistoryPolicy({}).configIsDraft, true);
});

test('record normalizes and counts', () => {
  const r = checkSearchHistory({ ...base, action: 'record',
    currentQueries: ['Alpha'], query: '  Beta   Gamma ' });
  assert.equal(r.ok, true);
  assert.equal(r.derived.recorded, true);
  assert.equal(r.derived.countAfter, 2);
  assert.equal(r.visibility, 'private');
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
});

test('paused truly does not record', () => {
  const r = checkSearchHistory({ ...base, action: 'record',
    paused: true, currentQueries: ['a'], query: 'b' });
  assert.equal(r.ok, true);
  assert.equal(r.derived.recorded, false);
  assert.equal(r.derived.countAfter, 1);
});

test('consecutive duplicate idempotent', () => {
  const r = checkSearchHistory({ ...base, action: 'record',
    currentQueries: ['Alpha'], query: ' alpha ' });
  assert.equal(r.derived.duplicate, true);
  assert.equal(r.derived.countAfter, 1);
});

test('eviction disclosed with derived count', () => {
  const r = checkSearchHistory({ ...base, action: 'record',
    policy: { caps: { free: 2, entry: 2, medium: 2,
      advanced: 2 } },
    currentQueries: ['a', 'b'], query: 'c' });
  assert.equal(r.derived.evictedCount, 1);
  assert.equal(r.derived.countAfter, 2);
  const bad = checkSearchHistory({ ...base, action: 'record',
    policy: { caps: { free: 2, entry: 2, medium: 2,
      advanced: 2 } },
    currentQueries: ['a', 'b'], query: 'c',
    declaredEvictedCount: 0 });
  assert.equal(bad.ok, false);
});

test('delete_one removes all hits, missing idempotent', () => {
  const r = checkSearchHistory({ ...base,
    action: 'delete_one',
    currentQueries: ['a', 'b', 'A'], query: 'a' });
  assert.equal(r.derived.removed, true);
  assert.equal(r.derived.countAfter, 1);
  const miss = checkSearchHistory({ ...base,
    action: 'delete_one',
    currentQueries: ['b'], query: 'zz' });
  assert.equal(miss.ok, true);
  assert.equal(miss.derived.removed, false);
});

test('clear needs confirm, empty exempt', () => {
  assert.equal(checkSearchHistory({ ...base,
    action: 'clear', currentQueries: ['a'] }).ok, false);
  assert.equal(checkSearchHistory({ ...base,
    action: 'clear', currentQueries: ['a'],
    explicitConfirm: true }).derived.countAfter, 0);
  assert.equal(checkSearchHistory({ ...base,
    action: 'clear', currentQueries: [] }).ok, true);
});

test('owner only, admin cannot view others', () => {
  assert.equal(checkSearchHistory({ ...base, tier: 'admin',
    requesterId: 'admin1', action: 'list' }).ok, false);
  assert.equal(checkSearchHistory({ ...base, tier: 'admin',
    action: 'list' }).derived.cap, 20000);
});

test('pause/resume state derived', () => {
  assert.equal(checkSearchHistory({ ...base,
    action: 'pause' }).derived.pausedAfter, true);
  assert.equal(checkSearchHistory({ ...base, paused: true,
    action: 'resume' }).derived.pausedAfter, false);
});

test('venue/tier/action and declared mismatch stop', () => {
  assert.equal(checkSearchHistory({ ...base,
    venue: 'market' }).ok, false);
  assert.equal(checkSearchHistory({ ...base,
    tier: 'vip' }).ok, false);
  assert.equal(checkSearchHistory({ ...base,
    action: 'export_all' }).ok, false);
  assert.equal(checkSearchHistory({ ...base, action: 'record',
    query: 'x', declaredCountAfter: 9 }).ok, false);
});

test('forbidden credential field rejected, name only', () => {
  const r = checkSearchHistory({ ...base,
    nested: { apiKey: 'should-not-echo' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('should-not-echo'),
    false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.searchHistoryDelivered, false);
});
