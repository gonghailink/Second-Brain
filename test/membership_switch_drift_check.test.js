'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateDriftPolicy, checkSwitchDrift } =
  require('../scripts/membership_switch_drift_check.js');
const { deriveMembershipSwitches } =
  require('../src/lib/membership_switch_check.js');
function cells(mutate) {
  const d = deriveMembershipSwitches({ tier: 'entry' });
  let rows = d.switches.map((s) =>
    ({ feature: s.feature, on: s.on }));
  if (mutate) rows = mutate(rows, d);
  return rows;
}
function base() {
  return { userId: 'u1', tier: 'entry',
    closedAt: '2026-12-25T01:00:00+08:00',
    now: '2026-12-25T02:10:00+08:00',
    samples: [
      { observedAt: '2026-12-25T01:30:00+08:00',
        observedSwitches: cells() },
      { observedAt: '2026-12-25T02:05:00+08:00',
        observedSwitches: cells() },
    ] };
}
test('policy rejects skipping periodic readback', () => {
  assert.strictEqual(validateDriftPolicy(
    { skipPeriodicReadback: true }).ok, false);
  assert.strictEqual(validateDriftPolicy(
    { ignoreDrift: true }).ok, false);
  assert.strictEqual(validateDriftPolicy({}).ok, true);
});
test('clean samples report no drift logic only', () => {
  const r = checkSwitchDrift(base());
  assert.strictEqual(r.ok, true, r.reason);
  assert.strictEqual(r.decision, 'no_drift_logic_only');
  assert.strictEqual(r.derived.driftCount, 0);
  assert.strictEqual(r.switchDriftDelivered, false);
  assert.strictEqual(r.flipsTrueNumber, false);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.sellable, 0);
  assert.strictEqual(r.matrixSocial, 'OFF_RESERVED');
});
test('drifted cell named and reopens reconcile', () => {
  const b = base();
  let flipped;
  b.samples[1].observedSwitches = cells((rows, d) => {
    const c = d.switches.find((s) => s.on &&
      s.reason === 'membership_tier_auto_open');
    flipped = c.feature;
    return rows.map((r) => r.feature === flipped
      ? { ...r, on: false } : r);
  });
  const r = checkSwitchDrift(b);
  assert.strictEqual(r.ok, true, r.reason);
  assert.strictEqual(r.decision,
    'drift_detected_reopen_reconcile_logic_only');
  assert.strictEqual(r.driftCells.length, 1);
  assert.strictEqual(r.driftCells[0].feature, flipped);
  assert.strictEqual(r.driftCells[0].firstSeenSample, 1);
});
test('reserved read on escalates stop', () => {
  const b = base();
  b.samples[0].observedSwitches = cells((rows) =>
    rows.map((r) => r.feature === 'matrix_social'
      ? { ...r, on: true } : r));
  const r = checkSwitchDrift(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason,
    'platform_reserved_read_on_escalate');
});
test('sample before closure is stale snapshot', () => {
  const b = base();
  b.samples[0].observedAt = '2026-12-25T00:30:00+08:00';
  assert.strictEqual(checkSwitchDrift(b).ok, false);
});
test('non increasing samples stop', () => {
  const b = base();
  b.samples[1].observedAt = b.samples[0].observedAt;
  assert.strictEqual(checkSwitchDrift(b).ok, false);
});
test('monitoring gap stops', () => {
  const b = base();
  b.policy = { maxGapMs: 10 * 60 * 1000 };
  const r = checkSwitchDrift(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason,
    'monitoring_gap_exceeds_draft_limit');
});
test('stale latest sample stops', () => {
  const b = base();
  b.now = '2026-12-25T05:00:00+08:00';
  const r = checkSwitchDrift(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason,
    'latest_sample_stale_monitoring_lapsed');
});
test('missing cell in sample stops', () => {
  const b = base();
  b.samples[1].observedSwitches =
    b.samples[1].observedSwitches.slice(1);
  assert.strictEqual(checkSwitchDrift(b).ok, false);
});
test('declared counts derived check', () => {
  const b = base(); b.declaredDriftCount = 3;
  assert.strictEqual(checkSwitchDrift(b).ok, false);
  const c = base(); c.declaredSampleCount = 9;
  assert.strictEqual(checkSwitchDrift(c).ok, false);
  const d = base();
  d.declaredSampleCount = 2; d.declaredDriftCount = 0;
  assert.strictEqual(checkSwitchDrift(d).ok, true);
});
test('empty samples stop', () => {
  const b = base(); b.samples = [];
  assert.strictEqual(checkSwitchDrift(b).ok, false);
});
test('forbidden credential field rejected not echoed', () => {
  const b = base(); b.token = 'x';
  const r = checkSwitchDrift(b);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.field, 'token');
  assert.ok(!JSON.stringify(r).includes('"x"'));
});
