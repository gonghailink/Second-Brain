'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/invoice_check.js');

// 合成订单仅验逻辑，明标非定价决定：中级年付、实付 120（合成）
const order = { tier: 'medium', orderStatus: 'paid', amountPaid: 120,
  currency: 'USD', durationMonths: 12, buyerName: 'Example Buyer',
  paidAt: '2027-01-01', today: '2027-01-16' };

test('策略：自动开票拒、窗口配置校验', () => {
  assert.deepEqual(m.validateInvoicePolicy({ requestWindowDays: 90 }),
    { ok: true, requestWindowDays: 90, noWindow: false,
      autoIssue: false, deleteData: false });
  assert.equal(m.validateInvoicePolicy({}).noWindow, true);
  assert.equal(m.validateInvoicePolicy({ autoIssue: true }).reason, 'auto_issue_forbidden');
  for (const w of [-1, 1.5, 366, '90']) {
    assert.equal(m.validateInvoicePolicy({ requestWindowDays: w }).ok, false, String(w));
  }
});

test('金额对平：小计+税-折扣=实付，分位精确', () => {
  const t = m.validateInvoiceTotals({ amountPaid: 120, subtotal: 110, tax: 15, discount: 5 });
  assert.equal(t.ok, true); assert.equal(t.total, 120);
  // 缺省小计=实付、税/折扣=0
  assert.equal(m.validateInvoiceTotals({ amountPaid: 120 }).ok, true);
  const bad = m.validateInvoiceTotals({ amountPaid: 120, subtotal: 110, tax: 15 });
  assert.equal(bad.ok, false); assert.equal(bad.reason, 'total_mismatch');
  assert.equal(bad.total, 125);
});

test('实付未知/三位小数/负税折扣 fail-closed，不猜金额', () => {
  for (const a of [null, undefined, 0, -5, '120', 10.123, NaN]) {
    const t = m.validateInvoiceTotals({ amountPaid: a });
    assert.equal(t.ok, false, String(a)); assert.equal(t.total, null);
  }
  assert.equal(m.validateInvoiceTotals({ amountPaid: 120, tax: -1 }).reason, 'bad_tax');
  assert.equal(m.validateInvoiceTotals({ amountPaid: 120, discount: 1.234 }).reason, 'bad_discount');
  assert.equal(m.validateInvoiceTotals({ amountPaid: 120, subtotal: 0 }).reason, 'bad_subtotal');
});

test('资格：已付款付费档可开，venue 恒 shop', () => {
  const el = m.invoiceEligibility(order);
  assert.equal(el.ok, true); assert.equal(el.eligible, true);
  assert.equal(el.venue, 'shop'); assert.equal(el.totals.total, 120);
  assert.equal(m.invoiceEligibility({ ...order, orderStatus: 'fulfilled' }).eligible, true);
});

test('免费档/管理员/未付款/已退款拒，已退款走红字', () => {
  assert.equal(m.invoiceEligibility({ ...order, tier: 'free' }).reason, 'free_tier');
  assert.equal(m.invoiceEligibility({ ...order, isAdmin: true }).reason, 'admin_superset');
  for (const s of ['pending', 'cancelled', 'expired', undefined]) {
    assert.equal(m.invoiceEligibility({ ...order, orderStatus: s }).reason,
      'order_not_invoiceable', String(s));
  }
  assert.equal(m.invoiceEligibility({ ...order, orderStatus: 'refunded' }).reason,
    'credit_note_required');
  assert.throws(() => m.invoiceEligibility({ ...order, tier: 'vip' }), RangeError);
});

test('重复开票幂等 duplicate，不增生第二张', () => {
  const el = m.invoiceEligibility({ ...order, alreadyInvoiced: true });
  assert.equal(el.ok, true); assert.equal(el.duplicate, true); assert.equal(el.eligible, false);
  const built = m.buildInvoiceDraft({ ...order, alreadyInvoiced: true });
  assert.equal(built.duplicate, true); assert.equal(built.draft, null);
});

test('时长/货币/抬头校验，未知不静默放行', () => {
  assert.equal(m.invoiceEligibility({ ...order, durationMonths: 2 }).reason, 'bad_duration');
  assert.equal(m.invoiceEligibility({ ...order, currency: 'XXX' }).reason, 'unknown_currency');
  assert.equal(m.invoiceEligibility({ ...order, currency: null }).reason, 'unknown_currency');
  // 宿主扩货币白名单后放行
  assert.equal(m.invoiceEligibility({ ...order, currency: 'XXX', currencies: ['XXX'] }).eligible, true);
  for (const b of ['', '   ', null, 42, 'x'.repeat(121)]) {
    assert.equal(m.invoiceEligibility({ ...order, buyerName: b }).reason,
      'bad_buyer_name', String(b).slice(0, 12));
  }
});

test('申请窗口与日期校验：窗外拒、未来付款拒、坏日期拒', () => {
  assert.equal(m.invoiceEligibility({ ...order, requestWindowDays: 10 }).reason, 'outside_window');
  assert.equal(m.invoiceEligibility({ ...order, requestWindowDays: 30 }).eligible, true);
  assert.equal(m.invoiceEligibility({ ...order, today: '2026-12-31' }).reason, 'paid_in_future');
  assert.equal(m.invoiceEligibility({ ...order, paidAt: '2027-02-30' }).reason, 'bad_paid_at');
  assert.equal(m.invoiceEligibility({ ...order, today: 'bad' }).reason, 'bad_today');
});

test('草稿：未开明标、票号 null、金额对平、price 仍 null', () => {
  const built = m.buildInvoiceDraft({ ...order, subtotal: 110, tax: 15, discount: 5 });
  assert.equal(built.ok, true);
  assert.equal(built.draft.status, 'draft_not_issued');
  assert.equal(built.draft.invoiceNumber, null);
  assert.equal(built.draft.venue, 'shop');
  assert.equal(built.draft.total, 120);
  assert.equal(built.draft.price, null);
  assert.match(built.draft.itemLabel, /会员中级·年付/);
  assert.equal(m.buildInvoiceDraft({ ...order, tier: 'free' }).draft, null);
});

test('意图双闸 fail-closed：通道未开拒，开后只出意图不开票', () => {
  const closed = m.validateInvoiceIntent(order);
  assert.equal(closed.ok, false); assert.equal(closed.reason, 'invoice_channel_not_open');
  assert.equal(closed.draft.status, 'draft_not_issued'); // 草稿可备，票未开
  const open = m.validateInvoiceIntent({ ...order, invoiceChannelOpen: true });
  assert.equal(open.ok, true); assert.equal(open.intent.venue, 'shop');
  assert.equal(open.intent.total, 120);
  assert.equal(m.validateInvoiceIntent({ ...order, alreadyInvoiced: true }).duplicate, true);
});

test('公共面无内部方法名', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'invoice_check.js'), 'utf8');
  assert.equal(/八维|判决器|军师|gw\.|octafuse/i.test(src), false);
});
