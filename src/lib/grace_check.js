'use strict';
/**
 * grace_check.js — 会员到期宽限期校验（商店大类纯逻辑）
 *
 * 定版口径：付费档到期后进入宽限期只读（grace_readonly，见 shop_logic
 * membershipStatus，本件复用防漂移），宽限天数由宿主配置、本件不写死；
 * 宽限内可读/可导出/可去商店续费恢复，不可写新数据、不可删用户数据；
 * 宽限过后回落免费档，超免费额的数据只读保留、永不自动删除（数据主权
 * 在用户，删除须用户主动）。续费/升级恒在商店，永不指市场。
 * price=null 价格待定：本件不报价、不扣款、不开通，只校验宽限状态与
 * 权限面。管理员超集无到期/宽限概念。免费档无宽限（本就是回落档）。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 状态判定）：
 * 不读 DOM、不联网、不存偏好、不碰支付、不删任何数据。
 */
const { TIERS } = require('./tier_charts.js');
const { membershipStatus } = require('./shop_logic.js');

const DAY = 86400000;
const MAX_GRACE_DAYS = 90; // 配置上限防误配无限宽限，宿主可调小不可调大

function tierIndex(id) {
  const i = TIERS.findIndex((t) => t.id === id);
  if (i < 0) throw new RangeError(`unknown tier: ${id}`);
  return i;
}
function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
function iso(d) { return d.toISOString().slice(0, 10); }
function addDays(d, n) { return new Date(d.getTime() + n * DAY); }

/**
 * 宽限策略校验：graceDays 须整数 0..MAX_GRACE_DAYS；0 = 到期即回落
 * （合法但明标 no_grace）；负数/小数/超上限判错不静默修正。
 */
function validateGracePolicy(policy) {
  const p = policy || {};
  const g = p.graceDays;
  if (!Number.isInteger(g) || g < 0 || g > MAX_GRACE_DAYS) {
    return { ok: false, reason: 'bad_grace_days', graceDays: null };
  }
  return { ok: true, graceDays: g, noGrace: g === 0, readonly: true, deleteData: false };
}

/**
 * 宽限状态全判定。
 * 入参 { tier, expiresAt, today, graceDays, isAdmin? }
 * 返回 { ok, phase, ... } phase:
 *  admin（超集无宽限）/ free（免费档无宽限）/ active / grace_readonly / expired_fallback
 * 权限面 permissions: { read, write, exportData, renewVenue }
 * 数据面 dataAction: none（不动）/ readonly_keep（只读保留）——永不 delete。
 */
function graceState(input) {
  const o = input || {};
  tierIndex(o.tier); // 未知档抛错不猜
  const pol = validateGracePolicy({ graceDays: o.graceDays === undefined ? 0 : o.graceDays });
  if (!pol.ok) return { ok: false, reason: pol.reason, phase: null };
  if (o.isAdmin) {
    return { ok: true, phase: 'admin', graceDays: pol.graceDays,
      permissions: { read: true, write: true, exportData: true, renewVenue: null },
      dataAction: 'none', fallbackTier: null };
  }
  if (o.tier === 'free') {
    return { ok: true, phase: 'free', graceDays: pol.graceDays,
      permissions: { read: true, write: true, exportData: true, renewVenue: 'shop' },
      dataAction: 'none', fallbackTier: null };
  }
  const exp = parseDate(o.expiresAt), today = parseDate(o.today);
  if (!exp) return { ok: false, reason: 'bad_expires_at', phase: null };
  if (!today) return { ok: false, reason: 'bad_today', phase: null };
  const status = membershipStatus(o.expiresAt, o.today, { graceDays: pol.graceDays });
  const graceEnd = addDays(exp, pol.graceDays);
  const base = { ok: true, graceDays: pol.graceDays, expiresAt: o.expiresAt,
    graceEnd: iso(graceEnd), renewVenue: 'shop' };
  if (status === 'active') {
    return { ...base, phase: 'active',
      daysLeft: Math.round((exp - today) / DAY),
      permissions: { read: true, write: true, exportData: true, renewVenue: 'shop' },
      dataAction: 'none', fallbackTier: null };
  }
  if (status === 'grace_readonly') {
    return { ...base, phase: 'grace_readonly',
      graceDaysLeft: Math.round((graceEnd - today) / DAY),
      permissions: { read: true, write: false, exportData: true, renewVenue: 'shop' },
      dataAction: 'readonly_keep', fallbackTier: 'free' };
  }
  return { ...base, phase: 'expired_fallback', graceDaysLeft: 0,
    permissions: { read: true, write: false, exportData: true, renewVenue: 'shop' },
    dataAction: 'readonly_keep', fallbackTier: 'free',
    note: '回落免费档；超额数据只读保留不自动删除，续费去商店恢复' };
}

