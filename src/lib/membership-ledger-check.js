'use strict';
/** membership_ledger_check.js — 会员账本校验（纯逻辑，会员管理下一步）
 * 图纸（2026-12-24 定版）：四档免费/入门15/中级35/高级70美刀
 * 暂定可配置、支付开通保留域；开通哪档自动打开对应开关，
 * 到期收回、数据保留。本件管「账本」面，与 activation/renew/
 * upgrade/cancel 单动作件分工：会员状态不靠改一行字段，靠
 * 只追加事件账本派生——开通/升级/降档预约/续费/取消预约/
 * 到期/再开通逐件入账，当前档位、周期、待生效变更、开关
 * 全由账本在 asOf 时刻派生复算，声明状态不许自己说了算。
 * 规矩：事件 seq 严格递增、eventId 唯一防重复入账、生效
 * 时刻不倒退不回溯改账；升级立即生效，降档/取消只预约、
 * 周期末才生效（已付周期不没收）；到期自动回免费档、基础
 * 功能永开、数据保留、单项已购不没收；买会员只走商店永
 * 不走市场；账本不带金额/凭证（价表与支付另闸），price
 * 恒 null、sellable 0。本件不联网不落库不扣款不真开通。 */
const { TIERS } = require('./tier_charts.js');
const { deriveMembershipSwitches } = require('./membership_switch_check.js');

const EVENT_TYPES = Object.freeze(['activate', 'upgrade', 'downgrade_scheduled',
  'renew', 'cancel_scheduled', 'expire', 'reactivate']);
const SOURCES = Object.freeze(['shop', 'admin_grant', 'system_expiry']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue', 'secret', 'token',
  'password', 'authorization', 'bearer', 'cardNumber', 'bankAccount',
  'amount', 'amountCents', 'charged', 'paymentId'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, ...extra };
}
function tierIndex(id) { return TIERS.findIndex((t) => t.id === id); }
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function forbiddenField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = forbiddenField(v); if (hit) return hit; }
  }
  return null;
}

function validateMembershipLedgerPolicy(p = {}) {
  const errors = [];
  if (p.mutableStateRow) errors.push('append_only_ledger_derives_state');
  if (p.backdateEvents) errors.push('no_backdated_events');
  if (p.immediateDowngrade) errors.push('downgrade_at_period_end');
  if (p.cancelConfiscatesPeriod) errors.push('paid_period_kept_on_cancel');
  if (p.expiryDeletesData) errors.push('expiry_keeps_data');
  if (p.expiryRevokesSinglePurchase) errors.push('single_purchase_kept_on_expiry');
  if (p.buyAtMarket) errors.push('buy_at_shop_never_market');
  if (p.manualPerFeatureActivation) errors.push('activation_auto_opens_switches');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}

