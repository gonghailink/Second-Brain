'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const O = require('../src/lib/outcome_check.js');

const base = {
  accountId: 'u1', tier: 'entry', today: '2026-12-24',
  caseId: 'case-1', source: 'appeal', outcome: 'overturned',
  decidedAt: '2026-12-23', decidedByHuman: true, noticeSent: true,
  frozenDays: 10, paidExpiresAt: '2027-01-10', executionHistory: [],
};

test('策略：收费/悄悄执行/删记录/自动判罚/弃权/吃天数恒拒，期限有界', () => {
  assert.equal(O.validateOutcomePolicy({ executionFee: true }).ok, false);
  assert.equal(O.validateOutcomePolicy({ silentExecution: true }).ok, false);
  assert.equal(O.validateOutcomePolicy(
    { deleteRecordOnExecution: true }).ok, false);
  assert.equal(O.validateOutcomePolicy({ autoSanction: true }).ok, false);
  assert.equal(O.validateOutcomePolicy({ waiveAppealRight: true }).ok, false);
  assert.equal(O.validateOutcomePolicy({ consumePaidDays: true }).ok, false);
  assert.equal(O.validateOutcomePolicy({ executeWithinDays: 15 }).ok, false);
  assert.equal(O.validateOutcomePolicy({ executeWithinDays: 0 }).ok, false);
  const ok = O.validateOutcomePolicy({});
  assert.equal(ok.ok, true);
  assert.equal(ok.executeWithinDays, 3);
});

test('有利裁定：转解冻/退款判定，冻结天数全额顺延', () => {
  const d = O.outcomeDecision(base);
  assert.equal(d.decision, 'execute_now');
  assert.equal(d.category, 'favorable');
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.equal(d.unfreezeReferral, 'freeze_check');
  assert.equal(d.refundReferral, 'refund_check');
  assert.equal(d.sanctionReferral, null);
  assert.equal(d.paidDaysExtensionDays, 10);
  assert.equal(d.paidDaysEaten, false);
  assert.equal(d.expiresAtAfter, '2027-01-20');
  assert.equal(d.executeBy, '2026-12-26');
  assert.equal(d.executionOverdue, false);
  assert.match(d.idempotencyKey, /^outcome:u1:case-1:overturned$/);
});

test('来源与裁定对版：appeal 不许 cleared，review 不许 upheld', () => {
  assert.equal(O.outcomeDecision({ ...base, outcome: 'cleared' }).reason,
    'outcome_source_mismatch');
  assert.equal(O.outcomeDecision({ ...base, source: 'review',
    outcome: 'upheld', reason: '证据确凿无误' }).reason,
  'outcome_source_mismatch');
  assert.equal(O.outcomeDecision({ ...base, source: 'review',
    outcome: 'cleared' }).decision, 'execute_now');
  assert.equal(O.outcomeDecision({ ...base, source: 'other' }).ok, false);
  assert.equal(O.outcomeDecision({ ...base, outcome: 'whatever' }).ok, false);
});

test('真人裁定+通知前置：机器裁定/未通知拒', () => {
  assert.equal(O.outcomeDecision({ ...base, decidedByHuman: false }).reason,
    'human_final_decision_required');
  assert.equal(O.outcomeDecision({ ...base, noticeSent: false }).reason,
    'notice_required');
  const noNotice = { ...base };
  delete noNotice.noticeSent;
  assert.equal(O.outcomeDecision(noNotice).reason, 'notice_required');
});

test('部分有利：须真理由，转调整+顺延', () => {
  assert.equal(O.outcomeDecision({ ...base, outcome: 'partial' }).reason,
    'reason_required');
  const d = O.outcomeDecision({ ...base, outcome: 'partial',
    reason: '部分证据不成立' });
  assert.equal(d.decision, 'execute_now');
  assert.equal(d.category, 'partial');
  assert.equal(d.dispositionAfter, 'to_be_adjusted');
  assert.equal(d.paidDaysExtensionDays, 10);
});

test('不利裁定：须真理由、转人工处置不自动判罚、申诉权保留', () => {
  assert.equal(O.outcomeDecision({ ...base, outcome: 'upheld' }).reason,
    'reason_required');
  const d = O.outcomeDecision({ ...base, outcome: 'upheld',
    reason: '证据确凿无误' });
  assert.equal(d.category, 'adverse');
  assert.equal(d.sanctionReferral, 'human_disposition');
  assert.equal(d.unfreezeReferral, null);
  assert.equal(d.paidDaysExtensionDays, 0);
  assert.equal(d.expiresAtAfter, '2027-01-10');
  assert.equal(d.appealRightPreserved, true);
  assert.equal(d.reopenWithNewEvidence, true);
  const r = O.outcomeDecision({ ...base, source: 'review',
    outcome: 'confirmed', reason: '证据确凿无误' });
  assert.equal(r.appealOpen, true);
});

