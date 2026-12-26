'use strict';
/**
 * cancel_check.js — 会员取消闸（商店大类纯逻辑）
 *
 * 定版口径：商店=买会员，取消恒在商店、永不指市场；price=null，
 * 取消不收费。与邻件分工：refund_check 管退钱、pause_check 管暂停、
 * renew/auto 管关自动续费——本件专管取消会员本身。取消 ≠ 关自动
 * 续费（只关续费会员照用到期）、取消 ≠ 删账号删数据（数据只读
 * 保留 readonly_keep，永不自动删除）、取消 ≠ 退款（退不退钱走
 * refund_check 独立判定，本件 refund 恒 not_decided_here）。
 * 铁律：随时可取消、不收取消费、不强制挽留问卷/电话挽留（暗黑
 * 模式恒拒）、默认到期生效用到已付期末、立即生效须明示且不自动
 * 退已付期、取消后自动续费必须同关防再扣款、已取消可撤销（生效
 * 前）、生效后回落免费档数据只读保留、可重新购买不惩罚。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表防漂移）：不读 DOM、不联网、
 * 不存偏好、不碰支付、不发通知、不删数据。只给判定，取消落库与
 * 生效永远不在本件；取消功能未开时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');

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
function diffDays(a, b) { return Math.round((a - b) / DAY); }
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, venue: 'shop', charge: 0,
    price: null, refund: 'not_decided_here', ...extra };
}

/**
 * 取消策略校验：取消费、强制挽留、取消删数据、取消后仍自动续费
 * 恒拒；默认到期生效、生效前可撤销必须开。传反判错不静默修正。
 */
function validateCancelPolicy(policy) {
  const p = policy || {};
  if (p.cancelFee === true) return { ok: false, reason: 'cancel_fee_forbidden' };
  if (p.forcedRetention === true) return { ok: false, reason: 'forced_retention_forbidden' };
  if (p.deleteDataOnCancel === true) return { ok: false, reason: 'never_auto_delete' };
  if (p.keepAutoRenewAfterCancel === true) {
    return { ok: false, reason: 'auto_renew_must_stop_on_cancel' };
  }
  if (p.defaultEffective === 'immediate') {
    return { ok: false, reason: 'default_must_be_end_of_period' };
  }
  if (p.undoBeforeEffective === false) {
    return { ok: false, reason: 'undo_before_effective_required' };
  }
  return { ok: true, cancelFee: false, forcedRetention: false,
    deleteData: false, defaultEffective: 'end_of_period',
    undoBeforeEffective: true };
}

/**
 * 取消历史归一：必须传数组，未知拒绝——不许靠漏传历史让同一
 * 周期重复取消/重复生效。每条 { cancelId, requestedAt, applied }；
 * 坏条目整单判错。返回已生效 cancelId 集。
 */
function normalizeCancelHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'cancel_history_unknown' };
  const applied = new Set();
  for (const h of history) {
    if (!h || typeof h.cancelId !== 'string' || h.cancelId.trim() === '' ||
        typeof h.applied !== 'boolean') {
      return { ok: false, reason: 'bad_cancel_history' };
    }
    const at = parseDate(h.requestedAt);
    if (!at || at > today) return { ok: false, reason: 'bad_cancel_history' };
    if (h.applied) {
      if (applied.has(h.cancelId)) return { ok: false, reason: 'bad_cancel_history' };
      applied.add(h.cancelId);
    }
  }
  return { ok: true, applied };
}

