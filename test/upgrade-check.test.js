'use strict';
// 合成价表仅验逻辑，明标非定价决定；真 price=null。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { classifyChange, quoteChange, validateChangeIntent, upgradePaths } = require('../src/lib/upgrade_check.js');

const PRICES = { free: 0, entry: 10, medium: 20, advanced: 50 };

test('分类四态与未知档抛错', () => {
  assert.equal(classifyChange('free', 'entry'), 'upgrade');
  assert.equal(classifyChange('medium', 'entry'), 'downgrade');
  assert.equal(classifyChange('entry', 'entry'), 'renew');
  assert.equal(classifyChange('free', 'free'), 'same_free');
  assert.throws(() => classifyChange('entry', 'nope'), RangeError);
});

test('免费升入门整期价无抵扣', () => {
  const q = quoteChange({ currentTier: 'free', targetTier: 'entry', months: 1, prices: PRICES, today: '2026-12-24' });
  assert.equal(q.ok, true); assert.equal(q.charge, 10); assert.equal(q.credit, 0);
  assert.equal(q.newExpiry, '2027-01-24'); assert.equal(q.venue, 'shop');
});

test('付费升级剩余价值抵扣', () => {
  // entry 月付 12-01 起 2027-01-01 到期，12-16 剩 16/31 天
  const q = quoteChange({ currentTier: 'entry', targetTier: 'medium', months: 1, prices: PRICES,
    startedAt: '2026-12-01', expiresAt: '2027-01-01', today: '2026-12-16' });
  assert.equal(q.ok, true);
  assert.ok(q.credit > 5 && q.credit < 5.4, `credit=${q.credit}`);
  assert.equal(q.charge, Math.round((20 - q.credit) * 100) / 100);
});

test('价格未定 fail-closed', () => {
  const q = quoteChange({ currentTier: 'free', targetTier: 'entry', months: 1,
    prices: { entry: null }, today: '2026-12-24' });
  assert.equal(q.ok, false); assert.equal(q.reason, 'price_pending'); assert.equal(q.charge, null);
});

test('续费到期叠加、过期从今天算', () => {
  const a = quoteChange({ currentTier: 'entry', targetTier: 'entry', months: 3, prices: PRICES,
    expiresAt: '2027-02-01', today: '2026-12-24' });
  assert.equal(a.charge, 30); assert.equal(a.newExpiry, '2027-05-01');
  const b = quoteChange({ currentTier: 'entry', targetTier: 'entry', months: 1, prices: PRICES,
    expiresAt: '2026-12-01', today: '2026-12-24' });
  assert.equal(b.newExpiry, '2027-01-24');
});

test('降档到期生效不退差价', () => {
  const q = quoteChange({ currentTier: 'medium', targetTier: 'free', months: 1, prices: PRICES,
    expiresAt: '2027-03-01', today: '2026-12-24' });
  assert.equal(q.ok, true); assert.equal(q.charge, 0); assert.equal(q.refund, 0);
  assert.equal(q.effective, '2027-03-01');
});

test('年付折算系数可配', () => {
  const q = quoteChange({ currentTier: 'free', targetTier: 'advanced', months: 12, prices: PRICES,
    today: '2026-12-24', annualFactor: 10 / 12 });
  assert.equal(q.charge, 500);
});

test('意图校验：管理员/支付未开/全过', () => {
  const base = { currentTier: 'free', targetTier: 'entry', months: 1, prices: PRICES, today: '2026-12-24' };
  assert.equal(validateChangeIntent({ ...base, isAdmin: true, paymentOpen: true }).reason, 'admin_superset');
  assert.equal(validateChangeIntent({ ...base, paymentOpen: false }).reason, 'payment_not_open');
  const ok = validateChangeIntent({ ...base, paymentOpen: true });
  assert.equal(ok.ok, true); assert.equal(ok.intent.venue, 'shop'); assert.equal(ok.intent.charge, 10);
});

test('坏日期与未知时长拒绝', () => {
  assert.equal(quoteChange({ currentTier: 'entry', targetTier: 'medium', months: 1, prices: PRICES,
    startedAt: '2026-02-30', expiresAt: '2027-01-01', today: '2026-12-24' }).reason, 'bad_membership_dates');
  assert.equal(quoteChange({ currentTier: 'free', targetTier: 'entry', months: 2, prices: PRICES,
    today: '2026-12-24' }).reason, 'unknown_duration');
});

test('升级路径与公共面无内部方法名', () => {
  assert.deepEqual(upgradePaths('entry').map((p) => p.tier), ['medium', 'advanced']);
  assert.deepEqual(upgradePaths('advanced'), []);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'upgrade_check.js'), 'utf8');
  assert.equal(/八维|判决器|gw\.333200/.test(src), false);
});
