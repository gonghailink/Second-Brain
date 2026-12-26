'use strict';
const assert = require('node:assert');
const { validateProductListingPolicy, checkProductListing,
  checkListingLifecycle } = require('../src/lib/product_listing_check.js');
const base = { listingId: 'l1', sellerId: 'u1', category: 'skill',
  title: 'Brain Chart Skill', summary: 'Charts for your own brain data',
  description: 'Install into your brain and chart knowledge growth by week.',
  version: '1.2.0', licenseType: 'proprietary',
  compatibility: ['nexus-brain'], deliveryType: 'in_brain_install',
  supportChannel: 'seller-inbox',
  artifact: { location: 'seller_space', sha256: 'a'.repeat(64), sizeBytes: 2048 },
  mediaBytes: 512, sellerRemainingBytes: 100000 };
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
t('policy: traditional fields / duplicate / delete-on-delist rejected', () => {
  assert.strictEqual(validateProductListingPolicy({ traditionalGoodsFields: true }).ok, false);
  assert.strictEqual(validateProductListingPolicy({ duplicateListingsAllowed: true }).ok, false);
  assert.strictEqual(validateProductListingPolicy({ delistDeletesContent: true }).ok, false);
  assert.strictEqual(validateProductListingPolicy({ price: 9 }).ok, false);
  assert.strictEqual(validateProductListingPolicy({}).ok, true);
});
t('complete dev product page saves as draft in seller space', () => {
  const r = checkProductListing(base);
  assert.strictEqual(r.ok, true); assert.strictEqual(r.listingState, 'draft');
  assert.strictEqual(r.occupiesSellerCapacityBytes, 2560);
  assert.strictEqual(r.price, null); assert.strictEqual(r.sellable, 0);
});
t('traditional goods fields rejected by name', () => {
  const r = checkProductListing({ ...base, stock: 5, shippingFee: 3 });
  assert.strictEqual(r.ok, false); assert.deepStrictEqual(r.fields, ['stock', 'shippingFee']);
});
t('only dev categories, regulated rejected pending legal', () => {
  assert.strictEqual(checkProductListing({ ...base, category: 'physical_goods' }).ok, false);
  assert.strictEqual(checkProductListing({ ...base, category: 'virtual_life_goods' }).ok, false);
  assert.strictEqual(checkProductListing({ ...base, category: 'mystery' }).ok, false);
});
t('page fields required: title summary description license support', () => {
  assert.strictEqual(checkProductListing({ ...base, title: 'x' }).ok, false);
  assert.strictEqual(checkProductListing({ ...base, summary: 'short' }).ok, false);
  assert.strictEqual(checkProductListing({ ...base, description: 'too short' }).ok, false);
  assert.strictEqual(checkProductListing({ ...base, licenseType: '' }).ok, false);
  assert.strictEqual(checkProductListing({ ...base, supportChannel: '' }).ok, false);
  assert.strictEqual(checkProductListing({ ...base, compatibility: [] }).ok, false);
});
t('version must be strict semver', () => {
  assert.strictEqual(checkProductListing({ ...base, version: 'v1.2' }).ok, false);
  assert.strictEqual(checkProductListing({ ...base, version: '01.2.0' }).ok, false);
  assert.strictEqual(checkProductListing({ ...base, version: '2.0.0' }).ok, true);
});
t('digital delivery only', () => {
  for (const d of ['digital_download', 'api_access', 'in_brain_install']) {
    assert.strictEqual(checkProductListing({ ...base, deliveryType: d }).ok, true);
  }
  assert.strictEqual(checkProductListing({ ...base, deliveryType: 'courier' }).ok, false);
});
t('artifact hash size and seller-space location required', () => {
  assert.strictEqual(checkProductListing({ ...base,
    artifact: { ...base.artifact, location: 'mothership' } }).ok, false);
  assert.strictEqual(checkProductListing({ ...base,
    artifact: { ...base.artifact, sha256: 'xyz' } }).ok, false);
  assert.strictEqual(checkProductListing({ ...base,
    artifact: { ...base.artifact, sizeBytes: 0 } }).ok, false);
});
t('over seller capacity goes to shop, content retained', () => {
  const r = checkProductListing({ ...base, sellerRemainingBytes: 1000 });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.goTo, 'shop');
  assert.strictEqual(r.dataRetained, true);
});
t('duplicate same artifact version rejected, new version ok', () => {
  const existing = [{ listingId: 'l0', sellerId: 'u1',
    artifactSha256: 'a'.repeat(64), version: '1.2.0' }];
  const r = checkProductListing({ ...base, existingListings: existing });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.existingListingId, 'l0');
  assert.strictEqual(checkProductListing({ ...base, version: '1.3.0',
    existingListings: existing }).ok, true);
});
t('seller manages own listing only', () => {
  assert.strictEqual(checkProductListing({ ...base, actorId: 'u2' }).ok, false);
});
t('lifecycle happy path draft to listed to paused', () => {
  const life = { listingId: 'l1', sellerId: 'u1', marketOpen: true, tier: 'entry' };
  assert.strictEqual(checkListingLifecycle({ ...life,
    fromState: 'draft', toState: 'pending_review' }).ok, true);
  const listed = checkListingLifecycle({ ...life,
    fromState: 'approved', toState: 'listed' });
  assert.strictEqual(listed.ok, true); assert.strictEqual(listed.visible, true);
  const paused = checkListingLifecycle({ ...life,
    fromState: 'listed', toState: 'paused' });
  assert.strictEqual(paused.ok, true); assert.strictEqual(paused.visible, false);
  assert.strictEqual(paused.dataRetained, true);
});
t('invalid transitions rejected with allowed list', () => {
  const r = checkListingLifecycle({ listingId: 'l1', sellerId: 'u1',
    fromState: 'draft', toState: 'listed', marketOpen: true, tier: 'entry' });
  assert.strictEqual(r.ok, false); assert.deepStrictEqual(r.allowed, ['pending_review']);
  assert.strictEqual(checkListingLifecycle({ listingId: 'l1', sellerId: 'u1',
    fromState: 'listed', toState: 'approved' }).ok, false);
});
t('resume requires market open and membership switch on', () => {
  const life = { listingId: 'l1', sellerId: 'u1', fromState: 'paused', toState: 'listed' };
  assert.strictEqual(checkListingLifecycle({ ...life, marketOpen: false,
    tier: 'entry' }).reason, 'market_not_open');
  const r = checkListingLifecycle({ ...life, marketOpen: true,
    tier: 'entry', membershipState: 'expired' });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.goTo, 'shop');
  assert.strictEqual(r.listingHiddenNotDeleted, true);
});
t('credential and payment fields rejected, not echoed', () => {
  const r = checkProductListing({ ...base, apiKey: 'sk-x' });
  assert.strictEqual(r.ok, false); assert.strictEqual(JSON.stringify(r).includes('sk-x'), false);
  assert.strictEqual(checkProductListing({ ...base, price: 10 }).ok, false);
});
console.log(n + ' tests passed');
