'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  validateFreezePolicy, freezeDecision, unfreezeDecision,
  freezeState, validateFreezeIntent, validateFreezeAction,
} = require('../src/lib/freeze_check.js');

const base = { accountId: 'u1', tier: 'medium', today: '2026-12-24',
  expiresAt: '2027-01-24', reason: 'security_risk', noticeSent: true,
  freezeHistory: [] };

test('策略：无限期/删数据/冻结收费/吃已付天数/无申诉恒拒，复核期有界', () => {
  assert.equal(validateFreezePolicy().ok, true);
  assert.equal(validateFreezePolicy().maxFreezeDays, 30);
  assert.equal(validateFreezePolicy({ indefiniteFreeze: true }).reason, 'indefinite_freeze_forbidden');
  assert.equal(validateFreezePolicy({ deleteDataOnFreeze: true }).reason, 'never_auto_delete');
  assert.equal(validateFreezePolicy({ chargeDuringFreeze: true }).reason, 'no_charge_during_freeze');
  assert.equal(validateFreezePolicy({ consumePaidDays: true }).reason, 'paid_days_must_freeze');
  assert.equal(validateFreezePolicy({ appealChannel: false }).reason, 'appeal_channel_required');
  assert.equal(validateFreezePolicy({ maxFreezeDays: 181 }).reason, 'bad_max_freeze_days');
  assert.equal(validateFreezePolicy({ maxFreezeDays: 0 }).reason, 'bad_max_freeze_days');
});

test('冻结判定：复核期/已付天数冻结/续费暂停不扣/只读保留/申诉开放', () => {
  const d = freezeDecision({ ...base, autoRenewEnabled: true });
  assert.equal(d.decision, 'freeze_now');
  assert.equal(d.frozenAt, '2026-12-24');
  assert.equal(d.reviewBy, '2027-01-23');
  assert.equal(d.remainingPaidDays, 31);
  assert.equal(d.paidDaysFrozen, true);
  assert.equal(d.autoRenewDuringFreeze, 'paused_no_charge');
  assert.equal(d.dataAfter, 'readonly_keep');
  assert.equal(d.appeal, 'open');
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.equal(d.idempotencyKey, 'freeze:u1:2026-12-24:security_risk');
});

test('原因须明示四类；复核期超上限拒；免费档也可冻（安全）', () => {
  assert.equal(freezeDecision({ ...base, reason: 'because' }).reason, 'bad_freeze_reason');
  assert.equal(freezeDecision({ ...base, freezeDays: 31 }).reason, 'bad_freeze_days');
  const free = freezeDecision({ ...base, tier: 'free', expiresAt: null, freezeDays: 7 });
  assert.equal(free.decision, 'freeze_now');
  assert.equal(free.remainingPaidDays, null);
  assert.equal(free.reviewBy, '2026-12-31');
});

test('通知：未通知拒；安全紧急可先冻后通知明标；非安全不许紧急', () => {
  assert.equal(freezeDecision({ ...base, noticeSent: false }).reason, 'notice_required');
  const urgent = freezeDecision({ ...base, noticeSent: false, urgentSecurity: true });
  assert.equal(urgent.decision, 'freeze_now');
  assert.equal(urgent.notice, 'urgent_after_freeze');
  assert.equal(freezeDecision({ ...base, reason: 'violation_review',
    noticeSent: false, urgentSecurity: true }).reason, 'urgent_only_for_security');
});

test('管理员超集本件不冻；未知档抛错；历史必须传数组未知拒绝', () => {
  assert.equal(freezeDecision({ ...base, isAdmin: true }).reason,
    'admin_superset_needs_higher_authority');
  assert.throws(() => freezeDecision({ ...base, tier: 'vip' }), RangeError);
  const { freezeHistory, ...noHist } = base;
  assert.equal(freezeDecision(noHist).reason, 'freeze_history_unknown');
  assert.equal(freezeDecision({ ...base, freezeHistory: [
    { freezeId: 'f1', frozenAt: '2027-01-01', applied: true }] }).reason,
    'bad_freeze_history');
  assert.equal(freezeDecision({ ...base, freezeHistory: [
    { freezeId: 'f1', frozenAt: '2026-12-01', applied: true },
    { freezeId: 'f1', frozenAt: '2026-12-02', applied: true }] }).reason,
    'bad_freeze_history');
});

test('已冻结幂等：不重复冻结不叠加复核期，超期明标', () => {
  const d = freezeDecision({ ...base, existingFreeze: {
    freezeId: 'f1', frozenAt: '2026-12-20', reviewBy: '2027-01-19' } });
  assert.equal(d.decision, 'already_frozen');
  assert.equal(d.duplicate, true);
  assert.equal(d.reviewOverdue, false);
  const overdue = freezeDecision({ ...base, existingFreeze: {
    freezeId: 'f1', frozenAt: '2026-11-01', reviewBy: '2026-12-01' } });
  assert.equal(overdue.reviewOverdue, true);
});

