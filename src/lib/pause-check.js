'use strict';
/**
 * pause_check.js — 会员暂停校验（商店大类纯逻辑）
 *
 * 定版口径：商店=买会员，暂停/恢复恒在商店、永不指市场；price=null
 * 价格待定，暂停不收费、不退款、不产生新购买。与 auto_check 分工：
 * 那件的 pause 是暂停自动扣款，本件管暂停会员本身——暂停期间付费档
 * 冻结、有效档回落免费、已付剩余天数冻结不清零，恢复时到期日按实际
 * 暂停天数顺延（提前恢复只顺延实际天数，未用暂停天数不存银行）。
 * 与 grace_check 分工：宽限是到期后只读，本件只许在付费期未到期时
 * 主动暂停；已到期/宽限中不可暂停冒充续期，去商店续费。
 * 铁律：暂停必须有界（单次/累计/次数/冷却全有上限，防无限顺延）、
 * 必须有预定恢复日自动恢复（不许无限期暂停）、暂停期间数据只读保留
 * 永不自动删除、试用不可暂停（防延长试用）、管理员超集/免费档无暂停、
 * 暂停不产生也不取消自动续费同意（扣款日随到期顺延，同意状态不变）。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表防漂移）：不读 DOM、不联网、
 * 不存偏好、不碰支付、不发提醒、不删数据。只给判定，暂停/恢复的
 * 落库与生效永远不在本件；暂停功能未开时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');

const DAY = 86400000;
const DEFAULT_MAX_PAUSE_DAYS = 30;
const HARD_MAX_PAUSE_DAYS = 180; // 单次暂停硬顶，宿主可调小不可调大
const DEFAULT_MAX_TOTAL_PAUSE_DAYS = 90;
const HARD_MAX_TOTAL_PAUSE_DAYS = 365;
const DEFAULT_MAX_PAUSES_PER_PERIOD = 2;
const DEFAULT_PERIOD_DAYS = 365;
const DEFAULT_COOLDOWN_DAYS = 30;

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
function diffDays(a, b) { return Math.round((a - b) / DAY); } // a - b（天）

/**
 * 暂停策略校验：单次/累计/次数/周期/冷却全有界且单调（累计不得小于
 * 单次）；无限期暂停、暂停期间收费、暂停删数据恒拒，传反判错不静默
 * 修正。宿主不传走默认。
 */
function validatePausePolicy(policy) {
  const p = policy || {};
  if (p.indefinitePause === true) return { ok: false, reason: 'indefinite_pause_forbidden' };
  if (p.autoResume === false) return { ok: false, reason: 'auto_resume_required' };
  if (p.chargeDuringPause === true) return { ok: false, reason: 'charge_during_pause_forbidden' };
  if (p.deleteDataOnPause === true) return { ok: false, reason: 'never_auto_delete' };
  const maxPauseDays = p.maxPauseDays === undefined ? DEFAULT_MAX_PAUSE_DAYS : p.maxPauseDays;
  const maxTotalPauseDays = p.maxTotalPauseDays === undefined
    ? DEFAULT_MAX_TOTAL_PAUSE_DAYS : p.maxTotalPauseDays;
  const maxPausesPerPeriod = p.maxPausesPerPeriod === undefined
    ? DEFAULT_MAX_PAUSES_PER_PERIOD : p.maxPausesPerPeriod;
  const periodDays = p.periodDays === undefined ? DEFAULT_PERIOD_DAYS : p.periodDays;
  const cooldownDays = p.cooldownDays === undefined ? DEFAULT_COOLDOWN_DAYS : p.cooldownDays;
  if (!Number.isInteger(maxPauseDays) || maxPauseDays < 1 || maxPauseDays > HARD_MAX_PAUSE_DAYS) {
    return { ok: false, reason: 'bad_max_pause_days' };
  }
  if (!Number.isInteger(maxTotalPauseDays) || maxTotalPauseDays < maxPauseDays ||
      maxTotalPauseDays > HARD_MAX_TOTAL_PAUSE_DAYS) {
    return { ok: false, reason: 'bad_max_total_pause_days' };
  }
  if (!Number.isInteger(maxPausesPerPeriod) || maxPausesPerPeriod < 1 || maxPausesPerPeriod > 12) {
    return { ok: false, reason: 'bad_max_pauses_per_period' };
  }
  if (!Number.isInteger(periodDays) || periodDays < 30 || periodDays > 730) {
    return { ok: false, reason: 'bad_period_days' };
  }
  if (!Number.isInteger(cooldownDays) || cooldownDays < 0 || cooldownDays > 365) {
    return { ok: false, reason: 'bad_cooldown_days' };
  }
  return { ok: true, maxPauseDays, maxTotalPauseDays, maxPausesPerPeriod,
    periodDays, cooldownDays, autoResume: true, chargeDuringPause: false,
    deleteData: false };
}

