'use strict';
const assert = require('assert');
const { validateMasterSwitchPolicy, deriveMasterVisibility,
  toggleMasterSwitch, checkEntryAttempt } = require('../src/lib/master_switch_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };

t('policy ok / violations rejected', () => {
  assert.equal(validateMasterSwitchPolicy({}).ok, true);
  for (const bad of [{ placement: 'scattered' }, { separateSwitches: true },
    { entryCanOverrideMaster: true }, { onlyActivationCovered: true },
    { onlyPurchaseCovered: true }, { sharedSwitchAcrossChannels: true },
    { userCanToggle: true }, { reviewerDetection: true },
    { differentForReviewers: true }, { geoSpoofing: true },
    { revokeExistingOnOff: true }, { hideByoKeyWhenOff: true },
    { purchaseAtMarket: true }, { noMasterSwitch: true }, { price: 9 }]) {
    assert.equal(validateMasterSwitchPolicy(bad).ok, false, JSON.stringify(bad));
  }
});
t('master off hides both entries together, byo stays', () => {
  const v = deriveMasterVisibility({ channel: 'google_play',
    switches: { google_play: false } });
  assert.deepEqual(v.entriesVisible, []);
  assert.equal(v.byoKeyVisible, true);
  assert.equal(v.action, 'connect_own_key_only');
  assert.equal(v.placement, 'general_settings_master');
});
t('master on shows both entries together at shop', () => {
  const v = deriveMasterVisibility({ channel: 'google_play',
    switches: { google_play: true } });
  assert.deepEqual(v.entriesVisible,
    ['activate_platform_compute', 'buy_key_or_plan']);
  assert.equal(v.purchaseWhere, 'shop');
  assert.equal(v.price, null); assert.equal(v.sellable, 0);
});
t('sub switch cannot leak entry when master off', () => {
  const v = deriveMasterVisibility({ channel: 'google_play',
    switches: { google_play: false },
    subSwitches: { buy_key_or_plan: true, activate_platform_compute: true } });
  assert.deepEqual(v.entriesVisible, []);
});
t('unregistered channel defaults off, channels independent', () => {
  assert.equal(deriveMasterVisibility({ channel: 'app_store', switches: {} }).masterOn, false);
  const switches = { google_play: false, web: true };
  assert.deepEqual(deriveMasterVisibility({ channel: 'google_play', switches }).entriesVisible, []);
  assert.equal(deriveMasterVisibility({ channel: 'web', switches }).entriesVisible.length, 2);
});
t('existing entitlement kept when off', () => {
  const v = deriveMasterVisibility({ channel: 'google_play',
    switches: { google_play: false }, alreadyActive: true });
  assert.equal(v.existingEntitlementKept, true);
  assert.deepEqual(v.entriesVisible, []);
});
t('toggle master on after review with audit, other channel untouched', () => {
  const r = toggleMasterSwitch({ channel: 'google_play', turnOn: true,
    actorRole: 'platform_admin', actorId: 'ops1', auditId: 'a1',
    reason: 'store_review', switches: { google_play: false, web: true } });
  assert.equal(r.decision, 'master_switched_on');
  assert.equal(r.entriesVisible.length, 2);
  assert.equal(r.switches.web, true);
});
t('toggle master off hides both, byo and entitlement kept', () => {
  const r = toggleMasterSwitch({ channel: 'web', turnOn: false,
    actorRole: 'platform_ops', actorId: 'x', auditId: 'a',
    reason: 'regional_compliance', switches: { web: true } });
  assert.equal(r.decision, 'master_switched_off');
  assert.deepEqual(r.entriesVisible, []);
  assert.equal(r.byoKeyVisible, true);
  assert.equal(r.existingEntitlementKept, true);
});
t('toggle guards and idempotent', () => {
  const base = { channel: 'web', turnOn: true, actorId: 'x', auditId: 'a',
    reason: 'store_review', switches: {} };
  assert.equal(toggleMasterSwitch({ ...base, actorRole: 'user' }).ok, false);
  assert.equal(toggleMasterSwitch({ ...base, actorRole: 'platform_ops', reason: 'whim' }).ok, false);
  assert.equal(toggleMasterSwitch({ ...base, actorRole: 'platform_ops', auditId: '' }).ok, false);
  const r = toggleMasterSwitch({ ...base, actorRole: 'platform_ops', switches: { web: true } });
  assert.equal(r.decision, 'unchanged'); assert.equal(r.changed, false);
});
t('both entries closed by master guide to own key', () => {
  for (const entry of ['activate_platform_compute', 'buy_key_or_plan']) {
    const r = checkEntryAttempt({ userId: 'u1', entry, channel: 'google_play',
      switches: { google_play: false } });
    assert.equal(r.decision, 'entry_closed_by_master');
    assert.equal(r.nextStep, 'connect_own_key_in_my_brain');
    assert.equal(r.charge, 0);
  }
});
t('both entries ready when on, shop never market, price null', () => {
  for (const entry of ['activate_platform_compute', 'buy_key_or_plan']) {
    const r = checkEntryAttempt({ userId: 'u1', entry, channel: 'web',
      switches: { web: true } });
    assert.equal(r.decision, 'entry_ready');
    assert.equal(r.where, 'shop'); assert.equal(r.purchasable, false);
    assert.equal(r.price, null);
  }
  assert.equal(checkEntryAttempt({ userId: 'u1', entry: 'buy_key_or_plan',
    channel: 'web', switches: { web: true }, where: 'market' }).ok, false);
});
t('unknown entry/channel and credential fields rejected', () => {
  assert.equal(checkEntryAttempt({ userId: 'u1', entry: 'other',
    channel: 'web', switches: { web: true } }).ok, false);
  assert.equal(deriveMasterVisibility({ channel: 'mars', switches: {} }).ok, false);
  assert.equal(deriveMasterVisibility({ channel: 'web',
    switches: { web: true }, nested: { apiKey: 'x' } }).ok, false);
});
console.log(n + '/12 pass');
