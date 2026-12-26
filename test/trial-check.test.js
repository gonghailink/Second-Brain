'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/trial_check.js');

const intent = {
  currentTier: 'free', targetTier: 'medium', today: '2027-01-01',
  trialHistory: [], emailVerified: true,
};
const active = { tier: 'medium', startedAt: '2027-01-01', today: '2027-01-03' };

test('策略校验：默认 7 天，0/小数/超上限/坏重复策略/自动转化判错', () => {
  assert.deepEqual(m.validateTrialPolicy({}),
    { ok: true, trialDays: 7, repeatPolicy: 'once_per_account',
      autoConvert: false, requirePaymentMethod: false, price: null });
  for (const d of [0, -1, 1.5, 31, '7', null]) {
    assert.equal(m.validateTrialPolicy({ trialDays: d }).ok, false, String(d));
  }
  assert.equal(m.validateTrialPolicy({ repeatPolicy: 'unlimited' }).reason, 'bad_repeat_policy');
  assert.equal(m.validateTrialPolicy({ autoConvert: true }).reason, 'auto_convert_not_allowed');
});

test('开试意图：7 天含首日，权益对版，不绑卡不自动扣款', () => {
  const r = m.validateTrialIntent(intent);
  assert.equal(r.ok, true);
  assert.equal(r.intent.venue, 'shop');
  assert.equal(r.intent.startedAt, '2027-01-01');
  assert.equal(r.intent.endsAt, '2027-01-07');
  assert.equal(r.intent.charge, 0);
  assert.equal(r.intent.autoConvert, false);
  assert.equal(r.intent.price, null);
  assert.deepEqual(r.intent.entitlements, { storage: '1G', chartCount: 6, deepData: false });
});

test('防薅：默认一账号一次，换档轮试也拒；按档策略只拒同档', () => {
  const hist = [{ tier: 'entry', startedAt: '2026-12-01', endsAt: '2026-12-07' }];
  assert.equal(m.validateTrialIntent({ ...intent, trialHistory: hist }).reason, 'already_trialed');
  assert.equal(m.validateTrialIntent(
    { ...intent, trialHistory: hist, repeatPolicy: 'once_per_tier' }).ok, true);
  const same = [{ tier: 'medium', startedAt: '2026-12-01', endsAt: '2026-12-07' }];
  assert.equal(m.validateTrialIntent(
    { ...intent, trialHistory: same, repeatPolicy: 'once_per_tier' }).reason, 'already_trialed');
});

test('历史未知/进行中/坏历史 fail-closed，不许漏传重置', () => {
  const { trialHistory, ...noHist } = intent;
  assert.equal(m.validateTrialIntent(noHist).reason, 'trial_history_unknown');
  const running = [{ tier: 'entry', startedAt: '2026-12-30', endsAt: '2027-01-05' }];
  assert.equal(m.validateTrialIntent({ ...intent, trialHistory: running }).reason, 'trial_in_progress');
  assert.equal(m.validateTrialIntent(
    { ...intent, trialHistory: [{ tier: 'vip', startedAt: '2026-12-01' }] }).reason,
    'bad_trial_history');
});

test('资格闸：管理员/免费目标/已同档或更高/邮箱未验证全拒', () => {
  assert.equal(m.validateTrialIntent({ ...intent, isAdmin: true }).reason, 'admin_superset');
  assert.equal(m.validateTrialIntent({ ...intent, targetTier: 'free' }).reason,
    'free_tier_not_trialable');
  assert.equal(m.validateTrialIntent({ ...intent, currentTier: 'medium' }).reason,
    'already_current_or_higher');
  assert.equal(m.validateTrialIntent({ ...intent, currentTier: 'advanced' }).reason,
    'already_current_or_higher');
  assert.equal(m.validateTrialIntent({ ...intent, emailVerified: false }).reason,
    'email_not_verified');
  assert.equal(m.validateTrialIntent({ ...intent, targetTier: 'vip' }).reason, 'unknown_tier');
  assert.equal(m.validateTrialIntent({ ...intent, today: '2027-02-30' }).reason, 'bad_today');
});

test('试用状态：active 有效档为试用档，daysLeft 对版', () => {
  const s = m.trialState(active);
  assert.equal(s.phase, 'active');
  assert.equal(s.effectiveTier, 'medium');
  assert.equal(s.endsAt, '2027-01-07');
  assert.equal(s.daysLeft, 4);
  assert.equal(s.permissions.write, true);
  assert.equal(m.trialState({ ...active, today: '2026-12-31' }).phase, 'not_started');
});

