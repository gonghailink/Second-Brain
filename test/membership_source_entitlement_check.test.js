'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSourcePolicy, checkSourceEntitlement } =
  require('../scripts/membership_source_entitlement_check.js');

test('free headlines only, self-chosen over cap stops', () => {
  const r = checkSourceEntitlement({ tier: 'free' });
  assert.equal(r.ok, true);
  assert.equal(r.headlines, true);
  assert.equal(r.activeCount, 0);
  const over = checkSourceEntitlement({ tier: 'free',
    selfChosenSourceIds: ['s1'] });
  assert.equal(over.ok, false);
  assert.equal(over.upgradeVenue, 'shop');
});

test('entry one self-chosen source, second stops', () => {
  assert.equal(checkSourceEntitlement({ tier: 'entry',
    selfChosenSourceIds: ['s1'] }).activeCount, 1);
  assert.equal(checkSourceEntitlement({ tier: 'entry',
    selfChosenSourceIds: ['s1', 's2'] }).ok, false);
});

test('medium own sources within draft cap, over stops', () => {
  const r = checkSourceEntitlement({ tier: 'medium',
    ownSourceIds: ['a', 'b'] });
  assert.equal(r.ok, true);
  assert.equal(r.ownCap, 5);
  assert.equal(r.mediumOwnCapIsDraft, true);
  assert.equal(checkSourceEntitlement({ tier: 'medium',
    ownSourceIds: ['a', 'b', 'c', 'd', 'e', 'f'] }).ok,
    false);
  assert.equal(checkSourceEntitlement({ tier: 'medium',
    policy: { mediumOwnCap: 2 },
    ownSourceIds: ['a', 'b'] }).ownCap, 2);
});

test('purchased interface needs payment and order', () => {
  assert.equal(checkSourceEntitlement({ tier: 'medium',
    purchasedInterfaces: [{ id: 'p1' }] }).ok, false);
  assert.equal(checkSourceEntitlement({ tier: 'medium',
    purchasedInterfaces: [{ id: 'p1',
      paymentConfirmed: true }] }).ok, false);
  const r = checkSourceEntitlement({ tier: 'medium',
    purchasedInterfaces: [{ id: 'p1',
      paymentConfirmed: true, orderId: 'o1' }] });
  assert.equal(r.ok, true);
  assert.equal(r.purchasedCount, 1);
});

test('purchased interface below medium stops to shop', () => {
  const r = checkSourceEntitlement({ tier: 'entry',
    purchasedInterfaces: [{ id: 'p1',
      paymentConfirmed: true, orderId: 'o1' }] });
  assert.equal(r.ok, false);
  assert.equal(r.upgradeVenue, 'shop');
});

test('deep data and resale advanced only', () => {
  assert.equal(checkSourceEntitlement({ tier: 'medium',
    wantsDeepDataApi: true }).ok, false);
  assert.equal(checkSourceEntitlement({ tier: 'medium',
    wantsResale: true }).ok, false);
  const r = checkSourceEntitlement({ tier: 'advanced',
    wantsDeepDataApi: true, wantsResale: true });
  assert.equal(r.ok, true);
  assert.equal(r.deepDataApi, true);
  assert.equal(r.resale, true);
});

test('expired falls to free, sources paused retained', () => {
  const r = checkSourceEntitlement({ tier: 'medium',
    expired: true, ownSourceIds: ['a', 'b'] });
  assert.equal(r.ok, true);
  assert.equal(r.activeCount, 0);
  assert.equal(r.pausedCount, 2);
  const r2 = checkSourceEntitlement({ tier: 'entry',
    expired: true });
  assert.equal(r2.ok, true);
  assert.equal(r2.effectiveTier, 'free');
  assert.equal(r2.sourcesRetained, true);
});

test('duplicate and overlap ids stop', () => {
  assert.equal(checkSourceEntitlement({ tier: 'medium',
    ownSourceIds: ['a', 'a'] }).ok, false);
  assert.equal(checkSourceEntitlement({ tier: 'medium',
    selfChosenSourceIds: ['a'], ownSourceIds: ['a'] }).ok,
    false);
});

test('declared active count derived mismatch stops', () => {
  const r = checkSourceEntitlement({ tier: 'entry',
    selfChosenSourceIds: ['s1'], declaredActiveCount: 2 });
  assert.equal(r.ok, false);
  assert.equal(r.derived, 1);
});

test('policy rejects paywall, key to bus, delete on expiry', () => {
  assert.equal(validateSourcePolicy(
    { headlinesPaywalled: true }).ok, false);
  assert.equal(validateSourcePolicy(
    { sourceKeyToBus: true }).ok, false);
  assert.equal(validateSourcePolicy(
    { deleteSourcesOnExpiry: true }).ok, false);
  assert.equal(validateSourcePolicy(
    { grantWithoutPayment: true }).ok, false);
  assert.equal(validateSourcePolicy(
    { mediumOwnCap: 0 }).ok, false);
});

test('admin superset, matrix still reserved', () => {
  const r = checkSourceEntitlement({ tier: 'free',
    isAdmin: true, wantsDeepDataApi: true,
    ownSourceIds: ['a', 'b', 'c', 'd', 'e', 'f'] });
  assert.equal(r.ok, true);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.sourceAccessGranted, false);
});

test('venue and credential fields rejected without echo', () => {
  assert.equal(checkSourceEntitlement({ tier: 'entry',
    venue: 'market' }).ok, false);
  const r = checkSourceEntitlement({ tier: 'entry',
    nested: { apiKey: 'x' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
