'use strict';
/** membership_checkout_preview_check.js — 会员结账预览校验（纯逻辑，图纸行:会员系统）
 * 与 price（价表）/coupon（优惠码资格）/loyalty（忠诚折扣率）/
 * membership_credit（抵扣金应用）/tax（税判定）/proration（差价）
 * 分工：本件专管「付款前给用户看的那张报价单组装对不对平」——
 * 各件算出的分项到这里汇成一个总额，用户同意绑定的就是这个总额。
 * 铁律：
 *  - 预览不扣款、不开通、不烧券、不扣抵扣金：charge 恒 0、
 *    membershipGranted 恒 false，报价单不是收据也不是开通凭证；
 *  - 总额派生复算：总额 = 小计 − 优惠码 − 忠诚折扣 − 抵扣金
 *    + 税额，分位整数，声明总额对不上判错并给派生值，不静默改；
 *  - 优惠码与忠诚折扣永不叠加（与 coupon/loyalty 同口径，策略
 *    层也不许开）；折扣合计不许把小计打到 0 或负数，抵扣金不许
 *    超折后应付，税额宿主下发（税判定归 tax 件），0 税须明示
 *    理由不许默认 0 蒙混；
 *  - 报价有时效（草案默认最长 30 分钟，宿主可配置 5–120）：
 *    过期必须重新报价，不许悄悄延长旧价；用户同意须绑定报价
 *    的总额与货币且在有效期内，同意额与报价额不一致 = 价格已
 *    变，须重新明示重新同意；
 *  - 同 quoteId 幂等：同 id 同总额重复预览判 already_previewed，
 *    同 id 换总额判错（防同号改价）；免费档/管理员超集无结账；
 *  - 去商店永不去市场，price=null、sellable=0；凭证字段递归
 *    拒绝只报字段名。只判定不落库不真报价不碰支付。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const INTERVALS = [1, 3, 6, 12];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization', 'bearer'];
const MAX_CENTS = 10000000;

function findCredential(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const hit = findCredential(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, charge: 0, price: null,
    sellable: 0, destination: 'shop', membershipGranted: false,
    couponBurned: false, creditDeducted: false, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function parseTs(v) {
  if (typeof v !== 'string' || !/[Tt ]\d{2}:\d{2}/.test(v)) return NaN;
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(v.trim())) return NaN; // 须带时区
  return Date.parse(v);
}
function isCents(v, min) {
  return Number.isInteger(v) && v >= min && v <= MAX_CENTS;
}
function validateCheckoutPreviewPolicy(p = {}) {
  const errors = [];
  if (p.chargeOnPreview) errors.push('preview_never_charges');
  if (p.quoteGrantsMembership) errors.push('quote_never_grants_membership');
  if (p.stackCouponAndLoyalty) errors.push('coupon_loyalty_never_stack');
  if (p.hiddenFees) errors.push('hidden_fees_never_allowed');
  if (p.autoExtendQuote) errors.push('quote_never_auto_extended');
  const ttl = p.maxQuoteTtlMinutes === undefined ? 30 : p.maxQuoteTtlMinutes;
  if (!Number.isFinite(ttl) || ttl < 5 || ttl > 120)
    errors.push('max_quote_ttl_out_of_bounds');
  return { ok: errors.length === 0, errors, maxQuoteTtlMinutes: ttl,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipCheckoutPreview(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateCheckoutPreviewPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('checkout_only_in_shop_never_market');
  if (!isId(input.userId)) return stop('user_id_required');
  if (!TIER_IDS.includes(input.tier)) return stop('unknown_tier');
  if (input.tier === 'free') return stop('free_tier_no_checkout');
  if (input.isAdmin) return stop('admin_superset_no_checkout');
  if (!INTERVALS.includes(input.intervalMonths))
    return stop('unknown_billing_interval');
  if (!/^[A-Z]{3}$/.test(input.currency || ''))
    return stop('currency_must_be_iso3_uppercase');
  if (!isId(input.quoteId)) return stop('quote_id_required');
  const issued = parseTs(input.issuedAt);
  const expires = parseTs(input.expiresAt);
  const checked = parseTs(input.checkedAt);
  if ([issued, expires, checked].some(Number.isNaN))
    return stop('timestamps_must_carry_timezone');
  if (expires <= issued) return stop('quote_expiry_not_after_issue');
  const ttlMinutes = (expires - issued) / 60000;
  if (ttlMinutes > pol.maxQuoteTtlMinutes)
    return stop('quote_ttl_exceeded',
      { ttlMinutes, maxQuoteTtlMinutes: pol.maxQuoteTtlMinutes });
  if (checked < issued) return stop('quote_not_yet_issued');
  if (checked > expires) return stop('quote_expired_requote_required');
  if (!isCents(input.subtotalCents, 1))
    return stop('subtotal_must_be_positive_integer_cents');
  const coupon = input.couponDiscountCents === undefined
    ? 0 : input.couponDiscountCents;
  const loyalty = input.loyaltyDiscountCents === undefined
    ? 0 : input.loyaltyDiscountCents;
  const credit = input.creditAppliedCents === undefined
    ? 0 : input.creditAppliedCents;
  for (const [name, v] of [['couponDiscountCents', coupon],
      ['loyaltyDiscountCents', loyalty], ['creditAppliedCents', credit]])
    if (!isCents(v, 0)) return stop('discount_must_be_nonnegative_cents',
      { field: name });
  if (coupon > 0 && loyalty > 0)
    return stop('coupon_and_loyalty_never_stack');
  if (coupon + loyalty >= input.subtotalCents)
    return stop('discount_must_not_zero_out_subtotal');
  const afterDiscount = input.subtotalCents - coupon - loyalty;
  if (credit > afterDiscount)
    return stop('credit_exceeds_amount_due_before_tax');
  if (!isCents(input.taxCents, 0))
    return stop('tax_cents_required_from_host');
  if (input.taxCents === 0 &&
      !(typeof input.taxZeroReason === 'string' &&
        input.taxZeroReason.trim().length > 0))
    return stop('zero_tax_must_state_reason');
  const derivedTotal = afterDiscount - credit + input.taxCents;
  if (!isCents(input.declaredTotalCents, 0))
    return stop('declared_total_required');
  if (input.declaredTotalCents !== derivedTotal)
    return stop('total_mismatch', { derivedTotalCents: derivedTotal });
  const prev = input.previousQuote;
  if (prev && prev.quoteId === input.quoteId) {
    if (prev.declaredTotalCents !== derivedTotal ||
        prev.currency !== input.currency || prev.tier !== input.tier)
      return stop('quote_id_reused_with_different_terms');
    return { ok: true, decision: 'already_previewed',
      quoteId: input.quoteId, totalCents: derivedTotal,
      currency: input.currency, charge: 0, price: null, sellable: 0,
      destination: 'shop', membershipGranted: false,
      couponBurned: false, creditDeducted: false };
  }
  let consentBound = false;
  if (input.consent !== undefined) {
    const c = input.consent || {};
    const consentAt = parseTs(c.at);
    if (Number.isNaN(consentAt)) return stop('consent_time_must_carry_timezone');
    if (consentAt < issued || consentAt > expires)
      return stop('consent_outside_quote_validity');
    if (c.totalCents !== derivedTotal || c.currency !== input.currency)
      return stop('consent_total_mismatch_reconsent_required',
        { derivedTotalCents: derivedTotal });
    consentBound = true;
  }
  return { ok: true,
    decision: consentBound ? 'preview_confirmed_ready' : 'preview_valid',
    quoteId: input.quoteId, userId: input.userId, tier: input.tier,
    intervalMonths: input.intervalMonths, currency: input.currency,
    subtotalCents: input.subtotalCents, couponDiscountCents: coupon,
    loyaltyDiscountCents: loyalty, creditAppliedCents: credit,
    taxCents: input.taxCents, totalCents: derivedTotal,
    expiresAt: input.expiresAt, consentBound,
    note: '预览只组装报价，不扣款不开通不烧券不扣抵扣金；支付开通保留域',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    membershipGranted: false, couponBurned: false, creditDeducted: false };
}
module.exports = { checkMembershipCheckoutPreview,
  validateCheckoutPreviewPolicy, INTERVALS };