/**
 * 暂停历史归一：历史必须传数组，未知拒绝——不许靠漏传历史重置
 * 次数/累计/冷却。每条 { startedAt, endedAt? }；无 endedAt = 正在
 * 暂停中。坏日期/结束早于开始整单判错，不猜。
 */
function normalizeHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'history_required' };
  const rows = [];
  for (const h of history) {
    const start = h && parseDate(h.startedAt);
    if (!start) return { ok: false, reason: 'bad_history' };
    let end = null;
    if (h.endedAt !== undefined && h.endedAt !== null) {
      end = parseDate(h.endedAt);
      if (!end || end < start) return { ok: false, reason: 'bad_history' };
    }
    if (start > today) return { ok: false, reason: 'bad_history' };
    rows.push({ start, end, days: end ? diffDays(end, start) : null });
  }
  rows.sort((a, b) => a.start - b.start);
  return { ok: true, rows };
}

/**
 * 暂停资格判定（fail-closed）。
 * 入参 { tier, isAdmin?, isTrial?, expiresAt, today, pauseDays,
 *        startAt?（默认 today）, history（必传数组）, currentlyPaused?,
 *        hasPendingTierChange?, policy? }
 * 通过带冻结剩余天数、预定恢复日、顺延后到期日与剩余额度。
 */
function pauseEligibility(input) {
  const o = input || {};
  tierIndex(o.tier); // 未知档抛错不猜
  const pol = validatePausePolicy(o.policy);
  if (!pol.ok) return { ok: false, reason: pol.reason, venue: 'shop' };
  if (o.isAdmin) return { ok: false, reason: 'admin_superset', venue: 'shop' };
  if (o.tier === 'free') return { ok: false, reason: 'free_tier_not_pausable', venue: 'shop' };
  if (o.isTrial) return { ok: false, reason: 'trial_not_pausable', venue: 'shop' };
  if (o.currentlyPaused) return { ok: false, reason: 'already_paused', venue: 'shop' };
  if (o.hasPendingTierChange) {
    return { ok: false, reason: 'pending_change_conflict', venue: 'shop' };
  }
  const exp = parseDate(o.expiresAt), today = parseDate(o.today);
  if (!exp) return { ok: false, reason: 'bad_expires_at', venue: 'shop' };
  if (!today) return { ok: false, reason: 'bad_today', venue: 'shop' };
  const start = o.startAt === undefined ? today : parseDate(o.startAt);
  if (!start || start < today) return { ok: false, reason: 'bad_start_at', venue: 'shop' };
  if (today > exp || start >= exp) {
    // 已到期/宽限中，或开始暂停时已无剩余付费天数：暂停不冒充续期
    return { ok: false, reason: 'not_active', venue: 'shop' };
  }
  if (!Number.isInteger(o.pauseDays) || o.pauseDays < 1) {
    return { ok: false, reason: 'bad_pause_days', venue: 'shop' };
  }
  if (o.pauseDays > pol.maxPauseDays) {
    return { ok: false, reason: 'pause_too_long', venue: 'shop',
      maxPauseDays: pol.maxPauseDays };
  }
  const hist = normalizeHistory(o.history, today);
  if (!hist.ok) return { ok: false, reason: hist.reason, venue: 'shop' };
  if (hist.rows.some((r) => r.end === null)) {
    return { ok: false, reason: 'already_paused', venue: 'shop' };
  }
  const windowStart = addDays(today, -pol.periodDays);
  const inWindow = hist.rows.filter((r) => r.start > windowStart);
  const usedCount = inWindow.length;
  const usedDays = inWindow.reduce((s, r) => s + r.days, 0);
  if (usedCount >= pol.maxPausesPerPeriod) {
    return { ok: false, reason: 'pause_count_exceeded', venue: 'shop',
      usedCount, maxPausesPerPeriod: pol.maxPausesPerPeriod };
  }
  if (usedDays + o.pauseDays > pol.maxTotalPauseDays) {
    return { ok: false, reason: 'pause_total_exceeded', venue: 'shop',
      usedDays, maxTotalPauseDays: pol.maxTotalPauseDays,
      remainingPauseDays: Math.max(0, pol.maxTotalPauseDays - usedDays) };
  }
  const lastEnd = hist.rows.reduce((m, r) => (r.end && (!m || r.end > m) ? r.end : m), null);
  if (lastEnd && diffDays(today, lastEnd) < pol.cooldownDays) {
    return { ok: false, reason: 'cooldown_not_met', venue: 'shop',
      nextEligibleAt: iso(addDays(lastEnd, pol.cooldownDays)) };
  }
  const scheduledResumeAt = addDays(start, o.pauseDays);
  return {
    ok: true, venue: 'shop', tier: o.tier,
    startAt: iso(start), pauseDays: o.pauseDays,
    scheduledResumeAt: iso(scheduledResumeAt),
    frozenRemainingDays: diffDays(exp, start),
    projectedExpiry: iso(addDays(exp, o.pauseDays)),
    usedCount, usedDays,
    remainingPauseDays: pol.maxTotalPauseDays - usedDays - o.pauseDays,
    remainingPauses: pol.maxPausesPerPeriod - usedCount - 1,
    charge: 0, price: null, autoResume: true,
    autoRenewConsentUnchanged: true, dataAction: 'readonly_keep',
  };
}

