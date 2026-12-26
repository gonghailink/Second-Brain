'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  validateReceiptPolicy, receiptDecision, buildReceiptDraft,
  receiptState, validateReceiptIntent, validateReceiptAction,
} = require('../src/lib/receipt_check.js');

const base = {
  tier: 'entry', orderId: 'ord-1', accountId: 'acct-1',
  orderStatus: 'paid', amountPaid: 10, currency: 'USD',
  durationMonths: 1, payerName: 'Test User', paidAt: '2026-12-24',
  today: '2026-12-24', history: [],
};
const issued = [{ orderId: 'ord-1', receiptId: 'rcpt-1',
  status: 'issued', reissues: 0, issuedAt: '2026-12-24' }];

test('policy: bad switches rejected, bounds checked', () => {
  assert.equal(validateReceiptPolicy({}).ok, true);
  for (const k of ['chargeForReceipt', 'receiptBeforePayment',
    'receiptAsInvoice', 'validAfterRefund', 'reissueNewNumber',
    'deleteRecords', 'externalOnly']) {
    assert.equal(validateReceiptPolicy({ [k]: true }).ok, false, k);
  }
  assert.equal(validateReceiptPolicy({ maxReissues: 21 }).ok, false);
  assert.equal(validateReceiptPolicy({ maxReissues: -1 }).ok, false);
  assert.equal(validateReceiptPolicy({ maxReissues: 0 }).ok, true);
});

test('first receipt: issue_original, shop, free, not invoice', () => {
  const d = receiptDecision(base);
  assert.equal(d.decision, 'issue_original');
  assert.equal(d.venue, 'shop');
  assert.equal(d.charge, 0);
  assert.equal(d.price, null);
  assert.equal(d.isInvoice, false);
  assert.equal(d.receiptId, null);
  assert.equal(d.idempotencyKey, 'receipt:acct-1:ord-1');
});

test('history must be array; duplicate original rejected', () => {
  const noHist = { ...base }; delete noHist.history;
  assert.equal(receiptDecision(noHist).reason, 'history_required');
  assert.equal(receiptDecision({ ...base, history: 'x' }).reason,
    'history_required');
  assert.equal(receiptDecision({ ...base,
    history: [...issued, { ...issued[0], receiptId: 'rcpt-2' }] }).reason,
    'duplicate_original');
  assert.equal(receiptDecision({ ...base,
    history: [{ orderId: 'ord-1', receiptId: 'r', status: 'lost' }] }).reason,
    'bad_history_entry');
});

test('reissue is a copy with same number, capped', () => {
  const d = receiptDecision({ ...base, history: issued });
  assert.equal(d.decision, 'reissue_copy');
  assert.equal(d.receiptId, 'rcpt-1');
  assert.equal(d.copy, true);
  assert.equal(d.reissueNumber, 1);
  const capped = receiptDecision({ ...base,
    history: [{ ...issued[0], reissues: 5 }] });
  assert.equal(capped.reason, 'reissue_limit');
  assert.equal(receiptDecision({ ...base, history: issued,
    maxReissues: 0 }).reason, 'reissue_limit');
});

test('unpaid, free, admin get no receipt', () => {
  for (const s of ['pending', 'cancelled', 'expired']) {
    assert.equal(receiptDecision({ ...base, orderStatus: s }).reason,
      'order_not_receiptable', s);
  }
  assert.equal(receiptDecision({ ...base, tier: 'free' }).reason, 'free_tier');
  assert.equal(receiptDecision({ ...base, isAdmin: true }).reason,
    'admin_superset');
  assert.equal(receiptDecision({ ...base, orderStatus: 'fulfilled' }).decision,
    'issue_original');
});

test('refund voids, partial refund amends, voided stays voided', () => {
  const v = receiptDecision({ ...base, orderStatus: 'refunded',
    history: issued });
  assert.equal(v.decision, 'void_required');
  assert.equal(v.receiptId, 'rcpt-1');
  assert.equal(v.alreadyVoided, false);
  const v2 = receiptDecision({ ...base, orderStatus: 'refunded',
    history: [{ ...issued[0], status: 'voided' }] });
  assert.equal(v2.alreadyVoided, true);
  assert.equal(receiptDecision({ ...base,
    orderStatus: 'partially_refunded', history: issued }).decision,
    'amended_required');
  assert.equal(receiptDecision({ ...base,
    history: [{ ...issued[0], status: 'voided' }] }).reason,
    'receipt_voided');
});

