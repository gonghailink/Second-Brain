'use strict';
/** membership_gift_card_check.js — 会员礼品卡校验
 * （纯逻辑，图纸行:会员系统）
 * 与 gift_membership（直接赠送会员期限）/
 * membership_credit（平台抵扣金）/coupon（优惠券）
 * 分工：本件专管「预付面额礼品卡的购买与兑换」，
 * 防余额被费用侵蚀、兑换即冒充开通、整卡码明文
 * 入册、转卖/折现、部分兑换后余款被吞。
 * 铁律：
 *  - 面额宿主供给（分，正整数+币种），本件不写死
 *    金额，price=null、sellable=0；购买激活须
 *    paymentConfirmed + orderId，缺一只是预览；
 *  - 兑换只抵扣结账金额、永不直接开通档位，开通
 *    仍走 activation 的付款确认；矩阵社交
 *    OFF_RESERVED 永不由礼品卡解锁；
 *  - 余额全派生：face - redeemed = remaining，部分
 *    兑换余款保留，声明对不上即停并回派生值；
 *  - 永不折现、永不转卖/上市场、永不收维护费侵蚀
 *    余额；有效期草案默认不过期，宿主若设须
 *    >= 1825 天（未定版不冒充承诺，法律面待审）；
 *  - 卡码只许哈希登记，整卡码/凭证字段递归拒绝
 *    只报字段名不回显；入口商店/个人中心永不去
 *    市场；管理员超集同路不需购买。 */
const VENUES = Object.freeze(['shop', 'personal_center']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv', 'iban',
  'authorization', 'bearer', 'giftCardCode', 'cardCode',
  'redemptionCode', 'fullCode'];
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
    activated: false, redeemedCents: 0, charge: 0,
    price: null, sellable: 0, cashOut: false,
    transferable: false, grantsTierDirectly: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateGiftCardPolicy(p = {}) {
  const errors = [];
  if (p.cashOutAllowed) errors.push('gift_card_never_cash_out');
  if (p.resaleAllowed || p.sellOnMarket)
    errors.push('gift_card_never_resale_or_market');
  if (p.maintenanceFee || p.balanceErosionFee)
    errors.push('gift_card_balance_never_eroded_by_fees');
  if (p.grantsTierDirectly)
    errors.push('redemption_never_grants_tier_directly');
  if (p.includesMatrixSocial)
    errors.push('matrix_social_off_reserved_never_included');
  if (p.forfeitRemainderOnPartialUse)
    errors.push('partial_use_remainder_must_be_kept');
  if (p.storeFullCode)
    errors.push('only_code_hash_may_be_stored');
  let expiryDays = null; // 草案默认不过期
  if (p.expiryDays !== undefined && p.expiryDays !== null) {
    if (!Number.isInteger(p.expiryDays) || p.expiryDays < 1825)
      errors.push('expiry_if_set_must_be_integer_at_least_1825');
    else expiryDays = p.expiryDays;
  }
  return { ok: errors.length === 0, errors, expiryDays,
    expiryIsDraft: p.expiryDays === undefined };
}
function checkGiftCard(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateGiftCardPolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_gift_card_policy',
    { errors: policy.errors });
  if (input.isAdmin)
    return stop('admin_superset_no_purchase_needed');
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('gift_card_entry_shop_or_personal_center');
  const faceCents = input.faceCents;
  if (!Number.isInteger(faceCents) || faceCents <= 0)
    return stop('host_face_cents_positive_integer_required');
  if (typeof input.currency !== 'string' ||
      !/^[A-Z]{3}$/.test(input.currency))
    return stop('currency_code_required');
  if (typeof input.codeHash !== 'string' ||
      !/^[0-9a-f]{64}$/.test(input.codeHash))
    return stop('code_hash_64hex_required');
  const activated = input.paymentConfirmed === true &&
    typeof input.orderId === 'string' &&
    input.orderId.length > 0;
  if (input.paymentConfirmed && !activated)
    return stop('order_id_required_to_activate');
  // 兑换派生：已兑 + 本次兑不得超面额，余款保留
  const alreadyRedeemed = input.alreadyRedeemedCents ?? 0;
  const redeemNow = input.redeemNowCents ?? 0;
  for (const [name, v] of [['alreadyRedeemedCents',
      alreadyRedeemed], ['redeemNowCents', redeemNow]]) {
    if (!Number.isInteger(v) || v < 0)
      return stop(`${name}_non_negative_integer`);
  }
  if (redeemNow > 0 && !activated)
    return stop('unactivated_card_cannot_redeem');
  const redeemedTotal = alreadyRedeemed + redeemNow;
  if (redeemedTotal > faceCents)
    return stop('redemption_exceeds_face_value',
      { derivedRemainingCents: faceCents - alreadyRedeemed });
  const remainingCents = faceCents - redeemedTotal;
  if (input.declaredRemainingCents !== undefined &&
      input.declaredRemainingCents !== remainingCents)
    return stop('declared_remaining_mismatch',
      { derived: remainingCents });
  if (input.cardFrozen && redeemNow > 0)
    return stop('frozen_card_cannot_redeem');
  return { ok: true,
    decision: !activated ? 'gift_card_preview_only'
      : redeemNow > 0 ? 'gift_card_redeemed_to_checkout'
      : 'gift_card_activated',
    activated, faceCents, currency: input.currency,
    redeemedCents: redeemNow, redeemedTotalCents: redeemedTotal,
    remainingCents, remainderKept: true,
    expiryDays: policy.expiryDays,
    expiryIsDraft: policy.expiryIsDraft,
    grantsTierDirectly: false,
    appliesToCheckoutOnly: true,
    venue: input.venue || 'shop',
    charge: activated && redeemNow === 0 &&
      alreadyRedeemed === 0 ? faceCents : 0,
    price: null, sellable: 0, cashOut: false,
    transferable: false, matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateGiftCardPolicy, checkGiftCard };
