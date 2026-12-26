'use strict';
/**
 * trial_check.js — 会员试用校验（商店大类纯逻辑）
 *
 * 定版口径：付费档可试用（默认 7 天，宿主可配、本件设上限防误配），
 * 试用期内享目标档权益（容量/图表数/深数据复用 tier_charts 档位表）；
 * 试用到期未转化回落免费档，超免费额数据只读保留、永不自动删除
 * （与 grace_check 同口径，数据主权在用户）。转化购买恒在商店，
 * 永不指市场。price=null 价格待定：试用不绑卡、不自动扣款、不自动
 * 续费转化；转化须用户主动去商店，且价格已定+支付已开才出意图，
 * 否则 fail-closed。管理员超集无试用概念；免费档不是试用目标。
 * 防薅：默认一账号只试一次（换档轮试也不行），宿主可改按档一次；
 * 试用历史未知（未传）一律拒绝，不许靠漏传历史重置资格；
 * 试用不可延长、不可重开。邮箱须已验证（一邮箱一账号）。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 报价口径）：
 * 不读 DOM、不联网、不存偏好、不碰支付、不删任何数据。
 */
const { PRICE, TIERS, tierById } = require('./tier_charts.js');
const { DURATIONS, quote } = require('./shop_logic.js');

const DAY = 86400000;
const DEFAULT_TRIAL_DAYS = 7;
const MAX_TRIAL_DAYS = 30; // 配置上限防误配超长试用，宿主可调小不可调大
const REPEAT_POLICIES = Object.freeze(['once_per_account', 'once_per_tier']);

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

/**
 * 试用策略校验：trialDays 整数 1..MAX_TRIAL_DAYS（缺省默认 7）；
 * repeatPolicy 只认 once_per_account（默认）/ once_per_tier；
 * autoConvert 恒拒——价格待定期间不许自动扣款转化冒充开通。
 */
function validateTrialPolicy(policy) {
  const p = policy || {};
  const days = p.trialDays === undefined ? DEFAULT_TRIAL_DAYS : p.trialDays;
  if (!Number.isInteger(days) || days < 1 || days > MAX_TRIAL_DAYS) {
    return { ok: false, reason: 'bad_trial_days', trialDays: null };
  }
  const repeat = p.repeatPolicy === undefined ? 'once_per_account' : p.repeatPolicy;
  if (!REPEAT_POLICIES.includes(repeat)) {
    return { ok: false, reason: 'bad_repeat_policy', trialDays: null };
  }
  if (p.autoConvert) {
    return { ok: false, reason: 'auto_convert_not_allowed', trialDays: null };
  }
  return { ok: true, trialDays: days, repeatPolicy: repeat,
    autoConvert: false, requirePaymentMethod: false, price: PRICE };
}

/** 试用起止：起始日算第 1 天，endsAt = 起始 + trialDays - 1（含当日）。 */
function trialWindow(startedAt, trialDays) {
  const start = parseDate(startedAt);
  if (!start) return null;
  return { startedAt, endsAt: iso(addDays(start, trialDays - 1)), trialDays };
}

/**
 * 开试意图校验（fail-closed）。只校验、不开通、不扣款。
 * 入参 { currentTier, targetTier, today, trialHistory, emailVerified,
 *        isAdmin?, trialDays?, repeatPolicy? }
 * trialHistory 必须传数组（历史未知拒绝）；元素 { tier, startedAt, endsAt? }。
 */
function validateTrialIntent(input) {
  const o = input || {};
  let cur, tgt;
  try {
    cur = tierIndex(o.currentTier);
    tgt = tierIndex(o.targetTier);
  } catch {
    return { ok: false, reason: 'unknown_tier' };
  }
  const pol = validateTrialPolicy(o);
  if (!pol.ok) return { ok: false, reason: pol.reason };
  if (o.isAdmin) return { ok: false, reason: 'admin_superset' };
  if (o.targetTier === 'free') return { ok: false, reason: 'free_tier_not_trialable' };
  if (cur >= tgt) return { ok: false, reason: 'already_current_or_higher', venue: 'shop' };
  if (o.emailVerified !== true) return { ok: false, reason: 'email_not_verified' };
  if (!parseDate(o.today)) return { ok: false, reason: 'bad_today' };
  if (!Array.isArray(o.trialHistory)) return { ok: false, reason: 'trial_history_unknown' };
  for (const h of o.trialHistory) {
    if (!h || !TIERS.some((t) => t.id === h.tier) || !parseDate(h.startedAt)) {
      return { ok: false, reason: 'bad_trial_history' };
    }
    if (h.endsAt !== undefined && !parseDate(h.endsAt)) {
      return { ok: false, reason: 'bad_trial_history' };
    }
    // 历史试用尚未结束（含 endsAt 当日）不许叠开
    if (h.endsAt && o.today <= h.endsAt && o.today >= h.startedAt) {
      return { ok: false, reason: 'trial_in_progress' };
    }
  }
  const used = pol.repeatPolicy === 'once_per_account'
    ? o.trialHistory.length > 0
    : o.trialHistory.some((h) => h.tier === o.targetTier);
  if (used) return { ok: false, reason: 'already_trialed', venue: 'shop' };
  const win = trialWindow(o.today, pol.trialDays);
  const tier = tierById(o.targetTier);
  return {
    ok: true,
    intent: Object.freeze({
      action: 'start_trial',
      venue: 'shop', // 试用与转化都在商店，永不去市场
      from: o.currentTier,
      to: o.targetTier,
      startedAt: win.startedAt,
      endsAt: win.endsAt,
      trialDays: pol.trialDays,
      charge: 0,
      autoConvert: false,
      price: PRICE,
      entitlements: Object.freeze({
        storage: tier.storage, chartCount: tier.chartCount, deepData: tier.deepData,
      }),
    }),
  };
}

