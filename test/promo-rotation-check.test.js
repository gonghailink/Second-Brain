'use strict';
const assert = require('node:assert');
const { ALLOWED_PLACEMENT, SLOT_CAPACITY, PRICING_MODEL,
  DEFAULT_TIER_WEIGHTS, resolveTierWeights,
  validatePromoRotationPolicy, buildPromoRotation,
  checkPromoRotationDisplay } = require('../src/lib/promo_rotation_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const entry = (promoId, source, queuedAt, extra) => ({
  promoId, sellerId: 'seller-' + promoId, listingId: 'listing-' + promoId,
  source, queuedAt, sponsoredLabel: true,
  baseAdSlots: 2, addOnAdSlots: 2, ...extra });
const base = { marketOpen: true, placement: 'dev_market_main_top',
  windowStartsAt: '2026-12-25T00:00:00.000Z',
  windowEndsAt: '2026-12-25T04:00:00.000Z', sliceMinutes: 60,
  entries: [entry('p1', 'tier', '2026-12-24T10:00:00.000Z'),
    entry('p2', 'addon', '2026-12-24T11:00:00.000Z')] };

t('single top slot rotates tier and addon round-robin', () => {
  const r = buildPromoRotation(base);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.placement, ALLOWED_PLACEMENT);
  assert.strictEqual(r.capacity, SLOT_CAPACITY);
  assert.strictEqual(r.totalSlices, 4);
  assert.deepStrictEqual(r.slices.map((s) => s.promoId),
    ['p1', 'p2', 'p1', 'p2']);
  assert.deepStrictEqual(r.slices.map((s) => s.source),
    ['tier', 'addon', 'tier', 'addon']);
  assert.strictEqual(r.oversold, false);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.commission, 0.1);
  assert.strictEqual(r.pricingModel, 'free_no_ad_fee');
  assert.strictEqual(PRICING_MODEL, 'free_no_ad_fee');
  assert.strictEqual(r.adFee, 0);
  assert.strictEqual(r.commissionOnSaleOnly, true);
});
t('queue order is queued time, addon does not jump queue', () => {
  const r = buildPromoRotation({ ...base, entries: [
    entry('late-addon', 'addon', '2026-12-24T12:00:00.000Z'),
    entry('early-tier', 'tier', '2026-12-24T09:00:00.000Z')] });
  assert.deepStrictEqual(r.queueOrder, ['early-tier', 'late-addon']);
  assert.strictEqual(r.slices[0].promoId, 'early-tier');
});
t('more entries than slices queue explicitly, never oversold', () => {
  const r = buildPromoRotation({ ...base,
    windowEndsAt: '2026-12-25T02:00:00.000Z',
    entries: [entry('a', 'tier', '2026-12-24T01:00:00.000Z'),
      entry('b', 'tier', '2026-12-24T02:00:00.000Z'),
      entry('c', 'addon', '2026-12-24T03:00:00.000Z')] });
  assert.strictEqual(r.slices.length, 2);
  assert.deepStrictEqual(r.queuedPromoIds, ['c']);
  assert.strictEqual(r.oversold, false);
});
t('no overlapping slices in generated schedule', () => {
  const r = buildPromoRotation(base);
  for (let i = 1; i < r.slices.length; i += 1) {
    assert.ok(Date.parse(r.slices[i].startsAt) >=
      Date.parse(r.slices[i - 1].endsAt));
  }
});
t('other placements and closed market rejected', () => {
  assert.strictEqual(buildPromoRotation(
    { ...base, placement: 'category_top' }).ok, false);
  const closed = buildPromoRotation({ ...base, marketOpen: false });
  assert.strictEqual(closed.ok, false);
  assert.strictEqual(closed.reason, 'market_not_open');
  assert.strictEqual(closed.goTo, null);
});
t('slice minutes host config required, not hardcoded', () => {
  for (const sliceMinutes of [undefined, 0, -5, 1.5, 2000]) {
    assert.strictEqual(buildPromoRotation(
      { ...base, sliceMinutes }).ok, false, String(sliceMinutes));
  }
  const r = buildPromoRotation({ ...base, sliceMinutes: 30 });
  assert.strictEqual(r.totalSlices, 8);
});
t('duplicate promo or same listing twice rejected', () => {
  assert.strictEqual(buildPromoRotation({ ...base, entries: [
    entry('p1', 'tier', '2026-12-24T10:00:00.000Z'),
    entry('p1', 'addon', '2026-12-24T11:00:00.000Z')] }).reason,
  'duplicate_promo_entry');
  const same = entry('p2', 'addon', '2026-12-24T11:00:00.000Z');
  same.listingId = 'listing-p1';
  assert.strictEqual(buildPromoRotation({ ...base,
    entries: [base.entries[0], same] }).reason,
  'one_rotation_entry_per_listing');
});
t('seller entitlement caps tier and addon entries, go shop', () => {
  const e1 = entry('p1', 'tier', '2026-12-24T10:00:00.000Z',
    { baseAdSlots: 1 });
  const e2 = entry('p2', 'tier', '2026-12-24T11:00:00.000Z',
    { baseAdSlots: 1 });
  e2.sellerId = e1.sellerId;
  const r = buildPromoRotation({ ...base, entries: [e1, e2] });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'seller_slot_entitlement_exceeded');
  assert.strictEqual(r.goTo, 'shop');
  const zero = buildPromoRotation({ ...base, entries: [
    entry('p9', 'addon', '2026-12-24T10:00:00.000Z',
      { addOnAdSlots: 0 })] });
  assert.strictEqual(zero.ok, false);
});
t('unlabeled entry and unknown source rejected', () => {
  assert.strictEqual(buildPromoRotation({ ...base, entries: [
    entry('p1', 'tier', '2026-12-24T10:00:00.000Z',
      { sponsoredLabel: false })] }).reason,
  'promo_must_be_labeled_sponsored');
  assert.strictEqual(buildPromoRotation({ ...base, entries: [
    entry('p1', 'paid_priority', '2026-12-24T10:00:00.000Z')] }).ok,
  false);
});
t('availability and maxSlices leave gaps, others fill rotation', () => {
  const r = buildPromoRotation({ ...base, entries: [
    entry('p1', 'tier', '2026-12-24T10:00:00.000Z',
      { maxSlices: 1 }),
    entry('p2', 'addon', '2026-12-24T11:00:00.000Z',
      { availableFrom: '2026-12-25T02:00:00.000Z' })] });
  assert.deepStrictEqual(r.slices.map((s) => s.promoId),
    ['p1', 'p2', 'p2']);
  assert.strictEqual(r.slices[1].startsAt,
    '2026-12-25T02:00:00.000Z');
});
t('display shows current slice labeled, switch off hides', () => {
  const { slices } = buildPromoRotation(base);
  const on = checkPromoRotationDisplay(
    { slices, at: '2026-12-25T01:30:00.000Z' });
  assert.strictEqual(on.show, true);
  assert.strictEqual(on.promoId, 'p2');
  assert.strictEqual(on.sponsoredLabel, true);
  assert.strictEqual(on.organicRankingAffected, false);
  const off = checkPromoRotationDisplay(
    { slices, at: '2026-12-25T01:30:00.000Z', receiveAds: false });
  assert.strictEqual(off.show, false);
  assert.strictEqual(off.decision, 'hide');
  assert.strictEqual(off.organicUnaffected, true);
  const empty = checkPromoRotationDisplay(
    { slices, at: '2026-12-25T09:00:00.000Z' });
  assert.strictEqual(empty.decision, 'empty_slot');
  assert.strictEqual(empty.show, false);
});
t('overlapping hand-made schedule is oversold, rejected', () => {
  const slices = [
    { promoId: 'a', placement: 'dev_market_main_top',
      sponsoredLabel: true, startsAt: '2026-12-25T00:00:00.000Z',
      endsAt: '2026-12-25T02:00:00.000Z' },
    { promoId: 'b', placement: 'dev_market_main_top',
      sponsoredLabel: true, startsAt: '2026-12-25T01:00:00.000Z',
      endsAt: '2026-12-25T03:00:00.000Z' }];
  const r = checkPromoRotationDisplay(
    { slices, at: '2026-12-25T00:30:00.000Z' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'rotation_oversold_overlapping_slices');
});
t('ad fee price rate bid and credential fields rejected not echoed', () => {
  for (const extra of [{ price: 10 }, { rate: 3 }, { bid: 5 },
    { amount: 1 }, { adFee: 9 }, { ad_fee: 9 },
    { advertisingFee: 9 }, { promoFee: 9 }, { slotFee: 9 },
    { entries: [entry('p1', 'tier',
      '2026-12-24T10:00:00.000Z', { costPerClick: 2 })] },
    { entries: [entry('p1', 'tier',
      '2026-12-24T10:00:00.000Z', { promo_fee: 2 })] }]) {
    const r = buildPromoRotation({ ...base, ...extra });
    assert.strictEqual(r.ok, false, JSON.stringify(extra));
    assert.strictEqual(r.price, null);
    assert.strictEqual(r.commission, 0.1);
    assert.strictEqual(r.pricingModel, 'free_no_ad_fee');
    assert.strictEqual(r.adFee, 0);
  }
  const cred = buildPromoRotation({ ...base, apiKey: 'x' });
  assert.strictEqual(cred.reason, 'credential_field_rejected');
  assert.strictEqual(JSON.stringify(cred).includes('"x"'), false);
});
t('policy rejects oversell, queue jumping, any ad fee model', () => {
  assert.strictEqual(validatePromoRotationPolicy({}).ok, true);
  for (const p of [{ oversell: true }, { capacity: 3 },
    { addonJumpsQueue: true }, { tierStarvesAddon: true },
    { switchOffStillShows: true }, { unlabeledPromo: true },
    { chargingModel: 'per_click' }, { chargingModel: 'per_day' },
    { chargingModel: 'undecided' },
    { pricingModel: 'per_day' }, { chargeAdFee: true },
    { payForPromo: true }, { commissionBeforeSale: true },
    { commissionWithoutSale: true },
    { price: 9 }, { commission: -0.1 }]) {
    assert.strictEqual(validatePromoRotationPolicy(p).ok, false,
      JSON.stringify(p));
  }
  const free = validatePromoRotationPolicy(
    { chargingModel: 'free_no_ad_fee' });
  assert.strictEqual(free.ok, true);
  assert.strictEqual(free.pricingModel, 'free_no_ad_fee');
  assert.strictEqual(free.adFee, 0);
  assert.strictEqual(free.commission, 0.1);
  assert.strictEqual(free.commissionOnSaleOnly, true);
  assert.strictEqual(free.developerShare, 0.9);
  assert.strictEqual(free.commissionSettingHome, 'shop_settings');
  assert.strictEqual(free.commissionDisplay,
    '卖出抽成10%，开发者90%，没卖不收');
  const custom = buildPromoRotation({ ...base, commissionRate: 0.2 });
  assert.strictEqual(custom.commission, 0.2);
  assert.strictEqual(custom.developerShare, 0.8);
  assert.strictEqual(buildPromoRotation(
    { ...base, commissionRate: 1.5 }).ok, false);
});
t('display share weighted by tier default 1/2/4 entry not zero', () => {
  assert.deepStrictEqual(DEFAULT_TIER_WEIGHTS,
    { entry: 1, medium: 2, advanced: 4 });
  const r = buildPromoRotation({ ...base,
    windowEndsAt: '2026-12-25T07:00:00.000Z', entries: [
      entry('e1', 'tier', '2026-12-24T08:00:00.000Z',
        { sellerTier: 'entry' }),
      entry('m1', 'tier', '2026-12-24T09:00:00.000Z',
        { sellerTier: 'medium' }),
      entry('a1', 'tier', '2026-12-24T10:00:00.000Z',
        { sellerTier: 'advanced' })] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.displayShare.e1.slices, 1);
  assert.strictEqual(r.displayShare.m1.slices, 2);
  assert.strictEqual(r.displayShare.a1.slices, 4);
  assert.ok(r.displayShare.e1.share > 0);
  assert.strictEqual(r.entryWeightPositive, true);
  assert.strictEqual(r.tierWeightsConfigurable, true);
  assert.strictEqual(r.slices[0].promoId, 'e1');
});
t('tier weights configurable, entry zero or flat rejected', () => {
  const custom = buildPromoRotation({ ...base,
    windowEndsAt: '2026-12-25T06:00:00.000Z',
    tierWeights: { entry: 1, medium: 2, advanced: 3 },
    entries: [
      entry('e1', 'tier', '2026-12-24T08:00:00.000Z',
        { sellerTier: 'entry' }),
      entry('a1', 'tier', '2026-12-24T09:00:00.000Z',
        { sellerTier: 'advanced' })] });
  assert.strictEqual(custom.displayShare.e1.slices, 2);
  assert.strictEqual(custom.displayShare.a1.slices, 4);
  assert.deepStrictEqual(custom.tierWeights,
    { entry: 1, medium: 2, advanced: 3 });
  for (const tierWeights of [{ entry: 0 }, { entry: -1 },
    { entry: 2, medium: 2, advanced: 4 },
    { entry: 1, medium: 4, advanced: 2 },
    { entry: 'x' }, { vip: 9 }, { advanced: 1000 }]) {
    assert.strictEqual(resolveTierWeights(tierWeights), null,
      JSON.stringify(tierWeights));
    assert.strictEqual(buildPromoRotation(
      { ...base, tierWeights }).ok, false);
    assert.strictEqual(validatePromoRotationPolicy(
      { tierWeights }).ok, false);
  }
  const pol = validatePromoRotationPolicy(
    { tierWeights: { entry: 1, medium: 3, advanced: 6 } });
  assert.strictEqual(pol.ok, true);
  assert.strictEqual(pol.tierWeights.advanced, 6);
});
t('free tier cannot enter rotation, unknown tier fail closed', () => {
  const free = buildPromoRotation({ ...base, entries: [
    entry('f1', 'tier', '2026-12-24T08:00:00.000Z',
      { sellerTier: 'free' })] });
  assert.strictEqual(free.ok, false);
  assert.strictEqual(free.reason, 'free_tier_cannot_open_shop');
  assert.strictEqual(free.goTo, 'shop');
  assert.strictEqual(buildPromoRotation({ ...base, entries: [
    entry('x1', 'tier', '2026-12-24T08:00:00.000Z',
      { sellerTier: 'vip' })] }).reason,
  'seller_tier_unknown_fail_closed');
  assert.strictEqual(buildPromoRotation({ ...base, entries: [
    entry('s1', 'tier', '2026-12-24T08:00:00.000Z',
      { sellerTier: 'entry', weight: 99 })] }).reason,
  'seller_cannot_self_set_weight');
});
t('policy rejects ignoring tier, entry zero, paid weight', () => {
  for (const p of [{ displayShareIgnoresTier: true },
    { equalDisplayShareAllTiers: true },
    { entryWeightZero: true }, { entryTierZeroDisplay: true },
    { tierWeightsHardcoded: true },
    { weightByAdFee: true }, { paidWeightBoost: true },
    { sellerSelfSetWeight: true }]) {
    assert.strictEqual(validatePromoRotationPolicy(p).ok, false,
      JSON.stringify(p));
  }
});
console.log('promo_rotation_check', n, 'tests passed');
