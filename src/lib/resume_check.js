'use strict';
/**
 * resume_check.js — 会员恢复执行闸（商店大类纯逻辑）
 *
 * 定版口径：商店=买会员，恢复恒在商店、永不指市场；price=null，
 * 恢复不收费、不产生新购买。与 pause_check 分工：那件管暂停资格、
 * 冻结状态与预定恢复日，本件专管恢复那一刻的执行判定——手动提前
 * 恢复、到期自动恢复、系统迟到补恢复、取消已排未开始的暂停。
 * 铁律：恢复只顺延实际暂停天数、未用天数不存银行、同一暂停只
 * 顺延一次（幂等账必须传、未知拒绝）、自动恢复不得提前、系统
 * 迟到多冻的天数也顺延不让用户丢已付天数、恢复不产生也不取消
 * 自动续费同意（下次扣款日随顺延后到期日走）、数据只读保留恢复
 * 后才恢复写入、永不自动删除。账号冻结是独立叠加层：恢复会员
 * 本身照办，写入仍受冻结约束，不拿冻结卡住恢复。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + pause_check 状态/提醒
 * 口径防漂移）：不读 DOM、不联网、不存偏好、不碰支付、不发提醒、
 * 不删数据。只给判定，恢复落库与生效永远不在本件；恢复功能未开
 * 时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');
const { pauseState, pauseReminderSchedule } = require('./pause_check.js');

const DAY = 86400000;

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
function diffDays(a, b) { return Math.round((a - b) / DAY); }
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, venue: 'shop', charge: 0, ...extra };
}

/**
 * 恢复策略校验：自动恢复必须开、提前恢复收费恒拒、未用天数存
 * 银行恒拒、恢复删数据恒拒；传反判错不静默修正。宿主不传走默认。
 */
function validateResumePolicy(policy) {
  const p = policy || {};
  if (p.autoResume === false) return { ok: false, reason: 'auto_resume_required' };
  if (p.earlyResumeFee === true) return { ok: false, reason: 'early_resume_fee_forbidden' };
  if (p.bankUnusedDays === true) return { ok: false, reason: 'unused_days_not_banked' };
  if (p.deleteDataOnResume === true) return { ok: false, reason: 'never_auto_delete' };
  if (p.manualEarlyResume === false) {
    return { ok: false, reason: 'manual_early_resume_required' };
  }
  return { ok: true, autoResume: true, manualEarlyResume: true,
    earlyResumeFee: false, bankUnusedDays: false, deleteData: false };
}

/**
 * 恢复历史归一：必须传数组，未知拒绝——不许靠漏传历史让同一
 * 暂停二次顺延。每条 { pauseId, resumedAt, applied }；坏条目整单
 * 判错，不猜。返回已生效的 pauseId 集。
 */
function normalizeResumeHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'resume_history_unknown' };
  const applied = new Set();
  for (const h of history) {
    if (!h || typeof h.pauseId !== 'string' || h.pauseId.trim() === '' ||
        typeof h.applied !== 'boolean') {
      return { ok: false, reason: 'bad_resume_history' };
    }
    const at = parseDate(h.resumedAt);
    if (!at || at > today) return { ok: false, reason: 'bad_resume_history' };
    if (h.applied) {
      if (applied.has(h.pauseId)) return { ok: false, reason: 'bad_resume_history' };
      applied.add(h.pauseId);
    }
  }
  return { ok: true, applied };
}

/**
 * 恢复执行判定（只判定不落库）。
 * 入参 { accountId, tier, isAdmin?, expiresAt（顺延前原到期日）, today,
 *   pause: { pauseId, startedAt, scheduledResumeAt, resumedAt? } | null,
 *   trigger?: 'manual'|'auto'（默认 manual）, resumeHistory（必传数组）,
 *   autoRenewEnabled?, accountFrozen?, hasPendingTierChange?, policy? }
 * 返回 decision: resume_now（带顺延后到期日与幂等键）/
 * cancel_scheduled_pause（已排未开始，取消不顺延）/
 * wait（自动恢复未到点）/ stop（reason 明标，charge 恒 0）。
 */
