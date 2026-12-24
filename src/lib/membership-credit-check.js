'use strict';
/** membership_credit_check.js — 会员抵扣金判定校验（纯逻辑）
 * 会员管理下一步：账户里攒下的抵扣金（降档/换周期按比例
 * 退回、退款转抵扣、客服补偿、活动赠送）下次买会员时
 * 能抵多少、抵哪几笔、剩多少。与 coupon（优惠码折扣）/
 * loyalty（积分）/refund（原路退钱）/proration（差价
 * 计算）分工，专管「抵扣金余额的应用判定」这一面：
 * - 抵扣金不是钱：永不提现、永不转让、永不去开发者
 *   市场消费，只抵商店会员费（新购/续费/升级）；
 * - 只抵自己的：他人抵扣金、已撤销/已用完/已过期的
 *   一律不算；过期额明报不悄悄吞；
 * - 先到期先抵（FIFO 按到期日，永不到期排最后），
 *   部分抵扣后余数留账；抵扣不超应付额；
 * - 单笔抵扣上限比例宿主可配置（草案默认 100%），
 *   赠送类必须有到期日（草案最长有效期宿主可配置），
 *   补偿/赠送发放须带理由留痕；
 * - 免费档无应付不抵扣、管理员超集不适用；同一订单
 *   幂等，重复应用不重复扣抵扣金；
 * - 币种不一致的抵扣金不混抵，明报排除额。
 * 本件只判定意图：不联网不扣款不落库不发抵扣金，
 * price=null、sellable=0、charge=0，判定对版不等于
 * 会员系统已开通/抵扣金已入账。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);

const DEFAULT_POLICY = Object.freeze({
  maxApplyBps: 10000, // 草案：单笔最多抵应付额 100%，宿主可配置
  maxValidityDays: 365, // 草案：赠送类最长有效期，宿主可配置
});
const SOURCES = ['proration', 'refund_to_credit', 'goodwill',
  'promo', 'admin_adjustment'];
const REASON_REQUIRED = ['goodwill', 'promo', 'admin_adjustment'];
const PURPOSES = ['new_membership', 'renewal', 'upgrade'];
const STATUSES = ['active', 'redeemed', 'revoked'];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    price: null, sellable: 0, destination: 'shop',
    appliedCents: 0, cashOutCents: 0, transferable: false, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function isCents(v, min) {
  return Number.isInteger(v) && v >= min && v <= 100000000;
}
function parseTime(v) {
  if (typeof v !== 'string' || !/(Z|[+-]\d{2}:?\d{2})$/.test(v)) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function credentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const nested = credentialField(obj[k]);
    if (nested) return nested;
  }
  return null;
}

function validateCreditPolicy(p = {}) {
  const errors = [];
  if (p.allowCashOut) errors.push('credit_never_cash_out');
  if (p.allowTransfer) errors.push('credit_never_transferable');
  if (p.applyToMarket) errors.push('credit_shop_only_never_market');
  if (p.allowExpiredUse) errors.push('expired_credit_never_usable');
  const maxApplyBps = p.maxApplyBps === undefined
    ? DEFAULT_POLICY.maxApplyBps : p.maxApplyBps;
  if (!Number.isInteger(maxApplyBps) || maxApplyBps < 1 || maxApplyBps > 10000) {
    errors.push('max_apply_bps_out_of_bounds');
  }
  const maxValidityDays = p.maxValidityDays === undefined
    ? DEFAULT_POLICY.maxValidityDays : p.maxValidityDays;
  if (!Number.isInteger(maxValidityDays) || maxValidityDays < 30
    || maxValidityDays > 730) {
    errors.push('max_validity_days_out_of_bounds');
  }
  return { ok: errors.length === 0, errors, maxApplyBps, maxValidityDays,
    price: null, sellable: 0 };
}

/** 发放判定：这笔抵扣金能不能记到账户上（只判定不入账）。 */
function checkCreditGrant(input = {}) {
  const cred = credentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateCreditPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.userId) || !isId(input.creditId)) return stop('invalid_id');
  if (!SOURCES.includes(input.source)) return stop('unknown_source');
  if (!isCents(input.amountCents, 1)) return stop('invalid_amount');
  if (!/^[A-Z]{3}$/.test(input.currency || '')) return stop('invalid_currency');
  if (REASON_REQUIRED.includes(input.source) && !isId(input.reason)) {
    return stop('grant_reason_required');
  }
  if (input.cashOut || input.transferable) {
    return stop('credit_never_cash_out_or_transfer');
  }
  const issuedAt = parseTime(input.issuedAt);
  if (issuedAt === null) return stop('issued_at_required_with_timezone');
  let expiresAt = null;
  if (input.expiresAt !== undefined && input.expiresAt !== null) {
    expiresAt = parseTime(input.expiresAt);
    if (expiresAt === null) return stop('invalid_expires_at');
    if (expiresAt <= issuedAt) return stop('expiry_not_after_issue');
    const days = (expiresAt - issuedAt) / 86400000;
    if (days > pol.maxValidityDays) return stop('validity_too_long',
      { maxValidityDays: pol.maxValidityDays });
  }
  // 赠送/补偿类必须有到期日，不许永久挂账冒充自有资金。
  if (REASON_REQUIRED.includes(input.source) && expiresAt === null) {
    return stop('granted_credit_must_expire');
  }
  return { decision: 'grant_allowed', ok: true, reason: 'credit_grant_ok',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    creditId: input.creditId, amountCents: input.amountCents,
    currency: input.currency, cashOutCents: 0, transferable: false };
}

