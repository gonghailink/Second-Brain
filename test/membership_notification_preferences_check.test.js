'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateNotificationPolicy,
  checkNotificationPreferences } =
  require('../scripts/membership_notification_preferences_check.js');

const essential = () => ([
  { category: 'billing', channels: ['in_app', 'email'] },
  { category: 'security', channels: ['in_app', 'push'] },
  { category: 'membership_expiry', channels: ['email'] },
  { category: 'legal', channels: ['in_app'] },
]);
const base = () => ({ preferences: [
  ...essential(),
  { category: 'product_updates', channels: ['in_app'] },
  { category: 'marketing', channels: [] },
] });

test('essential kept, marketing off by default, honest flags', () => {
  const r = checkNotificationPreferences(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'preferences_saved');
  assert.equal(r.enabledCount, 5);
  assert.equal(r.essentialCount, 4);
  assert.equal(r.marketingEnabled, false);
  assert.equal(r.essentialSilenced, false);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.notificationDelivered, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});

test('essential category cannot be fully disabled', () => {
  const input = base();
  input.preferences[1].channels = [];
  const r = checkNotificationPreferences(input);
  assert.equal(r.ok, false);
  assert.equal(r.reason,
    'essential_category_needs_a_channel');
});

test('missing essential category stops', () => {
  const r = checkNotificationPreferences(
    { preferences: essential().slice(0, 3) });
  assert.equal(r.reason, 'essential_category_missing');
});

test('marketing requires explicit opt-in', () => {
  const input = base();
  input.preferences[5].channels = ['email'];
  const r = checkNotificationPreferences(input);
  assert.equal(r.reason, 'marketing_requires_explicit_opt_in');
  input.preferences[5].explicitOptIn = true;
  const ok = checkNotificationPreferences(input);
  assert.equal(ok.ok, true);
  assert.equal(ok.marketingEnabled, true);
  assert.equal(ok.marketingWeeklyCap, 2);
  assert.equal(ok.marketingCapIsDraft, true);
});

test('quiet hours suppress optional, never essential', () => {
  const r = checkNotificationPreferences(
    { ...base(), currentHour: 23 });
  assert.equal(r.decision,
    'quiet_hours_optional_suppressed_essential_kept');
  assert.deepEqual(r.suppressedNow, ['product_updates']);
  assert.equal(r.essentialSilenced, false);
  const day = checkNotificationPreferences(
    { ...base(), currentHour: 12 });
  assert.equal(day.decision, 'preferences_saved');
  assert.deepEqual(day.suppressedNow, []);
});

test('policy rejects dark patterns and paywall', () => {
  const p = validateNotificationPolicy({
    essentialOptOut: true, marketingDefaultOn: true,
    bundledConsent: true, darkPatternUnsubscribe: true,
    quietHoursBlockEssential: true,
    paywallForPreferences: true, sellNotificationData: true,
  });
  assert.equal(p.ok, false);
  assert.equal(p.errors.length, 7);
});

test('host quiet hours and cap configurable within bounds', () => {
  const r = checkNotificationPreferences({ ...base(),
    policy: { quietStart: 0, quietEnd: 6,
      marketingWeeklyCap: 0 }, currentHour: 3 });
  assert.equal(r.ok, true);
  assert.equal(r.quietHoursIsDraft, false);
  assert.equal(r.marketingWeeklyCap, 0);
  const bad = validateNotificationPolicy(
    { quietStart: 8, quietEnd: 8, marketingWeeklyCap: 8 });
  assert.equal(bad.ok, false);
});

test('declared enabled count derived, mismatch stops', () => {
  const r = checkNotificationPreferences(
    { ...base(), declaredEnabledCount: 6 });
  assert.equal(r.reason, 'declared_enabled_mismatch');
  assert.equal(r.derived, 5);
});

test('matrix social never a notification category', () => {
  const input = base();
  input.preferences.push(
    { category: 'matrix_social', channels: ['push'] });
  const r = checkNotificationPreferences(input);
  assert.equal(r.reason,
    'matrix_social_off_reserved_never_notified');
});

test('unknown and duplicate category or channel stops', () => {
  const a = base();
  a.preferences.push({ category: 'ads', channels: ['email'] });
  assert.equal(checkNotificationPreferences(a).reason,
    'unknown_category');
  const b = base();
  b.preferences.push({ category: 'billing',
    channels: ['email'] });
  assert.equal(checkNotificationPreferences(b).reason,
    'duplicate_category');
  const c = base();
  c.preferences[0].channels = ['email', 'email'];
  assert.equal(checkNotificationPreferences(c).reason,
    'duplicate_channel');
  const d = base();
  d.preferences[0].channels = ['fax'];
  assert.equal(checkNotificationPreferences(d).reason,
    'unknown_channel');
});

test('venue personal center or settings, never market', () => {
  const r = checkNotificationPreferences(
    { ...base(), venue: 'dev_market' });
  assert.equal(r.reason,
    'preferences_entry_personal_center_or_settings');
});

test('contact and credential fields rejected, name only', () => {
  const r = checkNotificationPreferences({ ...base(),
    nested: { pushToken: 'x' } });
  assert.equal(r.reason, 'forbidden_field_present');
  assert.equal(r.field, 'pushToken');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
