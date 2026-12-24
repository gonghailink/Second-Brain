'use strict';
/** membership_waitlist_check.js — 会员候补名单校验（纯逻辑，图纸行:会员系统）
 * 与 invite（邀人建号）/regional_availability（地区开通判定）/
 * activation（付款后开通开关）/coupon（优惠）分工：本件专管
 * 「付费档名额满/分批放量时排队候补」的公平与认领判定。
 * 铁律：
 *  - 排队免费、永不付费插队：交钱跳过前面的人策略层判错；
 *    位置不可转让/出售（防黄牛倒卖名额、一邮箱一账号）；
 *  - 位置派生复算：position = entriesAhead + 1，声明对不上
 *    判错给派生值；只有排到最前（ahead=0）才许发认领邀请，
 *    不许跳过前面的人先邀后面；
 *  - 名额没满不许假排队：capacityFull 非 true 直接去商店，
 *    候补名单不许当营销蓄水池扣人；
 *  - 认领窗口有界：草案默认 72 小时（宿主可配置 24–336），
 *    到期时刻派生复算，过期邀请失效、位置释放给下一位，
 *    不许无限期占位；过期后重新排队从队尾开始；
 *  - 认领仍走付款开通口径：须 paymentConfirmed + orderId +
 *    新鲜明示同意（同意在邀请发出之后、认领之前），候补
 *    本身不扣款不开通、不自动扣款占位；
 *  - 同账号同档重复排队幂等 already_waitlisted，同号换档
 *    判错；免费档不排队、管理员超集不用排队；
 *  - 等待时长只许估算明示不许保证（guaranteedWait 判错）；
 *  - 去商店永不去市场，price=null、sellable=0、charge=0，
 *    矩阵社交 OFF_RESERVED 不因候补解锁；凭证字段递归
 *    拒绝只报字段名。本件只判定不落库不真发邀请。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const DEFAULT_CLAIM_WINDOW_HOURS = 72;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization',
  'bearer'];
const HOUR = 3600000;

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
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, destination: 'shop',
    membershipGranted: false, matrixSocial: 'OFF_RESERVED',
    ...extra };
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
function validateWaitlistPolicy(p = {}) {
  const errors = [];
  if (p.payToSkip) errors.push('queue_position_never_for_sale');
  if (p.transferablePosition)
    errors.push('waitlist_position_not_transferable');
  if (p.autoChargeOnOffer)
    errors.push('offer_never_auto_charges');
  if (p.chargeToJoin) errors.push('joining_waitlist_is_free');
  if (p.guaranteedWait) errors.push('wait_time_estimate_never_guaranteed');
  if (p.holdForever) errors.push('claim_window_must_expire');
  let claimWindowHours = DEFAULT_CLAIM_WINDOW_HOURS;
  if (p.claimWindowHours !== undefined) {
    if (!Number.isInteger(p.claimWindowHours) ||
        p.claimWindowHours < 24 || p.claimWindowHours > 336)
      errors.push('claim_window_hours_out_of_bounds');
    else claimWindowHours = p.claimWindowHours;
  }
  return { ok: errors.length === 0, errors, claimWindowHours,
    charge: 0, price: null, sellable: 0 };
}
function baseChecks(input) {
  const cred = findCredential(input);
  if (cred) return { error: stop('credential_field_rejected',
    { field: cred }) };
  const pol = validateWaitlistPolicy(input.policy || {});
  if (!pol.ok) return { error: stop('invalid_policy',
    { errors: pol.errors }) };
  if (input.venue !== undefined && input.venue !== 'shop')
    return { error: stop('waitlist_only_in_shop_never_market') };
  if (!isId(input.userId)) return { error: stop('user_id_required') };
  if (!TIER_IDS.includes(input.targetTier))
    return { error: stop('unknown_tier') };
  if (input.targetTier === 'free')
    return { error: stop('free_tier_no_waitlist') };
  if (input.isAdmin)
    return { error: stop('admin_superset_no_waitlist') };
  if (input.accountBanned)
    return { error: stop('banned_account_use_appeal_first') };
  return { pol };
}
function checkMembershipWaitlistJoin(input = {}) {
  const { pol, error } = baseChecks(input);
  if (error) return error;
  if (input.capacityFull !== true)
    return stop('capacity_open_go_direct_to_shop');
  const ahead = input.entriesAhead;
  if (!Number.isInteger(ahead) || ahead < 0)
    return stop('entries_ahead_host_supplied_nonnegative_integer');
  const position = ahead + 1;
  if (input.declaredPosition !== undefined &&
      input.declaredPosition !== position)
    return stop('position_mismatch', { derivedPosition: position });
  const requested = parseTs(input.requestedAt);
  const joined = parseTs(input.joinedAt);
  if ([requested, joined].some(Number.isNaN))
    return stop('timestamps_must_carry_timezone');
  if (joined > requested) return stop('joined_at_in_future');
  const prev = input.existingEntry;
  if (prev) {
    if (prev.targetTier !== input.targetTier)
      return stop('already_waitlisted_for_other_tier',
        { existingTier: prev.targetTier });
    return { ok: true, decision: 'already_waitlisted',
      userId: input.userId, targetTier: input.targetTier,
      position, charge: 0, price: null, sellable: 0,
      destination: 'shop', membershipGranted: false,
      matrixSocial: 'OFF_RESERVED' };
  }
  return { ok: true, decision: 'waitlisted',
    userId: input.userId, targetTier: input.targetTier,
    position, entriesAhead: ahead,
    claimWindowHours: pol.claimWindowHours,
    waitEstimateGuaranteed: false,
    note: '排队免费不可插队不可转让；排到最前才发认领邀请，认领仍须付款确认',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    membershipGranted: false, matrixSocial: 'OFF_RESERVED' };
}
function checkMembershipWaitlistClaim(input = {}) {
  const { pol, error } = baseChecks(input);
  if (error) return error;
  const ahead = input.entriesAhead;
  if (!Number.isInteger(ahead) || ahead < 0)
    return stop('entries_ahead_host_supplied_nonnegative_integer');
  if (ahead !== 0)
    return stop('not_at_front_of_queue', { derivedPosition: ahead + 1 });
  const offered = parseTs(input.offeredAt);
  const requested = parseTs(input.requestedAt);
  if ([offered, requested].some(Number.isNaN))
    return stop('timestamps_must_carry_timezone');
  if (offered > requested) return stop('offer_in_future');
  const expires = offered + pol.claimWindowHours * HOUR;
  if (input.declaredOfferExpiresAt !== undefined &&
      parseTs(input.declaredOfferExpiresAt) !== expires)
    return stop('offer_expiry_mismatch',
      { derivedOfferExpiresAt: new Date(expires).toISOString() });
  if (requested > expires)
    return stop('claim_window_expired_rejoin_at_tail',
      { derivedOfferExpiresAt: new Date(expires).toISOString() });
  const consentAt = parseTs(input.consentAt);
  if (Number.isNaN(consentAt) || consentAt < offered ||
      consentAt > requested)
    return stop('fresh_claim_consent_required');
  if (input.chargebackOpen) return stop('open_chargeback_settle_first');
  const debt = input.outstandingDebtCents === undefined
    ? 0 : input.outstandingDebtCents;
  if (!Number.isInteger(debt) || debt < 0)
    return stop('debt_must_be_nonnegative_integer_cents');
  if (debt > 0) return stop('outstanding_debt_settle_first',
    { outstandingDebtCents: debt });
  if (input.paymentConfirmed !== true || !isId(input.orderId))
    return stop('payment_confirmation_and_order_required');
  const prev = input.previousClaim;
  if (prev && prev.orderId === input.orderId) {
    if (prev.targetTier !== input.targetTier)
      return stop('order_id_reused_with_different_tier');
    return { ok: true, decision: 'already_claimed',
      orderId: input.orderId, targetTier: input.targetTier,
      charge: 0, price: null, sellable: 0, destination: 'shop',
      membershipGranted: false, matrixSocial: 'OFF_RESERVED' };
  }
  return { ok: true, decision: 'ready_to_claim_membership',
    userId: input.userId, targetTier: input.targetTier,
    orderId: input.orderId, position: 1,
    offerExpiresAt: new Date(expires).toISOString(),
    note: '判定只放行认领，开通归宿主；支付开通保留域',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    membershipGranted: false, matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipWaitlistJoin,
  checkMembershipWaitlistClaim, validateWaitlistPolicy,
  DEFAULT_CLAIM_WINDOW_HOURS };
