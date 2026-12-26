'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { checkTax, validateTaxPolicy, taxIdFormatOk }
  = require('../src/lib/tax_check.js');

const evidenceDE = [{ type: 'billing_country', country: 'DE' },
  { type: 'ip_country', country: 'DE' }];
const base = { userId: 'u1', tier: 'entry', buyerType: 'consumer',
  buyerCountry: 'DE', sellerCountry: 'US', amountCents: 1500,
  priceMode: 'exclusive', rateBps: 1900, rateSource: 'host_table_v1',
  taxCollectionReady: true, evidence: evidenceDE };

test('consumer exclusive price derives tax at buyer-country rate', () => {
  const r = checkTax(base);
  assert.equal(r.ok, true); assert.equal(r.decision, 'platform_collects_tax');
  assert.equal(r.netCents, 1500); assert.equal(r.taxCents, 285);
  assert.equal(r.totalCents, 1785); assert.equal(r.reverseCharge, false);
  assert.equal(r.priceDisplayLabel, 'plus_tax');
  assert.equal(r.price, null); assert.equal(r.sellable, 0);
  assert.equal(r.charge, 0); assert.equal(r.destination, 'shop');
});
test('inclusive price derives net and tax, labels tax included', () => {
  const r = checkTax({ ...base, priceMode: 'inclusive', amountCents: 1785 });
  assert.equal(r.ok, true); assert.equal(r.netCents, 1500);
  assert.equal(r.taxCents, 285); assert.equal(r.totalCents, 1785);
  assert.equal(r.priceDisplayLabel, 'tax_included');
});
test('declared tax/total mismatch rejected with derived values', () => {
  const r = checkTax({ ...base, declaredTaxCents: 200 });
  assert.equal(r.ok, false); assert.equal(r.reason, 'declared_tax_mismatch');
  assert.equal(r.derivedTaxCents, 285);
  const r2 = checkTax({ ...base, declaredTotalCents: 1500 });
  assert.equal(r2.reason, 'declared_total_mismatch');
  assert.equal(r2.derivedTotalCents, 1785);
});
test('missing rate fails closed, never defaults to zero tax', () => {
  const { rateBps, ...noRate } = base;
  const r = checkTax(noRate);
  assert.equal(r.ok, false); assert.equal(r.reason, 'rate_not_configured');
});
test('zero rate needs explicit zero-rated reason', () => {
  const r = checkTax({ ...base, rateBps: 0 });
  assert.equal(r.reason, 'zero_rate_needs_reason');
  const ok = checkTax({ ...base, rateBps: 0, zeroRated: true,
    zeroRateReason: 'exempt_jurisdiction' });
  assert.equal(ok.ok, true); assert.equal(ok.taxCents, 0);
});
test('rate source required for traceability', () => {
  const { rateSource, ...noSrc } = base;
  assert.equal(checkTax(noSrc).reason, 'rate_source_required');
});
test('tax collection not ready blocks sale determination', () => {
  const r = checkTax({ ...base, taxCollectionReady: false });
  assert.equal(r.ok, false); assert.equal(r.reason, 'tax_collection_not_ready');
});
test('insufficient location evidence blocked', () => {
  const r = checkTax({ ...base, evidence: [evidenceDE[0]] });
  assert.equal(r.reason, 'insufficient_location_evidence');
  assert.equal(r.evidenceCount, 1); assert.equal(r.minEvidence, 2);
});
test('conflicting evidence needs review, duplicate type rejected', () => {
  const r = checkTax({ ...base, evidence: [evidenceDE[0],
    { type: 'ip_country', country: 'FR' }] });
  assert.equal(r.reason, 'evidence_conflict_needs_review');
  assert.equal(r.decision, 'review_required');
  const dup = checkTax({ ...base, evidence: [evidenceDE[0], evidenceDE[0]] });
  assert.equal(dup.reason, 'duplicate_evidence_type');
});
test('policy minEvidence configurable within bounds', () => {
  const r = checkTax({ ...base, evidence: [evidenceDE[0]],
    policy: { minEvidence: 1 } });
  assert.equal(r.ok, true);
  assert.equal(validateTaxPolicy({ minEvidence: 0 }).ok, false);
  assert.equal(validateTaxPolicy({ minEvidence: 4 }).ok, false);
});
test('hiding tax in policy rejected', () => {
  assert.equal(validateTaxPolicy({ hideTax: true }).reason,
    'tax_must_be_disclosed');
  assert.equal(checkTax({ ...base, policy: { hideTax: true } }).reason,
    'tax_must_be_disclosed');
});
test('business cross-border with verified tax id reverse-charges', () => {
  const r = checkTax({ ...base, buyerType: 'business',
    taxId: 'DE123456789', taxIdVerified: true, rateBps: undefined });
  assert.equal(r.ok, true); assert.equal(r.decision, 'reverse_charge');
  assert.equal(r.taxCents, 0); assert.equal(r.totalCents, 1500);
  assert.equal(r.reverseChargeNoteRequired, true);
  assert.equal(JSON.stringify(r).includes('DE123456789'), false);
});
test('reverse charge needs valid-format verified tax id', () => {
  const biz = { ...base, buyerType: 'business' };
  assert.equal(checkTax(biz).reason, 'reverse_charge_needs_valid_tax_id');
  assert.equal(checkTax({ ...biz, taxId: 'FR123456789',
    taxIdVerified: true }).reason, 'reverse_charge_needs_valid_tax_id');
  assert.equal(checkTax({ ...biz, taxId: 'DE123456789' }).reason,
    'reverse_charge_needs_verified_tax_id');
});
test('same-country business does not reverse-charge', () => {
  const r = checkTax({ ...base, buyerType: 'business',
    sellerCountry: 'DE', taxId: 'DE123456789', taxIdVerified: true });
  assert.equal(r.ok, true); assert.equal(r.decision, 'platform_collects_tax');
  assert.equal(r.taxCents, 285);
});
test('consumer never reverse-charges', () => {
  const r = checkTax({ ...base, taxId: 'DE123456789', reverseCharge: true });
  assert.equal(r.ok, false); assert.equal(r.reason, 'consumer_never_reverse_charge');
});
test('greek tax id EL prefix accepted for GR buyer', () => {
  assert.equal(taxIdFormatOk('EL123456789', 'GR'), true);
  assert.equal(taxIdFormatOk('GR123456789', 'GR'), false);
  assert.equal(taxIdFormatOk('DE123', 'DE'), false);
});
test('free tier no tax, paid tier zero amount rejected', () => {
  const r = checkTax({ ...base, tier: 'free', amountCents: 0 });
  assert.equal(r.ok, true); assert.equal(r.decision, 'no_tax');
  assert.equal(checkTax({ ...base, tier: 'free' }).reason,
    'free_must_stay_free');
  assert.equal(checkTax({ ...base, amountCents: 0 }).reason,
    'paid_tier_amount_must_be_positive');
});
test('admin superset not applicable', () => {
  const r = checkTax({ ...base, isAdmin: true });
  assert.equal(r.decision, 'not_applicable');
  assert.equal(r.reason, 'admin_superset_no_charge');
});
test('credential fields rejected without echo', () => {
  const r = checkTax({ ...base, nested: { apiKey: 'x' } });
  assert.equal(r.reason, 'credential_field_rejected');
  assert.equal(r.field, 'apiKey');
});
test('invalid country/amount/rate bounds rejected', () => {
  assert.equal(checkTax({ ...base, buyerCountry: 'de' }).reason,
    'invalid_country');
  assert.equal(checkTax({ ...base, amountCents: -1 }).reason,
    'invalid_amount');
  assert.equal(checkTax({ ...base, rateBps: 4001 }).reason,
    'rate_not_configured');
  assert.equal(checkTax({ ...base, rateBps: 19.5 }).reason,
    'rate_not_configured');
});
