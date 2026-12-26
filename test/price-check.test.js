'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/price_check.js');

// 合成测试价表（仅验校验逻辑，不是定价决定；真定价保留域未定）
const SYNTHETIC = {
  version: 'test-v1',
  currency: 'USD',
  approved: true,
  effectiveAt: '2027-01-01',
  monthly: { free: 0, entry: 10, medium: 20, advanced: 50 },
};

test('默认暂定四档免费/15/35/70 USD：结构合法但未批准不 ready', () => {
  const v = m.validatePriceTable();
  assert.equal(v.ok, true);
  assert.equal(v.ready, false);
  assert.deepEqual([...v.pending], ['approved', 'effectiveAt']);
  assert.equal(m.PRICE, null); // 未开通售卖
  assert.deepEqual([...m.PAID_TIER_IDS], ['entry', 'medium', 'advanced']);
  assert.deepEqual({ ...m.DEFAULT_PRICE_TABLE.monthly }, { free: 0, entry: 15, medium: 35, advanced: 70 });
  assert.equal(m.DEFAULT_PRICE_TABLE.currency, 'USD');
  assert.equal(m.DEFAULT_PRICE_TABLE.status, 'provisional');
  assert.equal(m.formatPrice(m.DEFAULT_PRICE_TABLE, 'entry'), 'USD 15.00/月');
  assert.equal(m.formatPrice(m.DEFAULT_PRICE_TABLE, 'advanced'), 'USD 70.00/月');
  assert.equal(m.quoteFromTable(m.DEFAULT_PRICE_TABLE, 'advanced', 12), 700);
});

test('价可配置不写死：resolvePriceTable 逐档覆盖，未覆盖档保留默认', () => {
  const t = m.resolvePriceTable({ monthly: { entry: 20 } });
  assert.deepEqual({ ...t.monthly }, { free: 0, entry: 20, medium: 35, advanced: 70 });
  assert.equal(m.DEFAULT_PRICE_TABLE.monthly.entry, 15); // 默认表不被改
  const eur = m.resolvePriceTable({ currency: 'EUR', monthly: { entry: 14, medium: 32, advanced: 64 } });
  assert.equal(m.validatePriceTable(eur).ok, true);
  assert.equal(m.formatPrice(eur, 'medium'), 'EUR 32.00/月');
  // 覆盖成非法值不静默修正，校验判错
  assert.equal(m.validatePriceTable(m.resolvePriceTable({ monthly: { entry: 99 } })).ok, false);
  // 配置齐全+批准+生效日才 ready；默认暂定表仍不可售
  const ready = m.resolvePriceTable({ approved: true, effectiveAt: '2027-01-01' });
  assert.equal(m.validatePriceTable(ready).ready, true);
  assert.equal(m.sellableGate(m.DEFAULT_PRICE_TABLE, { paymentOpen: true }).sellable, false);
});

test('合成齐全价表 ready；缺批准/缺生效日不 ready', () => {
  assert.equal(m.validatePriceTable(SYNTHETIC).ready, true);
  const noApprove = m.validatePriceTable({ ...SYNTHETIC, approved: false });
  assert.equal(noApprove.ok, true);
  assert.equal(noApprove.ready, false);
  assert.ok(noApprove.pending.includes('approved'));
  const noDate = m.validatePriceTable({ ...SYNTHETIC, effectiveAt: null });
  assert.equal(noDate.ready, false);
  assert.ok(noDate.pending.includes('effectiveAt'));
});

test('月价须沿档位严格递增：配平/配反判错', () => {
  const flat = m.validatePriceTable({ ...SYNTHETIC, monthly: { free: 0, entry: 20, medium: 20, advanced: 50 } });
  assert.equal(flat.ok, false);
  assert.ok(flat.errors.includes('not_increasing:medium'));
  const reversed = m.validatePriceTable({ ...SYNTHETIC, monthly: { free: 0, entry: 50, medium: 20, advanced: 10 } });
  assert.equal(reversed.ok, false);
  assert.ok(reversed.errors.includes('not_increasing:medium'));
  assert.ok(reversed.errors.includes('not_increasing:advanced'));
});

test('免费档恒 0：给免费档标价判错，priceForTier 恒 0', () => {
  const v = m.validatePriceTable({ ...SYNTHETIC, monthly: { free: 5, entry: 10, medium: 20, advanced: 50 } });
  assert.equal(v.ok, false);
  assert.ok(v.errors.includes('free_must_be_zero'));
  assert.equal(m.priceForTier(SYNTHETIC, 'free'), 0);
  assert.equal(m.formatPrice(SYNTHETIC, 'free'), '免费');
});

test('非法金额判错：负数/零/字符串/三位小数不静默修正', () => {
  for (const bad of [-1, 0, '10', NaN, Infinity]) {
    const v = m.validatePriceTable({ ...SYNTHETIC, monthly: { free: 0, entry: bad, medium: 20, advanced: 50 } });
    assert.equal(v.ok, false, String(bad));
    assert.ok(v.errors.includes('invalid_amount:entry'), String(bad));
    assert.equal(m.priceForTier({ monthly: { entry: bad } }, 'entry'), null);
  }
  const precise = m.validatePriceTable({ ...SYNTHETIC, monthly: { free: 0, entry: 10.999, medium: 20, advanced: 50 } });
  assert.equal(precise.ok, false);
  assert.ok(precise.errors.includes('amount_precision:entry'));
});