/** 校验整册并派生 asOf 状态。events 按 seq 序，asOf 必填 ISO。 */
function deriveMembershipFromLedger(input = {}) {
  const bad = forbiddenField(input);
  if (bad) return stop('forbidden_field_rejected', { field: bad });
  const pol = validateMembershipLedgerPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.memberId)) return stop('missing_member_id');
  const asOf = parseTime(input.asOf);
  if (asOf === null) return stop('invalid_as_of');
  const rawEvents = input.events === undefined ? [] : input.events;
  if (!Array.isArray(rawEvents)) return stop('events_not_array');
  const events = rawEvents.map((e) => (e && typeof e === 'object' ? { ...e } : e));

  // 结构闸：seq/id/时刻/来源/档位
  const seenIds = new Set();
  let prevSeq = 0; let prevAt = null;
  for (const e of events) {
    if (!e || typeof e !== 'object') return stop('event_not_object');
    if (!Number.isInteger(e.seq) || e.seq <= prevSeq) return stop('seq_not_increasing');
    prevSeq = e.seq;
    if (!isId(e.eventId) || seenIds.has(e.eventId)) return stop('duplicate_event_id');
    seenIds.add(e.eventId);
    if (!EVENT_TYPES.includes(e.type)) return stop('unknown_event_type');
    if (!SOURCES.includes(e.source)) {
      return stop(e.source === 'market' ? 'buy_at_shop_never_market' : 'unknown_source');
    }
    if (tierIndex(e.tier) < 0) return stop('unknown_tier');
    const at = parseTime(e.effectiveAt);
    if (at === null) return stop('invalid_effective_at');
    if (prevAt !== null && at < prevAt) return stop('event_backdated');
    prevAt = at;
    e._at = at;
    e._periodEnd = e.periodEnd === undefined ? null : parseTime(e.periodEnd);
    if (e.periodEnd !== undefined && e._periodEnd === null) return stop('invalid_period_end');
  }

  // 状态机：只应用 effectiveAt <= asOf 的事件，未来事件明标 pending
  let tier = 'free'; let status = 'free'; let periodEnd = null;
  let pendingTier = null; let autoRenew = false; let applied = 0;
  const future = [];
  for (const e of events) {
    if (e._at > asOf) { future.push(e.eventId); continue; }
    const paid = tier !== 'free' && status === 'active';
    const needPeriod = () => e._periodEnd !== null && e._periodEnd > e._at;
    switch (e.type) {
      case 'activate':
      case 'reactivate': {
        if (paid) return stop('already_active_use_upgrade_or_renew');
        if (e.tier === 'free') return stop('activate_paid_tier_only');
        if (!needPeriod()) return stop('period_end_required');
        tier = e.tier; status = 'active'; periodEnd = e._periodEnd;
        pendingTier = null; autoRenew = true;
        break;
      }
      case 'upgrade': {
        if (!paid) return stop('upgrade_requires_active');
        if (tierIndex(e.tier) <= tierIndex(tier)) return stop('upgrade_must_be_higher');
        if (!needPeriod() || e._periodEnd < periodEnd) return stop('upgrade_period_not_shortened');
        tier = e.tier; periodEnd = e._periodEnd; pendingTier = null;
        break;
      }
      case 'downgrade_scheduled': {
        if (!paid) return stop('downgrade_requires_active');
        if (tierIndex(e.tier) >= tierIndex(tier)) return stop('downgrade_must_be_lower');
        if (e._at < periodEnd && e.effectiveAt !== undefined && e.immediate) {
          return stop('downgrade_at_period_end');
        }
        pendingTier = e.tier; // 周期末才生效，已付周期不没收
        break;
      }
      case 'renew': {
        if (!paid) return stop('renew_requires_active');
        if (e.tier !== tier) return stop('renew_same_tier_only');
        if (!needPeriod() || e._periodEnd <= periodEnd) return stop('renew_must_extend');
        periodEnd = e._periodEnd; autoRenew = true; pendingTier = null;
        break;
      }
      case 'cancel_scheduled': {
        if (!paid) return stop('cancel_requires_active');
        autoRenew = false; pendingTier = 'free'; // 用满已付周期
        break;
      }
      case 'expire': {
        if (!paid) return stop('expire_requires_active');
        if (e.source !== 'system_expiry') return stop('expiry_by_system_only');
        if (e._at < periodEnd) return stop('expire_before_period_end');
        tier = 'free'; status = 'expired'; pendingTier = null; autoRenew = false;
        break;
      }
      default: return stop('unknown_event_type');
    }
    applied++;
  }
  for (const e of events) { delete e._at; delete e._periodEnd; }

  // 周期末自动结算：预约降档/取消/无续费到期，asOf 过周期末即生效
  let pendingApplied = null;
  if (status === 'active' && periodEnd !== null && asOf >= periodEnd) {
    // 无续费事件延长期末即到期：autoRenew 只是意愿，不冒充已续费
    pendingApplied = pendingTier || 'free';
    tier = pendingApplied;
    status = tier === 'free' ? 'expired' : 'active';
    pendingTier = null; autoRenew = false;
  }

  const switches = deriveMembershipSwitches({
    tier, membershipState: status === 'expired' ? 'expired' : 'active',
    platformSwitches: input.platformSwitches || {},
    singleGrants: input.singleGrants || [],
    isAdmin: !!input.isAdmin,
  });
  if (!switches.ok) return switches;

  return { decision: 'membership', ok: true, memberId: input.memberId,
    tier, status, periodEnd: periodEnd === null ? null : new Date(periodEnd).toISOString(),
    pendingTier, pendingApplied, autoRenew,
    appliedEvents: applied, futureEvents: future,
    dataRetained: true, switchesOn: switches.onCount, switchesOff: switches.offCount,
    reservedOffCount: switches.reservedOffCount,
    manager: 'membership_group', charge: 0, price: null, sellable: 0 };
}

module.exports = { EVENT_TYPES, SOURCES, validateMembershipLedgerPolicy,
  deriveMembershipFromLedger };
