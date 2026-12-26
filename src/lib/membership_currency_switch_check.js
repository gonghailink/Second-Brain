'use strict';
/** membership_currency_switch_check.js — 会员账单货币切换判定（纯逻辑）
 * 会员管理下一步：付费用户把下一周期的账单货币换成另一种
 * （如 USD→EUR）。与 currency_display（只管本地货币约数
 * 显示、结算仍 USD）/billing_interval_switch（换月付年付
 * 间隔）/price_change（平台改价）分工，专管「真换账单
 * 货币」这一面：
 * - 只在续费点生效：生效时刻必须等于当前周期到期时刻，
 *   期中不换、不重算已付周期、不产生期中扣款/退款；
 * - 汇率宿主下发带来源与时刻，过期汇率 fail-closed，
 *   新金额派生复算（四舍五入到分），声明/明示金额对不上
 *   判错；加价幅度有界（草案默认上限 3%，宿主可配置
 *   只许更低），藏加价不许；
 * - 换币须用户对新货币+新金额明示同意，同意时刻留痕；
 * - 目标货币须在宿主支持清单内、支付方式须已核验支持
 *   该货币，未知一律拒绝，不靠猜；
 * - 已有待生效切换不叠加第二个（同 switchId 幂等）；
 *   试用/赠送/管理员授予期无账单货币可换，免费档无账单，
 *   管理员超集不适用。
 * 本件只判定意图：不联网不扣款不落库不真切换，
 * price=null、sellable=0、charge=0，去商店永不去市场；
 * 判定对版不等于会员系统已开通/货币已切换。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);

const DEFAULT_POLICY = Object.freeze({
  maxRateAgeHours: 24, // 草案：汇率最长可用年龄，宿主可配置
  maxMarkupBps: 300, // 草案：换币加价上限 3%，宿主只许配更低
});
const HARD_MAX_MARKUP_BPS = 300;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    price: null, sellable: 0, destination: 'shop',
    currentPeriodUnchanged: true, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function isCents(v, min) {
  return Number.isInteger(v) && v >= min && v <= 100000000;
}
function isCurrency(v) { return /^[A-Z]{3}$/.test(v || ''); }
function parseTime(v) {
  if (typeof v !== 'string' || !/(Z|[+-]\d{2}:?\d{2})$/.test(v)) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function credentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const nested = credentialField(obj[k]);
    if (nested) return nested;
  }
  return null;
}

function validateCurrencySwitchPolicy(p = {}) {
  const errors = [];
  if (p.allowMidCycle) errors.push('currency_switch_renewal_only');
  if (p.allowHiddenMarkup) errors.push('markup_must_be_disclosed');
  if (p.allowStaleRate) errors.push('stale_rate_never_usable');
  const maxRateAgeHours = p.maxRateAgeHours === undefined
    ? DEFAULT_POLICY.maxRateAgeHours : p.maxRateAgeHours;
  if (!Number.isInteger(maxRateAgeHours) || maxRateAgeHours < 1
    || maxRateAgeHours > 168) {
    errors.push('max_rate_age_hours_out_of_bounds');
  }
  const maxMarkupBps = p.maxMarkupBps === undefined
    ? DEFAULT_POLICY.maxMarkupBps : p.maxMarkupBps;
  if (!Number.isInteger(maxMarkupBps) || maxMarkupBps < 0
    || maxMarkupBps > HARD_MAX_MARKUP_BPS) {
    errors.push('max_markup_bps_out_of_bounds');
  }
  return { ok: errors.length === 0, errors, maxRateAgeHours, maxMarkupBps,
    price: null, sellable: 0 };
}

/** 切换判定：这笔账单货币切换能不能预约到续费点生效。 */
function checkCurrencySwitch(input = {}) {
  const cred = credentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateCurrencySwitchPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.userId) || !isId(input.switchId)) return stop('invalid_id');
  if (!TIER_IDS.includes(input.tier)) return stop('unknown_tier');
  if (input.isAdmin) return stop('admin_superset_not_applicable');
  if (input.tier === 'free') return stop('free_tier_no_billing_currency');
  if (input.currentSource !== 'paid') {
    return stop('only_paid_period_has_billing_currency');
  }
  if (!isCurrency(input.fromCurrency) || !isCurrency(input.toCurrency)) {
    return stop('invalid_currency');
  }
  if (input.fromCurrency === input.toCurrency) return stop('same_currency');
  if (!Array.isArray(input.supportedCurrencies)
    || input.supportedCurrencies.length === 0) {
    return stop('supported_currencies_unknown_refused');
  }
  if (!input.supportedCurrencies.includes(input.fromCurrency)
    || !input.supportedCurrencies.includes(input.toCurrency)) {
    return stop('currency_not_supported');
  }
  if (input.paymentMethodSupportsCurrency !== true) {
    return stop('payment_method_currency_unverified');
  }
  const now = parseTime(input.now);
  const periodEndsAt = parseTime(input.currentPeriodEndsAt);
  const effectiveAt = parseTime(input.effectiveAt);
  if (now === null || periodEndsAt === null || effectiveAt === null) {
    return stop('timestamps_required_with_timezone');
  }
  if (effectiveAt !== periodEndsAt) {
    return stop('currency_switch_renewal_only',
      { currentPeriodEndsAt: input.currentPeriodEndsAt });
  }
  if (effectiveAt <= now) return stop('effective_at_not_in_future');
  if (input.pendingSwitch !== undefined && input.pendingSwitch !== null) {
    if (!isId(input.pendingSwitch.switchId)) return stop('bad_pending_switch');
    if (input.pendingSwitch.switchId === input.switchId) {
      return { decision: 'already_scheduled', ok: true, duplicate: true,
        reason: 'switch_already_scheduled', charge: 0, price: null,
        sellable: 0, destination: 'shop', currentPeriodUnchanged: true,
        fromCurrency: input.fromCurrency, toCurrency: input.toCurrency,
        effectiveAt: input.effectiveAt,
        idempotencyKey: `currency-switch:${input.userId}:${input.switchId}` };
    }
    return stop('pending_switch_exists');
  }
  if (!isCents(input.currentChargeCents, 1)) return stop('invalid_charge');
  // rateMicro：1 单位原货币 = rateMicro/1e6 单位新货币，宿主下发。
  if (!Number.isInteger(input.rateMicro) || input.rateMicro <= 0
    || input.rateMicro > 1000000000000) {
    return stop('invalid_rate');
  }
  if (!isId(input.rateSource)) return stop('rate_source_required');
  const rateAsOf = parseTime(input.rateAsOf);
  if (rateAsOf === null) return stop('rate_as_of_required_with_timezone');
  if (rateAsOf > now) return stop('rate_from_future');
  if (now - rateAsOf > pol.maxRateAgeHours * 3600000) {
    return stop('stale_rate', { maxRateAgeHours: pol.maxRateAgeHours });
  }
  const markupBps = input.markupBps === undefined ? 0 : input.markupBps;
  if (!Number.isInteger(markupBps) || markupBps < 0
    || markupBps > pol.maxMarkupBps) {
    return stop('markup_out_of_bounds', { maxMarkupBps: pol.maxMarkupBps });
  }
  const derivedNewChargeCents = Math.round(
    input.currentChargeCents * input.rateMicro / 1000000
    * (10000 + markupBps) / 10000);
  if (derivedNewChargeCents < 1) return stop('derived_charge_too_small');
  if (input.declaredNewChargeCents !== undefined
    && input.declaredNewChargeCents !== derivedNewChargeCents) {
    return stop('declared_charge_mismatch', { derivedNewChargeCents });
  }
  // 明示同意：用户看到的新货币金额必须就是派生金额。
  if (input.consentToNewCurrency !== true) return stop('consent_required');
  const consentAt = parseTime(input.consentAt);
  if (consentAt === null || consentAt > now) return stop('consent_at_invalid');
  if (input.disclosedNewChargeCents !== derivedNewChargeCents) {
    return stop('disclosed_charge_mismatch', { derivedNewChargeCents });
  }
  return { decision: 'currency_switch_scheduled', ok: true, duplicate: false,
    reason: 'currency_switch_ok', charge: 0, price: null, sellable: 0,
    destination: 'shop', currentPeriodUnchanged: true,
    fromCurrency: input.fromCurrency, toCurrency: input.toCurrency,
    currentChargeCents: input.currentChargeCents,
    newChargeCents: derivedNewChargeCents, markupBps,
    rateSource: input.rateSource, rateAsOf: input.rateAsOf,
    effectiveAt: input.effectiveAt,
    idempotencyKey: `currency-switch:${input.userId}:${input.switchId}` };
}

module.exports = { checkCurrencySwitch, validateCurrencySwitchPolicy,
  DEFAULT_POLICY };
