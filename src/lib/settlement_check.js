'use strict';
/** settlement_check.js — 开发者商品卖出结算校验（纯逻辑）
 * 分工：commission_check 管卖出抽多少；payout_check 管开发者
 * 提款；本件专管一笔成交怎样结算：买家付平台、平台当场
 * 按成交时快照分账（默认开发者 90% / 平台 10%，比例商店
 * 设置可配置）、开发者那份先冻结默认 7 天（天数可配置）
 * 再释放、退款按快照比例从两边扣回、释放后提款门槛
 * 宿主配置可配置不明示不藏。
 * 掌舵人 2026-12-24 22:36-22:43：不收广告费、上架免费、
 * 卖出才分成没卖不收；开发者先活下来。
 * 判定只到 intent/试算，不收款不分账不转账，price=null。 */
const { DEFAULT_COMMISSION_RATE, isValidCommissionRate,
  commissionTerms } = require('./market_logic.js');
const SETTING_HOME = 'shop_settings';
const DEFAULT_HOLD_DAYS = 7; // 默认冻结 7 天，商店设置可配置
const DAY_MS = 24 * 60 * 60 * 1000;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
const PAYMENT_FIELDS = ['paymentMethod', 'cardNumber', 'bankAccount',
  'payoutAccount', 'accountNumber', 'routingNumber', 'price'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason,
    commission: DEFAULT_COMMISSION_RATE, commissionConfigurable: true,
    settingHome: SETTING_HOME, disclosed: true,
    buyerPays: 'platform', splitAtSale: true,
    holdDays: DEFAULT_HOLD_DAYS, holdConfigurable: true,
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
  if (input.rateSnapshot !== undefined) return input.rateSnapshot;
  return input.commissionRate === undefined
    ? DEFAULT_COMMISSION_RATE : input.commissionRate;
}
function holdDaysOf(input) {
  return input.holdDays === undefined
    ? DEFAULT_HOLD_DAYS : input.holdDays;
}
function isValidHoldDays(v) {
  return Number.isInteger(v) && v >= 0 && v <= 365;
}
function parseTime(v) {
  if (typeof v !== 'string' || !v) return null;
  const ms = Date.parse(v);
  return Number.isFinite(ms) ? ms : null;
}
function splitCents(grossCents, rate) {
  const platformCents = Math.floor(grossCents * rate);
  return { platformCents, developerCents: grossCents - platformCents };
}
function baseOf(rate, holdDays) {
  const terms = commissionTerms(rate);
  return { commission: rate, developerShare: terms.developerShare,
    commissionConfigurable: true, settingHome: SETTING_HOME,
    disclosed: true, buyerPays: 'platform', splitAtSale: true,
    holdDays, holdConfigurable: true,
    adFee: 0, listingFee: 0, fundsRetained: true,
    price: null, executed: false };
}
/** 政策校验：买家付平台、当场分账、快照不回溯、冻结与
 * 提款门槛可配置明示、退款两边按比例扣回不许平台独吞。 */
