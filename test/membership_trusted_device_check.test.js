'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateTrustedDevicePolicy, checkTrustedDevice } =
  require('../scripts/membership_trusted_device_check.js');

const dev = (id, extra = {}) => ({
  id, verified: true, fingerprintHashed: true,
  trustedAgeDays: 5, ownerSelf: true, ...extra });
const base = () => ({ devices: [
  dev('phone', { current: true }),
  dev('laptop'),
  dev('old', { trustedAgeDays: 31 }),
] });

test('verified unexpired hashed devices count, expired excluded', () => {
  const r = checkTrustedDevice(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'some_trust_expired_reverify');
  assert.equal(r.trustedCount, 2);
  assert.equal(r.excluded[0].why, 'trust_expired');
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.trustedDeviceDelivered, false);
});

test('exactly at draft duration still trusted, beyond expires', () => {
  const i = { devices: [dev('a', { trustedAgeDays: 30 })] };
  assert.equal(checkTrustedDevice(i).trustedCount, 1);
  i.devices[0].trustedAgeDays = 30.1;
  assert.equal(checkTrustedDevice(i).trustedCount, 0);
});

test('unverified, unhashed, revoked never count as trusted', () => {
  const r = checkTrustedDevice({ devices: [
    dev('a', { verified: false }),
    dev('b', { fingerprintHashed: false }),
    dev('c', { revoked: true })] });
  assert.equal(r.trustedCount, 0);
  assert.deepEqual(r.excluded.map((e) => e.why),
    ['not_verified', 'fingerprint_not_hashed', 'revoked']);
  assert.equal(r.basicUseLocked, false);
});

test('trust new device requires verification and hashed fingerprint', () => {
  const i = base();
  i.action = 'trust_device';
  i.candidate = { id: 'tablet', verified: false,
    fingerprintHashed: true };
  assert.equal(checkTrustedDevice(i).ok, false);
  i.candidate.verified = true;
  i.candidate.fingerprintHashed = false;
  assert.equal(checkTrustedDevice(i).ok, false);
  i.candidate.fingerprintHashed = true;
  const r = checkTrustedDevice(i);
  assert.equal(r.decision, 'trust_allowed_after_verification');
  assert.equal(r.notificationRequired, true);
});

test('at draft limit must revoke one first, never silent evict', () => {
  const devices = [1, 2, 3, 4, 5].map((n) => dev('d' + n));
  const r = checkTrustedDevice({ devices,
    action: 'trust_device',
    candidate: { id: 'd6', verified: true,
      fingerprintHashed: true } });
  assert.equal(r.decision, 'at_limit_revoke_one_first');
  assert.equal(r.trustedCount, 5);
});

test('revoke own device only, already revoked counts zero', () => {
  const i = base();
  i.action = 'revoke_device';
  i.targetDeviceId = 'laptop';
  const r = checkTrustedDevice(i);
  assert.equal(r.decision, 'revoke_allowed');
  assert.equal(r.revokedCount, 1);
  i.devices[1].ownerSelf = false;
  assert.equal(checkTrustedDevice(i).ok, false);
  i.devices[1].ownerSelf = true;
  i.devices[1].revoked = true;
  assert.equal(checkTrustedDevice(i).revokedCount, 0);
});

test('revoke others keeps current, count derived', () => {
  const i = base();
  i.action = 'revoke_others';
  const r = checkTrustedDevice(i);
  assert.equal(r.decision, 'revoke_others_keep_current');
  assert.equal(r.revokedCount, 2);
  i.devices[0].current = false;
  assert.equal(checkTrustedDevice(i).ok, false);
});

test('untrusted login verifies and notifies, never locks basic', () => {
  const i = base();
  i.action = 'untrusted_login';
  const r = checkTrustedDevice(i);
  assert.equal(r.decision, 'untrusted_verify_and_notify');
  assert.equal(r.notificationRequired, true);
  assert.equal(r.basicUseLocked, false);
});

test('paywall, bypass, silent policies rejected', () => {
  for (const p of [{ paywallForTrustedDevice: true },
      { adminBypass: true },
      { trustWithoutVerification: true },
      { plaintextFingerprint: true },
      { lockBasicUseWhenUntrusted: true },
      { silentEvictOldestWhenFull: true },
      { silentTrustExtension: true }]) {
    assert.equal(validateTrustedDevicePolicy(p).ok, false);
  }
});

test('host duration and limit configurable within bounds only', () => {
  assert.equal(validateTrustedDevicePolicy(
    { trustDurationDays: 90, maxTrustedDevices: 20 }).ok, true);
  assert.equal(validateTrustedDevicePolicy(
    { trustDurationDays: 91 }).ok, false);
  assert.equal(validateTrustedDevicePolicy(
    { maxTrustedDevices: 0 }).ok, false);
  const r = checkTrustedDevice({
    policy: { trustDurationDays: 7 },
    devices: [dev('a', { trustedAgeDays: 8 })] });
  assert.equal(r.trustedCount, 0);
  assert.equal(r.trustDurationIsDraft, false);
});

test('declared mismatch, duplicate, two currents, venue stop', () => {
  const i = base();
  i.declaredTrustedCount = 3;
  const r = checkTrustedDevice(i);
  assert.equal(r.ok, false);
  assert.equal(r.derived, 2);
  const j = base();
  j.devices.push(dev('phone'));
  assert.equal(checkTrustedDevice(j).ok, false);
  const k = base();
  k.devices[1].current = true;
  assert.equal(checkTrustedDevice(k).ok, false);
  const m = base();
  m.venue = 'market';
  assert.equal(checkTrustedDevice(m).ok, false);
  m.venue = 'settings';
  assert.equal(checkTrustedDevice(m).ok, true);
});

test('forbidden fingerprint field rejected by name only', () => {
  const i = base();
  i.nested = { deviceFingerprintRaw: 'x' };
  const r = checkTrustedDevice(i);
  assert.equal(r.ok, false);
  assert.equal(r.field, 'deviceFingerprintRaw');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
