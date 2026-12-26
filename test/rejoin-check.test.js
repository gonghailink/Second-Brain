'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  validateRejoinPolicy, rejoinDecision, rejoinState,
  validateRejoinIntent, validateRejoinAction,
} = require('../src/lib/rejoin_check.js');

// 合成老会员仅验逻辑，明标非定价决定
const base = { accountId: 'u1', today: '2026-12-24', targetTier: 'medium',
  durationMonths: 12, currentTier: 'free',
  membershipHistory: [{ tier: 'entry', startedAt: '2026-01-01',
    endedAt: '2026-06-01', endReason: 'cancelled', orderId: 'o0' }],
  rejoinHistory: [] };

test('策略：重新加入费/等待惩罚/新账号/补收空窗/倒签/删旧数据/恢复旧同意/重给试用恒拒', () => {
  assert.equal(validateRejoinPolicy().ok, true);
  assert.equal(validateRejoinPolicy({ rejoinFee: true }).reason, 'rejoin_fee_forbidden');
  assert.equal(validateRejoinPolicy({ waitingPenaltyDays: 30 }).reason, 'waiting_penalty_forbidden');
  assert.equal(validateRejoinPolicy({ requireNewAccount: true }).reason, 'new_account_not_required');
  assert.equal(validateRejoinPolicy({ chargeGapPeriod: true }).reason, 'gap_period_not_charged');
  assert.equal(validateRejoinPolicy({ backdateStart: true }).reason, 'backdate_forbidden');
  assert.equal(validateRejoinPolicy({ deleteOldData: true }).reason, 'never_auto_delete');
  assert.equal(validateRejoinPolicy({ restoreAutoRenewConsent: true }).reason, 'auto_renew_consent_not_carried');
  assert.equal(validateRejoinPolicy({ grantNewTrial: true }).reason, 'trial_not_reset_by_rejoin');
});

test('取消已生效后重新加入：今天起算不倒签、空窗不收费、无新试用、续费默认关', () => {
  const d = rejoinDecision(base);
  assert.equal(d.decision, 'rejoin');
  assert.equal(d.venue, 'shop');
  assert.equal(d.price, null);
  assert.equal(d.previousTier, 'entry');
  assert.equal(d.membershipEndedAt, '2026-06-01');
  assert.equal(d.gapDays, 206);
  assert.equal(d.gapCharge, 0);
  assert.equal(d.startAt, '2026-12-24');
  assert.equal(d.expiresAt, '2027-12-24');
  assert.equal(d.autoRenewAfter, false);
  assert.equal(d.newTrial, false);
  assert.equal(d.deleteOldData, false);
});

test('到期回落（宽限已过）同样可重新加入；可换档不惩罚', () => {
  const d = rejoinDecision({ ...base, targetTier: 'advanced',
    durationMonths: 1, expiresAt: '2026-11-01', graceDays: 7,
    membershipHistory: [{ tier: 'medium', startedAt: '2026-10-01',
      endedAt: '2026-11-01', endReason: 'expired' }] });
  assert.equal(d.decision, 'rejoin');
  assert.equal(d.previousEndReason, 'expired');
  assert.equal(d.expiresAt, '2027-01-24');
});

test('取消未生效走撤销不重复收费；宽限内走续费；仍在册走续费/升级', () => {
  const undo = rejoinDecision({ ...base, currentTier: 'entry',
    expiresAt: '2027-01-01',
    existingCancel: { cancelId: 'c1', effectiveAt: '2027-01-01' } });
  assert.equal(undo.decision, 'undo_instead');
  assert.equal(undo.charge, 0);
  const grace = rejoinDecision({ ...base, expiresAt: '2026-12-20',
    graceDays: 7,
    membershipHistory: [{ tier: 'entry', startedAt: '2026-11-20',
      endedAt: '2026-12-20', endReason: 'expired' }] });
  assert.equal(grace.decision, 'renew_instead');
  const active = rejoinDecision({ ...base, currentTier: 'entry',
    expiresAt: '2027-06-01' });
  assert.equal(active.decision, 'already_member');
});

test('从未付费不是重新加入；管理员/免费目标/冻结拒；未知档抛错', () => {
  assert.equal(rejoinDecision({ ...base, membershipHistory: [] }).reason,
    'never_member_first_purchase');
  assert.equal(rejoinDecision({ ...base, isAdmin: true }).reason, 'admin_superset');
  assert.equal(rejoinDecision({ ...base, targetTier: 'free' }).reason,
    'free_tier_not_purchasable');
  assert.equal(rejoinDecision({ ...base, accountFrozen: true }).reason, 'account_frozen');
  assert.throws(() => rejoinDecision({ ...base, targetTier: 'vip' }), RangeError);
});

