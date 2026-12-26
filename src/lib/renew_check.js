'use strict';
/**
 * renew_check.js — 会员续费校验（商店大类纯逻辑）
 *
 * 定版口径：商店=买会员，续费恒在商店、永不指市场；price=null 价格待定，
 * 定价/支付属保留域，价格未定或支付未开时续费意图 fail-closed 拒绝，
 * 不冒充可续、不扣款。管理员超集无续费，免费档无可续（那是购买升级）。
 * 与 upgrade_check 分工：那件算升级/降档差价，本件专管续费生命周期——
 * 未到期续费从到期日叠加不丢已付天数；宽限/过期后才续从付款日起算、
 * 不倒签补收空窗期费用，付款成功才恢复写入（宽限内数据只读保留不删）。
 * 自动续费默认关、必须用户明示同意才可开（手动续一次不等于同意自动续），
 * 取消自动续费随时可办、不罚没当前已付期。重复订单幂等不二次叠加。
 *
 * 纯逻辑零依赖（复用 tier_charts 档位表 + shop_logic 时长/报价/到期/状态
 * 口径防漂移）：不读 DOM、不联网、不存偏好、不碰支付、不发提醒、不删数据。
 */
const { TIERS } = require('./tier_charts.js');
const { DURATIONS, quote, expiryDate, membershipStatus } = require('./shop_logic.js');

const DAY = 86400000;
const DEFAULT_MAX_ADVANCE_MONTHS = 24; // 提前续费叠加上限，防误操作叠到多年后
const MAX_ADVANCE_MONTHS_CAP = 36;
const DEFAULT_RETRY_OFFSETS = Object.freeze([1, 3, 7]); // 自动续费失败重试间隔天数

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
function addMonths(dateISO, months) {
  const d = parseDate(dateISO);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last))));
}
function isMoney(v) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 &&
    Math.abs(v * 100 - Math.round(v * 100)) < 1e-9;
}

/**
 * 续费策略校验：自动续费默认必须关（传 autoRenewDefault=true 判错，
 * 不许默认勾选）；提前叠加上限 1..36 月；重试间隔严格递增正整数。
 */
function validateRenewPolicy(policy) {
  const p = policy || {};
  if (p.autoRenewDefault === true) return { ok: false, reason: 'auto_renew_must_opt_in' };
  const max = p.maxAdvanceMonths === undefined ? DEFAULT_MAX_ADVANCE_MONTHS : p.maxAdvanceMonths;
  if (!Number.isInteger(max) || max < 1 || max > MAX_ADVANCE_MONTHS_CAP) {
    return { ok: false, reason: 'bad_max_advance_months' };
  }
  const retry = p.retryOffsetsDays === undefined ? [...DEFAULT_RETRY_OFFSETS] : p.retryOffsetsDays;
  if (!Array.isArray(retry) || retry.length > 5 ||
      retry.some((n, i) => !Number.isInteger(n) || n < 1 || n > 30 || (i > 0 && n <= retry[i - 1]))) {
    return { ok: false, reason: 'bad_retry_offsets' };
  }
  return { ok: true, autoRenewDefault: false, maxAdvanceMonths: max, retryOffsetsDays: retry };
}

/**
 * 续费资格判定（不报价不扣款）。
 * 入参 { tier, expiresAt, today, durationMonths, isAdmin?, graceDays?,
 *         maxAdvanceMonths?, pendingChangeTier?, cancelPendingChange?,
 *         orderId?, renewalHistory }
 * renewalHistory 必须传数组（未知拒绝，不许靠漏传重置幂等账）；
 * 同 orderId 已 applied 判 duplicate 不二次叠加。
 * 返回 phase: active（叠加）/ grace_readonly（付款起算恢复写）/ expired（付款起算）。
 */
