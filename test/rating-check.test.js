'use strict';
const assert = require('node:assert');
const { DEFAULT_COMMISSION_RATE, validateRatingPolicy,
  checkRatingSubmit, checkRatingModeration,
  summarizeRatings } = require('../src/lib/rating_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const buy = { buyerId: 'u1', sellerId: 's1', productId: 'p1',
  orderId: 'o1', purchaseStatus: 'completed', stars: 5, text: '好用' };
t('default commission ten configurable rating does not affect it', () => {
  assert.strictEqual(DEFAULT_COMMISSION_RATE, 0.10);
  const r = validateRatingPolicy({});
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.commission, 0.10);
  assert.strictEqual(r.developerShare, 0.9);
  assert.strictEqual(r.ratingAffectsCommission, false);
  assert.strictEqual(r.price, null);
});
t('custom commission rate disclosed', () => {
  const r = checkRatingSubmit({ ...buy, commissionRate: 0.2 });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.commission, 0.2);
  assert.strictEqual(r.developerShare, 0.8);
  assert.strictEqual(checkRatingSubmit({ ...buy, commissionRate: 1.5 }).ok,
    false);
});
t('only verified purchase can rate', () => {
  for (const purchaseStatus of ['pending', 'refunded', undefined]) {
    assert.strictEqual(
      checkRatingSubmit({ ...buy, purchaseStatus }).reason,
      'verified_purchase_only');
  }
});
t('seller self rating forbidden', () => {
  assert.strictEqual(
    checkRatingSubmit({ ...buy, buyerId: 's1' }).reason,
    'seller_self_rating_forbidden');
});
t('one rating per order', () => {
  assert.strictEqual(checkRatingSubmit(
    { ...buy, existingRatingOrderId: 'o1' }).reason,
    'one_rating_per_order');
});
t('stars integer one to five', () => {
  for (const stars of [0, 6, 4.5, '5', undefined]) {
    assert.strictEqual(checkRatingSubmit({ ...buy, stars }).ok, false);
  }
  assert.strictEqual(checkRatingSubmit({ ...buy, stars: 1 }).ok, true);
});
t('paid incentive rating forbidden', () => {
  assert.strictEqual(
    checkRatingSubmit({ ...buy, paidIncentive: true }).reason,
    'paid_ratings_forbidden');
  assert.strictEqual(validateRatingPolicy(
    { paidRatingsAllowed: true }).ok, false);
});
t('edit within host window only', () => {
  const edit = { ...buy, isEdit: true, existingRatingOrderId: 'o1' };
  assert.strictEqual(checkRatingSubmit(
    { ...edit, daysSinceRating: 3, editWindowDays: 7 }).decision,
    'rating_edit_intent');
  assert.strictEqual(checkRatingSubmit(
    { ...edit, daysSinceRating: 9, editWindowDays: 7 }).reason,
    'rating_edit_window_closed');
  assert.strictEqual(checkRatingSubmit(edit).ok, false);
});
t('seller replies but cannot delete', () => {
  const reply = checkRatingModeration({ action: 'seller_reply',
    ratingId: 'r1', actorId: 's1', sellerId: 's1', text: '谢谢' });
  assert.strictEqual(reply.decision, 'seller_reply_intent');
  assert.strictEqual(reply.ratingDeleted, false);
  assert.strictEqual(checkRatingModeration({ action: 'delete',
    ratingId: 'r1', actorRole: 'seller', actorId: 's1' }).reason,
    'seller_cannot_delete_rating');
});
t('platform removal needs reason audit notify appeal', () => {
  assert.strictEqual(checkRatingModeration({ action: 'remove',
    ratingId: 'r1', actorRole: 'platform' }).ok, false);
  const r = checkRatingModeration({ action: 'remove', ratingId: 'r1',
    actorRole: 'platform', reasonCode: 'abuse', auditId: 'a1' });
  assert.strictEqual(r.decision, 'platform_removal_intent');
  assert.strictEqual(r.authorNotified, true);
  assert.strictEqual(r.appealable, true);
});
t('summary honest empty and distribution', () => {
  const empty = summarizeRatings({ starsList: [] });
  assert.strictEqual(empty.average, null);
  assert.strictEqual(empty.emptyHonest, true);
  const r = summarizeRatings({ starsList: [5, 4, 5, 1] });
  assert.strictEqual(r.count, 4);
  assert.strictEqual(r.average, 3.75);
  assert.deepStrictEqual(r.distribution, [1, 0, 0, 1, 2]);
  assert.strictEqual(summarizeRatings({ starsList: [9] }).ok, false);
});
t('credential and payment fields rejected not echoed', () => {
  const r = checkRatingSubmit({ ...buy, apiKey: 'x' });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.strictEqual(JSON.stringify(r).includes('"x"'), false);
  assert.strictEqual(checkRatingSubmit({ ...buy, price: 100 }).ok, false);
});
t('policy rejects seller delete and commission linkage', () => {
  assert.strictEqual(validateRatingPolicy(
    { sellerCanDeleteRating: true }).ok, false);
  assert.strictEqual(validateRatingPolicy(
    { ratingAffectsCommission: true }).ok, false);
  assert.strictEqual(validateRatingPolicy({ adFee: 1 }).ok, false);
});
console.log(n + ' tests passed');