/**
 * 取消资格与生效判定（只判定不落库）。
 * 入参 { accountId, tier, isAdmin?, isTrial?, expiresAt, today,
 *   effective?: 'end_of_period'|'immediate'（默认到期生效，立即须
 *   明示）, confirmed?: boolean（须明示确认，防误触；确认只有一
 *   步、不许叠挽留页）, cancelHistory（必传数组）,
 *   existingCancel?: { cancelId, effectiveAt, applied? } | null,
 *   autoRenewEnabled?, accountFrozen?, hasPendingTierChange?, policy? }
 * 返回 decision: cancel_scheduled（到期生效，带生效日与剩余天数）/
 * cancel_now（立即生效）/ already_cancelled（幂等）/ stop。
 * 共同字段：venue shop、charge 0、price null、autoRenewAfter 恒
 * false、dataAfter readonly_keep、refund not_decided_here。
 */
function cancelDecision(input) {
  const o = input || {};
  tierIndex(o.tier);
  const pol = validateCancelPolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (o.isAdmin) return stop('admin_superset');
  if (o.tier === 'free') return stop('free_tier_nothing_to_cancel');
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  const exp = parseDate(o.expiresAt);
  if (!exp) return stop('bad_expires_at');
  const hist = normalizeCancelHistory(o.cancelHistory, today);
  if (!hist.ok) return stop(hist.reason);
  if (o.existingCancel) {
    const ec = o.existingCancel;
    if (typeof ec.cancelId !== 'string' || ec.cancelId.trim() === '') {
      return stop('bad_cancel_id');
    }
    const effAt = parseDate(ec.effectiveAt);
    if (!effAt) return stop('bad_effective_at');
    // 已有取消：幂等停手，不重复排期、不收费；生效前可撤销另走动作闸
    return { decision: 'already_cancelled', ok: true, duplicate: true,
      venue: 'shop', charge: 0, price: null, cancelId: ec.cancelId,
      effectiveAt: ec.effectiveAt, effective: effAt <= today,
      undoable: effAt > today, autoRenewAfter: false,
      dataAfter: 'readonly_keep', refund: 'not_decided_here' };
  }
  if (o.confirmed !== true) return stop('confirmation_required');
  const effective = o.effective === undefined ? 'end_of_period' : o.effective;
  if (effective !== 'end_of_period' && effective !== 'immediate') {
    return stop('bad_effective');
  }
  const expired = exp <= today;
  const base = { ok: true, venue: 'shop', charge: 0, price: null,
    tier: o.tier, isTrial: o.isTrial === true,
    autoRenewBefore: o.autoRenewEnabled === true, autoRenewAfter: false,
    dataAfter: 'readonly_keep', refund: 'not_decided_here',
    pendingTierChangeAfter: o.hasPendingTierChange === true
      ? 'dropped_on_cancel' : null,
    accountFrozen: o.accountFrozen === true,
    idempotencyKey: `cancel:${o.accountId}:${o.expiresAt}` };
  if (effective === 'immediate' || expired) {
    // 立即生效/已到期：回落免费档，数据只读保留；已付剩余不自动退
    return { ...base, decision: 'cancel_now', effectiveAt: iso(today),
      remainingPaidDays: Math.max(0, diffDays(exp, today)),
      effectiveTierAfter: 'free', undoable: false,
      note: expired ? 'already_expired' : 'immediate_no_auto_refund' };
  }
  return { ...base, decision: 'cancel_scheduled', effectiveAt: o.expiresAt,
    remainingPaidDays: diffDays(exp, today),
    effectiveTierAfter: o.tier, undoable: true,
    note: 'usable_until_expiry' };
}

/**
 * 取消状态派生（给界面巡检）：admin/free/active/cancel_scheduled/
 * cancelled。入参同 cancelDecision 的 existingCancel/today/expiresAt。
 */
