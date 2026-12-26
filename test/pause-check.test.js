'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/pause_check.js');

const base = { tier: 'medium', expiresAt: '2027-03-31', today: '2027-03-01',
  pauseDays: 14, history: [] };

test('策略：默认有界，无限期/不自动恢复/收费/删数据恒拒', () => {
  const p = m.validatePausePolicy({});
  assert.equal(p.ok, true);
  assert.equal(p.maxPauseDays, 30);
  assert.equal(p.maxTotalPauseDays, 90);
  assert.equal(p.autoResume, true);
  assert.equal(m.validatePausePolicy({ indefinitePause: true }).reason,
    'indefinite_pause_forbidden');
  assert.equal(m.validatePausePolicy({ autoResume: false }).reason, 'auto_resume_required');
  assert.equal(m.validatePausePolicy({ chargeDuringPause: true }).reason,
    'charge_during_pause_forbidden');
  assert.equal(m.validatePausePolicy({ deleteDataOnPause: true }).reason, 'never_auto_delete');
  assert.equal(m.validatePausePolicy({ maxPauseDays: 181 }).reason, 'bad_max_pause_days');
  assert.equal(m.validatePausePolicy({ maxPauseDays: 60, maxTotalPauseDays: 30 }).reason,
    'bad_max_total_pause_days');
  assert.equal(m.validatePausePolicy({ cooldownDays: -1 }).reason, 'bad_cooldown_days');
});

test('资格通过：冻结剩余天数、预定恢复、到期顺延、零收费', () => {
  const r = m.pauseEligibility(base);
  assert.equal(r.ok, true);
  assert.equal(r.venue, 'shop');
  assert.equal(r.startAt, '2027-03-01');
  assert.equal(r.scheduledResumeAt, '2027-03-15');
  assert.equal(r.frozenRemainingDays, 30);
  assert.equal(r.projectedExpiry, '2027-04-14');
  assert.equal(r.charge, 0);
  assert.equal(r.price, null);
  assert.equal(r.autoRenewConsentUnchanged, true);
  assert.equal(r.dataAction, 'readonly_keep');
});

test('管理员/免费/试用/已暂停/待变更档位，一律不暂停', () => {
  assert.equal(m.pauseEligibility({ ...base, isAdmin: true }).reason, 'admin_superset');
  assert.equal(m.pauseEligibility({ ...base, tier: 'free' }).reason, 'free_tier_not_pausable');
  assert.equal(m.pauseEligibility({ ...base, isTrial: true }).reason, 'trial_not_pausable');
  assert.equal(m.pauseEligibility({ ...base, currentlyPaused: true }).reason, 'already_paused');
  assert.equal(m.pauseEligibility({ ...base,
    history: [{ startedAt: '2027-02-20' }] }).reason, 'already_paused');
  assert.equal(m.pauseEligibility({ ...base, hasPendingTierChange: true }).reason,
    'pending_change_conflict');
  assert.throws(() => m.pauseEligibility({ ...base, tier: 'nope' }), RangeError);
});

test('已到期/宽限中不可暂停冒充续期，坏日期 fail-closed', () => {
  assert.equal(m.pauseEligibility({ ...base, today: '2027-04-02' }).reason, 'not_active');
  assert.equal(m.pauseEligibility({ ...base, startAt: '2027-03-31' }).reason, 'not_active');
  assert.equal(m.pauseEligibility({ ...base, expiresAt: '2027-02-30' }).reason, 'bad_expires_at');
  assert.equal(m.pauseEligibility({ ...base, pauseDays: 0 }).reason, 'bad_pause_days');
  assert.equal(m.pauseEligibility({ ...base, pauseDays: 31 }).reason, 'pause_too_long');
});

test('历史必须传数组，坏历史整单拒，不靠漏传重置额度', () => {
  const { history, ...noHist } = base;
  assert.equal(m.pauseEligibility(noHist).reason, 'history_required');
  assert.equal(m.pauseEligibility({ ...base, history: 'x' }).reason, 'history_required');
  assert.equal(m.pauseEligibility({ ...base,
    history: [{ startedAt: '2027-01-10', endedAt: '2027-01-01' }] }).reason, 'bad_history');
});

test('次数/累计/冷却三上限逐项判定', () => {
  const two = [{ startedAt: '2026-04-01', endedAt: '2026-04-08' },
    { startedAt: '2026-06-01', endedAt: '2026-06-08' }];
  assert.equal(m.pauseEligibility({ ...base, history: two }).reason, 'pause_count_exceeded');
  const used80 = [{ startedAt: '2026-06-01', endedAt: '2026-08-20' }];
  const over = m.pauseEligibility({ ...base, history: used80 });
  assert.equal(over.reason, 'pause_total_exceeded');
  assert.equal(over.remainingPauseDays, 10);
  assert.equal(m.pauseEligibility({ ...base, history: used80, pauseDays: 10 }).ok, true);
  const cool = m.pauseEligibility({ ...base,
    history: [{ startedAt: '2027-02-10', endedAt: '2027-02-20' }] });
  assert.equal(cool.reason, 'cooldown_not_met');
  assert.equal(cool.nextEligibleAt, '2027-03-22');
  // 窗口外旧暂停不占次数/累计
  const old = [{ startedAt: '2025-01-01', endedAt: '2025-01-20' },
    { startedAt: '2025-03-01', endedAt: '2025-03-20' }];
  assert.equal(m.pauseEligibility({ ...base, history: old }).ok, true);
});

