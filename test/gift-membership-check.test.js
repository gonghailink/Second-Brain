'use strict';
const assert = require('node:assert');
const { validateGiftPolicy, issueGift, redeemGift, revokeGift } =
  require('../src/lib/gift_membership_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const issue = (over = {}) => issueGift({ giftId: 'g1', buyerId: 'buyer',
  recipientId: 'friend', tier: 'medium',
  issuedAt: '2026-12-24T23:00:00+08:00', paymentConfirmed: true, ...over });
const redeem = (over = {}) => redeemGift({ giftId: 'g1',
  recipientId: 'friend', actorId: 'friend', state: 'issued',
  tier: 'medium', currentTier: 'free',
  redeemedAt: '2026-12-25T23:00:00+08:00',
  redeemBy: '2027-03-24T23:00:00+08:00', ...over });

t('policy clean', () => assert.strictEqual(validateGiftPolicy({}).ok, true));
t('policy rejects market silent revoke cashout transfer downgrade forfeit delete bypass prepay', () => {
  const r = validateGiftPolicy({ giftAtMarket: true,
    silentApplyToRecipient: true, revokeAfterRedeemByBuyer: true,
    recipientCashOut: true, transferableAfterRedeem: true,
    downgradeRecipientOnRedeem: true, forfeitPaidTimeOnRedeem: true,
    deleteDataOnGiftExpiry: true, giftBypassesReservedOff: true,
    issueBeforePaymentConfirmed: true });
  assert.strictEqual(r.errors.length, 10); });
t('policy config bounds enforced', () => {
  assert.strictEqual(validateGiftPolicy({ durationDays: 0 }).ok, false);
  assert.strictEqual(validateGiftPolicy({ durationDays: 367 }).ok, false);
  assert.strictEqual(validateGiftPolicy({ redeemWindowDays: 1.5 }).ok, false);
  assert.strictEqual(validateGiftPolicy(
    { durationDays: 90, redeemWindowDays: 30 }).ok, true); });
t('issue after payment sends code with redeem window', () => {
  const r = issue();
  assert.strictEqual(r.decision, 'issue_gift');
  assert.strictEqual(r.state, 'issued');
  assert.strictEqual(r.durationDays, 30);
  assert.strictEqual(r.redeemBy, '2027-03-24T15:00:00.000Z');
  assert.strictEqual(r.charge, 0); assert.strictEqual(r.price, null);
  assert.strictEqual(r.sellable, 0); });
t('issue requires payment confirmation', () =>
  assert.strictEqual(issue({ paymentConfirmed: false }).reason,
    'payment_confirmation_required'));
t('gift to self rejected use activation', () =>
  assert.strictEqual(issue({ recipientId: 'buyer' }).reason,
    'gift_to_self_use_activation'));
t('gift free tier rejected', () =>
  assert.strictEqual(issue({ tier: 'free' }).reason, 'gift_paid_tier_only'));
t('gift at market rejected', () =>
  assert.strictEqual(issue({ source: 'market' }).reason,
    'gift_at_shop_never_market'));
t('duplicate gift id idempotent', () =>
  assert.strictEqual(issue({ knownGiftIds: ['g1'] }).decision,
    'duplicate_gift_idempotent'));
t('redeem free recipient upgrades switches auto open', () => {
  const r = redeem();
  assert.strictEqual(r.decision, 'redeem_upgrade');
  assert.strictEqual(r.effectiveTier, 'medium');
  assert.strictEqual(r.manualSteps, 0);
  assert.ok(r.opened.length > 0); assert.strictEqual(r.closed.length, 0);
  assert.strictEqual(r.newPeriodEnd, '2027-01-24T15:00:00.000Z');
  assert.strictEqual(r.dataRetained, true); assert.strictEqual(r.cashOut, 0); });
t('redeem advanced gift matrix reserved still off', () => {
  const r = redeem({ tier: 'advanced' });
  assert.strictEqual(r.effectiveTier, 'advanced');
  assert.ok(r.reservedStillOff.length > 0); });
t('redeem lower gift extends higher tier never downgrades', () => {
  const r = redeem({ tier: 'entry', currentTier: 'advanced',
    currentPeriodEnd: '2027-01-10T23:00:00+08:00' });
  assert.strictEqual(r.decision, 'redeem_extend');
  assert.strictEqual(r.effectiveTier, 'advanced');
  assert.strictEqual(r.newPeriodEnd, '2027-02-09T15:00:00.000Z'); });
t('redeem upgrade keeps later paid period end', () => {
  const r = redeem({ currentTier: 'entry',
    currentPeriodEnd: '2027-06-01T23:00:00+08:00' });
  assert.strictEqual(r.decision, 'redeem_upgrade');
  assert.strictEqual(r.effectiveTier, 'medium');
  assert.strictEqual(r.newPeriodEnd, '2027-06-01T15:00:00.000Z'); });
t('only recipient redeems personally', () =>
  assert.strictEqual(redeem({ actorId: 'buyer' }).reason,
    'recipient_redeems_personally'));
t('duplicate redeem idempotent no double extension', () =>
  assert.strictEqual(redeem({ state: 'redeemed' }).decision,
    'duplicate_redeem_idempotent'));
t('expired code not redeemable go shop', () => {
  const r = redeem({ redeemedAt: '2027-04-01T23:00:00+08:00' });
  assert.strictEqual(r.decision, 'gift_code_expired');
  assert.strictEqual(r.repurchaseGoTo, 'shop'); });
t('revoked code not redeemable', () =>
  assert.strictEqual(redeem({ state: 'revoked' }).decision,
    'gift_not_redeemable'));
t('revoke before redeem refunds buyer', () => {
  const r = revokeGift({ giftId: 'g1', buyerId: 'buyer',
    actorId: 'buyer', state: 'issued' });
  assert.strictEqual(r.decision, 'revoke_gift_refund_buyer');
  assert.strictEqual(r.refundTo, 'buyer'); });
t('revoke after redeem denied recipient keeps tier', () => {
  const r = revokeGift({ giftId: 'g1', buyerId: 'buyer',
    actorId: 'buyer', state: 'redeemed' });
  assert.strictEqual(r.decision, 'revoke_denied_after_redeem');
  assert.strictEqual(r.refund, 0); });
t('only buyer revokes own unredeemed gift', () =>
  assert.strictEqual(revokeGift({ giftId: 'g1', buyerId: 'buyer',
    actorId: 'friend', state: 'issued' }).reason,
    'buyer_revokes_own_gift_only'));
t('credential fields rejected not echoed', () => {
  const r = issue({ giftCodeValue: 'x' });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.strictEqual(r.field, 'giftCodeValue'); });
console.log(`gift_membership_check ${n} tests passed`);
