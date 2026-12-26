'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/refund_check.js');

// 合成订单仅验逻辑，明标非定价决定：30 天期、实付 30（合成）
const order = { tier: 'medium', orderStatus: 'paid', amountPaid: 30,
  startsAt: '2027-01-01', expiresAt: '2027-01-31', today: '2027-01-16' };

test('策略：人工批准恒开、自动批准拒、窗口配置校验', () => {
  assert.deepEqual(m.validateRefundPolicy({ windowDays: 14 }),
    { ok: true, windowDays: 14, noWindow: false, humanApproval: true,
      autoApprove: false, deleteData: false });
  assert.equal(m.validateRefundPolicy({}).noWindow, true);
  assert.equal(m.validateRefundPolicy({ autoApprove: true }).reason, 'auto_approve_forbidden');
  assert.equal(m.validateRefundPolicy({ humanApproval: false }).reason, 'human_approval_required');
  for (const w of [-1, 1.5, 366, '14']) {
    assert.equal(m.validateRefundPolicy({ windowDays: w }).ok, false, String(w));
  }
});

test('金额只退未用部分：半程退一半，未开始全额，已到期 0', () => {
  const q = m.refundQuote(order);
  assert.equal(q.ok, true); assert.equal(q.amount, 15);
  assert.equal(q.totalDays, 30); assert.equal(q.usedDays, 15); assert.equal(q.remainingDays, 15);
  assert.equal(m.refundQuote({ ...order, today: '2026-12-31' }).amount, 30);
  const e = m.refundQuote({ ...order, today: '2027-02-01' });
  assert.equal(e.amount, 0); assert.equal(e.expired, true);
  // 退款额永不超过实付
  assert.ok(m.refundQuote({ ...order, amountPaid: 10, today: '2027-01-02' }).amount <= 10);
});

test('实付未知/三位小数/坏日期 fail-closed，不猜金额', () => {
  for (const a of [null, undefined, 0, -5, '30', 10.123, NaN]) {
    const q = m.refundQuote({ ...order, amountPaid: a });
    assert.equal(q.ok, false, String(a)); assert.equal(q.amount, null);
  }
  assert.equal(m.refundQuote({ ...order, expiresAt: '2027-02-30' }).reason, 'bad_expires_at');
  assert.equal(m.refundQuote({ ...order, expiresAt: '2027-01-01' }).reason, 'bad_period');
});

test('资格：paid/fulfilled 可退，备审批单待人工，降档只读保留', () => {
  for (const s of ['paid', 'fulfilled']) {
    const el = m.refundEligibility({ ...order, orderStatus: s });
    assert.equal(el.eligible, true, s); assert.equal(el.amount, 15);
    assert.equal(el.venue, 'shop'); // 永不指市场
    assert.deepEqual(el.approval,
      { preparedBy: 'ai', approver: null, status: 'pending_human' });
    assert.equal(el.afterRefund.dataAction, 'readonly_keep'); // 不自动删
    assert.equal(el.afterRefund.fallbackTier, 'free');
    assert.equal(el.afterRefund.permissions.exportData, true);
  }
});

test('不可退状态/免费档/管理员/未知档拒绝', () => {
  for (const s of ['pending', 'cancelled', 'expired', undefined]) {
    assert.equal(m.refundEligibility({ ...order, orderStatus: s }).reason,
      'order_not_refundable', String(s));
  }
  assert.equal(m.refundEligibility({ ...order, tier: 'free' }).reason, 'free_tier');
  assert.equal(m.refundEligibility({ ...order, isAdmin: true }).reason, 'admin_superset');
  assert.throws(() => m.refundEligibility({ ...order, tier: 'vip' }), RangeError);
});

test('已退款重复申请幂等：duplicate 不二次退款', () => {
  for (const o of [{ ...order, orderStatus: 'refunded' }, { ...order, alreadyRefunded: true }]) {
    const el = m.refundEligibility(o);
    assert.equal(el.duplicate, true); assert.equal(el.amount, 0); assert.equal(el.eligible, false);
  }
  const v = m.validateRefundIntent({ ...order, orderStatus: 'refunded',
    approverRole: 'human', approvedBy: 'helmsman', refundChannelOpen: true });
  assert.equal(v.duplicate, true); assert.equal(v.amount, 0);
});

test('窗口外/无未用部分拒绝', () => {
  assert.equal(m.refundEligibility({ ...order, windowDays: 7 }).reason, 'outside_window');
  assert.equal(m.refundEligibility({ ...order, windowDays: 14 }).reason, 'outside_window');
  assert.equal(m.refundEligibility({ ...order, windowDays: 15 }).eligible, true);
  assert.equal(m.refundEligibility({ ...order, today: '2027-02-01' }).reason, 'nothing_unearned');
});

test('执行意图：AI/自动批准拒，人工批准+通道开才出 intent', () => {
  const human = { approverRole: 'human', approvedBy: 'helmsman', refundChannelOpen: true };
  assert.equal(m.validateRefundIntent({ ...order, ...human, autoApprove: true }).reason,
    'auto_approve_forbidden');
  assert.equal(m.validateRefundIntent({ ...order, approverRole: 'ai', approvedBy: 'ai',
    refundChannelOpen: true }).reason, 'auto_approve_forbidden');
  assert.equal(m.validateRefundIntent({ ...order, refundChannelOpen: true }).reason,
    'human_approval_required');
  assert.equal(m.validateRefundIntent({ ...order, approverRole: 'human', approvedBy: '  ',
    refundChannelOpen: true }).reason, 'human_approval_required');
  assert.equal(m.validateRefundIntent({ ...order, approverRole: 'human',
    approvedBy: 'helmsman' }).reason, 'refund_channel_not_open'); // 默认通道未开
  const v = m.validateRefundIntent({ ...order, ...human });
  assert.equal(v.ok, true);
  assert.deepEqual(v.intent, { venue: 'shop', tier: 'medium', amount: 15,
    approvedBy: 'helmsman', preparedBy: 'ai', fallbackTier: 'free',
    dataAction: 'readonly_keep' });
});

test('价格待定阶段：金额未知资格不过，不冒充可退', () => {
  const el = m.refundEligibility({ ...order, amountPaid: null });
  assert.equal(el.eligible, false); assert.equal(el.reason, 'price_pending');
});

test('公共面无内部方法名', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'refund_check.js'), 'utf8');
  assert.equal(/八维|gw\.|octafuse/i.test(src), false);
});