test('未知档位/未知货币/坏生效日/坏版本判错，货币白名单可扩', () => {
  const v = m.validatePriceTable({ ...SYNTHETIC, monthly: { ...SYNTHETIC.monthly, vip: 99 } });
  assert.ok(v.errors.includes('unknown_tier:vip'));
  assert.ok(m.validatePriceTable({ ...SYNTHETIC, currency: 'XXX' }).errors.includes('unknown_currency'));
  assert.equal(m.validatePriceTable({ ...SYNTHETIC, currency: 'XXX' }, { currencies: ['XXX'] }).ready, true);
  assert.ok(m.validatePriceTable({ ...SYNTHETIC, effectiveAt: 'soon' }).errors.includes('invalid_effective_at'));
  assert.ok(m.validatePriceTable({ ...SYNTHETIC, version: ' ' }).errors.includes('invalid_version'));
  assert.equal(m.validatePriceTable(null).ok, false);
  assert.throws(() => m.priceForTier(SYNTHETIC, 'vip'), RangeError);
});

test('部分定价：已定档可读，未定档 pending 且报价 null', () => {
  const partial = { ...SYNTHETIC, monthly: { free: 0, entry: 10, medium: null, advanced: null } };
  const v = m.validatePriceTable(partial);
  assert.equal(v.ok, true);
  assert.equal(v.ready, false);
  assert.deepEqual([...v.pending], ['medium', 'advanced']);
  assert.equal(m.priceForTier(partial, 'entry'), 10);
  assert.equal(m.priceForTier(partial, 'medium'), null);
  assert.equal(m.quoteFromTable(partial, 'medium', 1), null);
  assert.equal(m.formatPrice(partial, 'medium'), '价格待定');
});

test('报价复用时长口径：月/季/半年等比，年付 10/12，未知时长抛错', () => {
  assert.equal(m.quoteFromTable(SYNTHETIC, 'entry', 1), 10);
  assert.equal(m.quoteFromTable(SYNTHETIC, 'entry', 3), 30);
  assert.equal(m.quoteFromTable(SYNTHETIC, 'medium', 6), 120);
  assert.equal(m.quoteFromTable(SYNTHETIC, 'advanced', 12), 500);
  assert.equal(m.quoteFromTable(SYNTHETIC, 'free', 12), null);
  assert.throws(() => m.quoteFromTable(SYNTHETIC, 'entry', 2), RangeError);
});

test('展示文案：已定带货币代码，未定恒价格待定，无货币不冒充已定', () => {
  assert.equal(m.formatPrice(SYNTHETIC, 'entry'), 'USD 10.00/月');
  assert.equal(m.formatPrice(m.resolvePriceTable({ monthly: { advanced: null } }), 'advanced'), '价格待定');
  assert.equal(m.formatPrice({ monthly: { entry: 10 }, currency: null }, 'entry'), '价格待定');
});

test('可售闸 fail-closed：默认双闸不过，齐全+支付开才 sellable', () => {
  const def = m.sellableGate();
  assert.equal(def.sellable, false);
  assert.deepEqual([...def.reasons], ['price_pending', 'payment_not_open']);
  assert.equal(def.action, 'shop');
  const noPay = m.sellableGate(SYNTHETIC);
  assert.equal(noPay.sellable, false);
  assert.deepEqual([...noPay.reasons], ['payment_not_open']);
  const open = m.sellableGate(SYNTHETIC, { paymentOpen: true });
  assert.equal(open.sellable, true);
  assert.deepEqual([...open.reasons], []);
  const invalid = m.sellableGate({ ...SYNTHETIC, monthly: { free: 0, entry: -1, medium: 20, advanced: 50 } }, { paymentOpen: true });
  assert.equal(invalid.sellable, false);
  assert.ok(invalid.reasons.includes('price_table_invalid'));
});

test('价表变更：涨/降/不变逐档明标，待定不算涨幅', () => {
  const newer = { ...SYNTHETIC, monthly: { free: 0, entry: 12, medium: 20, advanced: 40 } };
  const c = m.checkPriceChange(SYNTHETIC, newer);
  assert.deepEqual(c.changes.map((x) => x.kind), ['increase', 'unchanged', 'decrease']);
  assert.equal(c.hasIncrease, true);
  assert.equal(c.hasPending, false);
  const fromPending = m.checkPriceChange(m.resolvePriceTable({ monthly: { entry: null, medium: null, advanced: null } }), SYNTHETIC);
  assert.deepEqual(fromPending.changes.map((x) => x.kind), ['pending', 'pending', 'pending']);
  assert.equal(fromPending.hasIncrease, false);
  assert.equal(fromPending.hasPending, true);
  // 暂定价改价逐档明标：15->10 降、35->20 降、70->50 降
  const fromProvisional = m.checkPriceChange(m.DEFAULT_PRICE_TABLE, SYNTHETIC);
  assert.deepEqual(fromProvisional.changes.map((x) => x.kind), ['decrease', 'decrease', 'decrease']);
});

test('公共面无内部方法名；暂定价可配置且未批准不可售', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'price_check.js'), 'utf8');
  assert.equal(src.includes('八' + '维'), false);
  assert.deepEqual({ ...m.DEFAULT_PRICE_TABLE.monthly }, { free: 0, entry: 15, medium: 35, advanced: 70 });
  assert.equal(m.DEFAULT_PRICE_TABLE.approved, false);
  assert.equal(m.sellableGate().sellable, false);
});
