'use strict';
const test = require('node:test'); const assert = require('node:assert');
const s = require('../src/lib/warn_check.js');
const base = { actorId: 'm1', actorRole: 'platform_moderator', targetUserId: 'u2',
  requestId: 'r1', scope: 'matrix_social', reason: 'spam', evidenceRef: 'ev1',
  confirm: true, today: '2026-12-24', history: [] };
const hist = (id, warnedAt, extra = {}) => ({ requestId: id, targetUserId: 'u2',
  scope: 'matrix_social', reason: 'spam', status: 'warned', warnedAt, ...extra });
test('warn allowed free, no restriction, notice+appeal, removal not for sale', () => {
  const d = s.warnDecision(base);
  assert.equal(d.decision, 'warn_allowed'); assert.equal(d.charge, 0); assert.equal(d.price, null);
  assert.equal(d.level, 1); assert.equal(d.restrictionApplied, false);
  assert.equal(d.dataAfter, 'writable_unchanged'); assert.equal(d.noticeRequired, true);
  assert.equal(d.appealable, true); assert.equal(d.correctionChannel, true);
  assert.equal(d.eraseByPurchase, false); assert.equal(d.paidDaysConsumed, false);
  assert.equal(d.autoRenewPaused, false); assert.equal(d.publicShaming, false);
  assert.equal(d.escalationSuggested, false); assert.equal(d.nextStep, 'none');
});
test('reason, evidence, confirm, today required', () => {
  assert.equal(s.warnDecision({ ...base, reason: 'dislike' }).reason, 'reason_required');
  assert.equal(s.warnDecision({ ...base, evidenceRef: '' }).reason, 'evidence_required');
  assert.equal(s.warnDecision({ ...base, confirm: false }).reason, 'confirm_required');
  assert.equal(s.warnDecision({ ...base, today: '2026-13-01' }).reason, 'bad_today');
});
test('severe reasons escalate, never warn-only', () => {
  for (const reason of ['fraud', 'severe_illegal']) {
    const d = s.warnDecision({ ...base, reason });
    assert.equal(d.reason, 'severe_needs_escalation'); assert.equal(d.nextStep, 'escalation_review');
  }
});
test('only platform roles warn; group owner and member cannot', () => {
  assert.equal(s.warnDecision({ ...base, actorRole: 'owner' }).reason, 'actor_not_authorized');
  assert.equal(s.warnDecision({ ...base, actorRole: 'member' }).reason, 'actor_not_authorized');
  assert.equal(s.warnDecision({ ...base, actorRole: 'platform_admin' }).ok, true);
});
test('cannot warn self or platform admin; tier neither exempts nor aggravates', () => {
  assert.equal(s.warnDecision({ ...base, targetUserId: 'm1' }).reason, 'cannot_warn_self');
  assert.equal(s.warnDecision({ ...base, targetIsAdmin: true }).reason, 'cannot_warn_platform_admin');
  assert.equal(s.warnDecision({ ...base, targetTierId: 'advanced' }).ok, true);
  assert.throws(() => s.warnDecision({ ...base, targetTierId: 'nope' }), RangeError);
});
test('ladder level counts effective warnings in window; third suggests limit review', () => {
  const d2 = s.warnDecision({ ...base, reason: 'harassment',
    history: [hist('r0', '2026-12-01')] });
  assert.equal(d2.level, 2); assert.equal(d2.escalationSuggested, false);
  const d3 = s.warnDecision({ ...base, reason: 'harassment',
    history: [hist('r0', '2026-12-01'), hist('r9', '2026-11-01', { reason: 'rule_violation' })] });
  assert.equal(d3.level, 3); assert.equal(d3.escalationSuggested, true);
  assert.equal(d3.nextStep, 'limit_review'); assert.equal(d3.restrictionApplied, false);
});
test('cooldown blocks same scope+reason repeat, other reason passes', () => {
  assert.equal(s.warnDecision({ ...base, history: [hist('r0', '2026-12-20')] }).reason,
    'warn_cooldown');
  assert.equal(s.warnDecision({ ...base, reason: 'harassment',
    history: [hist('r0', '2026-12-20')] }).ok, true);
  assert.equal(s.warnDecision({ ...base, history: [hist('r0', '2026-12-01')] }).ok, true);
});
test('expired and overturned records do not count toward ladder', () => {
  const d = s.warnDecision({ ...base, history: [
    hist('r0', '2026-01-01'), hist('r9', '2026-12-01', { status: 'overturned' })] });
  assert.equal(d.level, 1); assert.equal(d.priorWarnCount, 0);
});
test('history unknown/bad refused; idempotent already_warned', () => {
  const x = { ...base }; delete x.history;
  assert.equal(s.warnDecision(x).reason, 'history_unknown_refused');
  assert.equal(s.warnDecision({ ...base, history: [{ requestId: 'r0' }] }).reason, 'bad_history');
  assert.equal(s.warnDecision({ ...base, history: [hist('r0', '2027-01-01')] }).reason, 'bad_history');
  const d = s.warnDecision({ ...base, history: [hist('r1', '2026-12-24')] });
  assert.equal(d.decision, 'already_warned'); assert.equal(d.duplicate, true);
});
test('policy guards', () => {
  for (const p of [{ warnFee: true }, { sellWarnRemoval: true }, { restrictOnWarn: true },
    { deleteDataOnWarn: true }, { silentWarn: true }, { publicWarn: true },
    { appealChannel: false }, { consumePaidDays: true }, { pauseAutoRenewOnWarn: true },
    { groupOwnerPlatformWarn: true }, { indefiniteRecord: true },
    { retentionDays: 999 }, { cooldownDays: -1 }]) {
    assert.equal(s.validateWarnPolicy(p).ok, false, JSON.stringify(p));
  }
  assert.equal(s.validateWarnPolicy({}).ok, true);
});
test('intent fail-closed when warn not open, appeal not shop', () => {
  const d = s.validateWarnIntent(base);
  assert.equal(d.ok, false); assert.equal(d.reason, 'warn_not_open'); assert.equal(d.nextStep, 'appeal');
  assert.equal(s.validateWarnIntent({ ...base, warnOpen: true }).ok, true);
});
test('actions; acknowledge is not admission', () => {
  assert.equal(s.validateWarnAction({ action: 'warn' }).ok, true);
  const ack = s.validateWarnAction({ action: 'acknowledge' });
  assert.equal(ack.ok, true); assert.equal(ack.admission, false); assert.equal(ack.appealable, true);
  for (const a of ['sell_warn_removal', 'restrict', 'delete_data', 'charge',
    'silent_warn', 'public_warn', 'group_owner_warn']) {
    assert.equal(s.validateWarnAction({ action: a }).ok, false, a);
  }
});
test('state counts only effective records', () => {
  assert.equal(s.warnState({ today: '2026-12-24', history: [hist('r0', '2026-12-01')] }).state, 'warned');
  assert.equal(s.warnState({ today: '2026-12-24', history: [hist('r0', '2026-01-01')] }).state, 'none');
  assert.equal(s.warnState({ today: '2026-12-24', history: [] }).state, 'none');
  assert.equal(s.warnState({}).state, 'unknown');
});
test('unknown scope refused', () => {
  assert.equal(s.warnDecision({ ...base, scope: 'group' }).reason, 'unknown_scope');
  assert.equal(s.warnDecision({ ...base, scope: 'market' }).ok, true);
});
