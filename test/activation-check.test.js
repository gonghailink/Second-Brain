'use strict';
const assert = require('node:assert');
const { DEFAULT_QUOTAS, validateActivationPolicy,
  checkActivation, checkExpiry } = require('../src/lib/activation_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const base = { activationId: 'act-1', userId: 'u1', event: 'payment_confirmed',
  orderId: 'ord-1', startsAt: '2026-12-24T23:00:00+08:00',
  expiresAt: '2027-01-24T23:00:00+08:00' };
t('policy clean', () => assert.strictEqual(validateActivationPolicy({}).ok, true));
t('policy rejects manual/no-payment/delete/sellable', () => {
  const r = validateActivationPolicy({ manualPerFeatureActivation: true,
    activateWithoutPayment: true, expiryDeletesData: true, sellable: true });
  assert.strictEqual(r.errors.length, 4);
});
t('free opens on registration no charge', () => {
  const r = checkActivation({ activationId: 'a0', userId: 'u1', tier: 'free',
    event: 'registered', startsAt: base.startsAt });
  assert.strictEqual(r.decision, 'activated');
  assert.strictEqual(r.provisionalMonthly, 0);
  assert.strictEqual(r.quotas.storageMB, 4);
  assert.strictEqual(r.quotas.shop, false);
});
t('free with expiry rejected', () => assert.strictEqual(checkActivation({
  activationId: 'a0', userId: 'u1', tier: 'free', event: 'registered',
  startsAt: base.startsAt, expiresAt: base.expiresAt }).reason, 'free_tier_never_expires'));
t('entry 15 auto opens shop iot quotas', () => {
  const r = checkActivation({ ...base, tier: 'entry' });
  assert.strictEqual(r.decision, 'activated');
  assert.strictEqual(r.provisionalMonthly, 15);
  assert.strictEqual(r.price, null); assert.strictEqual(r.sellable, 0);
  assert.ok(r.opened.includes('virtual_shop'));
  assert.ok(r.opened.includes('iot_connect'));
  assert.deepStrictEqual([r.quotas.storageMB, r.quotas.charts, r.quotas.devices,
    r.quotas.showcaseWeight], [300, 4, 2, 1]);
  assert.strictEqual(r.manualSteps, 0);
});
t('medium 35 matrix reserved off quotas', () => {
  const r = checkActivation({ ...base, tier: 'medium', fromTier: 'entry' });
  assert.strictEqual(r.provisionalMonthly, 35);
  assert.ok(r.reservedStillOff.includes('matrix_social'));
  assert.deepStrictEqual([r.quotas.storageMB, r.quotas.groups, r.quotas.showcaseWeight],
    [1024, 1, 2]);
});
t('advanced 70 deep data quotas', () => {
  const r = checkActivation({ ...base, tier: 'advanced' });
  assert.strictEqual(r.provisionalMonthly, 70);
  assert.strictEqual(r.quotas.deepData, true);
  assert.deepStrictEqual([r.quotas.storageMB, r.quotas.devices, r.quotas.groups],
    [10240, 10, 10]);
});
t('paid without payment confirmed rejected', () => {
  for (const event of ['registered', 'payment_pending', 'payment_failed', undefined]) {
    assert.strictEqual(checkActivation({ ...base, tier: 'entry', event }).reason,
      'paid_tier_requires_payment_confirmed');
  }
});
t('paid without order id rejected', () => assert.strictEqual(
  checkActivation({ ...base, tier: 'entry', orderId: '' }).reason, 'order_id_required'));
t('expiry not after start rejected', () => assert.strictEqual(checkActivation({
  ...base, tier: 'entry', expiresAt: base.startsAt }).reason,
  'expires_at_must_be_after_starts_at'));
t('idempotent redelivery no double activation', () => {
  const r = checkActivation({ ...base, tier: 'entry',
    existingActivation: { activationId: 'act-1', userId: 'u1', tier: 'entry' } });
  assert.strictEqual(r.decision, 'already_active');
  assert.strictEqual(r.activated, false);
});
t('activation id conflict rejected', () => assert.strictEqual(checkActivation({
  ...base, tier: 'medium',
  existingActivation: { activationId: 'act-1', userId: 'u1', tier: 'entry' } }).reason,
  'activation_id_conflict'));
t('price configurable override not hardcoded', () => {
  const r = checkActivation({ ...base, tier: 'entry',
    priceOverrides: { monthly: { entry: 20 } } });
  assert.strictEqual(r.provisionalMonthly, 20);
  assert.strictEqual(DEFAULT_QUOTAS.entry.storageMB, 300);
});
t('quota override monotonic enforced', () => {
  assert.strictEqual(checkActivation({ ...base, tier: 'entry',
    quotaOverrides: { entry: { devices: 99 } } }).reason, 'invalid_quotas');
  const ok = checkActivation({ ...base, tier: 'entry',
    quotaOverrides: { entry: { devices: 3 } } });
  assert.strictEqual(ok.quotas.devices, 3);
});
t('downgrade scheduled not immediate close', () => {
  const r = checkActivation({ ...base, tier: 'entry', fromTier: 'advanced' });
  assert.strictEqual(r.decision, 'downgrade_scheduled');
  assert.strictEqual(r.tier, 'advanced');
  assert.deepStrictEqual(r.closed, []);
});
t('not expired keeps switches', () => {
  const r = checkExpiry({ tier: 'entry', expiresAt: base.expiresAt,
    now: '2027-01-01T00:00:00+08:00' });
  assert.strictEqual(r.decision, 'not_expired');
  assert.deepStrictEqual(r.closed, []);
});
t('expiry closes paid keeps basic single data', () => {
  const r = checkExpiry({ tier: 'medium', expiresAt: base.expiresAt,
    now: base.expiresAt, singleGrants: ['finance_center'] });
  assert.strictEqual(r.decision, 'expired');
  assert.strictEqual(r.tier, 'free');
  assert.ok(r.closed.includes('virtual_shop'));
  assert.ok(!r.closed.includes('chart_basic'));
  assert.ok(r.basicStillOn.includes('chart_basic'));
  assert.ok(r.singleGrantsKept.includes('finance_center'));
  assert.strictEqual(r.dataRetained, true);
  assert.strictEqual(r.quotas.storageMB, 4);
  assert.strictEqual(r.renewAt, 'shop');
});
t('credential and card fields rejected no echo', () => {
  const r = checkActivation({ ...base, tier: 'entry', cardNumber: 'x' });
  assert.strictEqual(r.reason, 'credential_or_payment_field_rejected');
  assert.strictEqual(r.field, 'cardNumber');
  assert.ok(!JSON.stringify(r).includes('"x"'));
});
console.log(n + '/18 pass');
