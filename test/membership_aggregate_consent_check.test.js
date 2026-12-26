'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAggregatePolicy, checkAggregateConsent } =
  require('../scripts/membership_aggregate_consent_check.js');

const base = () => ({
  plainLanguageVersion: 'plain-v1',
  categories: [
    { id: 'retail', consented: true, groupSize: 80,
      cycleAge: 2, consentRecordedAt: '2026-12-25T01:00:00+08:00' },
    { id: 'logistics', consented: false, groupSize: 500,
      cycleAge: 9 },
  ],
});

test('consented big delayed category eligible, unconsented excluded', () => {
  const r = checkAggregateConsent(base());
  assert.equal(r.ok, true);
  assert.deepEqual(r.eligibleCategories, ['retail']);
  assert.equal(r.excluded[0].why, 'not_consented_or_withdrawn');
  assert.equal(r.rawDataShared, false);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
});

test('small group never eligible even with consent', () => {
  const i = base();
  i.categories[0].groupSize = 49;
  const r = checkAggregateConsent(i);
  assert.equal(r.eligibleCount, 0);
  assert.equal(r.excluded[0].why, 'group_below_minimum');
});

test('exactly minimum group and delay boundary eligible', () => {
  const i = base();
  i.categories[0].groupSize = 50;
  i.categories[0].cycleAge = 1;
  assert.equal(checkAggregateConsent(i).eligibleCount, 1);
});

test('delay not elapsed excluded', () => {
  const i = base();
  i.categories[0].cycleAge = 0;
  const r = checkAggregateConsent(i);
  assert.equal(r.excluded[0].why, 'delay_not_elapsed');
});

test('host may raise minimum, never lower below draft floor', () => {
  assert.equal(validateAggregatePolicy(
    { minGroupSize: 100 }).ok, true);
  assert.equal(validateAggregatePolicy(
    { minGroupSize: 10 }).ok, false);
  const i = base();
  i.policy = { minGroupSize: 100 };
  assert.equal(checkAggregateConsent(i).eligibleCount, 0);
});

test('default on / bundled / raw access policies rejected', () => {
  for (const p of [{ defaultOn: true },
      { bundledConsent: true }, { rawDataAccess: true },
      { adminViewOthersRaw: true }, { sellRawData: true },
      { noiseDisabled: true },
      { consentRequiredForBasicUse: true },
      { withdrawalPenalty: true }]) {
    assert.equal(validateAggregatePolicy(p).ok, false);
  }
});

test('declared eligible mismatch stops with derived', () => {
  const i = base();
  i.declaredEligibleCount = 2;
  const r = checkAggregateConsent(i);
  assert.equal(r.ok, false);
  assert.equal(r.derived, 1);
});

test('consent without timestamp or plain text stops', () => {
  const i = base();
  delete i.categories[0].consentRecordedAt;
  assert.equal(checkAggregateConsent(i).ok, false);
  const j = base();
  delete j.plainLanguageVersion;
  assert.equal(checkAggregateConsent(j).ok, false);
});

test('duplicate category and bad counts stop', () => {
  const i = base();
  i.categories.push({ ...i.categories[0] });
  assert.equal(checkAggregateConsent(i).ok, false);
  const j = base();
  j.categories[0].groupSize = 80.5;
  assert.equal(checkAggregateConsent(j).ok, false);
});

test('withdrawal excludes and never locks basic use', () => {
  const i = base();
  i.categories[0].consented = false;
  const r = checkAggregateConsent(i);
  assert.equal(r.eligibleCount, 0);
  assert.equal(r.basicUseLocked, false);
  assert.equal(r.withdrawalStopsFutureOnly, true);
});

test('venue market rejected, settings allowed', () => {
  const i = base();
  i.venue = 'market';
  assert.equal(checkAggregateConsent(i).ok, false);
  i.venue = 'settings';
  assert.equal(checkAggregateConsent(i).ok, true);
});

test('forbidden raw/credential field rejected by name only', () => {
  const i = base();
  i.nested = { rawData: 'x' };
  const r = checkAggregateConsent(i);
  assert.equal(r.ok, false);
  assert.equal(r.field, 'rawData');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
