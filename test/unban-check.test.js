'use strict';
const test = require('node:test'); const assert = require('node:assert');
const s = require('../src/lib/unban_check.js');
const ban = { requestId: 'b1', targetUserId: 'u2', scope: 'matrix_social',
  status: 'banned', active: true, reason: 'spam', durationDays: 7, actorId: 'm9' };
const base = { actorId: 'm1', actorRole: 'platform_moderator', targetUserId: 'u2',
  requestId: 'r1', scope: 'matrix_social', route: 'appeal_upheld',
  reviewRef: 'rev1', confirm: true, history: [ban] };
test('unban allowed free, scope restored only, tier/data kept, notice', () => {
  const d = s.unbanDecision(base);
  assert.equal(d.decision, 'unban_allowed'); assert.equal(d.charge, 0); assert.equal(d.price, null);
  assert.equal(d.accessRestored, 'matrix_social'); assert.equal(d.otherScopesUnchanged, true);
  assert.equal(d.noticeRequired, true); assert.equal(d.membershipTierUnchanged, true);
  assert.equal(d.paidDaysPreserved, true); assert.equal(d.unbanByPurchase, false);
  assert.equal(d.privateShared, false); assert.equal(d.banRequestId, 'b1');
});
test('group brain access not auto-restored; auto-renew only with consent', () => {
  const d = s.unbanDecision(base);
  assert.equal(d.groupBrainAccessRestored, false); assert.equal(d.groupRejoinRequired, true);
  assert.equal(d.autoRenewResumed, false);
  assert.equal(s.unbanDecision({ ...base, autoRenewConsent: true }).autoRenewResumed, true);
  assert.equal(s.unbanDecision({ ...base, scope: 'market',
    history: [{ ...ban, scope: 'market' }] }).groupRejoinRequired, false);
});
test('route, review ref and confirm required', () => {
  assert.equal(s.unbanDecision({ ...base, route: 'paid' }).reason, 'route_required');
  assert.equal(s.unbanDecision({ ...base, reviewRef: '' }).reason, 'review_ref_required');
  assert.equal(s.unbanDecision({ ...base, confirm: false }).reason, 'confirm_required');
  assert.equal(s.unbanDecision({ ...base, route: 'mistaken_ban' }).ok, true);
});
test('only platform roles unban; self and group owner cannot', () => {
  assert.equal(s.unbanDecision({ ...base, actorRole: 'owner' }).reason, 'actor_not_authorized');
  assert.equal(s.unbanDecision({ ...base, actorRole: 'member' }).reason, 'actor_not_authorized');
  assert.equal(s.unbanDecision({ ...base, targetUserId: 'm1' }).reason, 'cannot_unban_self_use_appeal');
  assert.equal(s.unbanDecision({ ...base, actorRole: 'platform_admin' }).ok, true);
});
test('not banned, wrong scope, unknown history refused', () => {
  assert.equal(s.unbanDecision({ ...base, history: [] }).reason, 'not_banned');
  assert.equal(s.unbanDecision({ ...base, scope: 'market' }).reason, 'not_banned');
  const x = { ...base }; delete x.history;
  assert.equal(s.unbanDecision(x).reason, 'history_unknown_refused');
  assert.equal(s.unbanDecision({ ...base, scope: 'group' }).reason, 'unknown_scope');
});
test('ambiguous active bans need banRequestId selector', () => {
  const h = [ban, { ...ban, requestId: 'b2' }];
  assert.equal(s.unbanDecision({ ...base, history: h }).reason, 'ambiguous_active_bans');
  assert.equal(s.unbanDecision({ ...base, history: h, banRequestId: 'b2' }).banRequestId, 'b2');
});
test('permanent/severe/long unban needs second reviewer distinct from actor', () => {
  const perm = { ...ban, permanent: true, reason: 'fraud', durationDays: null };
  assert.equal(s.unbanDecision({ ...base, history: [perm] }).reason, 'second_reviewer_required');
  assert.equal(s.unbanDecision({ ...base, history: [perm], reviewerId: 'm1' }).reason, 'second_reviewer_required');
  assert.equal(s.unbanDecision({ ...base, history: [perm], reviewerId: 'm2' }).ok, true);
  const long = { ...ban, durationDays: 60 };
  assert.equal(s.unbanDecision({ ...base, history: [long] }).reason, 'second_reviewer_required');
});
test('appeal reviewer must differ from original banner', () => {
  assert.equal(s.unbanDecision({ ...base, actorId: 'm9' }).reason,
    'appeal_reviewer_must_differ_from_banner');
  const perm = { ...ban, permanent: true, reason: 'fraud', durationDays: null };
  assert.equal(s.unbanDecision({ ...base, history: [perm], reviewerId: 'm9' }).reason,
    'appeal_reviewer_must_differ_from_banner');
});
test('legal hold blocks unban, points to appeal not shop', () => {
  const d = s.unbanDecision({ ...base, legalHold: true });
  assert.equal(d.reason, 'legal_hold_blocks_unban'); assert.equal(d.nextStep, 'appeal');
});
test('expired route needs real expiry reached; permanent never expires', () => {
  const exp = { ...ban, expiresAt: '2026-12-20T00:00:00Z' };
  const e = { ...base, route: 'expired', reviewRef: undefined, history: [exp] };
  assert.equal(s.unbanDecision({ ...e, now: '2026-12-24T00:00:00Z' }).ok, true);
  assert.equal(s.unbanDecision({ ...e, now: '2026-12-19T00:00:00Z' }).reason, 'not_yet_expired');
  assert.equal(s.unbanDecision({ ...e }).reason, 'expiry_unknown_refused');
  const perm = { ...exp, permanent: true, reason: 'fraud', durationDays: null };
  assert.equal(s.unbanDecision({ ...e, history: [perm], reviewerId: 'm2',
    now: '2027-01-01T00:00:00Z' }).reason, 'permanent_never_expires');
});
test('idempotent already_lifted', () => {
  const d = s.unbanDecision({ ...base,
    history: [ban, { requestId: 'r1', targetUserId: 'u2', scope: 'matrix_social', status: 'lifted' }] });
  assert.equal(d.decision, 'already_lifted'); assert.equal(d.duplicate, true);
});
test('policy guards', () => {
  for (const p of [{ unbanFee: true }, { sellUnban: true }, { deleteDataOnUnban: true },
    { silentUnban: true }, { consumePaidDays: true }, { autoRenewResumeWithoutConsent: true },
    { autoRestoreGroupBrain: true }, { selfUnban: true },
    { groupOwnerPlatformUnban: true }, { skipReviewForPermanent: true }]) {
    assert.equal(s.validateUnbanPolicy(p).ok, false, JSON.stringify(p));
  }
  assert.equal(s.validateUnbanPolicy({}).ok, true);
});
test('intent fail-closed when unban not open, appeal not shop', () => {
  const d = s.validateUnbanIntent(base);
  assert.equal(d.ok, false); assert.equal(d.reason, 'unban_not_open'); assert.equal(d.nextStep, 'appeal');
  assert.equal(s.validateUnbanIntent({ ...base, unbanOpen: true }).ok, true);
});
test('actions and state', () => {
  assert.equal(s.validateUnbanAction({ action: 'unban' }).ok, true);
  assert.equal(s.validateUnbanAction({ action: 'sell_unban' }).ok, false);
  assert.equal(s.validateUnbanAction({ action: 'self_unban' }).ok, false);
  assert.equal(s.validateUnbanAction({ action: 'auto_restore_group_brain' }).ok, false);
  assert.equal(s.unbanState({ history: [ban] }).state, 'banned');
  assert.equal(s.unbanState({ history: [{ status: 'lifted' }] }).state, 'lifted');
  assert.equal(s.unbanState({ history: [] }).state, 'none');
  assert.equal(s.unbanState({}).state, 'unknown');
});