/**
 * 暂停状态全判定。
 * 入参 { tier, isAdmin?, expiresAt, today,
 *        pause?: { startedAt, scheduledResumeAt, resumedAt? } | null }
 * phase: admin / free / active / scheduled_pause（已排未开始）/
 *        paused / resume_due（到恢复日未落档，应自动恢复）/ resumed
 * 暂停中有效档回落免费、付费数据只读保留；恢复后到期按实际暂停
 * 天数顺延，提前恢复未用天数不存银行。
 */
function pauseState(input) {
  const o = input || {};
  tierIndex(o.tier);
  if (o.isAdmin) {
    return { ok: true, phase: 'admin', effectiveTier: o.tier,
      permissions: { read: true, write: true, exportData: true },
      dataAction: 'none', venue: 'shop' };
  }
  if (o.tier === 'free') {
    return { ok: true, phase: 'free', effectiveTier: 'free',
      permissions: { read: true, write: true, exportData: true },
      dataAction: 'none', venue: 'shop' };
  }
  const exp = parseDate(o.expiresAt), today = parseDate(o.today);
  if (!exp) return { ok: false, reason: 'bad_expires_at', phase: null };
  if (!today) return { ok: false, reason: 'bad_today', phase: null };
  if (!o.pause) {
    return { ok: true, phase: 'active', effectiveTier: o.tier,
      daysLeft: diffDays(exp, today),
      permissions: { read: true, write: true, exportData: true },
      dataAction: 'none', venue: 'shop' };
  }
  const started = parseDate(o.pause.startedAt);
  const scheduled = parseDate(o.pause.scheduledResumeAt);
  if (!started || !scheduled || scheduled <= started || started >= exp) {
    return { ok: false, reason: 'bad_pause', phase: null };
  }
  const scheduledDays = diffDays(scheduled, started);
  const base = { ok: true, venue: 'shop', tier: o.tier,
    startedAt: o.pause.startedAt, scheduledResumeAt: o.pause.scheduledResumeAt,
    scheduledPauseDays: scheduledDays,
    frozenRemainingDays: diffDays(exp, started),
    projectedExpiry: iso(addDays(exp, scheduledDays)) };
  if (o.pause.resumedAt !== undefined && o.pause.resumedAt !== null) {
    const resumed = parseDate(o.pause.resumedAt);
    if (!resumed || resumed < started || resumed > scheduled) {
      return { ok: false, reason: 'bad_pause', phase: null };
    }
    const actualDays = diffDays(resumed, started);
    return { ...base, phase: 'resumed', effectiveTier: o.tier,
      resumedAt: o.pause.resumedAt, actualPauseDays: actualDays,
      unusedPauseDays: scheduledDays - actualDays, unusedBanked: false,
      shiftedExpiry: iso(addDays(exp, actualDays)),
      permissions: { read: true, write: true, exportData: true },
      dataAction: 'none' };
  }
  if (today < started) {
    return { ...base, phase: 'scheduled_pause', effectiveTier: o.tier,
      permissions: { read: true, write: true, exportData: true },
      dataAction: 'none' };
  }
  if (today >= scheduled) {
    return { ...base, phase: 'resume_due', effectiveTier: o.tier,
      actualPauseDays: scheduledDays, shiftedExpiry: base.projectedExpiry,
      permissions: { read: true, write: true, exportData: true },
      dataAction: 'none', note: '已到预定恢复日，应自动恢复付费档' };
  }
  const elapsed = diffDays(today, started);
  return { ...base, phase: 'paused', effectiveTier: 'free',
    pausedDaysElapsed: elapsed, pauseDaysLeft: scheduledDays - elapsed,
    expiryIfResumeToday: iso(addDays(exp, elapsed)),
    permissions: { read: true, write: false, exportData: true },
    dataAction: 'readonly_keep',
    note: '付费档冻结、有效档回落免费；数据只读保留不自动删除，恢复去商店' };
}

