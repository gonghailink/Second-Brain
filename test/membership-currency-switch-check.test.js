'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkCurrencySwitch, validateCurrencySwitchPolicy }
  = require('../src/lib/membership_currency_switch_check.js');

const base = { userId: 'u1', switchId: 's1', tier: 'entry',
  currentSource: 'paid', fromCurrency: 'USD', toCurrency: 'EUR',
  supportedCurrencies: ['USD', 'EUR', 'GBP'],
  paymentMethodSupportsCurrency: true,
  now: '2026-12-25T00:00:00Z',
  currentPeriodEndsAt: '2027-01-15T00:00:00Z',
  effectiveAt: '2027-01-15T00:00:00Z', pendingSwitch: null,
  currentChargeCents: 1500, rateMicro: 920000, rateSource: 'host-fx',
  rateAsOf: '2026-12-24T12:00:00Z', markupBps: 0,
  declaredNewChargeCents: 1380, consentToNewCurrency: true,
  consentAt: '2026-12-25T00:00:00Z', disclosedNewChargeCents: 1380 };

test('schedules switch at renewal point, derived amount recomputed', () => {
  const r = checkCurrencySwitch(base);
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'currency_switch_scheduled');
  assert.equal(r.newChargeCents, 1380);
  assert.equal(r.currentPeriodUnchanged, true);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.charge, 0); assert.equal(r.destination, 'shop');
});
test('mid-cycle switch refused, current period never recalculated', () => {
  const r = checkCurrencySwitch({ ...base,
    effectiveAt: '2027-01-01T00:00:00Z' });
  assert.equal(r.ok, false); assert.equal(r.reason, 'currency_switch_renewal_only');
});
test('markup within cap derived, above cap refused not truncated', () => {
  const ok = checkCurrencySwitch({ ...base, markupBps: 100,
    declaredNewChargeCents: 1394, disclosedNewChargeCents: 1394 });
  assert.equal(ok.ok, true); assert.equal(ok.newChargeCents, 1394);
  const bad = checkCurrencySwitch({ ...base, markupBps: 301 });
  assert.equal(bad.ok, false); assert.equal(bad.reason, 'markup_out_of_bounds');
});
test('stale or future rate fail-closed', () => {
  assert.equal(checkCurrencySwitch({ ...base,
    rateAsOf: '2026-12-20T00:00:00Z' }).reason, 'stale_rate');
  assert.equal(checkCurrencySwitch({ ...base,
    rateAsOf: '2026-12-26T00:00:00Z' }).reason, 'rate_from_future');
  assert.equal(checkCurrencySwitch({ ...base,
    rateSource: '' }).reason, 'rate_source_required');
});
test('declared or disclosed amount mismatch refused with derived value', () => {
  const r = checkCurrencySwitch({ ...base, declaredNewChargeCents: 1300 });
  assert.equal(r.reason, 'declared_charge_mismatch');
  assert.equal(r.derivedNewChargeCents, 1380);
  assert.equal(checkCurrencySwitch({ ...base,
    disclosedNewChargeCents: 1300 }).reason, 'disclosed_charge_mismatch');
});
test('consent to new currency and amount required', () => {
  assert.equal(checkCurrencySwitch({ ...base,
    consentToNewCurrency: false }).reason, 'consent_required');
  assert.equal(checkCurrencySwitch({ ...base,
    consentAt: '2026-12-26T00:00:00Z' }).reason, 'consent_at_invalid');
});
test('unsupported currency or unverified payment method refused', () => {
  assert.equal(checkCurrencySwitch({ ...base, toCurrency: 'JPY' }).reason,
    'currency_not_supported');
  assert.equal(checkCurrencySwitch({ ...base,
    supportedCurrencies: undefined }).reason,
    'supported_currencies_unknown_refused');
  assert.equal(checkCurrencySwitch({ ...base,
    paymentMethodSupportsCurrency: undefined }).reason,
    'payment_method_currency_unverified');
});
test('same currency, free tier, admin, non-paid source refused', () => {
  assert.equal(checkCurrencySwitch({ ...base, toCurrency: 'USD' }).reason,
    'same_currency');
  assert.equal(checkCurrencySwitch({ ...base, tier: 'free' }).reason,
    'free_tier_no_billing_currency');
  assert.equal(checkCurrencySwitch({ ...base, isAdmin: true }).reason,
    'admin_superset_not_applicable');
  for (const s of ['trial', 'gift', 'admin_grant']) {
    assert.equal(checkCurrencySwitch({ ...base, currentSource: s }).reason,
      'only_paid_period_has_billing_currency');
  }
});
test('pending switch blocks second, same switchId idempotent', () => {
  assert.equal(checkCurrencySwitch({ ...base,
    pendingSwitch: { switchId: 'other' } }).reason, 'pending_switch_exists');
  const r = checkCurrencySwitch({ ...base,
    pendingSwitch: { switchId: 's1' } });
  assert.equal(r.ok, true); assert.equal(r.duplicate, true);
  assert.equal(r.decision, 'already_scheduled');
});
test('policy cannot allow mid-cycle, hidden markup, stale rate, markup>3%', () => {
  const r = validateCurrencySwitchPolicy({ allowMidCycle: true,
    allowHiddenMarkup: true, allowStaleRate: true, maxMarkupBps: 500 });
  assert.equal(r.ok, false);
  assert.ok(r.errors.includes('currency_switch_renewal_only'));
  assert.ok(r.errors.includes('markup_must_be_disclosed'));
  assert.ok(r.errors.includes('stale_rate_never_usable'));
  assert.ok(r.errors.includes('max_markup_bps_out_of_bounds'));
  assert.equal(checkCurrencySwitch({ ...base,
    policy: { maxMarkupBps: 500 } }).reason, 'invalid_policy');
});
test('credential fields rejected by name only, never echoed', () => {
  const r = checkCurrencySwitch({ ...base, nested: { cardNumber: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'cardNumber');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
test('timestamps must carry timezone and effective must be future', () => {
  assert.equal(checkCurrencySwitch({ ...base,
    now: '2026-12-25' }).reason, 'timestamps_required_with_timezone');
  assert.equal(checkCurrencySwitch({ ...base,
    now: '2027-02-01T00:00:00Z',
    rateAsOf: '2027-01-31T12:00:00Z',
    consentAt: '2027-02-01T00:00:00Z' }).reason,
  'effective_at_not_in_future');
});
