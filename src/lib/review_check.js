'use strict';
/**
 * review_check.js — 复核闸（冻结/违规案件的平台定期复核纯逻辑）
 *
 * 定版口径：商店=买会员，市场=虚拟世界购物/开店/广告；复核恒
 * 免费、price=null，复核不去商店也不去市场。与邻件分工：
 * freeze_check 管冻结/解冻本身、appeal_check 管用户主动申诉、
 * refund_check 管退钱——本件专管平台侧定期复核本身：到期必须
 * 复核、谁来复核、复核完怎么落。复核 ≠ 申诉（不靠用户提，
 * 平台到期自查）、复核 ≠ 自动解冻（查清后转 freeze_check
 * 解冻判定）、复核 ≠ 判罚（确认违规转人工处置，本件不落罚）、
 * 复核 ≠ 删记录（全程留痕，数据 readonly_keep 永不自动删除）。
 * 铁律：复核到期不查不许拖（超期明标、绝不自动判用户输）、
 * 复核人须独立于原处置人且必须真人（大脑只备材料）、延期
 * 有界有次数上限且须通知用户、证据不全/未给用户回应机会不许
 * 确认违规、已付天数复核期不被吃掉、严重争议升级掌舵人。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表防漂移）：不读 DOM、不联网、
 * 不存偏好、不碰支付、不发通知、不删数据。只给判定，复核落库、
 * 审理与生效永远不在本件；复核功能未开时意图一律 fail-closed。
 */
const { TIERS } = require('./tier_charts.js');

const DAY = 86400000;
const OUTCOMES = Object.freeze(['cleared', 'confirmed', 'extend']);
const DEFAULT_REVIEW_DAYS = 14;
const HARD_REVIEW_DAYS = 30;
const DEFAULT_EXTENSION_DAYS = 14;
const HARD_EXTENSION_DAYS = 30;
const DEFAULT_MAX_EXTENSIONS = 1;
const HARD_MAX_EXTENSIONS = 2;
const HARD_TOTAL_FREEZE_DAYS = 180;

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
 * 复核策略校验：复核收费、超期自动确认违规、纯机器终裁、无限
 * 延期、复核删记录、复核吃已付天数恒拒；复核期默认 14 天
 * （硬顶 30）、单次延期默认 14 天（硬顶 30）、延期次数默认 1
 * （硬顶 2）全有界。传反判错不静默修正。
 */
function validateReviewPolicy(policy) {
  const p = policy || {};
  if (p.reviewFee === true) return { ok: false, reason: 'review_must_be_free' };
  if (p.autoConfirmOnTimeout === true) {
    return { ok: false, reason: 'no_auto_confirm_on_timeout' };
  }
  if (p.machineFinalDecision === true) {
    return { ok: false, reason: 'human_final_decision_required' };
  }
  if (p.unlimitedExtensions === true) {
    return { ok: false, reason: 'extensions_must_be_bounded' };
  }
  if (p.deleteRecordOnReview === true) return { ok: false, reason: 'never_auto_delete' };
  if (p.consumePaidDays === true) return { ok: false, reason: 'paid_days_must_freeze' };
  const reviewDays = p.reviewDays === undefined
    ? DEFAULT_REVIEW_DAYS : p.reviewDays;
  if (!Number.isInteger(reviewDays) || reviewDays < 1 ||
      reviewDays > HARD_REVIEW_DAYS) {
    return { ok: false, reason: 'bad_review_days' };
  }
  const extensionDays = p.extensionDays === undefined
    ? DEFAULT_EXTENSION_DAYS : p.extensionDays;
  if (!Number.isInteger(extensionDays) || extensionDays < 1 ||
      extensionDays > HARD_EXTENSION_DAYS) {
    return { ok: false, reason: 'bad_extension_days' };
  }
  const maxExtensions = p.maxExtensions === undefined
    ? DEFAULT_MAX_EXTENSIONS : p.maxExtensions;
  if (!Number.isInteger(maxExtensions) || maxExtensions < 0 ||
      maxExtensions > HARD_MAX_EXTENSIONS) {
    return { ok: false, reason: 'bad_max_extensions' };
  }
  return { ok: true, reviewDays, extensionDays, maxExtensions,
    reviewFee: false, humanFinalDecision: true,
    autoConfirmOnTimeout: false };
}

/**
 * 复核历史归一：必须传数组，未知拒绝——不许靠漏传历史重复开
 * 复核/无限延期。每条 { reviewId, caseId, openedAt, decided?:
 * 'cleared'|'confirmed'|'extended'|null }；同案至多一条在审、
 * 至多一条终局（cleared/confirmed），extended 可多条计延期
 * 次数；终局与在审并存、坏条目整单判错。
 */
