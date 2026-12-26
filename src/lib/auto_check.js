'use strict';
/**
 * auto_check.js — 会员自动扣款执行闸（商店大类纯逻辑）
 *
 * 定版口径：商店=买会员，自动扣款恒在商店、永不指市场；price=null 价格待定，
 * 定价/支付属保留域，价格未定或支付未开时永不扣款。与 renew_check 分工：
 * 那件管自动续费同意、日程点与续费资格，本件专管到期那一刻的执行判定——
 * 系统此刻能不能发起这一次扣款尝试。铁律：没同意不开、取消了不扣、
 * 涨价没重新同意不扣、扣款前没提前通知不扣、提前于到期日不扣、
 * 同一周期扣成功过不重复扣、重试有上限且不越过宽限期、
 * 扣款失败耗尽只回落宽限只读/免费，数据永不自动删除。
 * 自动扣款周期锚定到期日叠加（宽限是付款宽限、不是免费天数），
 * 与手动过期后续费从付款日起算不同，两者不混账。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 时长/报价/到期口径 +
 * renew_check 重试间隔/同意校验防漂移）：不读 DOM、不联网、不存偏好、
 * 不碰支付通道、不发通知、不删数据。只给判定，扣款永远不在本件。
 */
const { TIERS } = require('./tier_charts.js');
const { DURATIONS, quote, expiryDate } = require('./shop_logic.js');
const { validateRenewPolicy, validateAutoRenewConsent } = require('./renew_check.js');

const DAY = 86400000;
const DEFAULT_GRACE_DAYS = 7; // 与默认重试间隔 [1,3,7] 对齐，宿主可配
const DEFAULT_MIN_NOTICE_DAYS = 1; // 扣款前通知至少提前天数，不许零通知扣款
const MAX_ATTEMPTS_CAP = 6;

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
function iso(d) { return d.toISOString().slice(0, 10); }
function addDays(d, n) { return new Date(d.getTime() + n * DAY); }
function isMoney(v) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 &&
    Math.abs(v * 100 - Math.round(v * 100)) < 1e-9;
}
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, venue: 'shop', charge: 0, ...extra };
}

/**
 * 自动扣款策略校验：重试间隔承 renew_check 口径；总尝试次数默认
 * 1+重试次数、上限 6 且不得超过日程点数；提前通知天数 1..30
 * （传 0 判错，不许零通知扣款）；涨价免重新同意、提前扣款恒拒。
 */
function validateAutoPolicy(policy) {
  const p = policy || {};
  if (p.priceChangeReconsent === false) {
    return { ok: false, reason: 'price_change_reconsent_required' };
  }
  if (p.chargeBeforeDue === true) return { ok: false, reason: 'early_charge_forbidden' };
  const renew = validateRenewPolicy({ retryOffsetsDays: p.retryOffsetsDays });
  if (!renew.ok) return { ok: false, reason: renew.reason };
  const points = 1 + renew.retryOffsetsDays.length;
  const max = p.maxAttempts === undefined ? points : p.maxAttempts;
  if (!Number.isInteger(max) || max < 1 || max > MAX_ATTEMPTS_CAP || max > points) {
    return { ok: false, reason: 'bad_max_attempts' };
  }
  const notice = p.minNoticeDays === undefined ? DEFAULT_MIN_NOTICE_DAYS : p.minNoticeDays;
  if (!Number.isInteger(notice) || notice < 1 || notice > 30) {
    return { ok: false, reason: 'bad_min_notice_days' };
  }
  return { ok: true, retryOffsetsDays: renew.retryOffsetsDays,
    maxAttempts: max, minNoticeDays: notice,
    priceChangeReconsent: true, chargeBeforeDue: false };
}

/**
 * 自动扣款执行判定（只判定不扣款）。
 * 入参 { accountId, tier, isAdmin?, durationMonths, expiresAt, today,
 *   autoRenewEnabled, cancelledAt?, consentedMonthlyPrice, currentMonthlyPrice,
 *   priceChangeReconsented?, notifiedAt, paymentMethodOnFile,
 *   paymentMethodExpiresAt?, paymentOpen, graceDays?, retryOffsetsDays?,
 *   maxAttempts?, minNoticeDays?, pendingChangeTier?, accountFrozen?,
 *   attemptHistory }
 * attemptHistory 必须传数组（未知拒绝，不许靠漏传重置幂等账）；
 * 条目 { cycleId（=到期日）, attemptDate, outcome: 'success'|'failed' }。
 * 返回 decision: charge（可发起本次尝试，带幂等键）/ wait（未到点）/
 * stop（本周期不再扣，reason 明标）。
 */