function renewEligibility(input) {
  const o = input || {};
  tierIndex(o.tier); // 未知档抛错不猜
  if (o.isAdmin) return { ok: false, reason: 'admin_superset', venue: 'shop' };
  if (o.tier === 'free') return { ok: false, reason: 'free_tier_not_renewable', venue: 'shop' };
  if (!DURATIONS.some((d) => d.months === o.durationMonths)) {
    return { ok: false, reason: 'unknown_duration', venue: 'shop' };
  }
  const exp = parseDate(o.expiresAt), today = parseDate(o.today);
  if (!exp) return { ok: false, reason: 'bad_expires_at', venue: 'shop' };
  if (!today) return { ok: false, reason: 'bad_today', venue: 'shop' };
  const pol = validateRenewPolicy({ maxAdvanceMonths: o.maxAdvanceMonths });
  if (!pol.ok) return { ok: false, reason: pol.reason, venue: 'shop' };
  if (!Array.isArray(o.renewalHistory)) {
    return { ok: false, reason: 'renewal_history_unknown', venue: 'shop' };
  }
  if (o.orderId !== undefined) {
    if (typeof o.orderId !== 'string' || o.orderId.trim() === '') {
      return { ok: false, reason: 'bad_order_id', venue: 'shop' };
    }
    const dup = o.renewalHistory.some((h) => h && h.orderId === o.orderId && h.applied === true);
    if (dup) return { ok: false, reason: 'duplicate_renewal', duplicate: true, charge: 0, venue: 'shop' };
  }
  if (o.pendingChangeTier !== undefined && o.pendingChangeTier !== null) {
    tierIndex(o.pendingChangeTier);
    if (o.cancelPendingChange !== true) {
      return { ok: false, reason: 'pending_change_conflict', venue: 'shop' };
    }
  }
  const graceDays = Number.isInteger(o.graceDays) && o.graceDays >= 0 ? o.graceDays : 0;
  const status = membershipStatus(o.expiresAt, o.today, { graceDays });
  const phase = status === 'active' ? 'active'
    : status === 'grace_readonly' ? 'grace_readonly' : 'expired';
  // 未到期从到期日叠加不丢天数；宽限/过期从今天起算不倒签
  const baseDate = phase === 'active' ? o.expiresAt : o.today;
  const newExpiry = expiryDate(baseDate, o.durationMonths);
  if (newExpiry > addMonths(o.today, pol.maxAdvanceMonths)) {
    return { ok: false, reason: 'exceeds_max_advance', phase, newExpiry, venue: 'shop' };
  }
  return { ok: true, phase, tier: o.tier, durationMonths: o.durationMonths,
    baseDate, newExpiry,
    daysLeft: Math.max(0, Math.round((exp - today) / DAY)),
    gapDays: Math.max(0, Math.round((today - exp) / DAY)),
    restoresWrite: phase !== 'active',
    cancelsPendingChange: !!(o.pendingChangeTier && o.cancelPendingChange === true),
    venue: 'shop' };
}

/**
 * 自动续费同意校验：默认关；开启须明示同意 + 同意时刻 + 已绑支付方式
 * （只收布尔标记，凭证本身永不进本件）。手动续费不产生自动续费同意。
 */
function validateAutoRenewConsent(input) {
  const o = input || {};
  tierIndex(o.tier);
  if (o.isAdmin) return { ok: false, reason: 'admin_superset', autoRenew: false };
  if (o.tier === 'free') return { ok: false, reason: 'free_tier_not_renewable', autoRenew: false };
  if (o.enabled !== true) return { ok: true, autoRenew: false, reason: 'auto_renew_off' };
  if (!DURATIONS.some((d) => d.months === o.durationMonths)) {
    return { ok: false, reason: 'unknown_duration', autoRenew: false };
  }
  if (o.explicitConsent !== true) {
    return { ok: false, reason: 'explicit_consent_required', autoRenew: false };
  }
  const at = parseDate(o.consentedAt), today = parseDate(o.today);
  if (!at) return { ok: false, reason: 'bad_consented_at', autoRenew: false };
  if (today && at > today) return { ok: false, reason: 'consent_in_future', autoRenew: false };
  if (o.paymentMethodOnFile !== true) {
    return { ok: false, reason: 'payment_method_required', autoRenew: false };
  }
  return { ok: true, autoRenew: true, tier: o.tier, durationMonths: o.durationMonths,
    consentedAt: o.consentedAt, cancelAnytime: true, venue: 'shop' };
}

/**
 * 自动续费日程（只算点不扣款不发送）：扣款前提醒（默认提前 7/1 天）、
 * 到期日扣款尝试、失败重试点（不越过宽限末日）。未同意/已取消无日程。
 */
