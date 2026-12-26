'use strict';
const assert = require('node:assert');
const { parseDate, validateBillingAnchorPolicy, periodEnd,
  periodSchedule, changeAnchor } = require('../src/lib/billing_anchor_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const end = (over = {}) => periodEnd({ tier: 'entry',
  period: 'monthly', startDate: '2026-01-31', ...over });

t('policy clean', () =>
  assert.strictEqual(validateBillingAnchorPolicy({}).ok, true));
t('policy rejects drift/proration/extra/tz/silent/shorten/market/price', () => {
  const r = validateBillingAnchorPolicy({
    anchorDriftsAfterShortMonth: true, shortMonthPerDayProration: true,
    shortMonthExtraCharge: true, timezoneChangesAnchor: true,
    silentAnchorChange: true, anchorChangeShortensPaidPeriod: true,
    billingAtMarket: true, price: 15 });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.errors.length, 8);
});
t('policy bad enabled periods', () => {
  assert.strictEqual(validateBillingAnchorPolicy(
    { enabledPeriods: [] }).ok, false);
  assert.strictEqual(validateBillingAnchorPolicy(
    { enabledPeriods: ['weekly'] }).ok, false);
  assert.strictEqual(validateBillingAnchorPolicy(
    { enabledPeriods: ['monthly', 'monthly'] }).ok, false);
});
t('parseDate strict real dates only', () => {
  assert.deepStrictEqual(parseDate('2028-02-29'), { y: 2028, m: 2, d: 29 });
  assert.strictEqual(parseDate('2026-02-29'), null);
  assert.strictEqual(parseDate('2026-02-30'), null);
  assert.strictEqual(parseDate('2026-13-01'), null);
  assert.strictEqual(parseDate('2026/01/31'), null);
  assert.strictEqual(parseDate(20260131), null);
});
t('monthly Jan31 clamps Feb then anchor returns Mar31', () => {
  const s = periodSchedule({ tier: 'entry', period: 'monthly',
    startDate: '2026-01-31', count: 5 });
  assert.deepStrictEqual(s.ends.map((e) => e.periodEndDate),
    ['2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31', '2026-06-30']);
  assert.strictEqual(s.anchorDay, 31);
  assert.deepStrictEqual(s.ends.map((e) => e.clampedToMonthEnd),
    [true, false, true, false, true]);
});
t('monthly leap Feb29 then Mar31', () => {
  assert.strictEqual(end({ startDate: '2028-01-31' }).periodEndDate,
    '2028-02-29');
  assert.strictEqual(end({ startDate: '2028-01-31', cycles: 2 })
    .periodEndDate, '2028-03-31');
});
t('annual Feb29 clamps平年 returns闰年', () => {
  const s = periodSchedule({ tier: 'advanced', period: 'annual',
    startDate: '2028-02-29', count: 4 });
  assert.deepStrictEqual(s.ends.map((e) => e.periodEndDate),
    ['2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
});
t('quarterly and semiannual anchored', () => {
  assert.strictEqual(end({ period: 'quarterly',
    startDate: '2026-11-30' }).periodEndDate, '2027-02-28');
  assert.strictEqual(end({ period: 'quarterly',
    startDate: '2026-11-30', cycles: 2 }).periodEndDate, '2027-05-30');
  assert.strictEqual(end({ period: 'semiannual',
    startDate: '2026-08-31' }).periodEndDate, '2027-02-28');
});
t('plain mid-month no clamp', () => {
  const r = end({ startDate: '2026-12-24' });
  assert.strictEqual(r.periodEndDate, '2027-01-24');
  assert.strictEqual(r.clampedToMonthEnd, false);
  assert.strictEqual(r.anchorPreserved, true);
});
t('free tier has no billing period', () =>
  assert.strictEqual(end({ tier: 'free' }).reason,
    'free_tier_no_billing_period'));
t('unknown tier/period/date stopped', () => {
  assert.strictEqual(end({ tier: 'vip' }).reason, 'unknown_tier');
  assert.strictEqual(end({ period: 'weekly' }).reason, 'unknown_period');
  assert.strictEqual(end({ startDate: '2026-02-30' }).reason,
    'bad_start_date');
});
t('host enabled-period subset enforced', () => {
  const r = end({ period: 'annual',
    policy: { enabledPeriods: ['monthly'] } });
  assert.strictEqual(r.reason, 'period_not_enabled_by_host');
  assert.strictEqual(end({ policy: { enabledPeriods: ['monthly'] } }).ok,
    true);
});
t('cycles and count bounds', () => {
  assert.strictEqual(end({ cycles: 0 }).reason, 'bad_cycles');
  assert.strictEqual(end({ cycles: 1.5 }).reason, 'bad_cycles');
  assert.strictEqual(end({ cycles: 121 }).reason, 'bad_cycles');
  assert.strictEqual(periodSchedule({ tier: 'entry', period: 'monthly',
    startDate: '2026-01-15', count: 25 }).reason, 'bad_count');
});
t('credential field rejected not echoed', () => {
  const r = end({ nested: { cardNumber: 'x' } });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.strictEqual(r.field, 'cardNumber');
  assert.ok(!JSON.stringify(r).includes('"x"'));
});
t('change anchor owner next cycle paid period kept', () => {
  const r = changeAnchor({ tier: 'medium', period: 'monthly',
    startDate: '2026-01-31', ownerId: 'o', actorId: 'o',
    newAnchorDay: 15 });
  assert.strictEqual(r.decision, 'change_anchor');
  assert.strictEqual(r.effectiveFrom, '2026-02-28');
  assert.strictEqual(r.paidPeriodShortened, false);
  assert.strictEqual(r.noticeRequired, true);
});
t('change anchor guards', () => {
  const c = (over = {}) => changeAnchor({ tier: 'medium',
    period: 'monthly', startDate: '2026-01-31', ownerId: 'o',
    actorId: 'o', newAnchorDay: 15, ...over });
  assert.strictEqual(c({ actorId: 'x' }).reason,
    'owner_changes_own_anchor_only');
  assert.strictEqual(c({ newAnchorDay: 32 }).reason, 'bad_anchor_day');
  assert.strictEqual(c({ newAnchorDay: 0 }).reason, 'bad_anchor_day');
  assert.strictEqual(c({ effective: 'immediate' }).reason,
    'anchor_change_next_cycle_only');
  assert.strictEqual(c({ ownerId: '' }).reason, 'missing_ids');
});
t('change to same anchor idempotent', () => {
  const r = changeAnchor({ tier: 'medium', period: 'monthly',
    startDate: '2026-01-31', ownerId: 'o', actorId: 'o',
    newAnchorDay: 31 });
  assert.strictEqual(r.decision, 'anchor_unchanged_idempotent');
  assert.strictEqual(r.action, 'none');
});
t('outputs never charge or sell', () => {
  for (const r of [end(), periodSchedule({ tier: 'entry',
    period: 'annual', startDate: '2026-12-24' })]) {
    assert.strictEqual(r.charge, 0);
    assert.strictEqual(r.price, null);
    assert.strictEqual(r.sellable, 0);
    assert.strictEqual(r.goTo, 'shop');
  }
});
console.log(`${n} tests passed`);
