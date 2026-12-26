'use strict';
/** gift_membership_check.js — 付费赠送会员校验（纯逻辑）
 * 会员管理下一步（2026-12-24 定版图纸）：用户在商店买会员
 * 送给另一个用户。与 activation（给自己开通）/admin_grant
 * （平台管理员补偿赠档）/coupon（折扣）分工，专管「买家付
 * 款、受赠人兑换、开关自动开」这条链：赠送只走商店永不
 * 去市场；只赠付费档（赠免费无意义）；不能赠给自己（那是
 * activation）；支付确认才发码，兑换码一次性、幂等防双
 * 兑；受赠人亲手兑换才生效（不静默改他人账号）；兑换即
 * 自动打开对应开关（复用 membership_switch 派生），矩阵
 * 平台保留关赠高级也不解锁；受赠人已有更高/同档不降档，
 * 赠送天数顺延周期末不没收已付时间；未兑换可撤回退款给
 * 买家，已兑换不许买家单方撤回（防送出又收回），受赠人
 * 永不套现；到期收回开关、数据保留。时长/兑换有效期宿主
 * 可配置不写死。本件只判定意图：不联网不落库不真扣款不
 * 发码不发通知，price=null、sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');
const { checkTierChange } = require('./membership_switch_check.js');

const DAY = 86400000;
const GIFT_STATES = Object.freeze(['issued', 'redeemed', 'revoked', 'expired']);
const DEFAULT_DURATION_DAYS = 30; // 宿主可配置 1..366
const DEFAULT_REDEEM_WINDOW_DAYS = 90; // 宿主可配置 1..366
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod', 'giftCodeValue'];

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
function giftConfig(p = {}) {
  const durationDays = p.durationDays === undefined
    ? DEFAULT_DURATION_DAYS : p.durationDays;
  const redeemWindowDays = p.redeemWindowDays === undefined
    ? DEFAULT_REDEEM_WINDOW_DAYS : p.redeemWindowDays;
  const ok = [durationDays, redeemWindowDays].every(
    (d) => Number.isInteger(d) && d >= 1 && d <= 366);
  return ok ? { durationDays, redeemWindowDays } : null;
}

function validateGiftPolicy(p = {}) {
  const errors = [];
  if (p.giftAtMarket) errors.push('gift_at_shop_never_market');
  if (p.silentApplyToRecipient) errors.push('recipient_redeems_personally');
  if (p.revokeAfterRedeemByBuyer) errors.push('no_buyer_revoke_after_redeem');
  if (p.recipientCashOut) errors.push('gift_never_cash_out');
  if (p.transferableAfterRedeem) errors.push('redeemed_gift_not_transferable');
  if (p.downgradeRecipientOnRedeem) errors.push('redeem_never_downgrades');
  if (p.forfeitPaidTimeOnRedeem) errors.push('paid_time_never_forfeited');
  if (p.deleteDataOnGiftExpiry) errors.push('gift_expiry_keeps_data');
  if (p.giftBypassesReservedOff) errors.push('platform_reserved_switch_highest');
  if (p.issueBeforePaymentConfirmed) errors.push('payment_confirmation_required');
  if (giftConfig(p) === null) errors.push('bad_gift_config');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}

/** 发码：买家在商店付款确认后，给指定受赠人发一次性兑换码。 */
function issueGift(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateGiftPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const cfg = giftConfig(input.policy || {});
  if (!isId(input.giftId) || !isId(input.buyerId) || !isId(input.recipientId)) {
    return stop('missing_ids');
  }
  if (input.buyerId === input.recipientId) return stop('gift_to_self_use_activation');
  if (tierIndex(input.tier) < 0) return stop('unknown_tier');
  if (input.tier === 'free') return stop('gift_paid_tier_only');
  if (input.source !== undefined && input.source !== 'shop') {
    return stop('gift_at_shop_never_market');
  }
  if (input.paymentConfirmed !== true) return stop('payment_confirmation_required');
  const issuedAt = parseTime(input.issuedAt);
  if (issuedAt === null) return stop('bad_issued_at');
  const known = input.knownGiftIds || [];
  if (!Array.isArray(known)) return stop('known_gift_ids_must_be_array');
  const base = { giftId: input.giftId, buyerId: input.buyerId,
    recipientId: input.recipientId, tier: input.tier,
    durationDays: cfg.durationDays,
    redeemBy: new Date(issuedAt + cfg.redeemWindowDays * DAY).toISOString(),
    noticeRequired: true, recipientRedeemsPersonally: true,
    charge: 0, refund: 0, price: null, sellable: 0 };
  if (known.includes(input.giftId)) {
    return { decision: 'duplicate_gift_idempotent', ok: true,
      state: 'issued', action: 'none', ...base };
  }
  return { decision: 'issue_gift', ok: true, state: 'issued',
    action: 'send_redeem_code_to_recipient', ...base };
}

