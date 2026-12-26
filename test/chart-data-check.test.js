'use strict';
const assert = require('node:assert');
const { validateChartDataPolicy, deriveChartData } = require('../src/lib/chart_data_check.js');
const NOW = '2026-12-24T21:00:00+08:00';
const cell = (over = {}) => ({ source: { kind: 'brain_db', label: '我的大脑库' },
  unit: '个', window: '30d', updatedAt: '2026-12-24T20:00:00+08:00',
  points: [{ t: '2026-12-23T20:00:00+08:00', v: 10 },
    { t: '2026-12-24T20:00:00+08:00', v: 12 }], current: 12, ...over });
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
t('policy rejects sample-as-real and empty-as-zero', () => {
  assert.equal(validateChartDataPolicy({ sampleAsReal: true }).ok, false);
  assert.equal(validateChartDataPolicy({ emptyAsZero: true }).ok, false);
  assert.equal(validateChartDataPolicy({}).ok, true);
});
t('real cell with source/freshness/unit passes, trend derived', () => {
  const r = deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: cell() } });
  assert.equal(r.ok, true); assert.equal(r.realCount, 1);
  assert.equal(r.cells[0].trend, 'up'); assert.equal(r.cells[0].stale, false);
});
t('missing unlocked cell is honest gap, locked go shop', () => {
  const r = deriveChartData({ tier: 'free', now: NOW, cells: {} });
  assert.deepEqual(r.gaps, ['knowledge_nodes', 'knowledge_links']);
  assert.equal(r.cells[2].state, 'locked'); assert.equal(r.cells[2].action, 'shop');
});
t('locked slot carrying data is leak', () => {
  const r = deriveChartData({ tier: 'free', now: NOW,
    cells: { growth_trend: cell() } });
  assert.equal(r.ok, false); assert.match(r.errors[0], /locked_slot_data_leak/);
});
t('no source label rejected', () => {
  const r = deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: cell({ source: {} }) } });
  assert.equal(r.ok, false);
});
t('empty points honest no_data, current claim rejected, true zero ok', () => {
  const empty = deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: cell({ points: [], current: undefined }) } });
  assert.equal(empty.cells[0].state, 'no_data');
  const fake = deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: cell({ points: [], current: 0 }) } });
  assert.equal(fake.ok, false);
  const zero = deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: cell({ points: [{ t: '2026-12-24T20:00:00+08:00', v: 0 }], current: 0 }) } });
  assert.equal(zero.cells[0].state, 'real'); assert.equal(zero.cells[0].current, 0);
});
t('stale labelled not current', () => {
  const r = deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: cell({ updatedAt: '2026-12-20T20:00:00+08:00' }) } });
  assert.equal(r.cells[0].stale, true);
});
t('current must equal last point, trend cannot lie', () => {
  assert.equal(deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: cell({ current: 99 }) } }).ok, false);
  assert.equal(deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: cell({ trend: 'down' }) } }).ok, false);
});
t('points increasing, not future', () => {
  const dup = cell({ points: [{ t: '2026-12-24T20:00:00+08:00', v: 1 },
    { t: '2026-12-24T20:00:00+08:00', v: 2 }], current: 2 });
  assert.equal(deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: dup } }).ok, false);
});
t('sample marked never counts real', () => {
  const r = deriveChartData({ tier: 'medium', now: NOW,
    cells: { market: { sample: true } } });
  assert.equal(r.cells[5].state, 'sample'); assert.equal(r.realCount, 0);
});
t('private data owner only, credential rejected', () => {
  assert.equal(deriveChartData({ tier: 'free', now: NOW, audience: 'group',
    cells: {} }).ok, false);
  assert.equal(deriveChartData({ tier: 'free', now: NOW,
    cells: { knowledge_nodes: cell({ apiKey: 'x' }) } }).ok, false);
});
t('admin superset six unlocked, price null', () => {
  const r = deriveChartData({ tier: 'free', isAdmin: true, now: NOW, cells: {} });
  assert.equal(r.gaps.length, 6); assert.equal(r.price, null);
  assert.equal(r.destination, 'shop');
});
console.log(n + '/12 pass');
