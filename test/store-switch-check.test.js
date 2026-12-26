'use strict';
const assert = require('assert');
const { validateStoreSwitchPolicy, deriveActivationVisibility,
  toggleStoreSwitch, checkActivationAttempt } = require('../src/lib/store_switch_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };

t('policy ok / violations rejected', () => {
  assert.equal(validateStoreSwitchPolicy({}).ok, true);
  for (const bad of [{ placement: 'settings_pile' },
    { sharedSwitchAcrossChannels: true }, { userCanToggle: true },
    { reviewerDetection: true }, { differentForReviewers: true },
    { geoSpoofing: true }, { revokeExistingOnOff: true },
    { activationAtMarket: true }, { noSwitch: true }, { price: 9 }]) {
    assert.equal(validateStoreSwitchPolicy(bad).ok, false, JSON.stringify(bad));
  }
});
t('switch off hides activation, byo key stays', () => {
  const v = deriveActivationVisibility({ channel: 'google_play',
    switches: { google_play: false } });
  assert.equal(v.visible, false);
  assert.equal(v.byoKeyVisible, true);
  assert.equal(v.action, 'connect_own_key_only');
  assert.equal(v.placement, 'beside_api_key_in_my_brain');
});
t('unregistered channel defaults off fail-closed', () => {
  const v = deriveActivationVisibility({ channel: 'app_store', switches: {} });
  assert.equal(v.switchOn, false); assert.equal(v.visible, false);
});
t('switch on shows activation at shop never market', () => {
  const v = deriveActivationVisibility({ channel: 'google_play',
    switches: { google_play: true } });
  assert.equal(v.visible, true);
  assert.equal(v.action, 'activate_at_shop');
  assert.equal(v.where, 'shop');
  assert.equal(v.price, null); assert.equal(v.sellable, 0);
});
t('channels independent', () => {
  const switches = { google_play: false, web: true };
  assert.equal(deriveActivationVisibility({ channel: 'google_play', switches }).visible, false);
  assert.equal(deriveActivationVisibility({ channel: 'web', switches }).visible, true);
});
t('existing entitlement kept when off', () => {
  const v = deriveActivationVisibility({ channel: 'google_play',
    switches: { google_play: false }, alreadyActive: true });
  assert.equal(v.existingEntitlementKept, true);
  assert.equal(v.visible, false);
});
t('toggle on after review with audit', () => {
  const r = toggleStoreSwitch({ channel: 'google_play', turnOn: true,
    actorRole: 'platform_admin', actorId: 'ops1', auditId: 'a1',
    reason: 'store_review', switches: { google_play: false, web: true } });
  assert.equal(r.decision, 'switched_on');
  assert.equal(r.switches.google_play, true);
  assert.equal(r.switches.web, true);
});
t('toggle guards: role reason ids', () => {
  const base = { channel: 'google_play', turnOn: true, actorId: 'x',
    auditId: 'a', reason: 'store_review', switches: {} };
  assert.equal(toggleStoreSwitch({ ...base, actorRole: 'user' }).ok, false);
  assert.equal(toggleStoreSwitch({ ...base, actorRole: 'platform_ops', reason: 'whim' }).ok, false);
  assert.equal(toggleStoreSwitch({ ...base, actorRole: 'platform_ops', auditId: '' }).ok, false);
});
t('toggle idempotent', () => {
  const r = toggleStoreSwitch({ channel: 'web', turnOn: true,
    actorRole: 'platform_ops', actorId: 'x', auditId: 'a',
    reason: 'staged_rollout', switches: { web: true } });
  assert.equal(r.decision, 'unchanged'); assert.equal(r.changed, false);
});
t('activation attempt when closed guides to own key', () => {
  const r = checkActivationAttempt({ userId: 'u1', channel: 'google_play',
    switches: { google_play: false } });
  assert.equal(r.decision, 'activation_closed');
  assert.equal(r.nextStep, 'connect_own_key_in_my_brain');
  assert.equal(r.charge, 0);
});
t('activation attempt when open ready but price null', () => {
  const r = checkActivationAttempt({ userId: 'u1', channel: 'web',
    switches: { web: true } });
  assert.equal(r.decision, 'activation_ready');
  assert.equal(r.where, 'shop'); assert.equal(r.purchasable, false);
  assert.equal(r.price, null);
});
t('market and credential fields rejected', () => {
  assert.equal(checkActivationAttempt({ userId: 'u1', channel: 'web',
    switches: { web: true }, where: 'market' }).ok, false);
  assert.equal(deriveActivationVisibility({ channel: 'web',
    switches: { web: true }, nested: { apiKey: 'x' } }).ok, false);
  assert.equal(deriveActivationVisibility({ channel: 'mars', switches: {} }).ok, false);
});
console.log(n + '/12 pass');