/**
 * 暂停意图双闸（fail-closed）：资格过 + 暂停功能已开才出意图；
 * 功能默认未开拒 pause_not_open。只校验不落库、不收费、不改同意。
 */
function validatePauseIntent(input) {
  const o = input || {};
  const elig = pauseEligibility(o);
  if (!elig.ok) return elig;
  if (o.pauseOpen !== true) return { ok: false, reason: 'pause_not_open', venue: 'shop' };
  return {
    ok: true,
    intent: Object.freeze({
      action: 'pause_membership', venue: 'shop', tier: elig.tier,
      startAt: elig.startAt, scheduledResumeAt: elig.scheduledResumeAt,
      pauseDays: elig.pauseDays, frozenRemainingDays: elig.frozenRemainingDays,
      projectedExpiry: elig.projectedExpiry, charge: 0, price: null,
      autoResume: true, autoRenewConsentUnchanged: true,
      dataAction: 'readonly_keep',
    }),
  };
}

/**
 * 提醒点计算（宿主按此发提醒，本件不发送）：暂停开始 / 恢复前
 * remindBeforeDays（默认 [3,1]，只取开始之后）/ 预定恢复日。
 */
function pauseReminderSchedule(input) {
  const o = input || {};
  const started = parseDate(o.startedAt), scheduled = parseDate(o.scheduledResumeAt);
  if (!started || !scheduled || scheduled <= started) {
    return { ok: false, reason: 'bad_pause', points: [] };
  }
  const before = Array.isArray(o.remindBeforeDays) ? o.remindBeforeDays : [3, 1];
  const points = [{ date: o.startedAt, kind: 'pause_start' }];
  for (const n of before) {
    if (Number.isInteger(n) && n > 0) {
      const d = addDays(scheduled, -n);
      if (d > started) points.push({ date: iso(d), kind: 'before_resume' });
    }
  }
  points.push({ date: o.scheduledResumeAt, kind: 'resume_day' });
  const seen = new Set(), uniq = [];
  for (const p of points.sort((a, b) => a.date.localeCompare(b.date))) {
    const k = p.date + '|' + p.kind;
    if (!seen.has(k)) { seen.add(k); uniq.push(p); }
  }
  return { ok: true, points: uniq, venue: 'shop' };
}

