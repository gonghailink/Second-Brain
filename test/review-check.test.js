'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('../src/lib/review_check.js');

const base = {
  accountId: 'u1', tier: 'entry', today: '2026-12-24',
  caseId: 'case-1', frozenAt: '2026-12-20',
  reviewerId: 'rev-1', reviewerIsHuman: true,
  originalDeciderId: 'ops-1', reviewHistory: [],
};

test('策略：收费/超期自动确认/机器终裁/无限延期/删记录/吃天数恒拒，期限有界', () => {
  assert.equal(R.validateReviewPolicy({ reviewFee: true }).ok, false);
  assert.equal(R.validateReviewPolicy({ autoConfirmOnTimeout: true }).ok, false);
  assert.equal(R.validateReviewPolicy({ machineFinalDecision: true }).ok, false);
  assert.equal(R.validateReviewPolicy({ unlimitedExtensions: true }).ok, false);
  assert.equal(R.validateReviewPolicy({ deleteRecordOnReview: true }).ok, false);
  assert.equal(R.validateReviewPolicy({ consumePaidDays: true }).ok, false);
  assert.equal(R.validateReviewPolicy({ reviewDays: 31 }).ok, false);
  assert.equal(R.validateReviewPolicy({ extensionDays: 31 }).ok, false);
  assert.equal(R.validateReviewPolicy({ maxExtensions: 3 }).ok, false);
  const ok = R.validateReviewPolicy({});
  assert.equal(ok.ok, true);
  assert.equal(ok.reviewDays, 14);
  assert.equal(ok.extensionDays, 14);
  assert.equal(ok.maxExtensions, 1);
});

test('开启：免费、独立真人复核、期限、幂等键', () => {
  const d = R.reviewDecision(base);
  assert.equal(d.decision, 'open_now');
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.equal(d.finalDecision, 'human');
  assert.equal(d.reviewerIndependent, true);
  assert.equal(d.reviewBy, '2027-01-03');
  assert.equal(d.reviewOverdue, false);
  assert.equal(d.paidDaysEaten, false);
  assert.match(d.idempotencyKey, /^review:u1:case-1:/);
});

test('复核人：缺人/非真人/与原处置人同人拒', () => {
  assert.equal(R.reviewDecision({ ...base, reviewerId: '' }).reason,
    'reviewer_required');
  assert.equal(R.reviewDecision({ ...base, reviewerIsHuman: false }).reason,
    'human_final_decision_required');
  assert.equal(R.reviewDecision({ ...base, reviewerId: 'ops-1' }).reason,
    'reviewer_not_independent');
});

test('超期仍开复核明标 urgent，不自动确认违规', () => {
  const d = R.reviewDecision({ ...base, frozenAt: '2026-11-01' });
  assert.equal(d.decision, 'open_now');
  assert.equal(d.reviewOverdue, true);
  assert.equal(d.priority, 'urgent_decide_or_release');
});

test('历史必须传数组，未知拒绝；坏历史整单拒', () => {
  const noHist = { ...base };
  delete noHist.reviewHistory;
  assert.equal(R.reviewDecision(noHist).reason, 'review_history_unknown');
  assert.equal(R.reviewDecision({ ...base,
    reviewHistory: [{ reviewId: 'r1', caseId: 'case-1',
      openedAt: '2027-01-01', decided: null }] }).ok, false);
  assert.equal(R.reviewDecision({ ...base,
    reviewHistory: [
      { reviewId: 'r1', caseId: 'case-1', openedAt: '2026-12-21',
        decided: 'cleared' },
      { reviewId: 'r2', caseId: 'case-1', openedAt: '2026-12-22',
        decided: null }] }).ok, false);
});

test('在审幂等；已终局不再开', () => {
  const pending = [{ reviewId: 'r1', caseId: 'case-1',
    openedAt: '2026-12-22', decided: null }];
  const d = R.reviewDecision({ ...base, reviewHistory: pending });
  assert.equal(d.decision, 'already_in_review');
  assert.equal(d.duplicate, true);
  assert.equal(R.reviewDecision({ ...base,
    reviewHistory: [{ ...pending[0], decided: 'confirmed' }] }).reason,
    'already_decided');
});

const pendingHist = [{ reviewId: 'r1', caseId: 'case-1',
  openedAt: '2026-12-22', decided: null }];
const outcomeBase = {
  accountId: 'u1', tier: 'entry', today: '2026-12-24', caseId: 'case-1',
  frozenAt: '2026-12-20', reviewBy: '2027-01-03',
  reviewerId: 'rev-1', reviewerIsHuman: true,
  originalDeciderId: 'ops-1', reviewHistory: pendingHist,
};

test('落点 cleared：转解冻/退款判定，本件不直接解冻退钱', () => {
  const d = R.reviewOutcomeDecision({ ...outcomeBase, outcome: 'cleared' });
  assert.equal(d.decision, 'cleared_refer_unfreeze');
  assert.equal(d.unfreezeReferral, 'freeze_check');
  assert.equal(d.refundReferral, 'refund_check');
  assert.equal(d.charge, 0);
});

