'use strict';
const assert = require('node:assert');
const { validateCurrencyPolicy, checkCurrencyDisplay } =
  require('../src/lib/currency_display_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const base = (over = {}) => checkCurrencyDisplay({
  tier: 'entry', usdAmountCents: 1500, displayCurrency: 'EUR',
  fxRate: 0.92, rateSource: 'host-feed', approximateLabel: true,
  rateAsOf: '2026-12-24T20:00:00+08:00',
  now: '2026-12-24T23:00:00+08:00', ...over });

t('policy clean defaults', () => {
  const r = validateCurrencyPolicy({});
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.settlementCurrency, 'USD');
});
t('policy rejects non-usd/hide/roundup/market/price', () => {
  const r = validateCurrencyPolicy({ settlementCurrency: 'EUR',
    hideApproximateLabel: true, hideMarkup: true,
    alwaysRoundUp: true, displayAtMarket: true, price: 15 });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.errors.length, 6);
});
t('policy bounds', () => {
  assert.strictEqual(validateCurrencyPolicy(
    { maxRateAgeHours: 0 }).ok, false);
  assert.strictEqual(validateCurrencyPolicy(
    { maxMarkupPct: 99 }).ok, false);
});
t('eur display derived', () => {
  const r = base();
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.displayAmount, 13.8);
  assert.strictEqual(r.approximate, true);
  assert.strictEqual(r.charge, 0); assert.strictEqual(r.price, null);
});
t('declared mismatch rejected', () =>
  assert.strictEqual(base({ declaredDisplayAmount: 13.81 }).ok, false));
t('declared match ok', () =>
  assert.strictEqual(base({ declaredDisplayAmount: 13.8 }).ok, true));
t('jpy zero decimal rounds integer', () => {
  const r = base({ displayCurrency: 'JPY', fxRate: 155.5 });
  assert.strictEqual(r.displayAmount, 2333);
});
t('usd identity no approx needed', () => {
  const r = base({ displayCurrency: 'USD', fxRate: 1,
    approximateLabel: false });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.displayAmount, 15);
  assert.strictEqual(r.approximate, false);
});
t('usd rate not one rejected', () =>
  assert.strictEqual(base({ displayCurrency: 'USD', fxRate: 0.9 }).ok,
    false));
t('free zero ok, free nonzero rejected', () => {
  assert.strictEqual(base({ tier: 'free', usdAmountCents: 0 }).ok, true);
  assert.strictEqual(base({ tier: 'free' }).ok, false);
});
t('paid zero rejected', () =>
  assert.strictEqual(base({ usdAmountCents: 0 }).ok, false));
t('approx label required', () =>
  assert.strictEqual(base({ approximateLabel: false }).reason,
    'approx_label_required'));
t('charge in display currency rejected', () =>
  assert.strictEqual(base({ chargeInDisplayCurrency: true }).ok, false));
t('stale rate rejected, fresh within config ok', () => {
  assert.strictEqual(base({
    rateAsOf: '2026-12-20T20:00:00+08:00' }).reason, 'stale_rate');
  assert.strictEqual(base({
    rateAsOf: '2026-12-20T20:00:00+08:00',
    policy: { maxRateAgeHours: 200 } }).ok, true);
});
t('future rate and missing source rejected', () => {
  assert.strictEqual(base({
    rateAsOf: '2026-12-25T20:00:00+08:00' }).ok, false);
  assert.strictEqual(base({ rateSource: '' }).ok, false);
});
t('markup disclosed within cap derived', () => {
  const r = base({ markupPct: 2, markupDisclosed: true });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.displayAmount, 14.08);
});
t('markup undisclosed / over cap rejected', () => {
  assert.strictEqual(base({ markupPct: 2 }).reason,
    'markup_must_disclose');
  assert.strictEqual(base({ markupPct: 9,
    markupDisclosed: true }).reason, 'markup_over_cap');
});
t('bad tier/currency/amount/rate', () => {
  assert.strictEqual(base({ tier: 'vip' }).ok, false);
  assert.strictEqual(base({ displayCurrency: 'eur' }).ok, false);
  assert.strictEqual(base({ usdAmountCents: 15.5 }).ok, false);
  assert.strictEqual(base({ fxRate: 0 }).ok, false);
});
t('credential field rejected no echo', () => {
  const r = base({ fxApiKey: 'x' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(JSON.stringify(r).includes('"x"'), false);
});
console.log(n + ' tests passed');
