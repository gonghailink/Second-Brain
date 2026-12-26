'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/renew_check.js');

// 合成会员仅验逻辑，明标非定价决定：中级档 2027-03-31 到期
const base = { tier: 'medium', expiresAt: '2027-03-31', today: '2027-03-01',
  durationMonths: 12, renewalHistory: [] };

test('策略：自动续费默认关不可默认勾选，叠加上限与重试间隔有界', () => {
  assert.deepEqual(m.validateRenewPolicy({}),
    { ok: true, autoRenewDefault: false, maxAdvanceMonths: 24, retryOffsetsDays: [1, 3, 7] });
  assert.equal(m.validateRenewPolicy({ autoRenewDefault: true }).reason,
    'auto_renew_must_opt_in');
  for (const p of [{ maxAdvanceMonths: 0 }, { maxAdvanceMonths: 37 },
                   { maxAdvanceMonths: 12.5 }]) {
    assert.equal(m.validateRenewPolicy(p).reason, 'bad_max_advance_months');
  }
  for (const p of [{ retryOffsetsDays: [3, 3] }, { retryOffsetsDays: [0] },
                   { retryOffsetsDays: 'x' }]) {
    assert.equal(m.validateRenewPolicy(p).reason, 'bad_retry_offsets');
  }
});

test('未到期续费：从到期日叠加不丢已付天数', () => {
  const el = m.renewEligibility(base);
  assert.equal(el.ok, true);
  assert.equal(el.phase, 'active');
  assert.equal(el.baseDate, '2027-03-31');
  assert.equal(el.newExpiry, '2028-03-31');
  assert.equal(el.daysLeft, 30);
  assert.equal(el.restoresWrite, false);
  assert.equal(el.venue, 'shop');
});

test('宽限/过期后续：从今天起算不倒签，付款恢复写', () => {
  const grace = m.renewEligibility({ ...base, today: '2027-04-05',
    durationMonths: 1, graceDays: 7 });
  assert.equal(grace.phase, 'grace_readonly');
  assert.equal(grace.baseDate, '2027-04-05');
  assert.equal(grace.newExpiry, '2027-05-05');
  assert.equal(grace.restoresWrite, true);
  const expired = m.renewEligibility({ ...base, today: '2027-06-15', durationMonths: 3 });
  assert.equal(expired.phase, 'expired');
  assert.equal(expired.baseDate, '2027-06-15');
  assert.equal(expired.newExpiry, '2027-09-15');
  assert.ok(expired.gapDays > 0);
});

test('资格闸：管理员/免费档/未知时长/坏日期全拒，未知档抛错', () => {
  assert.equal(m.renewEligibility({ ...base, isAdmin: true }).reason, 'admin_superset');
  assert.equal(m.renewEligibility({ ...base, tier: 'free' }).reason,
    'free_tier_not_renewable');
  assert.equal(m.renewEligibility({ ...base, durationMonths: 2 }).reason, 'unknown_duration');
  assert.equal(m.renewEligibility({ ...base, expiresAt: '2027-02-30' }).reason,
    'bad_expires_at');
  assert.throws(() => m.renewEligibility({ ...base, tier: 'vip' }), RangeError);
});

test('提前叠加上限：叠太远拒，调上限可放行', () => {
  const far = { ...base, expiresAt: '2028-06-30' }; // 还剩约 16 个月再续一年
  assert.equal(m.renewEligibility(far).reason, 'exceeds_max_advance');
  assert.equal(m.renewEligibility({ ...far, maxAdvanceMonths: 36 }).ok, true);
});

test('幂等：历史未知拒，同订单已生效不二次叠加', () => {
  const noHist = { ...base }; delete noHist.renewalHistory;
  assert.equal(m.renewEligibility(noHist).reason, 'renewal_history_unknown');
  const dup = m.renewEligibility({ ...base, orderId: 'ord-1',
    renewalHistory: [{ orderId: 'ord-1', applied: true }] });
  assert.equal(dup.reason, 'duplicate_renewal');
  assert.equal(dup.charge, 0);
  // 未生效的历史不挡新单
  assert.equal(m.renewEligibility({ ...base, orderId: 'ord-2',
    renewalHistory: [{ orderId: 'ord-2', applied: false }] }).ok, true);
});

