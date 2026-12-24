'use strict';
/**
 * rejoin_check.js — 会员重新加入闸（商店大类纯逻辑）
 *
 * 定版口径：商店=买会员，重新加入恒在商店、永不指市场；price=null。
 * 与邻件分工：cancel_check 管取消、renew_check 管在册续费、grace_check
 * 管到期宽限、trial_check 管首次试用、shop_logic 管首次购买报价——本件
 * 专管「曾经是付费会员、会员已结束（取消已生效或到期回落）之后重新
 * 购买」这一段。取消未生效不是重新加入（走撤销，不重复收费）；宽限
 * 期内不是重新加入（走续费恢复）；从未付费不是重新加入（走首次购买）。
 * 铁律：重新加入不惩罚——无重新加入费、无等待期惩罚、不要求新账号、
 * 不补收空窗期费用、不倒签起始日（从付款日重新起算）、旧数据只读
 * 保留在重新加入后按新档配额恢复可写、超额部分继续只读保留永不自动
 * 删除；旧自动续费同意不自动恢复（须重新明示同意）；重新加入不产生
 * 新试用资格（试用一次口径不靠取消重来重置）。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 时长/报价/到期
 * 日口径防漂移）：不读 DOM、不联网、不存偏好、不碰支付、不发通知、
 * 不删数据。只给判定，开通落库永远不在本件；价格未定/支付未开/
 * 功能未开时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');
const { DURATIONS, quote, expiryDate } = require('./shop_logic.js');

const DAY = 86400000;

function tierIndex(id) {
  const i = TIERS.findIndex((t) => t.id === id);
  if (i < 0) throw new RangeError(`unknown tier: ${id}`);
  return i;
}
function storageMB(id) {
  const s = TIERS[tierIndex(id)].storage;
  const n = parseFloat(s);
  return s.endsWith('G') ? n * 1024 : n;
}
function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
function diffDays(a, b) { return Math.round((a - b) / DAY); }
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, venue: 'shop',
    price: null, ...extra };
}

/**
 * 重新加入策略校验：重新加入费、等待期惩罚、要求新账号、补收空窗、
 * 倒签、删旧数据、自动恢复旧续费同意、重给试用恒拒。传反判错
 * 不静默修正。
 */
function validateRejoinPolicy(policy) {
  const p = policy || {};
  if (p.rejoinFee === true) return { ok: false, reason: 'rejoin_fee_forbidden' };
  if (p.waitingPenaltyDays > 0) return { ok: false, reason: 'waiting_penalty_forbidden' };
  if (p.requireNewAccount === true) return { ok: false, reason: 'new_account_not_required' };
  if (p.chargeGapPeriod === true) return { ok: false, reason: 'gap_period_not_charged' };
  if (p.backdateStart === true) return { ok: false, reason: 'backdate_forbidden' };
  if (p.deleteOldData === true) return { ok: false, reason: 'never_auto_delete' };
  if (p.restoreAutoRenewConsent === true) {
    return { ok: false, reason: 'auto_renew_consent_not_carried' };
  }
  if (p.grantNewTrial === true) return { ok: false, reason: 'trial_not_reset_by_rejoin' };
  return { ok: true, rejoinFee: false, waitingPenaltyDays: 0,
    chargeGapPeriod: false, deleteOldData: false, grantNewTrial: false };
}

/**
 * 会员历史归一：必须传数组，未知拒绝——不许靠漏传历史把老会员
 * 冒充首次购买、或把首次购买冒充重新加入。每条已结束付费期
 * { tier, startedAt, endedAt, endReason: 'cancelled'|'expired',
 *   orderId? }；坏条目/未来结束/重复订单整单判错。
 * 返回最近一期与结束期数。
 */
function normalizeMembershipHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'membership_history_unknown' };
  const orders = new Set();
  let last = null;
  for (const h of history) {
    if (!h || typeof h.tier !== 'string' || h.tier === 'free' ||
        TIERS.findIndex((t) => t.id === h.tier) < 0 ||
        (h.endReason !== 'cancelled' && h.endReason !== 'expired')) {
      return { ok: false, reason: 'bad_membership_history' };
    }
    const started = parseDate(h.startedAt), ended = parseDate(h.endedAt);
    if (!started || !ended || ended < started || ended > today) {
      return { ok: false, reason: 'bad_membership_history' };
    }
    if (h.orderId !== undefined) {
      if (typeof h.orderId !== 'string' || h.orderId.trim() === '' ||
          orders.has(h.orderId)) {
        return { ok: false, reason: 'bad_membership_history' };
      }
      orders.add(h.orderId);
    }
    if (!last || ended > last.ended) last = { ...h, ended };
  }
  return { ok: true, periods: history.length, last };
}

/**
 * 重新加入历史归一：必须传数组，未知拒绝——不许靠漏传让同一订单
 * 重复开通。每条 { orderId, rejoinedAt, applied }。
 */
function normalizeRejoinHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'rejoin_history_unknown' };
  const applied = new Set();
  for (const h of history) {
    if (!h || typeof h.orderId !== 'string' || h.orderId.trim() === '' ||
        typeof h.applied !== 'boolean') {
      return { ok: false, reason: 'bad_rejoin_history' };
    }
    const at = parseDate(h.rejoinedAt);
    if (!at || at > today) return { ok: false, reason: 'bad_rejoin_history' };
    if (h.applied) {
      if (applied.has(h.orderId)) return { ok: false, reason: 'bad_rejoin_history' };
      applied.add(h.orderId);
    }
  }
  return { ok: true, applied };
}

/**
 * 重新加入资格判定（只判定不开通）。
 * 入参 { accountId, today, targetTier, durationMonths, isAdmin?,
 *   currentTier（当前有效档，结束回落后为 free）, expiresAt?,
 *   existingCancel?: { cancelId, effectiveAt } | null, graceDays?,
 *   membershipHistory（必传数组）, rejoinHistory（必传数组）,
 *   orderId?, usedStorageMB?, accountFrozen?,
 *   autoRenewOptIn?, autoRenewConsentAt?, policy? }
 * 返回 decision: rejoin（可重新加入，带起始/到期日与数据恢复面）/
 * already_rejoined（同订单幂等）/ undo_instead（取消未生效走撤销）/
 * renew_instead（宽限内走续费）/ already_member / stop。
 * 共同口径：venue shop、price null、起始日=今天不倒签、空窗不收费、
 * 自动续费默认关（明示同意才开）、新试用恒 false。
 */
