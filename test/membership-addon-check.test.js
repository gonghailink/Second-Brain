'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipAddon, validateAddonPolicy } =
  require('../src/lib/membership_addon_check.js');
function buy(over = {}) {
  // medium 付费期到 2027-01-25，12-25 加购 2 包存储（每包宿主下发 100 单位）
  return { userId: 'u1', currentTier: 'medium',
    membershipSource: 'paid', addonKind: 'storage_pack',
    quantity: 2, existingQuantity: 1, unitAmount: 100,
    requestedAt: '2026-12-25T00:00:00+08:00',
    membershipExpiresAt: '2027-01-25T00:00:00+08:00',
    addonExpiresAt: '2027-01-25T00:00:00+08:00',
    paymentConfirmed: true, orderId: 'o1', ...over };
}
test('paid tier addon ready, tier and features unchanged', () => {
  const r = checkMembershipAddon(buy());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_add_addon');
  assert.equal(r.totalQuantity, 3); assert.equal(r.totalAmount, 300);
  assert.equal(r.remainingDays, 31);
  assert.equal(r.tierUnchanged, true);
  assert.equal(r.chartsUnchanged, true);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.onMembershipEnd, 'suspend_data_retained');
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.addonGranted, false);
});
test('free, admin, trial/gift/admin-grant cannot buy addon', () => {
  assert.equal(checkMembershipAddon(buy({ currentTier: 'free' })).reason,
    'free_tier_upgrade_first_no_addon');
  assert.equal(checkMembershipAddon(buy({ isAdmin: true })).reason,
    'admin_superset_no_addon');
  for (const s of ['trial', 'gift', 'admin_grant'])
    assert.equal(checkMembershipAddon(
      buy({ membershipSource: s })).reason,
      'addon_paid_membership_only');
});
test('addon is co-term, never outlives membership', () => {
  assert.equal(checkMembershipAddon(buy(
    { addonExpiresAt: '2027-02-25T00:00:00+08:00' })).reason,
    'addon_must_be_co_term_with_membership');
  assert.equal(checkMembershipAddon(buy(
    { requestedAt: '2027-01-25T00:00:00+08:00' })).reason,
    'membership_term_ended_renew_first');
  assert.equal(checkMembershipAddon(buy(
    { requestedAt: '2026-12-25T00:00:00' })).reason,
    'timestamps_must_carry_timezone');
});
test('stacking capped, cap configurable within bounds', () => {
  const r = checkMembershipAddon(buy({ quantity: 10 }));
  assert.equal(r.reason, 'addon_cap_exceeded'); assert.equal(r.cap, 10);
  assert.equal(checkMembershipAddon(buy({ quantity: 10,
    policy: { caps: { storage_pack: 20 } } })).ok, true);
  assert.equal(validateAddonPolicy(
    { caps: { storage_pack: 999 } }).ok, false);
  assert.equal(validateAddonPolicy(
    { caps: { nope_pack: 3 } }).ok, false);
  assert.equal(checkMembershipAddon(buy(
    { addonKind: 'iot_device_pack', quantity: 5,
      existingQuantity: 0 })).ok, true);
});
test('declared total must match derived, unit host supplied', () => {
  assert.equal(checkMembershipAddon(buy(
    { declaredTotalAmount: 300 })).ok, true);
  const r = checkMembershipAddon(buy({ declaredTotalAmount: 999 }));
  assert.equal(r.reason, 'total_amount_mismatch');
  assert.equal(r.derivedTotalAmount, 300);
  const noUnit = buy(); delete noUnit.unitAmount;
  assert.equal(checkMembershipAddon(noUnit).reason,
    'unit_amount_host_supplied_positive_integer');
  assert.equal(checkMembershipAddon(buy({ quantity: 0 })).reason,
    'quantity_must_be_positive_integer');
});
test('payment confirmation and order required, idempotent', () => {
  assert.equal(checkMembershipAddon(buy(
    { paymentConfirmed: false })).reason,
    'payment_confirmation_and_order_required');
  const prev = { orderId: 'o1', addonKind: 'storage_pack', quantity: 2 };
  assert.equal(checkMembershipAddon(buy(
    { previousAddon: prev })).decision, 'already_added');
  assert.equal(checkMembershipAddon(buy({ previousAddon:
    { orderId: 'o1', addonKind: 'group_pack', quantity: 2 } })).reason,
    'order_id_reused_with_different_addon');
});
test('renewal with membership needs consent bound to kind', () => {
  assert.equal(checkMembershipAddon(buy(
    { renewWithMembership: true })).reason,
    'addon_renewal_consent_required');
  assert.equal(checkMembershipAddon(buy({ renewWithMembership: true,
    renewConsentAt: '2026-12-25T00:00:00+08:00',
    renewConsentKind: 'group_pack' })).reason,
    'addon_renewal_consent_kind_mismatch');
  const ok = checkMembershipAddon(buy({ renewWithMembership: true,
    renewConsentAt: '2026-12-25T00:00:00+08:00',
    renewConsentKind: 'storage_pack' }));
  assert.equal(ok.ok, true); assert.equal(ok.renewWithMembership, true);
  assert.equal(checkMembershipAddon(buy()).renewWithMembership, false);
});
test('policy locks: no tier features, no matrix, no free, no separate renew', () => {
  for (const p of [{ addonGrantsTierFeatures: true },
      { addonUnlocksMatrix: true }, { sellToFreeTier: true },
      { separateAutoRenew: true }, { survivesMembershipEnd: true },
      { unlimitedStacking: true }])
    assert.equal(validateAddonPolicy(p).ok, false);
});
test('debt, chargeback, ban block; market refused', () => {
  assert.equal(checkMembershipAddon(buy(
    { outstandingDebtCents: 100 })).reason,
    'outstanding_debt_settle_first');
  assert.equal(checkMembershipAddon(buy(
    { chargebackOpen: true })).reason, 'open_chargeback_settle_first');
  assert.equal(checkMembershipAddon(buy(
    { accountBanned: true })).reason, 'banned_account_use_appeal_first');
  assert.equal(checkMembershipAddon(buy({ venue: 'market' })).reason,
    'addon_only_in_shop_never_market');
  assert.equal(checkMembershipAddon(buy(
    { addonKind: 'matrix_pack' })).reason, 'unknown_addon_kind');
});
test('credential fields rejected without echo', () => {
  const r = checkMembershipAddon({ ...buy(), nested: { cardNumber: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'cardNumber');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
