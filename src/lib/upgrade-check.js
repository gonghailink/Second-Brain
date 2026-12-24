'use strict';
/**
 * upgrade_check.js — 会员升级/降档/续费差价校验（商店大类纯逻辑）
 *
 * 掌舵人定版（2026-12-24）：商店=买会员，市场=虚拟世界购物/开店/广告，
 * 升级动作恒在商店。price=null 价格待定，定价/支付属保留域：价格未定或
 * 支付未开时一切变更意图 fail-closed 拒绝，不冒充可买、不扣款。
 * 管理员超集无购买动作。降档不即时生效：到期后降，期间权益不变，
 * 不退差价（策略可配 refundOnDowngrade 默认 false）。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 时长/到期口径防漂移）：
 * 不读 DOM、不联网、不存偏好、不碰支付。金额由宿主传入价表，本件只算
 * 差价与校验意图，扣款永远不在本件。
 */
const { TIERS } = require('./tier_charts.js');
const { DURATIONS, expiryDate } = require('./shop_logic.js');

function tierIndex(id) {
  const i = TIERS.findIndex((t) => t.id === id);
  if (i < 0) throw new RangeError(`unknown tier: ${id}`);
  return i;
}
function isPosPrice(v) { return typeof v === 'number' && Number.isFinite(v) && v > 0; }
function round2(v) { return Math.round(v * 100) / 100; }
function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
const DAY = 86400000;

/**
 * 变更分类：upgrade / downgrade / renew（同档续费）/ same_free。
 * 未知档抛 RangeError 不静默降级。
 */
function classifyChange(currentTier, targetTier) {
  const c = tierIndex(currentTier), t = tierIndex(targetTier);
  if (t > c) return 'upgrade';
  if (t < c) return 'downgrade';
  return currentTier === 'free' ? 'same_free' : 'renew';
}

/**
 * 差价计算（按剩余天数折算旧档未用价值抵扣新档整期价）。
 * 入参：{ currentTier, targetTier, months, prices:{tier:月价}, startedAt,
 *         expiresAt, today, annualFactor? }
 * 返回 { ok, reason?, kind, charge, credit, newExpiry, effective }
 * - 价格任一未定（null/非正数）→ ok=false reason=price_pending，charge=null
 * - 升级：charge = 新档整期价 - 旧档剩余价值（下限 0），即时生效，
 *   新到期 = today + months（旧剩余折成抵扣，不叠加天数防双算）
 * - 续费：charge = 整期价，到期 = max(today, expiresAt) + months
 * - 降档：charge=0，到期后生效 effective=expiresAt，不退差价
 * - 免费档为目标且当前付费 = 降档；当前免费目标免费 = same_free 拒绝
 */
function quoteChange(input) {
  const o = input || {};
  const kind = classifyChange(o.currentTier, o.targetTier);
  const dur = DURATIONS.find((d) => d.months === o.months);
  if (!dur) return { ok: false, reason: 'unknown_duration', kind, charge: null };
  if (kind === 'same_free') return { ok: false, reason: 'free_tier_not_purchasable', kind, charge: null };
  const prices = o.prices || {};
  const newMonthly = prices[o.targetTier];
  const curMonthly = prices[o.currentTier];
  if (kind !== 'downgrade' && !isPosPrice(newMonthly)) {
    return { ok: false, reason: 'price_pending', kind, charge: null };
  }
  const today = parseDate(o.today);
  if (!today) return { ok: false, reason: 'bad_today', kind, charge: null };
  const factor = o.months === 12 && typeof o.annualFactor === 'number' && o.annualFactor > 0 && o.annualFactor <= 1
    ? o.annualFactor : 1;
  const fullPrice = isPosPrice(newMonthly) ? round2(newMonthly * o.months * factor) : 0;

  if (kind === 'downgrade') {
    const exp = parseDate(o.expiresAt);
    return { ok: true, kind, charge: 0, credit: 0, refund: 0,
      effective: exp ? o.expiresAt : o.today, newExpiry: null, venue: 'shop' };
  }
  if (kind === 'renew') {
    const exp = parseDate(o.expiresAt);
    const base = exp && exp > today ? o.expiresAt : o.today;
    return { ok: true, kind, charge: fullPrice, credit: 0,
      effective: o.today, newExpiry: expiryDate(base, o.months), venue: 'shop' };
  }
  // upgrade
  let credit = 0;
  const exp = parseDate(o.expiresAt), start = parseDate(o.startedAt);
  if (o.currentTier !== 'free') {
    if (!isPosPrice(curMonthly)) return { ok: false, reason: 'price_pending', kind, charge: null };
    if (!exp || !start || exp <= start) return { ok: false, reason: 'bad_membership_dates', kind, charge: null };
    const totalDays = Math.round((exp - start) / DAY);
    const remainDays = Math.max(0, Math.min(totalDays, Math.round((exp - today) / DAY)));
    credit = round2(curMonthly * (totalDays / 30.4375) * (remainDays / totalDays));
  }
  return { ok: true, kind, charge: round2(Math.max(0, fullPrice - credit)), credit,
    fullPrice, effective: o.today, newExpiry: expiryDate(o.today, o.months), venue: 'shop' };
}

/**
 * 变更意图校验 fail-closed：管理员/支付未开/价格未定/未知时长全拒并给 reason。
 * 全过才出 intent（venue 恒 shop，永不指市场），只校验不扣款不落库。
 */
function validateChangeIntent(input) {
  const o = input || {};
  if (o.isAdmin) return { ok: false, reason: 'admin_superset', venue: 'shop' };
  if (o.paymentOpen !== true) return { ok: false, reason: 'payment_not_open', venue: 'shop' };
  const q = quoteChange(o);
  if (!q.ok) return { ok: false, reason: q.reason, kind: q.kind, venue: 'shop' };
  return { ok: true, intent: { venue: 'shop', kind: q.kind, from: o.currentTier,
    to: o.targetTier, months: o.months, charge: q.charge, credit: q.credit || 0,
    effective: q.effective, newExpiry: q.newExpiry } };
}

/** 升级路径：当前档之上全部可升级目标（高档包含低档），最高档为空。 */
function upgradePaths(currentTier) {
  const i = tierIndex(currentTier);
  return TIERS.slice(i + 1).map((t) => ({ tier: t.id, label: t.label, venue: 'shop' }));
}

module.exports = { classifyChange, quoteChange, validateChangeIntent, upgradePaths };
