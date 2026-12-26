'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipSupportPriority, validateSupportPolicy } =
  require('../src/lib/membership_support_priority_check.js');
function base(over = {}) {
  return { accountId: 'u1', ticketId: 't1', tier: 'medium',
    category: 'how_to', urgency: 3, hostSlaHours: 48,
    declaredScore: 50, declaredSlaHours: 48, ...over };
}
test('valid ordinary ticket: urgency base plus tier weight', () => {
  const r = checkMembershipSupportPriority(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_queue');
  assert.equal(r.derivedScore, 50);
  assert.equal(r.tierWeightApplied, 20);
  assert.equal(r.essential, false);
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.priorityGranted, false);
  assert.equal(r.queueJumpSold, false);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('essential never ranked by tier: free equals advanced', () => {
  const free = checkMembershipSupportPriority(base({
    tier: 'free', category: 'billing', urgency: 1,
    declaredScore: 80 }));
  const adv = checkMembershipSupportPriority(base({
    tier: 'advanced', category: 'billing', urgency: 1,
    declaredScore: 80 }));
  assert.equal(free.ok, true); assert.equal(adv.ok, true);
  assert.equal(free.derivedScore, adv.derivedScore);
  assert.equal(free.tierWeightApplied, 0);
  assert.equal(adv.tierWeightApplied, 0);
  assert.equal(free.essential, true);
});
test('policy bans paywall, no-free-support, sold queue jump', () => {
  for (const p of [{ paywallEssentialSupport: true },
      { freeNoSupport: true }, { sellQueueJump: true },
      { essentialByTier: true }, { negativeFreeWeight: true }]) {
    assert.equal(validateSupportPolicy(p).ok, false);
    assert.equal(checkMembershipSupportPriority(
      base({ policy: p })).reason, 'invalid_policy');
  }
});
test('weights bounded monotonic with free zero', () => {
  assert.equal(validateSupportPolicy(
    { weights: { free: 5 } }).ok, false);
  assert.equal(validateSupportPolicy(
    { weights: { entry: 40, medium: 20 } }).ok, false);
  assert.equal(validateSupportPolicy(
    { weights: { advanced: 51 } }).ok, false);
  const ok = validateSupportPolicy(
    { weights: { entry: 5, medium: 5, advanced: 15 } });
  assert.equal(ok.ok, true);
  assert.equal(ok.weights.medium, 5);
});
test('queue jump never sold, expedite fee rejected', () => {
  assert.equal(checkMembershipSupportPriority(
    base({ paidQueueJump: true })).reason,
    'queue_jump_never_sold');
  assert.equal(checkMembershipSupportPriority(
    base({ expediteFeeCents: 500 })).reason,
    'queue_jump_never_sold');
});
test('declared score and sla must match derived/host values', () => {
  const r = checkMembershipSupportPriority(
    base({ declaredScore: 99 }));
  assert.equal(r.reason, 'declared_score_mismatch');
  assert.equal(r.derivedScore, 50);
  const s = checkMembershipSupportPriority(
    base({ declaredSlaHours: 24 }));
  assert.equal(s.reason, 'declared_sla_mismatch');
  assert.equal(s.derivedSlaHours, 48);
  assert.equal(checkMembershipSupportPriority(
    base({ hostSlaHours: 721 })).reason,
    'host_sla_hours_required_within_policy_cap');
});
test('banned account keeps appeal and safety, not how_to', () => {
  assert.equal(checkMembershipSupportPriority(base({
    accountBanned: true })).reason,
    'banned_account_use_appeal_or_safety_first');
  const r = checkMembershipSupportPriority(base({
    accountBanned: true, tier: 'free', category: 'appeal',
    urgency: 2, declaredScore: 80 }));
  assert.equal(r.ok, true);
});
test('idempotent ticket, reused id with new category rejected', () => {
  const r = checkMembershipSupportPriority(base({
    existingTicketId: 't1', existingCategory: 'how_to' }));
  assert.equal(r.decision, 'already_queued');
  assert.equal(checkMembershipSupportPriority(base({
    existingTicketId: 't1', existingCategory: 'billing' })).reason,
    'ticket_id_reused_with_different_category');
});
test('score capped at 100, urgency bounded, venue shop only', () => {
  const r = checkMembershipSupportPriority(base({
    tier: 'advanced', urgency: 5, declaredScore: 80 }));
  assert.equal(r.derivedScore, 80);
  const e = checkMembershipSupportPriority(base({
    category: 'safety', urgency: 5, declaredScore: 80 }));
  assert.equal(e.derivedScore, 80);
  assert.equal(checkMembershipSupportPriority(
    base({ urgency: 6 })).reason,
    'urgency_must_be_integer_1_to_5');
  assert.equal(checkMembershipSupportPriority(
    base({ venue: 'market' })).reason,
    'support_upgrade_only_in_shop_never_market');
});
test('admin internal channel, unknown tier/category, credential', () => {
  assert.equal(checkMembershipSupportPriority(
    base({ isAdmin: true })).reason,
    'admin_superset_uses_internal_channel');
  assert.equal(checkMembershipSupportPriority(
    base({ tier: 'vip' })).reason, 'unknown_tier');
  assert.equal(checkMembershipSupportPriority(
    base({ category: 'sales' })).reason,
    'unknown_support_category');
  const r = checkMembershipSupportPriority(
    base({ nested: { token: 'x' } }));
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
