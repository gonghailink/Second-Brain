'use strict';
/**
 * coupon_check.js — 会员优惠券校验（商店大类纯逻辑）
 *
 * 定版口径：
 *  - 优惠券只抵商店会员套餐（商店买会员），市场购物/开店/广告不用本件，
 *    venue 恒 shop、永不指市场。免费档无价可抵；管理员超集无购买、无用券。
 *  - 一单一券、永不叠加（stacking 恒拒）；券须用户主动输入，永不自动
 *    套用（autoApply 恒拒）。折扣永不把应付打到 0 或负数——全额免单
 *    不是优惠券的后门，要送会员走试用/人工开通，不靠券绕过支付。
 *  - 券定义必须写死适用档位、有效期、总张数（null 明标不限量）与
 *    每账号上限；兑换历史必须由宿主传入，未知一律拒绝，不许靠漏传
 *    历史重置资格（同试用历史口径）。核销只发生在支付成功之后，
 *    下单套券不烧券，弃单不浪费用户次数。
 *  - price=null 价格待定、支付未开：订单金额未知或支付未开时意图
 *    一律 fail-closed 拒绝，优惠券不冒充可售、不绕过定价保留域。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 时长表防漂移）：
 * 不读 DOM、不联网、不存偏好、不碰支付、不核销、不开通会员。
 */
const { TIERS } = require('./tier_charts.js');
const { DURATIONS } = require('./shop_logic.js');

const MAX_PERCENT = 90; // 折扣率硬上限防误配近乎免单，宿主策略只能调小
const DEFAULT_MAX_PERCENT = 50; // 策略默认上限，宿主可配（非定价决定）
const COUPON_KINDS = Object.freeze(['percent', 'amount']);
const PAID_TIER_IDS = Object.freeze(TIERS.filter((t) => t.id !== 'free').map((t) => t.id));

function tierIndex(id) {
  const i = TIERS.findIndex((t) => t.id === id);
  if (i < 0) throw new RangeError(`unknown tier: ${id}`);
  return i;
}
function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
function money(n) { return Math.round(n * 100) / 100; }
function isMoney(n) {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 &&
    Math.abs(n * 100 - Math.round(n * 100)) < 1e-9; // 三位小数判错不静默改额
}

/** 券码归一：去首尾空白、转大写；4..32 位字母数字开头，可含 - _。 */
function normalizeCouponCode(code) {
  if (typeof code !== 'string') return { ok: false, reason: 'bad_code' };
  const c = code.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{3,31}$/.test(c)) return { ok: false, reason: 'bad_code' };
  return { ok: true, code: c };
}

/**
 * 优惠券策略校验：maxPercent 宿主配置整数 1..MAX_PERCENT（默认 50）；
 * stacking / autoApply 传 true 判错不静默修正。
 */
function validateCouponPolicy(policy) {
  const p = policy || {};
  if (p.stacking === true) return { ok: false, reason: 'stacking_forbidden' };
  if (p.autoApply === true) return { ok: false, reason: 'auto_apply_forbidden' };
  const m = p.maxPercent === undefined ? DEFAULT_MAX_PERCENT : p.maxPercent;
  if (!Number.isInteger(m) || m < 1 || m > MAX_PERCENT) {
    return { ok: false, reason: 'bad_max_percent' };
  }
  return { ok: true, maxPercent: m, stacking: false, autoApply: false };
}

/**
 * 券定义校验。入参 def:
 * { code, kind:'percent'|'amount', value, tiers:[付费档...],
 *   durations?:[月数...]（缺省全时长）, startsAt, expiresAt,
 *   maxRedemptions: 正整数|null（null 明标不限量，缺省判错不猜）,
 *   maxPerAccount?: 正整数（默认 1）, firstPurchaseOnly?: bool,
 *   minAmount?: 金额|null, maxDiscountAmount?: 金额|null（仅 percent 封顶）,
 *   status?: 'active'|'disabled' }
 * 通过返回归一后的冻结定义；任一字段坏 fail-closed 报 reason。
 */
