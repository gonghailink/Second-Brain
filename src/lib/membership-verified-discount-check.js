'use strict';
/** membership_verified_discount_check.js — 会员核验折扣资格校验
 * （纯逻辑，图纸行:会员系统）
 * 与 coupon（优惠码）/loyalty（忠诚折扣）/regional_availability
 * （地区开通）/price（价表）分工：本件专管「身份核验后才给
 * 的折扣」（如学生/教师/公益，类别与折扣率全宿主下发、
 * 本件不写死任何类别名单之外的数值、不定价）资格判定。
 * 铁律：
 *  - 折扣率宿主下发派生复算：声明 bps 与宿主表对不上
 *    判错给派生值；总上限草案默认 2000bps（20%）、宿主
 *    只许配更低（0–2000），超上限不静默截断直接停；
 *  - 核验须真且未过期：status 只认 verified，核验时刻
 *    带时区不晚于请求、到期时刻在生效时刻之后，过期
 *    须重新核验，不许拿过期核验续折扣；
 *  - 只向前生效：生效时刻须在请求之后（下一续费点由
 *    宿主给），永不追溯退款已付周期；
 *  - 永不叠加：与优惠码/忠诚折扣同单叠加判错（与
 *    checkout_preview 同口径），折扣不解锁功能、档位
 *    不变，矩阵社交 OFF_RESERVED 不解锁；
 *  - 证明材料只带元数据：证件号/证明原文/凭证字段
 *    递归拒绝只报字段名，核验结论归宿主/第三方；
 *  - 免费档无折扣、管理员超集不用、试用/赠送/管理员
 *    授予期不叠折扣，只认真付费会员期；同意须新鲜
 *    且绑类别+折扣率；同 claimId 幂等、同号换条款判错；
 *  - 去商店永不去市场，price=null、sellable=0、charge=0。
 *    本件只判定不落库不真核验不扣款。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const DEFAULT_MAX_BPS = 2000;
const SENSITIVE_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization',
  'bearer', 'idNumber', 'documentText', 'proofDocument',
  'studentId', 'certificateText'];
function findSensitive(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (SENSITIVE_FIELDS.includes(k)) return k;
    const hit = findSensitive(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, destination: 'shop',
    membershipGranted: false, discountApplied: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function parseTs(v) {
  if (typeof v !== 'string' || !/[Tt ]\d{2}:\d{2}/.test(v)) return NaN;
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(v.trim())) return NaN;
  return Date.parse(v);
}
function validateVerifiedDiscountPolicy(p = {}) {
  const errors = [];
  if (p.stackWithCoupon) errors.push('never_stack_with_coupon');
  if (p.stackWithLoyalty) errors.push('never_stack_with_loyalty');
  if (p.retroactiveRefund) errors.push('never_retroactive_refund');
  if (p.discountUnlocksFeatures)
    errors.push('discount_never_unlocks_features');
  if (p.autoRenewDiscountWithoutReverify)
    errors.push('expired_verification_never_auto_renews_discount');
  let maxBps = DEFAULT_MAX_BPS;
  if (p.maxBps !== undefined) {
    if (!Number.isInteger(p.maxBps) || p.maxBps < 0 ||
        p.maxBps > DEFAULT_MAX_BPS)
      errors.push('max_bps_out_of_bounds_host_may_only_lower');
    else maxBps = p.maxBps;
  }
  const table = p.discountBpsByCategory;
  if (!table || typeof table !== 'object' || Array.isArray(table) ||
      Object.keys(table).length === 0)
    errors.push('discount_table_host_supplied_required');
  else {
    for (const [cat, bps] of Object.entries(table)) {
      if (!isId(cat) || !Number.isInteger(bps) || bps <= 0 ||
          bps > maxBps)
        errors.push('discount_bps_invalid_or_over_cap:' + cat);
    }
  }
  return { ok: errors.length === 0, errors, maxBps,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipVerifiedDiscount(input = {}) {
  const sens = findSensitive(input);
  if (sens) return stop('sensitive_field_rejected', { field: sens });
  const pol = validateVerifiedDiscountPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('verified_discount_only_in_shop_never_market');
  if (!isId(input.userId)) return stop('user_id_required');
  if (!TIER_IDS.includes(input.tier)) return stop('unknown_tier');
  if (input.tier === 'free')
    return stop('free_tier_no_verified_discount');
  if (input.isAdmin)
    return stop('admin_superset_no_verified_discount');
  if (['trial', 'gift', 'admin_grant'].includes(input.termSource))
    return stop('non_paid_term_no_verified_discount');
  if (input.termSource !== undefined && input.termSource !== 'paid')
    return stop('unknown_term_source');
  if (!isId(input.category) ||
      !(input.category in input.policy.discountBpsByCategory))
    return stop('unknown_discount_category');
  const derivedBps = input.policy.discountBpsByCategory[input.category];
  if (input.declaredDiscountBps !== undefined &&
      input.declaredDiscountBps !== derivedBps)
    return stop('discount_bps_mismatch',
      { derivedDiscountBps: derivedBps });
  if (input.couponApplied) return stop('never_stack_with_coupon');
  if (input.loyaltyApplied) return stop('never_stack_with_loyalty');
  const requested = parseTs(input.requestedAt);
  const effective = parseTs(input.effectiveAt);
  const consent = parseTs(input.consentAt);
  if ([requested, effective, consent].some(Number.isNaN))
    return stop('timestamps_must_carry_timezone');
  if (effective <= requested)
    return stop('discount_effective_next_cycle_only_never_retroactive');
  if (consent > requested ||
      input.consentCategory !== input.category ||
      input.consentDiscountBps !== derivedBps)
    return stop('fresh_consent_bound_to_category_and_bps_required');
  const v = input.verification || {};
  if (v.status !== 'verified')
    return stop('verification_must_be_verified_by_host');
  if (!['host', 'third_party'].includes(v.verifierType))
    return stop('verifier_type_host_or_third_party_required');
  const verifiedAt = parseTs(v.verifiedAt);
  const expiresAt = parseTs(v.expiresAt);
  if ([verifiedAt, expiresAt].some(Number.isNaN))
    return stop('verification_timestamps_must_carry_timezone');
  if (verifiedAt > requested)
    return stop('verification_in_future');
  if (expiresAt <= effective)
    return stop('verification_expires_before_effective_reverify_first',
      { verificationExpiresAt: new Date(expiresAt).toISOString() });
  if (input.accountBanned)
    return stop('banned_account_use_appeal_first');
  if (input.chargebackOpen) return stop('open_chargeback_settle_first');
  const debt = input.outstandingDebtCents === undefined
    ? 0 : input.outstandingDebtCents;
  if (!Number.isInteger(debt) || debt < 0)
    return stop('debt_must_be_nonnegative_integer_cents');
  if (debt > 0) return stop('outstanding_debt_settle_first',
    { outstandingDebtCents: debt });
  if (!isId(input.claimId)) return stop('claim_id_required');
  const prev = input.previousClaim;
  if (prev && prev.claimId === input.claimId) {
    if (prev.category !== input.category || prev.tier !== input.tier ||
        prev.discountBps !== derivedBps)
      return stop('claim_id_reused_with_different_terms');
    return { ok: true, decision: 'already_claimed',
      claimId: input.claimId, category: input.category,
      discountBps: derivedBps, charge: 0, price: null, sellable: 0,
      destination: 'shop', membershipGranted: false,
      discountApplied: false, matrixSocial: 'OFF_RESERVED' };
  }
  return { ok: true, decision: 'ready_to_apply_verified_discount',
    userId: input.userId, tier: input.tier,
    category: input.category, discountBps: derivedBps,
    claimId: input.claimId,
    effectiveAt: new Date(effective).toISOString(),
    verificationExpiresAt: new Date(expiresAt).toISOString(),
    retroactiveRefundCents: 0,
    note: '判定只放行下一周期折扣，核验/落库/扣款归宿主；支付开通保留域',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    membershipGranted: false, discountApplied: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipVerifiedDiscount,
  validateVerifiedDiscountPolicy, DEFAULT_MAX_BPS };