test('待生效变更冲突：不取消不续，确认取消才放行', () => {
  assert.equal(m.renewEligibility({ ...base, pendingChangeTier: 'entry' }).reason,
    'pending_change_conflict');
  const el = m.renewEligibility({ ...base, pendingChangeTier: 'entry',
    cancelPendingChange: true });
  assert.equal(el.ok, true);
  assert.equal(el.cancelsPendingChange, true);
});

test('自动续费同意：默认关，明示同意+时刻+支付方式缺一不可', () => {
  assert.deepEqual(m.validateAutoRenewConsent({ tier: 'medium' }),
    { ok: true, autoRenew: false, reason: 'auto_renew_off' });
  const want = { tier: 'medium', enabled: true, durationMonths: 12,
    today: '2027-03-01', consentedAt: '2027-03-01', paymentMethodOnFile: true };
  assert.equal(m.validateAutoRenewConsent(want).reason, 'explicit_consent_required');
  assert.equal(m.validateAutoRenewConsent({ ...want, explicitConsent: true,
    paymentMethodOnFile: false }).reason, 'payment_method_required');
  assert.equal(m.validateAutoRenewConsent({ ...want, explicitConsent: true,
    consentedAt: '2027-03-02' }).reason, 'consent_in_future');
  const ok = m.validateAutoRenewConsent({ ...want, explicitConsent: true });
  assert.equal(ok.autoRenew, true);
  assert.equal(ok.cancelAnytime, true);
});

test('自动续费日程：提醒/扣款/重试不越宽限末日，未同意无日程', () => {
  const on = { tier: 'medium', enabled: true, explicitConsent: true,
    durationMonths: 12, today: '2027-03-01', consentedAt: '2027-03-01',
    paymentMethodOnFile: true, expiresAt: '2027-03-31', graceDays: 7 };
  const s = m.autoRenewSchedule(on);
  assert.equal(s.scheduled, true);
  assert.deepEqual(s.points.map((p) => p.date + '|' + p.kind), [
    '2027-03-24|before_charge', '2027-03-30|before_charge',
    '2027-03-31|charge_attempt',
    '2027-04-01|retry', '2027-04-03|retry', '2027-04-07|retry',
  ]);
  assert.equal(m.autoRenewSchedule({ tier: 'medium', expiresAt: '2027-03-31' }).scheduled,
    false);
});

test('续费意图双闸：价格待定/支付未开拒，手动续不顺带自动续', () => {
  assert.equal(m.validateRenewIntent({ ...base, monthlyPrice: null,
    paymentOpen: true }).reason, 'price_pending');
  assert.equal(m.validateRenewIntent({ ...base, monthlyPrice: 10.123,
    paymentOpen: true }).reason, 'price_pending');
  assert.equal(m.validateRenewIntent({ ...base, monthlyPrice: 10,
    paymentOpen: false }).reason, 'payment_not_open');
  const ok = m.validateRenewIntent({ ...base, monthlyPrice: 10, paymentOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.intent.venue, 'shop');
  assert.equal(ok.intent.amount, 100); // 年付 10/12 合成价仅验逻辑
  assert.equal(ok.intent.newExpiry, '2028-03-31');
  assert.equal(ok.intent.autoRenew, false);
  // 想顺带开自动续但没同意，整单拒
  assert.equal(m.validateRenewIntent({ ...base, monthlyPrice: 10, paymentOpen: true,
    enableAutoRenew: true }).reason, 'explicit_consent_required');
});

test('动作面：取消自动续随时放行不罚没，倒签/删数据恒拒', () => {
  const cancel = m.validateRenewAction({ tier: 'medium', action: 'cancel_auto_renew' });
  assert.equal(cancel.ok, true);
  assert.equal(cancel.keepsCurrentExpiry, true);
  assert.equal(m.validateRenewAction({ tier: 'medium', action: 'backdate' }).reason,
    'backdating_forbidden');
  assert.equal(m.validateRenewAction({ tier: 'medium', action: 'delete_data' }).reason,
    'never_auto_delete');
  assert.equal(m.validateRenewAction({ tier: 'medium', action: 'enable_auto_renew',
    durationMonths: 12, today: '2027-03-01', consentedAt: '2027-03-01',
    paymentMethodOnFile: true }).reason, 'explicit_consent_required');
});

test('公共面无内部方法名，续费永不指市场', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'renew_check.js'), 'utf8');
  assert.equal(/八维/.test(src), false);
  assert.equal(/venue:\s*'market'|venueFor\('market'\)/.test(src), false);
});
