'use strict';
const assert = require('node:assert');
const { KEY_HOME, MANAGE_ACTIONS, validateKeyHomePolicy,
  locateKeySetting, validateKeyPlacement, checkKeyHome,
  checkKeyHomeMigration } = require('../src/lib/key_home_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const own = { ownerId: 'u1' };

t('single home is personal center', () => {
  const r = locateKeySetting();
  assert.strictEqual(r.keyHome, 'personal_center');
  assert.deepStrictEqual(r.manageSurfaces, ['personal_center']);
  assert.strictEqual(r.myBrainRole, 'status_and_redirect_only');
  assert.strictEqual(r.price, null);
});
t('add key only in personal center', () => {
  const r = checkKeyHome({ ...own, action: 'add_key' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.surface, KEY_HOME);
  assert.strictEqual(r.manageHere, true);
  assert.strictEqual(r.keyValueAccepted, false);
  assert.strictEqual(r.keyStorage, 'user_layer');
});
t('my brain no longer adds key, redirects', () => {
  for (const action of MANAGE_ACTIONS) {
    const r = checkKeyHome({ ...own, action, surface: 'my_brain' });
    assert.strictEqual(r.ok, false, action);
    assert.strictEqual(r.reason, 'api_key_only_in_personal_center');
    assert.strictEqual(r.redirectTo, 'personal_center');
    assert.strictEqual(r.statusOnly, true);
  }
});
t('my brain shows status only', () => {
  const r = checkKeyHome({ ...own, action: 'view_key_status',
    surface: 'my_brain' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.statusOnly, true);
  assert.strictEqual(r.manageHere, false);
  assert.strictEqual(r.redirectTo, 'personal_center');
});
t('settings shop market cannot manage key', () => {
  for (const s of ['settings', 'display_settings', 'shop', 'market',
    'home', 'group', 'admin_console', 'chat']) {
    assert.strictEqual(checkKeyHome({ ...own, action: 'add_key',
      surface: s }).ok, false, s);
    assert.strictEqual(checkKeyHome({ ...own, action: 'view_key_status',
      surface: s }).ok, false, s);
  }
});
t('only owner manages own key', () => {
  assert.strictEqual(checkKeyHome({ ...own, actorId: 'u2',
    action: 'add_key' }).reason, 'only_owner_manages_own_key');
  assert.strictEqual(checkKeyHome({ ...own, actorId: 'admin',
    action: 'disconnect_key' }).ok, false);
  // 管理员管自己的 Key 走自己的个人中心，照常
  assert.strictEqual(checkKeyHome({ ownerId: 'admin',
    action: 'add_key' }).ok, true);
});
t('duplicate manage homes rejected', () => {
  assert.strictEqual(checkKeyHome({ ...own, action: 'add_key',
    manageHomes: ['personal_center', 'my_brain'] }).reason,
    'api_key_single_home_only');
  assert.strictEqual(checkKeyHome({ ...own, action: 'add_key',
    manageHomes: ['my_brain'] }).ok, false);
  assert.strictEqual(checkKeyHome({ ...own, action: 'add_key',
    manageHomes: ['personal_center'] }).ok, true);
});
t('placement wrong home points back', () => {
  const r = validateKeyPlacement('my_brain');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.redirectTo, 'personal_center');
  assert.strictEqual(validateKeyPlacement('personal_center').ok, true);
});
t('policy rejects old design drift', () => {
  for (const p of [{ apiKeyHome: 'my_brain' }, { keyInMyBrain: true },
    { myBrainCanAddKey: true }, { keyInGeneralSettings: true },
    { duplicateKeyEntries: true }, { statusShowsKeyValue: true },
    { keyToBus: true }, { adminCanManageUserKey: true },
    { gateByTier: true }, { migrationDeletesExistingKey: true },
    { price: 9 }]) {
    assert.strictEqual(validateKeyHomePolicy(p).ok, false, JSON.stringify(p));
  }
  assert.strictEqual(validateKeyHomePolicy(
    { apiKeyHome: 'personal_center' }).ok, true);
});
t('key values and payment never accepted', () => {
  const r = checkKeyHome({ ...own, action: 'add_key', apiKey: 'sk-x' });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.strictEqual(JSON.stringify(r).includes('sk-x'), false);
  assert.strictEqual(checkKeyHome({ ...own, action: 'add_key',
    amount: 1 }).reason, 'payment_fields_not_accepted');
});
t('platform switch off explicit, home unchanged', () => {
  const r = checkKeyHome({ ...own, action: 'add_key',
    platformSwitchOff: true });
  assert.strictEqual(r.decision, 'switch_off');
  assert.strictEqual(r.keyHome, 'personal_center');
  assert.strictEqual(r.usable, false);
});
t('not gated by tier, purchase goes shop', () => {
  const r = checkKeyHome({ ...own, action: 'add_key', tier: 'free' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.gatedByTier, false);
  assert.strictEqual(r.purchaseGoTo, 'shop');
  assert.strictEqual(r.charge, 0);
});
t('migration removes old entry keeps existing key', () => {
  const ok = checkKeyHomeMigration({ personalCenterEntryPresent: true,
    myBrainAddEntryRemoved: true, myBrainStatusRedirect: true,
    existingKeyPreserved: true });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(checkKeyHomeMigration({ personalCenterEntryPresent: true,
    myBrainAddEntryRemoved: false, myBrainStatusRedirect: true,
    existingKeyPreserved: true }).ok, false);
  assert.strictEqual(checkKeyHomeMigration({ personalCenterEntryPresent: true,
    myBrainAddEntryRemoved: true, myBrainStatusRedirect: true,
    existingKeyPreserved: true, requiresReentry: true }).ok, false);
});
t('unknown action rejected', () => {
  assert.strictEqual(checkKeyHome({ ...own, action: 'buy_key' }).reason,
    'unknown_action');
  assert.strictEqual(checkKeyHome({ action: 'add_key' }).reason,
    'owner_required');
});
console.log(n + ' tests passed');
