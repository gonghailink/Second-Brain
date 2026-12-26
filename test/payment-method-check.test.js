'use strict';
const assert = require('node:assert');
const { validatePaymentMethodPolicy, checkPaymentMethods } =
  require('../src/lib/payment_method_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const card = (over = {}) => ({ id: 'pm1', kind: 'card', brand: 'visa',
  last4: '4242', expMonth: 6, expYear: 2028, status: 'active',
  isDefault: true, ...over });
const base = (over = {}) => checkPaymentMethods({
  tier: 'entry', autoRenew: true, methods: [card()],
  now: '2026-12-24T23:52:00+08:00',
  nextRenewalAt: '2027-01-24T00:00:00+08:00', ...over });

t('policy clean defaults', () => {
  const r = validatePaymentMethodPolicy({});
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.maxMethods, 5);
  assert.strictEqual(r.price, null); assert.strictEqual(r.sellable, 0);
});
t('policy rejects expired-default/raw/market/price', () => {
  const r = validatePaymentMethodPolicy({ allowExpiredDefault: true,
    storeRawCard: true, chargeAtMarket: true, price: 15 });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.errors.length, 4);
});
t('policy bounds', () => {
  assert.strictEqual(validatePaymentMethodPolicy(
    { maxMethods: 0 }).ok, false);
  assert.strictEqual(validatePaymentMethodPolicy(
    { expiryWarnDays: 91 }).ok, false);
  assert.strictEqual(validatePaymentMethodPolicy(
    { maxMethods: 2.5 }).ok, false);
});
t('paid autorenew ready', () => {
  const r = base();
  assert.strictEqual(r.ok, true); assert.strictEqual(r.decision, 'ready');
  assert.strictEqual(r.defaultId, 'pm1');
  assert.strictEqual(r.charge, 0); assert.strictEqual(r.price, null);
});
t('free no autorenew, free empty ok', () => {
  assert.strictEqual(base({ tier: 'free' }).reason, 'free_no_autorenew');
  const r = base({ tier: 'free', autoRenew: false, methods: [] });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.activeCount, 0);
});
t('credential fields rejected no echo', () => {
  const r = base({ methods: [card({ cardNumber: 'x' })] });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.field, 'cardNumber');
  assert.strictEqual(JSON.stringify(r).includes('"x"'), false);
  assert.strictEqual(base({ cvv: '1' }).ok, false);
});
t('charge now not wired', () =>
  assert.strictEqual(base({ chargeNow: true }).reason, 'charge_not_wired'));
t('bad tier/kind/status/last4/brand', () => {
  assert.strictEqual(base({ tier: 'vip' }).ok, false);
  assert.strictEqual(base({ methods: [card({ kind: 'cash' })] }).ok, false);
  assert.strictEqual(base({ methods: [card({ status: 'ok' })] }).ok, false);
  assert.strictEqual(base({ methods: [card({ last4: '42' })] }).ok, false);
  assert.strictEqual(base({ methods: [card({ brand: '' })] }).ok, false);
});
t('duplicate id and duplicate print', () => {
  assert.strictEqual(base({ methods: [card(),
    card({ isDefault: false })] }).reason, 'duplicate_method_id');
  assert.strictEqual(base({ methods: [card(),
    card({ id: 'pm2', isDefault: false })] }).reason, 'duplicate_method');
});
t('multiple defaults / default not active', () => {
  assert.strictEqual(base({ methods: [card(),
    card({ id: 'pm2', last4: '1111' })] }).reason, 'multiple_defaults');
  assert.strictEqual(base({ methods: [card({ status: 'revoked' })] })
    .reason, 'default_not_active');
});
t('default required for paid autorenew', () =>
  assert.strictEqual(base({ methods: [card({ isDefault: false })] })
    .reason, 'default_required'));
t('active but expired rejected', () =>
  assert.strictEqual(base({ methods: [card({ expYear: 2026,
    expMonth: 11 })] }).reason, 'active_but_expired'));
t('expiry month still valid whole month', () => {
  const r = base({ autoRenew: false,
    methods: [card({ expYear: 2026, expMonth: 12 })] });
  assert.strictEqual(r.ok, true);
  assert.ok(r.warnings.some((w) => w.startsWith('expiring_soon')));
});
t('default expires before renewal stopped', () =>
  assert.strictEqual(base({ methods: [card({ expYear: 2027,
    expMonth: 1 })], nextRenewalAt: '2027-02-02T00:00:00+08:00' })
    .reason, 'default_expires_before_renewal'));
t('expiring soon warns but ok', () => {
  const r = base({ policy: { expiryWarnDays: 45 },
    methods: [card({ expYear: 2027, expMonth: 1 })] });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.decision, 'warn');
});
t('backup required warns', () => {
  const r = base({ policy: { requireBackupForAutoRenew: true } });
  assert.ok(r.warnings.includes('no_backup_method'));
  const r2 = base({ policy: { requireBackupForAutoRenew: true },
    methods: [card(), card({ id: 'pm2', last4: '1111',
      isDefault: false })] });
  assert.strictEqual(r2.decision, 'ready'); assert.strictEqual(r2.activeCount, 2);
});
t('too many methods', () => {
  const many = [1, 2, 3].map((i) => card({ id: `pm${i}`,
    last4: `100${i}`, isDefault: i === 1 }));
  assert.strictEqual(base({ policy: { maxMethods: 2 }, methods: many })
    .reason, 'too_many_methods');
});
t('declared active mismatch', () =>
  assert.strictEqual(base({ declaredActiveCount: 2 })
    .reason, 'declared_active_mismatch'));
t('wallet default without expiry ok', () => {
  const r = base({ methods: [{ id: 'w1', kind: 'wallet',
    status: 'active', isDefault: true }] });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.defaultId, 'w1');
});
t('renewal in past / bad times', () => {
  assert.strictEqual(base({ nextRenewalAt: '2026-01-01T00:00:00+08:00' })
    .reason, 'renewal_in_past');
  assert.strictEqual(base({ now: 'nope' }).reason, 'bad_now');
});
console.log(`payment_method_check ${n}/${n} pass`);
