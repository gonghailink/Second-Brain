'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  validateCancelPolicy, cancelDecision, cancelState,
  validateCancelIntent, validateCancelAction,
} = require('../src/lib/cancel_check.js');

const base = { accountId: 'u1', tier: 'medium', today: '2026-12-24',
  expiresAt: '2027-01-24', confirmed: true, cancelHistory: [] };

test('策略：取消费/强制挽留/删数据/取消后仍续费/默认立即生效恒拒', () => {
  assert.equal(validateCancelPolicy().ok, true);
  assert.equal(validateCancelPolicy({ cancelFee: true }).reason, 'cancel_fee_forbidden');
  assert.equal(validateCancelPolicy({ forcedRetention: true }).reason, 'forced_retention_forbidden');
  assert.equal(validateCancelPolicy({ deleteDataOnCancel: true }).reason, 'never_auto_delete');
  assert.equal(validateCancelPolicy({ keepAutoRenewAfterCancel: true }).reason, 'auto_renew_must_stop_on_cancel');
  assert.equal(validateCancelPolicy({ defaultEffective: 'immediate' }).reason, 'default_must_be_end_of_period');
  assert.equal(validateCancelPolicy({ undoBeforeEffective: false }).reason, 'undo_before_effective_required');
});

test('默认到期生效：用到已付期末、自动续费同关、数据只读保留、退款不在本件', () => {
  const d = cancelDecision({ ...base, autoRenewEnabled: true });
  assert.equal(d.decision, 'cancel_scheduled');
  assert.equal(d.effectiveAt, '2027-01-24');
  assert.equal(d.remainingPaidDays, 31);
  assert.equal(d.venue, 'shop');
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.equal(d.autoRenewAfter, false);
  assert.equal(d.dataAfter, 'readonly_keep');
  assert.equal(d.refund, 'not_decided_here');
  assert.equal(d.undoable, true);
  assert.equal(d.idempotencyKey, 'cancel:u1:2027-01-24');
});

test('立即生效须明示：回落免费档、剩余已付不自动退', () => {
  const d = cancelDecision({ ...base, effective: 'immediate' });
  assert.equal(d.decision, 'cancel_now');
  assert.equal(d.effectiveAt, '2026-12-24');
  assert.equal(d.effectiveTierAfter, 'free');
  assert.equal(d.remainingPaidDays, 31);
  assert.equal(d.note, 'immediate_no_auto_refund');
  assert.equal(d.undoable, false);
});

test('未确认拒（防误触）；管理员/免费档拒；未知档抛错', () => {
  assert.equal(cancelDecision({ ...base, confirmed: false }).reason, 'confirmation_required');
  assert.equal(cancelDecision({ ...base, isAdmin: true }).reason, 'admin_superset');
  assert.equal(cancelDecision({ ...base, tier: 'free' }).reason, 'free_tier_nothing_to_cancel');
  assert.throws(() => cancelDecision({ ...base, tier: 'vip' }), RangeError);
});

test('历史必须传数组未知拒绝；坏历史整单拒', () => {
  const { cancelHistory, ...noHist } = base;
  assert.equal(cancelDecision(noHist).reason, 'cancel_history_unknown');
  assert.equal(cancelDecision({ ...base, cancelHistory: [{ cancelId: 'c1', requestedAt: '2027-01-01', applied: true }] }).reason, 'bad_cancel_history');
  assert.equal(cancelDecision({ ...base, cancelHistory: [
    { cancelId: 'c1', requestedAt: '2026-12-01', applied: true },
    { cancelId: 'c1', requestedAt: '2026-12-02', applied: true }] }).reason, 'bad_cancel_history');
});

test('已有取消幂等：不重复排期，生效前可撤销、生效后不可', () => {
  const sched = cancelDecision({ ...base,
    existingCancel: { cancelId: 'c1', effectiveAt: '2027-01-24' } });
  assert.equal(sched.decision, 'already_cancelled');
  assert.equal(sched.duplicate, true);
  assert.equal(sched.undoable, true);
  const done = cancelDecision({ ...base,
    existingCancel: { cancelId: 'c1', effectiveAt: '2026-12-20' } });
  assert.equal(done.effective, true);
  assert.equal(done.undoable, false);
});

test('已到期取消即刻回落；试用可取消；待变更档位随取消丢弃明标', () => {
  const exp = cancelDecision({ ...base, expiresAt: '2026-12-20' });
  assert.equal(exp.decision, 'cancel_now');
  assert.equal(exp.note, 'already_expired');
  const trial = cancelDecision({ ...base, isTrial: true });
  assert.equal(trial.decision, 'cancel_scheduled');
  assert.equal(trial.isTrial, true);
  const pend = cancelDecision({ ...base, hasPendingTierChange: true });
  assert.equal(pend.pendingTierChangeAfter, 'dropped_on_cancel');
});

test('状态派生 active/cancel_scheduled/cancelled', () => {
  assert.equal(cancelState(base).phase, 'active');
  const sched = cancelState({ ...base,
    existingCancel: { cancelId: 'c1', effectiveAt: '2027-01-24' } });
  assert.equal(sched.phase, 'cancel_scheduled');
  assert.equal(sched.autoRenew, false);
  const done = cancelState({ ...base,
    existingCancel: { cancelId: 'c1', effectiveAt: '2026-12-24' } });
  assert.equal(done.phase, 'cancelled');
  assert.equal(done.effectiveTier, 'free');
  assert.equal(done.data, 'readonly_keep');
  assert.equal(done.rejoin, 'shop');
});

test('意图双闸：功能未开拒、已取消不冒充新取消、开后出 shop 意图', () => {
  assert.equal(validateCancelIntent(base).reason, 'cancel_not_open');
  const dup = validateCancelIntent({ ...base, cancelOpen: true,
    existingCancel: { cancelId: 'c1', effectiveAt: '2027-01-24' } });
  assert.equal(dup.reason, 'already_cancelled');
  const ok = validateCancelIntent({ ...base, cancelOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.venue, 'shop');
  assert.equal(ok.price, null);
});

test('动作闸：撤销生效前放行不自动恢复续费同意、生效后去商店重购', () => {
  const undo = validateCancelAction({ ...base, action: 'undo_cancel',
    existingCancel: { cancelId: 'c1', effectiveAt: '2027-01-24' } });
  assert.equal(undo.ok, true);
  assert.equal(undo.note, 'auto_renew_not_restored_without_consent');
  const late = validateCancelAction({ ...base, action: 'undo_cancel',
    existingCancel: { cancelId: 'c1', effectiveAt: '2026-12-20' } });
  assert.equal(late.reason, 'already_effective_rejoin_via_shop');
  assert.equal(validateCancelAction({ ...base, action: 'rejoin',
    existingCancel: { cancelId: 'c1', effectiveAt: '2026-12-20' } }).ok, true);
});

test('删数据/取消费/强制挽留恒拒；退款转出本件', () => {
  assert.equal(validateCancelAction({ ...base, action: 'delete_data' }).reason, 'never_auto_delete');
  assert.equal(validateCancelAction({ ...base, action: 'charge_cancel_fee' }).reason, 'cancel_fee_forbidden');
  assert.equal(validateCancelAction({ ...base, action: 'force_retention' }).reason, 'forced_retention_forbidden');
  assert.equal(validateCancelAction({ ...base, action: 'refund' }).reason, 'refund_decided_elsewhere');
});

test('公共面无内部方法名、无市场 venue', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'cancel_check.js'), 'utf8');
  assert.equal(/八维|market/.test(src.replace(/永不指市场/g, '')), false);
});