function autoChargeDecision(input) {
  const o = input || {};
  tierIndex(o.tier); // 未知档抛错不猜
  if (o.isAdmin) return stop('admin_superset');
  if (o.tier === 'free') return stop('free_tier_not_renewable');
  if (!DURATIONS.some((d) => d.months === o.durationMonths)) {
    return stop('unknown_duration');
  }
  const exp = parseDate(o.expiresAt), today = parseDate(o.today);
  if (!exp) return stop('bad_expires_at');
  if (!today) return stop('bad_today');
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  const pol = validateAutoPolicy(o);
  if (!pol.ok) return stop(pol.reason);
  if (!Array.isArray(o.attemptHistory)) return stop('attempt_history_unknown');

  // 本周期尝试账：形态坏、到期前尝试、未来尝试、同日两次全判账目无效停手
  const cycle = [];
  const seenDates = new Set();
  for (const h of o.attemptHistory) {
    if (!h || h.cycleId !== o.expiresAt) continue;
    const at = parseDate(h.attemptDate);
    if (!at || (h.outcome !== 'success' && h.outcome !== 'failed') ||
        at < exp || at > today || seenDates.has(h.attemptDate)) {
      return stop('invalid_attempt_history');
    }
    seenDates.add(h.attemptDate);
    cycle.push(h);
  }
  if (cycle.some((h) => h.outcome === 'success')) {
    return stop('already_charged', { duplicate: true, attemptsMade: cycle.length });
  }
  if (o.autoRenewEnabled !== true) return stop('auto_renew_off');
  if (o.cancelledAt !== undefined && o.cancelledAt !== null) {
    const cancelled = parseDate(o.cancelledAt);
    if (!cancelled) return stop('bad_cancelled_at');
    return stop(cancelled <= today ? 'cancelled' : 'cancel_scheduled',
      { keepsCurrentExpiry: true });
  }
  if (o.accountFrozen === true) return stop('account_frozen', { dataAction: 'readonly_keep' });
  if (o.pendingChangeTier !== undefined && o.pendingChangeTier !== null &&
      o.pendingChangeTier !== o.tier) {
    tierIndex(o.pendingChangeTier);
    return stop('pending_change_first'); // 先落档位变更，不按旧档扣款
  }
  if (o.paymentOpen !== true) return stop('payment_not_open');
  if (!isMoney(o.currentMonthlyPrice)) return stop('price_pending');
  if (!isMoney(o.consentedMonthlyPrice)) return stop('consented_price_unknown');
  if (o.currentMonthlyPrice > o.consentedMonthlyPrice &&
      o.priceChangeReconsented !== true) {
    return stop('price_changed_reconsent_required', {
      consentedAmount: quote(o.consentedMonthlyPrice, o.durationMonths),
      currentAmount: quote(o.currentMonthlyPrice, o.durationMonths) });
  }
  if (o.paymentMethodOnFile !== true) return stop('payment_method_required');
  if (o.paymentMethodExpiresAt !== undefined && o.paymentMethodExpiresAt !== null) {
    const pmExp = parseDate(o.paymentMethodExpiresAt);
    if (!pmExp) return stop('bad_payment_method_expiry');
    if (pmExp < today) return stop('payment_method_expired');
  }
  const notified = parseDate(o.notifiedAt);
  if (!notified) return stop('notice_required');
  if (notified > addDays(exp, -pol.minNoticeDays)) return stop('notice_too_late');

  const graceDays = Number.isInteger(o.graceDays) && o.graceDays >= 0
    ? o.graceDays : DEFAULT_GRACE_DAYS;
  const graceEnd = addDays(exp, graceDays);
  const scheduled = [o.expiresAt,
    ...pol.retryOffsetsDays.map((n) => iso(addDays(exp, n)))]
    .filter((d) => parseDate(d) <= graceEnd);
  const attemptsMade = cycle.length;
  const maxAttempts = Math.min(pol.maxAttempts, scheduled.length);

  if (today < exp) {
    return { decision: 'wait', ok: false, reason: 'not_due', venue: 'shop',
      nextAttemptDate: o.expiresAt, attemptsMade };
  }
  if (attemptsMade >= maxAttempts) {
    return stop('attempts_exhausted', { attemptsMade,
      fallback: today <= graceEnd ? 'grace_readonly' : 'expired_fallback',
      dataAction: 'readonly_keep', neverDelete: true });
  }
  if (today > graceEnd) {
    return stop('grace_ended', { attemptsMade, fallback: 'expired_fallback',
      dataAction: 'readonly_keep', neverDelete: true });
  }
  const duePoints = scheduled.filter((d) => parseDate(d) <= today).length;
  if (attemptsMade >= duePoints) {
    return { decision: 'wait', ok: false, reason: 'retry_not_due', venue: 'shop',
      nextAttemptDate: scheduled[duePoints] || null, attemptsMade };
  }
  const attemptNumber = attemptsMade + 1;
  return { decision: 'charge', ok: true, venue: 'shop',
    action: 'auto_charge_membership',
    tier: o.tier, durationMonths: o.durationMonths,
    amount: quote(o.currentMonthlyPrice, o.durationMonths),
    cycleId: o.expiresAt, attemptNumber, maxAttempts,
    catchUp: !scheduled.includes(o.today), // 系统停机错过日程点，宽限内补扣一次
    idempotencyKey: `auto:${o.accountId}:${o.expiresAt}:${attemptNumber}`,
    newExpiry: expiryDate(o.expiresAt, o.durationMonths) };
}

