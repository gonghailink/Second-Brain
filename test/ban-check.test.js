'use strict';
const test = require('node:test'); const assert = require('node:assert');
const s = require('../src/lib/ban_check.js');
const base = { actorId: 'm1', actorRole: 'platform_moderator', targetUserId: 'u2',
  requestId: 'r1', scope: 'matrix_social', reason: 'spam', evidenceRef: 'ev1',
  confirm: true, durationDays: 7, priorSteps: true, history: [] };
test('ban allowed free, data readonly kept, notice+appeal, unban not for sale', () => {
  const d = s.banDecision(base);
  assert.equal(d.decision, 'ban_allowed'); assert.equal(d.charge, 0); assert.equal(d.price, null);
  assert.equal(d.dataAfter, 'readonly_keep'); assert.equal(d.exportAllowed, true);
  assert.equal(d.noticeRequired, true); assert.equal(d.appealable, true);
  assert.equal(d.unbanByPurchase, false); assert.equal(d.paidDaysConsumed, false);
  assert.equal(d.autoRenewPaused, true); assert.equal(d.groupBrainAccessRevoked, true);
});
test('reason, evidence and confirm required', () => {
  assert.equal(s.banDecision({ ...base, reason: 'dislike' }).reason, 'reason_required');
  assert.equal(s.banDecision({ ...base, evidenceRef: '' }).reason, 'evidence_required');
  assert.equal(s.banDecision({ ...base, confirm: false }).reason, 'confirm_required');
});
test('ladder: non-severe needs prior steps, severe may go direct', () => {
  assert.equal(s.banDecision({ ...base, priorSteps: false }).reason, 'ladder_steps_required');
  assert.equal(s.banDecision({ ...base, reason: 'severe_illegal', priorSteps: false }).ok, true);
});
test('only platform roles ban; group owner and member cannot', () => {
  assert.equal(s.banDecision({ ...base, actorRole: 'owner' }).reason, 'actor_not_authorized');
  assert.equal(s.banDecision({ ...base, actorRole: 'member' }).reason, 'actor_not_authorized');
  assert.equal(s.banDecision({ ...base, actorRole: 'platform_admin' }).ok, true);
});
test('cannot ban self or platform admin; tier neither exempts nor aggravates', () => {
  assert.equal(s.banDecision({ ...base, targetUserId: 'm1' }).reason, 'cannot_ban_self');
  assert.equal(s.banDecision({ ...base, targetIsAdmin: true }).reason, 'cannot_ban_platform_admin');
  assert.equal(s.banDecision({ ...base, targetTierId: 'advanced' }).ok, true);
});
test('duration bounded; permanent only severe', () => {
  assert.equal(s.banDecision({ ...base, durationDays: 0 }).reason, 'bad_duration_days');
  assert.equal(s.banDecision({ ...base, durationDays: 999 }).reason, 'bad_duration_days');
  assert.equal(s.banDecision({ ...base, permanent: true }).reason, 'permanent_only_severe');
});
test('long/permanent ban needs second reviewer distinct from actor', () => {
  assert.equal(s.banDecision({ ...base, durationDays: 60 }).reason, 'second_reviewer_required');
  assert.equal(s.banDecision({ ...base, durationDays: 60, reviewerId: 'm1' }).reason, 'second_reviewer_required');
  assert.equal(s.banDecision({ ...base, durationDays: 60, reviewerId: 'm2' }).ok, true);
  assert.equal(s.banDecision({ ...base, reason: 'fraud', permanent: true, reviewerId: 'm2' }).ok, true);
});
test('history unknown refused; idempotent already_banned', () => {
  const x = { ...base }; delete x.history;
  assert.equal(s.banDecision(x).reason, 'history_unknown_refused');
  const d = s.banDecision({ ...base,
    history: [{ requestId: 'r1', targetUserId: 'u2', scope: 'matrix_social', status: 'banned', active: true }] });
  assert.equal(d.decision, 'already_banned'); assert.equal(d.duplicate, true);
  assert.equal(s.banDecision({ ...base, requestId: 'r2',
    history: [{ requestId: 'r1', targetUserId: 'u2', scope: 'matrix_social', status: 'banned', active: true }] }).reason,
    'already_banned_active');
});
test('market scope keeps group access flag off', () => {
  const d = s.banDecision({ ...base, scope: 'market' });
  assert.equal(d.ok, true); assert.equal(d.groupBrainAccessRevoked, false);
});
test('policy guards', () => {
  for (const p of [{ banFee: true }, { sellUnban: true }, { deleteDataOnBan: true },
    { silentBan: true }, { appealChannel: false }, { consumePaidDays: true },
    { autoRenewDuringBan: true }, { groupOwnerPlatformBan: true },
    { maxBanDays: 999 }, { maxBanDays: 0 }]) {
    assert.equal(s.validateBanPolicy(p).ok, false, JSON.stringify(p));
  }
  assert.equal(s.validateBanPolicy({}).ok, true);
});
test('intent fail-closed when ban not open, appeal not shop', () => {
  const d = s.validateBanIntent(base);
  assert.equal(d.ok, false); assert.equal(d.reason, 'ban_not_open'); assert.equal(d.nextStep, 'appeal');
  assert.equal(s.validateBanIntent({ ...base, banOpen: true }).ok, true);
});
test('actions', () => {
  assert.equal(s.validateBanAction({ action: 'ban' }).ok, true);
  assert.equal(s.validateBanAction({ action: 'appeal' }).ok, true);
  assert.equal(s.validateBanAction({ action: 'sell_unban' }).ok, false);
  assert.equal(s.validateBanAction({ action: 'delete_data' }).ok, false);
  assert.equal(s.validateBanAction({ action: 'silent_ban' }).ok, false);
  assert.equal(s.validateBanAction({ action: 'group_owner_ban' }).ok, false);
});
test('state', () => {
  assert.equal(s.banState({ history: [{ status: 'banned' }] }).state, 'banned');
  assert.equal(s.banState({ history: [{ status: 'banned' }, { status: 'lifted' }] }).state, 'lifted');
  assert.equal(s.banState({ history: [] }).state, 'none');
  assert.equal(s.banState({}).state, 'unknown');
});
test('unknown scope refused', () => {
  assert.equal(s.banDecision({ ...base, scope: 'group' }).reason, 'unknown_scope');
});
