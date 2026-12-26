'use strict';
/** product_click_check.js — 开发者商品好奇点开校验（纯逻辑）
 * 分工：ad_placement 管只许市场主界面上方；ad_receive/ad_close
 * 管个人中心开关与×顺手关；promo_rotation 管轮换；本件专管
 * 用户好奇点开上方开发者商品之后怎样走。
 * 掌舵人 2026-12-24 22:30-22:32：去掉「广告」两字改
 * 「开发者商品」，用户好奇点开查看，有兴趣还会购买，活跃
 * 开发者市场。落法：点开只看商品详情，不收费、不自动购买、
 * 不把好奇当成交；有兴趣是用户另点明确动作；真购买再从
 * 商品详情明确确认。开关唯一家个人中心「📣开发者商品」，
 * 关了上方不展示；自然产品照常看；站外分享不受开关管；
 * 不进主聊天。判定只到 intent，price=null、commission=0.10（卖出抽成10%默认、可配置明示）。 */
const { COMMISSION, isValidCommissionRate } = require('./market_logic.js');
const SWITCH_HOME = 'personal_center';
const SWITCH_LABEL = '📣开发者商品';
const SWITCH_PATH = '👤个人中心 › 📣开发者商品';
const PLACEMENT = 'dev_market_main_top';
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason,
    switchHome: SWITCH_HOME, switchLabel: SWITCH_LABEL,
    path: SWITCH_PATH, placement: PLACEMENT,
    charge: 0, price: null, commission: COMMISSION, sellable: 0,
    ...extra };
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
  if ('amount' in input || 'paymentMethod' in input || 'price' in input) {
    return stop('payment_fields_not_accepted');
  }
  return null;
}
/** 政策校验：去广告字、好奇不等于成交、无暗黑催单。 */
function validateProductClickPolicy(p = {}) {
  const errors = [];
  if (p.switchLabel !== undefined && p.switchLabel !== SWITCH_LABEL) {
    errors.push('switch_label_dev_product_no_ad_word');
  }
  if (p.switchHome !== undefined && p.switchHome !== SWITCH_HOME) {
    errors.push('switch_home_personal_center');
  }
  if (p.clickChargesUser) errors.push('click_never_charges');
  if (p.clickAutoBuys || p.curiosityCountsAsPurchase) {
    errors.push('curiosity_is_not_purchase');
  }
  if (p.fakeCountdown || p.fakeScarcity || p.fakeViewers) {
    errors.push('no_dark_pattern_pressure');
  }
  if (p.promoInMainChat || p.promoInCockpit) {
    errors.push('dev_product_only_market_main_top');
  }
  if (p.hideCloseButton) errors.push('close_button_must_stay_visible');
  if (p.paidBuysOrganicRanking) errors.push('paid_never_buys_organic_rank');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  return { ok: errors.length === 0, errors,
    switchHome: SWITCH_HOME, switchLabel: SWITCH_LABEL,
    path: SWITCH_PATH, placement: PLACEMENT,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 点开判定：开关开+上方推广+已审上架，才进商品详情看。 */
function checkProductClick(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validateProductClickPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!input.userId || !input.productId || !input.sellerId) {
    return stop('user_product_seller_required');
  }
  const source = input.source || 'promo';
  if (source === 'external_share') {
    return { decision: 'view_product', ok: true, source,
      userId: input.userId, productId: input.productId,
      governedBySwitch: false, charge: 0, purchased: false,
      price: null, commission: COMMISSION, sellable: 0,
      intentOnly: true };
  }
  if (source === 'organic') {
    return { decision: 'view_product', ok: true, source,
      userId: input.userId, productId: input.productId,
      governedBySwitch: false, charge: 0, purchased: false,
      price: null, commission: COMMISSION, sellable: 0,
      intentOnly: true };
  }
  if (source !== 'promo') return stop('unknown_click_source', { source });
  if (input.placement !== PLACEMENT) {
    return stop('promo_click_only_dev_market_main_top',
      { placement: input.placement || null });
  }
  if (typeof input.receiveDevProducts !== 'boolean') {
    return stop('switch_state_must_be_boolean');
  }
  if (!input.receiveDevProducts) {
    return { ...stop('switch_off_promo_hidden'),
      decision: 'hidden', showPromo: false,
      organicUnaffected: true, redirectTo: SWITCH_HOME };
  }
  if (input.labelledPromo !== true) return stop('promo_must_be_labelled');
  if (input.productStatus !== 'listed' || input.reviewed !== true) {
    return stop('only_reviewed_listed_dev_products');
  }
  const selfClick = input.userId === input.sellerId;
  return { decision: 'view_product', ok: true, source,
    userId: input.userId, productId: input.productId,
    sellerId: input.sellerId, placement: PLACEMENT,
    switchLabel: SWITCH_LABEL, governedBySwitch: true,
    countsAsInterest: !selfClick, selfClick,
    charge: 0, purchased: false, autoBuy: false,
    nextStep: 'product_detail_explicit_interest_or_buy',
    price: null, commission: COMMISSION, sellable: 0,
    intentOnly: true };
}
/** 有兴趣/购买判定：详情页明确动作，点开本身永不成交。 */
function checkProductInterest(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  if (!input.userId || !input.productId) {
    return stop('user_product_required');
  }
  if (input.fromSurface !== 'product_detail') {
    return stop('interest_only_from_product_detail',
      { fromSurface: input.fromSurface || null });
  }
  if (input.action === 'interest') {
    return { decision: 'interest', ok: true,
      userId: input.userId, productId: input.productId,
      charge: 0, purchased: false,
      price: null, commission: COMMISSION, sellable: 0,
      intentOnly: true };
  }
  if (input.action === 'buy') {
    if (input.explicitConfirm !== true) {
      return stop('buy_requires_explicit_confirm');
    }
    return { decision: 'buy_intent', ok: true,
      userId: input.userId, productId: input.productId,
      venue: 'dev_market', membershipVenue: 'shop',
      charge: 0, purchased: false, executable: false,
      reason: 'price_null_payment_not_open',
      price: null, commission: COMMISSION, sellable: 0,
      intentOnly: true };
  }
  return stop('unknown_interest_action', { action: input.action || null });
}
module.exports = { SWITCH_HOME, SWITCH_LABEL, SWITCH_PATH, PLACEMENT,
  validateProductClickPolicy, checkProductClick, checkProductInterest };
