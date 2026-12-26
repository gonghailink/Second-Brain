'use strict';
/** payout_check.js — 开发者卖出收益提款校验（纯逻辑）
 * 分工：commission_check 管卖出时平台抽多少（默认 10%、
 * 商店设置可配置、没卖不收）；本件专管卖出后开发者那份
 * （默认 90%）怎样提走，核心防二次抽成：抽成只在卖出时
 * 扣一次，提款时不许再扣一遍。
 * 掌舵人 2026-12-24 22:36-22:43：不收广告费、上架免费、
 * 卖出才分成；开发者先活下来，收益归开发者。
 * 判定只到 intent/试算，不转账不结算，price=null。 */
const { DEFAULT_COMMISSION_RATE, isValidCommissionRate,
  commissionTerms } = require('./market_logic.js');
const SETTING_HOME = 'shop_settings';
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
const PAYMENT_FIELDS = ['paymentMethod', 'cardNumber', 'bankAccount',
  'payoutAccount', 'accountNumber', 'routingNumber', 'price'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason,
    commission: DEFAULT_COMMISSION_RATE, commissionConfigurable: true,
    settingHome: SETTING_HOME, disclosed: true,
    commissionDeductedAtSale: true, payoutCommissionCents: 0,
    adFee: 0, listingFee: 0, fundsRetained: true,
    price: null, executed: false, ...extra };
}
function findField(obj, fields) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (fields.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') {
      const hit = findField(v, fields); if (hit) return hit;
    }
  }
  return null;
}
function rejectSensitive(input) {
  const cred = findField(input, CREDENTIAL_FIELDS);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pay = findField(input, PAYMENT_FIELDS);
  if (pay) return stop('payment_fields_not_accepted', { field: pay });
  return null;
}
function rateOf(input) {
  return input.commissionRate === undefined
    ? DEFAULT_COMMISSION_RATE : input.commissionRate;
}
/** 政策校验：抽成只扣一次、无隐藏费用、门槛宿主配置不明示不藏。 */
function validatePayoutPolicy(p = {}) {
  const errors = [];
  if (p.deductCommissionAtPayout || p.doubleCommission) {
    errors.push('commission_once_at_sale_not_again_at_payout');
  }
  if (p.adFee !== undefined && p.adFee !== 0) errors.push('no_ad_fee');
  if (p.listingFee !== undefined && p.listingFee !== 0) {
    errors.push('listing_free');
  }
  if (p.hiddenPayoutFee || p.disclosed === false) {
    errors.push('payout_terms_must_be_disclosed_in_shop');
  }
  if (p.commissionConfigurable === false || p.hardcodedRate) {
    errors.push('rate_configurable_not_hardcoded');
  }
  if (p.settingHome !== undefined && p.settingHome !== SETTING_HOME) {
    errors.push('setting_home_shop_settings');
  }
  if (p.minPayoutCents !== undefined &&
      (!Number.isInteger(p.minPayoutCents) || p.minPayoutCents < 0)) {
    errors.push('min_payout_host_configured_nonnegative_integer');
  }
  if (p.confiscateOnHold || p.forfeitEarnings) {
    errors.push('held_funds_retained_never_confiscated');
  }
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
    disclosed: true, commissionDeductedAtSale: true,
    payoutCommissionCents: 0, adFee: 0, listingFee: 0,
    fundsRetained: true, price: null, executed: false };
}
/** 提款判定：只本人提自己已结算收益；退款预留先扣住不提；
 * 未达宿主门槛继续累积不没收；安全冻结只暂停、资金保留；
 * 金额以分计，提款额不超可提额，抽成不在提款时再扣。 */
function checkPayoutIntent(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const rate = rateOf(input);
  if (!isValidCommissionRate(rate)) {
    return stop('commission_rate_invalid_default_0_10_configurable');
  }
  const terms = commissionTerms(rate);
  const base = { commission: rate, developerShare: terms.developerShare,
    commissionConfigurable: true, settingHome: SETTING_HOME,
    disclosed: true, commissionDeductedAtSale: true,
    payoutCommissionCents: 0, adFee: 0, listingFee: 0,
    fundsRetained: true, price: null, executed: false };
  if (input.deductCommissionAgain) {
    return stop('commission_once_at_sale_not_again_at_payout');
  }
  if (!input.sellerId || !input.actorId) {
    return stop('seller_and_actor_required');
  }
  if (input.actorId !== input.sellerId) {
    return stop('only_seller_payouts_own_earnings');
  }
  if (!input.requestId || typeof input.requestId !== 'string') {
    return stop('request_id_required_idempotent');
  }
  if (!Number.isInteger(input.settledDeveloperCents) ||
      input.settledDeveloperCents < 0) {
    return stop('settled_developer_cents_nonnegative_integer_required');
  }
  const holdCents = input.refundHoldCents === undefined
    ? 0 : input.refundHoldCents;
  if (!Number.isInteger(holdCents) || holdCents < 0 ||
      holdCents > input.settledDeveloperCents) {
    return stop('refund_hold_within_settled_required');
  }
  if (!Number.isInteger(input.minPayoutCents) ||
      input.minPayoutCents < 0) {
    return stop('min_payout_host_configured_required_not_hardcoded');
  }
  const availableCents = input.settledDeveloperCents - holdCents;
  if (input.accountStatus === 'security_hold' ||
      input.accountStatus === 'suspended') {
    return { decision: 'hold', ok: true, ...base,
      availableCents, payoutCents: 0,
      reason: 'payout_paused_funds_retained_not_confiscated' };
  }
  if (availableCents <= 0) {
    return { decision: 'no_payout', ok: true, ...base,
      availableCents, payoutCents: 0,
      reason: 'no_settled_earnings_no_sale_no_payout' };
  }
  if (availableCents < input.minPayoutCents) {
    return { decision: 'accumulate', ok: true, ...base,
      availableCents, payoutCents: 0,
      minPayoutCents: input.minPayoutCents,
      reason: 'below_min_payout_keep_accumulating_not_forfeited' };
  }
  const requested = input.requestedCents === undefined
    ? availableCents : input.requestedCents;
  if (!Number.isInteger(requested) || requested <= 0 ||
      requested > availableCents) {
    return stop('requested_cents_within_available_required',
      { availableCents });
  }
  return { decision: 'payout_intent', ok: true, ...base,
    availableCents, payoutCents: requested,
    remainingCents: availableCents - requested,
    refundHoldCents: holdCents, requestId: input.requestId,
    rateSnapshot: rate };
}
module.exports = { DEFAULT_COMMISSION_RATE, SETTING_HOME,
  validatePayoutPolicy, checkPayoutIntent };
