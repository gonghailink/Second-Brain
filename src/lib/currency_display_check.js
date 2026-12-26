'use strict';
/** currency_display_check.js — 会员价本地货币显示校验（纯逻辑）
 * 会员管理下一步：暂定价以 USD 计（免费/15/35/70，可配置），
 * 各国用户看本地货币约数。与 price（价表/可售闸）/invoice
 * （发票）/settlement（卖出结算）分工，专管「显示换算」：
 * 显示只是约数、结算货币恒 USD、汇率须带来源与时刻且不
 * 过期、汇兑加价须披露且有上限、零小数货币（JPY/KRW 等）
 * 按整单位取整、免费档恒 0 不换算出假价。去商店永不去
 * 市场。本件只判定显示意图：不联网取汇率不落库不扣款，
 * price=null、sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');

const TIER_IDS = Object.freeze(TIERS.map((t) => t.id));
const ZERO_DECIMAL = Object.freeze(['JPY', 'KRW', 'VND', 'CLP',
  'ISK', 'HUF', 'TWD', 'UGX']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod', 'fxApiKey'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    price: null, sellable: 0, displayOnly: true, ...extra };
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
function isText(v) {
  return typeof v === 'string' && v.trim().length > 0
    && v.trim().length <= 128;
}

/** 宿主策略：汇率最大年龄/加价上限可配置有界，坏表 fail-closed。 */
function validateCurrencyPolicy(policy = {}) {
  const errors = [];
  const maxRateAgeHours = policy.maxRateAgeHours ?? 24;
  const maxMarkupPct = policy.maxMarkupPct ?? 3;
  if (!Number.isFinite(maxRateAgeHours) || maxRateAgeHours < 1
    || maxRateAgeHours > 720) errors.push('bad_max_rate_age');
  if (!Number.isFinite(maxMarkupPct) || maxMarkupPct < 0
    || maxMarkupPct > 10) errors.push('bad_max_markup');
  if (policy.settlementCurrency !== undefined
    && policy.settlementCurrency !== 'USD') {
    errors.push('settlement_must_usd');
  }
  if (policy.hideApproximateLabel === true) errors.push('hide_approx');
  if (policy.hideMarkup === true) errors.push('hide_markup');
  if (policy.alwaysRoundUp === true) errors.push('always_round_up');
  if (policy.displayAtMarket === true) errors.push('market_not_shop');
  if (policy.price !== undefined && policy.price !== null) {
    errors.push('price_must_null');
  }
  return { ok: errors.length === 0, errors, maxRateAgeHours,
    maxMarkupPct, settlementCurrency: 'USD', price: null,
    sellable: 0, charge: 0 };
}

/** 显示换算判定：约数派生复算，声明不许自己说了算。 */
function checkCurrencyDisplay(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field', { field: cred });
  const pol = validateCurrencyPolicy(input.policy || {});
  if (!pol.ok) return stop('bad_policy', { errors: pol.errors });
  if (!TIER_IDS.includes(input.tier)) return stop('bad_tier');
  if (!Number.isInteger(input.usdAmountCents)
    || input.usdAmountCents < 0) return stop('bad_usd_amount');
  if (input.tier === 'free' && input.usdAmountCents !== 0) {
    return stop('free_must_zero');
  }
  if (input.tier !== 'free' && input.usdAmountCents === 0) {
    return stop('paid_must_positive');
  }
  const cur = input.displayCurrency;
  if (typeof cur !== 'string' || !/^[A-Z]{3}$/.test(cur)) {
    return stop('bad_currency_code');
  }
  if (input.settlementCurrency !== undefined
    && input.settlementCurrency !== 'USD') {
    return stop('settlement_must_usd');
  }
  if (input.chargeInDisplayCurrency === true) {
    return stop('charge_must_usd');
  }
  if (input.approximateLabel !== true && cur !== 'USD') {
    return stop('approx_label_required');
  }
  const rate = input.fxRate;
  if (!Number.isFinite(rate) || rate <= 0) return stop('bad_fx_rate');
  if (cur === 'USD' && rate !== 1) return stop('usd_rate_must_one');
  if (!isText(input.rateSource)) return stop('rate_source_required');
  const asOf = Date.parse(input.rateAsOf || '');
  const now = Date.parse(input.now || '');
  if (!Number.isFinite(asOf) || !Number.isFinite(now)) {
    return stop('bad_rate_time');
  }
  if (asOf > now) return stop('rate_from_future');
  const ageHours = (now - asOf) / 3600000;
  if (ageHours > pol.maxRateAgeHours) {
    return stop('stale_rate', { ageHours });
  }
  const markupPct = input.markupPct ?? 0;
  if (!Number.isFinite(markupPct) || markupPct < 0) {
    return stop('bad_markup');
  }
  if (markupPct > pol.maxMarkupPct) return stop('markup_over_cap');
  if (markupPct > 0 && input.markupDisclosed !== true) {
    return stop('markup_must_disclose');
  }
  const raw = (input.usdAmountCents / 100) * rate
    * (1 + markupPct / 100);
  const zero = ZERO_DECIMAL.includes(cur);
  const displayAmount = zero ? Math.round(raw)
    : Math.round(raw * 100) / 100;
  if (input.declaredDisplayAmount !== undefined
    && input.declaredDisplayAmount !== displayAmount) {
    return stop('declared_mismatch', { displayAmount });
  }
  return { decision: 'display', ok: true, tier: input.tier,
    displayCurrency: cur, displayAmount,
    approximate: cur !== 'USD', settlementCurrency: 'USD',
    usdAmountCents: input.usdAmountCents, markupPct,
    rateAgeHours: ageHours, displayOnly: true,
    charge: 0, price: null, sellable: 0 };
}

module.exports = { validateCurrencyPolicy, checkCurrencyDisplay,
  ZERO_DECIMAL };
