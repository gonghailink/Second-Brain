'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkMembershipFamilyPlan, validateFamilyPolicy } =
  require('../src/lib/membership_family_plan_check.js');

const base = () => ({
  organizerId: 'org-1', memberId: 'mem-1', familyId: 'fam-1',
  organizerTier: 'medium', memberOwnTier: 'free',
  organizerTermKind: 'paid', venue: 'shop',
  requestedAt: '2026-12-25T00:00:00+08:00',
  organizerExpiresAt: '2027-01-25T00:00:00+08:00',
  organizerConsent: true, memberConsent: true,
  householdAttested: true, currentMemberIds: ['mem-2'],
  declaredSeatsAfter: 3,
});

test('ready: shares tier not data, benefit ends with organizer', () => {
  const r = checkMembershipFamilyPlan(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_join');
  assert.equal(r.effectiveTier, 'medium');
  assert.equal(r.derivedSeatsAfter, 3);
  assert.equal(r.organizerCanSeeMemberData, false);
  assert.equal(r.ownDataIsolated, true);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('policy: selling slots / seeing data / location all rejected', () => {
  const r = validateFamilyPolicy({ sellSlots: true,
    organizerSeesMemberData: true, locationTrackingRequired: true,
    minorWithoutGuardian: true });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 4);
});
test('only real paid eligible organizer; trial and entry stop', () => {
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    organizerTermKind: 'trial' }).reason,
    'only_real_paid_organizer_term_counts');
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    organizerTier: 'entry' }).reason,
    'organizer_tier_not_family_eligible');
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    organizerTier: 'entry',
    policy: { eligibleTiers: ['entry'] } }).ok, true);
});
test('member already paid never stacks', () => {
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    memberOwnTier: 'entry' }).reason,
    'member_already_paid_no_stacking');
});
test('slot resale stops; full family stops with derived seats', () => {
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    slotPriceCents: 100 }).reason, 'family_slots_never_sold');
  const r = checkMembershipFamilyPlan({ ...base(),
    currentMemberIds: ['a', 'b', 'c', 'd'],
    declaredSeatsAfter: undefined });
  assert.equal(r.reason, 'family_plan_full');
  assert.equal(r.derivedSeatsAfter, 6);
});
test('declared seats mismatch gives derived value', () => {
  const r = checkMembershipFamilyPlan({ ...base(),
    declaredSeatsAfter: 2 });
  assert.equal(r.reason, 'declared_seats_mismatch');
  assert.equal(r.derivedSeatsAfter, 3);
});
test('minor needs guardian consent', () => {
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    isMinor: true }).reason, 'minor_requires_guardian_consent');
  assert.equal(checkMembershipFamilyPlan({ ...base(), isMinor: true,
    guardianConsent: true, guardianId: 'org-1' }).ok, true);
});
test('both consents and household attestation required', () => {
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    memberConsent: false }).reason,
    'both_sides_fresh_consent_required');
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    householdAttested: false }).reason,
    'household_attestation_required_no_location_proof');
});
test('expired organizer term stops; naive time stops', () => {
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    organizerExpiresAt: '2026-12-24T00:00:00+08:00' }).reason,
    'organizer_term_already_expired');
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    requestedAt: '2026-12-25T00:00:00' }).reason,
    'timezone_aware_times_required');
});
test('same family idempotent, other family stops', () => {
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    currentFamilyId: 'fam-1' }).decision, 'already_member');
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    currentFamilyId: 'fam-9' }).reason,
    'member_already_in_another_family');
});
test('switch cooldown derived eligible time', () => {
  const r = checkMembershipFamilyPlan({ ...base(),
    lastFamilyLeftAt: '2026-12-20T00:00:00+08:00' });
  assert.equal(r.reason, 'family_switch_cooldown');
  assert.equal(r.eligibleAt, '2027-01-18T16:00:00.000Z');
  assert.equal(checkMembershipFamilyPlan({ ...base(),
    lastFamilyLeftAt: '2026-11-01T00:00:00+08:00' }).ok, true);
});
test('credential and precise location fields rejected by name only', () => {
  const r = checkMembershipFamilyPlan({ ...base(),
    nested: { preciseLocation: 'x' } });
  assert.equal(r.reason, 'forbidden_field_rejected');
  assert.equal(r.field, 'preciseLocation');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
