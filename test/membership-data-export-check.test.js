'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkMembershipDataExport, validateExportPolicy } =
  require('../src/lib/membership_data_export_check.js');

const MB = 1024 * 1024;
const base = () => ({
  accountId: 'acc-1', tier: 'free', venue: 'personal_center',
  purpose: 'portability',
  requestedAt: '2026-12-25T00:00:00+08:00',
  identityVerifiedAt: '2026-12-24T23:50:00+08:00',
  categories: [
    { id: 'profile', bytes: 1024 },
    { id: 'brain_articles', bytes: 250 * MB },
  ],
  declaredTotalBytes: 250 * MB + 1024,
  declaredParts: 3,
});

test('ready: free tier exports, large data split not refused', () => {
  const r = checkMembershipDataExport(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_export');
  assert.equal(r.derivedParts, 3);
  assert.equal(r.derivedTotalBytes, 250 * MB + 1024);
  assert.equal(r.linkExpiresAt, '2026-12-27T16:00:00.000Z');
  assert.equal(r.credentialsIncluded, false);
  assert.equal(r.originalDataRetained, true);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.charge, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('policy: paywall/charge/delete/credentials all rejected', () => {
  const r = validateExportPolicy({ paywallBasicExport: true,
    chargeForExport: true, deleteOriginalAfterExport: true,
    includeCredentials: true, includeOtherUsersData: true,
    blockExpiredMembers: true });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 6);
});
test('policy bounds: interval/ttl/reverify/part bytes bounded', () => {
  const r = validateExportPolicy({ minIntervalHours: 999,
    linkTtlHours: 0, reverifyMinutes: 1, partBytes: 10 });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 4);
});
test('declared total/parts mismatch gives derived values', () => {
  assert.equal(checkMembershipDataExport({ ...base(),
    declaredTotalBytes: 1 }).reason,
    'declared_total_bytes_mismatch');
  const r = checkMembershipDataExport({ ...base(),
    declaredParts: 1 });
  assert.equal(r.reason, 'declared_parts_mismatch');
  assert.equal(r.derivedParts, 3);
});
test('unknown/duplicate/negative categories rejected', () => {
  for (const cats of [
    [{ id: 'other_users', bytes: 1 }],
    [{ id: 'files', bytes: 1 }, { id: 'files', bytes: 2 }],
    [{ id: 'files', bytes: -1 }],
    [{ id: 'files', bytes: 1.5 }],
    [],
  ]) {
    assert.equal(checkMembershipDataExport({ ...base(),
      categories: cats, declaredTotalBytes: undefined,
      declaredParts: undefined }).ok, false);
  }
});
test('other users data and credential fields never exported', () => {
  assert.equal(checkMembershipDataExport({ ...base(),
    includesOtherUsersData: true }).reason,
    'other_users_data_never_exported');
  const r = checkMembershipDataExport({ ...base(),
    nested: { apiKey: 'x' } });
  assert.equal(r.reason, 'forbidden_field_rejected');
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
test('fresh identity reverification required, future rejected', () => {
  assert.equal(checkMembershipDataExport({ ...base(),
    identityVerifiedAt: '2026-12-24T22:00:00+08:00' }).reason,
    'fresh_identity_reverification_required');
  assert.equal(checkMembershipDataExport({ ...base(),
    identityVerifiedAt: '2026-12-25T01:00:00+08:00' }).reason,
    'identity_verification_in_future');
  assert.equal(checkMembershipDataExport({ ...base(),
    requestedAt: '2026-12-25T00:00:00' }).reason,
    'timezone_aware_times_required');
});
test('rate limit bounded with eligible time; essential bypasses', () => {
  const recent = { ...base(),
    lastExportAt: '2026-12-24T12:00:00+08:00' };
  const r = checkMembershipDataExport(recent);
  assert.equal(r.reason, 'export_rate_limited');
  assert.equal(r.eligibleAt, '2026-12-25T04:00:00.000Z');
  assert.equal(checkMembershipDataExport({ ...recent,
    purpose: 'account_deletion' }).ok, true);
  assert.equal(checkMembershipDataExport({ ...recent,
    purpose: 'legal' }).ok, true);
  assert.equal(checkMembershipDataExport({ ...base(),
    lastExportAt: '2026-12-24T00:00:00+08:00' }).ok, true);
});
test('expired/banned/admin still export own data, same road', () => {
  assert.equal(checkMembershipDataExport({ ...base(),
    membershipActive: false }).ok, true);
  assert.equal(checkMembershipDataExport({ ...base(),
    accountBanned: true }).ok, true);
  const r = checkMembershipDataExport({ ...base(),
    tier: 'advanced', isAdmin: true });
  assert.equal(r.ok, true);
  assert.equal(r.destination, 'personal_center');
});
test('venue/purpose/tier/account guards', () => {
  assert.equal(checkMembershipDataExport({ ...base(),
    venue: 'market' }).reason,
    'export_only_in_personal_center_never_market');
  assert.equal(checkMembershipDataExport({ ...base(),
    purpose: 'sell' }).reason, 'unknown_export_purpose');
  assert.equal(checkMembershipDataExport({ ...base(),
    tier: 'vip' }).reason, 'unknown_tier');
  assert.equal(checkMembershipDataExport({ ...base(),
    accountId: '' }).reason, 'account_id_required');
});
test('empty export still one part; host part size respected', () => {
  const r = checkMembershipDataExport({ ...base(),
    categories: [{ id: 'settings', bytes: 0 }],
    declaredTotalBytes: 0, declaredParts: 1 });
  assert.equal(r.ok, true);
  assert.equal(r.derivedParts, 1);
  const r2 = checkMembershipDataExport({ ...base(),
    policy: { partBytes: 10 * MB }, declaredParts: 26 });
  assert.equal(r2.ok, true);
  assert.equal(r2.derivedParts, 26);
});
test('grep: only tier_charts required, no network/fs/process', () => {
  const src = require('node:fs').readFileSync(
    require('node:path').join(__dirname,
      '..', 'src', 'lib', 'membership_data_export_check.js'), 'utf8');
  const reqs = [...src.matchAll(/require\('([^']+)'\)/g)]
    .map((m) => m[1]);
  assert.deepEqual(reqs, ['./tier_charts.js']);
});
