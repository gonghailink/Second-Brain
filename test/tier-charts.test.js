'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/tier_charts.js');

test('显示数：普通2 入门4 中级6 高级6', () => {
  assert.equal(m.visibleChartCount('free'), 2);
  assert.equal(m.visibleChartCount('entry'), 4);
  assert.equal(m.visibleChartCount('medium'), 6);
  assert.equal(m.visibleChartCount('advanced'), 6);
});

test('普通用户只显示基础两格，其余锁', () => {
  const slots = m.chartSlots('free');
  assert.deepEqual(slots.map((s) => s.unlocked), [true, true, false, false, false, false]);
  assert.ok(slots.slice(0, 2).every((s) => s.indicator.basic));
});

test('锁格点击去商店买会员，永不去市场', () => {
  for (const tier of ['free', 'entry']) {
    for (const s of m.chartSlots(tier).filter((x) => !x.unlocked)) {
      assert.equal(s.lockAction, 'shop');
    }
  }
  assert.equal(m.upgradeHint('free').action, 'shop');
});

test('高级解锁深数据，中级不解锁', () => {
  assert.ok(m.chartSlots('advanced').every((s) => s.deepData));
  assert.ok(m.chartSlots('medium').every((s) => !s.deepData));
});

test('管理员超集：普通等级也全图+深数据', () => {
  assert.equal(m.visibleChartCount('free', { isAdmin: true }), 6);
  assert.ok(m.chartSlots('free', { isAdmin: true }).every((s) => s.deepData && s.lockAction === null));
  assert.equal(m.upgradeHint('free', { isAdmin: true }), null);
});

test('升级提示逐档正确，最高档无提示', () => {
  assert.deepEqual({ ...m.upgradeHint('free') },
    { from: 'free', to: 'entry', lockedNow: 4, chartsAfter: 4, deepDataAfter: false, action: 'shop', price: null });
  assert.equal(m.upgradeHint('medium').deepDataAfter, true);
  assert.equal(m.upgradeHint('advanced'), null);
});

test('price=null，不写死金额', () => {
  assert.equal(m.PRICE, null);
  assert.ok(m.TIERS.every((t) => !('price' in t)));
});

test('图框换指标/图型校验：锁格不可换、未知指标/图型拒绝', () => {
  assert.deepEqual(m.validateChartChoice('free', 0, 'market', '柱状'), { ok: true });
  assert.equal(m.validateChartChoice('free', 2, 'market', '柱状').reason, 'slot_locked');
  assert.equal(m.validateChartChoice('medium', 5, 'nope', '柱状').reason, 'unknown_indicator');
  assert.equal(m.validateChartChoice('medium', 5, 'market', '饼图').reason, 'unknown_chart_type');
  assert.equal(m.validateChartChoice('medium', 6, 'market', '柱状').reason, 'slot_out_of_range');
});

test('未知等级抛错，不静默降级', () => {
  assert.throws(() => m.chartSlots('vip'), RangeError);
  assert.throws(() => m.upgradeHint('vip'), RangeError);
});

test('公共面无内部方法名', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/lib/tier_charts.js'), 'utf8');
  assert.ok(!src.includes('八维'), 'public code must not expose internal method name');
  assert.ok(m.INDICATORS.some((i) => i.label === '成长趋势'));
});
