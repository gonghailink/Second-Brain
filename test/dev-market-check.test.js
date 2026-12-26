'use strict';
const assert = require('node:assert');
const { validateDevMarketPolicy, checkCountryCompliance,
  checkDevProductListing } = require('../src/lib/dev_market_check.js');
const base = { sellerId: 'u1', marketOpen: true, category: 'skill',
  tier: 'entry', ownsRights: true, licenseType: 'proprietary',
  sellerCountry: 'US', targetCountries: ['US', 'GB'],
  compliance: { blockedCountries: ['KP'],
    restrictedCategoriesByCountry: { DE: ['data_product'] } } };
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
t('policy: virtual-life traditional / physical / global-sell rejected', () => {
  assert.strictEqual(validateDevMarketPolicy({ virtualLifeTraditionalMarket: true }).ok, false);
  assert.strictEqual(validateDevMarketPolicy({ physicalGoodsAllowed: true }).ok, false);
  assert.strictEqual(validateDevMarketPolicy({ globalSellWithoutCountryCheck: true }).ok, false);
  assert.strictEqual(validateDevMarketPolicy({ price: 9 }).ok, false);
  assert.strictEqual(validateDevMarketPolicy({}).ok, true);
});
t('dev product listing allowed to pending review', () => {
  const r = checkDevProductListing(base);
  assert.strictEqual(r.ok, true); assert.strictEqual(r.listingState, 'pending_review');
  assert.strictEqual(r.price, null); assert.strictEqual(r.sellable, 0);
  assert.deepStrictEqual(r.checkedCountries, ['US', 'GB']);
});
t('physical and virtual-life goods not listed', () => {
  for (const category of ['physical_goods', 'virtual_life_goods', 'gambling']) {
    const r = checkDevProductListing({ ...base, category });
    assert.strictEqual(r.ok, false); assert.strictEqual(r.reason, 'category_not_listed');
  }
  assert.strictEqual(checkDevProductListing({ ...base, category: 'nft' }).ok, false);
});
t('market closed locks incl admin, no buy guidance', () => {
  const r = checkDevProductListing({ ...base, marketOpen: false, isAdmin: true, tier: 'advanced' });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.reason, 'market_not_open');
  assert.strictEqual(r.goTo, null);
});
t('free tier cannot list, go shop upgrade', () => {
  const r = checkDevProductListing({ ...base, tier: 'free' });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.goTo, 'shop');
  assert.strictEqual(r.unlockTier, 'entry');
});
t('expired falls to free', () => {
  const r = checkDevProductListing({ ...base, tier: 'advanced', membershipState: 'expired' });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.reason, 'membership_switch_off');
});
t('compliance config missing fail-closed', () => {
  const r = checkDevProductListing({ ...base, compliance: undefined });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.reason, 'compliance_config_required');
});
t('blocked seller or target country named', () => {
  assert.strictEqual(checkDevProductListing({ ...base, sellerCountry: 'KP' }).reason,
    'seller_country_blocked');
  const r = checkDevProductListing({ ...base, targetCountries: ['US', 'KP'] });
  assert.strictEqual(r.reason, 'target_country_blocked'); assert.strictEqual(r.country, 'KP');
});
t('category restricted in one target country rejected', () => {
  const r = checkDevProductListing({ ...base, category: 'data_product',
    targetCountries: ['US', 'DE'] });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.country, 'DE');
  assert.strictEqual(checkDevProductListing({ ...base, category: 'data_product' }).ok, true);
});
t('country codes validated, duplicates rejected', () => {
  assert.strictEqual(checkCountryCompliance({ ...base, sellerCountry: 'USA' }).ok, false);
  assert.strictEqual(checkCountryCompliance({ ...base, targetCountries: ['US', 'US'] }).ok, false);
  assert.strictEqual(checkCountryCompliance({ ...base, targetCountries: [] }).ok, false);
});
t('rights declaration and license required', () => {
  assert.strictEqual(checkDevProductListing({ ...base, ownsRights: false }).ok, false);
  assert.strictEqual(checkDevProductListing({ ...base, ownsRights: false, hasLicense: true }).ok, true);
  assert.strictEqual(checkDevProductListing({ ...base, licenseType: '' }).ok, false);
});
t('credentials or personal data in product rejected', () => {
  assert.strictEqual(checkDevProductListing({ ...base, containsCredentials: true }).ok, false);
  assert.strictEqual(checkDevProductListing({ ...base, containsPersonalData: true }).ok, false);
});
t('content only in seller space', () => {
  assert.strictEqual(checkDevProductListing({ ...base, contentLocation: 'mothership' }).ok, false);
  assert.strictEqual(checkDevProductListing({ ...base, contentLocation: 'seller_space' }).ok, true);
});
t('others cannot list for seller', () => {
  assert.strictEqual(checkDevProductListing({ ...base, actorId: 'u2' }).ok, false);
});
t('credential and payment fields rejected, not echoed', () => {
  const r = checkDevProductListing({ ...base, apiKey: 'sk-x' });
  assert.strictEqual(r.ok, false); assert.strictEqual(JSON.stringify(r).includes('sk-x'), false);
  assert.strictEqual(checkDevProductListing({ ...base, price: 10 }).ok, false);
});
console.log(n + ' tests passed');
