'use strict';
const assert = require('node:assert');
const { validateProrationPolicy, checkProration } = require('../src/lib/proration_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
// 30 天周期，正中换档：剩余比例 0.5
const base = { changeId: 'chg-1', userId: 'u1',
  periodStart: '2026-12-01T00:00:00+08:00',
  periodEnd: '2026-12-31T00:00:00+08:00',
  changeAt: '2026-12-16T00:00:00+08:00' };
t('policy clean', () => assert.strictEqual(validateProrationPolicy({}).ok, true));
t('policy rejects full-month/immediate-close/cash/hardcoded/sellable', () => {
  const r = validateProrationPolicy({ chargeFullMonthOnUpgrade: true,
    downgradeClosesImmediately: true, downgradeCashRefund: true,
    hardcodedPrice: true, sellable: true });
  assert.strictEqual(r.errors.length, 5);
});
t('entry15 to medium35 half period due 1000 cents', () => {
  const r = checkProration({ ...base, fromTier: 'entry', toTier: 'medium' });
  assert.strictEqual(r.decision, 'upgrade_prorated');
  assert.strictEqual(r.dueCents, 1000); // (35-15)*0.5 = USD10
  assert.strictEqual(r.provisionalFromMonthly, 15);
  assert.strictEqual(r.provisionalToMonthly, 35);
  assert.strictEqual(r.price, null); assert.strictEqual(r.sellable, 0);
  assert.strictEqual(r.charge, 0); assert.strictEqual(r.manualSteps, 0);
});
t('upgrade opens increment switches, matrix reserved still off', () => {
  const r = checkProration({ ...base, fromTier: 'entry', toTier: 'medium' });
  assert.ok(r.opened.includes('data_interface'));
  assert.ok(r.reservedStillOff.includes('matrix_social'));
  assert.ok(!r.opened.includes('matrix_social'));
  assert.deepStrictEqual([r.quotas.storageMB, r.quotas.groups, r.quotas.showcaseWeight],
    [1024, 1, 2]);
});
t('medium35 to advanced70 at period start full diff', () => {
  const r = checkProration({ ...base, fromTier: 'medium', toTier: 'advanced',
    changeAt: base.periodStart });
  assert.strictEqual(r.dueCents, 3500);
  assert.strictEqual(r.quotas.deepData, true);
});
t('upgrade at period end due zero', () => {
  const r = checkProration({ ...base, fromTier: 'entry', toTier: 'advanced',
    changeAt: base.periodEnd });
  assert.strictEqual(r.dueCents, 0);
});
t('downgrade scheduled credit next renewal no cash no close', () => {
  const r = checkProration({ ...base, fromTier: 'advanced', toTier: 'entry' });
  assert.strictEqual(r.decision, 'downgrade_scheduled');
  assert.strictEqual(r.dueCents, 0);
  assert.strictEqual(r.creditCents, 2750); // (70-15)*0.5
  assert.strictEqual(r.cashRefundCents, 0);
  assert.strictEqual(r.creditUse, 'next_renewal_only');
  assert.strictEqual(r.effectiveAt, base.periodEnd);
  assert.deepStrictEqual(r.closed, []);
  assert.strictEqual(r.quotas.storageMB, 10240);
});
t('same tier no change', () => {
  const r = checkProration({ ...base, fromTier: 'medium', toTier: 'medium' });
  assert.strictEqual(r.decision, 'no_change');
  assert.strictEqual(r.dueCents, 0);
});
t('free tier change rejected to activation', () => {
  assert.strictEqual(checkProration({ ...base, fromTier: 'free', toTier: 'entry' }).reason,
    'free_tier_change_via_activation_not_proration');
  assert.strictEqual(checkProration({ ...base, fromTier: 'entry', toTier: 'free' }).reason,
    'free_tier_change_via_activation_not_proration');
});
t('price overrides configurable not hardcoded', () => {
  const r = checkProration({ ...base, fromTier: 'entry', toTier: 'medium',
    priceOverrides: { monthly: { entry: 10, medium: 30 } } });
  assert.strictEqual(r.dueCents, 1000);
  assert.strictEqual(r.provisionalFromMonthly, 10);
});
t('inverted price override rejected', () => assert.strictEqual(
  checkProration({ ...base, fromTier: 'entry', toTier: 'medium',
    priceOverrides: { monthly: { entry: 40, medium: 35 } } }).reason,
  'invalid_price_table'));
t('change outside period rejected', () => {
  assert.strictEqual(checkProration({ ...base, fromTier: 'entry', toTier: 'medium',
    changeAt: '2027-01-05T00:00:00+08:00' }).reason, 'change_at_outside_period');
  assert.strictEqual(checkProration({ ...base, fromTier: 'entry', toTier: 'medium',
    periodEnd: base.periodStart }).reason, 'period_end_must_be_after_start');
});
t('missing ids and unknown tier rejected', () => {
  assert.strictEqual(checkProration({ ...base, changeId: '', fromTier: 'entry',
    toTier: 'medium' }).reason, 'change_id_required');
  assert.strictEqual(checkProration({ ...base, fromTier: 'gold',
    toTier: 'medium' }).reason, 'unknown_from_tier');
});
t('credential field rejected not echoed', () => {
  const r = checkProration({ ...base, fromTier: 'entry', toTier: 'medium',
    nested: { cardNumber: 'x' } });
  assert.strictEqual(r.reason, 'credential_or_payment_field_rejected');
  assert.strictEqual(r.field, 'cardNumber');
});
console.log(`proration_check ${n}/${n} pass`);
