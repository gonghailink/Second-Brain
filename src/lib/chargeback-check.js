'use strict';
/** chargeback_check.js — 会员拒付/支付争议处理校验（纯逻辑）
 * 会员管理下一步（2026-12-24 定版图纸）：开通即自动打开对应
 * 开关，拒付是反向的特殊通道——银行把会员订单的钱退回去时，
 * 该订单撑起的付费档先暂停回免费档（复用 membership_switch
 * 派生关增量开关），但拒付不等于违规：不自动封号、不删数据、
 * 基础功能永开、单项已购授权不没收、必须通知主人并给申诉/
 * 举证窗。争议赢回/撤回则恢复原档并把暂停天数补回周期末；
 * 输了就停在免费档，可去商店重新买，永不向原支付方式自动
 * 重扣、不向用户收争议费、不因一次拒付拉黑。重复拒付只进
 * 人工复核（阈值宿主可配置），不自动封。与 refund_check
 * （自愿退款）/ban·freeze（违规处置）/expiry_sweep（到期
 * 回收）分工。本件只判定意图：不联网不落库不扣款不举证提交，
 * price=null、sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');
const { checkTierChange } = require('./membership_switch_check.js');

const DAY = 86400000;
const REASON_CODES = Object.freeze(['fraudulent', 'subscription_cancelled',
  'duplicate', 'product_not_received', 'credit_not_processed', 'general']);
const OUTCOMES = Object.freeze(['won', 'lost', 'withdrawn']);
const ORDER_SOURCES = Object.freeze(['shop_paid', 'admin_grant', 'free']);
const DEFAULT_REPEAT_REVIEW_THRESHOLD = 3; // 宿主可配置 2..10
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod', 'cardLast4'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, refund: 0,
    price: null, sellable: 0, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function tierIndex(id) { return TIERS.findIndex((t) => t.id === id); }
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const ms = Date.parse(v);
  return Number.isNaN(ms) ? null : ms;
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}
function repeatThreshold(p) {
  const v = p && p.repeatReviewThreshold;
  if (v === undefined) return DEFAULT_REPEAT_REVIEW_THRESHOLD;
  return Number.isInteger(v) && v >= 2 && v <= 10 ? v : null;
}

/** 举证清单只带同意/通知/订单元数据，永不带用户内容。 */
function evidenceChecklist(reasonCode) {
  const base = ['order_receipt', 'activation_timestamp', 'dispute_notice_to_owner'];
  if (reasonCode === 'subscription_cancelled') {
    return [...base, 'auto_renew_consent', 'pre_charge_notice', 'cancel_record_check'];
  }
  if (reasonCode === 'fraudulent') return [...base, 'account_security_review'];
  if (reasonCode === 'duplicate') return [...base, 'duplicate_order_check'];
  if (reasonCode === 'credit_not_processed') return [...base, 'refund_record_check'];
  return base;
}

function validateChargebackPolicy(p = {}) {
  const errors = [];
  if (p.autoBanOnChargeback) errors.push('chargeback_is_not_violation_no_auto_ban');
  if (p.chargebackDeletesData) errors.push('chargeback_keeps_data');
  if (p.basicLockedDuringDispute) errors.push('basic_always_on');
  if (p.silentDispute) errors.push('dispute_notice_required');
  if (p.rechargeSameMethod) errors.push('never_recharge_original_method');
  if (p.userPaysDisputeFee) errors.push('no_user_dispute_fee');
  if (p.blacklistOnFirstChargeback) errors.push('repeat_goes_manual_review_not_blacklist');
  if (p.evidenceIncludesContent) errors.push('evidence_metadata_only_no_content');
  if (p.repurchaseAtMarket) errors.push('repurchase_at_shop_never_market');
  if (repeatThreshold(p) === null) errors.push('bad_repeat_review_threshold');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}

