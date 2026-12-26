'use strict';
const assert = require('node:assert');
const { SWITCH_HOME, QUICK_CLOSE_SURFACE, DEFAULT_RECEIVE_ADS,
  validateAdReceivePolicy,
  locateAdReceiveSetting, validateAdReceivePlacement,
  resolveAdReceiveState, checkAdReceiveToggle,
  checkAdDisplay } = require('../src/lib/ad_receive_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const own = { ownerId: 'u1' };

t('single home is personal center, default on', () => {
  const r = locateAdReceiveSetting();
  assert.strictEqual(r.switchHome, 'personal_center');
  assert.deepStrictEqual(r.manageSurfaces, ['personal_center']);
  assert.strictEqual(r.quickCloseSurface, 'dev_market_promo_top');
  assert.strictEqual(r.quickCloseAction, 'turn_off');
  assert.strictEqual(r.quickCloseIsSecondHome, false);
  assert.strictEqual(r.defaultReceiveAds, true);
  assert.strictEqual(DEFAULT_RECEIVE_ADS, true);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.commission, null);
});
t('unset resolves default on, explicit off stays off', () => {
  const d = resolveAdReceiveState({});
  assert.strictEqual(d.receiveAds, true);
  assert.strictEqual(d.source, 'default_on');
  const off = resolveAdReceiveState({ receiveAds: false });
  assert.strictEqual(off.receiveAds, false);
  assert.strictEqual(off.source, 'explicit_user_choice');
  assert.strictEqual(resolveAdReceiveState({ receiveAds: 'yes' }).ok, false);
  assert.strictEqual(resolveAdReceiveState(
    { receiveAds: false, platformOverride: true }).reason,
    'platform_never_turns_on_for_user');
});
t('user turns off and on in personal center', () => {
  const off = checkAdReceiveToggle({ ...own, action: 'turn_off' });
  assert.strictEqual(off.ok, true);
  assert.strictEqual(off.receiveAds, false);
  assert.strictEqual(off.previousReceiveAds, true);
  const on = checkAdReceiveToggle({ ...own, action: 'turn_on',
    receiveAds: false });
  assert.strictEqual(on.receiveAds, true);
  assert.strictEqual(on.platformCanTurnOn, false);
  const again = checkAdReceiveToggle({ ...own, action: 'turn_off',
    receiveAds: false });
  assert.strictEqual(again.idempotent, true);
});
t('not duplicated in dev market settings or elsewhere', () => {
  for (const s of ['dev_market', 'dev_market_settings', 'settings',
    'shop', 'my_brain', 'home', 'admin_console', 'chat']) {
    const r = checkAdReceiveToggle({ ...own, action: 'turn_off',
      surface: s });
    assert.strictEqual(r.ok, false, s);
    assert.strictEqual(r.redirectTo, 'personal_center', s);
  }
  assert.strictEqual(validateAdReceivePlacement('dev_market').ok, false);
  assert.strictEqual(validateAdReceivePlacement(SWITCH_HOME).ok, true);
  assert.strictEqual(checkAdReceiveToggle({ ...own, action: 'turn_off',
    manageHomes: ['personal_center', 'dev_market'] }).reason,
    'ad_receive_single_home_only');
  assert.strictEqual(checkAdReceiveToggle({ ...own, action: 'turn_off',
    manageHomes: ['personal_center'] }).ok, true);
});
t('promo top x quick close only, not second home', () => {
  const place = validateAdReceivePlacement(QUICK_CLOSE_SURFACE);
  assert.strictEqual(place.decision, 'shortcut_only');
  assert.strictEqual(place.manageHere, false);
  assert.strictEqual(place.isSecondHome, false);
  const off = checkAdReceiveToggle({ ...own, action: 'turn_off',
    surface: QUICK_CLOSE_SURFACE });
  assert.strictEqual(off.ok, true);
  assert.strictEqual(off.receiveAds, false);
  assert.strictEqual(off.viaQuickClose, true);
  assert.strictEqual(off.manageHere, false);
  assert.strictEqual(off.sameSwitch, true);
  assert.strictEqual(off.switchHome, 'personal_center');
  for (const action of ['turn_on', 'view_setting']) {
    const r = checkAdReceiveToggle({ ...own, action,
      surface: QUICK_CLOSE_SURFACE, receiveAds: false });
    assert.strictEqual(r.ok, false, action);
    assert.strictEqual(r.redirectTo, 'personal_center', action);
  }
  // 别人也不能借 × 替用户关
  assert.strictEqual(checkAdReceiveToggle({ ...own, actorId: 'seller9',
    action: 'turn_off', surface: QUICK_CLOSE_SURFACE }).reason,
    'only_user_manages_own_ad_receive');
});
t('platform admin seller cannot turn on for user', () => {
  for (const actorId of ['platform', 'admin', 'seller9', 'u2']) {
    const r = checkAdReceiveToggle({ ...own, actorId, action: 'turn_on',
      receiveAds: false });
    assert.strictEqual(r.ok, false, actorId);
    assert.strictEqual(r.reason, 'only_user_manages_own_ad_receive');
  }
  // 管理员管自己的开关走自己的个人中心，照常（超集同路）
  assert.strictEqual(checkAdReceiveToggle({ ownerId: 'admin',
    action: 'turn_off' }).ok, true);
});
t('off hides in-app promo, organic stays', () => {
  const promo = checkAdDisplay({ channel: 'in_app_promo',
    receiveAds: false, sponsoredLabel: true });
  assert.strictEqual(promo.decision, 'hide');
  assert.strictEqual(promo.show, false);
  assert.strictEqual(promo.organicUnaffected, true);
  const organic = checkAdDisplay({ channel: 'organic_listing',
    receiveAds: false });
  assert.strictEqual(organic.show, true);
  assert.strictEqual(organic.governedBySwitch, false);
});
t('on shows labeled promo only', () => {
  const r = checkAdDisplay({ channel: 'in_app_promo',
    sponsoredLabel: true });
  assert.strictEqual(r.show, true);
  assert.strictEqual(r.sponsoredLabel, true);
  assert.strictEqual(r.quickClose.label, '× 不想看');
  assert.strictEqual(r.quickClose.action, 'turn_off');
  assert.strictEqual(r.quickClose.isSecondHome, false);
  assert.strictEqual(r.organicRankingAffected, false);
  const unlabeled = checkAdDisplay({ channel: 'in_app_promo' });
  assert.strictEqual(unlabeled.ok, false);
  assert.strictEqual(unlabeled.reason, 'promo_must_be_labeled_sponsored');
  assert.strictEqual(unlabeled.show, false);
});
t('external share link not governed by switch', () => {
  for (const receiveAds of [false, true, undefined]) {
    const r = checkAdDisplay({ channel: 'external_share_link', receiveAds });
    assert.strictEqual(r.show, true, String(receiveAds));
    assert.strictEqual(r.governedBySwitch, false);
  }
  const tog = checkAdReceiveToggle({ ...own, action: 'turn_off' });
  assert.strictEqual(tog.affectsExternalShare, false);
  assert.strictEqual(tog.affectsOwnShop, false);
  assert.strictEqual(tog.affectsOwnPromo, false);
});
t('policy rejects drift', () => {
  for (const p of [{ adReceiveHome: 'dev_market' },
    { switchInDevMarketSettings: true },
    { quickCloseCanTurnOn: true }, { quickCloseIsSecondHome: true },
    { noQuickCloseOnPromo: true }, { duplicateSwitchEntries: true },
    { defaultReceiveAds: false }, { platformCanTurnOn: true },
    { adminCanTurnOnForUser: true }, { sellerCanOverrideReceiver: true },
    { autoReenableOnUpgrade: true }, { autoReenableOnLogin: true },
    { offHidesOrganic: true }, { offBlocksExternalShare: true },
    { unlabeledPromo: true }, { paidOrganicRanking: true },
    { gateByTier: true }, { paidToTurnOff: true },
    { price: 9 }, { commission: 0.3 }]) {
    assert.strictEqual(validateAdReceivePolicy(p).ok, false,
      JSON.stringify(p));
  }
  assert.strictEqual(validateAdReceivePolicy(
    { adReceiveHome: 'personal_center', defaultReceiveAds: true }).ok, true);
});
t('not gated by tier, free user can turn off', () => {
  const r = checkAdReceiveToggle({ ...own, action: 'turn_off',
    tier: 'free' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.gatedByTier, false);
  assert.strictEqual(r.charge, 0);
});
t('credential and payment fields rejected, not echoed', () => {
  const r = checkAdReceiveToggle({ ...own, action: 'turn_off',
    apiKey: 'sk-x' });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.strictEqual(JSON.stringify(r).includes('sk-x'), false);
  assert.strictEqual(checkAdReceiveToggle({ ...own, action: 'turn_off',
    amount: 1 }).reason, 'payment_fields_not_accepted');
  assert.strictEqual(checkAdDisplay({ channel: 'in_app_promo',
    price: 9, sponsoredLabel: true }).reason,
    'payment_fields_not_accepted');
  assert.strictEqual(resolveAdReceiveState(
    { nested: { token: 't' } }).reason, 'credential_field_rejected');
});
t('unknown action and channel fail closed', () => {
  assert.strictEqual(checkAdReceiveToggle({ ...own,
    action: 'force_on' }).reason, 'unknown_action');
  assert.strictEqual(checkAdReceiveToggle(
    { action: 'turn_off' }).reason, 'owner_required');
  assert.strictEqual(checkAdDisplay({ channel: 'push_notification' }).reason,
    'unknown_channel');
});
console.log(n + ' tests passed');
