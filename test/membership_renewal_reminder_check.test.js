'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkMembershipRenewalReminder, validateReminderPolicy } =
  require('../scripts/membership_renewal_reminder_check.js');

const base = () => ({
  userId: 'u-1', cycleId: 'c-1', venue: 'personal_center',
  tier: 'medium', termKind: 'paid', autoRenew: true,
  now: '2026-12-25T00:00:00+08:00',
  renewsAt: '2027-01-01T00:00:00+08:00',
  channels: ['email', 'in_app'], manageEntryIncluded: true,
  renewalAmountCents: 3500, hostAmountCents: 3500,
  currency: 'USD', hostCurrency: 'USD',
});

test('ready: derived schedule, 7-day lead due now', () => {
  const r = checkMembershipRenewalReminder(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'remind_now');
  assert.deepEqual(r.dueLeadDays, [7]);
  assert.equal(r.schedule.length, 3);
  assert.equal(r.schedule[0].remindAt,
    '2026-12-24T16:00:00.000Z');
  assert.equal(r.nextReminderAt, '2026-12-28T16:00:00.000Z');
  assert.equal(r.essential, true);
  assert.equal(r.reminderSent, false);
  assert.equal(r.charge, 0);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('policy: suppress / after-charge / dark patterns rejected',
  () => {
    const r = validateReminderPolicy({
      suppressEssentialReminders: true,
      remindOnlyAfterCharge: true, hideCancelEntry: true });
    assert.equal(r.ok, false);
    assert.equal(r.errors.length, 3);
    assert.equal(validateReminderPolicy(
      { leadDays: [31] }).ok, false);
    assert.equal(validateReminderPolicy(
      { leadDays: [3, 3] }).ok, false);
    assert.deepEqual(validateReminderPolicy(
      { leadDays: [1, 10] }).leadDays, [10, 1]);
  });
test('marketing opt-out never blocks essential reminder', () => {
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), marketingOptedOut: true,
      suppressBecauseOptOut: true }).reason,
    'essential_reminder_not_blocked_by_marketing_optout');
  const r = checkMembershipRenewalReminder(
    { ...base(), marketingOptedOut: true });
  assert.equal(r.ok, true);
});
test('free / admin / trial get no paid renewal reminder', () => {
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), tier: 'free' }).reason,
    'free_tier_no_paid_renewal_reminder');
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), isAdmin: true }).reason,
    'admin_superset_no_paid_renewal_reminder');
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), termKind: 'trial' }).reason,
    'trial_or_gift_term_no_paid_renewal_reminder');
});
test('manage/cancel entry required; never market', () => {
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), manageEntryIncluded: false }).reason,
    'reminder_must_include_manage_and_cancel_entry');
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), venue: 'market' }).reason,
    'manage_entry_only_in_personal_center_never_market');
});
test('amount/currency must match host; change needs notice', () => {
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), renewalAmountCents: 3000 }).reason,
    'reminder_amount_must_match_host_amount');
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), currency: 'EUR' }).reason,
    'reminder_currency_must_match_host_currency');
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), amountChanged: true }).reason,
    'amount_changed_needs_price_change_notice_first');
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), amountChanged: true,
      priceChangeNoticeSent: true }).ok, true);
});
test('declared schedule must match derived', () => {
  const good = checkMembershipRenewalReminder(base());
  const declared = good.schedule.map((s) => s.remindAt);
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), declaredSchedule: declared }).ok, true);
  declared[0] = '2026-12-26T00:00:00+08:00';
  const r = checkMembershipRenewalReminder(
    { ...base(), declaredSchedule: declared });
  assert.equal(r.reason, 'declared_schedule_must_match_derived');
  assert.equal(r.derivedSchedule.length, 3);
});
test('already-sent lead not repeated; unknown sent stops', () => {
  const r = checkMembershipRenewalReminder(
    { ...base(), sentLeadDays: [7] });
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'scheduled');
  assert.deepEqual(r.dueLeadDays, []);
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), sentLeadDays: [5] }).reason,
    'sent_lead_days_must_be_known_and_unique');
});
test('no auto-renew: expiry reminder, opt-out skips', () => {
  const r = checkMembershipRenewalReminder(
    { ...base(), autoRenew: false,
      renewalAmountCents: undefined,
      hostAmountCents: undefined });
  assert.equal(r.ok, true);
  assert.equal(r.essential, false);
  assert.equal(r.renewalAmountCents, null);
  const s = checkMembershipRenewalReminder(
    { ...base(), autoRenew: false,
      expiryReminderOptedOut: true });
  assert.equal(s.decision, 'skip_opted_out_expiry_reminder');
  assert.equal(s.reminderSent, false);
});
test('past renewal / naive time / bad channel stop', () => {
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), renewsAt: '2026-12-24T00:00:00+08:00' }).reason,
    'renewal_already_due_use_dunning_or_expiry_flow');
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), now: '2026-12-25T00:00:00' }).reason,
    'times_must_carry_timezone');
  assert.equal(checkMembershipRenewalReminder(
    { ...base(), channels: ['sms'] }).reason,
    'at_least_one_known_channel_required');
});
test('host lead days configurable within bounds', () => {
  const r = checkMembershipRenewalReminder(
    { ...base(), policy: { leadDays: [14, 0] } });
  assert.equal(r.ok, true);
  assert.deepEqual(r.schedule.map((s) => s.leadDays), [14, 0]);
  assert.deepEqual(r.dueLeadDays, [14]);
});
test('forbidden credential field rejected without echo', () => {
  const r = checkMembershipRenewalReminder(
    { ...base(), nested: { token: 'x' } });
  assert.equal(r.reason, 'forbidden_field_rejected');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
