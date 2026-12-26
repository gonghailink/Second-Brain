'use strict';
const test = require('node:test'); const assert = require('node:assert');
const s = require('../src/lib/kick_check.js');
const hist = [{ requestId: 'j1', targetId: 'g1', targetUserId: 'u2', kind: 'group', status: 'joined' }];
const base = { actorId: 'u1', actorRole: 'owner', targetUserId: 'u2', targetRole: 'member',
  requestId: 'r1', targetId: 'g1', kind: 'group', reason: 'spam', confirm: true, history: hist };
test('kick allowed free data+membership kept, notice+appeal', () => {
  const d = s.kickDecision(base);
  assert.equal(d.decision, 'kick_allowed'); assert.equal(d.charge, 0); assert.equal(d.price, null);
  assert.equal(d.dataKept, true); assert.equal(d.membershipKept, true);
  assert.equal(d.noticeRequired, true); assert.equal(d.appealable, true);
  assert.equal(d.permanentBan, false); assert.equal(d.groupBrainAccessRevoked, true);
  assert.equal(d.cooldownDays, 7); assert.equal(d.rejoinAfterCooldown, true);
});
test('reason and confirm required', () => {
  assert.equal(s.kickDecision({ ...base, reason: undefined }).reason, 'reason_required');
  assert.equal(s.kickDecision({ ...base, reason: 'dislike' }).reason, 'reason_required');
  assert.equal(s.kickDecision({ ...base, confirm: false }).reason, 'confirm_required');
});
test('cannot kick self, use leave', () => {
  assert.equal(s.kickDecision({ ...base, targetUserId: 'u1' }).reason, 'cannot_kick_self_use_leave');
});
test('cannot kick owner or peer/higher', () => {
  assert.equal(s.kickDecision({ ...base, targetRole: 'owner' }).reason, 'cannot_kick_owner');
  assert.equal(s.kickDecision({ ...base, actorRole: 'admin', targetRole: 'admin' }).reason, 'cannot_kick_peer_or_higher');
  assert.equal(s.kickDecision({ ...base, actorRole: 'moderator', targetRole: 'admin' }).reason, 'cannot_kick_peer_or_higher');
});
test('member cannot kick, moderator can kick member', () => {
  assert.equal(s.kickDecision({ ...base, actorRole: 'member' }).reason, 'actor_not_authorized');
  assert.equal(s.kickDecision({ ...base, actorRole: 'moderator' }).ok, true);
});
test('not member refused', () => {
  assert.equal(s.kickDecision({ ...base, history: [] }).reason, 'not_member');
});
test('history unknown refused', () => {
  const x = { ...base }; delete x.history;
  assert.equal(s.kickDecision(x).reason, 'history_unknown_refused');
});
test('idempotent already_kicked', () => {
  const d = s.kickDecision({ ...base,
    history: [{ requestId: 'r1', targetId: 'g1', targetUserId: 'u2', status: 'kicked' }] });
  assert.equal(d.decision, 'already_kicked'); assert.equal(d.duplicate, true);
});
test('team kick no group access flag', () => {
  const d = s.kickDecision({ ...base, kind: 'team', targetId: 't1',
    history: [{ requestId: 'j1', targetId: 't1', targetUserId: 'u2', kind: 'team', status: 'joined' }] });
  assert.equal(d.ok, true); assert.equal(d.groupBrainAccessRevoked, false);
});
test('policy guards', () => {
  for (const p of [{ kickFee: true }, { deleteDataOnKick: true }, { cancelMembershipOnKick: true },
    { silentKick: true }, { appealChannel: false }, { permanentBanOnKick: true },
    { platformAdminKickAnyGroup: true }, { cooldownDays: 999 }, { cooldownDays: -1 }]) {
    assert.equal(s.validateKickPolicy(p).ok, false, JSON.stringify(p));
  }
  assert.equal(s.validateKickPolicy({}).ok, true);
  assert.equal(s.validateKickPolicy({ cooldownDays: 0 }).cooldownDays, 0);
});
test('intent fail-closed when matrix closed, shop hint', () => {
  const d = s.validateKickIntent(base);
  assert.equal(d.ok, false); assert.equal(d.reason, 'kick_not_open'); assert.equal(d.nextStep, 'shop');
  assert.equal(s.validateKickIntent({ ...base, kickOpen: true, matrixSocialOpen: true }).ok, true);
});
test('actions', () => {
  assert.equal(s.validateKickAction({ action: 'kick' }).ok, true);
  assert.equal(s.validateKickAction({ action: 'appeal' }).ok, true);
  assert.equal(s.validateKickAction({ action: 'permanent_ban' }).ok, false);
  assert.equal(s.validateKickAction({ action: 'delete_data' }).ok, false);
  assert.equal(s.validateKickAction({ action: 'silent_kick' }).ok, false);
  assert.equal(s.validateKickAction({ action: 'charge' }).ok, false);
});
test('state', () => {
  assert.equal(s.kickState({ history: hist }).state, 'member');
  assert.equal(s.kickState({ history: [{ status: 'kicked' }] }).state, 'kicked');
  assert.equal(s.kickState({ history: [] }).state, 'none');
  assert.equal(s.kickState({}).state, 'unknown');
});
test('unknown kind/role refused, tier does not buy authority', () => {
  assert.equal(s.kickDecision({ ...base, kind: 'invite' }).reason, 'unknown_kind');
  assert.equal(s.kickDecision({ ...base, actorRole: 'superuser' }).reason, 'unknown_role');
  assert.equal(s.kickDecision({ ...base, actorRole: 'member', actorTierId: 'advanced' }).reason, 'actor_not_authorized');
});
