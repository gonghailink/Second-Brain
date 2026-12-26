'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { validateLanguagePolicy, checkLanguage } =
  require('../scripts/membership_language_check.js');
const base = { venue: 'settings', tier: 'free',
  ownerId: 'u1', requesterId: 'u1' };
test('default english free tier, no ip guessing', () => {
  const r = checkLanguage({ ...base, ipCountry: 'JP' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.uiLanguage, 'en');
  assert.strictEqual(r.isDefault, true);
  assert.strictEqual(r.direction, 'ltr');
  assert.strictEqual(r.charge, 0);
});
test('chosen language all tiers incl admin same path', () => {
  for (const tier of
    ['free', 'entry', 'medium', 'advanced', 'admin']) {
    const r = checkLanguage(
      { ...base, tier, chosenLanguage: 'ja' });
    assert.strictEqual(r.ok, true, tier);
    assert.strictEqual(r.uiLanguage, 'ja');
    assert.strictEqual(r.isDefault, false);
  }
});
test('rtl derived from language not self reported', () => {
  assert.strictEqual(checkLanguage(
    { ...base, chosenLanguage: 'ar' }).direction, 'rtl');
  assert.strictEqual(checkLanguage(
    { ...base, chosenLanguage: 'he' }).direction, 'rtl');
  assert.strictEqual(checkLanguage(
    { ...base, chosenLanguage: 'de' }).direction, 'ltr');
});
test('unsupported or invalid tag stopped honestly', () => {
  assert.strictEqual(checkLanguage(
    { ...base, chosenLanguage: 'xx' }).ok, false);
  assert.strictEqual(checkLanguage(
    { ...base, chosenLanguage: 'ENGLISH' }).ok, false);
  const r = checkLanguage({ ...base, chosenLanguage: 'xx' });
  assert.ok(r.supportedCount > 0);
});
test('missing translation gaps named, fallback en', () => {
  const r = checkLanguage({ ...base, chosenLanguage: 'ko',
    surfaces: [
      { id: 'home', translatedLanguages: ['en', 'ko'] },
      { id: 'shop', translatedLanguages: ['en'] },
      { id: 'brain', translatedLanguages: ['en', 'ja'] },
    ] });
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.gapIds, ['shop', 'brain']);
  assert.deepStrictEqual(
    [r.derived.translated, r.derived.gaps], [1, 2]);
  assert.strictEqual(r.fallbackLanguage, 'en');
});
test('english ui never has gaps', () => {
  const r = checkLanguage({ ...base, surfaces: [
    { id: 'home', translatedLanguages: [] }] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.derived.gaps, 0);
});
test('declared counts mismatch stopped with derived', () => {
  const r = checkLanguage({ ...base, chosenLanguage: 'fr',
    declaredGaps: 9,
    surfaces: [{ id: 'home', translatedLanguages: ['en'] }] });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.derived.gaps, 1);
});
test('three languages separate, original preserved', () => {
  const r = checkLanguage({ ...base, chosenLanguage: 'de',
    contentLanguage: 'zh-CN', sourceLanguage: 'ja' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.uiLanguage, 'de');
  assert.strictEqual(r.contentLanguage, 'zh-CN');
  assert.strictEqual(r.sourceLanguage, 'ja');
  assert.strictEqual(r.originalPreserved, true);
  assert.strictEqual(checkLanguage(
    { ...base, sourceLanguage: 'Japanese' }).ok, false);
});
test('owner only, venue and tier gates', () => {
  assert.strictEqual(checkLanguage(
    { ...base, requesterId: 'other' }).ok, false);
  assert.strictEqual(checkLanguage(
    { ...base, venue: 'market' }).ok, false);
  assert.strictEqual(checkLanguage(
    { ...base, tier: 'vip' }).ok, false);
});
test('policy iron rules and supported list draft', () => {
  for (const p of [{ paywallForLanguage: true },
    { forceByIpCountry: true },
    { silentResetPreference: true },
    { translationReplacesOriginal: true },
    { inferContentLanguageFromUi: true },
    { hideMissingTranslation: true },
    { sellLanguageData: true },
    { supportedLanguages: ['ja', 'ko'] },
    { supportedLanguages: ['en', 'en'] },
    { supportedLanguages: [] }])
    assert.strictEqual(validateLanguagePolicy(p).ok,
      false, JSON.stringify(p));
  const d = validateLanguagePolicy({});
  assert.strictEqual(d.defaultLanguage, 'en');
  assert.ok(d.supported.includes('en'));
  assert.strictEqual(d.supportedIsDraft, true);
  assert.strictEqual(validateLanguagePolicy(
    { supportedLanguages: ['en', 'th'] }).ok, true);
});
test('host supported list governs chosen', () => {
  const policy = { supportedLanguages: ['en', 'th'] };
  assert.strictEqual(checkLanguage(
    { ...base, policy, chosenLanguage: 'th' }).ok, true);
  assert.strictEqual(checkLanguage(
    { ...base, policy, chosenLanguage: 'ja' }).ok, false);
});
test('surface validation and honest constants', () => {
  for (const surfaces of [
    [{ id: 'a', translatedLanguages: ['en'] },
     { id: 'a', translatedLanguages: ['en'] }],
    [{ id: 'a', translatedLanguages: ['EN'] }],
    [{ translatedLanguages: ['en'] }],
  ]) assert.strictEqual(
    checkLanguage({ ...base, surfaces }).ok, false);
  const r = checkLanguage(base);
  assert.strictEqual(r.price, null);
  assert.strictEqual(r.sellable, 0);
  assert.strictEqual(r.languageDelivered, false);
  assert.strictEqual(r.matrixSocial, 'OFF_RESERVED');
});
