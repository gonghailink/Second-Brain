'use strict';
const assert = require('node:assert');
const { validateListingReviewPolicy, checkListingReview,
  checkListingChange } = require('../src/lib/listing_review_check.js');
const base = { listingId: 'l1', sellerId: 'u1', listingState: 'pending_review',
  reviewerId: 'r1', reviewerRole: 'platform_reviewer', outcome: 'approve',
  category: 'skill', ownsRights: true, licenseType: 'proprietary',
  sellerCountry: 'US', targetCountries: ['US', 'GB'],
  compliance: { blockedCountries: ['KP'],
    restrictedCategoriesByCountry: { DE: ['data_product'] } },
  checklist: { category_ok: true, rights_license_ok: true,
    country_compliance_ok: true, description_truthful: true,
    no_credentials: true, no_personal_data: true } };
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
t('policy: self-approve / ai-final / auto-approve rejected', () => {
  assert.strictEqual(validateListingReviewPolicy({ sellerSelfApprove: true }).ok, false);
  assert.strictEqual(validateListingReviewPolicy({ aiFinalDecision: true }).ok, false);
  assert.strictEqual(validateListingReviewPolicy({ autoApproveOnSlaTimeout: true }).ok, false);
  assert.strictEqual(validateListingReviewPolicy({ price: 9 }).ok, false);
  assert.strictEqual(validateListingReviewPolicy({}).ok, true);
});
t('approve with full checklist, approved countries only', () => {
  const r = checkListingReview(base);
  assert.strictEqual(r.ok, true); assert.strictEqual(r.listingState, 'approved');
  assert.deepStrictEqual(r.approvedCountries, ['US', 'GB']);
  assert.strictEqual(r.expandCountriesRequiresReReview, true);
  assert.strictEqual(r.price, null); assert.strictEqual(r.sellable, 0);
});
t('seller cannot self-approve, non-platform cannot review', () => {
  assert.strictEqual(checkListingReview({ ...base, reviewerId: 'u1' }).reason,
    'no_seller_self_approve');
  assert.strictEqual(checkListingReview({ ...base, reviewerRole: 'seller' }).ok, false);
  assert.strictEqual(checkListingReview({ ...base, reviewerIsAi: true }).ok, false);
});
t('only pending_review can be reviewed', () => {
  assert.strictEqual(checkListingReview({ ...base, listingState: 'approved' }).ok, false);
  assert.strictEqual(checkListingReview({ ...base, listingState: 'draft' }).ok, false);
});
t('checklist incomplete blocks approve, missing named', () => {
  const r = checkListingReview({ ...base,
    checklist: { ...base.checklist, description_truthful: false } });
  assert.strictEqual(r.ok, false); assert.deepStrictEqual(r.missing, ['description_truthful']);
});
t('red lines block approve even with checklist', () => {
  assert.strictEqual(checkListingReview({ ...base, containsCredentials: true }).ok, false);
  assert.strictEqual(checkListingReview({ ...base, containsPersonalData: true }).ok, false);
  assert.strictEqual(checkListingReview({ ...base, category: 'physical_goods' }).ok, false);
  assert.strictEqual(checkListingReview({ ...base, ownsRights: false }).ok, false);
});
t('country compliance rechecked at review', () => {
  const r = checkListingReview({ ...base, category: 'data_product',
    targetCountries: ['US', 'DE'] });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.country, 'DE');
  assert.strictEqual(checkListingReview({ ...base, compliance: undefined }).ok, false);
});
t('reject needs reason, notifies, appealable, data retained', () => {
  assert.strictEqual(checkListingReview({ ...base, outcome: 'reject' }).ok, false);
  const r = checkListingReview({ ...base, outcome: 'reject',
    rejectReason: 'misleading_description' });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.listingState, 'rejected');
  assert.strictEqual(r.appealable, true); assert.strictEqual(r.dataRetained, true);
});
t('request changes needs items, resubmit to pending', () => {
  assert.strictEqual(checkListingReview({ ...base, outcome: 'request_changes' }).ok, false);
  const r = checkListingReview({ ...base, outcome: 'request_changes',
    changeItems: ['fix license note'] });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.resubmitTo, 'pending_review');
});
t('sla overdue escalates, never auto-approves', () => {
  const r = checkListingReview({ ...base, pendingDays: 30 });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.overdue, true);
  const blocked = checkListingReview({ ...base, pendingDays: 30, checklist: {} });
  assert.strictEqual(blocked.ok, false);
});
t('material change sends approved listing to re-review', () => {
  const r = checkListingChange({ listingId: 'l1', listingState: 'approved',
    changes: ['typo_fix', 'target_countries'] });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.listingState, 'pending_review');
  assert.deepStrictEqual(r.materialChanges, ['target_countries']);
});
t('minor change keeps approved', () => {
  const r = checkListingChange({ listingId: 'l1', listingState: 'approved',
    changes: ['typo_fix', 'screenshot'] });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.listingState, 'approved');
});
t('change check guards state and empty changes', () => {
  assert.strictEqual(checkListingChange({ listingId: 'l1',
    listingState: 'pending_review', changes: ['category'] }).ok, false);
  assert.strictEqual(checkListingChange({ listingId: 'l1',
    listingState: 'approved', changes: [] }).ok, false);
});
t('credential and payment fields rejected, not echoed', () => {
  const r = checkListingReview({ ...base, apiKey: 'sk-x' });
  assert.strictEqual(r.ok, false); assert.strictEqual(JSON.stringify(r).includes('sk-x'), false);
  assert.strictEqual(checkListingReview({ ...base, price: 10 }).ok, false);
});
console.log(n + ' tests passed');
