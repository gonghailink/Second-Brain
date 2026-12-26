'use strict';
/** price_change_check.js — 会员价变更对存量会员的保护校验（纯逻辑）
 * 会员管理下一步：暂定价将来调整时，已付费会员怎样不被
 * 静默涨价。与 price（价表/可售闸）/renew（续费）/
 * proration（升级补差）/notice（通知）分工，专管「价变
 * 落到存量会员身上」这一面：
 * - 周期中途永不补扣，涨价最早下个续费点生效；
 * - 涨价须提前通知（草案默认 30 天，宿主可配置 7–90，
 *   非定版数值），通知不够不许生效；
 * - 祖父价：宿主可给存量会员保留旧价若干续费周期
 *   （草案默认 0 周期，可配置 0–12），保留期内不涨；
 * - 涨幅超上限（草案默认 20%，可配置 1–100）须用户
 *   明确再同意，否则暂停自动续费、到期回落免费、
 *   数据保留，不许静默按新价扣；
 * - 降价下个续费点受益，不在本件退差价；同价无操作；
 * - 免费档恒 0 不许变收费；赠送/试用/管理员授予期间
 *   无价变扣款；管理员超集不收会员费；换币种是另一
 *   流程须再同意，不许混在价变里；
 * - 涨幅百分比派生复算，声明对不上判错；取消入口
 *   必须明示，去商店永不去市场。
 * 本件只判定意图：不联网不扣款不落库，price=null、
 * sellable=0、charge=0，暂定价不等于已开通收费。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);

const DEFAULT_POLICY = Object.freeze({
  minNoticeDays: 30, maxIncreasePercentWithoutConsent: 20,
  grandfatherCycles: 0,
});
const SOURCES = ['paid_subscription', 'gift', 'trial', 'admin_grant'];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    chargeNow: 0, price: null, sellable: 0, destination: 'shop',
    cancelOption: true, dataRetained: true, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function isCents(v) { return Number.isInteger(v) && v >= 0 && v <= 100000000; }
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

function validatePriceChangePolicy(policy) {
  const p = { ...DEFAULT_POLICY };
  if (policy === undefined) return { ok: true, policy: p };
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) {
    return { ok: false, reason: 'invalid_policy' };
  }
  for (const k of Object.keys(policy)) {
    if (!(k in DEFAULT_POLICY)) return { ok: false, reason: 'invalid_policy' };
    if (!Number.isInteger(policy[k])) return { ok: false, reason: 'invalid_policy' };
    p[k] = policy[k];
  }
  if (p.minNoticeDays < 7 || p.minNoticeDays > 90) {
    return { ok: false, reason: 'invalid_policy' };
  }
  if (p.maxIncreasePercentWithoutConsent < 1
    || p.maxIncreasePercentWithoutConsent > 100) {
    return { ok: false, reason: 'invalid_policy' };
  }
  if (p.grandfatherCycles < 0 || p.grandfatherCycles > 12) {
    return { ok: false, reason: 'invalid_policy' };
  }
  return { ok: true, policy: p };
}

/** 判定一次价变落到某存量会员身上是否合规。input:
 * { userId, tier, source, isAdmin?, oldMonthlyCents,
 *   newMonthlyCents, currency, newCurrency?, noticeDaysGiven,
 *   daysUntilRenewal, grandfatherCyclesRemaining?,
 *   explicitConsent?, autoRenew?, declaredChangePercent?, policy? } */
