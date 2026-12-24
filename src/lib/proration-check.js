'use strict';
/** proration_check.js — 会员期中升降档差价校验（纯逻辑）
 * 掌舵人定版（2026-12-24 22:58–23:03）：四档暂定价普通免费/
 * 入门 USD15/中级35/高级70（可配置不写死，支付开通时点保留
 * 域）；开发会员管理系统，开通即打开对应开关，一步步完善。
 * 与 activation_check 分工：那件管首次开通/到期收回，本件管
 * 已付费周期内换档的差价试算——升级立即开增量开关、只补
 * 剩余周期差价（不收整月、不重复收已用部分）；降档不立即
 * 关开关、不退现金，登记到期生效，未用差额转下期抵扣试算。
 * 免费档进出不走本件（注册开通/到期收回归 activation）。
 * 本件只试算 intent：不联网不落库不扣款不退款不真换档，
 * price=null、sellable=0、charge=0；金额以分计、暂定价明示。 */
const { TIERS } = require('./tier_charts.js');
const { deriveMembershipSwitches } = require('./membership_switch_check.js');
const { resolvePriceTable, validatePriceTable } = require('./price_check.js');
const { DEFAULT_QUOTAS } = require('./activation_check.js');

const TIER_IDS = Object.freeze(TIERS.map((t) => t.id));
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'secret', 'token', 'password',
  'authorization', 'bearer', 'cardNumber', 'card_number', 'cvv', 'bankAccount'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, dueCents: 0, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function findForbidden(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(obj[k]);
    if (hit) return hit;
  }
  return null;
}
function validateProrationPolicy(p = {}) {
  const errors = [];
  if (p.chargeFullMonthOnUpgrade) errors.push('upgrade_charges_remaining_difference_only');
  if (p.chargeUsedPortionAgain) errors.push('used_portion_not_charged_twice');
  if (p.downgradeClosesImmediately) errors.push('downgrade_takes_effect_at_period_end');
  if (p.downgradeCashRefund) errors.push('downgrade_credit_not_cash_refund');
  if (p.manualPerFeatureActivation) errors.push('tier_change_auto_opens_switches');
  if (p.tierBypassesReservedOff) errors.push('platform_reserved_switch_highest');
  if (p.hardcodedPrice) errors.push('price_configurable_not_hardcoded');
  if (p.downgradeDeletesData) errors.push('downgrade_keeps_data');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.sellable) errors.push('sellable_zero_until_payment_opened');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
/** 期中换档试算：升级补剩余差价立即开，降档到期生效转抵扣。 */
function checkProration(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('credential_or_payment_field_rejected', { field: bad });
  const pol = validateProrationPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.changeId)) return stop('change_id_required');
  if (!isId(input.userId)) return stop('user_id_required');
  const { fromTier, toTier } = input;
  if (!TIER_IDS.includes(fromTier)) return stop('unknown_from_tier');
  if (!TIER_IDS.includes(toTier)) return stop('unknown_to_tier');
  if (fromTier === 'free' || toTier === 'free') {
    return stop('free_tier_change_via_activation_not_proration');
  }
  const start = parseTime(input.periodStart);
  const end = parseTime(input.periodEnd);
  const at = parseTime(input.changeAt);
  if (start === null) return stop('invalid_period_start');
  if (end === null) return stop('invalid_period_end');
  if (at === null) return stop('invalid_change_at');
  if (end <= start) return stop('period_end_must_be_after_start');
  if (at < start || at > end) return stop('change_at_outside_period');
  const table = resolvePriceTable(input.priceOverrides || {});
  const verdict = validatePriceTable(table);
  if (!verdict.ok) return stop('invalid_price_table', { errors: verdict.errors });
  const fromMonthly = table.monthly[fromTier];
  const toMonthly = table.monthly[toTier];
  if (!(fromMonthly > 0) || !(toMonthly > 0)) return stop('tier_price_not_configured');
  const totalMs = end - start;
  const remainingMs = end - at;
  const remainingRatio = remainingMs / totalMs;
  // 差价以分计、四舍五入到分；同档恒 0，不静默改价。
  const diffCents = Math.round((toMonthly - fromMonthly) * 100 * remainingRatio);
  const dir = TIER_IDS.indexOf(toTier) > TIER_IDS.indexOf(fromTier) ? 'upgrade'
    : TIER_IDS.indexOf(toTier) < TIER_IDS.indexOf(fromTier) ? 'downgrade' : 'same';
  const common = { ok: true, changeId: input.changeId, userId: input.userId,
    fromTier, toTier, direction: dir, remainingRatio,
    provisionalFromMonthly: fromMonthly, provisionalToMonthly: toMonthly,
    currency: table.currency, priceStatus: table.status,
    manualSteps: 0, dataRetained: true, charge: 0, price: null, sellable: 0 };
  if (dir === 'same') {
    return { ...common, decision: 'no_change', dueCents: 0, creditCents: 0,
      effectiveAt: input.changeAt, opened: [], closed: [] };
  }
  if (dir === 'downgrade') {
    // 期内开关与配额不动；未用差额只转下期抵扣试算，不退现金。
    return { ...common, decision: 'downgrade_scheduled', dueCents: 0,
      creditCents: Math.abs(diffCents), creditUse: 'next_renewal_only',
      cashRefundCents: 0, effectiveAt: input.periodEnd,
      scheduledTier: toTier, opened: [], closed: [],
      quotas: DEFAULT_QUOTAS[fromTier] };
  }
  const before = deriveMembershipSwitches({ tier: fromTier,
    isAdmin: !!input.isAdmin, singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {} });
  const after = deriveMembershipSwitches({ tier: toTier,
    isAdmin: !!input.isAdmin, singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {} });
  if (!before.ok) return stop(before.reason);
  if (!after.ok) return stop(after.reason);
  const was = new Map(before.switches.map((s) => [s.feature, s.on]));
  return { ...common, decision: 'upgrade_prorated', dueCents: diffCents,
    creditCents: 0, effectiveAt: input.changeAt, auto: true,
    requiresEvent: 'payment_confirmed',
    opened: after.switches.filter((s) => s.on && !was.get(s.feature)).map((s) => s.feature),
    closed: after.switches.filter((s) => !s.on && was.get(s.feature)).map((s) => s.feature),
    reservedStillOff: after.switches
      .filter((s) => s.reason === 'platform_reserved_off').map((s) => s.feature),
    quotas: DEFAULT_QUOTAS[toTier] };
}
module.exports = { validateProrationPolicy, checkProration };