/** 自动扣款状态派生（给界面/巡检看，不产生动作）。 */
function autoState(input) {
  const o = input || {};
  const d = autoChargeDecision(o);
  if (d.decision === 'charge') return { state: 'due', ...d };
  if (d.decision === 'wait') {
    return { state: d.reason === 'not_due' ? 'scheduled' : 'retry_wait', ...d };
  }
  const state = d.reason === 'auto_renew_off' ? 'off'
    : d.reason === 'cancelled' || d.reason === 'cancel_scheduled' ? 'cancelled'
    : d.reason === 'already_charged' ? 'charged'
    : d.reason === 'attempts_exhausted' || d.reason === 'grace_ended'
      ? 'exhausted_fallback' : 'blocked';
  return { state, ...d };
}

/**
 * 自动扣款面动作校验：cancel 随时放行不罚没已付期；pause 须有界
 * （暂停到期自动恢复原同意，不产生新同意）；resume 走 renew_check 同意闸；
 * charge_now 到期前恒拒、到期后仍须过执行判定；delete_data 恒拒。
 */
function validateAutoAction(input) {
  const o = input || {};
  tierIndex(o.tier);
  if (o.action === 'delete_data') return { ok: false, reason: 'never_auto_delete' };
  if (o.isAdmin) return { ok: false, reason: 'admin_superset' };
  if (o.action === 'cancel_auto_renew') {
    return { ok: true, autoRenew: false, keepsCurrentExpiry: true, venue: 'shop' };
  }
  if (o.action === 'pause_auto_renew') {
    const until = parseDate(o.pauseUntil), today = parseDate(o.today);
    if (!until || !today) return { ok: false, reason: 'bad_pause_until' };
    if (until <= today || until > addDays(today, 366)) {
      return { ok: false, reason: 'pause_out_of_bounds' };
    }
    return { ok: true, pausedUntil: o.pauseUntil, venue: 'shop' };
  }
  if (o.action === 'resume_auto_renew') {
    const c = validateAutoRenewConsent({ ...o, enabled: true });
    return c.ok ? { ok: true, autoRenew: true, venue: 'shop' }
      : { ok: false, reason: c.reason, autoRenew: false };
  }
  if (o.action === 'charge_now') {
    const exp = parseDate(o.expiresAt), today = parseDate(o.today);
    if (!exp || !today) return { ok: false, reason: 'bad_date' };
    if (today < exp) return { ok: false, reason: 'early_charge_forbidden', venue: 'shop' };
    const d = autoChargeDecision(o);
    return d.decision === 'charge' ? { ok: true, decision: d, venue: 'shop' }
      : { ok: false, reason: d.reason, decision: d.decision, venue: 'shop' };
  }
  return { ok: false, reason: 'unknown_action' };
}

module.exports = {
  DEFAULT_GRACE_DAYS,
  DEFAULT_MIN_NOTICE_DAYS,
  validateAutoPolicy,
  autoChargeDecision,
  autoState,
  validateAutoAction,
};
