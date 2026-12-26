'use strict';
/**
 * freeze_check.js — 账号冻结闸（平台侧纯逻辑）
 *
 * 定版口径：商店=买会员，市场=虚拟世界购物/开店/广告；冻结恒不
 * 收费、price=null。与邻件分工：pause_check 管用户自愿暂停会员、
 * cancel_check 管取消、grace_check 管到期宽限——本件专管平台侧
 * 账号冻结本身（安全风险/支付争议/违规复核/合法调查）。冻结 ≠
 * 取消（会员关系保留）、冻结 ≠ 删账号删数据（数据只读保留
 * readonly_keep，永不自动删除）、冻结 ≠ 判定有罪（复核未定前
 * 不惩罚：已付剩余天数冻结顺延、自动续费暂停不扣款）。
 * 铁律：冻结须有明示原因类与复核期限（不许无限期）、须留申诉
 * 通道、通知用户（安全紧急可先冻后通知但须明标）、解冻恢复原
 * 状态、冻结期间只读可导出可申诉、写/购/续/转账一律停、管理员
 * 超集账号本件不冻（须更高权限另行裁定）。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表防漂移）：不读 DOM、不联网、
 * 不存偏好、不碰支付、不发通知、不删数据。只给判定，冻结落库与
 * 生效永远不在本件；冻结功能未开时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');

const DAY = 86400000;
const REASONS = Object.freeze(['security_risk', 'payment_dispute',
  'violation_review', 'legal_investigation']);
const DEFAULT_MAX_FREEZE_DAYS = 30;
const HARD_MAX_FREEZE_DAYS = 180;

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
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    dataAfter: 'readonly_keep', ...extra };
}

/**
 * 冻结策略校验：无限期冻结、冻结删数据、冻结期间收费/自动续费
 * 扣款、冻结吃已付天数、无申诉通道恒拒；单次复核期默认 30 天
 * （硬顶 180）全有界。传反判错不静默修正。
 */
function validateFreezePolicy(policy) {
  const p = policy || {};
  if (p.indefiniteFreeze === true) return { ok: false, reason: 'indefinite_freeze_forbidden' };
  if (p.deleteDataOnFreeze === true) return { ok: false, reason: 'never_auto_delete' };
  if (p.chargeDuringFreeze === true) return { ok: false, reason: 'no_charge_during_freeze' };
  if (p.consumePaidDays === true) return { ok: false, reason: 'paid_days_must_freeze' };
  if (p.appealChannel === false) return { ok: false, reason: 'appeal_channel_required' };
  const maxDays = p.maxFreezeDays === undefined
    ? DEFAULT_MAX_FREEZE_DAYS : p.maxFreezeDays;
  if (!Number.isInteger(maxDays) || maxDays < 1 || maxDays > HARD_MAX_FREEZE_DAYS) {
    return { ok: false, reason: 'bad_max_freeze_days' };
  }
  return { ok: true, maxFreezeDays: maxDays, indefiniteFreeze: false,
    deleteData: false, chargeDuringFreeze: false, consumePaidDays: false,
    appealChannel: true };
}

/**
 * 冻结历史归一：必须传数组，未知拒绝——不许靠漏传历史让同一
 * 冻结重复生效/绕过复核期。每条 { freezeId, frozenAt, applied }；
 * 坏条目整单判错。返回已生效 freezeId 集。
 */
function normalizeFreezeHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'freeze_history_unknown' };
  const applied = new Set();
  for (const h of history) {
    if (!h || typeof h.freezeId !== 'string' || h.freezeId.trim() === '' ||
        typeof h.applied !== 'boolean') {
      return { ok: false, reason: 'bad_freeze_history' };
    }
    const at = parseDate(h.frozenAt);
    if (!at || at > today) return { ok: false, reason: 'bad_freeze_history' };
    if (h.applied) {
      if (applied.has(h.freezeId)) return { ok: false, reason: 'bad_freeze_history' };
      applied.add(h.freezeId);
    }
  }
  return { ok: true, applied };
}

/**
 * 冻结判定（只判定不落库）。
 * 入参 { accountId, tier, isAdmin?, today, expiresAt?（付费档必填，
 *   免费档可空）, reason（REASONS 之一，须明示）, freezeDays?
 *   （复核期，默认取策略上限）, noticeSent? / urgentSecurity?
 *   （通知已发，或安全紧急先冻后通知须明标）, freezeHistory
 *   （必传数组）, existingFreeze?: { freezeId, frozenAt,
 *   reviewBy } | null, autoRenewEnabled?, policy? }
 * 返回 decision: freeze_now / already_frozen（幂等）/ stop。
 * 共同字段：charge 0、price null、dataAfter readonly_keep、
 * autoRenewDuringFreeze 恒 'paused_no_charge'、appeal 恒开放、
 * paidDaysFrozen 恒 true（解冻按实际冻结天数顺延到期日）。
 */
