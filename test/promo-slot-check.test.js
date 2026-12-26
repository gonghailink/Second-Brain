'use strict';
const assert = require('node:assert');
const { ALLOWED_PLACEMENT, PRICING_MODEL, PLACEMENTS, RETIRED_PLACEMENTS,
  validatePromoSlotPolicy, checkPromoSlot,
  checkPromoSlotFreeze } = require('../src/lib/promo_slot_check.js');
const base = { promoId: 'p1', sellerId: 'u1', listingId: 'l1',
  category: 'skill', listingState: 'listed',
  placement: 'dev_market_main_top', marketOpen: true, tier: 'entry',
  baseAdSlots: 2, addOnAdSlots: 0, usedAdSlots: 0,
  creative: { headline: 'Brain Chart Skill',
    summary: 'Charts for your own brain data, install in one step',
    sponsoredLabel: true, location: 'seller_space', mediaBytes: 1024 },
  sellerRemainingBytes: 100000, targetingBasis: 'category_country',
  targetCountries: ['US', 'DE'], countryComplianceChecked: true,
  startsAt: '2026-12-25T00:00:00+08:00', endsAt: '2027-01-08T00:00:00+08:00' };
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
t('policy: unlabeled / paid organic / financing / private targeting rejected', () => {
  assert.strictEqual(validatePromoSlotPolicy({ unlabeledPromo: true }).ok, false);
  assert.strictEqual(validatePromoSlotPolicy({ paidOrganicRanking: true }).ok, false);
  assert.strictEqual(validatePromoSlotPolicy({ financingPromo: true }).ok, false);
  assert.strictEqual(validatePromoSlotPolicy({ privateDataTargeting: true }).ok, false);
  assert.strictEqual(validatePromoSlotPolicy({ price: 9 }).ok, false);
  assert.strictEqual(validatePromoSlotPolicy(
    { placement: 'category_top' }).ok, false);
  assert.strictEqual(validatePromoSlotPolicy(
    { multipleAdPlacements: true }).ok, false);
  assert.strictEqual(validatePromoSlotPolicy(
    { placement: 'dev_market_main_top' }).ok, true);
  assert.strictEqual(validatePromoSlotPolicy({}).ok, true);
  for (const p of [{ chargingModel: 'per_click' },
    { chargingModel: 'undecided' }, { pricingModel: 'per_day' },
    { chargeAdFee: true }, { payForPromo: true },
    { commissionBeforeSale: true }, { commissionWithoutSale: true }]) {
    assert.strictEqual(validatePromoSlotPolicy(p).ok, false,
      JSON.stringify(p));
  }
  const free = validatePromoSlotPolicy(
    { chargingModel: 'free_no_ad_fee' });
  assert.strictEqual(free.ok, true);
  assert.strictEqual(free.pricingModel, 'free_no_ad_fee');
  assert.strictEqual(PRICING_MODEL, 'free_no_ad_fee');
  assert.strictEqual(free.adFee, 0);
  assert.strictEqual(free.commission, 0.1);
  assert.strictEqual(free.commissionOnSaleOnly, true);
  assert.strictEqual(free.developerShare, 0.9);
  assert.strictEqual(free.commissionSettingHome, 'shop_settings');
  assert.strictEqual(free.commissionDisplay,
    '卖出抽成10%，开发者90%，没卖不收');
});
t('listed dev product promo schedules, labeled, organic untouched', () => {
  const r = checkPromoSlot(base);
  assert.strictEqual(r.ok, true); assert.strictEqual(r.promoState, 'scheduled');
  assert.strictEqual(r.sponsoredLabel, true);
  assert.strictEqual(r.organicRankingAffected, false);
  assert.strictEqual(r.price, null); assert.strictEqual(r.sellable, 0);
  assert.strictEqual(r.pricingModel, 'free_no_ad_fee');
  assert.strictEqual(r.adFee, 0); assert.strictEqual(r.charge, 0);
  assert.strictEqual(r.commission, 0.1);
  assert.strictEqual(r.commissionOnSaleOnly, true);
});
t('only listed dev products, regulated and unknown rejected', () => {
  assert.strictEqual(checkPromoSlot({ ...base, listingState: 'draft' }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base, listingState: 'paused' }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base,
    category: 'physical_goods' }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base,
    category: 'mystery' }).ok, false);
});
t('only dev market main top, retired placements rejected', () => {
  assert.strictEqual(ALLOWED_PLACEMENT, 'dev_market_main_top');
  assert.deepStrictEqual([...PLACEMENTS], ['dev_market_main_top']);
  for (const placement of ['market_home_featured', 'category_top',
    'search_sponsored', 'product_related']) {
    const r = checkPromoSlot({ ...base, placement });
    assert.strictEqual(r.ok, false, placement);
    assert.strictEqual(r.reason,
      'placement_retired_only_dev_market_main_top', placement);
    assert.deepStrictEqual(r.allowed, ['dev_market_main_top']);
  }
  assert.deepStrictEqual([...RETIRED_PLACEMENTS],
    ['market_home_featured', 'category_top', 'search_sponsored',
      'product_related']);
  assert.strictEqual(checkPromoSlot(base).placement,
    'dev_market_main_top');
  assert.strictEqual(checkPromoSlot({ ...base,
    placement: 'billboard' }).reason, 'unknown_placement');
  assert.strictEqual(checkPromoSlot({ ...base,
    placement: undefined }).ok, false);
});
t('market closed locks everyone including admin, no shop guide', () => {
  const r = checkPromoSlot({ ...base, marketOpen: false, isAdmin: true });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.goTo, null);
});
t('free expired or slots full goes to shop, addons stack', () => {
  assert.strictEqual(checkPromoSlot({ ...base, tier: 'free',
    baseAdSlots: 0 }).goTo, 'shop');
  assert.strictEqual(checkPromoSlot({ ...base,
    membershipState: 'expired' }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base, usedAdSlots: 2 }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base, usedAdSlots: 2,
    addOnAdSlots: 1 }).ok, true);
  const top = checkPromoSlot({ ...base, tier: 'advanced', usedAdSlots: 2 });
  assert.strictEqual(top.upgradeOrAddOn, 'addon_only');
});
t('creative labeled, in seller space, capacity checked', () => {
  assert.strictEqual(checkPromoSlot({ ...base,
    creative: { ...base.creative, sponsoredLabel: false } }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base,
    creative: { ...base.creative, location: 'mothership' } }).ok, false);
  const r = checkPromoSlot({ ...base, sellerRemainingBytes: 100 });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.goTo, 'shop');
  assert.strictEqual(checkPromoSlot({ ...base,
    creative: { ...base.creative, headline: 'x' } }).ok, false);
});
t('banned and unsubstantiated claims rejected', () => {
  assert.strictEqual(checkPromoSlot({ ...base, creative: { ...base.creative,
    summary: 'Guaranteed income for every buyer who installs today' } }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base, creative: { ...base.creative,
    claims: ['10x faster'] } }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base, creative: { ...base.creative,
    claims: ['10x faster'], claimsSubstantiated: true } }).ok, true);
});
t('targeting category country only, compliance per country', () => {
  assert.strictEqual(checkPromoSlot({ ...base,
    targetingBasis: 'private_knowledge' }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base,
    countryComplianceChecked: false }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base,
    blockedCountries: ['DE'] }).country, 'DE');
  assert.strictEqual(checkPromoSlot({ ...base,
    targetCountries: ['US', 'US'] }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base, targetCountries: [] }).ok, false);
});
t('schedule window valid and capped', () => {
  assert.strictEqual(checkPromoSlot({ ...base,
    endsAt: base.startsAt }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base,
    endsAt: '2027-12-25T00:00:00+08:00' }).ok, false);
  assert.strictEqual(checkPromoSlot({ ...base, startsAt: 'soon' }).ok, false);
});
t('duplicate overlap and full placement not oversold', () => {
  const active = [{ promoId: 'p0', listingId: 'l1',
    placement: 'dev_market_main_top',
    startsAt: base.startsAt, endsAt: base.endsAt }];
  assert.strictEqual(checkPromoSlot({ ...base, activePromos: active }).ok, false);
  const others = [{ promoId: 'p9', listingId: 'l9',
    placement: 'dev_market_main_top',
    startsAt: base.startsAt, endsAt: base.endsAt }];
  assert.strictEqual(checkPromoSlot({ ...base, activePromos: others,
    placementCapacity: 1 }).reason, 'placement_full_queue_not_oversold');
  assert.strictEqual(checkPromoSlot({ ...base, activePromos: others,
    placementCapacity: 2 }).ok, true);
});
t('seller manages own promo only', () => {
  assert.strictEqual(checkPromoSlot({ ...base, actorId: 'u2' }).ok, false);
});
t('downgrade expiry freezes excess, addons kept, creative retained', () => {
  const r = checkPromoSlotFreeze({ baseAdSlots: 1, addOnAdSlots: 1, activePromos: 4 });
  assert.strictEqual(r.frozenPromos, 2); assert.strictEqual(r.addOnsKept, 1);
  assert.strictEqual(r.creativeRetained, true); assert.strictEqual(r.goTo, 'shop');
  const exp = checkPromoSlotFreeze({ membershipState: 'expired',
    baseAdSlots: 3, addOnAdSlots: 1, activePromos: 2 });
  assert.strictEqual(exp.adSlots, 1); assert.strictEqual(exp.frozenPromos, 1);
  assert.strictEqual(checkPromoSlotFreeze({ isAdmin: true,
    activePromos: 99 }).frozenPromos, 0);
});
t('credential and ad fee fields rejected, not echoed', () => {
  const r = checkPromoSlot({ ...base, apiKey: 'sk-x' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(JSON.stringify(r).includes('sk-x'), false);
  assert.strictEqual(checkPromoSlot({ ...base, price: 10 }).ok, false);
  for (const extra of [{ adFee: 9 }, { ad_fee: 9 },
    { advertisingFee: 9 }, { promoFee: 9 }, { slotFee: 9 },
    { costPerClick: 2 }, { bid: 5 },
    { creative: { ...base.creative, promo_fee: 2 } }]) {
    const bad = checkPromoSlot({ ...base, ...extra });
    assert.strictEqual(bad.ok, false, JSON.stringify(extra));
    assert.strictEqual(bad.reason,
      'ad_fee_fields_rejected_free_no_ad_fee');
    assert.strictEqual(bad.pricingModel, 'free_no_ad_fee');
    assert.strictEqual(bad.adFee, 0);
    assert.strictEqual(bad.commission, 0.1);
  }
  assert.strictEqual(checkPromoSlotFreeze(
    { baseAdSlots: 1, activePromos: 1, adFee: 9 }).ok, false);
  const custom = checkPromoSlot({ ...base, commissionRate: 0.2 });
  assert.strictEqual(custom.commission, 0.2);
  assert.strictEqual(custom.developerShare, 0.8);
  assert.strictEqual(checkPromoSlot(
    { ...base, commissionRate: 1.5 }).ok, false);
});
console.log(n + ' tests passed');
