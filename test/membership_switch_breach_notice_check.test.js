'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateNoticePolicy, checkBreachNotice } =
  require('../scripts/membership_switch_breach_notice_check.js');
const H = (h) => new Date(Date.UTC(2026, 11, 25) + h * 3600 * 1000).toISOString();
const D = (c) => c.repeat(64);
function notice(audience, h, digest) {
  return { audience, sentAt: H(h), caseId: 'case-1',
    breachedLegs: ['reconcile'], affectedCells: ['charts'],
    progressDigest: digest };
}
function base() {
  return { userId: 'u1', caseId: 'case-1', tier: 'entry',
    now: H(6), breachDetectedAt: H(0),
    breachedLegs: ['reconcile'], affectedCells: ['charts'],
    notices: [notice('user', 0.5, D('a')),
      notice('ops', 0.75, D('b'))],
    declaredDelayMs: 30 * 60 * 1000 };
}
test('both audiences on time logic only', () => {
  const r = checkBreachNotice(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'notice_on_time_logic_only');
  assert.equal(r.derived.firstDelayMs, 30 * 60 * 1000);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.switchBreachNoticeDelivered, false);
  assert.equal(r.flipsTrueNumber, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('exactly at delay limit still on time', () => {
  const i = base();
  i.notices = [notice('user', 1, D('a')), notice('ops', 1.5, D('b'))];
  i.declaredDelayMs = 3600 * 1000;
  assert.equal(checkBreachNotice(i).decision,
    'notice_on_time_logic_only');
});
test('late first notice escalates', () => {
  const i = base();
  i.notices = [notice('user', 2, D('a')), notice('ops', 2.5, D('b'))];
  delete i.declaredDelayMs;
  const r = checkBreachNotice(i);
  assert.equal(r.decision, 'notice_late_escalate_logic_only');
  assert.equal(r.autoReconcileFrozen, true);
});
test('ops only never counts as notified', () => {
  const i = base();
  i.notices = [notice('ops', 0.5, D('a'))];
  const r = checkBreachNotice(i);
  assert.equal(r.decision, 'notice_incomplete_audience_logic_only');
  assert.equal(r.derived.userNotified, false);
});
test('no notice pending then overdue', () => {
  const i = base(); i.notices = []; i.now = H(0.5);
  assert.equal(checkBreachNotice(i).decision,
    'notice_pending_logic_only');
  i.now = H(3);
  assert.equal(checkBreachNotice(i).decision,
    'notice_overdue_escalate_logic_only');
});
test('content missing legs or cells stops', () => {
  const i = base();
  i.notices[0].breachedLegs = ['recover'];
  assert.equal(checkBreachNotice(i).reason,
    'notice_content_missing_breached_legs');
  const j = base(); j.notices[0].affectedCells = [];
  assert.equal(checkBreachNotice(j).reason,
    'notice_content_missing_affected_cells');
});
test('repeat without new progress stops', () => {
  const i = base();
  i.notices.push(notice('user', 1, D('a')));
  assert.equal(checkBreachNotice(i).reason,
    'repeat_notice_without_new_progress');
});
test('declared delay mismatch stops', () => {
  const i = base(); i.declaredDelayMs = 1;
  assert.equal(checkBreachNotice(i).reason,
    'declared_delay_mismatch');
});
test('ack must be by user themselves', () => {
  const i = base();
  i.userAck = { by: 'ops-1', at: H(2) };
  assert.equal(checkBreachNotice(i).reason,
    'ack_must_be_by_user_themselves');
  i.userAck = { by: 'u1', at: H(2) };
  assert.equal(checkBreachNotice(i).derived.userAcked, true);
});
test('reserved affected cell escalates', () => {
  const i = base(); i.affectedCells = ['matrix_social'];
  assert.equal(checkBreachNotice(i).reason,
    'platform_reserved_escalate');
});
test('policy bans hiding breach from user', () => {
  assert.equal(validateNoticePolicy(
    { hideBreachFromUser: true }).ok, false);
  assert.equal(validateNoticePolicy(
    { notifyOpsOnly: true }).ok, false);
  assert.equal(validateNoticePolicy(
    { maxNoticeDelayMs: 1 }).ok, false);
  assert.equal(validateNoticePolicy({}).configIsDraft, true);
});
test('forbidden field rejected by name only', () => {
  const i = base(); i.notices[0].token = 'x';
  const r = checkBreachNotice(i);
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
