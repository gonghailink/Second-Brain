'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipAccountMerge, validateAccountMergePolicy } =
  require('../src/lib/membership_account_merge_check.js');
const MIB = 1024 * 1024;
function merge(over = {}) {
  // 同人两账号：来源 medium 到 2027-01-24，目标 entry 到 2027-03-25
  return { mergeId: 'm1', venue: 'personal_center',
    source: { userId: 'u-src', tier: 'medium', termSource: 'paid',
      termEndsAt: '2027-01-24T00:00:00+08:00',
      storageUsedBytes: 100 * MIB, autoRenew: true },
    target: { userId: 'u-tgt', tier: 'entry', termSource: 'paid',
      termEndsAt: '2027-03-25T00:00:00+08:00',
      storageUsedBytes: 50 * MIB, autoRenew: false },
    sameOwnerVerified: true, irreversibleAcknowledged: true,
    dataRetained: true,
    sourceConsentAt: '2026-12-25T00:20:00+08:00',
    targetConsentAt: '2026-12-25T00:21:00+08:00',
    requestedAt: '2026-12-25T00:25:00+08:00', ...over };
}
test('different tiers: higher first, lower remainder follows, no stacking', () => {
  const r = checkMembershipAccountMerge(merge());
  assert.equal(r.ok, true); assert.equal(r.decision, 'ready_to_merge');
  assert.equal(r.effectiveTier, 'medium');
  assert.equal(r.segments.length, 2);
  assert.equal(r.segments[1].tier, 'entry');
  assert.equal(r.segments[1].from, r.segments[0].until);
  assert.equal(r.overlapNotStackedDays, 29);
  assert.equal(r.survivingUserId, 'u-tgt');
  assert.equal(r.sourceAutoRenewCancelled, true);
  assert.equal(r.targetAutoRenewKept, false);
  assert.equal(r.storageUsedBytes, 150 * MIB);
  assert.equal(r.overQuotaBytes, 0); assert.equal(r.overQuotaAction, null);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.mergeExecuted, false); assert.equal(r.charge, 0);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
});
test('same tier takes later expiry only, declared sum rejected', () => {
  const same = merge({ target: { userId: 'u-tgt', tier: 'medium',
    termSource: 'paid', termEndsAt: '2027-02-24T00:00:00+08:00',
    storageUsedBytes: 0 } });
  const r = checkMembershipAccountMerge(same);
  assert.equal(r.ok, true); assert.equal(r.segments.length, 1);
  assert.equal(r.effectiveEndsAt, '2027-02-23T16:00:00.000Z');
  const stacked = checkMembershipAccountMerge({ ...same,
    declaredEffectiveEndsAt: '2027-03-26T00:00:00+08:00' });
  assert.equal(stacked.ok, false);
  assert.equal(stacked.reason, 'declared_term_end_mismatch_no_stacking');
  assert.equal(stacked.derivedEffectiveEndsAt, r.effectiveEndsAt);
});
test('trial/gift terms never merge into paid term, no new trial', () => {
  const r = checkMembershipAccountMerge(merge({
    source: { userId: 'u-src', tier: 'advanced', termSource: 'trial',
      termEndsAt: '2027-06-25T00:00:00+08:00', storageUsedBytes: 0 } }));
  assert.equal(r.ok, true); assert.equal(r.effectiveTier, 'entry');
  assert.equal(r.segments.length, 1);
  assert.equal(r.nonPaidTermsCarried, false);
  assert.equal(r.newTrialGranted, false);
});
test('both free accounts merge to free, storage summed and over-quota to shop', () => {
  const r = checkMembershipAccountMerge(merge({
    source: { userId: 'u-src', tier: 'free', termSource: 'none',
      storageUsedBytes: 3 * MIB },
    target: { userId: 'u-tgt', tier: 'free', termSource: 'none',
      storageUsedBytes: 3 * MIB } }));
  assert.equal(r.ok, true); assert.equal(r.effectiveTier, 'free');
  assert.equal(r.effectiveEndsAt, null); assert.equal(r.segments.length, 0);
  assert.equal(r.overQuotaBytes, 2 * MIB);
  assert.equal(r.overQuotaAction, 'shop'); assert.equal(r.dataRetained, true);
});
test('same owner, fresh consents and irreversible ack are mandatory', () => {
  assert.equal(checkMembershipAccountMerge(merge(
    { sameOwnerVerified: false })).reason,
    'same_owner_verification_required');
  assert.equal(checkMembershipAccountMerge(merge(
    { sourceConsentAt: '2026-12-24T00:20:00+08:00' })).reason,
    'source_consent_must_be_fresh');
  assert.equal(checkMembershipAccountMerge(merge(
    { targetConsentAt: '2026-12-25T00:21:00' })).reason,
    'target_consent_required_with_timezone');
  assert.equal(checkMembershipAccountMerge(merge(
    { irreversibleAcknowledged: false })).reason,
    'irreversible_merge_must_be_acknowledged');
  assert.equal(checkMembershipAccountMerge(merge(
    { dataRetained: false })).reason, 'data_retention_must_be_confirmed');
});
test('blockers: ban escape, debt, shop, settlement, groups, legal hold', () => {
  const cases = [
    [{ sourceBanned: true }, 'banned_source_use_appeal_first_no_merge_escape'],
    [{ chargebackOpen: true }, 'open_chargeback_settle_first'],
    [{ sourceHasShopListings: true }, 'transfer_shop_listings_first'],
    [{ sourcePendingSettlement: true }, 'settle_pending_payout_first'],
    [{ sourceOwnsGroups: true }, 'transfer_group_ownership_first'],
    [{ legalHold: true }, 'legal_hold_blocks_merge'],
    [{ outstandingDebtCents: 100 }, 'outstanding_debt_settle_first'],
  ];
  for (const [over, reason] of cases)
    assert.equal(checkMembershipAccountMerge(merge(over)).reason, reason);
});
test('self merge, admin, venue and malformed accounts rejected', () => {
  assert.equal(checkMembershipAccountMerge(merge({
    target: { userId: 'u-src', tier: 'free', termSource: 'none',
      storageUsedBytes: 0 } })).reason,
    'cannot_merge_account_into_itself');
  assert.equal(checkMembershipAccountMerge(merge({
    source: { userId: 'u-src', tier: 'advanced', termSource: 'paid',
      termEndsAt: '2027-01-24T00:00:00+08:00', storageUsedBytes: 0,
      isAdmin: true } })).reason, 'admin_superset_never_merged');
  assert.equal(checkMembershipAccountMerge(merge({ venue: 'market' })).reason,
    'merge_only_in_personal_center_never_market');
  assert.equal(checkMembershipAccountMerge(merge({
    source: { userId: 'u-src', tier: 'free', termSource: 'paid',
      storageUsedBytes: 0 } })).reason, 'source_free_has_no_paid_term');
});
test('idempotent mergeId, reuse with different accounts rejected', () => {
  const prev = { mergeId: 'm1', sourceUserId: 'u-src',
    targetUserId: 'u-tgt' };
  const r = checkMembershipAccountMerge(merge({ previousMerge: prev }));
  assert.equal(r.ok, true); assert.equal(r.decision, 'already_merged');
  assert.equal(r.mergeExecuted, false);
  assert.equal(checkMembershipAccountMerge(merge({
    previousMerge: { ...prev, targetUserId: 'u-other' } })).reason,
    'merge_id_reused_with_different_accounts');
});
test('policy forbids stacking, deletion, silent or cross-owner merge', () => {
  const bad = validateAccountMergePolicy({ stackPaidTerms: true,
    deleteSourceData: true, silentMerge: true, mergeDifferentOwners: true,
    cashOutOverlap: true, keepBothAutoRenew: true,
    consentWindowMinutes: 1 });
  assert.equal(bad.ok, false); assert.equal(bad.errors.length, 7);
  assert.equal(checkMembershipAccountMerge(merge(
    { policy: { stackPaidTerms: true } })).reason, 'invalid_policy');
  const ok = validateAccountMergePolicy({ consentWindowMinutes: 60 });
  assert.equal(ok.ok, true); assert.equal(ok.consentWindowMinutes, 60);
});
test('credential fields rejected by name only, never echoed', () => {
  const r = checkMembershipAccountMerge(merge({
    source: { userId: 'u-src', tier: 'free', termSource: 'none',
      storageUsedBytes: 0, password: 'x' } }));
  assert.equal(r.ok, false); assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'password');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
test('expired paid terms do not resurrect through merge', () => {
  const r = checkMembershipAccountMerge(merge({
    source: { userId: 'u-src', tier: 'advanced', termSource: 'paid',
      termEndsAt: '2026-12-01T00:00:00+08:00', storageUsedBytes: 0 },
    target: { userId: 'u-tgt', tier: 'free', termSource: 'none',
      storageUsedBytes: 0 } }));
  assert.equal(r.ok, true); assert.equal(r.effectiveTier, 'free');
  assert.equal(r.segments.length, 0);
});
