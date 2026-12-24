'use strict';
/**
 * outcome_check.js — 裁定执行闸（申诉/复核裁定后的落地执行纯逻辑）
 *
 * 定版口径：商店=买会员，市场=虚拟世界购物/开店/广告；裁定执行恒
 * 免费、price=null，执行不去商店也不去市场。与邻件分工：
 * appeal_check 管用户申诉裁定、review_check 管平台复核裁定、
 * freeze_check 管冻结/解冻本身、refund_check 管退钱——本件专管
 * 裁定出来之后怎么落地：通知没通知、执行没执行、已付天数补没补、
 * 同一裁定有没有被重复执行。执行 ≠ 直接解冻（有利裁定转
 * freeze_check 解冻判定）、执行 ≠ 直接退款（转 refund_check
 * 独立判定）、执行 ≠ 自动判罚（不利裁定转人工处置，本件不落罚）、
 * 执行 ≠ 删记录（裁定与执行记录留痕，数据 readonly_keep 永不
 * 自动删除）。
 * 铁律：裁定必须真人作出、执行前必须通知用户（不许悄悄执行）、
 * 有利/部分有利裁定冻结天数全额顺延已付期（平台耽误不吃用户
 * 天数）、不利裁定须给真理由且申诉权保留、同一案件同一裁定只
 * 执行一次（重复执行幂等、异裁定冲突停手）、执行超期明标升级
 * 但不因平台拖延改判用户输。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表防漂移）：不读 DOM、不联网、
 * 不存偏好、不碰支付、不发通知、不删数据。只给判定，执行落库、
 * 解冻/退款/处置生效永远不在本件；执行功能未开时意图一律
 * fail-closed。
 */
const { TIERS } = require('./tier_charts.js');

const DAY = 86400000;
const SOURCES = Object.freeze(['appeal', 'review']);
const OUTCOMES = Object.freeze(
  ['overturned', 'cleared', 'partial', 'upheld', 'confirmed']);
const FAVORABLE = Object.freeze(['overturned', 'cleared']);
const ADVERSE = Object.freeze(['upheld', 'confirmed']);
const DEFAULT_EXECUTE_WITHIN_DAYS = 3;
const HARD_EXECUTE_WITHIN_DAYS = 14;
const HARD_FROZEN_DAYS = 180;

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
function categoryOf(outcome) {
  if (FAVORABLE.includes(outcome)) return 'favorable';
  if (outcome === 'partial') return 'partial';
  return 'adverse';
}

/**
 * 执行策略校验：执行收费、悄悄执行不通知、执行删记录、自动判罚、
 * 要求放弃申诉权、执行吃已付天数恒拒；执行期限默认 3 天
 * （硬顶 14）有界。传反判错不静默修正。
 */
function validateOutcomePolicy(policy) {
  const p = policy || {};
  if (p.executionFee === true) return { ok: false, reason: 'execution_must_be_free' };
  if (p.silentExecution === true) return { ok: false, reason: 'notice_required' };
  if (p.deleteRecordOnExecution === true) {
    return { ok: false, reason: 'never_auto_delete' };
  }
  if (p.autoSanction === true) return { ok: false, reason: 'no_auto_sanction' };
  if (p.waiveAppealRight === true) {
    return { ok: false, reason: 'appeal_right_cannot_be_waived' };
  }
  if (p.consumePaidDays === true) {
    return { ok: false, reason: 'paid_days_must_be_restored' };
  }
  const within = p.executeWithinDays === undefined
    ? DEFAULT_EXECUTE_WITHIN_DAYS : p.executeWithinDays;
  if (!Number.isInteger(within) || within < 1 ||
      within > HARD_EXECUTE_WITHIN_DAYS) {
    return { ok: false, reason: 'bad_execute_within_days' };
  }
  return { ok: true, executeWithinDays: within, executionFee: false,
    noticeRequired: true, humanDecisionRequired: true };
}

/**
 * 执行历史归一：必须传数组，未知拒绝——不许靠漏传历史让同一
 * 裁定重复执行（重复顺延天数/重复处置）。每条 { executionId,
 * caseId, outcome, executedAt }；坏条目整单判错。返回同案已执行
 * 记录（同案至多一条，两条即坏历史）。
 */
function normalizeExecutionHistory(history, today, caseId) {
  if (!Array.isArray(history)) {
    return { ok: false, reason: 'execution_history_unknown' };
  }
  const seen = new Set();
  let executed = null;
  for (const h of history) {
    if (!h || typeof h.executionId !== 'string' ||
        h.executionId.trim() === '' ||
        typeof h.caseId !== 'string' || h.caseId.trim() === '' ||
        !OUTCOMES.includes(h.outcome)) {
      return { ok: false, reason: 'bad_execution_history' };
    }
    const at = parseDate(h.executedAt);
    if (!at || at > today) return { ok: false, reason: 'bad_execution_history' };
    if (seen.has(h.executionId)) {
      return { ok: false, reason: 'bad_execution_history' };
    }
    seen.add(h.executionId);
    if (h.caseId !== caseId) continue;
    if (executed) return { ok: false, reason: 'bad_execution_history' };
    executed = h;
  }
  return { ok: true, executed };
}

