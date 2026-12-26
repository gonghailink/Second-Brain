'use strict';
/** commission_check.js — 开发者商品卖出抽成校验（纯逻辑）
 * 分工：shop_tier 管套餐带开店/展示；promo_rotation 管上方
 * 推广位轮换；product_click 管好奇点开；本件专管卖出后
 * 平台抽多少、谁能改、怎样算。
 * 掌舵人 2026-12-24 22:36-22:39：开发者也不容易，不收
 * 广告费取消；上架/自然展示免费，卖出才抽分成、没卖不收；
 * 默认抽 10%、开发者 90%，数值不写死，商店设置可配置并明示。
 * 判定只到 intent/试算，不扣款不结算，price=null。 */
const { COMMISSION, DEFAULT_COMMISSION_RATE, isValidCommissionRate,
  commissionTerms } = require('./market_logic.js');
const SETTING_HOME = 'shop_settings';
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason,
    commission: DEFAULT_COMMISSION_RATE, commissionConfigurable: true,
    settingHome: SETTING_HOME, disclosed: true,
    adFee: 0, listingFee: 0, chargeOnNoSale: 0,
    price: null, executed: false, ...extra };
}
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
function rejectSensitive(input) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('paymentMethod' in input || 'cardNumber' in input ||
      'bankAccount' in input || 'price' in input) {
    return stop('payment_fields_not_accepted');
  }
  return null;
}
function rateOf(input) {
  return input.commissionRate === undefined
    ? DEFAULT_COMMISSION_RATE : input.commissionRate;
}
/** 政策校验：不收广告费/上架费，没卖不收，比例可配置明示。 */
function validateCommissionPolicy(p = {}) {
  const errors = [];
  if (p.adFee !== undefined && p.adFee !== 0) errors.push('no_ad_fee');
  if (p.listingFee !== undefined && p.listingFee !== 0) {
    errors.push('listing_free');
  }
  if (p.chargeOnNoSale || p.chargeOnClick || p.chargeOnView) {
    errors.push('commission_on_sale_only_no_sale_no_charge');
  }
  if (p.commissionConfigurable === false || p.hardcodedRate) {
    errors.push('rate_configurable_not_hardcoded');
  }
  if (p.disclosed === false || p.hiddenCommission) {
    errors.push('commission_must_be_disclosed_in_shop');
  }
  if (p.settingHome !== undefined && p.settingHome !== SETTING_HOME) {
    errors.push('setting_home_shop_settings');
  }
  if (p.retroactiveRateChange) errors.push('rate_change_not_retroactive');
  if (p.commissionRate !== undefined &&
      !isValidCommissionRate(p.commissionRate)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  const terms = commissionTerms(rateOf(p));
  return { ok: errors.length === 0, errors,
    commission: terms ? terms.commission : null,
    developerShare: terms ? terms.developerShare : null,
    commissionConfigurable: true, settingHome: SETTING_HOME,
    disclosed: true, adFee: 0, listingFee: 0, chargeOnNoSale: 0,
    price: null, executed: false };
}
/** 改比例判定：只平台在商店设置改，明示、留痕、只对之后生效。 */
function checkCommissionSetting(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  if (input.surface !== undefined && input.surface !== SETTING_HOME) {
    return stop('setting_home_shop_settings', { surface: input.surface });
  }
  if (input.actorRole !== 'platform') {
    return stop('only_platform_sets_commission_rate');
  }
  if (!isValidCommissionRate(input.commissionRate)) {
    return stop('commission_rate_invalid_default_0_10_configurable');
  }
  if (input.disclosed !== true) {
    return stop('commission_must_be_disclosed_in_shop');
  }
  if (!input.auditId || typeof input.auditId !== 'string') {
    return stop('rate_change_requires_audit_trail');
  }
  if (input.retroactive) return stop('rate_change_not_retroactive');
  const terms = commissionTerms(input.commissionRate);
  return { decision: 'set_rate_intent', ok: true,
    commission: terms.commission, developerShare: terms.developerShare,
    commissionConfigurable: true, settingHome: SETTING_HOME,
    disclosed: true, appliesTo: 'future_sales_only',
    auditId: input.auditId, adFee: 0, listingFee: 0,
    price: null, executed: false };
}
/** 卖出抽成试算：成交才抽，没卖/点击/查看恒 0；退款按比例退抽成。
 * 金额以分计整数试算，抽成向下取整、余数归开发者，两边和=成交额。
 * 比例取成交时快照，之后改比例不回溯。 */
function checkSaleCommission(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const rate = rateOf(input);
  if (!isValidCommissionRate(rate)) {
    return stop('commission_rate_invalid_default_0_10_configurable');
  }
  const terms = commissionTerms(rate);
  const base = { commission: rate, developerShare: terms.developerShare,
    commissionConfigurable: true, settingHome: SETTING_HOME,
    disclosed: true, adFee: 0, listingFee: 0,
    price: null, executed: false };
  if (input.event !== 'sale_completed') {
    return { decision: 'no_charge', ok: true, ...base,
      grossCents: 0, platformCents: 0, developerCents: 0,
      reason: 'commission_on_sale_only_no_sale_no_charge' };
  }
  if (!input.buyerId || !input.sellerId || !input.productId) {
    return stop('buyer_seller_product_required');
  }
  if (input.buyerId === input.sellerId) {
    return stop('self_purchase_no_commission_farming');
  }
  if (!Number.isInteger(input.grossCents) || input.grossCents <= 0) {
    return stop('gross_cents_positive_integer_required');
  }
  const refundCents = input.refundCents === undefined ? 0 : input.refundCents;
  if (!Number.isInteger(refundCents) || refundCents < 0 ||
      refundCents > input.grossCents) {
    return stop('refund_cents_within_gross_required');
  }
  const netCents = input.grossCents - refundCents;
  const platformCents = Math.floor(netCents * rate);
  return { decision: 'commission_intent', ok: true, ...base,
    grossCents: input.grossCents, refundCents, netCents,
    platformCents, developerCents: netCents - platformCents,
    rateSnapshot: rate, retroactive: false };
}
module.exports = { COMMISSION, DEFAULT_COMMISSION_RATE, SETTING_HOME,
  validateCommissionPolicy, checkCommissionSetting, checkSaleCommission };
