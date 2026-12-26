'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkIntervalSwitch, validateIntervalPolicy,
  derivePeriodAmountCents, INTERVAL_MONTHS }
  = require('../src/lib/billing_interval_switch_check.js');
const base = { tier: 'medium', fromMonths: 1, toMonths: 12,
  source: 'paid', consentToNewTerms: true, monthlyPriceCents: 3500 };
test('lengthen defaults next cycle, switches unchanged, annual derived', () => {
  const r = checkIntervalSwitch(base);
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'switch_scheduled_next_cycle');
  assert.equal(r.effective, 'next_cycle');
  assert.equal(r.switchesUnchanged, true);
  assert.equal(r.currentPeriodUnchanged, true);
  assert.equal(r.expiryShortened, false);
  assert.equal(r.periodAmountCents, 35000); // 3500*12*10/12
  assert.equal(r.cancellableBeforeEffective, true);
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.switched, false);
});
test('shorten scheduled only, never mid-cycle, no cash refund', () => {
  const r = checkIntervalSwitch({ ...base, fromMonths: 12, toMonths: 1 });
  assert.equal(r.ok, true); assert.equal(r.effective, 'next_cycle');
  assert.equal(r.cashRefundCents, 0);
  assert.equal(r.periodAmountCents, 3500);
  assert.equal(checkIntervalSwitch({ ...base, fromMonths: 12, toMonths: 1,
    effective: 'immediate' }).reason, 'shorten_never_mid_cycle');
  assert.equal(validateIntervalPolicy({ shortenMidCycle: true }).ok, false);
  assert.equal(validateIntervalPolicy({ refundOnShorten: true }).ok, false);
});
test('immediate lengthen needs policy, payment, order, credit', () => {
  assert.equal(checkIntervalSwitch({ ...base, effective: 'immediate' })
    .reason, 'immediate_lengthen_not_allowed_by_policy');
  const pol = { allowImmediateLengthen: true };
  assert.equal(checkIntervalSwitch({ ...base, effective: 'immediate',
    policy: pol }).reason,
    'immediate_lengthen_needs_payment_confirmed_and_order');
  assert.equal(checkIntervalSwitch({ ...base, effective: 'immediate',
    policy: pol, paymentConfirmed: true, orderId: 'o1' }).reason,
    'remaining_days_required_for_credit');
  const r = checkIntervalSwitch({ ...base, effective: 'immediate',
    policy: pol, paymentConfirmed: true, orderId: 'o1', remainingDays: 20 });
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'switch_allowed_immediate');
  assert.equal(r.remainingPeriodCredited, true);
  assert.equal(r.doubleCharge, false);
});
test('reconsent required, silent switch policy refused', () => {
  assert.equal(checkIntervalSwitch({ ...base, consentToNewTerms: false })
    .reason, 'reconsent_to_new_amount_and_period_required');
  assert.equal(validateIntervalPolicy({ silentSwitch: true }).ok, false);
  assert.equal(validateIntervalPolicy({ stackPending: true }).ok, false);
});
test('pending switch blocks second, cancel/pause block', () => {
  assert.equal(checkIntervalSwitch({ ...base, pendingSwitchMonths: 6 })
    .reason, 'pending_switch_exists_cancel_first');
  assert.equal(checkIntervalSwitch({ ...base, cancelScheduled: true })
    .reason, 'cancel_scheduled_switch_blocked');
  assert.equal(checkIntervalSwitch({ ...base, paused: true }).reason,
    'paused_switch_blocked');
});
test('free, admin, same interval, unknown interval refused', () => {
  assert.equal(checkIntervalSwitch({ ...base, tier: 'free' }).reason,
    'free_tier_has_no_billing_interval');
  assert.equal(checkIntervalSwitch({ ...base, isAdmin: true }).reason,
    'admin_superset_no_purchase_action');
  assert.equal(checkIntervalSwitch({ ...base, toMonths: 1 }).reason,
    'same_interval_no_op');
  assert.equal(checkIntervalSwitch({ ...base, toMonths: 2 }).reason,
    'unknown_interval');
  assert.deepEqual([...INTERVAL_MONTHS], [1, 3, 6, 12]);
});
test('non-paid sources cannot switch, paid must be proven', () => {
  for (const s of ['trial', 'gift', 'admin_grant'])
    assert.equal(checkIntervalSwitch({ ...base, source: s }).reason,
      'non_paid_period_cannot_switch');
  assert.equal(checkIntervalSwitch({ ...base, source: undefined }).reason,
    'paid_source_must_be_proven');
});
test('amount derived, declared mismatch and factor bounds', () => {
  assert.equal(derivePeriodAmountCents(1500, 3, 10 / 12), 4500);
  assert.equal(derivePeriodAmountCents(1500, 12, 0.75), 13500);
  assert.equal(checkIntervalSwitch({ ...base,
    declaredPeriodAmountCents: 42000 }).reason, 'declared_amount_mismatch');
  assert.equal(checkIntervalSwitch({ ...base,
    declaredPeriodAmountCents: 35000 }).ok, true);
  assert.equal(validateIntervalPolicy({ annualFactor: 0.4 }).ok, false);
  assert.equal(validateIntervalPolicy({ annualFactor: 1.1 }).ok, false);
  assert.equal(checkIntervalSwitch({ ...base, monthlyPriceCents: 0 }).reason,
    'monthly_price_cents_required_from_host');
});
test('credential fields rejected without echo', () => {
  const r = checkIntervalSwitch({ ...base, nested: { apiKey: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'apiKey');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
