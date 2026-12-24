'use strict';
/** dunning_check.js — 会员自动续费扣款失败重试校验（纯逻辑）
 * 会员管理下一步（2026-12-24 定版图纸）：开通即自动打开对应
 * 开关，续费扣款失败是反向通道的入口——第一次失败不立即
 * 砍档：软拒绝（余额不足/临时故障）按宿主可配置节律有限
 * 重试，宽限期内档位与开关保留、必须通知主人并提示更新
 * 支付方式；硬拒绝（卡被盗/账户关闭/授权撤销）同方式永
 * 不重试，只等主人换方式。主人已取消或无自动续费同意，
 * 一次都不许重试。重试耗尽/宽限到期才回免费档（复用
 * membership_switch 派生关增量开关），基础功能永开、单项
 * 已购授权不没收、数据保留不删、不收滞纳金。与
 * chargeback（银行拒付）/grace（宽限状态权限）/
 * expiry_sweep（到期回收执行）/renew（续费成功开通）分工。
 * 本件只判定意图：不联网不落库不真扣款不发通知，
 * price=null、sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');
const { checkTierChange } = require('./membership_switch_check.js');

const DAY = 86400000;
const SOFT_DECLINES = Object.freeze(['insufficient_funds',
  'temporary_failure', 'network_error', 'processing_error',
  'issuer_unavailable']);
const HARD_DECLINES = Object.freeze(['stolen_card', 'fraudulent',
  'account_closed', 'invalid_account', 'revoked_authorization']);
const ORDER_SOURCES = Object.freeze(['shop_paid', 'admin_grant', 'free']);
const OUTCOMES = Object.freeze(['success', 'final_failure', 'owner_cancelled']);
const DEFAULT_MAX_RETRY_ATTEMPTS = 3; // 初始失败之外的重试次数，宿主可配置 1..5
const DEFAULT_RETRY_INTERVAL_DAYS = Object.freeze([1, 3, 7]);
const DEFAULT_GRACE_DAYS = 14; // 宿主可配置 1..30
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
function dunningConfig(p = {}) {
  const maxRetryAttempts = p.maxRetryAttempts === undefined
    ? DEFAULT_MAX_RETRY_ATTEMPTS : p.maxRetryAttempts;
  const retryIntervalDays = p.retryIntervalDays === undefined
    ? [...DEFAULT_RETRY_INTERVAL_DAYS] : p.retryIntervalDays;
  const graceDays = p.graceDays === undefined ? DEFAULT_GRACE_DAYS : p.graceDays;
  const maxOk = Number.isInteger(maxRetryAttempts)
    && maxRetryAttempts >= 1 && maxRetryAttempts <= 5;
  const intervalsOk = Array.isArray(retryIntervalDays)
    && retryIntervalDays.length >= (maxOk ? maxRetryAttempts : 1)
    && retryIntervalDays.every((d, i) => Number.isInteger(d) && d >= 1 && d <= 30
      && (i === 0 || d > retryIntervalDays[i - 1]));
  const graceOk = Number.isInteger(graceDays) && graceDays >= 1 && graceDays <= 30;
  if (!maxOk || !intervalsOk || !graceOk) return null;
  return { maxRetryAttempts, retryIntervalDays, graceDays };
}

function validateDunningPolicy(p = {}) {
  const errors = [];
  if (p.immediateCutoffOnFirstFailure) errors.push('first_failure_keeps_tier_in_grace');
  if (p.silentRetry) errors.push('retry_notice_required');
  if (p.retryAfterCancel) errors.push('never_retry_after_cancel');
  if (p.retryWithoutConsent) errors.push('auto_renew_consent_required');
  if (p.retryHardDeclineSameMethod) errors.push('hard_decline_never_retry_same_method');
  if (p.deleteDataOnFailure) errors.push('payment_failure_keeps_data');
  if (p.basicLockedDuringDunning) errors.push('basic_always_on');
  if (p.resetRetryCountOnMethodUpdate) errors.push('method_update_does_not_reset_retry_cap');
  if (p.chargeLateFee) errors.push('no_late_fee');
  if (p.repurchaseAtMarket) errors.push('repurchase_at_shop_never_market');
  if (dunningConfig(p) === null) errors.push('bad_dunning_config');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}

/** 一次扣款失败后：排下一次重试、停重试，或重试耗尽待宽限到期回收。 */
function planRetry(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateDunningPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const cfg = dunningConfig(input.policy || {});
  if (!isId(input.attemptId) || !isId(input.memberId)) return stop('missing_ids');
  if (tierIndex(input.tier) < 0) return stop('unknown_tier');
  const soft = SOFT_DECLINES.includes(input.declineCode);
  const hard = HARD_DECLINES.includes(input.declineCode);
  if (!soft && !hard) return stop('unknown_decline_code');
  const source = input.orderSource || 'shop_paid';
  if (!ORDER_SOURCES.includes(source)) return stop('unknown_order_source');
  if (!Number.isInteger(input.failedAttempts) || input.failedAttempts < 1) {
    return stop('bad_failed_attempts');
  }
  const failedAt = parseTime(input.failedAt);
  const periodEnd = parseTime(input.periodEnd);
  if (failedAt === null) return stop('bad_failed_at');
  if (periodEnd === null) return stop('bad_period_end');
  const known = input.knownAttemptIds || [];
  if (!Array.isArray(known)) return stop('known_attempt_ids_must_be_array');
  const graceEndsAt = periodEnd + cfg.graceDays * DAY;
  const base = { attemptId: input.attemptId, memberId: input.memberId,
    tier: input.tier, declineCode: input.declineCode,
    declineKind: soft ? 'soft' : 'hard',
    failedAttempts: input.failedAttempts,
    maxRetryAttempts: cfg.maxRetryAttempts,
    graceEndsAt: new Date(graceEndsAt).toISOString(),
    noticeRequired: true, updatePaymentPrompt: true,
    dataRetained: true, deleteContent: false, lateFee: 0,
    charge: 0, refund: 0, price: null, sellable: 0 };
  if (known.includes(input.attemptId)) {
    return { decision: 'duplicate_attempt_idempotent', ok: true,
      action: 'none', effectiveTier: input.tier, ...base };
  }
  if (input.isAdmin) {
    return { decision: 'record_only', ok: true,
      reason: 'admin_superset_unaffected', action: 'record_only',
      effectiveTier: input.tier, ...base };
  }
  if (input.tier === 'free' || source !== 'shop_paid') {
    return { decision: 'record_only', ok: true,
      reason: 'no_paid_membership_to_renew', action: 'record_only',
      effectiveTier: input.tier, ...base };
  }
  if (input.cancelled || input.autoRenewConsent !== true) {
    return { decision: 'stop_retry_no_consent', ok: true,
      reason: input.cancelled ? 'owner_cancelled' : 'no_auto_renew_consent',
      action: 'no_retry', effectiveTier: input.tier,
      tierKeptUntil: new Date(periodEnd).toISOString(),
      repurchaseGoTo: 'shop', ...base };
  }
  if (input.failedAttempts > cfg.maxRetryAttempts) {
    const change = checkTierChange({ fromTier: input.tier, toTier: 'free',
      singleGrants: input.singleGrants || [],
      platformSwitches: input.platformSwitches || {} });
    if (!change.ok) return change;
    return { decision: 'retries_exhausted', ok: true,
      action: 'expire_after_grace', effectiveTier: input.tier,
      effectiveTierAfterGrace: 'free', closedAfterGrace: change.closed,
      manualSteps: 0, singleGrantsKept: change.singleGrantsKept,
      reservedStillOff: change.reservedStillOff,
      repurchaseGoTo: 'shop', ...base };
  }
  if (hard && !input.paymentMethodUpdated) {
    return { decision: 'stop_retry_hard_decline', ok: true,
      action: 'await_payment_method_update', effectiveTier: input.tier,
      tierKeptUntil: base.graceEndsAt, repurchaseGoTo: 'shop', ...base };
  }
  const immediate = input.paymentMethodUpdated === true;
  const intervalDays = immediate ? 0
    : cfg.retryIntervalDays[input.failedAttempts - 1];
  const nextRetryAt = failedAt + intervalDays * DAY;
  if (nextRetryAt > graceEndsAt) {
    return { decision: 'retries_exhausted', ok: true,
      reason: 'next_retry_beyond_grace', action: 'expire_after_grace',
      effectiveTier: input.tier, effectiveTierAfterGrace: 'free',
      manualSteps: 0, repurchaseGoTo: 'shop', ...base };
  }
  return { decision: immediate ? 'schedule_retry_immediate' : 'schedule_retry',
    ok: true, action: 'retry', effectiveTier: input.tier,
    retryNumber: input.failedAttempts,
    retriesRemainingAfterThis: cfg.maxRetryAttempts - input.failedAttempts,
    nextRetryAt: new Date(nextRetryAt).toISOString(),
    tierKeptUntil: base.graceEndsAt, ...base };
}