/** 争议到达：付费档暂停回免费，只记录/已失效的不重复回收。 */
function openChargeback(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateChargebackPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.disputeId) || !isId(input.orderId) || !isId(input.memberId)) {
    return stop('missing_ids');
  }
  if (tierIndex(input.tier) < 0) return stop('unknown_tier');
  if (!REASON_CODES.includes(input.reasonCode)) return stop('unknown_reason_code');
  const source = input.orderSource || 'shop_paid';
  if (!ORDER_SOURCES.includes(source)) return stop('unknown_order_source');
  const opened = parseTime(input.openedAt);
  const deadline = parseTime(input.evidenceDeadline);
  if (opened === null) return stop('bad_opened_at');
  if (deadline === null || deadline <= opened) return stop('bad_evidence_deadline');
  const known = input.knownDisputeIds || [];
  if (!Array.isArray(known)) return stop('known_dispute_ids_must_be_array');
  const base = { disputeId: input.disputeId, orderId: input.orderId,
    memberId: input.memberId, reasonCode: input.reasonCode,
    noticeRequired: true, dataRetained: true, deleteContent: false,
    autoBan: false, charge: 0, refund: 0, price: null, sellable: 0,
    evidenceChecklist: evidenceChecklist(input.reasonCode),
    evidenceContentExcluded: true,
    evidenceDaysLeft: Math.ceil((deadline - opened) / DAY) };
  if (known.includes(input.disputeId)) {
    return { decision: 'duplicate_dispute_idempotent', ok: true,
      action: 'none', ...base };
  }
  if (input.isAdmin) {
    return { decision: 'record_only', ok: true,
      reason: 'admin_superset_unaffected', action: 'record_only',
      effectiveTier: input.tier, ...base };
  }
  if (input.tier === 'free' || source !== 'shop_paid') {
    return { decision: 'record_only', ok: true,
      reason: 'no_paid_membership_to_suspend', action: 'record_only',
      effectiveTier: input.tier, ...base };
  }
  const state = input.membershipState || 'active';
  if (!['active', 'expired', 'cancelled'].includes(state)) {
    return stop('unknown_membership_state');
  }
  if (state !== 'active') {
    return { decision: 'record_only', ok: true,
      reason: 'membership_already_not_active', action: 'record_only',
      effectiveTier: 'free', ...base };
  }
  const change = checkTierChange({ fromTier: input.tier, toTier: 'free',
    singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {} });
  if (!change.ok) return change;
  const prior = Number.isInteger(input.priorChargebackCount)
    ? input.priorChargebackCount : 0;
  if (prior < 0) return stop('bad_prior_chargeback_count');
  return { decision: 'suspend_paid_tier', ok: true, action: 'suspend_to_free',
    suspendedTier: input.tier, effectiveTier: 'free',
    closed: change.closed, manualSteps: 0,
    singleGrantsKept: change.singleGrantsKept,
    reservedStillOff: change.reservedStillOff,
    securityActions: input.reasonCode === 'fraudulent'
      ? ['suggest_password_reset', 'revoke_sessions_intent'] : [],
    manualReview: prior + 1 >= repeatThreshold(input.policy || {}),
    repurchaseGoTo: 'shop', ...base };
}

/** 争议收口：赢/撤回恢复原档补暂停天数，输停免费可商店重买。 */
function resolveChargeback(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateChargebackPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.disputeId) || !isId(input.memberId)) return stop('missing_ids');
  if (tierIndex(input.tier) < 0 || input.tier === 'free') return stop('unknown_tier');
  if (!OUTCOMES.includes(input.outcome)) return stop('unknown_outcome');
  const opened = parseTime(input.openedAt);
  const resolved = parseTime(input.resolvedAt);
  const periodEnd = parseTime(input.periodEnd);
  if (opened === null || resolved === null || resolved < opened) {
    return stop('bad_dispute_times');
  }
  if (periodEnd === null) return stop('bad_period_end');
  const base = { disputeId: input.disputeId, memberId: input.memberId,
    outcome: input.outcome, noticeRequired: true, dataRetained: true,
    deleteContent: false, autoBan: false, debt: 0, charge: 0, refund: 0,
    price: null, sellable: 0 };
  if (input.outcome === 'lost') {
    const prior = Number.isInteger(input.priorChargebackCount)
      ? input.priorChargebackCount : 0;
    return { decision: 'stay_free', ok: true, effectiveTier: 'free',
      canRepurchase: true, repurchaseGoTo: 'shop',
      manualReview: prior + 1 >= repeatThreshold(input.policy || {}), ...base };
  }
  const remainingMs = periodEnd - opened;
  if (remainingMs <= 0) {
    return { decision: 'record_only', ok: true,
      reason: 'no_remaining_period_to_restore', effectiveTier: 'free',
      repurchaseGoTo: 'shop', ...base };
  }
  const newPeriodEndMs = resolved + remainingMs;
  const change = checkTierChange({ fromTier: 'free', toTier: input.tier,
    singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {} });
  if (!change.ok) return change;
  return { decision: 'restore_tier', ok: true, effectiveTier: input.tier,
    opened: change.opened, manualSteps: 0,
    singleGrantsKept: change.singleGrantsKept,
    reservedStillOff: change.reservedStillOff,
    newPeriodEnd: new Date(newPeriodEndMs).toISOString(),
    extensionDays: Math.round((newPeriodEndMs - periodEnd) / DAY), ...base };
}

module.exports = { REASON_CODES, OUTCOMES, ORDER_SOURCES,
  DEFAULT_REPEAT_REVIEW_THRESHOLD, validateChargebackPolicy,
  evidenceChecklist, openChargeback, resolveChargeback };
