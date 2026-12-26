'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { validateEmailVerificationPolicy,
  checkEmailVerification, normalizeEmail } =
  require('../scripts/membership_email_verification_check.js');
const NOW = 1798200000;
const HASH = 'a'.repeat(64);
const base = { venue: 'personal_center',
  email: 'User.Name+shop@Example.com', nowEpochSeconds: NOW };
test('alias normalization derived', () => {
  assert.strictEqual(normalizeEmail('U.Ser+tag@Example.COM'),
    'user@example.com');
  assert.strictEqual(normalizeEmail('no-at'), null);
  const r = checkEmailVerification({ ...base,
    declaredNormalizedEmail: 'other@example.com' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.normalizedEmail, 'username@example.com');
});
test('one email one account, self allowed', () => {
  const taken = ['username@example.com'];
  assert.strictEqual(checkEmailVerification({ ...base,
    takenNormalizedEmails: taken }).ok, false);
  assert.strictEqual(checkEmailVerification({ ...base,
    takenNormalizedEmails: taken,
    ownNormalizedEmail: 'username@example.com' }).ok, true);
});
test('unverified basic use never locked, high risk stopped', () => {
  assert.strictEqual(checkEmailVerification({ ...base,
    action: 'basic_use' }).ok, true);
  for (const action of ['paid_activation', 'open_shop',
    'payout_change', 'transfer_membership']) {
    const r = checkEmailVerification({ ...base, action });
    assert.strictEqual(r.ok, false, action);
    assert.strictEqual(r.basicUseLocked, false);
  }
  assert.strictEqual(checkEmailVerification({ ...base,
    action: 'open_shop', verified: true }).ok, true);
});
test('expired credential cannot verify', () => {
  const r = checkEmailVerification({ ...base, action: 'verify',
    credentialHash: HASH,
    credentialIssuedAtEpochSeconds: NOW - 25 * 3600 });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.credentialExpired, true);
  assert.strictEqual(checkEmailVerification({ ...base,
    action: 'verify', credentialHash: HASH,
    credentialIssuedAtEpochSeconds: NOW - 3600 }).ok, true);
});
test('credential hash required, plaintext refused no echo', () => {
  assert.strictEqual(checkEmailVerification({ ...base,
    action: 'verify',
    credentialIssuedAtEpochSeconds: NOW }).ok, false);
  const r = checkEmailVerification({ ...base,
    verificationCode: '123456' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.field, 'verificationCode');
  assert.ok(!JSON.stringify(r).includes('123456'));
});
test('resend cooldown and daily cap', () => {
  const cool = checkEmailVerification({ ...base,
    action: 'resend', resendsToday: 1,
    lastResendAtEpochSeconds: NOW - 10 });
  assert.strictEqual(cool.ok, false);
  assert.strictEqual(cool.retryAfterSeconds, 50);
  assert.strictEqual(checkEmailVerification({ ...base,
    action: 'resend', resendsToday: 5,
    lastResendAtEpochSeconds: NOW - 3600 }).ok, false);
  assert.strictEqual(checkEmailVerification({ ...base,
    action: 'resend', resendsToday: 1,
    lastResendAtEpochSeconds: NOW - 3600 }).ok, true);
});
test('change email needs confirm or reauth, no silent switch', () => {
  const no = checkEmailVerification({ ...base, verified: true,
    action: 'change_email', newEmail: 'new@example.com' });
  assert.strictEqual(no.ok, false);
  const yes = checkEmailVerification({ ...base, verified: true,
    action: 'change_email', newEmail: 'New+tag@Example.com',
    reauthAtEpochSeconds: NOW - 60 });
  assert.strictEqual(yes.ok, true);
  assert.strictEqual(yes.pendingEmail, 'new@example.com');
  assert.strictEqual(yes.accountEmailUnchanged, true);
});
test('change to taken or same email stopped', () => {
  assert.strictEqual(checkEmailVerification({ ...base,
    verified: true, action: 'change_email',
    newEmail: 'taken@example.com', oldEmailConfirmed: true,
    takenNormalizedEmails: ['taken@example.com'] }).ok, false);
  assert.strictEqual(checkEmailVerification({ ...base,
    verified: true, action: 'change_email',
    newEmail: 'username+other@example.com',
    oldEmailConfirmed: true }).ok, false);
});
test('policy iron rules and draft ranges', () => {
  for (const p of [{ paywallForVerification: true },
    { adminBypass: true }, { allowDuplicateEmailAccounts: true },
    { lockBasicUseWhenUnverified: true },
    { plaintextVerificationCodes: true },
    { silentEmailSwitch: true }, { linkTtlHours: 0 },
    { linkTtlHours: 73 }, { resendCooldownSeconds: 601 },
    { resendDailyCap: 0 }, { reauthWindowMinutes: 61 }])
    assert.strictEqual(
      validateEmailVerificationPolicy(p).ok, false, JSON.stringify(p));
  const d = validateEmailVerificationPolicy({});
  assert.deepStrictEqual([d.linkTtlHours,
    d.resendCooldownSeconds, d.resendDailyCap,
    d.reauthWindowMinutes], [24, 60, 5, 10]);
});
test('venue, unknown action, honest constants', () => {
  assert.strictEqual(checkEmailVerification({ ...base,
    venue: 'market' }).ok, false);
  assert.strictEqual(checkEmailVerification({ ...base,
    action: 'delete' }).ok, false);
  const r = checkEmailVerification(base);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.sellable, 0);
  assert.strictEqual(r.emailDelivered, false);
  assert.strictEqual(r.matrixSocial, 'OFF_RESERVED');
});
