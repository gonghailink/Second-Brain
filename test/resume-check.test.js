'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/resume_check.js');

const base = { accountId: 'u1', tier: 'medium', expiresAt: '2027-03-31',
  today: '2027-03-08',
  pause: { pauseId: 'p1', startedAt: '2027-03-01',
    scheduledResumeAt: '2027-03-15' },
  resumeHistory: [] };

test('策略：自动/提前恢复必须开，收费/存银行/删数据恒拒', () => {
  const p = m.validateResumePolicy({});
  assert.equal(p.ok, true);
  assert.equal(p.autoResume, true);
  assert.equal(p.manualEarlyResume, true);
  assert.equal(m.validateResumePolicy({ autoResume: false }).reason,
    'auto_resume_required');
  assert.equal(m.validateResumePolicy({ manualEarlyResume: false }).reason,
    'manual_early_resume_required');
  assert.equal(m.validateResumePolicy({ earlyResumeFee: true }).reason,
    'early_resume_fee_forbidden');
  assert.equal(m.validateResumePolicy({ bankUnusedDays: true }).reason,
    'unused_days_not_banked');
  assert.equal(m.validateResumePolicy({ deleteDataOnResume: true }).reason,
    'never_auto_delete');
});

test('手动提前恢复：只顺延实际天数，未用不存银行，冻结天数不丢', () => {
  const d = m.resumeDecision(base);
  assert.equal(d.decision, 'resume_now');
  assert.equal(d.venue, 'shop');
  assert.equal(d.actualPauseDays, 7);
  assert.equal(d.unusedPauseDays, 7);
  assert.equal(d.unusedBanked, false);
  assert.equal(d.shiftedExpiry, '2027-04-07');
  assert.equal(d.frozenRemainingDays, 30);
  assert.equal(d.daysLeftAfterResume, 30);
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.equal(d.restoresWrite, true);
  assert.equal(d.idempotencyKey, 'resume:u1:p1');
  assert.equal(d.nextChargeDate, null);
  const auto = m.resumeDecision({ ...base, autoRenewEnabled: true });
  assert.equal(auto.nextChargeDate, '2027-04-07');
  assert.equal(auto.autoRenewConsentUnchanged, true);
});

test('自动恢复未到点 wait，到期日自动恢复顺延全程', () => {
  const wait = m.resumeDecision({ ...base, trigger: 'auto' });
  assert.equal(wait.decision, 'wait');
  assert.equal(wait.reason, 'not_due');
  assert.equal(wait.nextResumeDate, '2027-03-15');
  assert.equal(wait.pauseDaysLeft, 7);
  const due = m.resumeDecision({ ...base, trigger: 'auto', today: '2027-03-15' });
  assert.equal(due.decision, 'resume_now');
  assert.equal(due.actualPauseDays, 14);
  assert.equal(due.unusedPauseDays, 0);
  assert.equal(due.systemDelayDays, 0);
  assert.equal(due.shiftedExpiry, '2027-04-14');
});

test('系统迟到补恢复：多冻天数一并顺延，不丢已付天数', () => {
  const late = m.resumeDecision({ ...base, trigger: 'auto', today: '2027-03-20' });
  assert.equal(late.decision, 'resume_now');
  assert.equal(late.actualPauseDays, 19);
  assert.equal(late.systemDelayDays, 5);
  assert.equal(late.lateResume, true);
  assert.equal(late.shiftedExpiry, '2027-04-19');
  assert.equal(late.daysLeftAfterResume, 30);
  const st = m.resumeState({ ...base, today: '2027-03-20' });
  assert.equal(st.state, 'late_resume_due');
  assert.equal(st.systemDelayDays, 5);
  assert.equal(m.resumeState({ ...base, today: '2027-03-15' }).state, 'resume_due');
  assert.equal(m.resumeState(base).state, 'paused');
});

test('已排未开始：手动取消不顺延，自动 wait', () => {
  const sched = { ...base, today: '2027-02-25',
    pause: { pauseId: 'p2', startedAt: '2027-03-01',
      scheduledResumeAt: '2027-03-15' } };
  const cancel = m.resumeDecision(sched);
  assert.equal(cancel.decision, 'cancel_scheduled_pause');
  assert.equal(cancel.actualPauseDays, 0);
  assert.equal(cancel.shiftedExpiry, '2027-03-31');
  assert.equal(cancel.charge, 0);
  const wait = m.resumeDecision({ ...sched, trigger: 'auto' });
  assert.equal(wait.decision, 'wait');
  assert.equal(wait.reason, 'pause_not_started');
  assert.equal(m.resumeState(sched).state, 'scheduled_pause');
});

