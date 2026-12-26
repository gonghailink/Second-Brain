'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipConcurrentSession, validateSessionPolicy } =
  require('../src/lib/membership_concurrent_session_check.js');
function base(over = {}) {
  return { accountId: 'u1', deviceId: 'd2', sessionId: 's2',
    tier: 'medium', purpose: 'full',
    activeSessions: [{ sessionId: 's1', deviceId: 'd1' }],
    declaredActiveDevices: 1, declaredLimit: 3, ...over };
}
test('valid new device under limit, remaining derived', () => {
  const r = checkMembershipConcurrentSession(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_start');
  assert.equal(r.derivedLimit, 3);
  assert.equal(r.derivedActiveDevices, 1);
  assert.equal(r.remainingAfter, 1);
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.sessionGranted, false);
  assert.equal(r.silentKick, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('free tier keeps one session, second device stops no kick', () => {
  const first = checkMembershipConcurrentSession(base({
    tier: 'free', activeSessions: [], declaredActiveDevices: 0,
    declaredLimit: 1 }));
  assert.equal(first.ok, true);
  const r = checkMembershipConcurrentSession(base({
    tier: 'free', declaredLimit: 1 }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'session_limit_reached');
  assert.equal(r.silentKick, false);
  assert.equal(r.nextStep,
    'choose_session_to_revoke_or_upgrade_in_shop');
});
test('policy bans silent kick, zero free, essential counting', () => {
  for (const p of [{ silentKickOldest: true },
      { zeroFreeSessions: true },
      { essentialCountsTowardLimit: true },
      { sellSessionSlotHere: true }]) {
    assert.equal(validateSessionPolicy(p).ok, false);
    assert.equal(checkMembershipConcurrentSession(
      base({ policy: p })).reason, 'invalid_policy');
  }
});
test('limits bounded monotonic min one, host configurable', () => {
  assert.equal(validateSessionPolicy(
    { limits: { free: 0 } }).ok, false);
  assert.equal(validateSessionPolicy(
    { limits: { entry: 9, medium: 3 } }).ok, false);
  assert.equal(validateSessionPolicy(
    { limits: { advanced: 21 } }).ok, false);
  const ok = validateSessionPolicy(
    { limits: { free: 2, entry: 2, medium: 4, advanced: 4 } });
  assert.equal(ok.ok, true);
  assert.equal(ok.limits.free, 2);
});
test('active devices derived by unique device, declared checked', () => {
  const dup = base({ activeSessions: [
    { sessionId: 's1', deviceId: 'd1' },
    { sessionId: 's9', deviceId: 'd1' }],
    declaredActiveDevices: 1 });
  assert.equal(checkMembershipConcurrentSession(dup).ok, true);
  const r = checkMembershipConcurrentSession(
    base({ declaredActiveDevices: 0 }));
  assert.equal(r.reason, 'declared_active_devices_mismatch');
  assert.equal(r.derivedActiveDevices, 1);
  const l = checkMembershipConcurrentSession(
    base({ declaredLimit: 99 }));
  assert.equal(l.reason, 'declared_limit_mismatch');
  assert.equal(l.derivedLimit, 3);
});
test('same device idempotent, session id on other device rejected', () => {
  const r = checkMembershipConcurrentSession(base({
    deviceId: 'd1', sessionId: 's7', tier: 'free',
    declaredLimit: 1 }));
  assert.equal(r.decision, 'already_active');
  assert.equal(checkMembershipConcurrentSession(base({
    deviceId: 'd9', sessionId: 's1' })).reason,
    'session_id_reused_on_different_device');
  assert.equal(checkMembershipConcurrentSession(base({
    activeSessions: [{ sessionId: 's1', deviceId: 'd1' },
      { sessionId: 's1', deviceId: 'd8' }] })).reason,
    'duplicate_active_session_id');
});
test('essential never blocked by limit or ban, scoped only', () => {
  const over = base({ tier: 'free', declaredLimit: 1,
    purpose: 'security' });
  const r = checkMembershipConcurrentSession(over);
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_essential_only');
  assert.equal(r.essentialOnly, true);
  assert.equal(r.countsTowardLimit, false);
  const banned = checkMembershipConcurrentSession(base({
    accountBanned: true, purpose: 'appeal' }));
  assert.equal(banned.ok, true);
  assert.equal(checkMembershipConcurrentSession(base({
    accountBanned: true })).reason,
    'banned_account_use_appeal_or_security_first');
});
test('expired paid term falls to free limit for new login', () => {
  const r = checkMembershipConcurrentSession(base({
    tier: 'advanced', membershipActive: false,
    declaredLimit: 1 }));
  assert.equal(r.reason, 'session_limit_reached');
  assert.equal(r.effectiveTier, 'free');
  assert.equal(r.derivedLimit, 1);
  const ok = checkMembershipConcurrentSession(base({
    tier: 'advanced', membershipActive: true,
    declaredLimit: 5 }));
  assert.equal(ok.ok, true);
  assert.equal(ok.effectiveTier, 'advanced');
});
test('venue shop only, unknown tier/purpose, admin internal', () => {
  assert.equal(checkMembershipConcurrentSession(
    base({ venue: 'market' })).reason,
    'session_upgrade_only_in_shop_never_market');
  assert.equal(checkMembershipConcurrentSession(
    base({ tier: 'vip' })).reason, 'unknown_tier');
  assert.equal(checkMembershipConcurrentSession(
    base({ purpose: 'browse' })).reason, 'unknown_purpose');
  assert.equal(checkMembershipConcurrentSession(
    base({ isAdmin: true })).reason,
    'admin_superset_uses_internal_channel');
});
test('credential fields rejected by name only, ids required', () => {
  const r = checkMembershipConcurrentSession(
    base({ nested: { sessionToken: 'x' } }));
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'sessionToken');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
  assert.equal(checkMembershipConcurrentSession(
    base({ deviceId: '' })).reason,
    'account_device_and_session_id_required');
  assert.equal(checkMembershipConcurrentSession(base({
    activeSessions: [{ sessionId: 's1' }] })).reason,
    'active_session_entry_needs_ids');
});
