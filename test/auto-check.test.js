'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/auto_check.js');

// 合成会员仅验逻辑，明标非定价决定：中级档 2027-03-31 到期、已同意自动续
const base = { accountId: 'acct-1', tier: 'medium', durationMonths: 12,
  expiresAt: '2027-03-31', today: '2027-03-31', autoRenewEnabled: true,
  consentedMonthlyPrice: 10, currentMonthlyPrice: 10,
  notifiedAt: '2027-03-24', paymentMethodOnFile: true,
  paymentOpen: true, attemptHistory: [] };
const failed = (attemptDate) =>
  ({ cycleId: '2027-03-31', attemptDate, outcome: 'failed' });

test('策略：重试承续费口径，尝试有界、零通知/涨价免同意/提前扣恒拒', () => {
  assert.deepEqual(m.validateAutoPolicy({}),
    { ok: true, retryOffsetsDays: [1, 3, 7], maxAttempts: 4, minNoticeDays: 1,
      priceChangeReconsent: true, chargeBeforeDue: false });
  assert.equal(m.validateAutoPolicy({ minNoticeDays: 0 }).reason, 'bad_min_notice_days');
  assert.equal(m.validateAutoPolicy({ maxAttempts: 5 }).reason, 'bad_max_attempts');
  assert.equal(m.validateAutoPolicy({ maxAttempts: 0 }).reason, 'bad_max_attempts');
  assert.equal(m.validateAutoPolicy({ priceChangeReconsent: false }).reason,
    'price_change_reconsent_required');
  assert.equal(m.validateAutoPolicy({ chargeBeforeDue: true }).reason,
    'early_charge_forbidden');
  assert.equal(m.validateAutoPolicy({ retryOffsetsDays: [3, 3] }).reason,
    'bad_retry_offsets');
});

test('到期日可扣：金额对版、幂等键确定、新到期锚定旧到期叠加', () => {
  const d = m.autoChargeDecision(base);
  assert.equal(d.decision, 'charge');
  assert.equal(d.amount, 100); // 年付 10/12，合成价仅验逻辑
  assert.equal(d.attemptNumber, 1);
  assert.equal(d.catchUp, false);
  assert.equal(d.idempotencyKey, 'auto:acct-1:2027-03-31:1');
  assert.equal(d.newExpiry, '2028-03-31');
  assert.equal(d.venue, 'shop');
});

test('未到期只等不扣，提前扣款动作恒拒', () => {
  const d = m.autoChargeDecision({ ...base, today: '2027-03-30' });
  assert.equal(d.decision, 'wait');
  assert.equal(d.reason, 'not_due');
  assert.equal(d.nextAttemptDate, '2027-03-31');
  assert.equal(m.validateAutoAction({ ...base, today: '2027-03-30',
    action: 'charge_now' }).reason, 'early_charge_forbidden');
  assert.equal(m.autoState({ ...base, today: '2027-03-30' }).state, 'scheduled');
});

test('没同意/已取消/冻结/待落档位变更，一律不扣', () => {
  assert.equal(m.autoChargeDecision({ ...base, autoRenewEnabled: false }).reason,
    'auto_renew_off');
  const cancelled = m.autoChargeDecision({ ...base, cancelledAt: '2027-03-15' });
  assert.equal(cancelled.reason, 'cancelled');
  assert.equal(cancelled.keepsCurrentExpiry, true);
  assert.equal(m.autoChargeDecision({ ...base, cancelledAt: '2027-04-01' }).reason,
    'cancel_scheduled');
  assert.equal(m.autoChargeDecision({ ...base, accountFrozen: true }).reason,
    'account_frozen');
  assert.equal(m.autoChargeDecision({ ...base, pendingChangeTier: 'entry' }).reason,
    'pending_change_first');
  assert.equal(m.autoState({ ...base, autoRenewEnabled: false }).state, 'off');
});

test('价格闸：待定不扣、涨价没重新同意不扣、降价按低价扣', () => {
  assert.equal(m.autoChargeDecision({ ...base, currentMonthlyPrice: null }).reason,
    'price_pending');
  assert.equal(m.autoChargeDecision({ ...base, paymentOpen: false }).reason,
    'payment_not_open');
  const raised = m.autoChargeDecision({ ...base, currentMonthlyPrice: 12 });
  assert.equal(raised.reason, 'price_changed_reconsent_required');
  assert.equal(raised.consentedAmount, 100);
  assert.equal(raised.currentAmount, 120);
  assert.equal(m.autoChargeDecision({ ...base, currentMonthlyPrice: 12,
    priceChangeReconsented: true }).decision, 'charge');
  assert.equal(m.autoChargeDecision({ ...base, currentMonthlyPrice: 8 }).amount, 80);
  assert.equal(m.autoChargeDecision({ ...base, consentedMonthlyPrice: null }).reason,
    'consented_price_unknown');
});

test('通知与支付方式闸：没提前通知/通知太晚/无卡/卡过期不扣', () => {
  assert.equal(m.autoChargeDecision({ ...base, notifiedAt: undefined }).reason,
    'notice_required');
  assert.equal(m.autoChargeDecision({ ...base, notifiedAt: '2027-03-31' }).reason,
    'notice_too_late');
  assert.equal(m.autoChargeDecision({ ...base, notifiedAt: '2027-03-30' }).decision,
    'charge'); // 提前 1 天刚好过线
  assert.equal(m.autoChargeDecision({ ...base, paymentMethodOnFile: false }).reason,
    'payment_method_required');
  assert.equal(m.autoChargeDecision({ ...base,
    paymentMethodExpiresAt: '2027-03-30' }).reason, 'payment_method_expired');
  assert.equal(m.autoChargeDecision({ ...base,
    paymentMethodExpiresAt: '2027-03-31' }).decision, 'charge');
});