/**
 * 试用状态判定。
 * 入参 { tier, startedAt, today, trialDays?, convertedAt?, cancelledAt?, isAdmin? }
 * phase: admin / not_started / active / converted / cancelled_fallback / expired_fallback
 * 有效档 effectiveTier：active/converted 为试用档，其余回落 free；
 * 回落数据面 dataAction=readonly_keep，永不 delete。
 */
function trialState(input) {
  const o = input || {};
  tierIndex(o.tier); // 未知档抛错不猜
  const pol = validateTrialPolicy(o);
  if (!pol.ok) return { ok: false, reason: pol.reason, phase: null };
  if (o.isAdmin) {
    return { ok: true, phase: 'admin', effectiveTier: o.tier,
      permissions: { read: true, write: true, exportData: true, convertVenue: null },
      dataAction: 'none', fallbackTier: null };
  }
  if (o.tier === 'free') return { ok: false, reason: 'free_tier_not_trialable', phase: null };
  const start = parseDate(o.startedAt), today = parseDate(o.today);
  if (!start) return { ok: false, reason: 'bad_started_at', phase: null };
  if (!today) return { ok: false, reason: 'bad_today', phase: null };
  const win = trialWindow(o.startedAt, pol.trialDays);
  const base = { ok: true, tier: o.tier, startedAt: o.startedAt, endsAt: win.endsAt,
    trialDays: pol.trialDays, convertVenue: 'shop', price: PRICE };
  const fallback = (phase, note) => ({ ...base, phase, effectiveTier: 'free',
    daysLeft: 0,
    permissions: { read: true, write: false, exportData: true, convertVenue: 'shop' },
    dataAction: 'readonly_keep', fallbackTier: 'free', note });
  if (o.convertedAt !== undefined) {
    if (!parseDate(o.convertedAt)) return { ok: false, reason: 'bad_converted_at', phase: null };
    if (o.today >= o.convertedAt) {
      return { ...base, phase: 'converted', effectiveTier: o.tier,
        convertedAt: o.convertedAt, daysLeft: 0,
        permissions: { read: true, write: true, exportData: true, convertVenue: 'shop' },
        dataAction: 'none', fallbackTier: null };
    }
  }
  if (o.cancelledAt !== undefined) {
    if (!parseDate(o.cancelledAt)) return { ok: false, reason: 'bad_cancelled_at', phase: null };
    if (o.today >= o.cancelledAt) {
      return fallback('cancelled_fallback', '已取消试用回落免费档；超额数据只读保留不自动删除');
    }
  }
  if (o.today < o.startedAt) {
    return { ...base, phase: 'not_started', effectiveTier: 'free',
      daysLeft: pol.trialDays,
      permissions: { read: true, write: true, exportData: true, convertVenue: 'shop' },
      dataAction: 'none', fallbackTier: 'free' };
  }
  if (o.today <= win.endsAt) {
    return { ...base, phase: 'active', effectiveTier: o.tier,
      daysLeft: Math.round((parseDate(win.endsAt) - today) / DAY),
      permissions: { read: true, write: true, exportData: true, convertVenue: 'shop' },
      dataAction: 'none', fallbackTier: 'free' };
  }
  return fallback('expired_fallback', '试用到期回落免费档；超额数据只读保留不自动删除，转化去商店');
}

/**
 * 试用提醒点（宿主按此发提醒，本件不发送）：
 * 试用首日 / 到期前 remindBeforeDays（默认 [3,1] 可配，须在试用期内）/
 * 最后一天 / 回落日。日期升序去重，venue 恒 shop。
 */
