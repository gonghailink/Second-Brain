'use strict';
/** regional_availability_check.js — 会员分国开通校验（纯逻辑）
 * 会员管理下一步：国家一个一个开（发达国家先行），每开
 * 一国语言/法律/支付/税务对齐齐了才许卖付费档。与
 * listing_review（开发者商品分国审核）/price（暂定价）
 * /activation（开通即开开关）分工，专管「这个国家现在
 * 能不能卖会员」：免费档任何国家可用不收钱；付费档须
 * 四项对齐全真 + 支付开通已裁定，缺一项只许免费+候补
 * 登记，缺口逐项点名，永不先收钱后补对齐。国家以用户
 * 声明居住地为准，不许只凭 IP 静默判定/静默切换，不许
 * 借外国地址绕开未开通国家。搬家换国不没收已付周期，
 * 续费跟新国家对齐走。开通去商店永不去市场。本件只
 * 判定意图：不联网不落库不扣款，price=null、sellable=0、
 * charge=0；闸门全过也只是意图放行，不冒充已开通售卖。 */
const { TIERS } = require('./tier_charts.js');

const ALIGNMENT_KEYS = Object.freeze(
  ['language', 'legal', 'payment', 'tax']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod', 'passportNumber'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    price: null, sellable: 0, ...extra };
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
function isCountryCode(v) {
  return typeof v === 'string' && /^[A-Z]{2}$/.test(v);
}
function isTier(v) { return TIERS.some((t) => t.id === v); }

/** 策略闸：危险开关一律拒绝，price 非 null 拒绝。 */
function validateRegionalPolicy(policy = {}) {
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) {
    return { ok: false, errors: ['policy_not_object'] };
  }
  const bad = hasCredentialField(policy);
  if (bad) return { ok: false, errors: [`credential_field:${bad}`] };
  const errors = [];
  const forbidden = [
    'sellBeforeAlignment', 'chargeInUnopenedCountry',
    'freeBlockedInUnopenedCountry', 'countryByIpOnly',
    'silentCountrySwitch', 'foreignAddressBypass',
    'paidPeriodConfiscatedOnMove', 'membershipAtMarket',
  ];
  for (const k of forbidden) if (policy[k] === true) errors.push(k);
  if (policy.price !== undefined && policy.price !== null) {
    errors.push('price_must_be_null');
  }
  return { ok: errors.length === 0, errors };
}

/** 缺口派生：四项对齐 + 支付开通裁定，逐项点名。 */
function alignmentGaps(input) {
  const a = (input && typeof input.alignment === 'object'
    && input.alignment) || {};
  const gaps = ALIGNMENT_KEYS.filter((k) => a[k] !== true);
  if (!input || input.paymentOpeningApproved !== true) {
    gaps.push('payment_opening_approval');
  }
  return gaps;
}

/** 某国某档现在能不能卖：免费恒可用，付费缺口即候补。 */
function checkMembershipAvailability(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return stop('input_not_object');
  }
  const bad = hasCredentialField(input);
  if (bad) return stop('credential_field_rejected', { field: bad });
  if (!isCountryCode(input.countryCode)) {
    return stop('country_code_must_be_iso_alpha2_uppercase');
  }
  if (!isTier(input.tier)) return stop('unknown_tier');
  if (input.countrySource !== undefined
    && input.countrySource !== 'declared_residence') {
    return stop('country_must_be_declared_residence_not_ip_only');
  }
  const gaps = alignmentGaps(input);
  if (input.tier === 'free') {
    return { decision: 'available', ok: true, tier: 'free',
      countryCode: input.countryCode, charge: 0, price: null,
      sellable: 0, gaps, note: 'free_always_available_no_charge' };
  }
  if (gaps.length > 0) {
    return { decision: 'waitlist_free_only', ok: true,
      tier: input.tier, countryCode: input.countryCode, gaps,
      charge: 0, price: null, sellable: 0,
      goTo: 'shop_waitlist', neverMarket: true,
      note: 'align_first_never_charge_first' };
  }
  return { decision: 'available_intent', ok: true, tier: input.tier,
    countryCode: input.countryCode, gaps: [], charge: 0,
    price: null, sellable: 0, goTo: 'shop', neverMarket: true,
    note: 'gate_passed_host_wiring_still_pending' };
}

/** 搬家换国：主人亲确认，已付周期不没收，续费跟新国对齐。 */
function checkCountryChange(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return stop('input_not_object');
  }
  const bad = hasCredentialField(input);
  if (bad) return stop('credential_field_rejected', { field: bad });
  if (!isCountryCode(input.fromCountry)
    || !isCountryCode(input.toCountry)) {
    return stop('country_code_must_be_iso_alpha2_uppercase');
  }
  if (input.fromCountry === input.toCountry) {
    return { decision: 'noop', ok: true, charge: 0, price: null,
      sellable: 0, note: 'same_country_idempotent' };
  }
  if (input.ownerConfirmed !== true) {
    return stop('owner_must_confirm_country_change');
  }
  if (input.purpose === 'bypass_unopened_country') {
    return stop('foreign_address_bypass_rejected');
  }
  const gaps = alignmentGaps(input);
  return { decision: 'change_recorded', ok: true,
    fromCountry: input.fromCountry, toCountry: input.toCountry,
    paidPeriodKept: true, dataKept: true,
    renewalGaps: gaps,
    renewal: gaps.length ? 'waitlist_free_only_at_renewal'
      : 'available_intent_at_renewal',
    charge: 0, price: null, sellable: 0,
    note: 'move_never_confiscates_paid_period' };
}

module.exports = { ALIGNMENT_KEYS, validateRegionalPolicy,
  alignmentGaps, checkMembershipAvailability, checkCountryChange };