function resumeDecision(input) {
  const o = input || {};
  tierIndex(o.tier); // 未知档抛错不猜
  const pol = validateResumePolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (o.isAdmin) return stop('admin_superset');
  if (o.tier === 'free') return stop('free_tier_not_pausable');
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  const trigger = o.trigger === undefined ? 'manual' : o.trigger;
  if (trigger !== 'manual' && trigger !== 'auto') return stop('bad_trigger');
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  if (!o.pause) return stop('not_paused');
  if (typeof o.pause.pauseId !== 'string' || o.pause.pauseId.trim() === '') {
    return stop('bad_pause_id');
  }
  const hist = normalizeResumeHistory(o.resumeHistory, today);
  if (!hist.ok) return stop(hist.reason);
  const st = pauseState(o);
  if (!st.ok) return stop(st.reason);
  if (st.phase === 'resumed' || hist.applied.has(o.pause.pauseId)) {
    // 已恢复/已顺延过：幂等停手，不二次顺延、不收费
    return stop('already_resumed', { duplicate: true,
      shiftedExpiry: st.shiftedExpiry || null });
  }
  const exp = parseDate(o.expiresAt);
  const started = parseDate(o.pause.startedAt);
  const scheduled = parseDate(o.pause.scheduledResumeAt);
  const common = {
    venue: 'shop', tier: o.tier, pauseId: o.pause.pauseId, trigger,
    charge: 0, price: null, autoRenewConsentUnchanged: true,
    idempotencyKey: `resume:${o.accountId}:${o.pause.pauseId}`,
    pendingChangeAfterResume: o.hasPendingTierChange === true,
  };
  if (st.phase === 'scheduled_pause') {
    if (trigger === 'auto') {
      return { decision: 'wait', ok: false, reason: 'pause_not_started',
        venue: 'shop', nextResumeDate: o.pause.scheduledResumeAt };
    }
    return { decision: 'cancel_scheduled_pause', ok: true, ...common,
      actualPauseDays: 0, unusedPauseDays: st.scheduledPauseDays,
      unusedBanked: false, shiftedExpiry: o.expiresAt,
      effectiveTier: o.tier, restoresWrite: false,
      dataAction: 'none' };
  }
  if (st.phase === 'paused' && trigger === 'auto') {
    return { decision: 'wait', ok: false, reason: 'not_due',
      venue: 'shop', nextResumeDate: o.pause.scheduledResumeAt,
      pauseDaysLeft: st.pauseDaysLeft };
  }
  // paused 手动提前恢复，或 resume_due（到期/迟到）手动或自动恢复：
  // 实际暂停天数 = 今天 - 开始日，迟到多冻的天数一并顺延不丢天数
  const actualDays = diffDays(today, started);
  const shiftedExpiry = iso(addDays(exp, actualDays));
  const systemDelayDays = Math.max(0, diffDays(today, scheduled));
  const frozen = o.accountFrozen === true;
  return { decision: 'resume_now', ok: true, ...common,
    resumedAt: o.today,
    actualPauseDays: actualDays,
    scheduledPauseDays: st.scheduledPauseDays,
    unusedPauseDays: Math.max(0, st.scheduledPauseDays - actualDays),
    unusedBanked: false,
    systemDelayDays, lateResume: systemDelayDays > 0,
    frozenRemainingDays: st.frozenRemainingDays,
    shiftedExpiry,
    daysLeftAfterResume: diffDays(parseDate(shiftedExpiry), today),
    effectiveTier: o.tier,
    restoresWrite: !frozen,
    writeBlockedByFreeze: frozen,
    dataAction: frozen ? 'readonly_keep' : 'none',
    nextChargeDate: o.autoRenewEnabled === true ? shiftedExpiry : null };
}

/** 恢复状态派生（给界面/巡检看，不产生动作）。 */
function resumeState(input) {
  const o = input || {};
  const st = pauseState(o);
  if (!st.ok) return { ok: false, reason: st.reason, state: null };
  if (st.phase === 'resume_due') {
    const today = parseDate(o.today);
    const scheduled = parseDate(o.pause.scheduledResumeAt);
    const delay = diffDays(today, scheduled);
    return { ok: true, state: delay > 0 ? 'late_resume_due' : 'resume_due',
      systemDelayDays: delay, venue: 'shop', ...st };
  }
  const state = st.phase === 'paused' ? 'paused'
    : st.phase === 'scheduled_pause' ? 'scheduled_pause'
    : st.phase === 'resumed' ? 'resumed' : st.phase;
  return { ok: true, state, venue: 'shop', ...st };
}