/** 兑换：受赠人亲手兑换，开关自动开；已有档不降、已付时间不没收。 */
function redeemGift(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateGiftPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const cfg = giftConfig(input.policy || {});
  if (!isId(input.giftId) || !isId(input.recipientId) || !isId(input.actorId)) {
    return stop('missing_ids');
  }
  if (input.actorId !== input.recipientId) return stop('recipient_redeems_personally');
  if (!GIFT_STATES.includes(input.state)) return stop('unknown_gift_state');
  if (tierIndex(input.tier) <= 0) return stop('unknown_tier');
  const currentTier = input.currentTier || 'free';
  if (tierIndex(currentTier) < 0) return stop('unknown_current_tier');
  const redeemedAt = parseTime(input.redeemedAt);
  const redeemBy = parseTime(input.redeemBy);
  if (redeemedAt === null) return stop('bad_redeemed_at');
  if (redeemBy === null) return stop('bad_redeem_by');
  const base = { giftId: input.giftId, recipientId: input.recipientId,
    giftTier: input.tier, durationDays: cfg.durationDays,
    noticeRequired: true, dataRetained: true, deleteContent: false,
    cashOut: 0, charge: 0, refund: 0, price: null, sellable: 0 };
  if (input.state === 'redeemed') {
    return { decision: 'duplicate_redeem_idempotent', ok: true,
      state: 'redeemed', action: 'none', effectiveTier: currentTier, ...base };
  }
  if (input.state !== 'issued') {
    return { decision: 'gift_not_redeemable', ok: true, state: input.state,
      action: 'none', effectiveTier: currentTier, repurchaseGoTo: 'shop', ...base };
  }
  if (redeemedAt > redeemBy) {
    return { decision: 'gift_code_expired', ok: true, state: 'expired',
      action: 'none', effectiveTier: currentTier, repurchaseGoTo: 'shop', ...base };
  }
  const currentEnd = input.currentPeriodEnd === undefined
    ? null : parseTime(input.currentPeriodEnd);
  if (input.currentPeriodEnd !== undefined && currentEnd === null) {
    return stop('bad_current_period_end');
  }
  const giftEnd = redeemedAt + cfg.durationDays * DAY;
  const upgrades = tierIndex(input.tier) > tierIndex(currentTier);
  const effectiveTier = upgrades ? input.tier : currentTier;
  // 升档：周期末取赠送期末与已付期末较晚者，已付时间不没收；
  // 同/低档：赠送天数顺延到已付期末之后（无已付期末则从兑换日起算）。
  const newPeriodEnd = upgrades
    ? Math.max(giftEnd, currentEnd || 0)
    : (currentEnd && currentEnd > redeemedAt
      ? currentEnd + cfg.durationDays * DAY : giftEnd);
  const change = checkTierChange({ fromTier: currentTier,
    toTier: effectiveTier, isAdmin: input.isAdmin === true,
    singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {} });
  if (!change.ok) return change;
  return { decision: upgrades ? 'redeem_upgrade' : 'redeem_extend',
    ok: true, state: 'redeemed', effectiveTier,
    opened: change.opened, closed: change.closed, manualSteps: 0,
    singleGrantsKept: change.singleGrantsKept,
    reservedStillOff: change.reservedStillOff,
    newPeriodEnd: new Date(newPeriodEnd).toISOString(),
    expiryReclaimsSwitches: true, ...base };
}

/** 撤回：未兑换买家可撤回退款；已兑换不许单方撤回。 */
function revokeGift(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateGiftPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.giftId) || !isId(input.buyerId) || !isId(input.actorId)) {
    return stop('missing_ids');
  }
  if (!GIFT_STATES.includes(input.state)) return stop('unknown_gift_state');
  const base = { giftId: input.giftId, noticeRequired: true,
    dataRetained: true, deleteContent: false,
    charge: 0, price: null, sellable: 0 };
  if (input.state === 'redeemed') {
    return { decision: 'revoke_denied_after_redeem', ok: true,
      state: 'redeemed', action: 'none', refund: 0,
      reason: 'redeemed_gift_belongs_to_recipient', ...base };
  }
  if (input.state !== 'issued') {
    return { decision: 'revoke_noop', ok: true, state: input.state,
      action: 'none', refund: 0, ...base };
  }
  if (input.actorId !== input.buyerId) return stop('buyer_revokes_own_gift_only');
  return { decision: 'revoke_gift_refund_buyer', ok: true, state: 'revoked',
    action: 'refund_to_buyer_original_method', refundTo: 'buyer',
    refund: 'full_gift_amount', recipientTierUnchanged: true, ...base };
}

module.exports = { GIFT_STATES, DEFAULT_DURATION_DAYS,
  DEFAULT_REDEEM_WINDOW_DAYS, giftConfig, validateGiftPolicy,
  issueGift, redeemGift, revokeGift };