function rejoinDecision(input) {
  const o = input || {};
  tierIndex(o.targetTier);
  tierIndex(o.currentTier);
  const pol = validateRejoinPolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (o.isAdmin) return stop('admin_superset');
  if (o.targetTier === 'free') return stop('free_tier_not_purchasable');
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  if (!DURATIONS.some((d) => d.months === o.durationMonths)) {
    return stop('unknown_duration');
  }
  const hist = normalizeMembershipHistory(o.membershipHistory, today);
  if (!hist.ok) return stop(hist.reason);
  const rj = normalizeRejoinHistory(o.rejoinHistory, today);
  if (!rj.ok) return stop(rj.reason);
  if (o.orderId !== undefined &&
      (typeof o.orderId !== 'string' || o.orderId.trim() === '')) {
    return stop('bad_order_id');
  }
  if (o.orderId && rj.applied.has(o.orderId)) {
    return { decision: 'already_rejoined', ok: true, duplicate: true,
      venue: 'shop', charge: 0, price: null, orderId: o.orderId };
  }
  // 取消已排未生效：撤销即可，不许重复购买收费
  if (o.existingCancel) {
    const effAt = parseDate(o.existingCancel.effectiveAt);
    if (!effAt) return stop('bad_effective_at');
    if (effAt > today) {
      return { decision: 'undo_instead', ok: true, venue: 'shop',
        charge: 0, price: null, effectiveAt: o.existingCancel.effectiveAt,
        note: 'cancel_not_effective_undo_instead' };
    }
  }
  // 当前仍付费在册（含未到期）：那是续费/升级，不是重新加入
  const exp = o.expiresAt === undefined ? null : parseDate(o.expiresAt);
  if (o.expiresAt !== undefined && !exp) return stop('bad_expires_at');
  if (o.currentTier !== 'free' && exp && exp > today) {
    return { decision: 'already_member', ok: true, venue: 'shop',
      charge: 0, price: null, currentTier: o.currentTier,
      expiresAt: o.expiresAt, note: 'renew_or_upgrade_instead' };
  }
  // 到期后宽限期内：走续费恢复，不按重新加入算
  const graceDays = o.graceDays === undefined ? 0 : o.graceDays;
  if (!Number.isInteger(graceDays) || graceDays < 0 || graceDays > 90) {
    return stop('bad_grace_days');
  }
  if (exp && graceDays > 0 && exp <= today &&
      diffDays(today, exp) <= graceDays && hist.last &&
      hist.last.endReason === 'expired') {
    return { decision: 'renew_instead', ok: true, venue: 'shop',
      charge: 0, price: null, expiresAt: o.expiresAt,
      note: 'in_grace_renew_instead' };
  }
  if (!hist.last) return stop('never_member_first_purchase');
  if (o.accountFrozen) return stop('account_frozen');
  // 自动续费：旧同意不携带，重新明示同意才开
  let autoRenewAfter = false;
  if (o.autoRenewOptIn === true) {
    const consentAt = parseDate(o.autoRenewConsentAt);
    if (!consentAt || consentAt > today) {
      return stop('auto_renew_consent_required');
    }
    autoRenewAfter = true;
  }
  // 数据恢复面：按新档配额恢复可写，超额只读保留永不删
  let dataRestore = 'restore_within_target_quota';
  let excessMB = null;
  if (o.usedStorageMB !== undefined) {
    if (typeof o.usedStorageMB !== 'number' ||
        !Number.isFinite(o.usedStorageMB) || o.usedStorageMB < 0) {
      return stop('bad_used_storage');
    }
    excessMB = Math.max(0, o.usedStorageMB - storageMB(o.targetTier));
    dataRestore = excessMB > 0
      ? 'partial_readonly_keep_excess' : 'full_writable_restored';
  }
  return { decision: 'rejoin', ok: true, venue: 'shop', price: null,
    accountId: o.accountId, targetTier: o.targetTier,
    durationMonths: o.durationMonths,
    previousTier: hist.last.tier, previousEndReason: hist.last.endReason,
    membershipEndedAt: hist.last.endedAt,
    gapDays: diffDays(today, hist.last.ended), gapCharge: 0,
    periodsBefore: hist.periods,
    startAt: o.today, expiresAt: expiryDate(o.today, o.durationMonths),
    autoRenewAfter, newTrial: false, dataRestore, excessMB,
    deleteOldData: false,
    idempotencyKey: o.orderId
      ? `rejoin:${o.accountId}:${o.orderId}`
      : `rejoin:${o.accountId}:${o.targetTier}:${o.today}` };
}

/**
 * 重新加入状态派生（给界面巡检）：admin/active/cancel_scheduled/
 * grace_readonly/eligible_to_rejoin/never_member。
 */
