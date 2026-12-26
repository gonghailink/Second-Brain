'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipTransfer, validateTransferPolicy }
  = require('../src/lib/membership_transfer_check.js');
const base = { fromUserId: 'u1', toUserId: 'u2', tier: 'medium',
  source: 'paid', remainingDays: 40, fromConsent: true, toConsent: true,
  toAccountExists: true, toTier: 'free', transfersThisPeriod: 0 };
test('paid remaining period transfers, expiry unchanged, data stays', () => {
  const r = checkMembershipTransfer(base);
  assert.equal(r.ok, true); assert.equal(r.decision, 'transfer_allowed');
  assert.equal(r.remainingDays, 40); assert.equal(r.extendedDays, 0);
  assert.equal(r.expiryUnchanged, true);
  assert.equal(r.fromTierAfter, 'free'); assert.equal(r.fromDataRetained, true);
  assert.equal(r.toTierAfter, 'medium');
  assert.equal(r.dataTransferred, false); assert.equal(r.storageTransferred, false);
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.transferred, false);
});
test('resale is refused, policy cannot allow it', () => {
  assert.equal(checkMembershipTransfer({ ...base, resalePrice: 10 }).reason,
    'resale_never_allowed');
  assert.equal(validateTransferPolicy({ allowResale: true }).ok, false);
  assert.equal(validateTransferPolicy({ extendOnTransfer: true }).ok, false);
  assert.equal(validateTransferPolicy({ transferData: true }).ok, false);
});
test('gift trial admin periods not transferable, paid must be proven', () => {
  for (const s of ['gift', 'trial', 'admin_grant'])
    assert.equal(checkMembershipTransfer({ ...base, source: s }).reason,
      'non_paid_period_not_transferable');
  assert.equal(checkMembershipTransfer({ ...base, source: undefined }).reason,
    'paid_source_must_be_proven');
  assert.equal(checkMembershipTransfer({ ...base, isAdminGrant: true }).reason,
    'admin_grant_not_transferable');
});
test('both sides must consent, recipient must exist and not banned', () => {
  assert.equal(checkMembershipTransfer({ ...base, toConsent: false }).reason,
    'both_sides_must_consent');
  assert.equal(checkMembershipTransfer({ ...base, toAccountExists: false }).reason,
    'recipient_account_must_exist');
  assert.equal(checkMembershipTransfer({ ...base, toAccountBanned: true }).reason,
    'recipient_account_banned');
  assert.equal(checkMembershipTransfer({ ...base, toUserId: 'u1' }).reason,
    'cannot_transfer_to_self');
});
test('free tier and empty remaining period have nothing to transfer', () => {
  assert.equal(checkMembershipTransfer({ ...base, tier: 'free' }).reason,
    'free_tier_nothing_to_transfer');
  assert.equal(checkMembershipTransfer({ ...base, remainingDays: 0 }).reason,
    'no_remaining_period');
});
test('once per period by default, configurable bounded', () => {
  assert.equal(checkMembershipTransfer({ ...base, transfersThisPeriod: 1 }).reason,
    'transfer_limit_reached');
  assert.equal(checkMembershipTransfer({ ...base, transfersThisPeriod: 1,
    policy: { maxTransfersPerPeriod: 2 } }).ok, true);
  assert.equal(validateTransferPolicy({ maxTransfersPerPeriod: 9 }).ok, false);
});
test('recipient already covered does not stack', () => {
  const r = checkMembershipTransfer({ ...base, toTier: 'advanced',
    toRemainingDays: 10 });
  assert.equal(r.reason, 'recipient_already_covered_no_stacking');
  assert.equal(checkMembershipTransfer({ ...base, toTier: 'entry',
    toRemainingDays: 10 }).ok, true);
});
test('credential fields rejected without echo', () => {
  const r = checkMembershipTransfer({ ...base, nested: { password: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'password');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