function checkPriceChange(input) {
  if (!input || typeof input !== 'object') return stop('invalid_input');
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.userId)) return stop('invalid_user');
  if (!TIER_IDS.includes(input.tier)) return stop('invalid_tier');
  if (!SOURCES.includes(input.source)) return stop('invalid_source');
  if (!isCents(input.oldMonthlyCents) || !isCents(input.newMonthlyCents)) {
    return stop('invalid_amount');
  }
  if (typeof input.currency !== 'string' || !/^[A-Z]{3}$/.test(input.currency)) {
    return stop('invalid_currency');
  }
  if (input.newCurrency !== undefined && input.newCurrency !== input.currency) {
    return stop('currency_change_needs_reconsent');
  }
  if (!Number.isInteger(input.noticeDaysGiven) || input.noticeDaysGiven < 0
    || input.noticeDaysGiven > 365) return stop('invalid_notice_days');
  if (!Number.isInteger(input.daysUntilRenewal) || input.daysUntilRenewal < 0
    || input.daysUntilRenewal > 366) return stop('invalid_days_until_renewal');
  const pol = validatePriceChangePolicy(input.policy);
  if (!pol.ok) return stop(pol.reason);
  const policy = pol.policy;

  if (input.isAdmin === true) {
    return stop('admin_superset_no_charge', { decision: 'not_applicable' });
  }
  if (input.source !== 'paid_subscription') {
    return stop('no_charge_during_' + input.source,
      { decision: 'not_applicable' });
  }
  if (input.tier === 'free') {
    if (input.oldMonthlyCents !== 0 || input.newMonthlyCents !== 0) {
      return stop('free_must_stay_free');
    }
    return { decision: 'no_change', ok: true, reason: 'free_stays_free',
      charge: 0, chargeNow: 0, price: null, sellable: 0,
      destination: 'shop', cancelOption: true, dataRetained: true,
      effectiveMonthlyCents: 0, changePercent: 0 };
  }
  if (input.oldMonthlyCents === 0) return stop('invalid_old_price');

  const changePercent = Math.round(
    ((input.newMonthlyCents - input.oldMonthlyCents)
      / input.oldMonthlyCents) * 10000) / 100;
  if (input.declaredChangePercent !== undefined) {
    if (typeof input.declaredChangePercent !== 'number'
      || Math.abs(input.declaredChangePercent - changePercent) > 0.01) {
      return stop('declared_percent_mismatch', { changePercent });
    }
  }
  const base = { charge: 0, chargeNow: 0, price: null, sellable: 0,
    destination: 'shop', cancelOption: true, dataRetained: true,
    changePercent, currency: input.currency };

  if (input.newMonthlyCents === input.oldMonthlyCents) {
    return { decision: 'no_change', ok: true, reason: 'same_price',
      ...base, effectiveMonthlyCents: input.oldMonthlyCents };
  }
  if (input.newMonthlyCents < input.oldMonthlyCents) {
    return { decision: 'apply_at_renewal', ok: true,
      reason: 'price_decrease_benefits_at_renewal', ...base,
      effectiveMonthlyCents: input.newMonthlyCents,
      effectiveInDays: input.daysUntilRenewal };
  }
  // 涨价
  if (input.noticeDaysGiven < policy.minNoticeDays) {
    return stop('insufficient_notice', { changePercent,
      minNoticeDays: policy.minNoticeDays });
  }
  const grandfatherLeft = input.grandfatherCyclesRemaining === undefined
    ? policy.grandfatherCycles : input.grandfatherCyclesRemaining;
  if (!Number.isInteger(grandfatherLeft) || grandfatherLeft < 0
    || grandfatherLeft > 12) return stop('invalid_grandfather_cycles');
  if (grandfatherLeft > 0) {
    return { decision: 'grandfather_keep_old', ok: true,
      reason: 'grandfather_price_retained', ...base,
      effectiveMonthlyCents: input.oldMonthlyCents,
      grandfatherCyclesRemainingAfter: grandfatherLeft - 1 };
  }
  if (changePercent > policy.maxIncreasePercentWithoutConsent
    && input.explicitConsent !== true) {
    return { decision: 'consent_required', ok: false,
      reason: 'increase_over_cap_needs_consent', ...base,
      effectiveMonthlyCents: input.oldMonthlyCents,
      autoRenewPaused: true, fallbackTierAtExpiry: 'free' };
  }
  return { decision: 'apply_at_renewal', ok: true,
    reason: 'increase_applies_at_renewal_not_mid_cycle', ...base,
    effectiveMonthlyCents: input.newMonthlyCents,
    effectiveInDays: input.daysUntilRenewal };
}

module.exports = { checkPriceChange, validatePriceChangePolicy,
  DEFAULT_POLICY };