test('落点 confirmed：证据齐+通知+听过回应+真理由才行，转人工处置不落罚', () => {
  const full = { ...outcomeBase, outcome: 'confirmed',
    reason: '证据链完整，违规成立', userNotified: true,
    evidenceComplete: true, userHeard: true };
  const d = R.reviewOutcomeDecision(full);
  assert.equal(d.decision, 'confirmed_refer_disposition');
  assert.equal(d.dispositionReferral, 'human_disposition');
  assert.equal(d.appealStillOpen, true);
  assert.equal(R.reviewOutcomeDecision({ ...full, evidenceComplete: false })
    .reason, 'evidence_incomplete');
  assert.equal(R.reviewOutcomeDecision({ ...full, userHeard: false })
    .reason, 'user_must_be_heard');
  assert.equal(R.reviewOutcomeDecision({ ...full, userNotified: false })
    .reason, 'user_notification_required');
  assert.equal(R.reviewOutcomeDecision({ ...full, reason: '' }).reason,
    'reason_required');
});

test('落点 extend：有界延期、须理由+通知、次数上限、总期硬顶', () => {
  const ext = { ...outcomeBase, outcome: 'extend',
    reason: '关键证据待第三方回函', userNotified: true };
  const d = R.reviewOutcomeDecision(ext);
  assert.equal(d.decision, 'extended_bounded');
  assert.equal(d.newReviewBy, '2027-01-07');
  assert.equal(d.extensionsUsed, 1);
  assert.equal(d.notAConfirmation, true);
  const usedHist = [
    { reviewId: 'r0', caseId: 'case-1', openedAt: '2026-12-10',
      decided: 'extended' }, ...pendingHist];
  assert.equal(R.reviewOutcomeDecision({ ...ext, reviewHistory: usedHist })
    .reason, 'extension_limit_reached');
  assert.equal(R.reviewOutcomeDecision({ ...ext, userNotified: false })
    .reason, 'user_notification_required');
  assert.equal(R.reviewOutcomeDecision({ ...ext,
    frozenAt: '2026-06-01', reviewBy: '2026-06-15' }).reason,
    'extension_exceeds_hard_cap');
});

test('落点：无在审/非真人/不独立拒；超期明标不自动判输', () => {
  assert.equal(R.reviewOutcomeDecision({ ...outcomeBase,
    outcome: 'cleared', reviewHistory: [] }).reason, 'no_pending_review');
  assert.equal(R.reviewOutcomeDecision({ ...outcomeBase,
    outcome: 'cleared', reviewerIsHuman: false }).reason,
    'human_final_decision_required');
  assert.equal(R.reviewOutcomeDecision({ ...outcomeBase,
    outcome: 'cleared', reviewerId: 'ops-1' }).reason,
    'reviewer_not_independent');
  const d = R.reviewOutcomeDecision({ ...outcomeBase,
    today: '2027-01-10', outcome: 'cleared' });
  assert.equal(d.reviewOverdue, true);
  assert.equal(d.decision, 'cleared_refer_unfreeze');
});

test('状态派生：scheduled/due/in_review/overdue_review/decided', () => {
  const st = (today, reviewHistory) => R.reviewState({
    tier: 'entry', today, caseId: 'case-1', frozenAt: '2026-12-20',
    reviewHistory }).phase;
  assert.equal(st('2026-12-24', []), 'scheduled');
  assert.equal(st('2027-01-03', []), 'due');
  assert.equal(st('2026-12-24', pendingHist), 'in_review');
  assert.equal(st('2027-01-10', pendingHist), 'overdue_review');
  assert.equal(st('2026-12-24',
    [{ ...pendingHist[0], decided: 'cleared' }]), 'decided');
});

test('意图双闸 fail-closed；在审不冒充新复核', () => {
  assert.equal(R.validateReviewIntent(base).reason, 'review_not_open');
  assert.equal(R.validateReviewIntent({ ...base, reviewOpen: true }).ok, true);
  assert.equal(R.validateReviewIntent({ ...base, reviewOpen: true,
    reviewHistory: pendingHist }).reason, 'already_in_review');
});

test('动作闸：开复核/补证据/查进度/回应放行，收费自动确认无限延期删记录恒拒', () => {
  for (const action of ['open_review', 'add_evidence', 'check_progress',
    'user_respond']) {
    assert.equal(R.validateReviewAction({ action }).ok, true);
  }
  for (const action of ['charge_review_fee', 'auto_confirm_on_timeout',
    'machine_final_decision', 'extend_indefinitely', 'delete_record',
    'delete_data']) {
    assert.equal(R.validateReviewAction({ action }).ok, false, action);
  }
});

test('未知档抛 RangeError；公共面无内部方法名', () => {
  assert.throws(() => R.reviewDecision({ ...base, tier: 'gold' }),
    RangeError);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'review_check.js'), 'utf8');
  assert.equal(/八维|判决器|军师/.test(src), false);
});