function rejoinState(input) {
  const o = input || {};
  tierIndex(o.currentTier);
  if (o.isAdmin) return { ok: true, phase: 'admin', venue: null };
  const today = parseDate(o.today);
  if (!today) return { ok: false, reason: 'bad_today' };
  const hist = normalizeMembershipHistory(o.membershipHistory, today);
  if (!hist.ok) return { ok: false, reason: hist.reason };
  if (o.existingCancel) {
    const effAt = parseDate(o.existingCancel.effectiveAt);
    if (!effAt) return { ok: false, reason: 'bad_effective_at' };
    if (effAt > today) {
      return { ok: true, phase: 'cancel_scheduled', venue: 'shop',
        action: 'undo_cancel', effectiveAt: o.existingCancel.effectiveAt };
    }
  }
  const exp = o.expiresAt === undefined ? null : parseDate(o.expiresAt);
  if (o.expiresAt !== undefined && !exp) return { ok: false, reason: 'bad_expires_at' };
  if (o.currentTier !== 'free' && exp && exp > today) {
    return { ok: true, phase: 'active', venue: 'shop',
      action: 'renew_or_upgrade', expiresAt: o.expiresAt };
  }
  const graceDays = o.graceDays === undefined ? 0 : o.graceDays;
  if (exp && Number.isInteger(graceDays) && graceDays > 0 &&
      exp <= today && diffDays(today, exp) <= graceDays &&
      hist.last && hist.last.endReason === 'expired') {
    return { ok: true, phase: 'grace_readonly', venue: 'shop',
      action: 'renew', data: 'readonly_keep' };
  }
  if (!hist.last) {
    return { ok: true, phase: 'never_member', venue: 'shop',
      action: 'first_purchase' };
  }
  return { ok: true, phase: 'eligible_to_rejoin', venue: 'shop',
    action: 'rejoin', previousTier: hist.last.tier,
    membershipEndedAt: hist.last.endedAt,
    gapDays: diffDays(today, hist.last.ended), data: 'readonly_keep' };
}

/**
 * 重新加入意图三闸 fail-closed：资格过 + 价格已定 + 支付已开 +
 * 功能已开才出 shop 意图；只校验不扣款不开通。非 rejoin 判定
 * （撤销/续费/已在册/幂等）明标不冒充重新加入购买。
 */
function validateRejoinIntent(input) {
  const o = input || {};
  const d = rejoinDecision(o);
  if (!d.ok) return { ok: false, reason: d.reason, venue: 'shop' };
  if (d.decision !== 'rejoin') {
    return { ok: false, reason: d.decision, venue: 'shop',
      duplicate: d.duplicate === true };
  }
  const amount = quote(o.monthlyPrice, o.durationMonths);
  if (amount === null) return { ok: false, reason: 'price_pending', venue: 'shop' };
  if (o.paymentOpen !== true) {
    return { ok: false, reason: 'payment_not_open', venue: 'shop' };
  }
  if (o.rejoinOpen !== true) {
    return { ok: false, reason: 'rejoin_not_open', venue: 'shop' };
  }
  return { ok: true, venue: 'shop', decision: 'rejoin',
    targetTier: d.targetTier, durationMonths: d.durationMonths,
    amount, startAt: d.startAt, expiresAt: d.expiresAt,
    gapCharge: 0, autoRenewAfter: d.autoRenewAfter, newTrial: false,
    dataRestore: d.dataRestore, idempotencyKey: d.idempotencyKey };
}

/**
 * 重新加入相关动作闸：rejoin 走资格判定；delete_old_data /
 * charge_rejoin_fee / penalize / charge_gap / backdate /
 * restore_auto_renew / grant_new_trial 任何阶段恒拒。
 */
function validateRejoinAction(input) {
  const o = input || {};
  const action = o.action;
  const forbidden = {
    delete_old_data: 'never_auto_delete',
    charge_rejoin_fee: 'rejoin_fee_forbidden',
    penalize: 'waiting_penalty_forbidden',
    charge_gap: 'gap_period_not_charged',
    backdate: 'backdate_forbidden',
    restore_auto_renew: 'auto_renew_consent_not_carried',
    grant_new_trial: 'trial_not_reset_by_rejoin',
  };
  if (forbidden[action]) return { ok: false, reason: forbidden[action] };
  if (action === 'rejoin') {
    const d = rejoinDecision(o);
    if (!d.ok) return { ok: false, reason: d.reason, venue: 'shop' };
    if (d.decision === 'rejoin') return { ok: true, action, venue: 'shop' };
    return { ok: false, reason: d.decision, venue: 'shop' };
  }
  return { ok: false, reason: 'bad_action' };
}

module.exports = {
  validateRejoinPolicy,
  rejoinDecision,
  rejoinState,
  validateRejoinIntent,
  validateRejoinAction,
};
