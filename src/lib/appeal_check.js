'use strict';
/**
 * appeal_check.js — 申诉闸（冻结/违规处置后的申诉纯逻辑）
 *
 * 定版口径：商店=买会员，市场=虚拟世界购物/开店/广告；申诉恒
 * 免费、price=null，申诉不去商店也不去市场。与邻件分工：
 * freeze_check 管平台冻结/解冻本身（冻结期申诉恒开放）、
 * refund_check 管退钱——本件专管申诉本身：能不能提、提了谁审、
 * 审完怎么落。申诉 ≠ 自动解冻（推翻后转 freeze_check 解冻判定）、
 * 申诉 ≠ 退款（转 refund_check 独立判定）、申诉 ≠ 删记录
 * （处置与申诉记录留痕，数据 readonly_keep 永不自动删除）。
 * 铁律：申诉免费不设门槛费、不许要求放弃申诉权、初核可由大脑
 * 备材料但终裁必须真人（严重争议升级掌舵人）、同案重复申诉须
 * 有新证据才重开（防刷但不堵死纠错）、申诉期间不加重处置、
 * 已付天数不因申诉期被吃掉。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表防漂移）：不读 DOM、不联网、
 * 不存偏好、不碰支付、不发通知、不删数据。只给判定，申诉落库、
 * 审理与生效永远不在本件；申诉功能未开时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');

const DAY = 86400000;
const GROUNDS = Object.freeze(['mistaken_identity', 'account_hijacked',
  'evidence_wrong', 'rule_misapplied', 'already_remedied', 'other']);
const DEFAULT_SUBMIT_WINDOW_DAYS = 30;
const HARD_SUBMIT_WINDOW_DAYS = 90;
const DEFAULT_REVIEW_DAYS = 7;
const HARD_REVIEW_DAYS = 30;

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
 * 申诉策略校验：申诉收费、要求放弃申诉权、纯机器终裁、申诉期
 * 加重处置、申诉删记录恒拒；提交窗口默认 30 天（硬顶 90）、
 * 审理期默认 7 天（硬顶 30）全有界。传反判错不静默修正。
 */
function validateAppealPolicy(policy) {
  const p = policy || {};
  if (p.appealFee === true) return { ok: false, reason: 'appeal_must_be_free' };
  if (p.waiveAppealRight === true) return { ok: false, reason: 'appeal_right_cannot_be_waived' };
  if (p.machineFinalDecision === true) return { ok: false, reason: 'human_final_decision_required' };
  if (p.worsenDuringAppeal === true) return { ok: false, reason: 'no_worsening_during_appeal' };
  if (p.deleteRecordOnAppeal === true) return { ok: false, reason: 'never_auto_delete' };
  const submitWindow = p.submitWindowDays === undefined
    ? DEFAULT_SUBMIT_WINDOW_DAYS : p.submitWindowDays;
  if (!Number.isInteger(submitWindow) || submitWindow < 1 ||
      submitWindow > HARD_SUBMIT_WINDOW_DAYS) {
    return { ok: false, reason: 'bad_submit_window_days' };
  }
  const reviewDays = p.reviewDays === undefined
    ? DEFAULT_REVIEW_DAYS : p.reviewDays;
  if (!Number.isInteger(reviewDays) || reviewDays < 1 ||
      reviewDays > HARD_REVIEW_DAYS) {
    return { ok: false, reason: 'bad_review_days' };
  }
  return { ok: true, submitWindowDays: submitWindow, reviewDays,
    appealFee: false, humanFinalDecision: true };
}

/**
 * 申诉历史归一：必须传数组，未知拒绝——不许靠漏传历史让同案
 * 无限重提。每条 { appealId, caseId, submittedAt, decided?:
 * 'upheld'|'overturned'|'partial'|null }；坏条目整单判错。
 * 返回同案已决/在审记录。
 */
function normalizeAppealHistory(history, today, caseId) {
  if (!Array.isArray(history)) return { ok: false, reason: 'appeal_history_unknown' };
  const seen = new Set();
  let pending = null;
  let decided = null;
  for (const h of history) {
    if (!h || typeof h.appealId !== 'string' || h.appealId.trim() === '' ||
        typeof h.caseId !== 'string' || h.caseId.trim() === '' ||
        !(h.decided === null || h.decided === undefined ||
          ['upheld', 'overturned', 'partial'].includes(h.decided))) {
      return { ok: false, reason: 'bad_appeal_history' };
    }
    const at = parseDate(h.submittedAt);
    if (!at || at > today) return { ok: false, reason: 'bad_appeal_history' };
    if (seen.has(h.appealId)) return { ok: false, reason: 'bad_appeal_history' };
    seen.add(h.appealId);
    if (h.caseId !== caseId) continue;
    if (h.decided) {
      if (decided) return { ok: false, reason: 'bad_appeal_history' };
      decided = h;
    } else {
      if (pending) return { ok: false, reason: 'bad_appeal_history' };
      pending = h;
    }
  }
  return { ok: true, pending, decided };
}