function freezeDecision(input) {
  const o = input || {};
  tierIndex(o.tier);
  const pol = validateFreezePolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (o.isAdmin) return stop('admin_superset_needs_higher_authority');
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  let exp = null;
  if (o.tier !== 'free') {
    exp = parseDate(o.expiresAt);
    if (!exp) return stop('bad_expires_at');
  } else if (o.expiresAt !== undefined && o.expiresAt !== null) {
    exp = parseDate(o.expiresAt);
    if (!exp) return stop('bad_expires_at');
  }
  const hist = normalizeFreezeHistory(o.freezeHistory, today);
  if (!hist.ok) return stop(hist.reason);
  if (o.existingFreeze) {
    const ef = o.existingFreeze;
    if (typeof ef.freezeId !== 'string' || ef.freezeId.trim() === '') {
      return stop('bad_freeze_id');
    }
    const frozenAt = parseDate(ef.frozenAt);
    const reviewBy = parseDate(ef.reviewBy);
    if (!frozenAt || !reviewBy || reviewBy < frozenAt) {
      return stop('bad_existing_freeze');
    }
    // 已冻结：幂等停手，不重复冻结、不叠加复核期
    return { decision: 'already_frozen', ok: true, duplicate: true,
      charge: 0, price: null, freezeId: ef.freezeId,
      frozenAt: ef.frozenAt, reviewBy: ef.reviewBy,
      reviewOverdue: reviewBy < today, dataAfter: 'readonly_keep',
      autoRenewDuringFreeze: 'paused_no_charge', appeal: 'open',
      paidDaysFrozen: true };
  }
  if (!REASONS.includes(o.reason)) return stop('bad_freeze_reason');
  const freezeDays = o.freezeDays === undefined ? pol.maxFreezeDays : o.freezeDays;
  if (!Number.isInteger(freezeDays) || freezeDays < 1 ||
      freezeDays > pol.maxFreezeDays) {
    return stop('bad_freeze_days');
  }
  const urgent = o.urgentSecurity === true;
  if (o.noticeSent !== true && !urgent) return stop('notice_required');
  if (urgent && o.reason !== 'security_risk') {
    return stop('urgent_only_for_security');
  }
  return { decision: 'freeze_now', ok: true, charge: 0, price: null,
    tier: o.tier, reason: o.reason, frozenAt: iso(today),
    reviewBy: iso(addDays(today, freezeDays)), freezeDays,
    notice: o.noticeSent === true ? 'sent' : 'urgent_after_freeze',
    remainingPaidDays: exp ? Math.max(0, diffDays(exp, today)) : null,
    paidDaysFrozen: true, autoRenewBefore: o.autoRenewEnabled === true,
    autoRenewDuringFreeze: 'paused_no_charge',
    dataAfter: 'readonly_keep', appeal: 'open',
    accessDuringFreeze: 'readonly_export_appeal',
    idempotencyKey: `freeze:${o.accountId}:${iso(today)}:${o.reason}` };
}

/**
 * 解冻判定：复核通过/原因消除即解冻，恢复原档；到期日按实际
 * 冻结天数顺延（已付天数不丢），自动续费同意不自动恢复（须
 * 重新明示，承 undo 口径）。未冻结判 stop；解冻历史必传数组
 * 防同一冻结二次顺延。
 * 入参 { accountId, tier, isAdmin?, today, expiresAt?,
 *   existingFreeze: { freezeId, frozenAt, reviewBy } | null,
 *   reviewOutcome: 'cleared'|'confirmed'（confirmed=违规成立，
 *   本件不判罚，转人工处置不自动解冻）, unfreezeHistory }
 */
function unfreezeDecision(input) {
  const o = input || {};
  tierIndex(o.tier);
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  if (!Array.isArray(o.unfreezeHistory)) {
    return stop('unfreeze_history_unknown');
  }
  const done = new Set();
  for (const h of o.unfreezeHistory) {
    if (!h || typeof h.freezeId !== 'string' || h.freezeId.trim() === '' ||
        typeof h.applied !== 'boolean' || !parseDate(h.unfrozenAt) ||
        parseDate(h.unfrozenAt) > today) {
      return stop('bad_unfreeze_history');
    }
    if (h.applied) {
      if (done.has(h.freezeId)) return stop('bad_unfreeze_history');
      done.add(h.freezeId);
    }
  }
  if (!o.existingFreeze) return stop('not_frozen');
  const ef = o.existingFreeze;
  if (typeof ef.freezeId !== 'string' || ef.freezeId.trim() === '') {
    return stop('bad_freeze_id');
  }
  const frozenAt = parseDate(ef.frozenAt);
  if (!frozenAt || frozenAt > today) return stop('bad_existing_freeze');
  if (done.has(ef.freezeId)) {
    return { decision: 'already_unfrozen', ok: true, duplicate: true,
      charge: 0, price: null, freezeId: ef.freezeId,
      dataAfter: 'readonly_keep' };
  }
  if (o.reviewOutcome === 'confirmed') {
    return stop('confirmed_needs_manual_disposition',
      { freezeId: ef.freezeId, appeal: 'open' });
  }
  if (o.reviewOutcome !== 'cleared') return stop('review_not_cleared');
  const frozenDays = diffDays(today, frozenAt);
  let expiresAtAfter = null;
  if (o.tier !== 'free') {
    const exp = parseDate(o.expiresAt);
    if (!exp) return stop('bad_expires_at');
    expiresAtAfter = iso(addDays(exp, frozenDays));
  }
  return { decision: 'unfreeze_now', ok: true, charge: 0, price: null,
    freezeId: ef.freezeId, frozenDays, effectiveTierAfter: o.tier,
    expiresAtAfter, dataAfter: 'writable_restored',
    autoRenewAfter: 'not_restored_without_consent',
    idempotencyKey: `unfreeze:${o.accountId}:${ef.freezeId}` };
}

