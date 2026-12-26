'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkMembershipCheckoutPreview,
  validateCheckoutPreviewPolicy } =
  require('../src/lib/membership_checkout_preview_check.js');
function quote(over = {}) {
  // 1500 − 150 券 − 300 抵扣 + 90 税 = 1140
  return { userId: 'u1', tier: 'entry', intervalMonths: 1, currency: 'USD',
    quoteId: 'q1', issuedAt: '2026-12-25T00:00:00+08:00',
    expiresAt: '2026-12-25T00:30:00+08:00',
    checkedAt: '2026-12-25T00:10:00+08:00',
    subtotalCents: 1500, couponDiscountCents: 150,
    creditAppliedCents: 300, taxCents: 90, declaredTotalCents: 1140,
    ...over };
}
test('valid preview assembles total, charges and grants nothing', () => {
  const r = checkMembershipCheckoutPreview(quote());
  assert.equal(r.ok, true); assert.equal(r.decision, 'preview_valid');
  assert.equal(r.totalCents, 1140); assert.equal(r.consentBound, false);
  assert.equal(r.charge, 0); assert.equal(r.price, null);
  assert.equal(r.sellable, 0); assert.equal(r.destination, 'shop');
  assert.equal(r.membershipGranted, false);
  assert.equal(r.couponBurned, false); assert.equal(r.creditDeducted, false);
});
test('declared total must equal derived, mismatch gives derived', () => {
  const r = checkMembershipCheckoutPreview(quote({ declaredTotalCents: 1100 }));
  assert.equal(r.reason, 'total_mismatch');
  assert.equal(r.derivedTotalCents, 1140);
  assert.equal(checkMembershipCheckoutPreview(
    quote({ declaredTotalCents: 11.4 })).reason, 'declared_total_required');
  assert.equal(checkMembershipCheckoutPreview(
    quote({ subtotalCents: 0 })).reason,
    'subtotal_must_be_positive_integer_cents');
});
test('coupon and loyalty never stack, policy cannot allow', () => {
  assert.equal(checkMembershipCheckoutPreview(
    quote({ loyaltyDiscountCents: 100 })).reason,
    'coupon_and_loyalty_never_stack');
  assert.equal(validateCheckoutPreviewPolicy(
    { stackCouponAndLoyalty: true }).ok, false);
  assert.equal(validateCheckoutPreviewPolicy(
    { chargeOnPreview: true }).ok, false);
  assert.equal(validateCheckoutPreviewPolicy(
    { hiddenFees: true }).ok, false);
  assert.equal(validateCheckoutPreviewPolicy(
    { autoExtendQuote: true }).ok, false);
});
test('discount cannot zero out, credit cannot exceed amount due', () => {
  assert.equal(checkMembershipCheckoutPreview(quote(
    { couponDiscountCents: 1500, creditAppliedCents: 0 })).reason,
    'discount_must_not_zero_out_subtotal');
  assert.equal(checkMembershipCheckoutPreview(quote(
    { creditAppliedCents: 1351 })).reason,
    'credit_exceeds_amount_due_before_tax');
  const full = checkMembershipCheckoutPreview(quote(
    { creditAppliedCents: 1350, declaredTotalCents: 90 }));
  assert.equal(full.ok, true); assert.equal(full.totalCents, 90);
});
test('zero tax must state reason, tax comes from host', () => {
  assert.equal(checkMembershipCheckoutPreview(quote(
    { taxCents: 0, declaredTotalCents: 1050 })).reason,
    'zero_tax_must_state_reason');
  assert.equal(checkMembershipCheckoutPreview(quote(
    { taxCents: 0, taxZeroReason: 'reverse_charge_verified',
      declaredTotalCents: 1050 })).ok, true);
  const noTax = quote(); delete noTax.taxCents;
  assert.equal(checkMembershipCheckoutPreview(noTax).reason,
    'tax_cents_required_from_host');
});
test('quote expiry bounded, expired means requote not extend', () => {
  assert.equal(checkMembershipCheckoutPreview(quote(
    { checkedAt: '2026-12-25T00:31:00+08:00' })).reason,
    'quote_expired_requote_required');
  assert.equal(checkMembershipCheckoutPreview(quote(
    { expiresAt: '2026-12-25T02:00:00+08:00' })).reason,
    'quote_ttl_exceeded');
  assert.equal(checkMembershipCheckoutPreview(quote(
    { expiresAt: '2026-12-25T02:00:00+08:00',
      policy: { maxQuoteTtlMinutes: 120 } })).ok, true);
  assert.equal(validateCheckoutPreviewPolicy(
    { maxQuoteTtlMinutes: 999 }).ok, false);
  assert.equal(checkMembershipCheckoutPreview(quote(
    { checkedAt: '2026-12-24T23:59:00+08:00' })).reason,
    'quote_not_yet_issued');
  assert.equal(checkMembershipCheckoutPreview(quote(
    { issuedAt: '2026-12-25T00:00:00' })).reason,
    'timestamps_must_carry_timezone');
});
test('consent binds exact total and currency inside validity', () => {
  const ok = checkMembershipCheckoutPreview(quote({ consent:
    { totalCents: 1140, currency: 'USD', at: '2026-12-25T00:12:00+08:00' } }));
  assert.equal(ok.decision, 'preview_confirmed_ready');
  assert.equal(ok.consentBound, true); assert.equal(ok.charge, 0);
  assert.equal(checkMembershipCheckoutPreview(quote({ consent:
    { totalCents: 1200, currency: 'USD',
      at: '2026-12-25T00:12:00+08:00' } })).reason,
    'consent_total_mismatch_reconsent_required');
  assert.equal(checkMembershipCheckoutPreview(quote({ consent:
    { totalCents: 1140, currency: 'EUR',
      at: '2026-12-25T00:12:00+08:00' } })).reason,
    'consent_total_mismatch_reconsent_required');
  assert.equal(checkMembershipCheckoutPreview(quote({ consent:
    { totalCents: 1140, currency: 'USD',
      at: '2026-12-25T00:40:00+08:00' } })).reason,
    'consent_outside_quote_validity');
});
test('same quote id idempotent, reused id with new terms refused', () => {
  const prev = { quoteId: 'q1', declaredTotalCents: 1140,
    currency: 'USD', tier: 'entry' };
  assert.equal(checkMembershipCheckoutPreview(
    quote({ previousQuote: prev })).decision, 'already_previewed');
  assert.equal(checkMembershipCheckoutPreview(quote(
    { previousQuote: { ...prev, declaredTotalCents: 999 } })).reason,
    'quote_id_reused_with_different_terms');
});
test('free, admin, market venue and bad shapes refused', () => {
  assert.equal(checkMembershipCheckoutPreview(
    quote({ tier: 'free' })).reason, 'free_tier_no_checkout');
  assert.equal(checkMembershipCheckoutPreview(
    quote({ isAdmin: true })).reason, 'admin_superset_no_checkout');
  assert.equal(checkMembershipCheckoutPreview(
    quote({ venue: 'market' })).reason,
    'checkout_only_in_shop_never_market');
  assert.equal(checkMembershipCheckoutPreview(
    quote({ tier: 'vip' })).reason, 'unknown_tier');
  assert.equal(checkMembershipCheckoutPreview(
    quote({ intervalMonths: 2 })).reason, 'unknown_billing_interval');
  assert.equal(checkMembershipCheckoutPreview(
    quote({ currency: 'usd' })).reason, 'currency_must_be_iso3_uppercase');
  assert.equal(checkMembershipCheckoutPreview(
    quote({ couponDiscountCents: -1 })).reason,
    'discount_must_be_nonnegative_cents');
});
test('credential fields rejected without echo', () => {
  const r = checkMembershipCheckoutPreview(
    { ...quote(), nested: { cardNumber: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'cardNumber');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
