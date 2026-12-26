'use strict';
/** billing_anchor_check.js — 会员账期锚日校验（纯逻辑）
 * 会员管理下一步：付费周期到期日怎样算才不漂移。与
 * renew（续费叠加/自动续费同意）/renewal_timing（何时
 * 打开续费入口）/expiry_sweep（到期清扫）/proration
 * （升降档差价）分工，专管「锚日」：开通日即锚日，
 * 月付 1/31 开通 → 2 月末到期 → 3/31 再到期，锚日
 * 31 永不被短月吃掉漂成 28；年付 2/29 开通 → 平年
 * 2/28、闰年回到 2/29。周期只许月/季/半年/年（宿主
 * 可配置启用子集），短月按整周期算不逐日折价、不因
 * 天数少多收少收；改锚日只许主人亲改、下一周期生效、
 * 永不缩短已付周期；时区只影响显示不改变锚日。免费
 * 档无账期。开通/续费去商店永不去市场。本件只判定
 * 日期意图：不联网不落库不扣款不真开通，price=null、
 * sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');

const PERIOD_MONTHS = Object.freeze({
  monthly: 1, quarterly: 3, semiannual: 6, annual: 12,
});
const MAX_CYCLES = 120;
const MAX_SCHEDULE = 24;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    price: null, sellable: 0, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') {
      const hit = hasCredentialField(v); if (hit) return hit;
    }
  }
  return null;
}
function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
function daysInMonth(y, m) {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30,
    31, 31, 30, 31, 30, 31][m - 1];
}
/** 严格解析 YYYY-MM-DD 真实日期，假日期（如 2/30）拒绝。 */
function parseDate(s) {
  if (typeof s !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = +m[1]; const mo = +m[2]; const d = +m[3];
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12) return null;
  if (d < 1 || d > daysInMonth(y, mo)) return null;
  return { y, m: mo, d };
}
function fmt(y, m, d) {
  const p = (v, n) => String(v).padStart(n, '0');
  return `${p(y, 4)}-${p(m, 2)}-${p(d, 2)}`;
}
/** 从开通日加 months 个月，锚日保留、短月钳到月末。 */
function addMonthsAnchored(start, months, anchorDay) {
  const total = (start.y * 12 + (start.m - 1)) + months;
  const y = Math.floor(total / 12); const m = (total % 12) + 1;
  const last = daysInMonth(y, m);
  const d = Math.min(anchorDay, last);
  return { date: fmt(y, m, d), clamped: d < anchorDay, anchorDay };
}
function allowedPeriods(policy) {
  const list = (policy || {}).enabledPeriods || Object.keys(PERIOD_MONTHS);
  if (!Array.isArray(list) || list.length === 0) return null;
  if (list.some((p) => !(p in PERIOD_MONTHS))) return null;
  if (new Set(list).size !== list.length) return null;
  return list;
}

function validateBillingAnchorPolicy(p = {}) {
  const errors = [];
  if (p.anchorDriftsAfterShortMonth) errors.push('anchor_day_preserved');
  if (p.shortMonthPerDayProration) errors.push('calendar_period_not_per_day');
  if (p.shortMonthExtraCharge) errors.push('no_short_month_extra_charge');
  if (p.timezoneChangesAnchor) errors.push('timezone_display_only');
  if (p.silentAnchorChange) errors.push('anchor_change_owner_visible');
  if (p.anchorChangeShortensPaidPeriod) {
    errors.push('paid_period_never_shortened');
  }
  if (p.billingAtMarket) errors.push('billing_at_shop_never_market');
  if (allowedPeriods(p) === null) errors.push('bad_enabled_periods');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0,
    price: null, sellable: 0 };
}

function base(input) {
  return { tier: input.tier || 'entry', goTo: 'shop',
    dataRetained: true, charge: 0, price: null, sellable: 0 };
}
function guard(input) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateBillingAnchorPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const tier = input.tier || 'entry';
  if (!TIERS.some((t) => t.id === tier)) return stop('unknown_tier');
  if (tier === 'free') return stop('free_tier_no_billing_period');
  if (!(input.period in PERIOD_MONTHS)) return stop('unknown_period');
  if (!allowedPeriods(input.policy || {}).includes(input.period)) {
    return stop('period_not_enabled_by_host');
  }
  const start = parseDate(input.startDate);
  if (!start) return stop('bad_start_date');
  return { start, tier };
}

/** 第 cycles 个周期末到期日（cycles>=1），锚日不漂移。 */
function periodEnd(input = {}) {
  const g = guard(input);
  if (g.decision) return g;
  const cycles = input.cycles === undefined ? 1 : input.cycles;
  if (!Number.isInteger(cycles) || cycles < 1 || cycles > MAX_CYCLES) {
    return stop('bad_cycles');
  }
  const anchorDay = g.start.d;
  const end = addMonthsAnchored(g.start,
    PERIOD_MONTHS[input.period] * cycles, anchorDay);
  return { decision: 'period_end', ok: true, startDate: input.startDate,
    period: input.period, cycles, periodEndDate: end.date,
    anchorDay, clampedToMonthEnd: end.clamped,
    anchorPreserved: true, ...base(input) };
}

/** 连续 count 个周期末清单，逐期验锚日不漂移。 */
function periodSchedule(input = {}) {
  const g = guard(input);
  if (g.decision) return g;
  const count = input.count === undefined ? 12 : input.count;
  if (!Number.isInteger(count) || count < 1 || count > MAX_SCHEDULE) {
    return stop('bad_count');
  }
  const anchorDay = g.start.d;
  const ends = [];
  for (let i = 1; i <= count; i++) {
    const e = addMonthsAnchored(g.start,
      PERIOD_MONTHS[input.period] * i, anchorDay);
    ends.push({ cycle: i, periodEndDate: e.date,
      clampedToMonthEnd: e.clamped });
  }
  return { decision: 'period_schedule', ok: true,
    startDate: input.startDate, period: input.period, anchorDay,
    ends, anchorPreserved: true, ...base(input) };
}

/** 改锚日：主人亲改、下一周期生效、已付周期不缩短。 */
function changeAnchor(input = {}) {
  const g = guard(input);
  if (g.decision) return g;
  if (!isId(input.ownerId) || !isId(input.actorId)) {
    return stop('missing_ids');
  }
  if (input.actorId !== input.ownerId) {
    return stop('owner_changes_own_anchor_only');
  }
  if (!Number.isInteger(input.newAnchorDay)
      || input.newAnchorDay < 1 || input.newAnchorDay > 31) {
    return stop('bad_anchor_day');
  }
  if (input.effective === 'immediate') {
    return stop('anchor_change_next_cycle_only');
  }
  const cur = periodEnd({ ...input, cycles: input.cycles || 1 });
  if (!cur.ok) return cur;
  if (input.newAnchorDay === g.start.d) {
    return { decision: 'anchor_unchanged_idempotent', ok: true,
      action: 'none', anchorDay: g.start.d,
      currentPeriodEndDate: cur.periodEndDate, ...base(input) };
  }
  return { decision: 'change_anchor', ok: true,
    action: 'apply_from_next_cycle', oldAnchorDay: g.start.d,
    newAnchorDay: input.newAnchorDay,
    currentPeriodEndDate: cur.periodEndDate,
    effectiveFrom: cur.periodEndDate,
    paidPeriodShortened: false, noticeRequired: true, ...base(input) };
}

module.exports = { PERIOD_MONTHS, MAX_CYCLES, MAX_SCHEDULE,
  parseDate, addMonthsAnchored, validateBillingAnchorPolicy,
  periodEnd, periodSchedule, changeAnchor };
