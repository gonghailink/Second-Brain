'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipSnapshot, validateSnapshotPolicy, snapshotHash,
  BASIC_IDS } = require('../src/lib/membership_snapshot_check.js');
const HASH = 'a'.repeat(64);
function snap(over = {}) {
  const s = { userId: 'u1', tier: 'medium',
    asOf: '2026-12-24T10:00:00+08:00',
    capturedAt: '2026-12-24T10:05:00+08:00',
    openSwitches: [...BASIC_IDS, 'virtual_shop'].sort(),
    ledgerSeq: 7, ledgerHash: HASH, prevSnapshotHash: null, ...over };
  if (!('snapshotHash' in over)) s.snapshotHash = snapshotHash(s);
  return s;
}
const wrap = (s, extra = {}) =>
  ({ snapshot: s, checkedAt: '2026-12-24T12:00:00+08:00', ...extra });

test('valid snapshot proves the moment, grants nothing now', () => {
  const r = checkMembershipSnapshot(wrap(snap()));
  assert.equal(r.ok, true); assert.equal(r.decision, 'snapshot_valid');
  assert.equal(r.usable, false); assert.equal(r.grantsAccess, false);
  assert.equal(r.snapshotRecorded, false);
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.openSwitchCount, BASIC_IDS.length + 1);
});
test('tampered content breaks the hash', () => {
  const s = snap();
  s.openSwitches = [...s.openSwitches, 'iot_connect'].sort();
  assert.equal(checkMembershipSnapshot(wrap(s)).reason,
    'snapshot_hash_mismatch');
  assert.equal(checkMembershipSnapshot(wrap(snap({ snapshotHash: 'x' })))
    .reason, 'snapshot_hash_required');
});
test('reserved-off matrix never appears open, policy cannot allow', () => {
  const s = snap({ openSwitches: [...BASIC_IDS, 'matrix_social'].sort() });
  assert.equal(checkMembershipSnapshot(wrap(s)).reason,
    'reserved_off_never_open');
  assert.equal(validateSnapshotPolicy({ allowReservedOffOpen: true }).ok,
    false);
  assert.equal(validateSnapshotPolicy({ snapshotGrantsAccess: true }).ok,
    false);
  assert.equal(validateSnapshotPolicy({ allowBackdating: true }).ok, false);
});
test('basic switches missing means distorted snapshot', () => {
  const s = snap({ openSwitches: BASIC_IDS.slice(1).sort() });
  const r = checkMembershipSnapshot(wrap(s));
  assert.equal(r.reason, 'basic_switches_missing_snapshot_distorted');
  assert.deepEqual(r.missingBasic, [BASIC_IDS[0]]);
});
test('canonical order, duplicates and unknown switches refused', () => {
  const unsorted = [...BASIC_IDS].reverse();
  assert.equal(checkMembershipSnapshot(wrap(snap(
    { openSwitches: unsorted }))).reason,
    'open_switches_not_canonical_order');
  const dup = [...BASIC_IDS, BASIC_IDS[0]].sort();
  assert.equal(checkMembershipSnapshot(wrap(snap(
    { openSwitches: dup }))).reason, 'open_switches_duplicated');
  const unknown = [...BASIC_IDS, 'teleport'].sort();
  assert.equal(checkMembershipSnapshot(wrap(snap(
    { openSwitches: unknown }))).reason, 'unknown_switch');
});
test('source must trace to ledger, timestamps need timezone', () => {
  assert.equal(checkMembershipSnapshot(wrap(snap({ ledgerSeq: 0 }))).reason,
    'ledger_seq_required');
  assert.equal(checkMembershipSnapshot(wrap(snap({ ledgerHash: 'zz' })))
    .reason, 'ledger_hash_required');
  assert.equal(checkMembershipSnapshot(wrap(snap(
    { asOf: '2026-12-24T10:00:00' }))).reason,
    'as_of_must_be_timestamp_with_timezone');
  assert.equal(checkMembershipSnapshot(wrap(snap({ tier: 'vip' }))).reason,
    'unknown_tier');
});
test('capture lag bounded, no future snapshots', () => {
  const late = snap({ capturedAt: '2026-12-26T10:05:00+08:00' });
  assert.equal(checkMembershipSnapshot(
    { snapshot: late, checkedAt: '2026-12-27T00:00:00+08:00' }).reason,
    'capture_lag_exceeded');
  assert.equal(checkMembershipSnapshot(
    { snapshot: late, checkedAt: '2026-12-27T00:00:00+08:00',
      policy: { maxCaptureLagHours: 72 } }).ok, true);
  assert.equal(validateSnapshotPolicy({ maxCaptureLagHours: 9999 }).ok,
    false);
  assert.equal(checkMembershipSnapshot(wrap(snap(),
    { checkedAt: '2026-12-24T09:00:00+08:00' })).reason,
    'snapshot_from_future');
  assert.equal(checkMembershipSnapshot(wrap(snap(
    { capturedAt: '2026-12-24T09:00:00+08:00' }))).reason,
    'cannot_capture_before_as_of');
});
test('chain advances only, backdating and broken chain refused', () => {
  const first = snap();
  const second = snap({ asOf: '2026-12-24T11:00:00+08:00',
    capturedAt: '2026-12-24T11:05:00+08:00', ledgerSeq: 9,
    prevSnapshotHash: first.snapshotHash });
  assert.equal(checkMembershipSnapshot(
    wrap(second, { previousSnapshot: first })).ok, true);
  const broken = snap({ asOf: '2026-12-24T11:00:00+08:00',
    capturedAt: '2026-12-24T11:05:00+08:00', ledgerSeq: 9,
    prevSnapshotHash: HASH });
  assert.equal(checkMembershipSnapshot(
    wrap(broken, { previousSnapshot: first })).reason,
    'snapshot_chain_broken');
  const backdated = snap({ ledgerSeq: 9,
    prevSnapshotHash: first.snapshotHash });
  assert.equal(checkMembershipSnapshot(
    wrap(backdated, { previousSnapshot: first })).reason,
    'snapshot_time_not_advancing_no_backdating');
  assert.equal(checkMembershipSnapshot(wrap(second)).reason,
    'prev_hash_without_previous_snapshot_unverifiable');
});
test('credential and amount fields rejected without echo', () => {
  const r = checkMembershipSnapshot(
    { ...wrap(snap()), nested: { password: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'password');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
  assert.equal(checkMembershipSnapshot(
    { ...wrap(snap()), amountCents: 1500 }).field, 'amountCents');
});