/**
 * 恢复意图双闸（fail-closed）：执行判定可恢复/可取消 + 恢复功能
 * 已开才出意图；功能默认未开拒 resume_not_open。只校验不落库、
 * 不收费、不改自动续费同意。
 */
function validateResumeIntent(input) {
  const o = input || {};
  const d = resumeDecision(o);
  if (d.decision === 'wait') {
    return { ok: false, reason: d.reason, venue: 'shop',
      nextResumeDate: d.nextResumeDate };
  }
  if (!d.ok) return { ok: false, reason: d.reason, venue: 'shop',
    duplicate: d.duplicate === true };
  if (o.resumeOpen !== true) return { ok: false, reason: 'resume_not_open', venue: 'shop' };
  return {
    ok: true,
    intent: Object.freeze({
      action: d.decision === 'resume_now' ? 'resume_membership'
        : 'cancel_scheduled_pause',
      venue: 'shop', tier: d.tier, pauseId: d.pauseId, trigger: d.trigger,
      resumedAt: d.resumedAt || null,
      actualPauseDays: d.actualPauseDays,
      unusedPauseDays: d.unusedPauseDays, unusedBanked: false,
      systemDelayDays: d.systemDelayDays || 0,
      shiftedExpiry: d.shiftedExpiry, charge: 0, price: null,
      autoRenewConsentUnchanged: true,
      nextChargeDate: d.nextChargeDate || null,
      idempotencyKey: d.idempotencyKey,
      dataAction: d.dataAction,
    }),
  };
}

/**
 * 恢复提醒点（宿主按此发提醒，本件不发送）：承 pause_check 口径，
 * 暂停开始 / 恢复前 / 预定恢复日。
 */
function resumeReminderSchedule(input) {
  return pauseReminderSchedule(input);
}

/**
 * 恢复面动作校验（fail-closed）：
 * resume_now/cancel_scheduled 走执行判定；write/renew 暂停中先恢复；
 * bank_unused/charge_on_resume/delete_data 恒拒。
 */
function validateResumeAction(input) {
  const o = input || {};
  if (o.action === 'delete_data') return { ok: false, reason: 'never_auto_delete' };
  if (o.action === 'bank_unused') return { ok: false, reason: 'unused_days_not_banked' };
  if (o.action === 'charge_on_resume') {
    return { ok: false, reason: 'early_resume_fee_forbidden', venue: 'shop' };
  }
  tierIndex(o.tier);
  if (o.action === 'resume_now' || o.action === 'cancel_scheduled') {
    const d = resumeDecision(o);
    return d.ok ? { ok: true, decision: d, venue: 'shop' }
      : { ok: false, reason: d.reason, decision: d.decision, venue: 'shop' };
  }
  const st = pauseState(o);
  if (!st.ok) return { ok: false, reason: st.reason };
  if (o.action === 'read' || o.action === 'export') return { ok: true, phase: st.phase };
  if (o.action === 'write') {
    return st.permissions.write
      ? { ok: true, phase: st.phase }
      : { ok: false, reason: 'paused_readonly', phase: st.phase, venue: 'shop' };
  }
  if (o.action === 'renew') {
    if (st.phase === 'paused' || st.phase === 'scheduled_pause') {
      return { ok: false, reason: 'resume_before_renew', phase: st.phase, venue: 'shop' };
    }
    if (st.phase === 'admin') return { ok: false, reason: 'admin_superset', phase: st.phase };
    return { ok: true, phase: st.phase, venue: 'shop' };
  }
  return { ok: false, reason: 'unknown_action', phase: st.phase };
}

module.exports = {
  validateResumePolicy,
  resumeDecision,
  resumeState,
  validateResumeIntent,
  resumeReminderSchedule,
  validateResumeAction,
};
