'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { validateThemePolicy, checkTheme, contrastRatio } =
  require('../scripts/membership_theme_check.js');
const base = { venue: 'settings', tier: 'free',
  ownerId: 'u1', requesterId: 'u1' };
test('basic modes free all tiers incl admin, default system', () => {
  for (const tier of
    ['free', 'entry', 'medium', 'advanced', 'admin'])
    for (const mode of ['light', 'dark', 'system']) {
      const r = checkTheme({ ...base, tier, mode });
      assert.strictEqual(r.ok, true, tier + mode);
      assert.strictEqual(r.charge, 0);
    }
  const d = checkTheme(base);
  assert.strictEqual(d.mode, 'system');
  assert.strictEqual(d.modeSource, 'device');
  assert.strictEqual(d.scheduledSwitch, false);
  assert.strictEqual(checkTheme(
    { ...base, mode: 'neon' }).ok, false);
});
test('decorative skin draft gate entry, preference retained', () => {
  const free = checkTheme({ ...base, skin: 'crystal' });
  assert.strictEqual(free.ok, true);
  assert.strictEqual(free.skinEntitled, false);
  assert.strictEqual(free.effectiveSkin, 'default');
  assert.strictEqual(free.preferredSkin, 'crystal');
  assert.strictEqual(free.skinPreferenceRetained, true);
  assert.strictEqual(free.skinGateIsDraft, true);
  for (const tier of ['entry', 'medium', 'advanced', 'admin']) {
    const r = checkTheme({ ...base, tier, skin: 'holo' });
    assert.strictEqual(r.effectiveSkin, 'holo', tier);
  }
  assert.strictEqual(checkTheme(
    { ...base, skin: 'unknown' }).ok, false);
  // 宿主可配置门槛（草案）
  const cfg = checkTheme({ ...base, skin: 'crystal',
    policy: { skinMinTier: 'free' } });
  assert.strictEqual(cfg.effectiveSkin, 'crystal');
});
test('high contrast free, overrides skin, never color-only', () => {
  const r = checkTheme({ ...base, tier: 'advanced',
    skin: 'starfield', highContrast: true });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.effectiveSkin, 'default');
  assert.strictEqual(r.preferredSkin, 'starfield');
  assert.strictEqual(r.colorOnlyMeaning, false);
  assert.strictEqual(checkTheme(
    { ...base, highContrast: 'yes' }).ok, false);
});
test('contrast ratio derived recomputed, mismatch stopped', () => {
  assert.strictEqual(contrastRatio('#000000', '#ffffff'), 21);
  assert.strictEqual(contrastRatio('#ffffff', '#ffffff'), 1);
  assert.strictEqual(contrastRatio('red', '#ffffff'), null);
  const ok = checkTheme({ ...base, accent: '#000000',
    background: '#ffffff', declaredContrastRatio: 21 });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.derived.meetsMinContrast, true);
  const bad = checkTheme({ ...base, accent: '#000000',
    background: '#ffffff', declaredContrastRatio: 9 });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.derived.contrastRatio, 21);
  const low = checkTheme({ ...base, accent: '#eeeeee',
    background: '#ffffff' });
  assert.strictEqual(low.ok, false);
  assert.strictEqual(low.minContrastRatio, 4.5);
  assert.strictEqual(checkTheme({ ...base,
    accent: '#000000' }).ok, false);
});
test('scheduled switch explicit only, owner/venue/tier gates', () => {
  assert.strictEqual(checkTheme(
    { ...base, scheduledSwitch: true }).scheduledSwitch, true);
  assert.strictEqual(checkTheme(
    { ...base, scheduledSwitch: 'auto' }).ok, false);
  assert.strictEqual(checkTheme(
    { ...base, requesterId: 'other' }).ok, false);
  assert.strictEqual(checkTheme(
    { ...base, venue: 'market' }).ok, false);
  assert.strictEqual(checkTheme(
    { ...base, tier: 'vip' }).ok, false);
});
test('policy iron rules and honest constants', () => {
  for (const p of [{ paywallForBasicTheme: true },
    { sellThemeData: true },
    { themeFingerprintTracking: true },
    { adSkin: true },
    { silentResetPreference: true },
    { guessModeByIpOrTimezone: true },
    { overrideAccessibility: true }])
    assert.strictEqual(validateThemePolicy(p).ok,
      false, JSON.stringify(p));
  assert.strictEqual(validateThemePolicy({}).ok, true);
  assert.strictEqual(validateThemePolicy(
    { skins: ['crystal'] }).ok, false);
  assert.strictEqual(validateThemePolicy(
    { skins: ['default', 'default'] }).ok, false);
  assert.strictEqual(validateThemePolicy(
    { minContrastRatio: 2 }).ok, false);
  const bad = checkTheme({ ...base, token: 'x' });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.field, 'token');
  const ok = checkTheme(base);
  assert.strictEqual(ok.price, null);
  assert.strictEqual(ok.sellable, 0);
  assert.strictEqual(ok.themeDelivered, false);
  assert.strictEqual(ok.matrixSocial, 'OFF_RESERVED');
  assert.strictEqual(ok.configIsDraft, true);
});
