'use strict';
const assert = require('node:assert');
const { ALLOWED_SURFACE, ALLOWED_PLACEMENT, FORBIDDEN_SURFACES,
  validateAdPlacementPolicy, locateAdPlacement,
  validateAdPlacementSet, checkAdPlacement } =
  require('../src/lib/ad_placement_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const top = { surface: 'dev_market', placement: 'dev_market_main_top',
  sponsoredLabel: true };

t('single placement is dev market main top', () => {
  const r = locateAdPlacement();
  assert.strictEqual(r.allowedSurface, 'dev_market');
  assert.strictEqual(r.allowedPlacement, 'dev_market_main_top');
  assert.deepStrictEqual(r.placements, ['dev_market_main_top']);
  assert.strictEqual(ALLOWED_SURFACE, 'dev_market');
  assert.strictEqual(ALLOWED_PLACEMENT, 'dev_market_main_top');
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.commission, null);
});
t('main top shows when switch on and labeled', () => {
  const r = checkAdPlacement({ ...top });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.show, true);
  assert.strictEqual(r.sponsored, true);
  assert.strictEqual(r.sponsoredLabel, true);
  assert.strictEqual(r.organicRankingAffected, false);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.commission, null);
});
t('cockpit chat personal center shop all rejected', () => {
  for (const surface of ['cockpit', 'cockpit_home', 'home', 'chat',
    'group', 'matrix_social', 'personal_center', 'shop', 'my_brain',
    'settings', 'notification', 'admin_console']) {
    const r = checkAdPlacement({ ...top, surface });
    assert.strictEqual(r.ok, false, surface);
    assert.strictEqual(r.show, false, surface);
    assert.strictEqual(r.reason, 'ads_only_dev_market_main_top', surface);
    assert.strictEqual(r.redirectTo, 'dev_market', surface);
  }
  assert.ok(FORBIDDEN_SURFACES.includes('cockpit'));
});
t('unknown surface fail-closed, missing placement rejected', () => {
  assert.strictEqual(checkAdPlacement(
    { ...top, surface: 'some_new_page' }).ok, false);
  assert.strictEqual(checkAdPlacement(
    { surface: 'dev_market', sponsoredLabel: true }).ok, false);
  assert.strictEqual(checkAdPlacement({ sponsoredLabel: true }).ok, false);
});
t('other spots inside market also rejected', () => {
  for (const placement of ['category_top', 'search_sponsored',
    'product_related', 'product_feed', 'market_bottom', 'popup',
    'floating', 'market_home_featured']) {
    const r = checkAdPlacement({ ...top, placement });
    assert.strictEqual(r.ok, false, placement);
    assert.strictEqual(r.show, false, placement);
  }
});
t('placement set must be exactly the one top slot', () => {
  assert.strictEqual(validateAdPlacementSet(
    ['dev_market_main_top']).ok, true);
  assert.strictEqual(validateAdPlacementSet([]).ok, false);
  assert.strictEqual(validateAdPlacementSet(
    ['dev_market_main_top', 'chat']).ok, false);
  assert.strictEqual(validateAdPlacementSet(['chat']).ok, false);
  assert.strictEqual(checkAdPlacement({ ...top,
    placements: ['dev_market_main_top', 'cockpit'] }).ok, false);
});
t('receive switch off hides even main top, organic unaffected', () => {
  const r = checkAdPlacement({ ...top, receiveAds: false });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.decision, 'hide');
  assert.strictEqual(r.show, false);
  assert.strictEqual(r.organicUnaffected, true);
  assert.strictEqual(checkAdPlacement(
    { ...top, receiveAds: 'yes' }).ok, false);
});
t('unlabeled promo never shows even at main top', () => {
  const r = checkAdPlacement({ surface: 'dev_market',
    placement: 'dev_market_main_top' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'promo_must_be_labeled_sponsored');
  assert.strictEqual(r.show, false);
});
t('external share unrestricted by placement and switch', () => {
  const r = checkAdPlacement({ channel: 'external_share_link',
    receiveAds: false });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.show, true);
  assert.strictEqual(r.governedByPlacement, false);
  assert.strictEqual(r.governedBySwitch, false);
  // 嵌回驾驶舱展示就成了站内广告，照拒
  const embedded = checkAdPlacement({ channel: 'external_share_link',
    surface: 'cockpit' });
  assert.strictEqual(embedded.ok, false);
  assert.strictEqual(embedded.show, false);
});
t('organic listing is not an ad, not governed', () => {
  const r = checkAdPlacement({ channel: 'organic_listing',
    surface: 'dev_market', receiveAds: false });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.show, true);
  assert.strictEqual(r.sponsored, false);
});
t('policy rejects ads elsewhere, feed, popup, switch-off show', () => {
  for (const p of [{ adsInCockpit: true }, { adsInChat: true },
    { adsInPersonalCenter: true }, { adsInShop: true },
    { adsOutsideDevMarket: true }, { adsInProductFeed: true },
    { adsPopup: true }, { multipleAdPlacements: true },
    { switchOffStillShows: true }, { unlabeledPromo: true },
    { paidOrganicRanking: true },
    { placementGovernsExternalShare: true },
    { adPlacement: 'chat' }, { price: 9 }, { commission: 0.3 }]) {
    assert.strictEqual(validateAdPlacementPolicy(p).ok, false,
      JSON.stringify(p));
  }
  assert.strictEqual(validateAdPlacementPolicy({}).ok, true);
  assert.strictEqual(checkAdPlacement({ ...top,
    policy: { adsInCockpit: true } }).reason, 'invalid_policy');
});
t('credential and payment fields rejected, never echoed', () => {
  const r = checkAdPlacement({ ...top, apiKey: 'sk-secret-value' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.ok(!JSON.stringify(r).includes('sk-secret-value'));
  assert.strictEqual(checkAdPlacement({ ...top, price: 9 }).reason,
    'payment_fields_not_accepted');
  assert.strictEqual(checkAdPlacement({ ...top, amount: 9 }).ok, false);
  assert.strictEqual(checkAdPlacement({ ...top,
    channel: 'push_notification' }).reason, 'unknown_channel');
});
console.log(n + ' tests passed');
