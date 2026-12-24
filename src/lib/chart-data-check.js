'use strict';
/** chart_data_check.js — 六格图表真数据校验（纯逻辑）
 * 掌舵人问（2026-12-24）：六格图表真数据不懂，大厂怎么搞？
 * 大厂口径落成校验：每格数据必须说清四件事——
 *  ①来源：哪来的（大脑库/用户自接接口/平台统计），带标签；
 *  ②新鲜度：数据时刻 updated_at，过期明标 stale 不冒充现行；
 *  ③单位与口径：单位、统计窗口（如近7天），数带标签；
 *  ④诚实空态：没数据就报 no_data，绝不拿 0 或示例数冒充
 *    真数；真 0（来源明确报 0）才许显示 0。
 * 序列点时间须递增、不重复、不在未来；当前值须等于末点；
 * 趋势由序列派生不听声明。会员分级沿 tier_charts：普通2/
 * 入门4/中级6/高级6+深数据，锁格不得携带真数据（防越级
 * 漏数），锁格点击去商店永不去市场。示例/演示数据必须
 * 明标 sample，永不计真。私有数据只许 owner 本人看。
 * 本件不联网不取数不渲染，price=null，sellable=0。 */
const { INDICATORS, chartSlots } = require('./tier_charts.js');
const SOURCE_KINDS = ['brain_db', 'user_api', 'platform_stats'];
const WINDOWS = ['today', '7d', '30d', '90d', 'all'];
const STALE_MS = 24 * 3600 * 1000; // 超过1天未更新明标过期
const MAX_POINTS = 366;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, ...extra };
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const h = hasCredentialField(v); if (h) return h; }
  }
  return null;
}
/** 政策校验：防示例冒充真数、防空态填0、防锁格漏数。 */
function validateChartDataPolicy(p = {}) {
  const errors = [];
  if (p.sampleAsReal) errors.push('sample_never_counts_as_real');
  if (p.emptyAsZero) errors.push('empty_is_no_data_not_zero');
  if (p.hideSource) errors.push('source_label_required');
  if (p.hideFreshness) errors.push('freshness_label_required');
  if (p.staleAsCurrent) errors.push('stale_must_be_labelled');
  if (p.lockedSlotCarriesData) errors.push('locked_slot_no_data_leak');
  if (p.lockGoesMarket) errors.push('lock_to_shop_never_market');
  if (p.sharePrivateToGroup) errors.push('private_data_owner_only');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
function checkSlot(slot, cell, nowMs) {
  const id = slot.indicator.id;
  if (!slot.unlocked) {
    // 锁格：只许锁态，携带任何真数据即漏数。
    if (cell && (cell.points || cell.current !== undefined)) {
      return { id, ok: false, reason: 'locked_slot_data_leak' };
    }
    return { id, ok: true, state: 'locked', action: 'shop' };
  }
  if (!cell) return { id, ok: true, state: 'no_data', reason: 'missing_cell' };
  if (cell.sample) return { id, ok: true, state: 'sample', countsAsReal: false };
  const src = cell.source || {};
  if (!SOURCE_KINDS.includes(src.kind) || !src.label) {
    return { id, ok: false, reason: 'source_required' };
  }
  if (!cell.unit || !WINDOWS.includes(cell.window)) {
    return { id, ok: false, reason: 'unit_and_window_required' };
  }
  const updated = Date.parse(cell.updatedAt || '');
  if (!Number.isFinite(updated)) return { id, ok: false, reason: 'updated_at_required' };
  if (updated > nowMs) return { id, ok: false, reason: 'updated_in_future' };
  const points = cell.points;
  if (!Array.isArray(points) || points.length === 0) {
    // 来源明确报空：诚实空态；不许同时声明当前值冒充有数。
    if (cell.current !== undefined) return { id, ok: false, reason: 'empty_but_current_claimed' };
    return { id, ok: true, state: 'no_data', source: src.label,
      stale: nowMs - updated > STALE_MS };
  }
  if (points.length > MAX_POINTS) return { id, ok: false, reason: 'too_many_points_downsample' };
  let prevT = -Infinity;
  for (const pt of points) {
    const t = Date.parse(pt.t || '');
    if (!Number.isFinite(t) || !Number.isFinite(pt.v)) {
      return { id, ok: false, reason: 'bad_point' };
    }
    if (t <= prevT) return { id, ok: false, reason: 'points_not_increasing' };
    if (t > nowMs) return { id, ok: false, reason: 'point_in_future' };
    prevT = t;
  }
  const last = points[points.length - 1];
  if (cell.current !== last.v) return { id, ok: false, reason: 'current_must_equal_last_point' };
  const first = points[0];
  const trend = points.length < 2 || last.v === first.v ? 'flat'
    : last.v > first.v ? 'up' : 'down';
  if (cell.trend !== undefined && cell.trend !== trend) {
    return { id, ok: false, reason: 'trend_must_be_derived' };
  }
  return { id, ok: true, state: 'real', current: last.v, unit: cell.unit,
    window: cell.window, source: src.label, trend,
    stale: nowMs - updated > STALE_MS, countsAsReal: true };
}
/** 派生六格真数据状态：逐格校验，缺格诚实点名。 */
function deriveChartData(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  const pol = validateChartDataPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const nowMs = Date.parse(input.now || '');
  if (!Number.isFinite(nowMs)) return stop('bad_now');
  if (input.audience && input.audience !== 'owner') {
    return stop('private_data_owner_only');
  }
  let slots;
  try { slots = chartSlots(input.tier, { isAdmin: !!input.isAdmin }); }
  catch (e) { return stop('unknown_tier'); }
  const cells = input.cells || {};
  for (const k of Object.keys(cells)) {
    if (!INDICATORS.some((x) => x.id === k)) return stop('unknown_indicator', { id: k });
  }
  const results = slots.map((s) => checkSlot(s, cells[s.indicator.id], nowMs));
  const bad = results.filter((r) => !r.ok);
  const real = results.filter((r) => r.state === 'real').length;
  const gaps = results.filter((r) => r.state === 'no_data').map((r) => r.id);
  return { decision: bad.length ? 'stop' : 'ok', ok: bad.length === 0,
    charge: 0, price: null, sellable: 0, destination: 'shop',
    purchasable: false, cells: results, realCount: real, gaps,
    errors: bad.map((r) => r.id + ':' + r.reason) };
}
module.exports = { SOURCE_KINDS, WINDOWS, STALE_MS,
  validateChartDataPolicy, deriveChartData };
