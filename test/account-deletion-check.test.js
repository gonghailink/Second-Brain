'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkAccountDeletion, validateDeletionPolicy }
  = require('../src/lib/account_deletion_check.js');

const base = { userId: 'u1', tier: 'entry', phase: 'request',
  requestedBySelf: true, identityVerified: true,
  confirmationMatches: true, exportOffered: true,
  exportCompletedOrWaived: true };

test('request schedules deletion with grace, reversible, nothing deleted yet', () => {
  const r = checkAccountDeletion({ ...base, activeSubscription: true });
  assert.equal(r.ok, true); assert.equal(r.decision, 'schedule_deletion');
  assert.equal(r.recoveryGraceDays, 30);
  assert.equal(r.deletionEffectiveInDays, 30);
  assert.equal(r.reversible, true); assert.equal(r.dataDeleted, false);
  assert.equal(r.storageFreed, false);
  assert.equal(r.subscriptionCancelsAtPeriodEnd, true);
  assert.equal(r.furtherCharge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
});
test('execute after grace deletes, frees storage, revokes switches', () => {
  const r = checkAccountDeletion({ ...base, phase: 'execute',
    daysSinceRequest: 30 });
  assert.equal(r.ok, true); assert.equal(r.decision, 'execute_deletion');
  assert.equal(r.dataDeleted, true); assert.equal(r.storageFreed, true);
  assert.equal(r.switchesRevoked, true); assert.equal(r.irreversible, true);
  assert.deepEqual(r.legallyRetained, ['billing_records']);
});
test('execute before grace elapsed is refused with days remaining', () => {
  const r = checkAccountDeletion({ ...base, phase: 'execute',
    daysSinceRequest: 12 });
  assert.equal(r.ok, false); assert.equal(r.decision, 'grace_not_elapsed');
  assert.equal(r.daysRemaining, 18); assert.equal(r.dataDeleted, false);
});
test('only self can delete, identity and confirmation required', () => {
  assert.equal(checkAccountDeletion({ ...base, requestedBySelf: false }).reason,
    'only_self_can_delete');
  assert.equal(checkAccountDeletion({ ...base, identityVerified: false }).reason,
    'identity_not_verified');
  assert.equal(checkAccountDeletion({ ...base, confirmationMatches: false }).reason,
    'confirmation_not_matched');
});
test('export must be offered and completed or waived first', () => {
  assert.equal(checkAccountDeletion({ ...base, exportOffered: false }).reason,
    'export_must_be_offered');
  const r = checkAccountDeletion({ ...base, exportCompletedOrWaived: false });
  assert.equal(r.decision, 'export_first'); assert.equal(r.ok, false);
});
test('legal hold blocks deletion', () => {
  const r = checkAccountDeletion({ ...base, legalHold: true });
  assert.equal(r.ok, false); assert.equal(r.reason, 'legal_hold_blocks_deletion');
  assert.equal(r.dataDeleted, false);
});
test('admin account not deletable via public flow', () => {
  const r = checkAccountDeletion({ ...base, isAdmin: true });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'admin_account_not_via_public_flow');
});
test('blockers are all named together, nothing deleted', () => {
  const r = checkAccountDeletion({ ...base,
    outstandingBalanceCents: 500, pendingPayoutCents: 900,
    publishedProducts: 2, groupOwnerships: 1 });
  assert.equal(r.decision, 'blocked'); assert.equal(r.ok, false);
  assert.deepEqual(r.blockers, ['outstanding_balance', 'pending_payout',
    'published_products_must_delist_or_transfer',
    'group_ownership_must_transfer']);
  assert.equal(r.storageFreed, false);
});
test('free tier can delete on same terms', () => {
  const r = checkAccountDeletion({ ...base, tier: 'free' });
  assert.equal(r.ok, true);
  assert.equal(r.subscriptionCancelsAtPeriodEnd, false);
});
test('grace days configurable within bounds, policy validated', () => {
  const r = checkAccountDeletion({ ...base, policy: { recoveryGraceDays: 14 } });
  assert.equal(r.recoveryGraceDays, 14);
  assert.equal(validateDeletionPolicy({ recoveryGraceDays: 6 }).ok, false);
  assert.equal(validateDeletionPolicy({ recoveryGraceDays: 91 }).ok, false);
  assert.equal(validateDeletionPolicy({ nope: 1 }).ok, false);
  assert.equal(validateDeletionPolicy().ok, true);
});
test('invalid inputs rejected', () => {
  assert.equal(checkAccountDeletion(null).reason, 'invalid_input');
  assert.equal(checkAccountDeletion({ ...base, tier: 'gold' }).reason,
    'invalid_tier');
  assert.equal(checkAccountDeletion({ ...base, phase: 'now' }).reason,
    'invalid_phase');
  assert.equal(checkAccountDeletion({ ...base, publishedProducts: -1 }).reason,
    'invalid_count');
  assert.equal(checkAccountDeletion({ ...base, pendingPayoutCents: 1.5 }).reason,
    'invalid_amount');
  assert.equal(checkAccountDeletion({ ...base, userId: ' ' }).reason,
    'invalid_user');
});
test('credential fields rejected without echoing value', () => {
  const r = checkAccountDeletion({ ...base, nested: { password: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'password');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