test('重试日程：失败后按 1/3/7 天重试，非日程日只等', () => {
  const h1 = [failed('2027-03-31')];
  const wait = m.autoChargeDecision({ ...base, today: '2027-04-02',
    attemptHistory: h1 });
  // 04-01 是重试日但没尝试记录：宽限内补扣一次，不静默跳过
  assert.equal(wait.decision, 'charge');
  assert.equal(wait.catchUp, true);
  assert.equal(wait.attemptNumber, 2);
  const h2 = [...h1, failed('2027-04-01')];
  const retryWait = m.autoChargeDecision({ ...base, today: '2027-04-02',
    attemptHistory: h2 });
  assert.equal(retryWait.decision, 'wait');
  assert.equal(retryWait.reason, 'retry_not_due');
  assert.equal(retryWait.nextAttemptDate, '2027-04-03');
  assert.equal(m.autoState({ ...base, today: '2027-04-02',
    attemptHistory: h2 }).state, 'retry_wait');
});

test('尝试耗尽/宽限结束：停扣回落只读保留，永不删数据', () => {
  const all = [failed('2027-03-31'), failed('2027-04-01'),
    failed('2027-04-03'), failed('2027-04-07')];
  const exhausted = m.autoChargeDecision({ ...base, today: '2027-04-07',
    attemptHistory: all });
  assert.equal(exhausted.reason, 'attempts_exhausted');
  assert.equal(exhausted.fallback, 'grace_readonly');
  assert.equal(exhausted.dataAction, 'readonly_keep');
  assert.equal(exhausted.neverDelete, true);
  const late = m.autoChargeDecision({ ...base, today: '2027-04-20',
    attemptHistory: [failed('2027-03-31')] });
  assert.equal(late.reason, 'grace_ended');
  assert.equal(late.fallback, 'expired_fallback');
  assert.equal(m.autoState({ ...base, today: '2027-04-07',
    attemptHistory: all }).state, 'exhausted_fallback');
});

test('幂等账：扣成功过不重复扣，账目坏/历史未知停手不猜', () => {
  const done = m.autoChargeDecision({ ...base, today: '2027-04-01',
    attemptHistory: [{ cycleId: '2027-03-31', attemptDate: '2027-03-31',
      outcome: 'success' }] });
  assert.equal(done.reason, 'already_charged');
  assert.equal(done.duplicate, true);
  assert.equal(done.charge, 0);
  assert.equal(m.autoChargeDecision({ ...base, attemptHistory: undefined }).reason,
    'attempt_history_unknown');
  assert.equal(m.autoChargeDecision({ ...base, today: '2027-04-01',
    attemptHistory: [failed('2027-03-30')] }).reason, 'invalid_attempt_history');
  assert.equal(m.autoChargeDecision({ ...base,
    attemptHistory: [failed('2027-03-31'), failed('2027-03-31')] }).reason,
    'invalid_attempt_history');
  // 上一周期尝试不污染本周期
  assert.equal(m.autoChargeDecision({ ...base, attemptHistory:
    [{ cycleId: '2026-03-31', attemptDate: '2026-03-31', outcome: 'success' }] })
    .decision, 'charge');
});

test('资格闸：管理员/免费档/未知时长/坏日期全拒，未知档抛错', () => {
  assert.equal(m.autoChargeDecision({ ...base, isAdmin: true }).reason, 'admin_superset');
  assert.equal(m.autoChargeDecision({ ...base, tier: 'free' }).reason,
    'free_tier_not_renewable');
  assert.equal(m.autoChargeDecision({ ...base, durationMonths: 2 }).reason,
    'unknown_duration');
  assert.equal(m.autoChargeDecision({ ...base, expiresAt: '2027-02-30' }).reason,
    'bad_expires_at');
  assert.equal(m.autoChargeDecision({ ...base, accountId: '' }).reason, 'bad_account_id');
  assert.throws(() => m.autoChargeDecision({ ...base, tier: 'vip' }), RangeError);
});

test('动作面：取消随时放行、暂停有界、恢复走同意闸、删数据恒拒', () => {
  const cancel = m.validateAutoAction({ ...base, action: 'cancel_auto_renew' });
  assert.equal(cancel.ok, true);
  assert.equal(cancel.keepsCurrentExpiry, true);
  assert.equal(m.validateAutoAction({ ...base, action: 'pause_auto_renew',
    pauseUntil: '2027-06-30' }).ok, true);
  assert.equal(m.validateAutoAction({ ...base, action: 'pause_auto_renew',
    pauseUntil: '2029-01-01' }).reason, 'pause_out_of_bounds');
  assert.equal(m.validateAutoAction({ ...base, action: 'resume_auto_renew',
    consentedAt: '2027-03-01' }).reason, 'explicit_consent_required');
  assert.equal(m.validateAutoAction({ ...base, action: 'charge_now' }).ok, true);
  assert.equal(m.validateAutoAction({ ...base, action: 'delete_data' }).reason,
    'never_auto_delete');
  assert.equal(m.validateAutoAction({ ...base, action: 'whatever' }).reason,
    'unknown_action');
});

test('公共面无内部方法名，自动扣款永不指市场', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'auto_check.js'), 'utf8');
  assert.equal(/八维/.test(src), false);
  assert.equal(/venue:\s*'market'/.test(src), false);
});
