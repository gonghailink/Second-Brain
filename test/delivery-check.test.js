'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  validateDeliveryPolicy, deliveryDecision, buildDeliveryReceipt,
  deliveryState, validateDeliveryIntent, validateDeliveryAction,
} = require('../src/lib/delivery_check.js');

const base = { accountId: 'u1', orderId: 'o1', currentTier: 'free',
  targetTier: 'entry', durationMonths: 1, orderStatus: 'paid',
  amountPaid: 10, currency: 'USD', paidAt: '2026-12-24',
  today: '2026-12-24', deliveryHistory: [] };

test('策略：未付款先交付/降档交付/收费/删数据/自动退款恒拒，回执必备', () => {
  assert.equal(validateDeliveryPolicy().ok, true);
  assert.equal(validateDeliveryPolicy({ deliverBeforePayment: true }).reason, 'payment_first');
  assert.equal(validateDeliveryPolicy({ deliverLowerTier: true }).reason, 'no_lower_tier_delivery');
  assert.equal(validateDeliveryPolicy({ deliveryFee: true }).reason, 'no_delivery_fee');
  assert.equal(validateDeliveryPolicy({ deleteDataOnDelivery: true }).reason, 'never_auto_delete');
  assert.equal(validateDeliveryPolicy({ autoRefundOnFailure: true }).reason, 'refund_decided_separately');
  assert.equal(validateDeliveryPolicy({ receiptRequired: false }).reason, 'receipt_required');
});

test('免费档首购交付：交付日起算、权益全集、charge0 price null venue shop', () => {
  const d = deliveryDecision(base);
  assert.equal(d.decision, 'deliver_now');
  assert.equal(d.startsAt, '2026-12-24');
  assert.equal(d.expiresAtAfter, '2027-01-24');
  assert.deepEqual(d.entitlements, { storage: '300M', chartCount: 4, deepData: false });
  assert.equal(d.venue, 'shop');
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.equal(d.delayDays, 0);
  assert.equal(d.idempotencyKey, 'delivery:u1:o1');
});

test('交付延迟不吃天数：起算=交付日不倒签付款日，延迟明标', () => {
  const d = deliveryDecision({ ...base, paidAt: '2026-12-20' });
  assert.equal(d.startsAt, '2026-12-24');
  assert.equal(d.expiresAtAfter, '2027-01-24');
  assert.equal(d.delayDays, 4);
});

test('同档未到期叠加：从当前到期日起算不丢已付剩余', () => {
  const d = deliveryDecision({ ...base, currentTier: 'entry',
    currentExpiresAt: '2027-01-10', durationMonths: 3 });
  assert.equal(d.decision, 'deliver_now');
  assert.equal(d.startsAt, '2027-01-10');
  assert.equal(d.expiresAtAfter, '2027-04-10');
});

test('升级交付：今日起算目标档，剩余抵扣不在本件决定', () => {
  const d = deliveryDecision({ ...base, currentTier: 'entry',
    currentExpiresAt: '2027-01-10', targetTier: 'advanced',
    durationMonths: 12 });
  assert.equal(d.decision, 'deliver_now');
  assert.equal(d.startsAt, '2026-12-24');
  assert.equal(d.expiresAtAfter, '2027-12-24');
  assert.equal(d.creditForRemaining, 'not_decided_here');
  assert.equal(d.entitlements.deepData, true);
});

test('当前更高档未到期买低档：排期到期后生效不提前剥夺', () => {
  const d = deliveryDecision({ ...base, currentTier: 'advanced',
    currentExpiresAt: '2027-06-24', targetTier: 'entry' });
  assert.equal(d.decision, 'schedule_after_current');
  assert.equal(d.startsAt, '2027-06-24');
  assert.equal(d.expiresAtAfter, '2027-07-24');
});

test('已到期同档：交付日起算不从旧到期日倒签', () => {
  const d = deliveryDecision({ ...base, currentTier: 'entry',
    currentExpiresAt: '2026-12-01' });
  assert.equal(d.startsAt, '2026-12-24');
  assert.equal(d.expiresAtAfter, '2027-01-24');
});

test('未付款/已退款不交付：pending/cancelled 拒，refunded 转退款判定', () => {
  assert.equal(deliveryDecision({ ...base, orderStatus: 'pending' }).reason, 'order_not_paid');
  assert.equal(deliveryDecision({ ...base, orderStatus: 'cancelled' }).reason, 'order_not_paid');
  const r = deliveryDecision({ ...base, orderStatus: 'refunded' });
  assert.equal(r.reason, 'refunded_not_deliverable');
  assert.equal(r.refund, 'not_decided_here');
});

