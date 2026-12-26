'use strict';
/** billing_interval_switch_check.js — 会员账期间隔切换判定（纯逻辑）
 * 会员管理下一步：同档位内月付/季付/半年付/年付之间怎样换。
 * 与 upgrade/proration（换档差价）/billing_anchor（锚日不漂移）/
 * renew（续费叠加）分工，本件专管「间隔」：档位不变、开关不变，
 * 只变下一周期长度与金额。铁律：拉长默认下一周期生效（不搞
 * 期中惊喜扣款），期中立即拉长须宿主策略允许+支付确认+订单号
 * 且已付剩余期抵扣不重复收；缩短永不期中生效、永不缩短已付
 * 周期、不退现金（到期后按新间隔续）；换间隔须对新金额/新周期
 * 重新明示同意（不许偷偷改扣款节奏）；已有待生效切换时不叠加
 * 第二个（可先撤销待生效）；已登记取消/暂停中/试用/赠送/管理
 * 员授予期不许换；年付折算系数可配置不写死、金额派生复算，
 * 声明对不上判错。免费档无账期、管理员超集无购买动作。
 * price=null、sellable=0、charge=0，去商店永不去市场；
 * 只判定不落库不扣款不真切换。 */
const { TIERS } = require('./tier_charts.js');
const { DURATIONS, DEFAULT_ANNUAL_FACTOR } = require('./shop_logic.js');
const TIER_IDS = TIERS.map((t) => t.id);
const INTERVAL_MONTHS = Object.freeze(DURATIONS.map((d) => d.months));
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'password', 'secret', 'token',
  'cardNumber', 'card_number', 'cvv', 'iban', 'authorization', 'bearer'];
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
    sellable: 0, destination: 'shop', switched: false, ...extra };
}
function validateIntervalPolicy(p = {}) {
  const errors = [];
  if (p.shortenMidCycle) errors.push('shorten_never_mid_cycle');
  if (p.refundOnShorten) errors.push('no_cash_refund_on_shorten');
  if (p.silentSwitch) errors.push('reconsent_always_required');
  if (p.stackPending) errors.push('one_pending_switch_only');
  const factor = p.annualFactor === undefined
    ? DEFAULT_ANNUAL_FACTOR : p.annualFactor;
  if (!Number.isFinite(factor) || factor < 0.5 || factor > 1)
    errors.push('annual_factor_out_of_bounds');
  return { ok: errors.length === 0, errors, annualFactor: factor,
    allowImmediateLengthen: p.allowImmediateLengthen === true,
    charge: 0, price: null, sellable: 0 };
}
/** 新间隔一周期金额（分）派生复算：月价×月数，年付乘折算系数。 */
function derivePeriodAmountCents(monthlyPriceCents, months, annualFactor) {
  const factor = months === 12 ? annualFactor : 1;
  return Math.round(monthlyPriceCents * months * factor);
}
function checkIntervalSwitch(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateIntervalPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const { tier, fromMonths, toMonths } = input;
  if (!TIER_IDS.includes(tier)) return stop('unknown_tier');
  if (tier === 'free') return stop('free_tier_has_no_billing_interval');
  if (input.isAdmin) return stop('admin_superset_no_purchase_action');
  if (!INTERVAL_MONTHS.includes(fromMonths) ||
      !INTERVAL_MONTHS.includes(toMonths))
    return stop('unknown_interval', { allowedMonths: [...INTERVAL_MONTHS] });
  if (fromMonths === toMonths) return stop('same_interval_no_op');
  if (input.source === 'trial' || input.source === 'gift' ||
      input.source === 'admin_grant')
    return stop('non_paid_period_cannot_switch', { source: input.source });
  if (input.source !== 'paid') return stop('paid_source_must_be_proven');
  if (input.cancelScheduled)
    return stop('cancel_scheduled_switch_blocked');
  if (input.paused) return stop('paused_switch_blocked');
  if (input.pendingSwitchMonths !== undefined &&
      input.pendingSwitchMonths !== null)
    return stop('pending_switch_exists_cancel_first',
      { pendingSwitchMonths: input.pendingSwitchMonths });
  if (!input.consentToNewTerms)
    return stop('reconsent_to_new_amount_and_period_required');
  const monthly = input.monthlyPriceCents;
  if (!Number.isInteger(monthly) || monthly <= 0)
    return stop('monthly_price_cents_required_from_host');
  const derived = derivePeriodAmountCents(monthly, toMonths, pol.annualFactor);
  if (input.declaredPeriodAmountCents !== undefined &&
      input.declaredPeriodAmountCents !== derived)
    return stop('declared_amount_mismatch',
      { derivedPeriodAmountCents: derived });
  const lengthening = toMonths > fromMonths;
  const immediate = input.effective === 'immediate';
  if (!lengthening && immediate)
    return stop('shorten_never_mid_cycle');
  if (lengthening && immediate) {
    if (!pol.allowImmediateLengthen)
      return stop('immediate_lengthen_not_allowed_by_policy');
    if (!input.paymentConfirmed || !input.orderId)
      return stop('immediate_lengthen_needs_payment_confirmed_and_order');
    const remaining = input.remainingDays;
    if (!Number.isFinite(remaining) || remaining < 0)
      return stop('remaining_days_required_for_credit');
    return { ok: true, decision: 'switch_allowed_immediate', tier,
      fromMonths, toMonths, effective: 'immediate',
      switchesUnchanged: true, remainingPeriodCredited: true,
      doubleCharge: false, expiryShortened: false,
      periodAmountCents: derived, amountIsTrialCalcOnly: true,
      charge: 0, price: null, sellable: 0, destination: 'shop',
      switched: false, note: '判定通过，宿主落库后才真切换' };
  }
  return { ok: true, decision: 'switch_scheduled_next_cycle', tier,
    fromMonths, toMonths, effective: 'next_cycle',
    switchesUnchanged: true, currentPeriodUnchanged: true,
    expiryShortened: false, cashRefundCents: 0,
    periodAmountCents: derived, amountIsTrialCalcOnly: true,
    cancellableBeforeEffective: true,
    charge: 0, price: null, sellable: 0, destination: 'shop',
    switched: false, note: '判定通过，宿主落库后才真切换' };
}
module.exports = { checkIntervalSwitch, validateIntervalPolicy,
  derivePeriodAmountCents, INTERVAL_MONTHS };
