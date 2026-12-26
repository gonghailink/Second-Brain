'use strict';
/** membership_reactivation_check.js — 会员重新激活校验（纯逻辑，图纸行:会员系统）
 * 与 cancel（取消/生效前撤销）/winback（到期挽回邀请）/resume
 * （暂停恢复）/membership_ledger（reactivate 事件派生状态）/
 * activation（付款后开通开关）分工：本件专管「已到期回落免费
 * 的旧付费用户回来重新开通」的资格判定。
 * 铁律：
 *  - 已付期还没结束的不走本件：那是撤销取消（undo cancel），
 *    不许借重新激活再收一次钱；仍在付费档的判 already_active；
 *  - 到期后回来是新周期：须 paymentConfirmed + orderId（与
 *    activation 同口径），无付款确认不开通；空档期永不补收
 *    （gapCharge 恒 0），重新激活不收激活费、不惩罚；
 *  - 连续性有窗：空档 ≤ 草案默认 90 天（宿主可配置 0–365）
 *    且上一段是真付费，历史付费月数才延续（忠诚/资历不断）；
 *    超窗或上一段是试用/赠送/管理员授予，只算新购、连续性
 *    清零明示，不冒充老会员；重新激活永不重发试用防薅；
 *  - 自动续费须新鲜明示同意（旧同意随取消/到期作废，不许
 *    静默恢复扣款）；数据保留明示、回来开关自动开
 *    manualSteps=0，矩阵社交 OFF_RESERVED 不因回来解锁；
 *  - 欠款未清/拒付未结/账号封禁中不激活，先走各自流程；
 *  - 同 orderId 幂等 already_reactivated，同号换档判错；
 *  - 去商店永不去市场，price=null、sellable=0、charge=0，
 *    本件只判定不开通不扣款；凭证字段递归拒绝只报字段名。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const PREVIOUS_SOURCES = ['paid', 'trial', 'gift', 'admin_grant'];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization', 'bearer'];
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
  return { ok: false, decision: 'stop', reason, charge: 0, price: null,
    sellable: 0, destination: 'shop', membershipGranted: false,
    gapChargeCents: 0, manualSteps: 0, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function parseTs(v) {
  if (typeof v !== 'string' || !/[Tt ]\d{2}:\d{2}/.test(v)) return NaN;
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(v.trim())) return NaN; // 须带时区
  return Date.parse(v);
}
function validateReactivationPolicy(p = {}) {
  const errors = [];
  if (p.reactivationFee) errors.push('reactivation_never_charges_fee');
  if (p.backBillGap) errors.push('gap_period_never_back_billed');
  if (p.grantNewTrial) errors.push('reactivation_never_grants_new_trial');
  if (p.restoreAutoRenewSilently)
    errors.push('auto_renew_needs_fresh_consent');
  if (p.deleteDataWhileExpired) errors.push('data_retained_while_expired');
  if (p.penalizeReturning) errors.push('returning_never_penalized');
  const win = p.continuityWindowDays === undefined
    ? 90 : p.continuityWindowDays;
  if (!Number.isInteger(win) || win < 0 || win > 365)
    errors.push('continuity_window_out_of_bounds');
  return { ok: errors.length === 0, errors, continuityWindowDays: win,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipReactivation(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateReactivationPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'shop')
    return stop('reactivation_only_in_shop_never_market');
  if (!isId(input.userId)) return stop('user_id_required');
  if (!TIER_IDS.includes(input.previousTier) || input.previousTier === 'free')
    return stop('previous_paid_tier_required');
  if (!TIER_IDS.includes(input.currentTier)) return stop('unknown_tier');
  if (input.currentTier !== 'free')
    return stop('already_active_no_reactivation_needed');
  if (!TIER_IDS.includes(input.requestedTier) || input.requestedTier === 'free')
    return stop('requested_paid_tier_required');
  if (input.isAdmin) return stop('admin_superset_no_reactivation');
  if (!PREVIOUS_SOURCES.includes(input.previousSource))
    return stop('unknown_previous_source');
  const ended = parseTs(input.previousTermEndedAt);
  const requested = parseTs(input.requestedAt);
  if ([ended, requested].some(Number.isNaN))
    return stop('timestamps_must_carry_timezone');
  if (requested < ended)
    return stop('term_not_ended_use_undo_cancel_no_double_charge');
  const gapDays = Math.floor((requested - ended) / DAY);
  if (input.declaredGapDays !== undefined &&
      input.declaredGapDays !== gapDays)
    return stop('gap_days_mismatch', { derivedGapDays: gapDays });
  if (input.gapChargeCents !== undefined && input.gapChargeCents !== 0)
    return stop('gap_period_never_back_billed');
  if (input.requestsTrial) return stop('reactivation_no_new_trial');
  if (input.dataRetained !== true)
    return stop('data_retention_must_be_confirmed');
  if (input.accountBanned) return stop('banned_account_use_appeal_first');
  if (input.chargebackOpen) return stop('open_chargeback_settle_first');
  const debt = input.outstandingDebtCents === undefined
    ? 0 : input.outstandingDebtCents;
  if (!Number.isInteger(debt) || debt < 0)
    return stop('debt_must_be_nonnegative_integer_cents');
  if (debt > 0) return stop('outstanding_debt_settle_first',
    { outstandingDebtCents: debt });
  if (input.paymentConfirmed !== true || !isId(input.orderId))
    return stop('payment_confirmation_and_order_required');
  const prev = input.previousReactivation;
  if (prev && prev.orderId === input.orderId) {
    if (prev.tier !== input.requestedTier)
      return stop('order_id_reused_with_different_tier');
    return { ok: true, decision: 'already_reactivated',
      orderId: input.orderId, tier: input.requestedTier, charge: 0,
      price: null, sellable: 0, destination: 'shop',
      membershipGranted: false, gapChargeCents: 0, manualSteps: 0 };
  }
  let autoRenew = false;
  if (input.autoRenew !== undefined) {
    if (typeof input.autoRenew !== 'boolean')
      return stop('auto_renew_must_be_boolean');
    autoRenew = input.autoRenew;
  }
  if (autoRenew) {
    const consentAt = parseTs(input.autoRenewConsentAt);
    if (Number.isNaN(consentAt))
      return stop('auto_renew_fresh_consent_required');
    if (consentAt < ended || consentAt > requested)
      return stop('auto_renew_consent_must_be_fresh');
    if (input.autoRenewConsentTier !== input.requestedTier)
      return stop('auto_renew_consent_tier_mismatch');
  }
  const tenureBefore = input.paidMonthsBefore === undefined
    ? 0 : input.paidMonthsBefore;
  if (!Number.isInteger(tenureBefore) || tenureBefore < 0 || tenureBefore > 1200)
    return stop('paid_months_before_invalid');
  const continuity = input.previousSource === 'paid' &&
    gapDays <= pol.continuityWindowDays;
  return { ok: true,
    decision: continuity ? 'ready_to_reactivate_with_continuity'
      : 'ready_to_reactivate_as_new_purchase',
    userId: input.userId, previousTier: input.previousTier,
    requestedTier: input.requestedTier, orderId: input.orderId,
    gapDays, continuityWindowDays: pol.continuityWindowDays,
    continuityPreserved: continuity,
    paidMonthsCarried: continuity ? tenureBefore : 0,
    autoRenew, dataRetained: true, switchesAutoOpen: true,
    matrixSocial: 'OFF_RESERVED',
    note: '判定只放行重新激活，开通开关归 activation；空档不补收，支付开通保留域',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    membershipGranted: false, gapChargeCents: 0, manualSteps: 0 };
}
module.exports = { checkMembershipReactivation,
  validateReactivationPolicy, PREVIOUS_SOURCES };