test('幂等：已恢复/历史已生效不二次顺延，历史未知拒绝', () => {
  const done = { ...base, pause: { ...base.pause, resumedAt: '2027-03-08' } };
  const dup = m.resumeDecision(done);
  assert.equal(dup.decision, 'stop');
  assert.equal(dup.reason, 'already_resumed');
  assert.equal(dup.duplicate, true);
  assert.equal(dup.shiftedExpiry, '2027-04-07');
  const histDup = m.resumeDecision({ ...base,
    resumeHistory: [{ pauseId: 'p1', resumedAt: '2027-03-08', applied: true }] });
  assert.equal(histDup.reason, 'already_resumed');
  assert.equal(histDup.charge, 0);
  const { resumeHistory, ...noHist } = base;
  assert.equal(m.resumeDecision(noHist).reason, 'resume_history_unknown');
  assert.equal(m.resumeDecision({ ...base, resumeHistory: 'x' }).reason,
    'resume_history_unknown');
  assert.equal(m.resumeDecision({ ...base, resumeHistory: [
    { pauseId: 'p0', resumedAt: '2027-03-09', applied: true }] }).reason,
    'bad_resume_history');
  assert.equal(m.resumeDecision({ ...base, resumeHistory: [
    { pauseId: 'p0', resumedAt: '2027-02-01', applied: true },
    { pauseId: 'p0', resumedAt: '2027-02-02', applied: true }] }).reason,
    'bad_resume_history');
  // 未生效的历史条目不挡恢复
  assert.equal(m.resumeDecision({ ...base, resumeHistory: [
    { pauseId: 'p1', resumedAt: '2027-03-05', applied: false }] }).decision,
    'resume_now');
});

test('管理员/免费/无暂停/坏入参 fail-closed，未知档抛错', () => {
  assert.equal(m.resumeDecision({ ...base, isAdmin: true }).reason, 'admin_superset');
  assert.equal(m.resumeDecision({ ...base, tier: 'free' }).reason,
    'free_tier_not_pausable');
  assert.equal(m.resumeDecision({ ...base, pause: null }).reason, 'not_paused');
  assert.equal(m.resumeDecision({ ...base, accountId: ' ' }).reason, 'bad_account_id');
  assert.equal(m.resumeDecision({ ...base, trigger: 'cron' }).reason, 'bad_trigger');
  assert.equal(m.resumeDecision({ ...base,
    pause: { startedAt: '2027-03-01', scheduledResumeAt: '2027-03-15' } }).reason,
    'bad_pause_id');
  assert.equal(m.resumeDecision({ ...base, today: '2027-02-30' }).reason, 'bad_today');
  assert.throws(() => m.resumeDecision({ ...base, tier: 'nope' }), RangeError);
});

test('账号冻结不卡恢复但写入仍只读，待变更档恢复后处理', () => {
  const frozen = m.resumeDecision({ ...base, accountFrozen: true });
  assert.equal(frozen.decision, 'resume_now');
  assert.equal(frozen.effectiveTier, 'medium');
  assert.equal(frozen.restoresWrite, false);
  assert.equal(frozen.writeBlockedByFreeze, true);
  assert.equal(frozen.dataAction, 'readonly_keep');
  const pending = m.resumeDecision({ ...base, hasPendingTierChange: true });
  assert.equal(pending.decision, 'resume_now');
  assert.equal(pending.pendingChangeAfterResume, true);
});

test('意图双闸：功能未开拒，开后出商店意图零收费带幂等键', () => {
  assert.equal(m.validateResumeIntent(base).reason, 'resume_not_open');
  const ok = m.validateResumeIntent({ ...base, resumeOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.intent.action, 'resume_membership');
  assert.equal(ok.intent.venue, 'shop');
  assert.equal(ok.intent.charge, 0);
  assert.equal(ok.intent.price, null);
  assert.equal(ok.intent.shiftedExpiry, '2027-04-07');
  assert.equal(ok.intent.idempotencyKey, 'resume:u1:p1');
  assert.equal(m.validateResumeIntent({ ...base, trigger: 'auto',
    resumeOpen: true }).reason, 'not_due');
  const dup = m.validateResumeIntent({ ...base, resumeOpen: true,
    pause: { ...base.pause, resumedAt: '2027-03-08' } });
  assert.equal(dup.reason, 'already_resumed');
  assert.equal(dup.duplicate, true);
});

test('提醒点承暂停口径，只算点不发送', () => {
  const r = m.resumeReminderSchedule({ startedAt: '2027-03-01',
    scheduledResumeAt: '2027-03-15' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.points.map((p) => p.date + ':' + p.kind), [
    '2027-03-01:pause_start', '2027-03-12:before_resume',
    '2027-03-14:before_resume', '2027-03-15:resume_day']);
});

test('动作面：恢复走判定、暂停中写/续先恢复、存银行/收费/删恒拒', () => {
  const resume = m.validateResumeAction({ ...base, action: 'resume_now' });
  assert.equal(resume.ok, true);
  assert.equal(resume.decision.shiftedExpiry, '2027-04-07');
  assert.equal(m.validateResumeAction({ ...base, action: 'write' }).reason,
    'paused_readonly');
  assert.equal(m.validateResumeAction({ ...base, action: 'read' }).ok, true);
  assert.equal(m.validateResumeAction({ ...base, action: 'renew' }).reason,
    'resume_before_renew');
  assert.equal(m.validateResumeAction({ ...base, action: 'bank_unused' }).reason,
    'unused_days_not_banked');
  assert.equal(m.validateResumeAction({ ...base, action: 'charge_on_resume' }).reason,
    'early_resume_fee_forbidden');
  assert.equal(m.validateResumeAction({ ...base, action: 'delete_data' }).reason,
    'never_auto_delete');
  assert.equal(m.validateResumeAction({ ...base, action: 'nope' }).reason,
    'unknown_action');
});

test('公共面无内部方法名，恢复永不指市场', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'resume_check.js'), 'utf8');
  assert.equal(/八维|判决器|军师|gw\.|octafuse/i.test(src), false);
  assert.equal(/venue:\s*'market'/.test(src), false);
});