function trialReminderSchedule(input) {
  const o = input || {};
  const pol = validateTrialPolicy(o);
  if (!pol.ok) return { ok: false, reason: pol.reason, points: [] };
  const start = parseDate(o.startedAt);
  if (!start) return { ok: false, reason: 'bad_started_at', points: [] };
  const win = trialWindow(o.startedAt, pol.trialDays);
  const end = parseDate(win.endsAt);
  const before = Array.isArray(o.remindBeforeDays) ? o.remindBeforeDays : [3, 1];
  const points = [{ date: o.startedAt, kind: 'trial_start' }];
  for (const n of before) {
    if (Number.isInteger(n) && n > 0 && n < pol.trialDays) {
      points.push({ date: iso(addDays(end, -n)), kind: 'before_trial_end' });
    }
  }
  points.push({ date: win.endsAt, kind: 'trial_last_day' });
  points.push({ date: iso(addDays(end, 1)), kind: 'fallback_day' });
  const seen = new Set(), uniq = [];
  for (const p of points.sort((a, b) => a.date.localeCompare(b.date))) {
    const k = p.date + '|' + p.kind;
    if (!seen.has(k)) { seen.add(k); uniq.push(p); }
  }
  return { ok: true, points: uniq, venue: 'shop' };
}

/**
 * 试用转化校验（fail-closed）：用户主动去商店买试用档。
 * price=null 或支付未开永远不过——保留域闸，不是 bug。
 * 只出意图、不扣款、不开通；试用期内外都可转化（过期即普通购买）。
 */
function validateTrialConversion(input) {
  const o = input || {};
  try { tierIndex(o.tier); } catch { return { ok: false, reason: 'unknown_tier' }; }
  if (o.isAdmin) return { ok: false, reason: 'admin_superset' };
  if (o.tier === 'free') return { ok: false, reason: 'free_tier_not_purchasable' };
  if (!DURATIONS.some((d) => d.months === o.durationMonths)) {
    return { ok: false, reason: 'unknown_duration' };
  }
  const amount = quote(o.monthlyPrice === undefined ? PRICE : o.monthlyPrice, o.durationMonths);
  if (amount === null) return { ok: false, reason: 'price_pending', venue: 'shop' };
  if (!o.paymentOpen) return { ok: false, reason: 'payment_not_open', venue: 'shop' };
  return {
    ok: true,
    intent: Object.freeze({
      action: 'convert_trial', venue: 'shop', to: o.tier,
      durationMonths: o.durationMonths, amount,
    }),
  };
}

/**
 * 试用期动作校验（fail-closed）：
 * read/export/write 试用内放行；cancel 放行回落不删数据；
 * convert 恒指商店（价格/支付闸另走 validateTrialConversion）；
 * extend_trial / restart_trial 恒拒（防反复延长/重开冒充新试用）；
 * delete_data 任何阶段拒（须用户主动走删除流程）。
 */
function validateTrialAction(input) {
  const o = input || {};
  const st = trialState(o);
  if (!st.ok) return { ok: false, reason: st.reason };
  const action = o.action;
  if (action === 'delete_data') return { ok: false, reason: 'never_auto_delete', phase: st.phase };
  if (action === 'extend_trial') return { ok: false, reason: 'trial_not_extendable', phase: st.phase, venue: 'shop' };
  if (action === 'restart_trial') return { ok: false, reason: 'already_trialed', phase: st.phase, venue: 'shop' };
  if (action === 'read' || action === 'export') return { ok: true, phase: st.phase };
  if (action === 'write') {
    return st.permissions.write
      ? { ok: true, phase: st.phase }
      : { ok: false, reason: 'trial_fallback_readonly', phase: st.phase, venue: 'shop' };
  }
  if (action === 'cancel') {
    if (st.phase === 'admin') return { ok: false, reason: 'admin_superset', phase: st.phase };
    if (st.phase !== 'active' && st.phase !== 'not_started') {
      return { ok: false, reason: 'trial_not_active', phase: st.phase };
    }
    return { ok: true, phase: st.phase, fallbackTier: 'free', dataAction: 'readonly_keep' };
  }
  if (action === 'convert') {
    if (st.phase === 'admin') return { ok: false, reason: 'admin_superset', phase: st.phase };
    if (st.phase === 'converted') return { ok: false, reason: 'already_converted', phase: st.phase };
    return { ok: true, phase: st.phase, venue: 'shop' };
  }
  return { ok: false, reason: 'unknown_action', phase: st.phase };
}

module.exports = {
  DEFAULT_TRIAL_DAYS,
  MAX_TRIAL_DAYS,
  REPEAT_POLICIES,
  validateTrialPolicy,
  trialWindow,
  validateTrialIntent,
  trialState,
  trialReminderSchedule,
  validateTrialConversion,
  validateTrialAction,
};