/** 应用判定：这单会员费能抵多少、抵哪几笔、还剩多少。 */
function checkCreditApplication(input = {}) {
  const cred = credentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateCreditPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.userId) || !isId(input.orderId)) return stop('invalid_id');
  if (!TIER_IDS.includes(input.targetTier)) return stop('unknown_tier');
  if (input.isAdmin) return stop('admin_superset_not_applicable');
  if (input.targetTier === 'free') return stop('free_tier_no_charge_to_offset');
  if (!PURPOSES.includes(input.purpose)) return stop('unknown_purpose');
  if (!isCents(input.chargeCents, 1)) return stop('invalid_charge');
  if (!/^[A-Z]{3}$/.test(input.currency || '')) return stop('invalid_currency');
  const now = parseTime(input.now);
  if (now === null) return stop('now_required_with_timezone');
  if (!Array.isArray(input.credits)) return stop('credits_unknown_refused');
  if (!Array.isArray(input.appliedOrderIds)) {
    return stop('applied_history_unknown_refused');
  }
  if (input.appliedOrderIds.includes(input.orderId)) {
    return { decision: 'already_applied', ok: true, duplicate: true,
      reason: 'order_already_offset', charge: 0, price: null, sellable: 0,
      destination: 'shop', appliedCents: 0, cashOutCents: 0,
      transferable: false,
      idempotencyKey: `credit:${input.userId}:${input.orderId}` };
  }

  const seen = new Set();
  const eligible = [];
  let expiredCents = 0; let excludedCurrencyCents = 0; let inactiveCents = 0;
  for (const c of input.credits) {
    if (!c || !isId(c.creditId) || seen.has(c.creditId)) {
      return stop('bad_credit_record');
    }
    seen.add(c.creditId);
    if (c.ownerId !== input.userId) return stop('not_own_credit');
    if (!SOURCES.includes(c.source) || !STATUSES.includes(c.status)) {
      return stop('bad_credit_record');
    }
    if (!isCents(c.amountCents, 1) || !isCents(c.remainingCents, 0)
      || c.remainingCents > c.amountCents) {
      return stop('bad_credit_amount');
    }
    if (!/^[A-Z]{3}$/.test(c.currency || '')) return stop('bad_credit_record');
    const issuedAt = parseTime(c.issuedAt);
    if (issuedAt === null) return stop('bad_credit_record');
    let expiresAt = null;
    if (c.expiresAt !== undefined && c.expiresAt !== null) {
      expiresAt = parseTime(c.expiresAt);
      if (expiresAt === null) return stop('bad_credit_record');
    }
    if (REASON_REQUIRED.includes(c.source) && expiresAt === null) {
      return stop('granted_credit_must_expire');
    }
    if (c.status !== 'active' || c.remainingCents === 0) {
      inactiveCents += c.remainingCents; continue;
    }
    if (expiresAt !== null && expiresAt <= now) {
      expiredCents += c.remainingCents; continue;
    }
    if (c.currency !== input.currency) {
      excludedCurrencyCents += c.remainingCents; continue;
    }
    eligible.push({ ...c, issuedAtMs: issuedAt, expiresAtMs: expiresAt });
  }

  // 先到期先抵；永不到期排最后；同到期按发放先后、再按 id 稳定排序。
  eligible.sort((a, b) => {
    const ea = a.expiresAtMs === null ? Infinity : a.expiresAtMs;
    const eb = b.expiresAtMs === null ? Infinity : b.expiresAtMs;
    if (ea !== eb) return ea - eb;
    if (a.issuedAtMs !== b.issuedAtMs) return a.issuedAtMs - b.issuedAtMs;
    return a.creditId < b.creditId ? -1 : 1;
  });
  const eligibleCents = eligible.reduce((s, c) => s + c.remainingCents, 0);
  const capCents = Math.floor(input.chargeCents * pol.maxApplyBps / 10000);
  const appliedCents = Math.min(eligibleCents, input.chargeCents, capCents);
  if (input.declaredAppliedCents !== undefined
    && input.declaredAppliedCents !== appliedCents) {
    return stop('declared_applied_mismatch', { derivedAppliedCents: appliedCents });
  }
  const allocations = [];
  let left = appliedCents;
  for (const c of eligible) {
    if (left === 0) break;
    const take = Math.min(left, c.remainingCents);
    allocations.push({ creditId: c.creditId, appliedCents: take,
      remainingAfterCents: c.remainingCents - take });
    left -= take;
  }
  return { decision: appliedCents > 0 ? 'credit_applied' : 'no_credit_available',
    ok: true, duplicate: false, reason: 'credit_application_ok',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    appliedCents, allocations,
    remainingChargeCents: input.chargeCents - appliedCents,
    creditRemainingCents: eligibleCents - appliedCents,
    expiredCents, excludedCurrencyCents, inactiveCents,
    cashOutCents: 0, transferable: false,
    idempotencyKey: `credit:${input.userId}:${input.orderId}` };
}

module.exports = { checkCreditApplication, checkCreditGrant,
  validateCreditPolicy, DEFAULT_POLICY };
