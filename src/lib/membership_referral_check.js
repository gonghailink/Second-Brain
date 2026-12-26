'use strict';
/** membership_referral_check.js — 会员推荐奖励校验（纯逻辑，图纸行:会员系统）
 * 与 invite（邀人建号）/coupon（优惠码）/loyalty（忠诚折扣）/
 * gift_membership（赠送会员）分工：本件专管「老会员推荐新人
 * 首次付费后给推荐人延会员期」的资格与防刷判定。
 * 铁律：
 *  - 自推永不奖：推荐人=被推荐人判错；同邮箱别名归一/
 *    同设备等同体信号由宿主标记，命中停下走人工核查，
 *    不许一人多号刷奖励（一邮箱一账号）；
 *  - 奖励只认真付费：被推荐人须新账号、首次付费档、
 *    paymentConfirmed + orderId，免费注册/试用/赠送/
 *    管理员授予期不触发奖励，付款前发奖策略层判错；
 *  - 奖励只延会员期：天数宿主下发有界（草案默认上限
 *    30 天、宿主只许配更低 1–30），永不提现/转让/抵
 *    市场消费，声明天数与宿主表对不上判错给派生值；
 *  - 归因有窗：推荐点击须在被推荐人注册之前、归因窗内
 *    （草案默认 30 天、宿主可配置 1–90），过期点击不
 *    归因，不许事后补认领；
 *  - 冷静期后才发：付款后过退款冷静期（草案默认 14 天、
 *    宿主可配置 0–60）才许发奖，期内退款/拒付不发；
 *  - 周期上限防刷：单周期获奖次数有界（草案默认 10、
 *    宿主可配置 1–50），到顶停发不累积欠账；
 *  - 同 orderId 幂等 already_rewarded，同号换被推荐人
 *    判错；推荐人不解锁功能、档位不变，矩阵社交
 *    OFF_RESERVED 不因推荐解锁；去商店永不去市场，
 *    price=null、sellable=0、charge=0；凭证字段递归
 *    拒绝只报字段名。本件只判定不落库不真发奖励。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const DEFAULT_MAX_REWARD_DAYS = 30;
const DEFAULT_ATTRIBUTION_DAYS = 30;
const DEFAULT_HOLD_DAYS = 14;
const DEFAULT_MAX_PER_PERIOD = 10;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization',
  'bearer'];
const DAY = 86400000;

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
    rewardGranted: false, cashOutCents: 0,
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
function boundedInt(v, lo, hi) {
  return Number.isInteger(v) && v >= lo && v <= hi;
}
function validateReferralPolicy(p = {}) {
  const errors = [];
  if (p.allowSelfReferral) errors.push('self_referral_never_rewarded');
  if (p.cashOutReward) errors.push('reward_extends_membership_never_cash');
  if (p.transferableReward) errors.push('reward_not_transferable');
  if (p.rewardBeforePayment)
    errors.push('reward_only_after_confirmed_payment');
  if (p.rewardFreeSignup)
    errors.push('free_signup_never_triggers_reward');
  if (p.unlimitedPerPeriod)
    errors.push('per_period_reward_cap_required');
  let maxRewardDays = DEFAULT_MAX_REWARD_DAYS;
  if (p.maxRewardDays !== undefined) {
    if (!boundedInt(p.maxRewardDays, 1, DEFAULT_MAX_REWARD_DAYS))
      errors.push('max_reward_days_out_of_bounds');
    else maxRewardDays = p.maxRewardDays;
  }
  let attributionDays = DEFAULT_ATTRIBUTION_DAYS;
  if (p.attributionDays !== undefined) {
    if (!boundedInt(p.attributionDays, 1, 90))
      errors.push('attribution_days_out_of_bounds');
    else attributionDays = p.attributionDays;
  }
  let holdDays = DEFAULT_HOLD_DAYS;
  if (p.holdDays !== undefined) {
    if (!boundedInt(p.holdDays, 0, 60))
      errors.push('hold_days_out_of_bounds');
    else holdDays = p.holdDays;
  }
  let maxPerPeriod = DEFAULT_MAX_PER_PERIOD;
  if (p.maxPerPeriod !== undefined) {
    if (!boundedInt(p.maxPerPeriod, 1, 50))
      errors.push('max_per_period_out_of_bounds');
    else maxPerPeriod = p.maxPerPeriod;
  }
  return { ok: errors.length === 0, errors, maxRewardDays,
    attributionDays, holdDays, maxPerPeriod,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipReferralReward(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateReferralPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('referral_only_in_shop_never_market');
  if (!isId(input.referrerId) || !isId(input.refereeId))
    return stop('referrer_and_referee_id_required');
  if (input.referrerId === input.refereeId)
    return stop('self_referral_never_rewarded');
  if (input.sameIdentitySignal)
    return stop('same_identity_signal_manual_review_first');
  if (!TIER_IDS.includes(input.referrerTier) ||
      !TIER_IDS.includes(input.refereeTier))
    return stop('unknown_tier');
  if (input.referrerTier === 'free')
    return stop('referrer_must_be_paid_member');
  if (input.isAdmin) return stop('admin_superset_no_referral_reward');
  if (input.accountBanned)
    return stop('banned_account_use_appeal_first');
  if (input.refereeTier === 'free')
    return stop('free_signup_never_triggers_reward');
  if (input.refereeExistingAccount)
    return stop('referee_must_be_new_account');
  if (input.refereeTermKind !== undefined &&
      input.refereeTermKind !== 'paid')
    return stop('only_paid_term_triggers_reward');
  const clicked = parseTs(input.clickedAt);
  const registered = parseTs(input.refereeRegisteredAt);
  const paid = parseTs(input.paidAt);
  const requested = parseTs(input.requestedAt);
  if ([clicked, registered, paid, requested].some(Number.isNaN))
    return stop('timestamps_must_carry_timezone');
  if (clicked > registered)
    return stop('referral_click_must_precede_registration');
  if (registered - clicked > pol.attributionDays * DAY)
    return stop('attribution_window_expired',
      { attributionDays: pol.attributionDays });
  if (paid < registered) return stop('payment_before_registration');
  if (input.paymentConfirmed !== true || !isId(input.orderId))
    return stop('payment_confirmation_and_order_required');
  if (input.refunded || input.chargebackOpen)
    return stop('refunded_or_chargeback_no_reward');
  const releaseAt = paid + pol.holdDays * DAY;
  if (requested < releaseAt)
    return stop('reward_hold_period_not_elapsed',
      { derivedReleaseAt: new Date(releaseAt).toISOString() });
  const rewardDays = input.hostRewardDays;
  if (!boundedInt(rewardDays, 1, pol.maxRewardDays))
    return stop('host_reward_days_out_of_bounds',
      { maxRewardDays: pol.maxRewardDays });
  if (input.declaredRewardDays !== undefined &&
      input.declaredRewardDays !== rewardDays)
    return stop('reward_days_mismatch',
      { derivedRewardDays: rewardDays });
  const used = input.rewardsThisPeriod === undefined
    ? 0 : input.rewardsThisPeriod;
  if (!Number.isInteger(used) || used < 0)
    return stop('rewards_this_period_nonnegative_integer');
  if (used >= pol.maxPerPeriod)
    return stop('per_period_reward_cap_reached',
      { maxPerPeriod: pol.maxPerPeriod });
  const prev = input.previousReward;
  if (prev && prev.orderId === input.orderId) {
    if (prev.refereeId !== input.refereeId)
      return stop('order_id_reused_with_different_referee');
    return { ok: true, decision: 'already_rewarded',
      orderId: input.orderId, rewardDays, charge: 0,
      price: null, sellable: 0, destination: 'shop',
      rewardGranted: false, cashOutCents: 0,
      matrixSocial: 'OFF_RESERVED' };
  }
  return { ok: true, decision: 'ready_to_grant_reward',
    referrerId: input.referrerId, refereeId: input.refereeId,
    refereeTier: input.refereeTier, orderId: input.orderId,
    rewardDays, rewardKind: 'membership_extension_days',
    releaseAt: new Date(releaseAt).toISOString(),
    note: '判定只放行发奖，延会员期归宿主；奖励永不提现转让',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    rewardGranted: false, cashOutCents: 0,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipReferralReward,
  validateReferralPolicy, DEFAULT_MAX_REWARD_DAYS,
  DEFAULT_ATTRIBUTION_DAYS, DEFAULT_HOLD_DAYS,
  DEFAULT_MAX_PER_PERIOD };