test('历史必须传数组，未知拒绝；坏历史整单拒', () => {
  const noHist = { ...base };
  delete noHist.executionHistory;
  assert.equal(O.outcomeDecision(noHist).reason, 'execution_history_unknown');
  assert.equal(O.outcomeDecision({ ...base, executionHistory: [
    { executionId: 'e1', caseId: 'case-1', outcome: 'overturned',
      executedAt: '2027-01-01' }] }).ok, false);
  assert.equal(O.outcomeDecision({ ...base, executionHistory: [
    { executionId: 'e1', caseId: 'case-1', outcome: 'overturned',
      executedAt: '2026-12-24' },
    { executionId: 'e2', caseId: 'case-1', outcome: 'overturned',
      executedAt: '2026-12-24' }] }).ok, false);
});

test('已执行幂等；异裁定冲突停手升级不覆盖', () => {
  const hist = [{ executionId: 'e1', caseId: 'case-1',
    outcome: 'overturned', executedAt: '2026-12-24' }];
  const d = O.outcomeDecision({ ...base, executionHistory: hist });
  assert.equal(d.decision, 'already_executed');
  assert.equal(d.duplicate, true);
  assert.equal(d.charge, 0);
  const c = O.outcomeDecision({ ...base, outcome: 'upheld',
    reason: '证据确凿无误', executionHistory: hist });
  assert.equal(c.ok, false);
  assert.equal(c.reason, 'outcome_conflict');
  assert.equal(c.executedOutcome, 'overturned');
});

test('执行超期明标升级，不改判；冻结天数有界', () => {
  const d = O.outcomeDecision({ ...base, decidedAt: '2026-12-01' });
  assert.equal(d.decision, 'execute_now');
  assert.equal(d.executionOverdue, true);
  assert.equal(d.escalation, 'execute_now_overdue');
  assert.equal(O.outcomeDecision({ ...base, frozenDays: 181 }).ok, false);
  assert.equal(O.outcomeDecision({ ...base, frozenDays: -1 }).ok, false);
  assert.equal(O.outcomeDecision({ ...base, frozenDays: 1.5 }).ok, false);
  assert.equal(O.outcomeDecision({ ...base, decidedAt: '2026-12-25' }).ok,
    false);
});

test('状态派生：none/pending/overdue/executed', () => {
  const s = { tier: 'entry', today: '2026-12-24', caseId: 'case-1',
    executionHistory: [] };
  assert.equal(O.outcomeState(s).phase, 'none');
  assert.equal(O.outcomeState({ ...s, decidedAt: '2026-12-23' }).phase,
    'pending_execution');
  const over = O.outcomeState({ ...s, decidedAt: '2026-12-01' });
  assert.equal(over.phase, 'overdue_execution');
  assert.equal(over.note, 'execute_now');
  assert.equal(O.outcomeState({ ...s, decidedAt: '2026-12-23',
    executionHistory: [{ executionId: 'e1', caseId: 'case-1',
      outcome: 'overturned', executedAt: '2026-12-24' }] }).phase,
  'executed');
});

test('意图双闸 fail-closed；已执行不冒充新执行', () => {
  assert.equal(O.validateOutcomeIntent(base).reason, 'outcome_not_open');
  const ok = O.validateOutcomeIntent({ ...base, outcomeOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.price, null);
  assert.equal(O.validateOutcomeIntent({ ...base, outcomeOpen: true,
    executionHistory: [{ executionId: 'e1', caseId: 'case-1',
      outcome: 'overturned', executedAt: '2026-12-24' }] }).reason,
  'already_executed');
});

test('动作闸：执行/通知/查进度放行，收费悄悄删自动判罚恒拒，直接解冻退款转邻件', () => {
  assert.equal(O.validateOutcomeAction({ action: 'execute_outcome' }).ok, true);
  assert.equal(O.validateOutcomeAction({ action: 'notify_user' }).ok, true);
  assert.equal(O.validateOutcomeAction({ action: 'check_progress' }).ok, true);
  assert.equal(O.validateOutcomeAction(
    { action: 'charge_execution_fee' }).ok, false);
  assert.equal(O.validateOutcomeAction({ action: 'execute_silently' }).ok,
    false);
  assert.equal(O.validateOutcomeAction({ action: 'delete_data' }).ok, false);
  assert.equal(O.validateOutcomeAction({ action: 'auto_sanction' }).ok, false);
  assert.equal(O.validateOutcomeAction({ action: 'direct_unfreeze' }).reason,
    'refer_freeze_check');
  assert.equal(O.validateOutcomeAction({ action: 'direct_refund' }).reason,
    'refer_refund_check');
  assert.equal(O.validateOutcomeAction({ action: 'whatever' }).ok, false);
});

test('未知档抛 RangeError；公共面无内部方法名', () => {
  assert.throws(() => O.outcomeDecision({ ...base, tier: 'gold' }),
    RangeError);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'outcome_check.js'),
    'utf8');
  assert.equal(/八维|判决器|判官/.test(src), false);
});