function autoRenewSchedule(input) {
  const o = input || {};
  const consent = validateAutoRenewConsent(o);
  if (!consent.ok) return { ok: false, reason: consent.reason, scheduled: false, points: [] };
  if (!consent.autoRenew) return { ok: true, scheduled: false, reason: 'auto_renew_off', points: [] };
  const exp = parseDate(o.expiresAt);
  if (!exp) return { ok: false, reason: 'bad_expires_at', scheduled: false, points: [] };
  const pol = validateRenewPolicy({ retryOffsetsDays: o.retryOffsetsDays });
  if (!pol.ok) return { ok: false, reason: pol.reason, scheduled: false, points: [] };
  const graceDays = Number.isInteger(o.graceDays) && o.graceDays >= 0 ? o.graceDays : 0;
  const graceEnd = iso(addDays(exp, graceDays));
  const before = Array.isArray(o.remindBeforeDays) ? o.remindBeforeDays : [7, 1];
  const points = [];
  for (const n of before) {
    if (Number.isInteger(n) && n > 0) points.push({ date: iso(addDays(exp, -n)), kind: 'before_charge' });
  }
  points.push({ date: o.expiresAt, kind: 'charge_attempt' });
  for (const n of pol.retryOffsetsDays) {
    const d = iso(addDays(exp, n));
    if (d <= graceEnd) points.push({ date: d, kind: 'retry' });
  }
  const seen = new Set(), uniq = [];
  for (const p of points.sort((a, b) => a.date.localeCompare(b.date))) {
    const k = p.date + '|' + p.kind;
    if (!seen.has(k)) { seen.add(k); uniq.push(p); }
  }
  return { ok: true, scheduled: true, points: uniq, graceEnd, venue: 'shop' };
}

/**
 * 续费意图双闸 fail-closed：资格过 + 价格已定 + 支付已开才出 intent。
 * intent 明标 autoRenew（默认 false，手动续不顺带开通自动续）、
 * 付款成功才生效恢复写；只校验不扣款不落库不删数据。
 */
function validateRenewIntent(input) {
  const o = input || {};
  const el = renewEligibility(o);
  if (!el.ok) return { ok: false, reason: el.reason, venue: 'shop' };
  if (!isMoney(o.monthlyPrice)) return { ok: false, reason: 'price_pending', venue: 'shop' };
  if (o.paymentOpen !== true) return { ok: false, reason: 'payment_not_open', venue: 'shop' };
  let autoRenew = false;
  if (o.enableAutoRenew === true) {
    const c = validateAutoRenewConsent({ ...o, enabled: true });
    if (!c.ok) return { ok: false, reason: c.reason, venue: 'shop' };
    autoRenew = true;
  }
  return { ok: true, intent: { venue: 'shop', action: 'renew_membership',
    tier: o.tier, durationMonths: o.durationMonths,
    amount: quote(o.monthlyPrice, o.durationMonths, { annualFactor: o.annualFactor }),
    phase: el.phase, baseDate: el.baseDate, newExpiry: el.newExpiry,
    restoresWriteOnPayment: el.restoresWrite, autoRenew,
    cancelsPendingChange: el.cancelsPendingChange } };
}

/**
 * 续费面动作校验：cancel_auto_renew 随时放行且不罚没已付期；
 * enable_auto_renew 走同意闸；backdate（倒签补期）与 delete_data 恒拒。
 */
function validateRenewAction(input) {
  const o = input || {};
  tierIndex(o.tier);
  if (o.action === 'delete_data') return { ok: false, reason: 'never_auto_delete' };
  if (o.action === 'backdate') return { ok: false, reason: 'backdating_forbidden', venue: 'shop' };
  if (o.isAdmin) return { ok: false, reason: 'admin_superset' };
  if (o.action === 'cancel_auto_renew') {
    return { ok: true, autoRenew: false, keepsCurrentExpiry: true, venue: 'shop' };
  }
  if (o.action === 'enable_auto_renew') {
    const c = validateAutoRenewConsent({ ...o, enabled: true });
    return c.ok ? { ok: true, autoRenew: true, venue: 'shop' }
      : { ok: false, reason: c.reason, autoRenew: false };
  }
  if (o.action === 'renew') return { ok: true, venue: 'shop' };
  return { ok: false, reason: 'unknown_action' };
}

module.exports = {
  DEFAULT_MAX_ADVANCE_MONTHS,
  validateRenewPolicy,
  renewEligibility,
  validateAutoRenewConsent,
  autoRenewSchedule,
  validateRenewIntent,
  validateRenewAction,
};