/**
 * 提醒点计算（宿主按此发提醒，本件不发送）：
 * 到期前 remindBeforeDays（默认 [7,1] 可配）/ 到期日 / 宽限首日 /
 * 宽限最后一日。graceDays=0 时无宽限提醒。日期升序去重。
 */
function reminderSchedule(input) {
  const o = input || {};
  const pol = validateGracePolicy({ graceDays: o.graceDays === undefined ? 0 : o.graceDays });
  if (!pol.ok) return { ok: false, reason: pol.reason, points: [] };
  const exp = parseDate(o.expiresAt);
  if (!exp) return { ok: false, reason: 'bad_expires_at', points: [] };
  const before = Array.isArray(o.remindBeforeDays) ? o.remindBeforeDays : [7, 1];
  const points = [];
  for (const n of before) {
    if (Number.isInteger(n) && n > 0) points.push({ date: iso(addDays(exp, -n)), kind: 'before_expiry' });
  }
  points.push({ date: o.expiresAt, kind: 'expiry_day' });
  if (pol.graceDays > 0) {
    points.push({ date: iso(addDays(exp, 1)), kind: 'grace_start' });
    points.push({ date: iso(addDays(exp, pol.graceDays)), kind: 'grace_last_day' });
  }
  const seen = new Set(), uniq = [];
  for (const p of points.sort((a, b) => a.date.localeCompare(b.date))) {
    const k = p.date + '|' + p.kind;
    if (!seen.has(k)) { seen.add(k); uniq.push(p); }
  }
  return { ok: true, points: uniq, venue: 'shop' };
}

/**
 * 宽限期动作校验（fail-closed）：
 * read/export/renew 宽限内放行（renew 恒 shop）；write 宽限内拒
 * （grace_readonly）；delete_data 任何阶段拒（须用户主动走删除流程，
 * 不由宽限触发）；extend_grace 拒（宽限一次定死，不可反复延长冒充续费）。
 */
function validateGraceAction(input) {
  const o = input || {};
  const st = graceState(o);
  if (!st.ok) return { ok: false, reason: st.reason };
  const action = o.action;
  if (action === 'delete_data') return { ok: false, reason: 'never_auto_delete', phase: st.phase };
  if (action === 'extend_grace') return { ok: false, reason: 'grace_not_extendable', phase: st.phase, venue: 'shop' };
  if (action === 'read' || action === 'export') return { ok: true, phase: st.phase };
  if (action === 'renew') {
    if (st.phase === 'admin') return { ok: false, reason: 'admin_superset', phase: st.phase };
    return { ok: true, phase: st.phase, venue: 'shop' };
  }
  if (action === 'write') {
    return st.permissions.write
      ? { ok: true, phase: st.phase }
      : { ok: false, reason: 'grace_readonly', phase: st.phase, venue: 'shop' };
  }
  return { ok: false, reason: 'unknown_action', phase: st.phase };
}

module.exports = {
  MAX_GRACE_DAYS,
  validateGracePolicy,
  graceState,
  reminderSchedule,
  validateGraceAction,
};