/**
 * 申诉提交判定（只判定不落库）。
 * 入参 { accountId, tier, isAdmin?, today, caseId,
 *   dispositionAt（处置/冻结生效日，提交窗口自此起算；冻结
 *   进行中申诉恒开放不受窗口限）, frozenNow?（冻结进行中）,
 *   ground（GROUNDS 之一，须明示）, statement?（陈述，可空——
 *   不识字/说不清不堵申诉）, newEvidence?（同案已决后重提
 *   必须）, appealHistory（必传数组）, policy? }
 * 返回 decision: submit_now / already_pending（幂等）/ stop。
 * 共同字段：charge 0、price null、dataAfter readonly_keep、
 * reviewBy（审理期限）、escalation 明标严重争议升级掌舵人。
 */
function appealDecision(input) {
  const o = input || {};
  tierIndex(o.tier);
  const pol = validateAppealPolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  if (typeof o.caseId !== 'string' || o.caseId.trim() === '') {
    return stop('bad_case_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  const dispAt = parseDate(o.dispositionAt);
  if (!dispAt || dispAt > today) return stop('bad_disposition_at');
  const hist = normalizeAppealHistory(o.appealHistory, today, o.caseId);
  if (!hist.ok) return stop(hist.reason);
  if (hist.pending) {
    return { decision: 'already_pending', ok: true, duplicate: true,
      charge: 0, price: null, appealId: hist.pending.appealId,
      caseId: o.caseId, submittedAt: hist.pending.submittedAt,
      dataAfter: 'readonly_keep', appeal: 'in_review' };
  }
  if (hist.decided && o.newEvidence !== true) {
    return stop('already_decided_needs_new_evidence',
      { decided: hist.decided.decided });
  }
  if (!GROUNDS.includes(o.ground)) return stop('bad_appeal_ground');
  const frozenNow = o.frozenNow === true;
  const daysSince = diffDays(today, dispAt);
  if (!frozenNow && daysSince > pol.submitWindowDays) {
    return stop('submit_window_closed',
      { daysSinceDisposition: daysSince,
        submitWindowDays: pol.submitWindowDays });
  }
  return { decision: 'submit_now', ok: true, charge: 0, price: null,
    tier: o.tier, caseId: o.caseId, ground: o.ground,
    statementProvided: typeof o.statement === 'string' &&
      o.statement.trim() !== '',
    reopened: Boolean(hist.decided), submittedAt: iso(today),
    reviewBy: iso(addDays(today, pol.reviewDays)),
    reviewDays: pol.reviewDays,
    initialCheck: 'brain_prepares_materials',
    finalDecision: 'human', escalation: 'serious_dispute_to_helmsman',
    worseningDuringAppeal: false, paidDaysEaten: false,
    dataAfter: 'readonly_keep',
    idempotencyKey: `appeal:${o.accountId}:${o.caseId}:${iso(today)}` };
}

/**
 * 申诉审理落点判定：终裁必须真人；推翻/部分推翻只给转交
 * （解冻转 freeze_check、退款转 refund_check），本件不直接
 * 解冻不直接退钱；维持原处置须给理由且记录留痕；审理超期
 * 明标 overdue 不自动判用户输。
 * 入参 { accountId, tier, today, caseId, submittedAt, reviewBy,
 *   outcome: 'upheld'|'overturned'|'partial', decidedByHuman?,
 *   reason?（维持/部分维持必填真理由）, appealHistory }
 */
function appealOutcomeDecision(input) {
  const o = input || {};
  tierIndex(o.tier);
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  if (typeof o.caseId !== 'string' || o.caseId.trim() === '') {
    return stop('bad_case_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  const submittedAt = parseDate(o.submittedAt);
  const reviewBy = parseDate(o.reviewBy);
  if (!submittedAt || !reviewBy || reviewBy < submittedAt ||
      submittedAt > today) {
    return stop('bad_appeal_dates');
  }
  const hist = normalizeAppealHistory(o.appealHistory, today, o.caseId);
  if (!hist.ok) return stop(hist.reason);
  if (hist.decided) {
    return { decision: 'already_decided', ok: true, duplicate: true,
      charge: 0, price: null, caseId: o.caseId,
      outcome: hist.decided.decided, dataAfter: 'readonly_keep' };
  }
  if (!hist.pending) return stop('no_pending_appeal');
  if (!['upheld', 'overturned', 'partial'].includes(o.outcome)) {
    return stop('bad_outcome');
  }
  if (o.decidedByHuman !== true) {
    return stop('human_final_decision_required');
  }
  if (o.outcome !== 'overturned' &&
      (typeof o.reason !== 'string' || o.reason.trim().length < 4)) {
    return stop('reason_required');
  }
  const overdue = today > reviewBy;
  const base = { ok: true, charge: 0, price: null, caseId: o.caseId,
    outcome: o.outcome, decidedAt: iso(today), reviewOverdue: overdue,
    recordKept: true, dataAfter: 'readonly_keep',
    idempotencyKey: `appeal-outcome:${o.accountId}:${o.caseId}` };
  if (o.outcome === 'overturned') {
    return { ...base, decision: 'overturned_refer_unfreeze',
      unfreezeReferral: 'freeze_check', refundReferral: 'refund_check',
      dispositionAfter: 'to_be_lifted' };
  }
  if (o.outcome === 'partial') {
    return { ...base, decision: 'partial_refer_adjustment',
      unfreezeReferral: 'freeze_check', refundReferral: 'refund_check',
      dispositionAfter: 'to_be_adjusted', reason: o.reason.trim() };
  }
  return { ...base, decision: 'upheld_disposition_stands',
    dispositionAfter: 'stands', reason: o.reason.trim(),
    reopenWithNewEvidence: true };
}

/**
 * 申诉状态派生（给界面巡检）：none/pending/overdue_review
 * （超审理期未裁，明标须立即裁）/decided。
 */
function appealState(input) {
  const o = input || {};
  tierIndex(o.tier);
  const today = parseDate(o.today);
  if (!today) return { ok: false, reason: 'bad_today' };
  if (typeof o.caseId !== 'string' || o.caseId.trim() === '') {
    return { ok: false, reason: 'bad_case_id' };
  }
  const hist = normalizeAppealHistory(o.appealHistory, today, o.caseId);
  if (!hist.ok) return { ok: false, reason: hist.reason };
  if (hist.decided) {
    return { ok: true, phase: 'decided', outcome: hist.decided.decided,
      reopenWithNewEvidence: true };
  }
  if (!hist.pending) return { ok: true, phase: 'none', appeal: 'open' };
  const pol = validateAppealPolicy(o.policy);
  if (!pol.ok) return { ok: false, reason: pol.reason };
  const submittedAt = parseDate(hist.pending.submittedAt);
  const reviewBy = addDays(submittedAt, pol.reviewDays);
  const overdue = today > reviewBy;
  return { ok: true, phase: overdue ? 'overdue_review' : 'pending',
    appealId: hist.pending.appealId, submittedAt: hist.pending.submittedAt,
    reviewBy: iso(reviewBy), note: overdue ? 'decide_now' : null };
}

/**
 * 申诉意图双闸 fail-closed：判定过 + 申诉功能已开才出意图；
 * 只校验不落库。already_pending 明标不冒充新申诉。
 */
function validateAppealIntent(input) {
  const o = input || {};
  const d = appealDecision(o);
  if (!d.ok) return { ok: false, reason: d.reason };
  if (d.decision === 'already_pending') {
    return { ok: false, reason: 'already_pending', duplicate: true,
      appealId: d.appealId };
  }
  if (o.appealOpen !== true) return { ok: false, reason: 'appeal_not_open' };
  return { ok: true, decision: d.decision, caseId: d.caseId,
    ground: d.ground, submittedAt: d.submittedAt, reviewBy: d.reviewBy,
    charge: 0, price: null, dataAfter: 'readonly_keep',
    idempotencyKey: d.idempotencyKey };
}

/**
 * 申诉动作闸：提交/补证据/查进度/撤回申诉放行；收费申诉、
 * 要求放弃申诉权、纯机器终裁、申诉期加重、删记录任何阶段
 * 恒拒。撤回不等于认罚，明标可凭新证据再提。
 */
function validateAppealAction(input) {
  const o = input || {};
  const action = o.action;
  if (action === 'charge_appeal_fee') return { ok: false, reason: 'appeal_must_be_free' };
  if (action === 'waive_appeal_right') return { ok: false, reason: 'appeal_right_cannot_be_waived' };
  if (action === 'machine_final_decision') return { ok: false, reason: 'human_final_decision_required' };
  if (action === 'worsen_during_appeal') return { ok: false, reason: 'no_worsening_during_appeal' };
  if (action === 'delete_record' || action === 'delete_data') {
    return { ok: false, reason: 'never_auto_delete' };
  }
  if (['submit_appeal', 'add_evidence', 'check_progress'].includes(action)) {
    return { ok: true, action };
  }
  if (action === 'withdraw_appeal') {
    return { ok: true, action, note: 'withdrawal_is_not_admission',
      reopenWithNewEvidence: true };
  }
  return { ok: false, reason: 'bad_action' };
}

module.exports = {
  GROUNDS,
  validateAppealPolicy,
  appealDecision,
  appealOutcomeDecision,
  appealState,
  validateAppealIntent,
  validateAppealAction,
};