function cancelState(input) {
  const o = input || {};
  tierIndex(o.tier);
  if (o.isAdmin) return { ok: true, phase: 'admin', effectiveTier: o.tier };
  if (o.tier === 'free') return { ok: true, phase: 'free', effectiveTier: 'free' };
  const today = parseDate(o.today);
  if (!today) return { ok: false, reason: 'bad_today' };
  if (o.existingCancel) {
    const effAt = parseDate(o.existingCancel.effectiveAt);
    if (!effAt) return { ok: false, reason: 'bad_effective_at' };
    if (effAt > today) {
      return { ok: true, phase: 'cancel_scheduled', effectiveTier: o.tier,
        effectiveAt: o.existingCancel.effectiveAt, undoable: true,
        autoRenew: false, data: 'writable_until_expiry' };
    }
    return { ok: true, phase: 'cancelled', effectiveTier: 'free',
      effectiveAt: o.existingCancel.effectiveAt, undoable: false,
      autoRenew: false, data: 'readonly_keep', rejoin: 'shop' };
  }
  const exp = parseDate(o.expiresAt);
  if (!exp) return { ok: false, reason: 'bad_expires_at' };
  if (exp <= today) {
    return { ok: true, phase: 'cancelled', effectiveTier: 'free',
      effectiveAt: o.expiresAt, undoable: false, autoRenew: false,
      data: 'readonly_keep', rejoin: 'shop', note: 'expired' };
  }
  return { ok: true, phase: 'active', effectiveTier: o.tier,
    expiresAt: o.expiresAt, remainingPaidDays: diffDays(exp, today) };
}

/**
 * 取消意图双闸 fail-closed：资格判定过 + 取消功能已开才出 shop
 * 意图；只校验不落库。already_cancelled 明标不冒充新取消。
 */
function validateCancelIntent(input) {
  const o = input || {};
  const d = cancelDecision(o);
  if (!d.ok) return { ok: false, reason: d.reason, venue: 'shop' };
  if (d.decision === 'already_cancelled') {
    return { ok: false, reason: 'already_cancelled', venue: 'shop',
      duplicate: true, effectiveAt: d.effectiveAt };
  }
  if (o.cancelOpen !== true) return { ok: false, reason: 'cancel_not_open', venue: 'shop' };
  return { ok: true, venue: 'shop', decision: d.decision,
    effectiveAt: d.effectiveAt, charge: 0, price: null,
    autoRenewAfter: false, dataAfter: 'readonly_keep',
    refund: 'not_decided_here', idempotencyKey: d.idempotencyKey };
}

/**
 * 取消相关动作闸：undo_cancel 生效前随时放行、生效后拒（去商店
 * 重新购买）；delete_data / charge_cancel_fee / force_retention
 * 任何阶段恒拒；refund 恒转 refund_check 不在本件决定。
 */
function validateCancelAction(input) {
  const o = input || {};
  const action = o.action;
  if (action === 'delete_data') return { ok: false, reason: 'never_auto_delete' };
  if (action === 'charge_cancel_fee') return { ok: false, reason: 'cancel_fee_forbidden' };
  if (action === 'force_retention') return { ok: false, reason: 'forced_retention_forbidden' };
  if (action === 'refund') {
    return { ok: false, reason: 'refund_decided_elsewhere', venue: 'shop' };
  }
  if (action === 'undo_cancel') {
    const st = cancelState(o);
    if (!st.ok) return { ok: false, reason: st.reason };
    if (st.phase === 'cancel_scheduled') {
      return { ok: true, action, venue: 'shop', charge: 0,
        note: 'auto_renew_not_restored_without_consent' };
    }
    if (st.phase === 'cancelled') {
      return { ok: false, reason: 'already_effective_rejoin_via_shop', venue: 'shop' };
    }
    return { ok: false, reason: 'nothing_to_undo' };
  }
  if (action === 'rejoin') {
    const st = cancelState(o);
    if (!st.ok) return { ok: false, reason: st.reason };
    if (st.phase === 'cancelled') return { ok: true, action, venue: 'shop' };
    return { ok: false, reason: 'still_member' };
  }
  return { ok: false, reason: 'bad_action' };
}

module.exports = {
  validateCancelPolicy,
  cancelDecision,
  cancelState,
  validateCancelIntent,
  validateCancelAction,
};
