'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  validateUndoPolicy, undoDecision, undoState,
  validateUndoIntent, validateUndoAction,
} = require('../src/lib/undo_check.js');

const base = { accountId: 'u1', tier: 'medium', today: '2026-12-24',
  expiresAt: '2027-01-24', undoHistory: [],
  target: { kind: 'cancel', id: 'c1', effectiveAt: '2027-01-24',
    requestedAt: '2026-12-20' } };

test('策略：撤销费/强制挽留/删数据/生效后撤销/无同意恢复续费/延长周期恒拒', () => {
  assert.equal(validateUndoPolicy().ok, true);
  assert.equal(validateUndoPolicy({ undoFee: true }).reason, 'undo_fee_forbidden');
  assert.equal(validateUndoPolicy({ forcedRetention: true }).reason, 'forced_retention_forbidden');
  assert.equal(validateUndoPolicy({ deleteDataOnUndo: true }).reason, 'never_auto_delete');
  assert.equal(validateUndoPolicy({ undoAfterEffective: true }).reason, 'undo_after_effective_forbidden');
  assert.equal(validateUndoPolicy({ restoreAutoRenewWithoutConsent: true }).reason, 'auto_renew_reconsent_required');
  assert.equal(validateUndoPolicy({ extendPeriodOnUndo: true }).reason, 'undo_must_not_extend_period');
});

test('生效前撤销排期取消：不收费、不延长到期日、自动续费不自动恢复', () => {
  const d = undoDecision(base);
  assert.equal(d.decision, 'undo_now');
  assert.equal(d.venue, 'shop');
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.equal(d.expiresAtAfter, '2027-01-24');
  assert.equal(d.remainingPaidDays, 31);
  assert.equal(d.daysUntilEffective, 31);
  assert.equal(d.autoRenewAfter, false);
  assert.equal(d.autoRenewNote, 'not_restored_without_reconsent');
  assert.equal(d.dataAfter, 'kept');
  assert.equal(d.refund, 'not_decided_here');
  assert.equal(d.idempotencyKey, 'undo:u1:c1');
});

test('恢复自动续费须明示重新同意+已有支付方式，缺一撤销照常但不恢复', () => {
  const both = undoDecision({ ...base, autoRenewReconsent: true, hasPaymentMethod: true });
  assert.equal(both.autoRenewAfter, true);
  assert.equal(both.autoRenewNote, 'restored_with_explicit_reconsent');
  const noCard = undoDecision({ ...base, autoRenewReconsent: true });
  assert.equal(noCard.decision, 'undo_now');
  assert.equal(noCard.autoRenewAfter, false);
  assert.equal(noCard.autoRenewNote, 'reconsent_without_payment_method_not_restored');
  const noConsent = undoDecision({ ...base, hasPaymentMethod: true });
  assert.equal(noConsent.autoRenewAfter, false);
});

test('待生效降档/已排未开始暂停也可撤销，到期日不变', () => {
  const down = undoDecision({ ...base,
    target: { kind: 'downgrade', id: 'd1', effectiveAt: '2027-01-24' } });
  assert.equal(down.decision, 'undo_now');
  assert.equal(down.targetKind, 'downgrade');
  assert.equal(down.expiresAtAfter, '2027-01-24');
  const pause = undoDecision({ ...base,
    target: { kind: 'scheduled_pause', id: 'p1', effectiveAt: '2027-01-01' } });
  assert.equal(pause.decision, 'undo_now');
  assert.equal(pause.daysUntilEffective, 8);
});

test('已生效/生效日当天/已到期不可撤销、不倒签，去商店', () => {
  assert.equal(undoDecision({ ...base,
    target: { ...base.target, applied: true } }).reason,
    'already_effective_rejoin_via_shop');
  assert.equal(undoDecision({ ...base, today: '2027-01-24' }).reason,
    'already_effective_rejoin_via_shop');
  assert.equal(undoDecision({ ...base, expiresAt: '2026-12-24',
    target: { kind: 'downgrade', id: 'd1', effectiveAt: '2027-01-24' } }).reason,
    'already_expired_rejoin_via_shop');
});

test('幂等：已撤销同 target 判 duplicate 不二次撤销', () => {
  const d = undoDecision({ ...base,
    undoHistory: [{ targetId: 'c1', undoneAt: '2026-12-23', applied: true }] });
  assert.equal(d.decision, 'already_undone');
  assert.equal(d.duplicate, true);
  assert.equal(d.charge, 0);
  assert.equal(d.expiresAtAfter, '2027-01-24');
});

