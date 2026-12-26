'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCarryoverPolicy, checkCarryover } =
  require('../scripts/membership_carryover_check.js');

test('basic carryover capped at draft 50% of next quota', () => {
  const r = checkCarryover({ tier: 'entry',
    kind: 'data_calls', quota: 1000, used: 200 });
  assert.equal(r.ok, true);
  assert.equal(r.unused, 800);
  assert.equal(r.carryOut, 500);
  assert.equal(r.forfeited, 300);
  assert.equal(r.forfeitNoticeEssential, true);
  assert.equal(r.nextAvailable, 1500);
  assert.equal(r.carryoverApplied, false);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
});
test('small unused fully carries, no forfeit notice', () => {
  const r = checkCarryover({ tier: 'free',
    kind: 'exports', quota: 100, used: 90 });
  assert.equal(r.carryOut, 10);
  assert.equal(r.forfeited, 0);
  assert.equal(r.forfeitNoticeRequired, false);
});
test('carry-in consumed first and never re-carries', () => {
  const r = checkCarryover({ tier: 'medium',
    kind: 'compute_units', quota: 100, carryIn: 50,
    used: 30 });
  // unused 120, fresh unused 100, cap 50
  assert.equal(r.unused, 120);
  assert.equal(r.freshUnused, 100);
  assert.equal(r.carryOut, 50);
  assert.equal(r.forfeited, 70);
});
test('host cap and expiry configurable within bounds', () => {
  const r = checkCarryover({ tier: 'advanced',
    kind: 'deep_queries', quota: 100, used: 0,
    policy: { capPct: 100, expiryCycles: 3 } });
  assert.equal(r.carryOut, 100);
  assert.equal(r.expiryCycles, 3);
  assert.equal(r.capIsDraft, false);
});
test('cap zero means all unused forfeits with notice', () => {
  const r = checkCarryover({ tier: 'entry',
    kind: 'data_calls', quota: 100, used: 40,
    policy: { capPct: 0 } });
  assert.equal(r.carryOut, 0);
  assert.equal(r.forfeited, 60);
  assert.equal(r.forfeitNoticeEssential, true);
});
test('declared mismatch stops with derived value', () => {
  const r = checkCarryover({ tier: 'entry',
    kind: 'data_calls', quota: 100, used: 10,
    declaredCarryOut: 90 });
  assert.equal(r.ok, false);
  assert.equal(r.derived, 50);
});
test('used beyond available is overage, not carryover', () => {
  const r = checkCarryover({ tier: 'entry',
    kind: 'data_calls', quota: 100, used: 101 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /overage/);
});
test('policy dark patterns rejected', () => {
  for (const p of [{ silentForfeit: true },
      { infiniteRollover: true }, { convertToCash: true },
      { transferable: true }, { freeTierExcluded: true },
      { capPct: 101 }, { expiryCycles: 9 }]) {
    assert.equal(validateCarryoverPolicy(p).ok, false);
  }
});
test('unknown tier/kind and bad amounts stop', () => {
  assert.equal(checkCarryover({ tier: 'vip',
    kind: 'data_calls', quota: 1, used: 0 }).ok, false);
  assert.equal(checkCarryover({ tier: 'free',
    kind: 'storage', quota: 1, used: 0 }).ok, false);
  assert.equal(checkCarryover({ tier: 'free',
    kind: 'exports', quota: 1.5, used: 0 }).ok, false);
  assert.equal(checkCarryover({ tier: 'free',
    kind: 'exports', quota: 0, used: 0 }).ok, false);
});
test('admin superset same road, matrix stays reserved', () => {
  const r = checkCarryover({ isAdmin: true,
    kind: 'data_calls', quota: 100, used: 100 });
  assert.equal(r.ok, true);
  assert.equal(r.tier, 'admin');
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.upgradeVenue, 'shop');
});
test('next quota change drives cap and next available', () => {
  const r = checkCarryover({ tier: 'entry',
    kind: 'data_calls', quota: 100, used: 0,
    nextQuota: 200 });
  assert.equal(r.capAmount, 100);
  assert.equal(r.carryOut, 100);
  assert.equal(r.nextAvailable, 300);
});
test('credential fields rejected without echo', () => {
  const r = checkCarryover({ tier: 'entry',
    kind: 'data_calls', quota: 100, used: 0,
    nested: { apiKey: 'should-not-echo' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('should-not'),
    false);
});
