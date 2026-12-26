'use strict';
const test = require('node:test'); const assert = require('node:assert');
const s = require('../src/lib/restrict_check.js');
const base = { actorId: 'm1', actorRole: 'platform_moderator', targetUserId: 'u2',
  requestId: 'r1', scope: 'matrix_social', kind: 'group_post_off', reason: 'spam',
  evidenceRef: 'ev1', confirm: true, priorWarn: true, durationDays: 7,
  today: '2026-12-24', history: [] };
const hist = (id, restrictedAt, extra = {}) => ({ requestId: id, targetUserId: 'u2',
  scope: 'matrix_social', kind: 'group_post_off', status: 'restricted',
  restrictedAt, durationDays: 7, ...extra });
test('restrict allowed free, expiry+auto restore, own brain untouched, lift not for sale', () => {
  const d = s.restrictDecision(base);
  assert.equal(d.decision, 'restrict_allowed'); assert.equal(d.charge, 0);
  assert.equal(d.price, null); assert.equal(d.expiresAt, '2026-12-31');
  assert.equal(d.autoRestore, true); assert.equal(d.ownBrainChat, true);
  assert.equal(d.dataAfter, 'writable_unchanged'); assert.equal(d.noticeRequired, true);
  assert.equal(d.appealable, true); assert.equal(d.liftByPurchase, false);
  assert.equal(d.nextStep, 'appeal'); assert.equal(d.paidDaysConsumed, false);
  assert.equal(d.paidDaysExtended, false); assert.equal(d.publicShaming, false);
});
test('advanced switch off extends paid days; scope pairing enforced', () => {
  const d = s.restrictDecision({ ...base, scope: 'account', kind: 'advanced_switch_off' });
  assert.equal(d.ok, true); assert.equal(d.paidDaysExtended, true);
  assert.equal(s.restrictDecision({ ...base, kind: 'advanced_switch_off' }).reason,
    'kind_scope_mismatch');
  assert.equal(s.restrictDecision({ ...base, scope: 'market', kind: 'listing_off' }).ok, true);
  assert.equal(s.restrictDecision({ ...base, kind: 'nope' }).reason, 'unknown_kind');
});
test('own brain chat can never be restricted', () => {
  assert.equal(s.restrictDecision({ ...base, kind: 'brain_chat_off' }).reason,
    'own_brain_never_restricted');
  assert.equal(s.validateRestrictAction({ action: 'brain_chat_off' }).reason,
    'own_brain_never_restricted');
  assert.ok(s.validateRestrictPolicy({ restrictOwnBrain: true }).errors
    .includes('own_brain_never_restricted'));
});
test('ladder: prior warn required, security risk immediate, severe escalates', () => {
  assert.equal(s.restrictDecision({ ...base, priorWarn: false }).reason, 'ladder_warn_required');
  assert.equal(s.restrictDecision({ ...base, priorWarn: false, reason: 'security_risk' }).ok, true);
  for (const reason of ['fraud', 'severe_illegal']) {
    const d = s.restrictDecision({ ...base, reason });
    assert.equal(d.reason, 'severe_needs_escalation'); assert.equal(d.nextStep, 'escalation_review');
  }
});
test('only platform roles; cannot restrict self or platform admin; tier neutral', () => {
  assert.equal(s.restrictDecision({ ...base, actorRole: 'owner' }).reason, 'actor_not_authorized');
  assert.equal(s.restrictDecision({ ...base, actorRole: 'member' }).reason, 'actor_not_authorized');
  assert.equal(s.restrictDecision({ ...base, targetUserId: 'm1' }).reason, 'cannot_restrict_self');
  assert.equal(s.restrictDecision({ ...base, targetIsAdmin: true }).reason,
    'cannot_restrict_platform_admin');
  assert.equal(s.restrictDecision({ ...base, targetTierId: 'advanced' }).ok, true);
  assert.throws(() => s.restrictDecision({ ...base, targetTierId: 'nope' }), RangeError);
});
test('duration capped, long needs second reviewer, evidence/confirm required', () => {
  assert.equal(s.restrictDecision({ ...base, durationDays: 0 }).reason, 'bad_duration_days');
  assert.equal(s.restrictDecision({ ...base, durationDays: 31 }).reason, 'bad_duration_days');
  assert.equal(s.restrictDecision({ ...base, durationDays: 20 }).reason, 'second_reviewer_required');
  assert.equal(s.restrictDecision({ ...base, durationDays: 20, reviewerId: 'm1' }).reason,
    'second_reviewer_required');
  assert.equal(s.restrictDecision({ ...base, durationDays: 20, reviewerId: 'm9' }).ok, true);
  assert.equal(s.restrictDecision({ ...base, evidenceRef: '' }).reason, 'evidence_required');
  assert.equal(s.restrictDecision({ ...base, confirm: false }).reason, 'confirm_required');
  assert.equal(s.restrictDecision({ ...base, today: '2026-13-01' }).reason, 'bad_today');
});
test('idempotent, active same kind not stacked, expired can re-restrict', () => {
  assert.equal(s.restrictDecision({ ...base, history: [hist('r1', '2026-12-22')] }).decision,
    'already_restricted');
  assert.equal(s.restrictDecision({ ...base, history: [hist('r0', '2026-12-22')] }).reason,
    'already_restricted_active');
  assert.equal(s.restrictDecision({ ...base, history: [hist('r0', '2026-12-01')] }).ok, true);
  assert.equal(s.restrictDecision({ ...base,
    history: [hist('r0', '2026-12-22', { status: 'lifted' })] }).ok, true);
});
test('concurrent cap stops stacking, different kinds within cap pass', () => {
  const three = [hist('a', '2026-12-22', { kind: 'rate_limit' }),
    hist('b', '2026-12-22', { kind: 'meeting_off' }),
    hist('c', '2026-12-22', { kind: 'ai_partner_off' })];
  assert.equal(s.restrictDecision({ ...base, history: three }).reason, 'concurrent_limit');
  assert.equal(s.restrictDecision({ ...base, history: three.slice(0, 2) }).activeAfter, 3);
});
test('history must be known and well-formed', () => {
  assert.equal(s.restrictDecision({ ...base, history: undefined }).reason, 'history_unknown_refused');
  assert.equal(s.restrictDecision({ ...base, history: [hist('r0', '2026-12-30')] }).reason, 'bad_history');
  assert.equal(s.restrictDecision({ ...base, history: [{ requestId: 'x' }] }).reason, 'bad_history');
});
test('policy rejects sale, silence, shaming, data deletion, indefinite', () => {
  for (const [p, e] of [[{ sellLift: true }, 'lift_not_for_sale'],
    [{ silentRestrict: true }, 'notice_required'],
    [{ publicShaming: true }, 'no_public_shaming'],
    [{ deleteDataOnRestrict: true }, 'own_data_unchanged'],
    [{ indefiniteRestrict: true }, 'restrict_must_expire'],
    [{ consumePaidDays: true }, 'paid_days_must_extend'],
    [{ chargeForRestrict: true }, 'restrict_must_be_free'],
    [{ maxRestrictDays: 999 }, 'bad_max_restrict_days']]) {
    assert.ok(s.validateRestrictPolicy(p).errors.includes(e), e);
  }
  assert.equal(s.validateRestrictPolicy({}).ok, true);
});
test('state counts active vs expired; unknown without history', () => {
  const st = s.restrictState({ today: '2026-12-24',
    history: [hist('a', '2026-12-22'), hist('b', '2026-12-01', { kind: 'rate_limit' })] });
  assert.equal(st.state, 'restricted'); assert.equal(st.active, 1); assert.equal(st.expired, 1);
  assert.deepEqual(st.activeKinds, ['group_post_off']);
  assert.equal(s.restrictState({ today: '2026-12-24' }).state, 'unknown');
});
test('intent fail-closed until open; actions guarded', () => {
  assert.equal(s.validateRestrictIntent(base).reason, 'restrict_not_open');
  assert.equal(s.validateRestrictIntent({ ...base, restrictOpen: true }).ok, true);
  assert.equal(s.validateRestrictAction({ action: 'lift' }).ok, true);
  assert.equal(s.validateRestrictAction({ action: 'sell_lift' }).reason, 'lift_not_for_sale');
  assert.equal(s.validateRestrictAction({ action: 'silent_restrict' }).reason, 'notice_required');
  assert.equal(s.validateRestrictAction({ action: 'group_owner_restrict' }).reason,
    'group_owner_cannot_platform_restrict');
  assert.equal(s.validateRestrictAction({ action: 'nope' }).reason, 'unknown_action');
});
