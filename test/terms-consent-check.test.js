'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkTermsConsent, validateTermsPolicy } =
  require('../src/lib/terms_consent_check.js');
const consent = { version: 'v3', explicit: true, locale: 'en',
  acceptedAt: '2026-12-25T00:00:00+08:00' };
const base = { tier: 'entry', currentVersion: 'v3', consent,
  now: '2026-12-25T01:00:00+08:00' };

test('current explicit consent passes, not activated', () => {
  const r = checkTermsConsent(base);
  assert.equal(r.ok, true); assert.equal(r.decision, 'consent_current');
  assert.equal(r.activated, false); assert.equal(r.price, null);
  assert.equal(r.destination, 'shop');
});
test('prechecked never consent', () => {
  assert.equal(checkTermsConsent({ ...base,
    consent: { ...consent, prechecked: true } }).reason,
    'prechecked_never_consent');
});
test('bundled marketing invalid', () => {
  assert.equal(checkTermsConsent({ ...base,
    consent: { ...consent, bundledMarketing: true } }).reason,
    'bundled_consent_never_valid');
});
test('material change needs reconsent', () => {
  const r = checkTermsConsent({ ...base, currentVersion: 'v4',
    changedCategories: ['price'] });
  assert.equal(r.ok, false); assert.equal(r.reconsentRequired, true);
  assert.equal(r.basicFeaturesLocked, false);
});
test('non-material change notice only', () => {
  const r = checkTermsConsent({ ...base, currentVersion: 'v4',
    changedCategories: ['wording'] });
  assert.equal(r.decision, 'notice_only_non_material');
});
test('grace covers existing period only, no renewal', () => {
  const r = checkTermsConsent({ ...base, currentVersion: 'v4',
    changedCategories: ['auto_renew'], existingPaidPeriod: true,
    daysSinceMaterialNotice: 10 });
  assert.equal(r.decision, 'grace_existing_period_only');
  assert.equal(r.renewalAllowed, false);
});
test('grace expired stops', () => {
  assert.equal(checkTermsConsent({ ...base, currentVersion: 'v4',
    changedCategories: ['data_use'], existingPaidPeriod: true,
    daysSinceMaterialNotice: 31 }).reason, 'material_reconsent_required');
});
test('free basic allowed without paid consent', () => {
  const r = checkTermsConsent({ tier: 'free', currentVersion: 'v3' });
  assert.equal(r.decision, 'free_basic_allowed');
});
test('paid without consent stops', () => {
  assert.equal(checkTermsConsent({ tier: 'medium',
    currentVersion: 'v3' }).reason, 'consent_required');
});
test('withdraw keeps paid period and data', () => {
  const r = checkTermsConsent({ ...base, withdrawn: true });
  assert.equal(r.paidPeriodHonoured, true); assert.equal(r.dataDeleted, false);
  assert.equal(r.afterExpiryTier, 'free');
});
test('incomplete record and future time rejected', () => {
  assert.equal(checkTermsConsent({ ...base,
    consent: { version: 'v3', explicit: true } }).reason,
    'consent_record_incomplete');
  assert.equal(checkTermsConsent({ ...base,
    consent: { ...consent, acceptedAt: '2027-01-01T00:00:00+08:00' } })
    .reason, 'consent_time_in_future');
});
test('credential field rejected without echo', () => {
  const r = checkTermsConsent({ ...base, nested: { apiKey: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
test('policy forbids dark patterns, grace bounded', () => {
  assert.equal(validateTermsPolicy({ precheckedConsent: true }).ok, false);
  assert.equal(validateTermsPolicy({ lockBasicOnRefusal: true }).ok, false);
  assert.equal(validateTermsPolicy({ reconsentGraceDays: 91 }).ok, false);
  assert.equal(validateTermsPolicy({}).reconsentGraceDays, 30);
});
test('unknown tier/category fail closed', () => {
  assert.equal(checkTermsConsent({ ...base, tier: 'vip' }).reason,
    'unknown_tier');
  assert.equal(checkTermsConsent({ ...base,
    changedCategories: ['secret'] }).reason, 'unknown_change_category');
});
