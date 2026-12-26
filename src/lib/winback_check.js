'use strict';
/** winback_check.js — 会员到期挽回校验（纯逻辑）
 * 会员管理下一步：付费到期回落免费后，怎样合规邀请回来。
 * 与 dunning（自动续费失败重试）/expiry_sweep（到期清扫）/
 * coupon（折扣码）/notice（通知）分工，专管「挽回邀请」：
 * 只邀已到期回落免费的旧付费用户，仍在付费期/从未付费/
 * 已退订营销的一律不邀；邀请去商店永不去市场，暂定价
 * 只展示 price=null 不扣款；频率封顶防骚扰（默认到期后
 * 30 天内最多 2 次、间隔至少 7 天，宿主可配置有界）；
 * 文案禁暗黑模式（假倒计时/假稀缺/羞辱话术拒绝）；
 * 数据保留明示、回来开关自动开 manualSteps=0、矩阵平台
 * 保留关不因挽回解锁；退订一键生效永不再邀。本件只判定
 * 意图：不联网不发信不落库，sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const { checkTierChange } = require('./membership_switch_check.js');

const DEFAULTS = Object.freeze({
  windowDays: 30, maxInvites: 2, minGapDays: 7,
});
const DARK_PATTERNS = ['countdown', 'only_today', 'last_chance_fake',
  'shame', 'confirmshaming', 'hidden_optout'];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    price: null, sellable: 0, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') {
      const hit = hasCredentialField(v); if (hit) return hit;
    }
  }
  return null;
}
function resolvePolicy(policy) {
  const p = { ...DEFAULTS };
  if (policy === undefined) return p;
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) return null;
  for (const k of Object.keys(policy)) {
    if (!(k in DEFAULTS)) return null;
    const v = policy[k];
    if (!Number.isInteger(v)) return null;
    p[k] = v;
  }
  if (p.windowDays < 1 || p.windowDays > 180) return null;
  if (p.maxInvites < 1 || p.maxInvites > 5) return null;
  if (p.minGapDays < 1 || p.minGapDays > 60) return null;
  if (p.minGapDays * (p.maxInvites - 1) > p.windowDays) return null;
  return p;
}

/** 判定一次挽回邀请是否可发。input:
 * { userId, currentTier, previousPaidTier, daysSinceExpiry,
 *   invitesSent, daysSinceLastInvite, marketingOptOut,
 *   copyFlags:[], policy? } */
function checkWinbackInvite(input) {
  if (!input || typeof input !== 'object') return stop('invalid_input');
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.userId)) return stop('invalid_user');
  if (!TIER_IDS.includes(input.currentTier)) return stop('invalid_current_tier');
  if (!TIER_IDS.includes(input.previousPaidTier)
    || input.previousPaidTier === 'free') return stop('never_paid_no_winback');
  if (input.currentTier !== 'free') return stop('still_paid_no_winback');
  if (input.marketingOptOut === true) return stop('opted_out_never_invite');
  if (input.marketingOptOut !== false && input.marketingOptOut !== undefined) {
    return stop('invalid_optout_flag');
  }
  const policy = resolvePolicy(input.policy);
  if (!policy) return stop('invalid_policy');
  const d = input.daysSinceExpiry;
  if (!Number.isInteger(d) || d < 0) return stop('invalid_days_since_expiry');
  if (d > policy.windowDays) return stop('winback_window_closed', { policy });
  const sent = input.invitesSent;
  if (!Number.isInteger(sent) || sent < 0) return stop('invalid_invites_sent');
  if (sent >= policy.maxInvites) return stop('invite_cap_reached', { policy });
  if (sent > 0) {
    const gap = input.daysSinceLastInvite;
    if (!Number.isInteger(gap) || gap < 0) return stop('invalid_gap');
    if (gap < policy.minGapDays) return stop('invite_too_soon', { policy });
  }
  const flags = input.copyFlags === undefined ? [] : input.copyFlags;
  if (!Array.isArray(flags)) return stop('invalid_copy_flags');
  for (const f of flags) {
    if (DARK_PATTERNS.includes(f)) return stop('dark_pattern_rejected', { flag: f });
  }
  return { decision: 'invite', ok: true, userId: input.userId,
    targetTier: input.previousPaidTier, destination: 'shop',
    price: null, sellable: 0, charge: 0, policy,
    invitesRemainingAfter: policy.maxInvites - sent - 1,
    dataRetainedNotice: true, optOutOneClick: true };
}

/** 挽回成功回开：复用开关派生，矩阵保留关不解锁。 */
function checkWinbackReturn(input) {
  if (!input || typeof input !== 'object') return stop('invalid_input');
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.userId)) return stop('invalid_user');
  if (!TIER_IDS.includes(input.targetTier) || input.targetTier === 'free') {
    return stop('invalid_target_tier');
  }
  if (input.paymentConfirmed !== true) return stop('payment_not_confirmed');
  if (!isId(input.orderId)) return stop('missing_order_id');
  const sw = checkTierChange({ fromTier: 'free', toTier: input.targetTier });
  if (!sw || sw.ok !== true) return stop('switch_derive_failed');
  return { decision: 'return', ok: true, userId: input.userId,
    tier: input.targetTier, destination: 'shop', price: null,
    sellable: 0, charge: 0, manualSteps: 0,
    switches: sw.switches || sw, matrixUnlocked: false,
    dataRetained: true };
}

/** 一键退订：生效后永不再邀。 */
function checkWinbackOptOut(input) {
  if (!input || typeof input !== 'object') return stop('invalid_input');
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.userId)) return stop('invalid_user');
  return { decision: 'opt_out', ok: true, userId: input.userId,
    marketingOptOut: true, neverInviteAgain: true,
    price: null, sellable: 0, charge: 0 };
}

module.exports = { checkWinbackInvite, checkWinbackReturn,
  checkWinbackOptOut, DEFAULTS };
