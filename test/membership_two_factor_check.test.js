'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateTwoFactorPolicy, checkTwoFactor } =
  require('../scripts/membership_two_factor_check.js');

const base = () => ({
  methods: [
    { id: 'pk1', type: 'passkey', verified: true },
    { id: 'totp1', type: 'totp', verified: false },
  ],
  recoveryCodes: { total: 10, remaining: 8, hashedOnly: true },
});

test('verified strong method protects, unverified excluded', () => {
  const r = checkTwoFactor(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'protected');
  assert.equal(r.enrolledCount, 1);
  assert.equal(r.strongCount, 1);
  assert.equal(r.excluded[0].why, 'not_verified');
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.twoFactorDelivered, false);
});

test('no method recommends enroll, never locks basic use', () => {
  const r = checkTwoFactor({ methods: [] });
  assert.equal(r.decision, 'not_enrolled_recommend_enroll');
  assert.equal(r.basicUseLocked, false);
});

test('weak only is not strong protection by default', () => {
  const r = checkTwoFactor({ methods: [
    { id: 's1', type: 'sms', verified: true }] });
  assert.equal(r.decision, 'weak_only_not_strong_protection');
  assert.equal(r.protectedAccount, false);
  const host = checkTwoFactor({
    policy: { acceptWeakOnly: true },
    methods: [{ id: 's1', type: 'sms', verified: true }] });
  assert.equal(host.protectedAccount, true);
  assert.equal(host.strongCount, 0);
});

test('recovery low at draft threshold warns, above does not', () => {
  const i = base();
  i.recoveryCodes.remaining = 2;
  assert.equal(checkTwoFactor(i).decision,
    'protected_recovery_codes_low');
  i.recoveryCodes.remaining = 3;
  assert.equal(checkTwoFactor(i).decision, 'protected');
});

test('recovery counts invalid or unhashed stops', () => {
  const i = base();
  i.recoveryCodes.remaining = 11;
  assert.equal(checkTwoFactor(i).ok, false);
  const j = base();
  j.recoveryCodes.hashedOnly = false;
  assert.equal(checkTwoFactor(j).ok, false);
});

test('sensitive action requires step-up when protected', () => {
  const i = base();
  i.action = 'api_key_create';
  const r = checkTwoFactor(i);
  assert.equal(r.decision, 'step_up_verification_required');
  assert.equal(r.stepUpRequired, true);
});

test('disable requires fresh reauth within draft window', () => {
  const i = base();
  i.action = 'disable_two_factor';
  assert.equal(checkTwoFactor(i).ok, false);
  i.reauthenticatedMinutesAgo = 11;
  assert.equal(checkTwoFactor(i).ok, false);
  i.reauthenticatedMinutesAgo = 10;
  assert.equal(checkTwoFactor(i).decision,
    'disable_allowed_after_reauth');
});

test('paywall, admin bypass, weak-as-strong policies rejected', () => {
  for (const p of [{ paywallForTwoFactor: true },
      { adminBypass: true }, { weakCountsAsStrong: true },
      { plaintextRecoveryCodes: true },
      { lockBasicUseWhenNotEnrolled: true }]) {
    assert.equal(validateTwoFactorPolicy(p).ok, false);
  }
});

test('host thresholds configurable within bounds only', () => {
  assert.equal(validateTwoFactorPolicy(
    { recoveryLowThreshold: 5 }).ok, true);
  assert.equal(validateTwoFactorPolicy(
    { recoveryLowThreshold: 11 }).ok, false);
  assert.equal(validateTwoFactorPolicy(
    { reauthWindowMinutes: 0 }).ok, false);
});

test('declared enrolled mismatch stops with derived', () => {
  const i = base();
  i.declaredEnrolledCount = 2;
  const r = checkTwoFactor(i);
  assert.equal(r.ok, false);
  assert.equal(r.derived, 1);
});

test('duplicate, unknown type, venue market stop', () => {
  const i = base();
  i.methods.push({ ...i.methods[0] });
  assert.equal(checkTwoFactor(i).ok, false);
  const j = base();
  j.methods[0].type = 'face';
  assert.equal(checkTwoFactor(j).ok, false);
  const k = base();
  k.venue = 'market';
  assert.equal(checkTwoFactor(k).ok, false);
  k.venue = 'settings';
  assert.equal(checkTwoFactor(k).ok, true);
});

test('forbidden seed field rejected by name only', () => {
  const i = base();
  i.nested = { totpSecret: 'x' };
  const r = checkTwoFactor(i);
  assert.equal(r.ok, false);
  assert.equal(r.field, 'totpSecret');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
