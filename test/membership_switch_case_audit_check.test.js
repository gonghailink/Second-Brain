'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateAuditPolicy, checkSwitchCaseAudit } =
  require('../scripts/membership_switch_case_audit_check.js');
const D = (d) => new Date(Date.UTC(2026, 11, 25 + d)).toISOString();
const H = (n) => n.toString(16).padStart(64, '0');
const STAGES = ['switch', 'readback', 'reconcile',
  'execution', 'closure', 'drift', 'recovery'];
function base() {
  return { userId: 'u1', caseId: 'case-1', tier: 'entry',
    now: D(20), caseCells: ['charts', 'iot'],
    expectedStages: [...STAGES],
    events: STAGES.map((stage, i) => ({ stage, at: D(i),
      actorId: 'op-' + (i % 2), evidenceHash: H(i + 1) })),
    declaredEventCount: STAGES.length,
    audit: { auditedAt: D(10), auditorId: 'auditor-1' } };
}
test('complete independent audit logic only', () => {
  const r = checkSwitchCaseAudit(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'case_audit_complete_logic_only');
  assert.equal(r.derived.eventCount, 7);
  assert.equal(r.derived.actorCount, 2);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.switchCaseAuditDelivered, false);
  assert.equal(r.flipsTrueNumber, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('no audit is pending then overdue', () => {
  const i = base(); delete i.audit; i.now = D(8);
  assert.equal(checkSwitchCaseAudit(i).decision,
    'case_audit_pending_logic_only');
  i.now = D(30);
  assert.equal(checkSwitchCaseAudit(i).decision,
    'case_audit_overdue_logic_only');
});
test('missing core stage stops named', () => {
  const i = base();
  i.expectedStages = STAGES.filter((s) => s !== 'closure');
  const r = checkSwitchCaseAudit(i);
  assert.equal(r.reason, 'core_stages_missing');
  assert.deepEqual(r.missingCore, ['closure']);
});
test('expected stages out of chain order stops', () => {
  const i = base();
  i.expectedStages = ['readback', 'switch', 'reconcile',
    'execution', 'closure'];
  assert.equal(checkSwitchCaseAudit(i).reason,
    'expected_stages_out_of_chain_order');
});
test('missing event stage stops named', () => {
  const i = base();
  i.events = i.events.slice(0, 6);
  i.declaredEventCount = 6;
  const r = checkSwitchCaseAudit(i);
  assert.equal(r.reason, 'audit_stages_missing');
  assert.deepEqual(r.missing, ['recovery']);
});
test('misaligned and duplicate event stage stop', () => {
  const i = base();
  i.events[1].stage = 'reconcile';
  i.events[2].stage = 'readback';
  assert.equal(checkSwitchCaseAudit(i).reason,
    'event_stage_misaligned');
  const j = base(); j.events[6].stage = 'drift';
  assert.equal(checkSwitchCaseAudit(j).reason,
    'duplicate_event_stage');
});
test('evidence hash reuse and bad hash stop', () => {
  const i = base();
  i.events[3].evidenceHash = i.events[0].evidenceHash;
  assert.equal(checkSwitchCaseAudit(i).reason,
    'evidence_hash_reused');
  const j = base(); j.events[0].evidenceHash = 'abc';
  assert.equal(checkSwitchCaseAudit(j).reason,
    'evidence_hash_must_be_64hex');
});
test('event time disorder and future stop', () => {
  const i = base(); i.events[2].at = D(1);
  assert.equal(checkSwitchCaseAudit(i).reason,
    'events_must_be_strictly_increasing');
  const j = base(); j.events[6].at = D(25);
  assert.equal(checkSwitchCaseAudit(j).reason,
    'event_from_future');
});
test('self audit and audit delay stop', () => {
  const i = base(); i.audit.auditorId = 'op-0';
  assert.equal(checkSwitchCaseAudit(i).reason,
    'auditor_must_be_independent');
  const j = base(); j.audit.auditedAt = D(19); j.now = D(20);
  assert.equal(checkSwitchCaseAudit(j).reason,
    'audit_delay_too_wide');
});
test('declared count mismatch and unknown stage stop', () => {
  const i = base(); i.declaredEventCount = 99;
  assert.equal(checkSwitchCaseAudit(i).reason,
    'declared_event_count_mismatch');
  const j = base(); j.expectedStages = [...STAGES, 'magic'];
  assert.equal(checkSwitchCaseAudit(j).reason, 'unknown_stage');
});
test('reserved case cell escalates', () => {
  const i = base();
  i.caseCells = ['charts', 'matrix_social'];
  const r = checkSwitchCaseAudit(i);
  assert.equal(r.reason, 'platform_reserved_escalate');
  assert.equal(r.autoReconcileFrozen, true);
});
test('policy bans skipping and self audit', () => {
  assert.equal(validateAuditPolicy(
    { skipAudit: true }).ok, false);
  assert.equal(validateAuditPolicy(
    { selfAudit: true }).ok, false);
  assert.equal(validateAuditPolicy(
    { reuseEvidence: true }).ok, false);
  assert.equal(validateAuditPolicy(
    { maxAuditDelayMs: 1 }).ok, false);
  assert.equal(validateAuditPolicy({}).configIsDraft, true);
});
test('forbidden field rejected by name only', () => {
  const i = base(); i.audit.token = 'x';
  const r = checkSwitchCaseAudit(i);
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
