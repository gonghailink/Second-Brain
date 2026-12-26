'use strict';
const assert = require('node:assert');
const { validateRegionalPolicy, alignmentGaps,
  checkMembershipAvailability, checkCountryChange } =
  require('../src/lib/regional_availability_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const aligned = { language: true, legal: true, payment: true, tax: true };
const paid = (over = {}) => checkMembershipAvailability({
  countryCode: 'US', tier: 'entry', alignment: aligned,
  paymentOpeningApproved: true, ...over });

t('policy clean', () =>
  assert.strictEqual(validateRegionalPolicy({}).ok, true));
t('policy rejects sell-first/ip/bypass/confiscate/market/price', () => {
  const r = validateRegionalPolicy({ sellBeforeAlignment: true,
    chargeInUnopenedCountry: true, freeBlockedInUnopenedCountry: true,
    countryByIpOnly: true, silentCountrySwitch: true,
    foreignAddressBypass: true, paidPeriodConfiscatedOnMove: true,
    membershipAtMarket: true, price: 15 });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.errors.length, 9);
});
t('free available in unopened country, no charge', () => {
  const r = checkMembershipAvailability(
    { countryCode: 'XX', tier: 'free' });
  assert.strictEqual(r.decision, 'available');
  assert.strictEqual(r.charge, 0); assert.strictEqual(r.price, null);
  assert.strictEqual(r.gaps.length, 5);
});
t('paid fully aligned gate passes as intent only', () => {
  const r = paid();
  assert.strictEqual(r.decision, 'available_intent');
  assert.strictEqual(r.sellable, 0); assert.strictEqual(r.charge, 0);
  assert.strictEqual(r.goTo, 'shop'); assert.strictEqual(r.neverMarket, true);
});
t('each missing alignment named, waitlist free only', () => {
  for (const k of ['language', 'legal', 'payment', 'tax']) {
    const r = paid({ alignment: { ...aligned, [k]: false } });
    assert.strictEqual(r.decision, 'waitlist_free_only');
    assert.deepStrictEqual(r.gaps, [k]); assert.strictEqual(r.charge, 0);
  }
});
t('payment opening approval reserved gate', () => {
  const r = paid({ paymentOpeningApproved: false });
  assert.deepStrictEqual(r.gaps, ['payment_opening_approval']);
});
t('truthy non-true alignment does not pass', () => {
  const r = paid({ alignment: { ...aligned, legal: 'yes' } });
  assert.deepStrictEqual(r.gaps, ['legal']);
});
t('country code strict alpha2 uppercase', () => {
  for (const c of ['us', 'USA', 'U1', '', 12, null]) {
    assert.strictEqual(paid({ countryCode: c }).ok, false);
  }
});
t('unknown tier rejected', () =>
  assert.strictEqual(paid({ tier: 'platinum' }).ok, false));
t('ip-only country source rejected', () => {
  assert.strictEqual(paid({ countrySource: 'ip' }).ok, false);
  assert.strictEqual(
    paid({ countrySource: 'declared_residence' }).ok, true);
});
t('credential fields rejected without echo', () => {
  const r = paid({ passportNumber: 'X123' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(JSON.stringify(r).includes('X123'), false);
});
t('alignmentGaps derives all five', () =>
  assert.strictEqual(alignmentGaps({}).length, 5));
t('move keeps paid period, renewal follows new country', () => {
  const r = checkCountryChange({ fromCountry: 'US', toCountry: 'JP',
    ownerConfirmed: true });
  assert.strictEqual(r.decision, 'change_recorded');
  assert.strictEqual(r.paidPeriodKept, true);
  assert.strictEqual(r.renewal, 'waitlist_free_only_at_renewal');
  const ok = checkCountryChange({ fromCountry: 'US', toCountry: 'JP',
    ownerConfirmed: true, alignment: aligned,
    paymentOpeningApproved: true });
  assert.strictEqual(ok.renewal, 'available_intent_at_renewal');
});
t('move needs owner confirm, bypass rejected, same noop', () => {
  assert.strictEqual(checkCountryChange(
    { fromCountry: 'US', toCountry: 'JP' }).ok, false);
  assert.strictEqual(checkCountryChange({ fromCountry: 'US',
    toCountry: 'JP', ownerConfirmed: true,
    purpose: 'bypass_unopened_country' }).ok, false);
  assert.strictEqual(checkCountryChange(
    { fromCountry: 'US', toCountry: 'US' }).decision, 'noop');
});
console.log(`regional_availability_check ${n} tests pass`);
