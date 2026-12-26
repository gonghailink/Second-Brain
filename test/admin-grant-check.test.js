'use strict';
const assert = require('node:assert');
const { validateAdminGrantPolicy, deriveEffectiveTier,
  checkAdminGrant, checkAdminGrantRevoke } = require('../src/lib/admin_grant_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const base = { actorId: 'admin1', actorRole: 'platform_admin',
  targetUserId: 'u1', grantId: 'g1', tier: 'medium',
  reasonCode: 'compensation', reasonText: 'outage compensation',
  auditId: 'a1', notifyUser: true,
  startsAt: '2026-12-25T00:00:00Z', expiresAt: '2027-01-24T00:00:00Z' };
const sw = (r, id) => r.switches.find((s) => s.feature === id);
t('policy clean', () => assert.strictEqual(validateAdminGrantPolicy({}).ok, true));
t('policy rejects self permanent silent', () => {
  const r = validateAdminGrantPolicy({ selfGrantAllowed: true,
    permanentGrantAllowed: true, silentGrantAllowed: true });
  assert.ok(r.errors.includes('no_self_grant'));
  assert.ok(r.errors.includes('grant_must_expire'));
  assert.ok(r.errors.includes('grant_must_notify_user'));
});
t('grant intent opens switches charge zero', () => {
  const r = checkAdminGrant(base);
  assert.strictEqual(r.ok, true); assert.strictEqual(r.charge, 0);
  assert.strictEqual(r.price, null); assert.strictEqual(r.effectiveTier, 'medium');
  assert.strictEqual(sw(r, 'iot_connect').on, true);
});
t('grant advanced still reserved off matrix', () => {
  const r = checkAdminGrant({ ...base, tier: 'advanced' });
  assert.strictEqual(sw(r, 'matrix_social').on, false);
  assert.ok(r.reservedOffCount >= 1);
});
t('non admin rejected', () => assert.strictEqual(
  checkAdminGrant({ ...base, actorRole: 'user' }).reason, 'platform_admin_only'));
t('self grant rejected', () => assert.strictEqual(
  checkAdminGrant({ ...base, targetUserId: 'admin1' }).reason, 'no_self_grant'));
t('admin target no grant needed', () => assert.strictEqual(
  checkAdminGrant({ ...base, targetIsAdmin: true }).reason,
  'admin_superset_no_grant_needed'));
t('free tier grant rejected', () => assert.strictEqual(
  checkAdminGrant({ ...base, tier: 'free' }).reason, 'grant_paid_tier_only'));
t('reason audit notify required', () => {
  assert.strictEqual(checkAdminGrant({ ...base, reasonCode: 'x' }).reason,
    'unknown_reason_code');
  assert.strictEqual(checkAdminGrant({ ...base, auditId: '' }).reason,
    'grant_requires_audit');
  assert.strictEqual(checkAdminGrant({ ...base, notifyUser: false }).reason,
    'grant_must_notify_user');
});
t('no expiry rejected permanent', () => assert.strictEqual(
  checkAdminGrant({ ...base, expiresAt: null }).reason, 'grant_must_expire'));
t('duration over default 90 rejected configurable', () => {
  const long = { ...base, expiresAt: '2027-06-01T00:00:00Z' };
  assert.strictEqual(checkAdminGrant(long).reason, 'grant_duration_over_limit');
  assert.strictEqual(checkAdminGrant({ ...long, maxGrantDays: 180 }).ok, true);
});
t('duplicate grant id rejected', () => assert.strictEqual(
  checkAdminGrant({ ...base, existingGrantIds: ['g1'] }).reason,
  'duplicate_grant_id'));
t('paid higher preserved not downgraded', () => {
  const r = checkAdminGrant({ ...base, tier: 'entry', paidTier: 'advanced',
    paidExpiresAt: '2027-12-01T00:00:00Z' });
  assert.strictEqual(r.effectiveTier, 'advanced');
  assert.strictEqual(r.effectiveSource, 'paid');
  assert.strictEqual(r.paidExpiresAt, '2027-12-01T00:00:00Z');
});
t('effective tier expired grant ignored', () => {
  const r = deriveEffectiveTier({ now: '2027-02-01T00:00:00Z',
    paidTier: 'entry', paidExpiresAt: '2027-12-01T00:00:00Z',
    grants: [{ grantId: 'g1', tier: 'advanced',
      startsAt: base.startsAt, expiresAt: base.expiresAt }] });
  assert.strictEqual(r.effectiveTier, 'entry');
  assert.strictEqual(r.source, 'paid');
});
t('revoke falls back to paid keeps data', () => {
  const r = checkAdminGrantRevoke({ actorId: 'admin1',
    actorRole: 'platform_admin', targetUserId: 'u1', grantId: 'g1',
    auditId: 'a2', reasonText: 'granted in error', notifyUser: true,
    now: '2026-12-26T00:00:00Z', paidTier: 'entry',
    paidExpiresAt: '2027-12-01T00:00:00Z',
    grants: [{ grantId: 'g1', tier: 'advanced',
      startsAt: base.startsAt, expiresAt: base.expiresAt }] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.effectiveTierAfter, 'entry');
  assert.strictEqual(r.dataRetained, true);
});
t('revoke unknown grant rejected', () => assert.strictEqual(
  checkAdminGrantRevoke({ actorId: 'admin1', actorRole: 'platform_admin',
    targetUserId: 'u1', grantId: 'nope', auditId: 'a2',
    reasonText: 'x', notifyUser: true, now: '2026-12-26T00:00:00Z',
    grants: [] }).reason, 'unknown_grant_id'));
t('credential field rejected no echo', () => {
  const r = checkAdminGrant({ ...base, apiKey: 'secret-value' });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.ok(!JSON.stringify(r).includes('secret-value'));
});
console.log(n + '/17 pass');
