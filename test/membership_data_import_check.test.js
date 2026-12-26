'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkMembershipDataImport, validateImportPolicy } =
  require('../scripts/membership_data_import_check.js');

const base = { userId: 'u1', tier: 'entry',
  items: [{ category: 'brain_articles', format: 'markdown', sizeMB: 12.5 },
          { category: 'files', format: 'zip', sizeMB: 37.5 }],
  currentUsageMB: 100, scanStatus: 'passed' };

test('happy path derived totals', () => {
  const r = checkMembershipDataImport(base);
  assert.equal(r.ok, true);
  assert.equal(r.totalMB, 50);
  assert.equal(r.capacityMB, 300);
  assert.equal(r.remainingAfterMB, 150);
  assert.equal(r.shardCount, 1);
  assert.equal(r.mergeMode, 'merge_keep_both');
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.imported, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('free tier imports own data within 4M', () => {
  const r = checkMembershipDataImport({ userId: 'u1', tier: 'free',
    items: [{ category: 'profile', format: 'json', sizeMB: 1 }],
    scanStatus: 'passed' });
  assert.equal(r.ok, true); assert.equal(r.capacityMB, 4);
});
test('policy paywall/scan-skip/overwrite-default rejected', () => {
  assert.equal(validateImportPolicy({ paywallBasicImport: true }).ok, false);
  assert.equal(validateImportPolicy({ skipSecurityScan: true }).ok, false);
  assert.equal(validateImportPolicy({ overwriteByDefault: true }).ok, false);
  assert.equal(validateImportPolicy({ silentTruncateOverCapacity: true }).ok, false);
  assert.equal(validateImportPolicy({ shardSizeMB: 0 }).ok, false);
  assert.equal(validateImportPolicy({ shardSizeMB: 50 }).shardMB, 50);
});
test('over capacity stops with derived remaining, shop action', () => {
  const r = checkMembershipDataImport({ ...base, currentUsageMB: 280 });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'import_exceeds_tier_capacity');
  assert.equal(r.remainingMB, 20); assert.equal(r.action, 'shop');
});
test('unscanned or failed scan quarantined, never imported', () => {
  for (const s of [undefined, 'pending', 'failed']) {
    const r = checkMembershipDataImport({ ...base, scanStatus: s });
    assert.equal(r.ok, false); assert.equal(r.quarantined, true);
    assert.equal(r.imported, false);
  }
});
test('overwrite needs explicit consent', () => {
  assert.equal(checkMembershipDataImport(
    { ...base, overwritesExisting: true }).ok, false);
  const r = checkMembershipDataImport(
    { ...base, overwritesExisting: true, overwriteConsent: true });
  assert.equal(r.ok, true);
  assert.equal(r.mergeMode, 'overwrite_consented');
});
test('other person data rejected', () => {
  assert.equal(checkMembershipDataImport(
    { ...base, ownerId: 'u2' }).reason,
    'only_own_data_may_be_imported');
});
test('unknown/duplicate category and unknown format rejected', () => {
  assert.equal(checkMembershipDataImport({ ...base,
    items: [{ category: 'secrets', format: 'json', sizeMB: 1 }] }).ok, false);
  assert.equal(checkMembershipDataImport({ ...base,
    items: [{ category: 'files', format: 'zip', sizeMB: 1 },
            { category: 'files', format: 'zip', sizeMB: 1 }] }).ok, false);
  assert.equal(checkMembershipDataImport({ ...base,
    items: [{ category: 'files', format: 'exe', sizeMB: 1 }] }).ok, false);
});
test('declared total/shards must match derived', () => {
  assert.equal(checkMembershipDataImport(
    { ...base, declaredTotalMB: 49 }).derivedTotalMB, 50);
  const big = { userId: 'u1', tier: 'advanced',
    items: [{ category: 'files', format: 'zip', sizeMB: 250 }],
    scanStatus: 'passed' };
  assert.equal(checkMembershipDataImport(big).shardCount, 3);
  assert.equal(checkMembershipDataImport(
    { ...big, declaredShardCount: 2 }).derivedShardCount, 3);
});
test('admin superset capacity, venue personal center only', () => {
  const r = checkMembershipDataImport({ ...base, tier: 'free',
    isAdmin: true });
  assert.equal(r.ok, true); assert.equal(r.capacityMB, 10240);
  assert.equal(checkMembershipDataImport(
    { ...base, venue: 'market' }).ok, false);
});
test('forbidden credential field rejected without echo', () => {
  const r = checkMembershipDataImport({ ...base,
    items: [{ category: 'files', format: 'json', sizeMB: 1,
      apiKey: 'should-not-echo' }] });
  assert.equal(r.ok, false); assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('should-not-echo'), false);
});
test('bad inputs rejected', () => {
  assert.equal(checkMembershipDataImport({}).ok, false);
  assert.equal(checkMembershipDataImport(
    { ...base, tier: 'gold' }).ok, false);
  assert.equal(checkMembershipDataImport(
    { ...base, items: [] }).ok, false);
  assert.equal(checkMembershipDataImport({ ...base,
    items: [{ category: 'files', format: 'zip', sizeMB: -1 }] }).ok, false);
});