test('解冻：到期按实际冻结天数顺延，已付不丢，续费同意不自动恢复', () => {
  const d = unfreezeDecision({ accountId: 'u1', tier: 'medium',
    today: '2026-12-24', expiresAt: '2027-01-24',
    existingFreeze: { freezeId: 'f1', frozenAt: '2026-12-14',
      reviewBy: '2027-01-13' },
    reviewOutcome: 'cleared', unfreezeHistory: [] });
  assert.equal(d.decision, 'unfreeze_now');
  assert.equal(d.frozenDays, 10);
  assert.equal(d.expiresAtAfter, '2027-02-03');
  assert.equal(d.effectiveTierAfter, 'medium');
  assert.equal(d.dataAfter, 'writable_restored');
  assert.equal(d.autoRenewAfter, 'not_restored_without_consent');
  assert.equal(d.idempotencyKey, 'unfreeze:u1:f1');
});

test('解冻闸：未复核/违规成立转人工/未冻结/历史未知全拒，幂等不二次顺延', () => {
  const u = { accountId: 'u1', tier: 'medium', today: '2026-12-24',
    expiresAt: '2027-01-24',
    existingFreeze: { freezeId: 'f1', frozenAt: '2026-12-14',
      reviewBy: '2027-01-13' },
    reviewOutcome: 'cleared', unfreezeHistory: [] };
  assert.equal(unfreezeDecision({ ...u, reviewOutcome: 'pending' }).reason,
    'review_not_cleared');
  assert.equal(unfreezeDecision({ ...u, reviewOutcome: 'confirmed' }).reason,
    'confirmed_needs_manual_disposition');
  assert.equal(unfreezeDecision({ ...u, existingFreeze: null }).reason, 'not_frozen');
  const { unfreezeHistory, ...noHist } = u;
  assert.equal(unfreezeDecision(noHist).reason, 'unfreeze_history_unknown');
  const dup = unfreezeDecision({ ...u, unfreezeHistory: [
    { freezeId: 'f1', unfrozenAt: '2026-12-20', applied: true }] });
  assert.equal(dup.decision, 'already_unfrozen');
  assert.equal(dup.duplicate, true);
});

test('状态派生：active/frozen/review_overdue/admin', () => {
  assert.equal(freezeState({ tier: 'medium', today: '2026-12-24' }).phase, 'active');
  const frozen = freezeState({ tier: 'medium', today: '2026-12-24',
    existingFreeze: { freezeId: 'f1', frozenAt: '2026-12-20',
      reviewBy: '2027-01-19' } });
  assert.equal(frozen.phase, 'frozen');
  assert.equal(frozen.frozenDaysSoFar, 4);
  assert.equal(frozen.data, 'readonly_keep');
  const overdue = freezeState({ tier: 'medium', today: '2026-12-24',
    existingFreeze: { freezeId: 'f1', frozenAt: '2026-11-01',
      reviewBy: '2026-12-01' } });
  assert.equal(overdue.phase, 'review_overdue');
  assert.equal(overdue.note, 'review_or_unfreeze_now');
  assert.equal(freezeState({ tier: 'advanced', isAdmin: true,
    today: '2026-12-24' }).phase, 'admin');
});

test('意图双闸 fail-closed：功能未开拒，已冻结不冒充新冻结', () => {
  assert.equal(validateFreezeIntent(base).reason, 'freeze_not_open');
  const ok = validateFreezeIntent({ ...base, freezeOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.reviewBy, '2027-01-23');
  assert.equal(ok.price, null);
  assert.equal(validateFreezeIntent({ ...base, freezeOpen: true,
    existingFreeze: { freezeId: 'f1', frozenAt: '2026-12-20',
      reviewBy: '2027-01-19' } }).reason, 'already_frozen');
});

test('冻结期动作：只读/导出/申诉放行，写/购/续/转账/扣款拒，删数据恒拒', () => {
  const frozen = { tier: 'medium', today: '2026-12-24',
    existingFreeze: { freezeId: 'f1', frozenAt: '2026-12-20',
      reviewBy: '2027-01-19' } };
  for (const a of ['read', 'export_data', 'appeal', 'request_unfreeze']) {
    assert.equal(validateFreezeAction({ ...frozen, action: a }).ok, true, a);
  }
  for (const a of ['write', 'purchase', 'renew', 'transfer', 'charge']) {
    assert.equal(validateFreezeAction({ ...frozen, action: a }).reason,
      'account_frozen', a);
  }
  assert.equal(validateFreezeAction({ ...frozen, action: 'delete_data' }).reason,
    'never_auto_delete');
  assert.equal(validateFreezeAction({ tier: 'medium', today: '2026-12-24',
    action: 'write' }).ok, true);
});

test('公共面无内部方法名、无市场误指', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'freeze_check.js'), 'utf8');
  assert.equal(/八维|判决器|军师/.test(src), false);
  const d = freezeDecision(base);
  assert.equal(JSON.stringify(d).includes('market'), false);
});
