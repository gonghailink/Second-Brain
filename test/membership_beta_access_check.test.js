'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateBetaPolicy, checkBetaAccess } =
  require('../scripts/membership_beta_access_check.js');
const base = { tier: 'entry', featureId: 'chart_v2',
  optedIn: true };

test('opted-in paid tier enrolls, price null sellable 0', () => {
  const r = checkBetaAccess(base);
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'beta_enrolled');
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.charge, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('no opt-in never enrolled', () => {
  const r = checkBetaAccess({ ...base, optedIn: false });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'explicit_opt_in_required');
});
test('essential feature never beta only', () => {
  const r = checkBetaAccess({ ...base, isEssentialFeature: true });
  assert.equal(r.reason, 'essential_features_never_beta_only');
});
test('matrix social never beta', () => {
  const r = checkBetaAccess({ ...base, featureId: 'matrix_social' });
  assert.equal(r.reason, 'matrix_social_off_reserved_never_beta');
});
test('tier below threshold goes shop not market', () => {
  const r = checkBetaAccess({ ...base, tier: 'free',
    minTier: 'medium' });
  assert.equal(r.ok, false);
  assert.equal(r.action, 'shop');
});
test('free tier can join public beta by default', () => {
  const r = checkBetaAccess({ ...base, tier: 'free' });
  assert.equal(r.ok, true);
  assert.equal(r.minTierIsDraft, true);
});
test('seats derived, declared mismatch stops', () => {
  const r = checkBetaAccess({ ...base, totalSeats: 100,
    takenSeats: 30, declaredSeatsLeft: 60 });
  assert.equal(r.reason, 'declared_seats_left_mismatch');
  assert.equal(r.derived, 70);
});
test('full seats waitlist only, admin not counted', () => {
  const full = checkBetaAccess({ ...base, totalSeats: 10,
    takenSeats: 10 });
  assert.equal(full.reason, 'beta_seats_full_waitlist_only');
  const adm = checkBetaAccess({ ...base, isAdmin: true,
    totalSeats: 10, takenSeats: 10 });
  assert.equal(adm.ok, true);
  assert.equal(adm.countsTowardSeats, false);
});
test('exit anytime keeps tier and data', () => {
  const r = checkBetaAccess({ tier: 'free',
    featureId: 'chart_v2', action: 'exit' });
  assert.equal(r.ok, true);
  assert.equal(r.tierUnchanged, true);
  assert.equal(r.dataRetained, true);
});
test('policy rejects auto-enroll and exit penalty', () => {
  const p = validateBetaPolicy({ autoEnroll: true,
    exitLosesData: true, essentialOnlyInBeta: true });
  assert.equal(p.ok, false);
  assert.equal(p.errors.length, 3);
});
test('shutdown notice draft default and range', () => {
  assert.equal(validateBetaPolicy({}).noticeDays, 14);
  assert.equal(validateBetaPolicy({}).noticeIsDraft, true);
  assert.equal(validateBetaPolicy(
    { shutdownNoticeDays: 91 }).ok, false);
  assert.equal(checkBetaAccess({ ...base,
    policy: { shutdownNoticeDays: 30 } })
    .shutdownNoticeDays, 30);
});
test('forbidden field rejected without echo, bad venue stops', () => {
  const r = checkBetaAccess({ ...base, nested: { token: 'x' } });
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
  assert.equal(checkBetaAccess({ ...base, venue: 'market' })
    .ok, false);
});