test('状态：暂停中回落免费只读，提前恢复只顺延实际天数', () => {
  const pause = { startedAt: '2027-03-01', scheduledResumeAt: '2027-03-15' };
  const st = m.pauseState({ tier: 'medium', expiresAt: '2027-03-31',
    today: '2027-03-08', pause });
  assert.equal(st.phase, 'paused');
  assert.equal(st.effectiveTier, 'free');
  assert.equal(st.frozenRemainingDays, 30);
  assert.equal(st.pausedDaysElapsed, 7);
  assert.equal(st.pauseDaysLeft, 7);
  assert.equal(st.expiryIfResumeToday, '2027-04-07');
  assert.equal(st.projectedExpiry, '2027-04-14');
  assert.equal(st.permissions.write, false);
  assert.equal(st.dataAction, 'readonly_keep');
  const done = m.pauseState({ tier: 'medium', expiresAt: '2027-03-31',
    today: '2027-03-08', pause: { ...pause, resumedAt: '2027-03-08' } });
  assert.equal(done.phase, 'resumed');
  assert.equal(done.actualPauseDays, 7);
  assert.equal(done.unusedPauseDays, 7);
  assert.equal(done.unusedBanked, false);
  assert.equal(done.shiftedExpiry, '2027-04-07');
});

test('状态：已排未开始/到恢复日应自动恢复/管理员免费无暂停', () => {
  const pause = { startedAt: '2027-03-10', scheduledResumeAt: '2027-03-24' };
  const sched = m.pauseState({ tier: 'medium', expiresAt: '2027-03-31',
    today: '2027-03-01', pause });
  assert.equal(sched.phase, 'scheduled_pause');
  assert.equal(sched.effectiveTier, 'medium');
  const due = m.pauseState({ tier: 'medium', expiresAt: '2027-03-31',
    today: '2027-03-24', pause });
  assert.equal(due.phase, 'resume_due');
  assert.equal(due.effectiveTier, 'medium');
  assert.equal(due.shiftedExpiry, '2027-04-14');
  assert.equal(m.pauseState({ tier: 'medium', isAdmin: true,
    expiresAt: '2027-03-31', today: '2027-03-01', pause }).phase, 'admin');
  assert.equal(m.pauseState({ tier: 'free', expiresAt: '2027-03-31',
    today: '2027-03-01' }).phase, 'free');
  assert.equal(m.pauseState({ tier: 'medium', expiresAt: '2027-03-31',
    today: '2027-03-01', pause: { startedAt: '2027-03-15',
      scheduledResumeAt: '2027-03-15' } }).reason, 'bad_pause');
});

test('意图双闸：功能未开拒，开后出商店意图零收费', () => {
  assert.equal(m.validatePauseIntent(base).reason, 'pause_not_open');
  const ok = m.validatePauseIntent({ ...base, pauseOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.intent.action, 'pause_membership');
  assert.equal(ok.intent.venue, 'shop');
  assert.equal(ok.intent.charge, 0);
  assert.equal(ok.intent.price, null);
  assert.equal(ok.intent.scheduledResumeAt, '2027-03-15');
  assert.equal(ok.intent.projectedExpiry, '2027-04-14');
});

test('提醒点：开始/恢复前/恢复日，只算点不发送', () => {
  const r = m.pauseReminderSchedule({ startedAt: '2027-03-01',
    scheduledResumeAt: '2027-03-15' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.points.map((p) => p.date + ':' + p.kind), [
    '2027-03-01:pause_start', '2027-03-12:before_resume',
    '2027-03-14:before_resume', '2027-03-15:resume_day']);
  assert.equal(m.pauseReminderSchedule({ startedAt: '2027-03-15',
    scheduledResumeAt: '2027-03-15' }).ok, false);
});

test('动作面：恢复随时放行、延长有界、暂停中写/续拒、删数据恒拒', () => {
  const ctx = { tier: 'medium', expiresAt: '2027-03-31', today: '2027-03-08',
    pause: { startedAt: '2027-03-01', scheduledResumeAt: '2027-03-15' },
    history: [] };
  const resume = m.validatePauseAction({ ...ctx, action: 'resume' });
  assert.equal(resume.ok, true);
  assert.equal(resume.shiftedExpiry, '2027-04-07');
  assert.equal(resume.unusedBanked, false);
  const ext = m.validatePauseAction({ ...ctx, action: 'extend_pause', extraDays: 7 });
  assert.equal(ext.ok, true);
  assert.equal(ext.scheduledResumeAt, '2027-03-22');
  assert.equal(ext.projectedExpiry, '2027-04-21');
  assert.equal(m.validatePauseAction({ ...ctx, action: 'extend_pause',
    extraDays: 17 }).reason, 'pause_too_long');
  const { history, ...noHist } = ctx;
  assert.equal(m.validatePauseAction({ ...noHist, action: 'extend_pause',
    extraDays: 7 }).reason, 'history_required');
  assert.equal(m.validatePauseAction({ ...ctx, action: 'write' }).reason, 'paused_readonly');
  assert.equal(m.validatePauseAction({ ...ctx, action: 'read' }).ok, true);
  assert.equal(m.validatePauseAction({ ...ctx, action: 'export' }).ok, true);
  assert.equal(m.validatePauseAction({ ...ctx, action: 'renew' }).reason,
    'resume_before_renew');
  assert.equal(m.validatePauseAction({ ...ctx, action: 'delete_data' }).reason,
    'never_auto_delete');
  assert.equal(m.validatePauseAction({ ...ctx, action: 'indefinite' }).reason,
    'indefinite_pause_forbidden');
  assert.equal(m.validatePauseAction({ tier: 'medium', expiresAt: '2027-03-31',
    today: '2027-03-01', action: 'resume' }).reason, 'not_paused');
});

test('公共面无内部方法名，暂停永不指市场', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'pause_check.js'), 'utf8');
  assert.equal(/八维|判决器|军师|gw\.|octafuse/i.test(src), false);
  assert.equal(/venue:\s*'market'/.test(src), false);
});