/**
 * 裁定执行判定（只判定不落库、不直接解冻/退款/判罚）。
 * 入参 { accountId, tier, today, caseId, source: 'appeal'|'review',
 *   outcome（OUTCOMES 之一，须与来源对版：appeal 只许
 *   overturned/partial/upheld，review 只许 cleared/partial/
 *   confirmed）, decidedAt, decidedByHuman（须 true）,
 *   reason?（partial/不利必填真理由）, noticeSent（须 true，
 *   执行前已通知用户）, frozenDays?（冻结天数，有利/部分有利
 *   全额顺延，默认 0，硬顶 180）, paidExpiresAt?（给了则算
 *   顺延后到期日）, executionHistory（必传数组）, policy? }
 * 返回 decision: execute_now / already_executed（幂等）/ stop。
 * 异裁定已执行判 outcome_conflict 停手升级，不覆盖旧执行。
 */
function outcomeDecision(input) {
  const o = input || {};
  tierIndex(o.tier);
  const pol = validateOutcomePolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  if (typeof o.caseId !== 'string' || o.caseId.trim() === '') {
    return stop('bad_case_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  if (!SOURCES.includes(o.source)) return stop('bad_source');
  if (!OUTCOMES.includes(o.outcome)) return stop('bad_outcome');
  const sourceOutcomes = o.source === 'appeal'
    ? ['overturned', 'partial', 'upheld']
    : ['cleared', 'partial', 'confirmed'];
  if (!sourceOutcomes.includes(o.outcome)) {
    return stop('outcome_source_mismatch');
  }
  const decidedAt = parseDate(o.decidedAt);
  if (!decidedAt || decidedAt > today) return stop('bad_decided_at');
  const hist = normalizeExecutionHistory(o.executionHistory, today, o.caseId);
  if (!hist.ok) return stop(hist.reason);
  if (hist.executed) {
    if (hist.executed.outcome !== o.outcome) {
      return stop('outcome_conflict',
        { executedOutcome: hist.executed.outcome,
          escalation: 'serious_dispute_to_helmsman' });
    }
    return { decision: 'already_executed', ok: true, duplicate: true,
      charge: 0, price: null, executionId: hist.executed.executionId,
      caseId: o.caseId, outcome: o.outcome,
      executedAt: hist.executed.executedAt, dataAfter: 'readonly_keep' };
  }
  if (o.decidedByHuman !== true) {
    return stop('human_final_decision_required');
  }
  const category = categoryOf(o.outcome);
  if (category !== 'favorable' &&
      (typeof o.reason !== 'string' || o.reason.trim().length < 4)) {
    return stop('reason_required');
  }
  if (o.noticeSent !== true) return stop('notice_required');
  const frozenDays = o.frozenDays === undefined ? 0 : o.frozenDays;
  if (!Number.isInteger(frozenDays) || frozenDays < 0 ||
      frozenDays > HARD_FROZEN_DAYS) {
    return stop('bad_frozen_days');
  }
  let expiresAtAfter = null;
  if (o.paidExpiresAt !== undefined && o.paidExpiresAt !== null) {
    const exp = parseDate(o.paidExpiresAt);
    if (!exp) return stop('bad_paid_expires_at');
    expiresAtAfter = iso(addDays(exp,
      category === 'adverse' ? 0 : frozenDays));
  }
  const executeBy = addDays(decidedAt, pol.executeWithinDays);
  const overdue = today > executeBy;
  const base = { decision: 'execute_now', ok: true, charge: 0,
    price: null, tier: o.tier, caseId: o.caseId, source: o.source,
    outcome: o.outcome, category, decidedAt: iso(decidedAt),
    executeBy: iso(executeBy), executionOverdue: overdue,
    escalation: overdue ? 'execute_now_overdue' : null,
    noticeSent: true, recordKept: true, dataAfter: 'readonly_keep',
    appealRightPreserved: true,
    idempotencyKey: `outcome:${o.accountId}:${o.caseId}:${o.outcome}` };
  if (category === 'favorable') {
    return { ...base, dispositionAfter: 'to_be_lifted',
      unfreezeReferral: 'freeze_check', refundReferral: 'refund_check',
      sanctionReferral: null, paidDaysExtensionDays: frozenDays,
      paidDaysEaten: false, expiresAtAfter };
  }
  if (category === 'partial') {
    return { ...base, dispositionAfter: 'to_be_adjusted',
      unfreezeReferral: 'freeze_check', refundReferral: 'refund_check',
      sanctionReferral: null, paidDaysExtensionDays: frozenDays,
      paidDaysEaten: false, expiresAtAfter, reason: o.reason.trim() };
  }
  return { ...base, dispositionAfter: 'stands',
    unfreezeReferral: null, refundReferral: null,
    sanctionReferral: 'human_disposition',
    paidDaysExtensionDays: 0, paidDaysEaten: false, expiresAtAfter,
    reason: o.reason.trim(),
    reopenWithNewEvidence: o.source === 'appeal',
    appealOpen: o.source === 'review' };
}

/**
 * 执行状态派生（给界面巡检）：none（无裁定）/pending_execution/
 * overdue_execution（超执行期未执行，明标立即执行）/executed。
 * 入参 { tier, today, caseId, decidedAt?（无则 none）,
 *   executionHistory, policy? }
 */
function outcomeState(input) {
  const o = input || {};
  tierIndex(o.tier);
  const today = parseDate(o.today);
  if (!today) return { ok: false, reason: 'bad_today' };
  if (typeof o.caseId !== 'string' || o.caseId.trim() === '') {
    return { ok: false, reason: 'bad_case_id' };
  }
  const hist = normalizeExecutionHistory(o.executionHistory, today, o.caseId);
  if (!hist.ok) return { ok: false, reason: hist.reason };
  if (hist.executed) {
    return { ok: true, phase: 'executed',
      executionId: hist.executed.executionId,
      outcome: hist.executed.outcome,
      executedAt: hist.executed.executedAt };
  }
  if (o.decidedAt === undefined || o.decidedAt === null) {
    return { ok: true, phase: 'none' };
  }
  const decidedAt = parseDate(o.decidedAt);
  if (!decidedAt || decidedAt > today) {
    return { ok: false, reason: 'bad_decided_at' };
  }
  const pol = validateOutcomePolicy(o.policy);
  if (!pol.ok) return { ok: false, reason: pol.reason };
  const executeBy = addDays(decidedAt, pol.executeWithinDays);
  const overdue = today > executeBy;
  return { ok: true,
    phase: overdue ? 'overdue_execution' : 'pending_execution',
    decidedAt: iso(decidedAt), executeBy: iso(executeBy),
    daysWaiting: diffDays(today, decidedAt),
    note: overdue ? 'execute_now' : null };
}

/**
 * 执行意图双闸 fail-closed：判定过 + 执行功能已开才出意图；
 * 只校验不落库。already_executed 明标不冒充新执行。
 */
function validateOutcomeIntent(input) {
  const o = input || {};
  const d = outcomeDecision(o);
  if (!d.ok) return { ok: false, reason: d.reason };
  if (d.decision === 'already_executed') {
    return { ok: false, reason: 'already_executed', duplicate: true,
      executionId: d.executionId };
  }
  if (o.outcomeOpen !== true) return { ok: false, reason: 'outcome_not_open' };
  return { ok: true, decision: d.decision, caseId: d.caseId,
    outcome: d.outcome, category: d.category, executeBy: d.executeBy,
    paidDaysExtensionDays: d.paidDaysExtensionDays,
    charge: 0, price: null, dataAfter: 'readonly_keep',
    idempotencyKey: d.idempotencyKey };
}

/**
 * 执行动作闸：执行裁定/通知用户/查进度放行；收费、悄悄执行、
 * 删记录、自动判罚、放弃申诉权、吃已付天数任何阶段恒拒；
 * 直接解冻/直接退款不在本件，恒转邻件判定不冒充已生效。
 */
function validateOutcomeAction(input) {
  const o = input || {};
  const action = o.action;
  if (action === 'charge_execution_fee') {
    return { ok: false, reason: 'execution_must_be_free' };
  }
  if (action === 'execute_silently') {
    return { ok: false, reason: 'notice_required' };
  }
  if (action === 'delete_record' || action === 'delete_data') {
    return { ok: false, reason: 'never_auto_delete' };
  }
  if (action === 'auto_sanction') return { ok: false, reason: 'no_auto_sanction' };
  if (action === 'waive_appeal_right') {
    return { ok: false, reason: 'appeal_right_cannot_be_waived' };
  }
  if (action === 'consume_paid_days') {
    return { ok: false, reason: 'paid_days_must_be_restored' };
  }
  if (action === 'direct_unfreeze') {
    return { ok: false, reason: 'refer_freeze_check' };
  }
  if (action === 'direct_refund') {
    return { ok: false, reason: 'refer_refund_check' };
  }
  if (['execute_outcome', 'notify_user', 'check_progress'].includes(action)) {
    return { ok: true, action };
  }
  return { ok: false, reason: 'bad_action' };
}

module.exports = {
  SOURCES,
  OUTCOMES,
  validateOutcomePolicy,
  outcomeDecision,
  outcomeState,
  validateOutcomeIntent,
  validateOutcomeAction,
};
