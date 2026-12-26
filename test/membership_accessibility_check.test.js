'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAccessibilityPolicy, checkAccessibility } =
  require('../scripts/membership_accessibility_check.js');

const base = () => ({
  preferences: [
    { feature: 'reduced_motion', enabled: true },
    { feature: 'high_contrast', enabled: true },
    { feature: 'captions', enabled: false },
  ],
  fontScalePct: 150,
});

test('enabled preferences apply, reduced motion stops animation', () => {
  const r = checkAccessibility(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'preferences_applied');
  assert.equal(r.enabledCount, 2);
  assert.equal(r.animationAllowed, false);
  assert.equal(r.particleEffectsAllowed, false);
  assert.equal(r.brainRotationAllowed, false);
  assert.equal(r.fontScalePct, 150);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.accessibilityDelivered, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});

test('defaults when nothing enabled, animation allowed', () => {
  const r = checkAccessibility({ preferences: [] });
  assert.equal(r.decision, 'default_preferences');
  assert.equal(r.animationAllowed, true);
  assert.equal(r.fontScalePct, 100);
  assert.equal(r.charge, 0);
});

test('policy rejects paywall, color-only, forced motion, silent reset', () => {
  for (const p of [
    { paywallForAccessibility: true },
    { colorOnlyStatus: true },
    { forceMotionWhenReduced: true },
    { silentResetPreferences: true },
    { adminSimplifiedPath: true },
    { sellAccessibilityData: true },
  ]) {
    assert.equal(validateAccessibilityPolicy(p).ok, false);
    assert.equal(checkAccessibility(
      { policy: p, preferences: [] }).ok, false);
  }
});

test('font scale over draft max stops, never silently clamps', () => {
  const i = base();
  i.fontScalePct = 250;
  const r = checkAccessibility(i);
  assert.equal(r.ok, false);
  assert.equal(r.reason,
    'font_scale_out_of_range_no_silent_clamp');
  assert.equal(r.maxFontScalePct, 200);
  const host = checkAccessibility({
    policy: { maxFontScalePct: 150 },
    preferences: [], fontScalePct: 150 });
  assert.equal(host.ok, true);
  assert.equal(host.maxFontScaleIsDraft, false);
  assert.equal(validateAccessibilityPolicy(
    { maxFontScalePct: 300 }).ok, false);
});

test('unknown or duplicate feature stops', () => {
  assert.equal(checkAccessibility({ preferences: [
    { feature: 'telepathy', enabled: true }] }).ok, false);
  assert.equal(checkAccessibility({ preferences: [
    { feature: 'captions', enabled: true },
    { feature: 'captions', enabled: false }] }).ok, false);
  assert.equal(checkAccessibility({ preferences: [
    { feature: 'captions', enabled: 'yes' }] }).ok, false);
});

test('declared enabled count mismatch stops with derived', () => {
  const i = base();
  i.declaredEnabledCount = 3;
  const r = checkAccessibility(i);
  assert.equal(r.ok, false);
  assert.equal(r.derived, 2);
});

test('video without captions and icon controls without labels gap', () => {
  const r = checkAccessibility({
    preferences: [], hasVideoContent: true,
    hasIconOnlyControls: true });
  assert.equal(r.decision, 'preferences_saved_with_gaps');
  assert.deepEqual(r.gaps, [
    'captions_missing_for_video',
    'screen_reader_labels_missing_for_icon_controls',
  ]);
  const ok = checkAccessibility({
    preferences: [
      { feature: 'captions', enabled: true },
      { feature: 'screen_reader_labels', enabled: true },
    ],
    hasVideoContent: true, hasIconOnlyControls: true });
  assert.equal(ok.decision, 'preferences_applied');
  assert.deepEqual(ok.gaps, []);
});

test('venue only personal center or settings, never market', () => {
  assert.equal(checkAccessibility(
    { preferences: [], venue: 'dev_market' }).ok, false);
  assert.equal(checkAccessibility(
    { preferences: [], venue: 'personal_center' }).ok, true);
});

test('status always needs label beyond color', () => {
  const r = checkAccessibility(base());
  assert.equal(r.statusNeedsLabel, true);
});

test('forbidden credential field rejected by name only', () => {
  const r = checkAccessibility({
    preferences: [], nested: { apiKey: 'x' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});

test('preferences array required', () => {
  assert.equal(checkAccessibility({}).ok, false);
});

test('free tier same rules, no charge ever', () => {
  const r = checkAccessibility({ ...base(), tier: 'free' });
  assert.equal(r.ok, true);
  assert.equal(r.charge, 0);
});
