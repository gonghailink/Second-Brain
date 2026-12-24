'use strict';
/** rating_check.js — 开发者商品评价校验（纯逻辑）
 * 分工：commission 管卖出抽多少；payout 管开发者提款；
 * refund 管退款；product_click 管好奇点开；本件专管买完
 * 之后评价真不真、谁能改删、会不会被刷。
 * 口径：只有真实成交买家能评、一单一条；卖家不能删评/
 * 买评/自评；平台下架评价须违规理由+审计；评价不改变
 * 抽成（默认 commission=0.10，商店设置可配置并明示，
 * 没卖不收、不收广告费）；判定只到 intent，price=null。 */
const { DEFAULT_COMMISSION_RATE, isValidCommissionRate,
  commissionTerms } = require('./market_logic.js');
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') {
      const hit = hasCredentialField(v); if (hit) return hit;
    }
  }
  return null;
}
function base(input) {
  const rate = input.commissionRate === undefined
    ? DEFAULT_COMMISSION_RATE : input.commissionRate;
  const terms = commissionTerms(rate);
  return { commission: terms ? terms.commission : null,
    developerShare: terms ? terms.developerShare : null,
    commissionConfigurable: true, settingHome: 'shop_settings',
    disclosed: true, adFee: 0, listingFee: 0, chargeOnNoSale: 0,
    ratingAffectsCommission: false, price: null, executed: false };
}
function stop(reason, input, extra) {
  return { decision: 'stop', ok: false, reason, ...base(input), ...extra };
}
function rejectSensitive(input) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', input, { field: cred });
  if ('paymentMethod' in input || 'cardNumber' in input ||
      'bankAccount' in input || 'price' in input) {
    return stop('payment_fields_not_accepted', input);
  }
  if (input.commissionRate !== undefined &&
      !isValidCommissionRate(input.commissionRate)) {
    return stop('commission_rate_invalid_default_0_10_configurable', input);
  }
  return null;
}
/** 政策校验：真买家才评、卖家不删不买、评价不挂钩抽成。 */
function validateRatingPolicy(p = {}) {
  const errors = [];
  if (p.verifiedPurchaseOnly === false) errors.push('verified_purchase_only');
  if (p.sellerCanDeleteRating) errors.push('seller_cannot_delete_rating');
  if (p.paidRatingsAllowed || p.sellerBuysRatings) {
    errors.push('paid_ratings_forbidden');
  }
  if (p.sellerSelfRatingAllowed) errors.push('seller_self_rating_forbidden');
  if (p.ratingAffectsCommission) {
    errors.push('rating_never_affects_commission');
  }
  if (p.platformRemovalWithoutReason) {
    errors.push('platform_removal_requires_reason_and_audit');
  }
  if (p.adFee !== undefined && p.adFee !== 0) errors.push('no_ad_fee');
  if (p.commissionRate !== undefined &&
      !isValidCommissionRate(p.commissionRate)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, ...base(p),
    verifiedPurchaseOnly: true, oneRatingPerOrder: true };
}
/** 发表/修改评价判定：一单一条，修改须在宿主配置窗口内。 */
function checkRatingSubmit(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  if (!input.buyerId || !input.sellerId || !input.productId ||
      !input.orderId) {
    return stop('buyer_seller_product_order_required', input);
  }
  if (input.buyerId === input.sellerId) {
    return stop('seller_self_rating_forbidden', input);
  }
  if (input.purchaseStatus !== 'completed') {
    return stop('verified_purchase_only', input);
  }
  if (input.existingRatingOrderId === input.orderId && !input.isEdit) {
    return stop('one_rating_per_order', input);
  }
  if (!Number.isInteger(input.stars) || input.stars < 1 ||
      input.stars > 5) {
    return stop('stars_integer_1_to_5_required', input);
  }
  const text = input.text === undefined ? '' : input.text;
  if (typeof text !== 'string' || [...text].length > 1000) {
    return stop('rating_text_max_1000_chars', input);
  }
  if (input.paidIncentive) return stop('paid_ratings_forbidden', input);
  if (input.isEdit) {
    if (!Number.isFinite(input.daysSinceRating) ||
        !Number.isFinite(input.editWindowDays) ||
        input.editWindowDays < 0) {
      return stop('edit_window_host_configured_required', input);
    }
    if (input.daysSinceRating > input.editWindowDays) {
      return stop('rating_edit_window_closed', input);
    }
  }
  return { decision: input.isEdit ? 'rating_edit_intent'
      : 'rating_submit_intent',
    ok: true, ...base(input), orderId: input.orderId,
    productId: input.productId, stars: input.stars,
    displayAnonymous: input.displayAnonymous === true,
    verifiedPurchase: true };
}
/** 卖家回复/平台下架判定：卖家只回复不删，平台下架须理由审计。 */
function checkRatingModeration(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  if (!input.ratingId) return stop('rating_id_required', input);
  if (input.action === 'seller_reply') {
    if (input.actorId !== input.sellerId) {
      return stop('only_seller_replies_to_own_product_rating', input);
    }
    if (typeof input.text !== 'string' || !input.text.trim() ||
        [...input.text].length > 1000) {
      return stop('seller_reply_text_required_max_1000', input);
    }
    return { decision: 'seller_reply_intent', ok: true, ...base(input),
      ratingId: input.ratingId, ratingDeleted: false };
  }
  if (input.action === 'delete' || input.action === 'remove') {
    if (input.actorRole !== 'platform') {
      return stop('seller_cannot_delete_rating', input);
    }
    if (!input.reasonCode || typeof input.reasonCode !== 'string' ||
        !input.auditId || typeof input.auditId !== 'string') {
      return stop('platform_removal_requires_reason_and_audit', input);
    }
    return { decision: 'platform_removal_intent', ok: true,
      ...base(input), ratingId: input.ratingId,
      reasonCode: input.reasonCode, auditId: input.auditId,
      authorNotified: true, appealable: true };
  }
  return stop('unknown_rating_action', input);
}
/** 评分汇总试算：只算已发表真评价，样本数明示，不藏差评。 */
function summarizeRatings(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const stars = input.starsList;
  if (!Array.isArray(stars) ||
      stars.some((s) => !Number.isInteger(s) || s < 1 || s > 5)) {
    return stop('stars_list_integers_1_to_5_required', input);
  }
  const count = stars.length;
  const average = count === 0 ? null
    : Math.round((stars.reduce((a, b) => a + b, 0) / count) * 100) / 100;
  return { decision: 'rating_summary', ok: true, ...base(input),
    count, average, emptyHonest: count === 0,
    distribution: [1, 2, 3, 4, 5].map((s) =>
      stars.filter((x) => x === s).length) };
}
module.exports = { DEFAULT_COMMISSION_RATE, validateRatingPolicy,
  checkRatingSubmit, checkRatingModeration, summarizeRatings };
