'use strict';
/**
 * undo_check.js — 会员已排期变更撤销闸（商店大类纯逻辑）
 *
 * 定版口径：商店=买会员，撤销恒在商店、永不指市场；price=null，
 * 撤销不收费。与邻件分工：cancel_check 管取消判定、pause/resume
 * 管暂停与恢复、renew/auto 管自动续费同意与扣款、refund_check
 * 管退钱——本件专管「已排期但未生效的会员变更」撤销本身
 * （排期取消 / 待生效降档 / 已排未开始的暂停）。
 * 铁律：生效前随时可撤销、生效后不可撤销（去商店重新购买/重新
 * 设置，不倒签）；撤销 ≠ 退款、撤销 ≠ 删数据（数据保留，永不
 * 自动删除）；撤销排期取消不自动恢复自动续费——恢复须用户明示
 * 重新同意且已有支付方式（只收布尔标记，凭证永不进本件）；
 * 撤销不延长已付期/试用期、不收撤销费、不强制挽留问卷。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表防漂移）：不读 DOM、不联网、
 * 不存偏好、不碰支付、不发通知、不删数据。只给判定，撤销落库
 * 永远不在本件；撤销功能未开时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');

const DAY = 86400000;
const UNDOABLE_KINDS = Object.freeze(['cancel', 'downgrade', 'scheduled_pause']);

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
function diffDays(a, b) { return Math.round((a - b) / DAY); }
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, venue: 'shop', charge: 0,
    price: null, refund: 'not_decided_here', ...extra };
}

/**
 * 撤销策略校验：撤销费、强制挽留、撤销删数据、生效后仍可撤销、
 * 无同意自动恢复自动续费恒拒。传反判错不静默修正。
 */
function validateUndoPolicy(policy) {
  const p = policy || {};
  if (p.undoFee === true) return { ok: false, reason: 'undo_fee_forbidden' };
  if (p.forcedRetention === true) return { ok: false, reason: 'forced_retention_forbidden' };
  if (p.deleteDataOnUndo === true) return { ok: false, reason: 'never_auto_delete' };
  if (p.undoAfterEffective === true) {
    return { ok: false, reason: 'undo_after_effective_forbidden' };
  }
  if (p.restoreAutoRenewWithoutConsent === true) {
    return { ok: false, reason: 'auto_renew_reconsent_required' };
  }
  if (p.extendPeriodOnUndo === true) {
    return { ok: false, reason: 'undo_must_not_extend_period' };
  }
  return { ok: true, undoFee: false, forcedRetention: false,
    deleteData: false, undoAfterEffective: false,
    restoreAutoRenewWithoutConsent: false, extendPeriodOnUndo: false };
}

/**
 * 撤销历史归一：必须传数组，未知拒绝——不许靠漏传历史让同一
 * 排期变更二次撤销。每条 { targetId, undoneAt, applied }；
 * 坏条目/未来时刻/同一 target 两条已生效整单判错。
 * 返回已生效撤销的 targetId 集。
 */
function normalizeUndoHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'undo_history_unknown' };
  const applied = new Set();
  for (const h of history) {
    if (!h || typeof h.targetId !== 'string' || h.targetId.trim() === '' ||
        typeof h.applied !== 'boolean') {
      return { ok: false, reason: 'bad_undo_history' };
    }
    const at = parseDate(h.undoneAt);
    if (!at || at > today) return { ok: false, reason: 'bad_undo_history' };
    if (h.applied) {
      if (applied.has(h.targetId)) return { ok: false, reason: 'bad_undo_history' };
      applied.add(h.targetId);
    }
  }
  return { ok: true, applied };
}

/**
 * 撤销判定（只判定不落库）。
 * 入参 { accountId, tier, isAdmin?, isTrial?, expiresAt, today,
 *   target: { kind: 'cancel'|'downgrade'|'scheduled_pause', id,
 *     effectiveAt, requestedAt?, applied? } | null,
 *   undoHistory（必传数组）,
 *   autoRenewReconsent?, hasPaymentMethod?（撤销排期取消时想同时
 *     恢复自动续费才用；缺一不恢复、不连带拒撤销本身）,
 *   accountFrozen?, policy? }
 * 返回 decision: undo_now（生效前撤销）/ already_undone（幂等）/
 * stop。共同字段：venue shop、charge 0、price null、
 * dataAfter readonly_keep 之外不删数据、refund not_decided_here、
 * expiresAtAfter 恒等于原到期日（撤销不延长已付期/试用期）。
 */