function normalizeReviewHistory(history, today, caseId) {
  if (!Array.isArray(history)) return { ok: false, reason: 'review_history_unknown' };
  const seen = new Set();
  let pending = null;
  let final = null;
  let extensionsUsed = 0;
  for (const h of history) {
    if (!h || typeof h.reviewId !== 'string' || h.reviewId.trim() === '' ||
        typeof h.caseId !== 'string' || h.caseId.trim() === '' ||
        !(h.decided === null || h.decided === undefined ||
          ['cleared', 'confirmed', 'extended'].includes(h.decided))) {
      return { ok: false, reason: 'bad_review_history' };
    }
    const at = parseDate(h.openedAt);
    if (!at || at > today) return { ok: false, reason: 'bad_review_history' };
    if (seen.has(h.reviewId)) return { ok: false, reason: 'bad_review_history' };
    seen.add(h.reviewId);
    if (h.caseId !== caseId) continue;
    if (h.decided === 'extended') {
      extensionsUsed += 1;
    } else if (h.decided) {
      if (final) return { ok: false, reason: 'bad_review_history' };
      final = h;
    } else {
      if (pending) return { ok: false, reason: 'bad_review_history' };
      pending = h;
    }
  }
  if (final && pending) return { ok: false, reason: 'bad_review_history' };
  return { ok: true, pending, final, extensionsUsed };
}

/**
 * 复核开启判定（只判定不落库）：到期平台自查，不靠用户提。
 * 入参 { accountId, tier, today, caseId,
 *   frozenAt（冻结/处置生效日，复核期限自此起算）,
 *   reviewerId（复核人，须真人）, reviewerIsHuman?,
 *   originalDeciderId?（原处置人，复核人不得同人）,
 *   seriousDispute?（严重争议升级掌舵人）,
 *   reviewHistory（必传数组）, policy? }
 * 返回 decision: open_now / already_in_review（幂等）/ stop。
 * 已过复核期限仍开、明标 overdue 优先处理，绝不因超期
 * 自动确认违规。共同字段 charge 0、price null、
 * dataAfter readonly_keep、paidDaysEaten false。
 */
