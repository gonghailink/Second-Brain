'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateRetentionPolicy, checkDataRetention } =
  require('../scripts/membership_data_retention_check.js');

const cats = [{ category: 'brain_articles', bytes: 100 },
  { category: 'files', bytes: 50 }];
const base = { tier: 'free', status: 'expired_free',
  categories: cats, declaredTotalBytes: 150,
  endedAt: '2026-01-01T00:00:00Z',
  now: '2026-06-01T00:00:00Z', venue: 'personal_center' };

test('policy defaults draft 365/30', () => {
  const r = validateRetentionPolicy({});
  assert.equal(r.ok, true);
  assert.equal(r.retentionDays, 365);
  assert.equal(r.warningDays, 30);
  assert.equal(r.deletionExecuted, false);
});
test('policy rejects delete on expiry / auto delete / hostage', () => {
  for (const p of [{ deleteOnExpiry: true },
    { autoDeleteAfterRetention: true },
    { holdDataToForceRenewal: true },
    { blockReadOrExportAfterExpiry: true }])
    assert.equal(validateRetentionPolicy(p).ok, false);
});
test('policy bounds and warning shorter than retention', () => {
  assert.equal(validateRetentionPolicy(
    { retentionDays: 10 }).ok, false);
  assert.equal(validateRetentionPolicy(
    { warningDays: 3 }).ok, false);
  assert.equal(validateRetentionPolicy(
    { retentionDays: 60, warningDays: 60 }).ok, false);
  assert.equal(validateRetentionPolicy(
    { retentionDays: 60, warningDays: 30 }).ok, true);
});
test('expired within retention retained, read/export allowed', () => {
  const r = checkDataRetention(base);
  assert.equal(r.ok, true);
  assert.equal(r.phase, 'retained');
  assert.equal(r.readAllowed, true);
  assert.equal(r.exportAllowed, true);
  assert.equal(r.deletionExecuted, false);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
});
test('warning phase derived', () => {
  const r = checkDataRetention({ ...base,
    now: '2026-12-15T00:00:00Z' });
  assert.equal(r.phase, 'warning');
  assert.equal(r.deletionReviewEligible, false);
});
test('after retention only deletion review, never auto delete', () => {
  const r = checkDataRetention({ ...base,
    now: '2027-01-02T00:00:00Z' });
  assert.equal(r.phase, 'deletion_review');
  assert.equal(r.deletionReviewEligible, true);
  assert.equal(r.deletionExecuted, false);
  assert.equal(r.exportAllowed, true);
});
test('legal hold blocks deletion review', () => {
  const r = checkDataRetention({ ...base, legalHold: true,
    now: '2027-06-01T00:00:00Z' });
  assert.equal(r.phase, 'legal_hold');
  assert.equal(r.deletionReviewEligible, false);
});
test('active and free never deletion review', () => {
  for (const status of ['active', 'free']) {
    const r = checkDataRetention({ ...base, status,
      endedAt: undefined, now: '2030-01-01T00:00:00Z' });
    assert.equal(r.phase, 'retained');
    assert.equal(r.deletionReviewEligible, false);
  }
  const bad = checkDataRetention({ ...base, status: 'active',
    declaredPhase: 'deletion_review' });
  assert.equal(bad.ok, false);
});
test('declared phase/days/reviewAfter mismatch stops with derived', () => {
  assert.equal(checkDataRetention({ ...base,
    declaredPhase: 'warning' }).ok, false);
  const d = checkDataRetention({ ...base,
    declaredDaysRemaining: 1 });
  assert.equal(d.ok, false);
  assert.ok(d.derivedDaysRemaining > 1);
  assert.equal(checkDataRetention({ ...base,
    declaredReviewAfter: '2026-01-01T00:00:00Z' }).ok, false);
  const ok = checkDataRetention(base);
  assert.equal(checkDataRetention({ ...base,
    declaredReviewAfter: ok.reviewAfter,
    declaredDaysRemaining: ok.daysRemaining,
    declaredPhase: 'retained' }).ok, true);
});
test('categories validated, total derived', () => {
  assert.equal(checkDataRetention({ ...base,
    declaredTotalBytes: 999 }).ok, false);
  assert.equal(checkDataRetention({ ...base, categories: [
    { category: 'brain_articles', bytes: 1 },
    { category: 'brain_articles', bytes: 1 }] }).ok, false);
  assert.equal(checkDataRetention({ ...base, categories: [
    { category: 'others_data', bytes: 1 }] }).ok, false);
  assert.equal(checkDataRetention({ ...base, categories: [
    { category: 'files', bytes: -1 }] }).ok, false);
});
test('time and venue gates', () => {
  assert.equal(checkDataRetention({ ...base,
    now: '2026-06-01' }).ok, false);
  assert.equal(checkDataRetention({ ...base,
    endedAt: '2027-01-01T00:00:00Z' }).ok, false);
  assert.equal(checkDataRetention({ ...base,
    venue: 'market' }).ok, false);
});
test('credential field rejected by name only, matrix off', () => {
  const r = checkDataRetention({ ...base,
    nested: { password: 'x' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'password');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
  assert.equal(checkDataRetention(base).matrixSocial,
    'OFF_RESERVED');
});