test('amounts reconcile to the cent, price pending not guessed', () => {
  assert.equal(receiptDecision({ ...base, amountPaid: null }).reason,
    'price_pending');
  assert.equal(receiptDecision({ ...base, amountPaid: 10.001 }).reason,
    'price_pending');
  assert.equal(receiptDecision({ ...base, subtotal: 9, tax: 1 }).decision,
    'issue_original');
  assert.equal(receiptDecision({ ...base, subtotal: 9, tax: 0.5 }).reason,
    'total_mismatch');
  assert.equal(receiptDecision({ ...base, subtotal: 12, discount: 2 })
    .decision, 'issue_original');
});

test('fields validated: ids, duration, currency, payer, dates', () => {
  assert.equal(receiptDecision({ ...base, orderId: '' }).reason, 'bad_order_id');
  assert.equal(receiptDecision({ ...base, accountId: null }).reason,
    'bad_account_id');
  assert.equal(receiptDecision({ ...base, durationMonths: 2 }).reason,
    'bad_duration');
  assert.equal(receiptDecision({ ...base, currency: 'XXX' }).reason,
    'unknown_currency');
  assert.equal(receiptDecision({ ...base, payerName: ' ' }).reason,
    'bad_payer_name');
  assert.equal(receiptDecision({ ...base, paidAt: '2026-13-01' }).reason,
    'bad_paid_at');
  assert.equal(receiptDecision({ ...base, today: '2026-12-23' }).reason,
    'paid_in_future');
  assert.throws(() => receiptDecision({ ...base, tier: 'vip' }), RangeError);
});

test('channels must include in_app', () => {
  assert.equal(receiptDecision({ ...base, channels: ['email'] }).reason,
    'in_app_required');
  assert.equal(receiptDecision({ ...base, channels: ['sms'] }).reason,
    'bad_channels');
  assert.equal(receiptDecision({ ...base,
    channels: ['in_app', 'email'] }).decision, 'issue_original');
});

test('draft is not issued, not invoice, copy marked', () => {
  const b = buildReceiptDraft(base);
  assert.equal(b.draft.status, 'draft_not_issued');
  assert.equal(b.draft.receiptId, null);
  assert.equal(b.draft.isInvoice, false);
  assert.equal(b.draft.invoiceHint, 'invoice_check');
  assert.equal(b.draft.total, 10);
  assert.equal(b.draft.price, null);
  const c = buildReceiptDraft({ ...base, history: issued });
  assert.equal(c.draft.copy, true);
  assert.equal(c.draft.receiptId, 'rcpt-1');
  assert.equal(buildReceiptDraft({ ...base, orderStatus: 'pending' }).draft,
    null);
});

test('state derivation', () => {
  assert.equal(receiptState(base).state, 'none');
  assert.equal(receiptState({ ...base, history: issued }).state, 'issued');
  assert.equal(receiptState({ ...base, orderStatus: 'refunded',
    history: issued }).state, 'void');
  assert.equal(receiptState({ ...base,
    orderStatus: 'partially_refunded' }).state, 'amended');
  assert.equal(receiptState({ ...base, orderStatus: 'pending' }).state,
    'blocked');
});

test('intent fail-closed until receipt feature open', () => {
  assert.equal(validateReceiptIntent(base).reason, 'receipt_not_open');
  const ok = validateReceiptIntent({ ...base, receiptOpen: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.intent.venue, 'shop');
  assert.equal(validateReceiptIntent({ ...base, receiptOpen: true,
    orderStatus: 'refunded', history: issued }).ok, false);
});

test('actions: allow, deny, redirect to neighbours', () => {
  for (const t of ['issue_receipt', 'reissue_copy', 'view_receipt']) {
    assert.equal(validateReceiptAction({ type: t }).ok, true, t);
  }
  for (const t of ['charge_for_receipt', 'receipt_before_payment',
    'receipt_as_invoice', 'reissue_after_refund', 'reissue_new_number',
    'delete_receipt_records', 'external_only_delivery']) {
    assert.equal(validateReceiptAction({ type: t }).ok, false, t);
  }
  assert.equal(validateReceiptAction({ type: 'issue_invoice' }).nextStep,
    'invoice_check');
  assert.equal(validateReceiptAction({ type: 'refund_order' }).nextStep,
    'refund_check');
  assert.equal(validateReceiptAction({ type: 'nope' }).reason,
    'unknown_action');
});

test('public surface has no internal method name', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'receipt_check.js'), 'utf8');
  assert.equal(src.includes('八' + '维'), false);
});