/**
 * 暂停期动作校验（fail-closed）：
 * resume/cancel_pause 随时放行（取消已排暂停同理，未用天数不存银行）；
 * extend_pause 须带历史且延长后仍在单次/累计上限内；
 * write 暂停中拒（paused_readonly）；renew 暂停中先恢复再续；
 * delete_data 任何阶段拒；indefinite 恒拒。
 */
function validatePauseAction(input) {
  const o = input || {};
  if (o.action === 'delete_data') return { ok: false, reason: 'never_auto_delete' };
  if (o.action === 'indefinite') return { ok: false, reason: 'indefinite_pause_forbidden' };
  const st = pauseState(o);
  if (!st.ok) return { ok: false, reason: st.reason };
  const action = o.action;
  if (action === 'read' || action === 'export') return { ok: true, phase: st.phase };
  if (action === 'resume' || action === 'cancel_pause') {
    if (st.phase === 'paused') {
      return { ok: true, phase: st.phase, venue: 'shop',
        shiftedExpiry: st.expiryIfResumeToday, unusedBanked: false };
    }
    if (st.phase === 'scheduled_pause') {
      return { ok: true, phase: st.phase, venue: 'shop', cancelledBeforeStart: true };
    }
    return { ok: false, reason: 'not_paused', phase: st.phase, venue: 'shop' };
  }
  if (action === 'extend_pause') {
    if (st.phase !== 'paused' && st.phase !== 'scheduled_pause') {
      return { ok: false, reason: 'not_paused', phase: st.phase, venue: 'shop' };
    }
    const pol = validatePausePolicy(o.policy);
    if (!pol.ok) return { ok: false, reason: pol.reason, phase: st.phase };
    if (!Number.isInteger(o.extraDays) || o.extraDays < 1) {
      return { ok: false, reason: 'bad_pause_days', phase: st.phase };
    }
    const today = parseDate(o.today);
    const hist = normalizeHistory(o.history, today);
    if (!hist.ok) return { ok: false, reason: hist.reason, phase: st.phase };
    const windowStart = addDays(today, -pol.periodDays);
    const usedDays = hist.rows
      .filter((r) => r.start > windowStart && r.end !== null)
      .reduce((s, r) => s + r.days, 0);
    const newTotal = st.scheduledPauseDays + o.extraDays;
    if (newTotal > pol.maxPauseDays) {
      return { ok: false, reason: 'pause_too_long', phase: st.phase,
        maxPauseDays: pol.maxPauseDays };
    }
    if (usedDays + newTotal > pol.maxTotalPauseDays) {
      return { ok: false, reason: 'pause_total_exceeded', phase: st.phase,
        maxTotalPauseDays: pol.maxTotalPauseDays };
    }
    const scheduled = parseDate(st.scheduledResumeAt);
    const exp = parseDate(o.expiresAt);
    return { ok: true, phase: st.phase, venue: 'shop',
      scheduledResumeAt: iso(addDays(scheduled, o.extraDays)),
      scheduledPauseDays: newTotal,
      projectedExpiry: iso(addDays(exp, newTotal)) };
  }
  if (action === 'write') {
    return st.permissions.write
      ? { ok: true, phase: st.phase }
      : { ok: false, reason: 'paused_readonly', phase: st.phase, venue: 'shop' };
  }
  if (action === 'renew') {
    if (st.phase === 'paused' || st.phase === 'scheduled_pause') {
      return { ok: false, reason: 'resume_before_renew', phase: st.phase, venue: 'shop' };
    }
    if (st.phase === 'admin') return { ok: false, reason: 'admin_superset', phase: st.phase };
    return { ok: true, phase: st.phase, venue: 'shop' };
  }
  return { ok: false, reason: 'unknown_action', phase: st.phase };
}

module.exports = {
  DEFAULT_MAX_PAUSE_DAYS,
  HARD_MAX_PAUSE_DAYS,
  DEFAULT_MAX_TOTAL_PAUSE_DAYS,
  validatePausePolicy,
  pauseEligibility,
  pauseState,
  validatePauseIntent,
  pauseReminderSchedule,
  validatePauseAction,
};