test('到期/取消回落免费：只读保留不删，转化去商店', () => {
  const s = m.trialState({ ...active, today: '2027-01-08' });
  assert.equal(s.phase, 'expired_fallback');
  assert.equal(s.effectiveTier, 'free');
  assert.equal(s.dataAction, 'readonly_keep');
  assert.equal(s.permissions.write, false);
  assert.equal(s.convertVenue, 'shop');
  const c = m.trialState({ ...active, today: '2027-01-04', cancelledAt: '2027-01-04' });
  assert.equal(c.phase, 'cancelled_fallback');
  assert.equal(c.dataAction, 'readonly_keep');
  // 最后一天仍 active，次日才回落
  assert.equal(m.trialState({ ...active, today: '2027-01-07' }).phase, 'active');
});

test('已转化/管理员/坏日期状态判定', () => {
  const s = m.trialState({ ...active, today: '2027-01-05', convertedAt: '2027-01-05' });
  assert.equal(s.phase, 'converted');
  assert.equal(s.effectiveTier, 'medium');
  assert.equal(m.trialState({ ...active, isAdmin: true }).phase, 'admin');
  assert.equal(m.trialState({ ...active, startedAt: '2027-02-30' }).ok, false);
  assert.equal(m.trialState({ tier: 'free', startedAt: '2027-01-01', today: '2027-01-01' }).ok, false);
  assert.throws(() => m.trialState({ tier: 'vip', startedAt: '2027-01-01', today: '2027-01-01' }),
    RangeError);
});

test('提醒点：首日/到期前/最后一天/回落日升序，venue 恒商店', () => {
  const r = m.trialReminderSchedule({ startedAt: '2027-01-01' });
  assert.deepEqual(r.points.map((p) => p.kind),
    ['trial_start', 'before_trial_end', 'before_trial_end', 'trial_last_day', 'fallback_day']);
  assert.equal(r.points[0].date, '2027-01-01');
  assert.equal(r.points.at(-1).date, '2027-01-08');
  assert.equal(r.venue, 'shop');
  // 提醒天数超出试用期不生成试用开始前的点
  const r2 = m.trialReminderSchedule({ startedAt: '2027-01-01', remindBeforeDays: [30] });
  assert.equal(r2.points.some((p) => p.kind === 'before_trial_end'), false);
});

test('转化校验：price=null/支付未开 fail-closed，合成价仅验逻辑', () => {
  assert.equal(m.validateTrialConversion({ tier: 'medium', durationMonths: 12 }).reason,
    'price_pending');
  assert.equal(m.validateTrialConversion(
    { tier: 'medium', durationMonths: 12, monthlyPrice: 20 }).reason, 'payment_not_open');
  const r = m.validateTrialConversion(
    { tier: 'medium', durationMonths: 12, monthlyPrice: 20, paymentOpen: true });
  assert.equal(r.ok, true);
  assert.equal(r.intent.venue, 'shop');
  assert.equal(r.intent.amount, 200); // 年付 10/12 口径同 shop_logic
  assert.equal(m.validateTrialConversion({ tier: 'medium', durationMonths: 2 }).reason,
    'unknown_duration');
  assert.equal(m.validateTrialConversion({ tier: 'medium', durationMonths: 1, isAdmin: true }).reason,
    'admin_superset');
});

test('动作校验：试用内读写放行，延长/重开/删恒拒，回落写拒', () => {
  assert.equal(m.validateTrialAction({ ...active, action: 'write' }).ok, true);
  assert.deepEqual(m.validateTrialAction({ ...active, action: 'convert' }),
    { ok: true, phase: 'active', venue: 'shop' });
  assert.equal(m.validateTrialAction({ ...active, action: 'cancel' }).fallbackTier, 'free');
  assert.equal(m.validateTrialAction({ ...active, action: 'extend_trial' }).reason,
    'trial_not_extendable');
  assert.equal(m.validateTrialAction({ ...active, action: 'restart_trial' }).reason,
    'already_trialed');
  assert.equal(m.validateTrialAction({ ...active, action: 'delete_data' }).reason,
    'never_auto_delete');
  const expired = { ...active, today: '2027-01-09' };
  assert.equal(m.validateTrialAction({ ...expired, action: 'write' }).reason,
    'trial_fallback_readonly');
  assert.equal(m.validateTrialAction({ ...expired, action: 'read' }).ok, true);
  assert.equal(m.validateTrialAction({ ...active, action: 'hack' }).reason, 'unknown_action');
});

test('公共面无内部方法名、无市场转化', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'trial_check.js'), 'utf8');
  assert.equal(/八维|market/i.test(src), false);
});
