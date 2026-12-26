'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../src/lib/appeal_check.js');

const base = {
  accountId: 'u1', tier: 'entry', today: '2026-12-24',
  caseId: 'case-1', dispositionAt: '2026-12-20',
  ground: 'evidence_wrong', appealHistory: [],
};

test('策略：收费/弃权/机器终裁/加重/删记录恒拒，窗口有界', () => {
  assert.equal(A.validateAppealPolicy({ appealFee: true }).ok, false);
  assert.equal(A.validateAppealPolicy({ waiveAppealRight: true }).ok, false);
  assert.equal(A.validateAppealPolicy({ machineFinalDecision: true }).ok, false);
  assert.equal(A.validateAppealPolicy({ worsenDuringAppeal: true }).ok, false);
  assert.equal(A.validateAppealPolicy({ deleteRecordOnAppeal: true }).ok, false);
  assert.equal(A.validateAppealPolicy({ submitWindowDays: 91 }).ok, false);
  assert.equal(A.validateAppealPolicy({ reviewDays: 31 }).ok, false);
  const ok = A.validateAppealPolicy({});
  assert.equal(ok.ok, true);
  assert.equal(ok.submitWindowDays, 30);
  assert.equal(ok.reviewDays, 7);
});

test('提交：免费、真人终裁、审理期限、幂等键', () => {
  const d = A.appealDecision(base);
  assert.equal(d.decision, 'submit_now');
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.equal(d.finalDecision, 'human');
  assert.equal(d.reviewBy, '2026-12-31');
  assert.equal(d.worseningDuringAppeal, false);
  assert.equal(d.paidDaysEaten, false);
  assert.match(d.idempotencyKey, /^appeal:u1:case-1:/);
});

test('陈述可空不堵申诉；理由类须明示', () => {
  assert.equal(A.appealDecision(base).statementProvided, false);
  assert.equal(A.appealDecision({ ...base, statement: '不是我干的' })
    .statementProvided, true);
  assert.equal(A.appealDecision({ ...base, ground: 'whatever' }).ok, false);
});

test('提交窗口：过期拒，冻结进行中恒开放', () => {
  const late = { ...base, dispositionAt: '2026-10-01' };
  assert.equal(A.appealDecision(late).reason, 'submit_window_closed');
  assert.equal(A.appealDecision({ ...late, frozenNow: true }).decision,
    'submit_now');
});

test('历史必须传数组，未知拒绝；坏历史整单拒', () => {
  const noHist = { ...base };
  delete noHist.appealHistory;
  assert.equal(A.appealDecision(noHist).reason, 'appeal_history_unknown');
  assert.equal(A.appealDecision({ ...base,
    appealHistory: [{ appealId: 'a1', caseId: 'case-1',
      submittedAt: '2027-01-01', decided: null }] }).ok, false);
});

test('在审幂等：already_pending 不重复提交', () => {
  const d = A.appealDecision({ ...base,
    appealHistory: [{ appealId: 'a1', caseId: 'case-1',
      submittedAt: '2026-12-22', decided: null }] });
  assert.equal(d.decision, 'already_pending');
  assert.equal(d.duplicate, true);
});

test('同案已决：无新证据拒，有新证据重开', () => {
  const hist = [{ appealId: 'a1', caseId: 'case-1',
    submittedAt: '2026-12-21', decided: 'upheld' }];
  assert.equal(A.appealDecision({ ...base, appealHistory: hist }).reason,
    'already_decided_needs_new_evidence');
  const d = A.appealDecision({ ...base, appealHistory: hist,
    newEvidence: true });
  assert.equal(d.decision, 'submit_now');
  assert.equal(d.reopened, true);
});

const pendingHist = [{ appealId: 'a1', caseId: 'case-1',
  submittedAt: '2026-12-22', decided: null }];