test('幂等：同订单已交付/fulfilled 不重复叠时长，历史必传数组', () => {
  const dup = deliveryDecision({ ...base, deliveryHistory: [
    { orderId: 'o1', deliveredAt: '2026-12-24', applied: true,
      expiresAtAfter: '2027-01-24' }] });
  assert.equal(dup.decision, 'already_delivered');
  assert.equal(dup.duplicate, true);
  assert.equal(dup.expiresAtAfter, '2027-01-24');
  assert.equal(deliveryDecision({ ...base, orderStatus: 'fulfilled' }).decision,
    'already_delivered');
  const { deliveryHistory, ...noHist } = base;
  assert.equal(deliveryDecision(noHist).reason, 'delivery_history_unknown');
  assert.equal(deliveryDecision({ ...base, deliveryHistory: [
    { orderId: 'o1', deliveredAt: '2026-12-24', applied: true },
    { orderId: 'o1', deliveredAt: '2026-12-24', applied: true }] }).reason,
    'bad_delivery_history');
});

test('冻结暂缓不丢单：时长未起算，解冻后再交付', () => {
  const d = deliveryDecision({ ...base, accountFrozen: true });
  assert.equal(d.decision, 'hold_frozen');
  assert.equal(d.startsAt, null);
  assert.equal(d.expiresAtAfter, null);
  assert.equal(d.note, 'deliver_after_unfreeze_duration_not_started');
  assert.equal(buildDeliveryReceipt({ ...base, accountFrozen: true }).reason, 'hold_frozen');
});

test('管理员/免费目标拒；未知档抛错；金额未知/货币未知/坏时长 fail-closed', () => {
  assert.equal(deliveryDecision({ ...base, isAdmin: true }).reason, 'admin_superset');
  assert.equal(deliveryDecision({ ...base, targetTier: 'free' }).reason, 'free_tier');
  assert.throws(() => deliveryDecision({ ...base, targetTier: 'vip' }), RangeError);
  assert.equal(deliveryDecision({ ...base, amountPaid: null }).reason, 'price_pending');
  assert.equal(deliveryDecision({ ...base, amountPaid: 10.001 }).reason, 'price_pending');
  assert.equal(deliveryDecision({ ...base, currency: 'XXX' }).reason, 'unknown_currency');
  assert.equal(deliveryDecision({ ...base, durationMonths: 2 }).reason, 'bad_duration');
  assert.equal(deliveryDecision({ ...base, paidAt: '2026-12-25' }).reason, 'paid_in_future');
});

test('回执草稿明标未交付；状态派生 pending/scheduled/hold/delivered', () => {
  const built = buildDeliveryReceipt(base);
  assert.equal(built.ok, true);
  assert.equal(built.receipt.status, 'draft_not_delivered');
  assert.equal(built.receipt.deliveredAt, null);
  assert.equal(built.receipt.itemLabel, '会员入门·月付');
  assert.equal(built.receipt.price, null);
  assert.equal(deliveryState(base).phase, 'pending_delivery');
  assert.equal(deliveryState({ ...base, accountFrozen: true }).phase, 'hold_frozen');
  assert.equal(deliveryState({ ...base, currentTier: 'advanced',
    currentExpiresAt: '2027-06-24' }).phase, 'scheduled');
  assert.equal(deliveryState({ ...base, orderStatus: 'fulfilled' }).phase, 'delivered');
});

test('意图双闸 fail-closed：功能未开拒，已交付/暂缓不冒充新交付', () => {
  assert.equal(validateDeliveryIntent(base).reason, 'delivery_not_open');
  const ok = validateDeliveryIntent({ ...base, deliveryOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.expiresAtAfter, '2027-01-24');
  assert.equal(ok.price, null);
  assert.equal(validateDeliveryIntent({ ...base, deliveryOpen: true,
    orderStatus: 'fulfilled' }).reason, 'already_delivered');
  assert.equal(validateDeliveryIntent({ ...base, deliveryOpen: true,
    accountFrozen: true }).reason, 'hold_frozen');
});

test('动作闸：降档/收费/删数据恒拒，退款转出，未付款交付拒', () => {
  assert.equal(validateDeliveryAction({ ...base, action: 'deliver_lower_tier' }).reason, 'no_lower_tier_delivery');
  assert.equal(validateDeliveryAction({ ...base, action: 'charge_delivery_fee' }).reason, 'no_delivery_fee');
  assert.equal(validateDeliveryAction({ ...base, action: 'delete_data' }).reason, 'never_auto_delete');
  assert.equal(validateDeliveryAction({ ...base, action: 'refund' }).reason, 'refund_not_decided_here');
  assert.equal(validateDeliveryAction({ ...base, action: 'deliver_before_payment',
    orderStatus: 'pending' }).reason, 'payment_first');
  assert.equal(validateDeliveryAction({ ...base, action: 'deliver' }).ok, true);
});

test('公共面无内部方法名、无市场误指', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'delivery_check.js'), 'utf8');
  assert.equal(/八维|判决器|军师/.test(src), false);
  const d = deliveryDecision(base);
  assert.equal(d.venue, 'shop');
  assert.equal(JSON.stringify(d).includes('market'), false);
});