/**
 * 冻结状态派生（给界面巡检）：admin/active/frozen/
 * review_overdue（超复核期未复核，明标须立即复核或解冻）。
 */
function freezeState(input) {
  const o = input || {};
  tierIndex(o.tier);
  if (o.isAdmin) return { ok: true, phase: 'admin', effectiveTier: o.tier };
  const today = parseDate(o.today);
  if (!today) return { ok: false, reason: 'bad_today' };
  if (!o.existingFreeze) {
    return { ok: true, phase: 'active', effectiveTier: o.tier,
      data: 'writable' };
  }
  const ef = o.existingFreeze;
  const frozenAt = parseDate(ef.frozenAt);
  const reviewBy = parseDate(ef.reviewBy);
  if (!frozenAt || !reviewBy) return { ok: false, reason: 'bad_existing_freeze' };
  const overdue = reviewBy < today;
  return { ok: true, phase: overdue ? 'review_overdue' : 'frozen',
    effectiveTier: o.tier, frozenAt: ef.frozenAt, reviewBy: ef.reviewBy,
    frozenDaysSoFar: Math.max(0, diffDays(today, frozenAt)),
    data: 'readonly_keep', access: 'readonly_export_appeal',
    autoRenew: 'paused_no_charge', appeal: 'open',
    note: overdue ? 'review_or_unfreeze_now' : null };
}

/**
 * 冻结意图双闸 fail-closed：判定过 + 冻结功能已开才出意图；
 * 只校验不落库。already_frozen 明标不冒充新冻结。
 */
function validateFreezeIntent(input) {
  const o = input || {};
  const d = freezeDecision(o);
  if (!d.ok) return { ok: false, reason: d.reason };
  if (d.decision === 'already_frozen') {
    return { ok: false, reason: 'already_frozen', duplicate: true,
      reviewBy: d.reviewBy };
  }
  if (o.freezeOpen !== true) return { ok: false, reason: 'freeze_not_open' };
  return { ok: true, decision: d.decision, reason: d.reason,
    frozenAt: d.frozenAt, reviewBy: d.reviewBy, charge: 0, price: null,
    dataAfter: 'readonly_keep', appeal: 'open',
    idempotencyKey: d.idempotencyKey };
}

/**
 * 冻结期动作闸：只读/导出/申诉/申请解冻放行；写/购/续/转账/
 * 扣款恒拒（venue 指商店也不放行，冻结优先）；delete_data 与
 * indefinite_freeze 任何阶段恒拒。未冻结时本闸不拦（走各功能
 * 自身判定）。
 */
function validateFreezeAction(input) {
  const o = input || {};
  const action = o.action;
  if (action === 'delete_data') return { ok: false, reason: 'never_auto_delete' };
  if (action === 'indefinite_freeze') {
    return { ok: false, reason: 'indefinite_freeze_forbidden' };
  }
  const st = freezeState(o);
  if (!st.ok) return { ok: false, reason: st.reason };
  const frozen = st.phase === 'frozen' || st.phase === 'review_overdue';
  if (!frozen) return { ok: true, action, note: 'not_frozen' };
  if (['read', 'export_data', 'appeal', 'request_unfreeze'].includes(action)) {
    return { ok: true, action, phase: st.phase };
  }
  if (['write', 'purchase', 'renew', 'transfer', 'charge'].includes(action)) {
    return { ok: false, reason: 'account_frozen', phase: st.phase,
      dataAfter: 'readonly_keep', appeal: 'open' };
  }
  return { ok: false, reason: 'bad_action' };
}

module.exports = {
  REASONS,
  validateFreezePolicy,
  freezeDecision,
  unfreezeDecision,
  freezeState,
  validateFreezeIntent,
  validateFreezeAction,
};
