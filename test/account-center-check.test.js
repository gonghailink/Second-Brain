'use strict';
const assert = require('node:assert');
const { validateAccountCenterPolicy, checkAccountCenter, SECTIONS } =
  require('../src/lib/account_center_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const own = { ownerId: 'u1' };

t('view center sections', () => {
  const r = checkAccountCenter({ ...own });
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.sections, SECTIONS);
  assert.strictEqual(r.storageVisibleOnlyHere, true);
  assert.strictEqual(r.price, null);
});
t('others and admin cannot manage', () => {
  assert.strictEqual(checkAccountCenter({ ...own, actorId: 'u2' }).ok, false);
  assert.strictEqual(checkAccountCenter({ ...own, actorId: 'admin' }).reason,
    'only_owner_manages_own_center');
});
t('actions only in personal center', () => {
  for (const s of ['market', 'shop', 'settings', 'home']) {
    assert.strictEqual(checkAccountCenter({ ...own, surface: s }).ok, false);
  }
});
t('change password needs reauth and secure entry', () => {
  assert.strictEqual(checkAccountCenter({ ...own, action: 'change_password' }).reason,
    'password_change_requires_reauth');
  assert.strictEqual(checkAccountCenter({ ...own, action: 'change_password',
    reauthenticated: true }).reason, 'password_via_secure_entry_only');
  const r = checkAccountCenter({ ...own, action: 'change_password',
    reauthenticated: true, secureEntry: true });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.intentOnly, true);
});
t('password values never accepted', () => {
  const r = checkAccountCenter({ ...own, action: 'change_password',
    reauthenticated: true, secureEntry: true, newPassword: 'x' });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.strictEqual(JSON.stringify(r).includes('"x"'), false);
});
t('link account ownership and conflict', () => {
  assert.strictEqual(checkAccountCenter({ ...own, action: 'link_account',
    provider: 'google' }).reason, 'link_requires_ownership_proof');
  assert.strictEqual(checkAccountCenter({ ...own, action: 'link_account',
    provider: 'google', ownershipVerified: true,
    linkedToOtherUser: true }).ok, false);
  assert.strictEqual(checkAccountCenter({ ...own, action: 'link_account',
    provider: 'wechat', ownershipVerified: true }).reason,
    'provider_not_supported');
  const r = checkAccountCenter({ ...own, action: 'link_account',
    provider: 'google', ownershipVerified: true, linkedProviders: [] });
  assert.strictEqual(r.ok, true);
});
t('link idempotent', () => {
  const r = checkAccountCenter({ ...own, action: 'link_account',
    provider: 'github', ownershipVerified: true, linkedProviders: ['github'] });
  assert.strictEqual(r.alreadyLinked, true);
});
t('unlink keeps a login method', () => {
  assert.strictEqual(checkAccountCenter({ ...own, action: 'unlink_account',
    provider: 'google', linkedProviders: ['google'],
    hasPassword: false }).reason, 'cannot_unlink_last_login_method');
  const r = checkAccountCenter({ ...own, action: 'unlink_account',
    provider: 'google', linkedProviders: ['google'], hasPassword: true });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.remainingLoginMethods, 1);
  assert.strictEqual(checkAccountCenter({ ...own, action: 'unlink_account',
    provider: 'apple', linkedProviders: ['google'] }).reason,
    'provider_not_linked');
});
t('api key single home redirect', () => {
  const r = checkAccountCenter({ ...own, action: 'manage_api_key' });
  assert.strictEqual(r.apiKeyHome, 'my_brain');
  assert.strictEqual(r.redirectTo, 'my_brain');
  const r2 = checkAccountCenter({ ...own, action: 'manage_api_key',
    policy: { apiKeyHome: 'personal_center' } });
  assert.strictEqual(r2.ok, true); assert.strictEqual(r2.keyValueAccepted, false);
});
t('policy rejects drift', () => {
  for (const p of [{ storageOutsideCenter: true },
    { adminCanViewCenter: true }, { apiKeyInBothPlaces: true },
    { unlinkLastLoginMethod: true }, { price: 9 }]) {
    assert.strictEqual(validateAccountCenterPolicy(p).ok, false);
  }
  assert.strictEqual(validateAccountCenterPolicy({}).ok, true);
});
t('payment and unknown action rejected', () => {
  assert.strictEqual(checkAccountCenter({ ...own, amount: 1 }).ok, false);
  assert.strictEqual(checkAccountCenter({ ...own, action: 'buy' }).reason,
    'unknown_action');
});
console.log(n + ' tests passed');