function undoDecision(input) {
  const o = input || {};
  tierIndex(o.tier);
  const pol = validateUndoPolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (o.isAdmin) return stop('admin_superset');
  if (o.tier === 'free') return stop('free_tier_nothing_to_undo');
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  const exp = parseDate(o.expiresAt);
  if (!exp) return stop('bad_expires_at');
  const hist = normalizeUndoHistory(o.undoHistory, today);
  if (!hist.ok) return stop(hist.reason);
  const t = o.target;
  if (!t) return stop('nothing_to_undo');
  if (!UNDOABLE_KINDS.includes(t.kind)) return stop('bad_target_kind');
  if (typeof t.id !== 'string' || t.id.trim() === '') return stop('bad_target_id');
  const effAt = parseDate(t.effectiveAt);
  if (!effAt) return stop('bad_effective_at');
  if (t.requestedAt !== undefined) {
    const reqAt = parseDate(t.requestedAt);
    if (!reqAt || reqAt > today || reqAt >= effAt) {
      return stop('bad_requested_at');
    }
  }
  if (hist.applied.has(t.id)) {
    // 已撤销：幂等停手，不二次撤销、不收费、不延长到期日
    return { decision: 'already_undone', ok: true, duplicate: true,
      venue: 'shop', charge: 0, price: null, targetKind: t.kind,
      targetId: t.id, effectiveAt: t.effectiveAt,
      expiresAtAfter: o.expiresAt, dataAfter: 'kept',
      refund: 'not_decided_here' };
  }
  if (t.applied === true || effAt <= today) {
    // 已生效不可撤销、不倒签；想恢复去商店重新购买/重新设置
    return stop('already_effective_rejoin_via_shop',
      { targetKind: t.kind, targetId: t.id, effectiveAt: t.effectiveAt });
  }
  if (exp <= today) return stop('already_expired_rejoin_via_shop');
  // 撤销排期取消不自动恢复自动续费：明示重新同意 + 已有支付方式
  // 两者齐才恢复；缺一撤销照常生效、自动续费保持关并明标原因。
  let autoRenewAfter = false;
  let autoRenewNote = null;
  if (t.kind === 'cancel') {
    if (o.autoRenewReconsent === true && o.hasPaymentMethod === true) {
      autoRenewAfter = true;
      autoRenewNote = 'restored_with_explicit_reconsent';
    } else if (o.autoRenewReconsent === true) {
      autoRenewNote = 'reconsent_without_payment_method_not_restored';
    } else {
      autoRenewNote = 'not_restored_without_reconsent';
    }
  }
  return { decision: 'undo_now', ok: true, venue: 'shop', charge: 0,
    price: null, tier: o.tier, isTrial: o.isTrial === true,
    targetKind: t.kind, targetId: t.id, effectiveAt: t.effectiveAt,
    daysUntilEffective: diffDays(effAt, today),
    expiresAtAfter: o.expiresAt,
    remainingPaidDays: diffDays(exp, today),
    autoRenewAfter, autoRenewNote, dataAfter: 'kept',
    refund: 'not_decided_here',
    accountFrozen: o.accountFrozen === true,
    idempotencyKey: `undo:${o.accountId}:${t.id}` };
}

/**
 * 撤销状态派生（给界面巡检）：admin/free/nothing_to_undo/
 * undoable/already_undone/already_effective。
 */