function reviewDecision(input) {
  const o = input || {};
  tierIndex(o.tier);
  const pol = validateReviewPolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  if (typeof o.caseId !== 'string' || o.caseId.trim() === '') {
    return stop('bad_case_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  const frozenAt = parseDate(o.frozenAt);
  if (!frozenAt || frozenAt > today) return stop('bad_frozen_at');
  const hist = normalizeReviewHistory(o.reviewHistory, today, o.caseId);
  if (!hist.ok) return stop(hist.reason);
  if (hist.final) {
    return stop('already_decided', { decided: hist.final.decided });
  }
  if (hist.pending) {
    return { decision: 'already_in_review', ok: true, duplicate: true,
      charge: 0, price: null, reviewId: hist.pending.reviewId,
      caseId: o.caseId, openedAt: hist.pending.openedAt,
      extensionsUsed: hist.extensionsUsed,
      dataAfter: 'readonly_keep', review: 'in_review' };
  }
  if (typeof o.reviewerId !== 'string' || o.reviewerId.trim() === '') {
    return stop('reviewer_required');
  }
  if (o.reviewerIsHuman !== true) {
    return stop('human_final_decision_required');
  }
  if (typeof o.originalDeciderId === 'string' &&
      o.originalDeciderId.trim() !== '' &&
      o.originalDeciderId === o.reviewerId) {
    return stop('reviewer_not_independent');
  }
  const reviewBy = addDays(frozenAt, pol.reviewDays);
  const overdue = today > reviewBy;
  return { decision: 'open_now', ok: true, charge: 0, price: null,
    tier: o.tier, caseId: o.caseId, reviewerId: o.reviewerId,
    reviewerIndependent: true, openedAt: iso(today),
    reviewBy: iso(reviewBy), reviewDays: pol.reviewDays,
    reviewOverdue: overdue,
    priority: overdue ? 'urgent_decide_or_release' : 'normal',
    extensionsUsed: hist.extensionsUsed,
    maxExtensions: pol.maxExtensions,
    initialCheck: 'brain_prepares_materials',
    finalDecision: 'human',
    escalation: o.seriousDispute === true
      ? 'serious_dispute_to_helmsman' : null,
    paidDaysEaten: false, dataAfter: 'readonly_keep',
    idempotencyKey: `review:${o.accountId}:${o.caseId}:${iso(today)}` };
}

/**
 * 复核落点判定：终裁必须真人且独立于原处置人。
 * - cleared：查清无违规，只给转交解冻（freeze_check），
 *   本件不直接解冻不直接退钱（退款转 refund_check）。
 * - confirmed：确认违规转人工处置，本件不落罚；须证据齐全、
 *   已通知用户且给过回应机会、真理由必填，缺一不许确认。
 * - extend：延期须真理由+已通知用户，次数不超上限，且延期后
 *   总冻结期不超硬顶 180 天；延期不等于确认违规。
 * 超期落点明标 overdue，不自动判用户输。
 * 入参 { accountId, tier, today, caseId, frozenAt, reviewBy,
 *   outcome: 'cleared'|'confirmed'|'extend', reviewerId,
 *   reviewerIsHuman?, originalDeciderId?, evidenceComplete?,
 *   userNotified?, userHeard?（给过回应机会）, reason?,
 *   reviewHistory, policy? }
 */
function reviewOutcomeDecision(input) {
  const o = input || {};
  tierIndex(o.tier);
  const pol = validateReviewPolicy(o.policy);
  if (!pol.ok) return stop(pol.reason);
  if (typeof o.accountId !== 'string' || o.accountId.trim() === '') {
    return stop('bad_account_id');
  }
  if (typeof o.caseId !== 'string' || o.caseId.trim() === '') {
    return stop('bad_case_id');
  }
  const today = parseDate(o.today);
  if (!today) return stop('bad_today');
  const frozenAt = parseDate(o.frozenAt);
  const reviewBy = parseDate(o.reviewBy);
  if (!frozenAt || !reviewBy || reviewBy < frozenAt || frozenAt > today) {
    return stop('bad_review_dates');
  }
  const hist = normalizeReviewHistory(o.reviewHistory, today, o.caseId);
  if (!hist.ok) return stop(hist.reason);
  if (hist.final) {
    return { decision: 'already_decided', ok: true, duplicate: true,
      charge: 0, price: null, caseId: o.caseId,
      outcome: hist.final.decided, dataAfter: 'readonly_keep' };
  }
  if (!hist.pending) return stop('no_pending_review');
  if (!OUTCOMES.includes(o.outcome)) return stop('bad_outcome');
  if (typeof o.reviewerId !== 'string' || o.reviewerId.trim() === '') {
    return stop('reviewer_required');
  }
  if (o.reviewerIsHuman !== true) {
    return stop('human_final_decision_required');
  }
  if (typeof o.originalDeciderId === 'string' &&
      o.originalDeciderId.trim() !== '' &&
      o.originalDeciderId === o.reviewerId) {
    return stop('reviewer_not_independent');
  }
  const overdue = today > reviewBy;
  const base = { ok: true, charge: 0, price: null, caseId: o.caseId,
    reviewId: hist.pending.reviewId, outcome: o.outcome,
    decidedAt: iso(today), reviewOverdue: overdue,
    extensionsUsed: hist.extensionsUsed, recordKept: true,
    paidDaysEaten: false, dataAfter: 'readonly_keep',
    idempotencyKey: `review-outcome:${o.accountId}:${o.caseId}:` +
      `${hist.pending.reviewId}` };
  if (o.outcome === 'cleared') {
    return { ...base, decision: 'cleared_refer_unfreeze',
      unfreezeReferral: 'freeze_check', refundReferral: 'refund_check',
      dispositionAfter: 'to_be_lifted' };
  }
  if (typeof o.reason !== 'string' || o.reason.trim().length < 4) {
    return stop('reason_required');
  }
  if (o.userNotified !== true) return stop('user_notification_required');
  if (o.outcome === 'extend') {
    if (hist.extensionsUsed >= pol.maxExtensions) {
      return stop('extension_limit_reached',
        { extensionsUsed: hist.extensionsUsed,
          maxExtensions: pol.maxExtensions });
    }
    const newReviewBy = addDays(today, pol.extensionDays);
    if (diffDays(newReviewBy, frozenAt) > HARD_TOTAL_FREEZE_DAYS) {
      return stop('extension_exceeds_hard_cap',
        { hardTotalFreezeDays: HARD_TOTAL_FREEZE_DAYS });
    }
    return { ...base, decision: 'extended_bounded',
      dispositionAfter: 'still_frozen_pending_review',
      extensionsUsed: hist.extensionsUsed + 1,
      maxExtensions: pol.maxExtensions,
      newReviewBy: iso(newReviewBy), extensionDays: pol.extensionDays,
      reason: o.reason.trim(), notAConfirmation: true };
  }
  if (o.evidenceComplete !== true) return stop('evidence_incomplete');
  if (o.userHeard !== true) return stop('user_must_be_heard');
  return { ...base, decision: 'confirmed_refer_disposition',
    dispositionReferral: 'human_disposition',
    dispositionAfter: 'confirmed_pending_disposition',
    reason: o.reason.trim(), appealStillOpen: true };
}

/**
 * 复核状态派生（给界面巡检）：none/scheduled（未到期限）/
 * due（已到期限未开复核，明标须开）/in_review/
 * overdue_review（超期未裁，明标立即裁或释放）/decided。
 * 入参 { tier, today, caseId, frozenAt, reviewHistory, policy? }
 */
function reviewState(input) {
  const o = input || {};
  tierIndex(o.tier);
  const today = parseDate(o.today);
  if (!today) return { ok: false, reason: 'bad_today' };
  if (typeof o.caseId !== 'string' || o.caseId.trim() === '') {
    return { ok: false, reason: 'bad_case_id' };
  }
  const frozenAt = parseDate(o.frozenAt);
  if (!frozenAt || frozenAt > today) return { ok: false, reason: 'bad_frozen_at' };
  const hist = normalizeReviewHistory(o.reviewHistory, today, o.caseId);
  if (!hist.ok) return { ok: false, reason: hist.reason };
  if (hist.final) {
    return { ok: true, phase: 'decided', outcome: hist.final.decided,
      extensionsUsed: hist.extensionsUsed };
  }
  const pol = validateReviewPolicy(o.policy);
  if (!pol.ok) return { ok: false, reason: pol.reason };
  const reviewBy = addDays(frozenAt, pol.reviewDays);
  if (!hist.pending) {
    const due = today >= reviewBy;
    return { ok: true, phase: due ? 'due' : 'scheduled',
      reviewBy: iso(reviewBy), extensionsUsed: hist.extensionsUsed,
      note: due ? 'open_review_now' : null };
  }
  const overdue = today > reviewBy;
  return { ok: true, phase: overdue ? 'overdue_review' : 'in_review',
    reviewId: hist.pending.reviewId, openedAt: hist.pending.openedAt,
    reviewBy: iso(reviewBy), extensionsUsed: hist.extensionsUsed,
    note: overdue ? 'decide_or_release_now' : null };
}

/**
 * 复核意图双闸 fail-closed：判定过 + 复核功能已开才出意图；
 * 只校验不落库。already_in_review 明标不冒充新复核。
 */
function validateReviewIntent(input) {
  const o = input || {};
  const d = reviewDecision(o);
  if (!d.ok) return { ok: false, reason: d.reason };
  if (d.decision === 'already_in_review') {
    return { ok: false, reason: 'already_in_review', duplicate: true,
      reviewId: d.reviewId };
  }
  if (o.reviewOpen !== true) return { ok: false, reason: 'review_not_open' };
  return { ok: true, decision: d.decision, caseId: d.caseId,
    reviewerId: d.reviewerId, openedAt: d.openedAt,
    reviewBy: d.reviewBy, reviewOverdue: d.reviewOverdue,
    charge: 0, price: null, dataAfter: 'readonly_keep',
    idempotencyKey: d.idempotencyKey };
}

/**
 * 复核动作闸：开复核/补证据/查进度/用户回应放行；收费复核、
 * 超期自动确认、纯机器终裁、无限延期、删记录/删数据任何
 * 阶段恒拒。
 */
function validateReviewAction(input) {
  const o = input || {};
  const action = o.action;
  if (action === 'charge_review_fee') return { ok: false, reason: 'review_must_be_free' };
  if (action === 'auto_confirm_on_timeout') {
    return { ok: false, reason: 'no_auto_confirm_on_timeout' };
  }
  if (action === 'machine_final_decision') {
    return { ok: false, reason: 'human_final_decision_required' };
  }
  if (action === 'extend_indefinitely') {
    return { ok: false, reason: 'extensions_must_be_bounded' };
  }
  if (action === 'delete_record' || action === 'delete_data') {
    return { ok: false, reason: 'never_auto_delete' };
  }
  if (['open_review', 'add_evidence', 'check_progress',
    'user_respond'].includes(action)) {
    return { ok: true, action };
  }
  return { ok: false, reason: 'bad_action' };
}

module.exports = {
  OUTCOMES,
  validateReviewPolicy,
  reviewDecision,
  reviewOutcomeDecision,
  reviewState,
  validateReviewIntent,
  validateReviewAction,
};
