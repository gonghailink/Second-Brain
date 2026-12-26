'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateArchivePolicy, checkCaseArchive } =
  require('../scripts/membership_switch_case_archive_check.js');
const D = (d) => new Date(Date.UTC(2026, 11, 25) +
  d * 24 * 3600 * 1000).toISOString();
function base() {
  return { userId: 'u1', caseId: 'case-1', tier: 'entry',
    now: D(30), caseCells: ['charts'],
    auditCompleted: true, noticeCompleted: true,
    compensationSettled: true, closedAt: D(0),
    evidenceHashes: ['a'.repeat(64), 'b'.repeat(64)],
    accessLog: [{ by: 'auditor-1', at: D(1),
      reason: 'quarterly audit review' }] };
}
test('all closures archived within retention logic only', () => {
  const r = checkCaseArchive(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision,
    'archived_within_retention_logic_only');
  assert.equal(r.derived.evidenceCount, 2);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.switchCaseArchiveDelivered, false);
  assert.equal(r.flipsTrueNumber, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('open closure blocks archiving and is named', () => {
  const i = base(); i.compensationSettled = false;
  const r = checkCaseArchive(i);
  assert.equal(r.decision, 'not_ready_to_archive_logic_only');
  assert.deepEqual(r.derived.openClosures, ['compensation']);
});
test('duplicate evidence hash stops', () => {
  const i = base();
  i.evidenceHashes = ['a'.repeat(64), 'a'.repeat(64)];
  assert.equal(checkCaseArchive(i).reason,
    'evidence_hash_duplicated');
});
test('unlogged access stops', () => {
  const i = base();
  i.accessLog = [{ by: 'x', at: D(1), reason: '无' }];
  assert.equal(checkCaseArchive(i).reason,
    'archive_access_must_be_logged');
});
test('deletion before retention expires stops', () => {
  const i = base();
  i.deletion = { requestedBy: 'a', approvedBy: 'b', at: D(30) };
  assert.equal(checkCaseArchive(i).reason,
    'deletion_before_retention_expires');
});
test('deletion after retention with two people allowed', () => {
  const i = base(); i.now = D(400);
  i.deletion = { requestedBy: 'a', approvedBy: 'b', at: D(400) };
  assert.equal(checkCaseArchive(i).decision,
    'archive_deletion_allowed_logic_only');
});
test('legal hold blocks deletion forever', () => {
  const i = base(); i.now = D(400); i.legalHold = true;
  i.deletion = { requestedBy: 'a', approvedBy: 'b', at: D(400) };
  assert.equal(checkCaseArchive(i).reason,
    'legal_hold_blocks_deletion');
});
test('self approved deletion stops', () => {
  const i = base(); i.now = D(400);
  i.deletion = { requestedBy: 'a', approvedBy: 'a', at: D(400) };
  assert.equal(checkCaseArchive(i).reason,
    'deletion_requires_two_people');
});
test('retention expired without deletion named', () => {
  const i = base(); i.now = D(400);
  assert.equal(checkCaseArchive(i).decision,
    'archived_retention_expired_logic_only');
});
test('reserved case cell escalates', () => {
  const i = base(); i.caseCells = ['matrix_social'];
  assert.equal(checkCaseArchive(i).reason,
    'platform_reserved_escalate');
});
test('policy bans early archive and unlogged access', () => {
  assert.equal(validateArchivePolicy(
    { archiveBeforeClosure: true }).ok, false);
  assert.equal(validateArchivePolicy(
    { unloggedAccessAllowed: true }).ok, false);
  assert.equal(validateArchivePolicy(
    { retentionMs: 1 }).ok, false);
  assert.equal(validateArchivePolicy({}).configIsDraft, true);
});
test('forbidden field rejected by name only', () => {
  const i = base(); i.accessLog[0].secret = 'x';
  const r = checkCaseArchive(i);
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'secret');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
