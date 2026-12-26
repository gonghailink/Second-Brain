'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { deriveMembershipSwitches } =
  require('../src/lib/membership_switch_check.js');
const { validateReadbackPolicy, checkSwitchReadback } =
  require('../scripts/membership_switch_readback_check.js');

function observedFor(tier, extra = {}) {
  const r = deriveMembershipSwitches({ tier, ...extra });
  assert.equal(r.ok, true);
  return r.switches.map((s) => ({ feature: s.feature, on: s.on }));
}
function base(over = {}) {
  return { userId: 'u1', tier: 'entry',
    appliedAt: '2026-12-25T02:00:00+08:00',
    observedAt: '2026-12-25T02:01:00+08:00',
    now: '2026-12-25T02:02:00+08:00',
    observedSwitches: observedFor('entry'), ...over };
}

test('full readback matching derivation verifies', () => {
  const r = checkSwitchReadback(base());
  assert.equal(r.ok, true);
  assert.equal(r.readbackVerified, true);
  assert.equal(r.switchReadbackDelivered, false);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.derived.mismatchCount, 0);
  assert.equal(r.derived.expectedCount,
    r.derived.observedCount);
});

test('policy rejects trusting host expected / sampling', () => {
  const r = validateReadbackPolicy(
    { trustHostExpected: true, sampleOnlyReadback: true,
      acceptStaleSnapshot: true, reservedMayReadOn: true });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 4);
});

test('missing switch cell stops and names it', () => {
  const obs = observedFor('entry').slice(1);
  const r = checkSwitchReadback(base({ observedSwitches: obs }));
  assert.equal(r.ok, false);
  assert.equal(r.derived.missingCount, 1);
  assert.equal(r.missing.length, 1);
});

test('extra unknown switch cell stops', () => {
  const obs = [...observedFor('entry'),
    { feature: 'made_up_feature', on: true }];
  const r = checkSwitchReadback(base({ observedSwitches: obs }));
  assert.equal(r.ok, false);
  assert.deepEqual(r.extra, ['made_up_feature']);
});

test('flipped switch state mismatches with derivation', () => {
  const obs = observedFor('entry');
  obs[0] = { ...obs[0], on: !obs[0].on };
  const r = checkSwitchReadback(base({ observedSwitches: obs }));
  assert.equal(r.ok, false);
  assert.equal(r.derived.mismatchCount, 1);
  assert.equal(r.mismatched[0].feature, obs[0].feature);
});

test('reserved matrix_social reading on is highest stop', () => {
  const obs = observedFor('advanced')
    .map((s) => s.feature === 'matrix_social'
      ? { ...s, on: true } : s);
  const r = checkSwitchReadback(base(
    { tier: 'advanced', observedSwitches: obs }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'platform_reserved_read_on');
  assert.deepEqual(r.reservedReadOn, ['matrix_social']);
});

test('readback before apply is stale snapshot', () => {
  const r = checkSwitchReadback(base(
    { observedAt: '2026-12-25T01:59:00+08:00' }));
  assert.equal(r.ok, false);
  assert.equal(r.reason,
    'readback_before_apply_is_stale_snapshot');
});

test('stale readback age stops, configurable limit', () => {
  const r = checkSwitchReadback(base(
    { now: '2026-12-25T02:30:00+08:00' }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'readback_stale');
  const ok = checkSwitchReadback(base({
    now: '2026-12-25T02:30:00+08:00',
    policy: { maxReadbackAgeMs: 3600 * 1000 } }));
  assert.equal(ok.ok, true);
});

test('duplicate observed cell stops', () => {
  const obs = observedFor('entry');
  obs.push({ ...obs[0] });
  const r = checkSwitchReadback(base({ observedSwitches: obs }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'observed_switch_duplicated');
});

test('declared mismatch count must match derived', () => {
  const r = checkSwitchReadback(base(
    { declaredMismatchCount: 3 }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'declared_mismatch_count_mismatch');
  assert.equal(r.derived.mismatchCount, 0);
});

test('non-boolean on and empty readback stop', () => {
  const obs = observedFor('entry');
  obs[0] = { feature: obs[0].feature, on: 'yes' };
  assert.equal(checkSwitchReadback(
    base({ observedSwitches: obs })).ok, false);
  assert.equal(checkSwitchReadback(
    base({ observedSwitches: [] })).ok, false);
});

test('credential field rejected without echoing value', () => {
  const r = checkSwitchReadback(base({ token: 'x' }));
  assert.equal(r.ok, false);
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