test('撤销历史必须传数组，未知/坏条目/未来/重复已生效整单拒', () => {
  const noHist = { ...base }; delete noHist.undoHistory;
  assert.equal(undoDecision(noHist).reason, 'undo_history_unknown');
  assert.equal(undoDecision({ ...base, undoHistory: 'x' }).reason, 'undo_history_unknown');
  assert.equal(undoDecision({ ...base,
    undoHistory: [{ targetId: '', undoneAt: '2026-12-23', applied: true }] }).reason,
    'bad_undo_history');
  assert.equal(undoDecision({ ...base,
    undoHistory: [{ targetId: 'c9', undoneAt: '2026-12-25', applied: true }] }).reason,
    'bad_undo_history');
  assert.equal(undoDecision({ ...base, undoHistory: [
    { targetId: 'c9', undoneAt: '2026-12-22', applied: true },
    { targetId: 'c9', undoneAt: '2026-12-23', applied: true },
  ] }).reason, 'bad_undo_history');
});

test('管理员/免费档/无目标/坏目标拒；未知档抛错；试用撤销不延长试用', () => {
  assert.equal(undoDecision({ ...base, isAdmin: true }).reason, 'admin_superset');
  assert.equal(undoDecision({ ...base, tier: 'free' }).reason, 'free_tier_nothing_to_undo');
  assert.equal(undoDecision({ ...base, target: null }).reason, 'nothing_to_undo');
  assert.equal(undoDecision({ ...base,
    target: { kind: 'refund', id: 'r1', effectiveAt: '2027-01-24' } }).reason,
    'bad_target_kind');
  assert.equal(undoDecision({ ...base,
    target: { kind: 'cancel', id: ' ', effectiveAt: '2027-01-24' } }).reason,
    'bad_target_id');
  assert.equal(undoDecision({ ...base,
    target: { ...base.target, requestedAt: '2027-01-24' } }).reason,
    'bad_requested_at');
  assert.throws(() => undoDecision({ ...base, tier: 'gold' }), RangeError);
  const trial = undoDecision({ ...base, isTrial: true });
  assert.equal(trial.decision, 'undo_now');
  assert.equal(trial.expiresAtAfter, '2027-01-24');
});

test('状态派生：undoable/already_undone/already_effective/nothing', () => {
  assert.equal(undoState(base).phase, 'undoable');
  assert.equal(undoState(base).undoable, true);
  assert.equal(undoState({ ...base, target: null }).phase, 'nothing_to_undo');
  assert.equal(undoState({ ...base,
    undoHistory: [{ targetId: 'c1', undoneAt: '2026-12-23', applied: true }] }).phase,
    'already_undone');
  const eff = undoState({ ...base, today: '2027-01-24' });
  assert.equal(eff.phase, 'already_effective');
  assert.equal(eff.rejoin, 'shop');
  assert.equal(undoState({ ...base, isAdmin: true }).phase, 'admin');
});

test('意图双闸：功能未开 fail-closed，已撤销不冒充新撤销', () => {
  assert.equal(validateUndoIntent(base).reason, 'undo_not_open');
  const ok = validateUndoIntent({ ...base, undoOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.venue, 'shop');
  assert.equal(ok.charge, 0);
  assert.equal(ok.price, null);
  const dup = validateUndoIntent({ ...base, undoOpen: true,
    undoHistory: [{ targetId: 'c1', undoneAt: '2026-12-23', applied: true }] });
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'already_undone');
});

test('动作闸：生效前放行，删数据/收费/强制挽留/无同意恢复续费恒拒，退款转走', () => {
  assert.equal(validateUndoAction({ ...base, action: 'undo' }).ok, true);
  assert.equal(validateUndoAction({ ...base, today: '2027-01-24', action: 'undo' }).reason,
    'already_effective_rejoin_via_shop');
  assert.equal(validateUndoAction({ ...base, action: 'delete_data' }).reason, 'never_auto_delete');
  assert.equal(validateUndoAction({ ...base, action: 'charge_undo_fee' }).reason, 'undo_fee_forbidden');
  assert.equal(validateUndoAction({ ...base, action: 'force_retention' }).reason, 'forced_retention_forbidden');
  assert.equal(validateUndoAction({ ...base, action: 'restore_auto_renew_without_consent' }).reason,
    'auto_renew_reconsent_required');
  assert.equal(validateUndoAction({ ...base, action: 'undo_refund' }).reason, 'refund_decided_elsewhere');
  assert.equal(validateUndoAction({ ...base, action: 'undo_payment' }).reason, 'refund_decided_elsewhere');
  assert.equal(validateUndoAction({ ...base, action: 'bogus' }).reason, 'bad_action');
});

test('公共面无内部方法名、无市场指向、无编造价格', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'undo_check.js'), 'utf8');
  assert.equal(/八维|market/i.test(src.replace(/永不指市场/g, '')), false);
  assert.equal(/price:\s*\d/.test(src), false);
});