const outcomeBase = {
  accountId: 'u1', tier: 'entry', today: '2026-12-24', caseId: 'case-1',
  submittedAt: '2026-12-22', reviewBy: '2026-12-29',
  decidedByHuman: true, appealHistory: pendingHist,
};

test('审理：推翻转解冻/退款判定，本件不直接解冻退钱', () => {
  const d = A.appealOutcomeDecision({ ...outcomeBase, outcome: 'overturned' });
  assert.equal(d.decision, 'overturned_refer_unfreeze');
  assert.equal(d.unfreezeReferral, 'freeze_check');
  assert.equal(d.refundReferral, 'refund_check');
  assert.equal(d.charge, 0);
});

test('审理：维持须真理由；纯机器终裁拒；无在审拒', () => {
  assert.equal(A.appealOutcomeDecision({ ...outcomeBase,
    outcome: 'upheld' }).reason, 'reason_required');
  const d = A.appealOutcomeDecision({ ...outcomeBase, outcome: 'upheld',
    reason: '证据链完整，违规成立' });
  assert.equal(d.decision, 'upheld_disposition_stands');
  assert.equal(d.reopenWithNewEvidence, true);
  assert.equal(A.appealOutcomeDecision({ ...outcomeBase,
    outcome: 'overturned', decidedByHuman: false }).reason,
    'human_final_decision_required');
  assert.equal(A.appealOutcomeDecision({ ...outcomeBase,
    outcome: 'overturned', appealHistory: [] }).reason, 'no_pending_appeal');
});

test('审理超期明标 overdue，不自动判用户输', () => {
  const d = A.appealOutcomeDecision({ ...outcomeBase,
    today: '2027-01-05', outcome: 'overturned' });
  assert.equal(d.reviewOverdue, true);
  assert.equal(d.decision, 'overturned_refer_unfreeze');
});

test('状态派生：none/pending/overdue_review/decided', () => {
  assert.equal(A.appealState({ tier: 'entry', today: '2026-12-24',
    caseId: 'case-1', appealHistory: [] }).phase, 'none');
  assert.equal(A.appealState({ tier: 'entry', today: '2026-12-24',
    caseId: 'case-1', appealHistory: pendingHist }).phase, 'pending');
  assert.equal(A.appealState({ tier: 'entry', today: '2027-01-05',
    caseId: 'case-1', appealHistory: pendingHist }).phase, 'overdue_review');
  assert.equal(A.appealState({ tier: 'entry', today: '2026-12-24',
    caseId: 'case-1',
    appealHistory: [{ ...pendingHist[0], decided: 'partial' }] }).phase,
    'decided');
});

test('意图双闸 fail-closed；在审不冒充新申诉', () => {
  assert.equal(A.validateAppealIntent(base).reason, 'appeal_not_open');
  assert.equal(A.validateAppealIntent({ ...base, appealOpen: true }).ok, true);
  assert.equal(A.validateAppealIntent({ ...base, appealOpen: true,
    appealHistory: pendingHist }).reason, 'already_pending');
});

test('动作闸：提交/补证据/查进度/撤回放行，收费弃权加重删记录恒拒', () => {
  for (const action of ['submit_appeal', 'add_evidence', 'check_progress']) {
    assert.equal(A.validateAppealAction({ action }).ok, true);
  }
  const w = A.validateAppealAction({ action: 'withdraw_appeal' });
  assert.equal(w.ok, true);
  assert.equal(w.note, 'withdrawal_is_not_admission');
  for (const action of ['charge_appeal_fee', 'waive_appeal_right',
    'machine_final_decision', 'worsen_during_appeal', 'delete_record',
    'delete_data']) {
    assert.equal(A.validateAppealAction({ action }).ok, false, action);
  }
});

test('未知档抛 RangeError；公共面无内部方法名', () => {
  assert.throws(() => A.appealDecision({ ...base, tier: 'gold' }),
    RangeError);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'appeal_check.js'), 'utf8');
  assert.equal(/八维|判决器|军师/.test(src), false);
});