function undoState(input) {
  const o = input || {};
  tierIndex(o.tier);
  if (o.isAdmin) return { ok: true, phase: 'admin', undoable: false };
  if (o.tier === 'free') return { ok: true, phase: 'free', undoable: false };
  const today = parseDate(o.today);
  if (!today) return { ok: false, reason: 'bad_today' };
  const t = o.target;
  if (!t) return { ok: true, phase: 'nothing_to_undo', undoable: false };
  if (!UNDOABLE_KINDS.includes(t.kind)) return { ok: false, reason: 'bad_target_kind' };
  if (typeof t.id !== 'string' || t.id.trim() === '') {
    return { ok: false, reason: 'bad_target_id' };
  }
  const effAt = parseDate(t.effectiveAt);
  if (!effAt) return { ok: false, reason: 'bad_effective_at' };
  const hist = normalizeUndoHistory(o.undoHistory, today);
  if (!hist.ok) return { ok: false, reason: hist.reason };
  if (hist.applied.has(t.id)) {
    return { ok: true, phase: 'already_undone', undoable: false,
      targetKind: t.kind, targetId: t.id };
  }
  if (t.applied === true || effAt <= today) {
    return { ok: true, phase: 'already_effective', undoable: false,
      targetKind: t.kind, targetId: t.id, effectiveAt: t.effectiveAt,
      rejoin: 'shop' };
  }
  return { ok: true, phase: 'undoable', undoable: true,
    targetKind: t.kind, targetId: t.id, effectiveAt: t.effectiveAt,
    daysUntilEffective: diffDays(effAt, today) };
}

/**
 * 撤销意图双闸 fail-closed：判定过 + 撤销功能已开才出 shop
 * 意图；只校验不落库。already_undone 明标不冒充新撤销。
 */
function validateUndoIntent(input) {
  const o = input || {};
  const d = undoDecision(o);
  if (!d.ok) return { ok: false, reason: d.reason, venue: 'shop' };
  if (d.decision === 'already_undone') {
    return { ok: false, reason: 'already_undone', venue: 'shop',
      duplicate: true, targetId: d.targetId };
  }
  if (o.undoOpen !== true) return { ok: false, reason: 'undo_not_open', venue: 'shop' };
  return { ok: true, venue: 'shop', decision: d.decision,
    targetKind: d.targetKind, targetId: d.targetId, charge: 0,
    price: null, expiresAtAfter: d.expiresAtAfter,
    autoRenewAfter: d.autoRenewAfter, dataAfter: 'kept',
    refund: 'not_decided_here', idempotencyKey: d.idempotencyKey };
}

/**
 * 撤销相关动作闸：undo 生效前放行、生效后拒（去商店）；
 * delete_data / charge_undo_fee / force_retention /
 * restore_auto_renew_without_consent 任何阶段恒拒；
 * undo_refund / undo_payment 恒转 refund_check 不在本件决定。
 */
function validateUndoAction(input) {
  const o = input || {};
  const action = o.action;
  if (action === 'delete_data') return { ok: false, reason: 'never_auto_delete' };
  if (action === 'charge_undo_fee') return { ok: false, reason: 'undo_fee_forbidden' };
  if (action === 'force_retention') return { ok: false, reason: 'forced_retention_forbidden' };
  if (action === 'restore_auto_renew_without_consent') {
    return { ok: false, reason: 'auto_renew_reconsent_required', venue: 'shop' };
  }
  if (action === 'undo_refund' || action === 'undo_payment') {
    return { ok: false, reason: 'refund_decided_elsewhere', venue: 'shop' };
  }
  if (action === 'undo') {
    const st = undoState(o);
    if (!st.ok) return { ok: false, reason: st.reason };
    if (st.phase === 'undoable') {
      return { ok: true, action, venue: 'shop', charge: 0,
        note: 'auto_renew_not_restored_without_consent' };
    }
    if (st.phase === 'already_effective') {
      return { ok: false, reason: 'already_effective_rejoin_via_shop', venue: 'shop' };
    }
    if (st.phase === 'already_undone') {
      return { ok: false, reason: 'already_undone', venue: 'shop', duplicate: true };
    }
    return { ok: false, reason: 'nothing_to_undo' };
  }
  return { ok: false, reason: 'bad_action' };
}

module.exports = {
  UNDOABLE_KINDS,
  validateUndoPolicy,
  undoDecision,
  undoState,
  validateUndoIntent,
  validateUndoAction,
};