/** 重试收口：成功续档、最终失败回免费、主人取消停重试。 */
function resolveDunning(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateDunningPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.memberId)) return stop('missing_ids');
  if (tierIndex(input.tier) < 0 || input.tier === 'free') return stop('unknown_tier');
  if (!OUTCOMES.includes(input.outcome)) return stop('unknown_outcome');
  const resolvedAt = parseTime(input.resolvedAt);
  const periodEnd = parseTime(input.periodEnd);
  if (resolvedAt === null) return stop('bad_resolved_at');
  if (periodEnd === null) return stop('bad_period_end');
  const base = { memberId: input.memberId, tier: input.tier,
    outcome: input.outcome, noticeRequired: true,
    dataRetained: true, deleteContent: false, lateFee: 0,
    charge: 0, refund: 0, price: null, sellable: 0 };
  if (input.outcome === 'owner_cancelled') {
    return { decision: 'stop_retry_owner_cancelled', ok: true,
      action: 'no_retry', effectiveTier: input.tier,
      tierKeptUntil: new Date(periodEnd).toISOString(),
      repurchaseGoTo: 'shop', ...base };
  }
  if (input.outcome === 'success') {
    if (input.paymentConfirmed !== true) return stop('payment_confirmation_required');
    const newPeriodEnd = parseTime(input.newPeriodEnd);
    if (newPeriodEnd === null || newPeriodEnd <= resolvedAt) {
      return stop('bad_new_period_end');
    }
    const change = checkTierChange({ fromTier: 'free', toTier: input.tier,
      singleGrants: input.singleGrants || [],
      platformSwitches: input.platformSwitches || {} });
    if (!change.ok) return change;
    return { decision: 'continue_tier', ok: true, effectiveTier: input.tier,
      opened: change.opened, manualSteps: 0,
      singleGrantsKept: change.singleGrantsKept,
      reservedStillOff: change.reservedStillOff,
      newPeriodEnd: new Date(newPeriodEnd).toISOString(), ...base };
  }
  const change = checkTierChange({ fromTier: input.tier, toTier: 'free',
    singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {} });
  if (!change.ok) return change;
  return { decision: 'expire_to_free', ok: true, effectiveTier: 'free',
    closed: change.closed, manualSteps: 0,
    singleGrantsKept: change.singleGrantsKept,
    reservedStillOff: change.reservedStillOff,
    canRepurchase: true, repurchaseGoTo: 'shop', ...base };
}

module.exports = { SOFT_DECLINES, HARD_DECLINES, ORDER_SOURCES, OUTCOMES,
  DEFAULT_MAX_RETRY_ATTEMPTS, DEFAULT_RETRY_INTERVAL_DAYS, DEFAULT_GRACE_DAYS,
  dunningConfig, validateDunningPolicy, planRetry, resolveDunning };