function validateSettlementPolicy(p = {}) {
  const errors = [];
  if (p.buyerPays !== undefined && p.buyerPays !== 'platform') {
    errors.push('buyer_pays_platform_not_seller_direct');
  }
  if (p.buyerPaysSellerDirect || p.sellerCollectsFirst) {
    errors.push('buyer_pays_platform_not_seller_direct');
  }
  if (p.splitAtSale === false || p.manualSplitLater) {
    errors.push('split_immediately_at_sale');
  }
  if (p.commissionConfigurable === false || p.hardcodedRate) {
    errors.push('rate_configurable_not_hardcoded');
  }
  if (p.disclosed === false || p.hiddenCommission) {
    errors.push('settlement_terms_must_be_disclosed_in_shop');
  }
  if (p.settingHome !== undefined && p.settingHome !== SETTING_HOME) {
    errors.push('setting_home_shop_settings');
  }
  if (p.retroactiveRateChange || p.repriceSettledOrders) {
    errors.push('rate_snapshot_not_retroactive');
  }
  if (p.holdConfigurable === false || p.hardcodedHoldDays) {
    errors.push('hold_days_configurable_not_hardcoded');
  }
  if (p.holdDays !== undefined && !isValidHoldDays(p.holdDays)) {
    errors.push('hold_days_nonnegative_integer_default_7_configurable');
  }
  if (p.minPayoutConfigurable === false || p.hardcodedMinPayout) {
    errors.push('min_payout_configurable_not_hardcoded');
  }
  if (p.minPayoutCents !== undefined &&
      (!Number.isInteger(p.minPayoutCents) || p.minPayoutCents < 0)) {
    errors.push('min_payout_host_configured_nonnegative_integer');
  }
  if (p.refundSellerBearsAll || p.platformKeepsCommissionOnRefund) {
    errors.push('refund_clawback_both_sides_by_snapshot');
  }
  if (p.adFee !== undefined && p.adFee !== 0) errors.push('no_ad_fee');
  if (p.listingFee !== undefined && p.listingFee !== 0) {
    errors.push('listing_free');
  }
  if (p.confiscateFrozen || p.forfeitOnHold) {
    errors.push('frozen_funds_retained_never_confiscated');
  }
  if (p.commissionRate !== undefined &&
      !isValidCommissionRate(p.commissionRate)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  const rate = rateOf(p);
  const holdDays = holdDaysOf(p);
  const terms = commissionTerms(rate);
  return { ok: errors.length === 0, errors,
    commission: terms ? terms.commission : null,
    developerShare: terms ? terms.developerShare : null,
    commissionConfigurable: true, settingHome: SETTING_HOME,
    disclosed: true, buyerPays: 'platform', splitAtSale: true,
    holdDays: isValidHoldDays(holdDays) ? holdDays : null,
    holdConfigurable: true, adFee: 0, listingFee: 0,
    fundsRetained: true, price: null, executed: false };
}
/** 成交结算判定：买家付平台当场分账，比例快照冻结，
 * 开发者那份冻结 holdDays 天（默认 7、可配置）后释放；
 * 金额以分计，平台抽成向下取整、余数归开发者，两边和
 * 恒等于成交额。orderId 必填防重复结算。 */
function checkSettlementIntent(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const rate = rateOf(input);
  if (!isValidCommissionRate(rate)) {
    return stop('commission_rate_invalid_default_0_10_configurable');
  }
  const holdDays = holdDaysOf(input);
  if (!isValidHoldDays(holdDays)) {
    return stop('hold_days_nonnegative_integer_default_7_configurable');
  }
  if (input.buyerPays !== undefined && input.buyerPays !== 'platform') {
    return stop('buyer_pays_platform_not_seller_direct');
  }
  if (!input.orderId || typeof input.orderId !== 'string') {
    return stop('order_id_required_idempotent');
  }
  if (!input.buyerId || !input.sellerId || !input.productId) {
    return stop('buyer_seller_product_required');
  }
  if (input.buyerId === input.sellerId) {
    return stop('self_purchase_no_settlement_farming');
  }
  if (!Number.isInteger(input.grossCents) || input.grossCents <= 0) {
    return stop('gross_cents_positive_integer_required');
  }
  const paidMs = parseTime(input.paidAt);
  if (paidMs === null) return stop('paid_at_iso_required');
  const { platformCents, developerCents } =
    splitCents(input.grossCents, rate);
  return { decision: 'settlement_intent', ok: true,
    ...baseOf(rate, holdDays),
    orderId: input.orderId, grossCents: input.grossCents,
    platformCents, developerCents,
    rateSnapshot: rate, retroactive: false,
    status: holdDays > 0 ? 'frozen' : 'releasable',
    paidAt: new Date(paidMs).toISOString(),
    releaseAt: new Date(paidMs + holdDays * DAY_MS).toISOString() };
}
/** 释放判定：冻结期内不释放（资金保留不没收）；到期后
 * 开发者那份达宿主提款门槛（可配置、必填不写死）才可
 * 提，未达继续累积。比例只认成交快照，现行比例改了
 * 也不回溯重算。 */
function checkReleaseIntent(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const rate = rateOf(input);
  if (!isValidCommissionRate(rate)) {
    return stop('commission_rate_invalid_default_0_10_configurable');
  }
  const holdDays = holdDaysOf(input);
  if (!isValidHoldDays(holdDays)) {
    return stop('hold_days_nonnegative_integer_default_7_configurable');
  }
  if (!input.orderId || typeof input.orderId !== 'string') {
    return stop('order_id_required_idempotent');
  }
  if (!Number.isInteger(input.developerCents) ||
      input.developerCents < 0) {
    return stop('developer_cents_nonnegative_integer_required');
  }
  if (!Number.isInteger(input.minPayoutCents) ||
      input.minPayoutCents < 0) {
    return stop('min_payout_host_configured_required_not_hardcoded');
  }
  const paidMs = parseTime(input.paidAt);
  const nowMs = parseTime(input.nowAt);
  if (paidMs === null || nowMs === null) {
    return stop('paid_at_and_now_at_iso_required');
  }
  const releaseMs = paidMs + holdDays * DAY_MS;
  const base = { ...baseOf(rate, holdDays), orderId: input.orderId,
    developerCents: input.developerCents,
    minPayoutCents: input.minPayoutCents,
    rateSnapshot: rate, retroactive: false,
    releaseAt: new Date(releaseMs).toISOString() };
  if (nowMs < releaseMs) {
    return { decision: 'frozen', ok: true, ...base,
      releasableCents: 0,
      reason: 'within_hold_period_funds_retained_not_confiscated' };
  }
  if (input.developerCents <= 0) {
    return { decision: 'no_release', ok: true, ...base,
      releasableCents: 0, reason: 'no_developer_earnings_to_release' };
  }
  if (input.developerCents < input.minPayoutCents) {
    return { decision: 'accumulate', ok: true, ...base,
      releasableCents: 0,
      reason: 'below_min_payout_keep_accumulating_not_forfeited' };
  }
  return { decision: 'release_intent', ok: true, ...base,
    releasableCents: input.developerCents };
}
/** 退款扣回判定：按成交快照重算净额分账，平台与开发者
 * 两边按比例退回（平台不许独吞抽成、卖家不许全担）；
 * 冻结期内从冻结额扣，释放后从未来收益扣回形成待扣额，
 * 不没收其他资金。全额退款两边归零。 */
function checkRefundClawback(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const rate = rateOf(input);
  if (!isValidCommissionRate(rate)) {
    return stop('commission_rate_invalid_default_0_10_configurable');
  }
  const holdDays = holdDaysOf(input);
  if (!isValidHoldDays(holdDays)) {
    return stop('hold_days_nonnegative_integer_default_7_configurable');
  }
  if (!input.orderId || typeof input.orderId !== 'string') {
    return stop('order_id_required_idempotent');
  }
  if (!Number.isInteger(input.grossCents) || input.grossCents <= 0) {
    return stop('gross_cents_positive_integer_required');
  }
  if (!Number.isInteger(input.refundCents) ||
      input.refundCents <= 0 || input.refundCents > input.grossCents) {
    return stop('refund_cents_within_gross_required');
  }
  const before = splitCents(input.grossCents, rate);
  const netCents = input.grossCents - input.refundCents;
  const after = splitCents(netCents, rate);
  const platformClawbackCents =
    before.platformCents - after.platformCents;
  const developerClawbackCents =
    input.refundCents - platformClawbackCents;
  const released = input.alreadyReleased === true;
  return { decision: 'refund_clawback_intent', ok: true,
    ...baseOf(rate, holdDays), orderId: input.orderId,
    grossCents: input.grossCents, refundCents: input.refundCents,
    netCents, rateSnapshot: rate, retroactive: false,
    platformClawbackCents, developerClawbackCents,
    platformNetCents: after.platformCents,
    developerNetCents: after.developerCents,
    clawbackSource: released ? 'future_earnings' : 'frozen_balance',
    developerDebtCents: released ? developerClawbackCents : 0 };
}
module.exports = { DEFAULT_COMMISSION_RATE, DEFAULT_HOLD_DAYS,
  SETTING_HOME, validateSettlementPolicy, checkSettlementIntent,
  checkReleaseIntent, checkRefundClawback };