test('双历史必须传数组未知拒绝；坏历史整单拒', () => {
  const { membershipHistory, ...noHist } = base;
  assert.equal(rejoinDecision(noHist).reason, 'membership_history_unknown');
  const { rejoinHistory, ...noRj } = base;
  assert.equal(rejoinDecision(noRj).reason, 'rejoin_history_unknown');
  assert.equal(rejoinDecision({ ...base, membershipHistory: [
    { tier: 'entry', startedAt: '2026-01-01', endedAt: '2027-01-01',
      endReason: 'expired' }] }).reason, 'bad_membership_history');
  assert.equal(rejoinDecision({ ...base, membershipHistory: [
    { tier: 'free', startedAt: '2026-01-01', endedAt: '2026-06-01',
      endReason: 'expired' }] }).reason, 'bad_membership_history');
  assert.equal(rejoinDecision({ ...base, rejoinHistory: [
    { orderId: 'o1', rejoinedAt: '2026-12-01', applied: true },
    { orderId: 'o1', rejoinedAt: '2026-12-02', applied: true }] }).reason,
    'bad_rejoin_history');
});

test('同订单幂等不重复开通', () => {
  const d = rejoinDecision({ ...base, orderId: 'o9',
    rejoinHistory: [{ orderId: 'o9', rejoinedAt: '2026-12-24', applied: true }] });
  assert.equal(d.decision, 'already_rejoined');
  assert.equal(d.duplicate, true);
  assert.equal(d.charge, 0);
});

test('自动续费旧同意不携带：明示同意+时刻才开', () => {
  assert.equal(rejoinDecision({ ...base, autoRenewOptIn: true }).reason,
    'auto_renew_consent_required');
  const ok = rejoinDecision({ ...base, autoRenewOptIn: true,
    autoRenewConsentAt: '2026-12-24' });
  assert.equal(ok.autoRenewAfter, true);
});

test('数据恢复面：新档配额内全恢复可写，超额只读保留不删', () => {
  const full = rejoinDecision({ ...base, usedStorageMB: 500 });
  assert.equal(full.dataRestore, 'full_writable_restored');
  assert.equal(full.excessMB, 0);
  const partial = rejoinDecision({ ...base, targetTier: 'entry',
    usedStorageMB: 500 });
  assert.equal(partial.dataRestore, 'partial_readonly_keep_excess');
  assert.equal(partial.excessMB, 200);
  assert.equal(partial.deleteOldData, false);
  assert.equal(rejoinDecision({ ...base, usedStorageMB: -1 }).reason,
    'bad_used_storage');
});

test('状态派生 eligible/cancel_scheduled/grace/active/never', () => {
  assert.equal(rejoinState(base).phase, 'eligible_to_rejoin');
  assert.equal(rejoinState({ ...base, membershipHistory: [] }).phase, 'never_member');
  assert.equal(rejoinState({ ...base, currentTier: 'entry',
    expiresAt: '2027-01-01',
    existingCancel: { cancelId: 'c1', effectiveAt: '2027-01-01' } }).phase,
    'cancel_scheduled');
  assert.equal(rejoinState({ ...base, currentTier: 'entry',
    expiresAt: '2027-06-01' }).phase, 'active');
  assert.equal(rejoinState({ ...base, expiresAt: '2026-12-20', graceDays: 7,
    membershipHistory: [{ tier: 'entry', startedAt: '2026-11-20',
      endedAt: '2026-12-20', endReason: 'expired' }] }).phase, 'grace_readonly');
});

test('意图三闸 fail-closed：价格待定/支付未开/功能未开逐闸拒，全开才出 shop 意图', () => {
  assert.equal(validateRejoinIntent({ ...base, rejoinOpen: true,
    paymentOpen: true }).reason, 'price_pending');
  assert.equal(validateRejoinIntent({ ...base, monthlyPrice: 10,
    rejoinOpen: true }).reason, 'payment_not_open');
  assert.equal(validateRejoinIntent({ ...base, monthlyPrice: 10,
    paymentOpen: true }).reason, 'rejoin_not_open');
  const ok = validateRejoinIntent({ ...base, monthlyPrice: 10,
    paymentOpen: true, rejoinOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.venue, 'shop');
  assert.equal(ok.amount, 100); // 年付 10/12 同 shop_logic
  assert.equal(ok.gapCharge, 0);
  assert.equal(ok.newTrial, false);
  const undo = validateRejoinIntent({ ...base, monthlyPrice: 10,
    paymentOpen: true, rejoinOpen: true, currentTier: 'entry',
    expiresAt: '2027-01-01',
    existingCancel: { cancelId: 'c1', effectiveAt: '2027-01-01' } });
  assert.equal(undo.reason, 'undo_instead');
});

test('动作闸：惩罚类恒拒，rejoin 走资格', () => {
  for (const [action, reason] of [
    ['delete_old_data', 'never_auto_delete'],
    ['charge_rejoin_fee', 'rejoin_fee_forbidden'],
    ['penalize', 'waiting_penalty_forbidden'],
    ['charge_gap', 'gap_period_not_charged'],
    ['backdate', 'backdate_forbidden'],
    ['restore_auto_renew', 'auto_renew_consent_not_carried'],
    ['grant_new_trial', 'trial_not_reset_by_rejoin'],
  ]) {
    assert.equal(validateRejoinAction({ ...base, action }).reason, reason);
  }
  assert.equal(validateRejoinAction({ ...base, action: 'rejoin' }).ok, true);
  assert.equal(validateRejoinAction({ ...base, action: 'rejoin',
    membershipHistory: [] }).reason, 'never_member_first_purchase');
});

test('公共面无内部方法名、无市场 venue', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'rejoin_check.js'), 'utf8');
  assert.equal(/八维|market/.test(src.replace(/永不指市场/g, '')), false);
});
