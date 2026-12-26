'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkMembershipBundle, validateBundlePolicy } =
  require('../scripts/membership_bundle_check.js');

const END = '2027-01-25T00:00:00+08:00';
const base = () => ({
  userId: 'u-1', bundleId: 'b-1', venue: 'shop',
  requestedAt: '2026-12-25T00:00:00+08:00',
  items: [
    { itemId: 'm-1', kind: 'membership', tier: 'medium',
      termKind: 'paid_new', priceCents: 3500, currency: 'USD',
      individuallyAvailable: true, endsAt: END },
    { itemId: 'd-1', kind: 'data_interface', priceCents: 1000,
      currency: 'USD', individuallyAvailable: true, endsAt: END },
    { itemId: 'a-1', kind: 'addon', priceCents: 501,
      currency: 'USD', individuallyAvailable: true, endsAt: END },
  ],
  discountBps: 1000, declaredSubtotalCents: 5001,
  declaredTotalCents: 4501, explicitConsent: true,
  consentTotalCents: 4501, consentCurrency: 'USD',
  paymentConfirmed: true, orderId: 'ord-1',
});

test('ready: derived totals, allocations sum to total', () => {
  const r = checkMembershipBundle(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'ready_to_grant_bundle');
  assert.equal(r.subtotalCents, 5001);
  assert.equal(r.discountCents, 500);
  assert.equal(r.totalCents, 4501);
  assert.equal(r.allocations.reduce(
    (s, a) => s + a.allocatedCents, 0), 4501);
  assert.equal(r.bundleGranted, false);
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
});
test('policy: forced / not-individual / stacking / matrix rejected',
  () => {
    const r = validateBundlePolicy({ forcedBundle: true,
      itemsNotSoldIndividually: true, stackWithCoupon: true,
      includeMatrixSocial: true });
    assert.equal(r.ok, false);
    assert.equal(r.errors.length, 4);
    assert.equal(validateBundlePolicy(
      { maxDiscountBps: 3001 }).ok, false);
  });
test('item not individually available stops (never forced)', () => {
  const b = base();
  b.items[1].individuallyAvailable = false;
  assert.equal(checkMembershipBundle(b).reason,
    'every_item_must_be_individually_available');
});
test('discount never stacks with coupon/loyalty/verified', () => {
  for (const k of ['couponApplied', 'loyaltyApplied',
    'verifiedDiscountApplied'])
    assert.equal(checkMembershipBundle(
      { ...base(), [k]: true }).reason,
      'bundle_discount_never_stacks');
});
test('discount over cap stops; host may configure within bounds',
  () => {
    assert.equal(checkMembershipBundle(
      { ...base(), discountBps: 1501 }).reason,
      'discount_bps_out_of_bounds');
    const b = { ...base(), discountBps: 2000,
      policy: { maxDiscountBps: 2500 },
      declaredTotalCents: 4001, consentTotalCents: 4001 };
    assert.equal(checkMembershipBundle(b).ok, true);
  });
test('exactly one paid membership; free/trial never bundled', () => {
  const b = base(); b.items[0].tier = 'free';
  assert.equal(checkMembershipBundle(b).reason,
    'free_tier_never_bundled');
  const c = base(); c.items[0].termKind = 'trial';
  assert.equal(checkMembershipBundle(c).reason,
    'trial_or_gift_term_never_bundled');
  const d = base();
  d.items.push({ ...d.items[0], itemId: 'm-2' });
  assert.equal(checkMembershipBundle(d).reason,
    'exactly_one_membership_item');
});
test('same currency and co-term required', () => {
  const b = base(); b.items[1].currency = 'EUR';
  assert.equal(checkMembershipBundle(b).reason,
    'all_items_same_currency');
  const c = base();
  c.items[1].endsAt = '2027-02-25T00:00:00+08:00';
  assert.equal(checkMembershipBundle(c).reason,
    'bundle_items_must_be_co_term');
});
test('declared totals mismatch stops with derived numbers', () => {
  const r = checkMembershipBundle(
    { ...base(), declaredTotalCents: 1 });
  assert.equal(r.reason, 'declared_total_mismatch');
  assert.equal(r.totalCents, 4501);
});
test('consent bound to total+currency; payment+order required',
  () => {
    assert.equal(checkMembershipBundle(
      { ...base(), consentTotalCents: 4500 }).reason,
      'explicit_consent_bound_to_total_and_currency');
    assert.equal(checkMembershipBundle(
      { ...base(), paymentConfirmed: false }).reason,
      'payment_confirmed_and_order_id_required');
    assert.equal(checkMembershipBundle(
      { ...base(), autoRenew: true }).reason,
      'auto_renew_needs_fresh_consent');
  });
test('admin/banned/debt/market/forbidden stop; charge stays 0',
  () => {
    assert.equal(checkMembershipBundle(
      { ...base(), isAdmin: true }).reason,
      'admin_superset_no_bundle_needed');
    assert.equal(checkMembershipBundle(
      { ...base(), venue: 'market' }).reason,
      'bundle_only_in_shop_never_market');
    const r = checkMembershipBundle(
      { ...base(), nested: { apiKey: 'x' } });
    assert.equal(r.reason, 'forbidden_field_rejected');
    assert.equal(r.field, 'apiKey');
    assert.equal(r.charge, 0);
  });
