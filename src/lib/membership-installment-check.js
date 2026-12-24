'use strict';
/** membership_installment_check.js — 会员分期付款校验（纯逻辑，图纸行:会员系统）
 * 与 checkout_preview（报价单组装）/dunning（逾期催收）/
 * billing_interval_switch（换月付年付）/membership_credit
 * （抵扣金）分工：本件专管「一笔会员费拆成多期付」的
 * 资格与还款表判定，防分期变债务陷阱。
 * 铁律：
 *  - 总额派生复算：应付总额 = 会员费 + 明示费用（分位整数），
 *    还款表逐期金额合计必须等于应付总额，声明对不上判错
 *    并给派生值；隐藏利息/隐藏费用策略层直接判错；
 *  - 提前结清永不罚：不许收提前还款罚金，剩余应付就是
 *    未付期数合计，不因提前而多收；
 *  - 首期付清才谈开通：须 paymentConfirmed + orderId 且
 *    首期金额与还款表第一期一致（与 activation 同口径），
 *    未付首期不开通；本件只判定不开通不扣款；
 *  - 不叠债：已有进行中的分期计划不许再开第二个（同
 *    orderId 幂等除外）；欠款/拒付/封禁先走各自流程；
 *  - 还款表有界：期数草案默认上限 12（宿主可配置 2–24），
 *    逐期序号连续、金额为正、到期时刻带时区严格递增、
 *    相邻间隔草案 20–40 天；最后一期不许晚于会员到期，
 *    分期不许比会员期活得久；
 *  - 同意绑定总额与期数：用户同意须与应付总额+期数一致
 *    且不晚于请求时刻，条款变了须重新明示重新同意；
 *  - 免费档无分期、管理员超集不用分期；去商店永不去市场，
 *    price=null、sellable=0、charge=0；逾期走 dunning 流程、
 *    数据保留不删；凭证字段递归拒绝只报字段名。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const DEFAULT_MAX_INSTALLMENTS = 12;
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
function validateInstallmentPolicy(p = {}) {
  const errors = [];
  if (p.hiddenInterest || p.hiddenFees)
    errors.push('installment_fees_must_be_disclosed_upfront');
  if (p.earlyPayoffPenalty)
    errors.push('early_payoff_never_penalized');
  if (p.activationBeforeFirstPayment)
    errors.push('first_installment_before_activation');
  if (p.allowStackedPlans)
    errors.push('one_active_installment_plan_only');
  if (p.outlivesMembershipTerm)
    errors.push('installments_end_within_membership_term');
  let maxInstallments = DEFAULT_MAX_INSTALLMENTS;
  if (p.maxInstallments !== undefined) {
    if (!Number.isInteger(p.maxInstallments) ||
        p.maxInstallments < 2 || p.maxInstallments > 24)
      errors.push('max_installments_out_of_bounds');
    else maxInstallments = p.maxInstallments;
  }
  return { ok: errors.length === 0, errors, maxInstallments,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipInstallment(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateInstallmentPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('installment_only_in_shop_never_market');
  if (!isId(input.userId)) return stop('user_id_required');
  if (!TIER_IDS.includes(input.targetTier)) return stop('unknown_tier');
  if (input.targetTier === 'free')
    return stop('free_tier_no_installment');
  if (input.isAdmin) return stop('admin_superset_no_installment');
  const total = input.totalCents;
  if (!Number.isInteger(total) || total < 1)
    return stop('total_host_supplied_positive_integer_cents');
  const fee = input.feeCents === undefined ? 0 : input.feeCents;
  if (!Number.isInteger(fee) || fee < 0)
    return stop('fee_must_be_nonnegative_integer_cents');
  const grand = total + fee;
  if (input.declaredGrandTotalCents !== undefined &&
      input.declaredGrandTotalCents !== grand)
    return stop('grand_total_mismatch',
      { derivedGrandTotalCents: grand });
  const count = input.installmentCount;
  if (!Number.isInteger(count) || count < 2)
    return stop('installment_count_at_least_two');
  if (count > pol.maxInstallments)
    return stop('installment_count_over_cap',
      { maxInstallments: pol.maxInstallments });
  const schedule = input.schedule;
  if (!Array.isArray(schedule) || schedule.length !== count)
    return stop('schedule_must_match_installment_count');
  const requested = parseTs(input.requestedAt);
  const membershipEnd = parseTs(input.membershipExpiresAt);
  if ([requested, membershipEnd].some(Number.isNaN))
    return stop('timestamps_must_carry_timezone');
  let sum = 0;
  let prevDue = null;
  for (let i = 0; i < schedule.length; i++) {
    const s = schedule[i] || {};
    if (s.seq !== i + 1) return stop('schedule_seq_must_be_contiguous');
    if (!Number.isInteger(s.amountCents) || s.amountCents < 1)
      return stop('schedule_amount_positive_integer_cents');
    const due = parseTs(s.dueAt);
    if (Number.isNaN(due)) return stop('timestamps_must_carry_timezone');
    if (i === 0 && due < requested)
      return stop('first_installment_due_before_request');
    if (prevDue !== null) {
      const gapDays = (due - prevDue) / DAY;
      if (gapDays < 20 || gapDays > 40)
        return stop('schedule_gap_out_of_bounds', { seq: s.seq });
    }
    sum += s.amountCents;
    prevDue = due;
  }
  if (sum !== grand)
    return stop('schedule_sum_mismatch',
      { derivedGrandTotalCents: grand, scheduleSumCents: sum });
  if (prevDue > membershipEnd)
    return stop('installments_must_end_within_membership_term');
  const consentAt = parseTs(input.consentAt);
  if (Number.isNaN(consentAt) || consentAt > requested)
    return stop('installment_consent_required');
  if (input.consentGrandTotalCents !== grand ||
      input.consentInstallmentCount !== count)
    return stop('installment_consent_terms_mismatch',
      { derivedGrandTotalCents: grand, installmentCount: count });
  if (input.accountBanned) return stop('banned_account_use_appeal_first');
  if (input.chargebackOpen) return stop('open_chargeback_settle_first');
  const debt = input.outstandingDebtCents === undefined
    ? 0 : input.outstandingDebtCents;
  if (!Number.isInteger(debt) || debt < 0)
    return stop('debt_must_be_nonnegative_integer_cents');
  if (debt > 0) return stop('outstanding_debt_settle_first',
    { outstandingDebtCents: debt });
  if (input.paymentConfirmed !== true || !isId(input.orderId))
    return stop('first_payment_confirmation_and_order_required');
  if (input.firstPaymentCents !== schedule[0].amountCents)
    return stop('first_payment_must_match_schedule',
      { firstInstallmentCents: schedule[0].amountCents });
  const prev = input.previousPlan;
  if (prev && prev.orderId === input.orderId) {
    if (prev.grandTotalCents !== grand ||
        prev.installmentCount !== count)
      return stop('order_id_reused_with_different_plan');
    return { ok: true, decision: 'already_started',
      orderId: input.orderId, installmentCount: count,
      grandTotalCents: grand, charge: 0, price: null, sellable: 0,
      destination: 'shop', membershipGranted: false,
      matrixSocial: 'OFF_RESERVED' };
  }
  if (input.hasActiveInstallmentPlan)
    return stop('active_installment_plan_exists_no_stacking');
  return { ok: true, decision: 'ready_to_start_installment',
    userId: input.userId, targetTier: input.targetTier,
    orderId: input.orderId, installmentCount: count,
    totalCents: total, feeCents: fee, grandTotalCents: grand,
    firstPaymentCents: schedule[0].amountCents,
    remainingCents: grand - schedule[0].amountCents,
    earlyPayoffCents: grand - schedule[0].amountCents,
    earlyPayoffPenaltyCents: 0,
    lastDueAt: schedule[schedule.length - 1].dueAt,
    onMissedInstallment: 'dunning_flow_data_retained',
    note: '判定只放行分期计划，开通归宿主；首期付清才开通，支付开通保留域',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    membershipGranted: false, matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipInstallment,
  validateInstallmentPolicy, DEFAULT_MAX_INSTALLMENTS };