function validateCouponDefinition(def, policy) {
  const pol = validateCouponPolicy(policy);
  if (!pol.ok) return { ok: false, reason: pol.reason };
  const d = def || {};
  if (d.stackable === true) return { ok: false, reason: 'stacking_forbidden' };
  const code = normalizeCouponCode(d.code);
  if (!code.ok) return { ok: false, reason: 'bad_code' };
  if (!COUPON_KINDS.includes(d.kind)) return { ok: false, reason: 'bad_kind' };
  if (d.kind === 'percent') {
    if (!Number.isInteger(d.value) || d.value < 1 || d.value > pol.maxPercent) {
      return { ok: false, reason: 'bad_percent', maxPercent: pol.maxPercent };
    }
  } else if (!isMoney(d.value)) {
    return { ok: false, reason: 'bad_amount_value' };
  }
  if (!Array.isArray(d.tiers) || d.tiers.length === 0) {
    return { ok: false, reason: 'bad_tiers' };
  }
  if (new Set(d.tiers).size !== d.tiers.length) return { ok: false, reason: 'bad_tiers' };
  for (const t of d.tiers) {
    if (t === 'free') return { ok: false, reason: 'free_tier_not_discountable' };
    if (!PAID_TIER_IDS.includes(t)) return { ok: false, reason: 'bad_tiers' };
  }
  const durations = d.durations === undefined
    ? DURATIONS.map((x) => x.months) : d.durations;
  if (!Array.isArray(durations) || durations.length === 0 ||
      new Set(durations).size !== durations.length ||
      durations.some((m) => !DURATIONS.some((x) => x.months === m))) {
    return { ok: false, reason: 'bad_durations' };
  }
  const start = parseDate(d.startsAt), exp = parseDate(d.expiresAt);
  if (!start) return { ok: false, reason: 'bad_starts_at' };
  if (!exp) return { ok: false, reason: 'bad_expires_at' };
  if (exp < start) return { ok: false, reason: 'bad_period' };
  if (d.maxRedemptions === undefined) return { ok: false, reason: 'bad_max_redemptions' };
  if (d.maxRedemptions !== null &&
      (!Number.isInteger(d.maxRedemptions) || d.maxRedemptions < 1)) {
    return { ok: false, reason: 'bad_max_redemptions' };
  }
  const per = d.maxPerAccount === undefined ? 1 : d.maxPerAccount;
  if (!Number.isInteger(per) || per < 1) return { ok: false, reason: 'bad_max_per_account' };
  if (d.minAmount !== undefined && d.minAmount !== null && !isMoney(d.minAmount)) {
    return { ok: false, reason: 'bad_min_amount' };
  }
  if (d.maxDiscountAmount !== undefined && d.maxDiscountAmount !== null &&
      !isMoney(d.maxDiscountAmount)) {
    return { ok: false, reason: 'bad_max_discount_amount' };
  }
  if (d.kind === 'amount' && d.maxDiscountAmount != null) {
    return { ok: false, reason: 'cap_only_for_percent' };
  }
  const status = d.status === undefined ? 'active' : d.status;
  if (status !== 'active' && status !== 'disabled') {
    return { ok: false, reason: 'bad_status' };
  }
  return { ok: true, coupon: Object.freeze({
    code: code.code, kind: d.kind, value: d.value,
    tiers: Object.freeze([...d.tiers]),
    durations: Object.freeze([...durations]),
    startsAt: d.startsAt, expiresAt: d.expiresAt,
    maxRedemptions: d.maxRedemptions, maxPerAccount: per,
    firstPurchaseOnly: d.firstPurchaseOnly === true,
    minAmount: d.minAmount == null ? null : d.minAmount,
    maxDiscountAmount: d.maxDiscountAmount == null ? null : d.maxDiscountAmount,
    status, venue: 'shop',
  }) };
}

/**
 * 折扣折算（只算不核销不扣款）：percent 按率折、maxDiscountAmount 封顶；
 * amount 定额抵。订单金额未知（price=null 阶段）返回 discount=null
 * 明标 price_pending，不猜金额。应付必须 > 0，抵满/超抵判错不静默夹零。
 */
function couponQuote(def, orderAmount, policy) {
  const v = validateCouponDefinition(def, policy);
  if (!v.ok) return { ok: false, reason: v.reason, discount: null, payable: null };
  if (!isMoney(orderAmount)) {
    return { ok: false, reason: 'price_pending', discount: null, payable: null };
  }
  const c = v.coupon;
  let discount = c.kind === 'percent'
    ? money(orderAmount * c.value / 100) : c.value;
  if (c.kind === 'percent' && c.maxDiscountAmount !== null) {
    discount = Math.min(discount, c.maxDiscountAmount);
  }
  const payable = money(orderAmount - discount);
  if (discount <= 0 || payable <= 0) {
    return { ok: false, reason: 'discount_exceeds_amount',
      discount: null, payable: null, originalAmount: orderAmount };
  }
  return { ok: true, code: c.code, kind: c.kind,
    originalAmount: orderAmount, discount, payable, venue: 'shop' };
}

/**
 * 用券资格判定（只判定+折算，不核销不开通）。
 * 入参 { coupon, code, targetTierId, durationMonths, orderAmount, today,
 *        totalRedeemed, accountRedeemed, isFirstPurchase?, isAdmin?, policy? }
 * 兑换历史两数必须是非负整数，未知拒绝；有效期含首尾日。
 */
