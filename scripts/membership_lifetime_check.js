'use strict';
/** membership_lifetime_check.js — 会员终身档校验
 * （纯逻辑，图纸行:会员系统）
 * 与 price（暂定月价）/activation（付费开通开关）/
 * membership_transfer（期限转让）/ban（封号）分工：
 * 本件专管「一次性付费、对应档位终身有效」，
 * 防终身档偷偷到期/自动续费、拿终身当免封金牌、
 * 与订阅叠加双收费、转卖终身资格。
 * 铁律：
 *  - 只售付费档 entry/medium/advanced，免费档无终身、
 *    管理员超集同路不需购买；矩阵社交 OFF_RESERVED
 *    永不含在终身权益内；
 *  - 一次性付费、永不到期（expiresAt=null）、永不
 *    自动续费；价格宿主供给（分，正整数），本件不
 *    写死金额，price=null、sellable=0；
 *  - 开通须 paymentConfirmed + orderId，缺一只是预览
 *    不开通；已有活跃订阅须先停续费防双收费，不叠加；
 *  - 终身不是免封/免审：违规处置同路，数据主权不变；
 *    账号主动删除即终结，不转让/不转卖/不卖市场；
 *  - 退款窗草案默认 30 天、宿主可配置 0–90 天
 *    （未定版不冒充承诺），窗外只走法律/争议路；
 *  - 回本月数/折扣声称全派生复算，声明对不上即停；
 *  - 入口商店/个人中心永不去市场；凭证字段递归
 *    拒绝只报字段名不回显。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const PAID_TIERS = TIERS.map((t) => t.id)
  .filter((id) => id !== 'free');
const VENUES = Object.freeze(['shop', 'personal_center']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv', 'iban',
  'authorization', 'bearer'];
function findForbidden(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason,
    activated: false, expiresAt: null, autoRenew: false,
    charge: 0, price: null, sellable: 0,
    transferable: false, matrixSocial: 'OFF_RESERVED',
    ...extra };
}
function validateLifetimePolicy(p = {}) {
  const errors = [];
  if (p.autoRenew) errors.push('lifetime_never_auto_renews');
  if (p.hasExpiry || p.expiresAfterYears !== undefined)
    errors.push('lifetime_never_expires');
  if (p.transferable || p.resaleAllowed || p.sellOnMarket)
    errors.push('lifetime_never_transfer_or_resale');
  if (p.immunityFromBan || p.exemptFromReview)
    errors.push('lifetime_not_immunity_from_rules');
  if (p.includesMatrixSocial)
    errors.push('matrix_social_off_reserved_never_included');
  if (p.stackWithSubscription)
    errors.push('lifetime_never_stacks_double_charge');
  if (p.hiddenFairUseCap)
    errors.push('fair_use_terms_must_be_disclosed');
  let refundWindowDays = 30;
  if (p.refundWindowDays !== undefined) {
    if (!Number.isInteger(p.refundWindowDays) ||
        p.refundWindowDays < 0 || p.refundWindowDays > 90)
      errors.push('refund_window_must_be_integer_0_90');
    else refundWindowDays = p.refundWindowDays;
  }
  return { ok: errors.length === 0, errors,
    refundWindowDays,
    refundWindowIsDraft: p.refundWindowDays === undefined };
}
function checkLifetime(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateLifetimePolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_lifetime_policy',
    { errors: policy.errors });
  if (input.isAdmin)
    return stop('admin_superset_no_purchase_needed');
  if (!PAID_TIERS.includes(input.tier))
    return stop('lifetime_paid_tiers_only');
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('lifetime_entry_shop_or_personal_center');
  if (input.alreadyLifetime)
    return stop('already_lifetime_no_second_charge');
  const priceCents = input.priceCents;
  if (!Number.isInteger(priceCents) || priceCents <= 0)
    return stop('host_price_cents_positive_integer_required');
  if (typeof input.currency !== 'string' ||
      !/^[A-Z]{3}$/.test(input.currency))
    return stop('currency_code_required');
  // 回本月数派生：终身价 / 月价向上取整
  let breakEvenMonths = null;
  if (input.monthlyPriceCents !== undefined) {
    if (!Number.isInteger(input.monthlyPriceCents) ||
        input.monthlyPriceCents <= 0)
      return stop('monthly_price_must_be_positive_integer');
    breakEvenMonths = Math.ceil(
      priceCents / input.monthlyPriceCents);
    if (input.declaredBreakEvenMonths !== undefined &&
        input.declaredBreakEvenMonths !== breakEvenMonths)
      return stop('declared_break_even_mismatch',
        { derived: breakEvenMonths });
  }
  if (input.activeSubscription &&
      !input.subscriptionAutoRenewStopped)
    return stop('stop_subscription_renewal_before_lifetime');
  const activated = input.paymentConfirmed === true &&
    typeof input.orderId === 'string' &&
    input.orderId.length > 0;
  if (input.paymentConfirmed && !activated)
    return stop('order_id_required_to_activate');
  const daysSincePurchase = input.daysSincePurchase;
  let refundEligible = null;
  if (daysSincePurchase !== undefined) {
    if (!Number.isInteger(daysSincePurchase) ||
        daysSincePurchase < 0)
      return stop('days_since_purchase_non_negative_integer');
    refundEligible =
      daysSincePurchase <= policy.refundWindowDays;
  }
  return { ok: true,
    decision: activated ? 'lifetime_activated'
      : 'lifetime_preview_only',
    tier: input.tier, activated,
    expiresAt: null, autoRenew: false,
    priceCents, currency: input.currency,
    breakEvenMonths,
    refundWindowDays: policy.refundWindowDays,
    refundWindowIsDraft: policy.refundWindowIsDraft,
    refundEligible,
    subscriptionStacked: false,
    banAndReviewApply: true,
    endsOnAccountDeletion: true,
    venue: input.venue || 'shop',
    charge: activated ? priceCents : 0,
    price: null, sellable: 0, transferable: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { PAID_TIERS, validateLifetimePolicy,
  checkLifetime };
