'use strict';
const assert = require('node:assert');
const { validateShopTierPolicy, validateTierTable,
  deriveShopTierEntitlement, checkShopTierChange } = require('../src/lib/shop_tier_check.js');
// 示例配置仅供测试（正式数字未定版、宿主配置传入）
const TABLE = { free: { shopSlots: 0, adSlots: 0 }, entry: { shopSlots: 1, adSlots: 1 },
  medium: { shopSlots: 2, adSlots: 3 }, advanced: { shopSlots: 5, adSlots: 10 } };
const base = { tierTable: TABLE, marketOpen: true };
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
t('policy: separate system / market sells membership rejected', () => {
  assert.strictEqual(validateShopTierPolicy({ separateShopSystem: true }).ok, false);
  assert.strictEqual(validateShopTierPolicy({ marketSellsMembership: true }).ok, false);
  assert.strictEqual(validateShopTierPolicy({ price: 9 }).ok, false);
  assert.strictEqual(validateShopTierPolicy({}).ok, true);
});
t('tier table: monotonic, free zero, complete', () => {
  assert.strictEqual(validateTierTable(TABLE).ok, true);
  assert.strictEqual(validateTierTable({ ...TABLE, free: { shopSlots: 1, adSlots: 0 } }).ok, false);
  assert.strictEqual(validateTierTable({ ...TABLE, medium: { shopSlots: 0, adSlots: 3 } }).ok, false);
  assert.strictEqual(validateTierTable(null).ok, false);
});
t('free tier: no shop no ad, go shop upgrade', () => {
  const r = deriveShopTierEntitlement({ ...base, tier: 'free' });
  assert.strictEqual(r.canOpenShop, false); assert.strictEqual(r.canPlaceAd, false);
  assert.strictEqual(r.goTo, 'shop'); assert.strictEqual(r.price, null);
});
t('entry tier: slots auto from package', () => {
  const r = deriveShopTierEntitlement({ ...base, tier: 'entry', usage: { shops: 0, ads: 1 } });
  assert.strictEqual(r.shopSlots, 1); assert.strictEqual(r.canOpenShop, true);
  assert.strictEqual(r.canPlaceAd, false); assert.strictEqual(r.auto, true);
});
t('add-ons stack on package slots', () => {
  const r = deriveShopTierEntitlement({ ...base, tier: 'entry',
    addOns: { shop: 2, ad: 4 }, usage: { shops: 2, ads: 4 } });
  assert.strictEqual(r.shopSlots, 3); assert.strictEqual(r.adSlots, 5);
  assert.strictEqual(r.canOpenShop, true);
});
t('market closed locks incl admin, no buy guidance', () => {
  const r = deriveShopTierEntitlement({ tierTable: TABLE, marketOpen: false,
    tier: 'advanced', isAdmin: true });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.reason, 'market_not_open');
  assert.strictEqual(r.goTo, null);
});
t('admin superset unlimited when market open', () => {
  const r = deriveShopTierEntitlement({ ...base, tier: 'free', isAdmin: true,
    usage: { shops: 99, ads: 99 } });
  assert.strictEqual(r.shopSlots, null); assert.strictEqual(r.canOpenShop, true);
  assert.strictEqual(r.frozenShops, 0);
});
t('downgrade freezes excess, keeps data and add-ons', () => {
  const r = checkShopTierChange({ ...base, fromTier: 'advanced', toTier: 'entry',
    addOns: { shop: 1, ad: 0 }, usage: { shops: 4, ads: 3 } });
  assert.strictEqual(r.shopSlotsAfter, 2); assert.strictEqual(r.frozenShops, 2);
  assert.strictEqual(r.frozenAds, 2); assert.strictEqual(r.shopOrAdDeleted, false);
  assert.deepStrictEqual(r.addOnsKept, { shop: 1, ad: 0 });
});
t('expiry falls to free, add-ons still kept', () => {
  const r = deriveShopTierEntitlement({ ...base, tier: 'medium',
    membershipState: 'expired', addOns: { shop: 1, ad: 1 }, usage: { shops: 2, ads: 1 } });
  assert.strictEqual(r.tier, 'free'); assert.strictEqual(r.shopSlots, 1);
  assert.strictEqual(r.frozenShops, 1); assert.strictEqual(r.dataRetained, true);
});
t('upgrade auto-expands, frozen clears', () => {
  const r = checkShopTierChange({ ...base, fromTier: 'entry', toTier: 'advanced',
    usage: { shops: 1, ads: 1 } });
  assert.strictEqual(r.shopSlotsAfter, 5); assert.strictEqual(r.frozenShops, 0);
  assert.strictEqual(r.manualSteps, 0);
});
t('advanced full: addon only guidance', () => {
  const r = deriveShopTierEntitlement({ ...base, tier: 'advanced', usage: { shops: 5, ads: 0 } });
  assert.strictEqual(r.canOpenShop, false); assert.strictEqual(r.upgradeOrAddOn, 'addon_only');
  assert.strictEqual(r.goTo, 'shop');
});
t('credential and payment fields rejected, not echoed', () => {
  const r = deriveShopTierEntitlement({ ...base, tier: 'entry', apiKey: 'sk-x' });
  assert.strictEqual(r.ok, false); assert.strictEqual(JSON.stringify(r).includes('sk-x'), false);
  assert.strictEqual(deriveShopTierEntitlement({ ...base, tier: 'entry', amount: 1 }).ok, false);
});
t('invalid counts and unknown tier fail closed', () => {
  assert.strictEqual(deriveShopTierEntitlement({ ...base, tier: 'entry', usage: { shops: -1 } }).ok, false);
  assert.strictEqual(deriveShopTierEntitlement({ ...base, tier: 'vip' }).ok, false);
});
console.log(n + ' tests passed');