function couponEligibility(input) {
  const o = input || {};
  tierIndex(o.targetTierId); // 未知档抛错不猜
  if (o.isAdmin) return { ok: false, eligible: false, reason: 'admin_superset' };
  if (o.targetTierId === 'free') {
    return { ok: false, eligible: false, reason: 'free_tier_not_discountable' };
  }
  const v = validateCouponDefinition(o.coupon, o.policy);
  if (!v.ok) return { ok: false, eligible: false, reason: v.reason };
  const c = v.coupon;
  const entered = normalizeCouponCode(o.code);
  if (!entered.ok) return { ok: false, eligible: false, reason: 'bad_code' };
  if (entered.code !== c.code) {
    return { ok: false, eligible: false, reason: 'code_mismatch' };
  }
  if (c.status === 'disabled') {
    return { ok: false, eligible: false, reason: 'coupon_disabled' };
  }
  const today = parseDate(o.today);
  if (!today) return { ok: false, eligible: false, reason: 'bad_today' };
  if (today < parseDate(c.startsAt)) {
    return { ok: false, eligible: false, reason: 'not_started', startsAt: c.startsAt };
  }
  if (today > parseDate(c.expiresAt)) {
    return { ok: false, eligible: false, reason: 'expired', expiresAt: c.expiresAt };
  }
  if (!c.tiers.includes(o.targetTierId)) {
    return { ok: false, eligible: false, reason: 'tier_not_applicable', tiers: c.tiers };
  }
  if (!c.durations.includes(o.durationMonths)) {
    return { ok: false, eligible: false, reason: 'duration_not_applicable',
      durations: c.durations };
  }
  for (const n of [o.totalRedeemed, o.accountRedeemed]) {
    if (!Number.isInteger(n) || n < 0) {
      return { ok: false, eligible: false, reason: 'redemption_history_unknown' };
    }
  }
  if (c.maxRedemptions !== null && o.totalRedeemed >= c.maxRedemptions) {
    return { ok: false, eligible: false, reason: 'exhausted' };
  }
  if (o.accountRedeemed >= c.maxPerAccount) {
    return { ok: false, eligible: false, reason: 'account_limit_reached' };
  }
  if (c.firstPurchaseOnly && o.isFirstPurchase !== true) {
    return { ok: false, eligible: false, reason: 'first_purchase_only' };
  }
  if (c.minAmount !== null && isMoney(o.orderAmount) && o.orderAmount < c.minAmount) {
    return { ok: false, eligible: false, reason: 'below_min_amount',
      minAmount: c.minAmount };
  }
  const quote = couponQuote(c, o.orderAmount, o.policy);
  if (!quote.ok) return { ok: false, eligible: false, reason: quote.reason, quote };
  return { ok: true, eligible: true, venue: 'shop', code: c.code,
    targetTierId: o.targetTierId, durationMonths: o.durationMonths,
    originalAmount: quote.originalAmount, discount: quote.discount,
    payable: quote.payable,
    remainingRedemptions: c.maxRedemptions === null
      ? null : c.maxRedemptions - o.totalRedeemed,
    accountRemaining: c.maxPerAccount - o.accountRedeemed,
    redeemOn: 'payment_success' }; // 支付成功才核销，套券下单不烧券
}

/** 券状态：disabled / upcoming / active / expired / exhausted / unknown / invalid。 */
function couponState(def, todayISO, totalRedeemed, policy) {
  const v = validateCouponDefinition(def, policy);
  if (!v.ok) return { state: 'invalid', reason: v.reason };
  const c = v.coupon;
  if (c.status === 'disabled') return { state: 'disabled', code: c.code };
  const today = parseDate(todayISO);
  if (!today) return { state: 'invalid', reason: 'bad_today' };
  if (today < parseDate(c.startsAt)) return { state: 'upcoming', code: c.code };
  if (today > parseDate(c.expiresAt)) return { state: 'expired', code: c.code };
  if (c.maxRedemptions !== null) {
    if (!Number.isInteger(totalRedeemed) || totalRedeemed < 0) {
      return { state: 'unknown', reason: 'redemption_history_unknown', code: c.code };
    }
    if (totalRedeemed >= c.maxRedemptions) return { state: 'exhausted', code: c.code };
  }
  return { state: 'active', code: c.code,
    remainingRedemptions: c.maxRedemptions === null
      ? null : c.maxRedemptions - totalRedeemed };
}

/**
 * 套券意图校验（fail-closed，只校验不核销不扣款不开通）。
 * 叠加第二张券、价格未定、支付未开任一不过即拒；全过才出 intent，
 * 核销时点写死 payment_success，宿主支付成功后才记兑换。
 */
function validateCouponIntent(input) {
  const o = input || {};
  const others = Array.isArray(o.appliedCouponCodes) ? o.appliedCouponCodes
    : (o.otherCouponCode ? [o.otherCouponCode] : []);
  if (others.length > 0) return { ok: false, reason: 'stacking_forbidden' };
  const el = couponEligibility(o);
  if (!el.eligible) return { ok: false, reason: el.reason, eligibility: el };
  if (o.paymentOpen !== true) return { ok: false, reason: 'payment_not_open' };
  return { ok: true, intent: Object.freeze({
    action: 'apply_coupon', venue: 'shop', // 抵会员只在商店，永不去市场
    code: el.code, targetTierId: el.targetTierId,
    durationMonths: el.durationMonths,
    originalAmount: el.originalAmount, discount: el.discount,
    payable: el.payable, redeemOn: 'payment_success',
  }) };
}

module.exports = {
  MAX_PERCENT,
  DEFAULT_MAX_PERCENT,
  COUPON_KINDS,
  PAID_TIER_IDS,
  normalizeCouponCode,
  validateCouponPolicy,
  validateCouponDefinition,
  couponQuote,
  couponEligibility,
  couponState,
  validateCouponIntent,
};
