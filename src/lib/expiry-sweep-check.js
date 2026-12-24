'use strict';
/** expiry_sweep_check.js — 会员到期批处理回收校验（纯逻辑）
 * 会员管理下一步（2026-12-24 定版图纸）：开通即自动打开对应
 * 开关，到期反向同规——定时批处理（sweep）扫到周期末已过
 * 的付费会员，自动回收增量开关回免费档，数据保留不删、
 * 单项已购授权不没收、基础功能永不关。与 grace_check（宽
 * 限状态权限）/membership_ledger_check（事件派生状态）/
 * downgrade_check（用户申请降档调度）分工：本件专管「批处
 * 理执行闸」——谁该到期、谁不能动、竞态与批量事故怎么防。
 * 铁律：未到周期末不回收；管理员超集/免费档/暂停中不回收；
 * 续费已确认（新周期末在未来）不回收；续费支付待确认未超
 * 截止先暂缓不误杀；记录版本对不上（刚被续费/升级改过）
 * 暂缓等下一轮，不拿旧快照回收；坏记录只进 attention 不
 * 回收（fail-closed 单件）；重复会员两件都不动；单批回收
 * 数超宿主上限整批熔断（防时钟/数据事故一夜全员到期）；
 * 到期先入宽限只读（宿主给了 graceEndsAt 且未过），宽限
 * 过后才回免费；回收必须排通知、去商店续费永不去市场；
 * 平台保留开关（矩阵社交 OFF_RESERVED）回收不解锁。
 * 本件只判定意图：不联网不落库不扣款不删数据，
 * price=null、sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');
const { checkTierChange } = require('./membership_switch_check.js');

const RECORD_STATES = Object.freeze(['active', 'grace', 'paused', 'expired']);
const RENEWAL_STATES = Object.freeze(['none', 'pending', 'confirmed', 'failed']);
const DEFAULT_MAX_EXPIRE_PER_SWEEP = 500;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0,
    price: null, sellable: 0, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function tierIndex(id) { return TIERS.findIndex((t) => t.id === id); }
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const ms = Date.parse(v);
  return Number.isNaN(ms) ? null : ms;
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}

function validateExpirySweepPolicy(p = {}) {
  const errors = [];
  if (p.expireBeforePeriodEnd) errors.push('never_expire_before_period_end');
  if (p.expireAdmin) errors.push('admin_superset_never_expires');
  if (p.expirePaused) errors.push('paused_membership_frozen_not_expired');
  if (p.ignorePendingRenewal) errors.push('pending_renewal_defers_expiry');
  if (p.ignoreVersionMismatch) errors.push('stale_snapshot_defers_expiry');
  if (p.expiryDeletesData) errors.push('expiry_keeps_data');
  if (p.expiryRevokesSinglePurchase) errors.push('single_purchase_kept_on_expiry');
  if (p.basicLockedAfterExpiry) errors.push('basic_always_on');
  if (p.expiryUnlocksReserved) errors.push('platform_reserved_switch_highest');
  if (p.silentExpiry) errors.push('expiry_notice_required');
  if (p.manualPerFeatureClose) errors.push('expiry_auto_closes_switches');
  if (p.renewAtMarket) errors.push('renew_at_shop_never_market');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}

function classify(rec, asOf, dupIds) {
  const base = { memberId: isId(rec.memberId) ? rec.memberId : null };
  if (!base.memberId) return { ...base, action: 'attention', reason: 'missing_member_id' };
  if (dupIds.has(rec.memberId)) return { ...base, action: 'attention', reason: 'duplicate_member_record' };
  if (rec.isAdmin) return { ...base, action: 'skip', reason: 'admin_superset_never_expires' };
  if (tierIndex(rec.tier) < 0) return { ...base, action: 'attention', reason: 'unknown_tier' };
  if (rec.tier === 'free') return { ...base, action: 'skip', reason: 'free_tier_no_expiry' };
  if (!RECORD_STATES.includes(rec.state)) return { ...base, action: 'attention', reason: 'unknown_state' };
  if (rec.state === 'expired') return { ...base, action: 'skip', reason: 'already_expired_idempotent' };
  if (rec.state === 'paused') return { ...base, action: 'skip', reason: 'paused_remaining_frozen' };
  const periodEnd = parseTime(rec.periodEnd);
  if (periodEnd === null) return { ...base, action: 'attention', reason: 'missing_or_invalid_period_end' };
  if (rec.expectedVersion !== undefined && rec.currentVersion !== undefined
      && rec.expectedVersion !== rec.currentVersion) {
    return { ...base, action: 'defer', reason: 'version_mismatch_stale_snapshot' };
  }
  const renewal = rec.renewalState || 'none';
  if (!RENEWAL_STATES.includes(renewal)) return { ...base, action: 'attention', reason: 'unknown_renewal_state' };
  if (renewal === 'confirmed') {
    const newEnd = parseTime(rec.newPeriodEnd);
    if (newEnd === null) return { ...base, action: 'attention', reason: 'confirmed_renewal_missing_new_period_end' };
    if (newEnd > asOf) return { ...base, action: 'skip', reason: 'renewal_confirmed_new_period' };
  }
  if (periodEnd > asOf) return { ...base, action: 'skip', reason: 'not_due_yet' };
  if (renewal === 'pending') {
    const pendingUntil = parseTime(rec.pendingUntil);
    if (pendingUntil === null) return { ...base, action: 'attention', reason: 'pending_renewal_missing_deadline' };
    if (pendingUntil >= asOf) return { ...base, action: 'defer', reason: 'renewal_payment_pending' };
  }
  const graceEndsAt = parseTime(rec.graceEndsAt);
  if (rec.state === 'active' && graceEndsAt !== null && graceEndsAt > asOf) {
    return { ...base, action: 'enter_grace', reason: 'period_ended_grace_readonly',
      fromTier: rec.tier, graceEndsAt: new Date(graceEndsAt).toISOString() };
  }
  if (rec.state === 'grace' && graceEndsAt !== null && graceEndsAt > asOf) {
    return { ...base, action: 'skip', reason: 'still_in_grace' };
  }
  const change = checkTierChange({ fromTier: rec.tier, toTier: 'free',
    singleGrants: rec.singleGrants || [], platformSwitches: rec.platformSwitches || {} });
  if (!change.ok) return { ...base, action: 'attention', reason: change.reason || 'switch_derive_failed' };
  return { ...base, action: 'expire_to_free', reason: 'period_ended_no_renewal',
    fromTier: rec.tier, toTier: 'free', auto: true, manualSteps: 0,
    closed: change.closed, dataRetained: true, deleteContent: false,
    singleGrantsKept: change.singleGrantsKept,
    reservedStillOff: change.reservedStillOff,
    noticeRequired: true, renewGoTo: 'shop' };
}

/** 规划一轮到期批处理：只出意图清单，执行/落库/通知由宿主。 */
function planExpirySweep(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateExpirySweepPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.sweepId)) return stop('missing_sweep_id');
  if (input.actorType !== undefined && input.actorType !== 'system_scheduler') {
    return stop('sweep_system_scheduler_only');
  }
  const mode = input.mode || 'dry_run';
  if (!['dry_run', 'execute'].includes(mode)) return stop('unknown_mode');
  const asOf = parseTime(input.asOf);
  if (asOf === null) return stop('missing_or_invalid_as_of');
  if (!Array.isArray(input.records)) return stop('records_required');
  const maxExpire = input.maxExpirePerSweep === undefined
    ? DEFAULT_MAX_EXPIRE_PER_SWEEP : input.maxExpirePerSweep;
  if (!Number.isInteger(maxExpire) || maxExpire < 1) return stop('invalid_max_expire_per_sweep');

  const seen = new Set(); const dupIds = new Set();
  for (const rec of input.records) {
    if (rec && isId(rec.memberId)) {
      if (seen.has(rec.memberId)) dupIds.add(rec.memberId);
      seen.add(rec.memberId);
    }
  }
  const items = input.records.map((rec) => {
    const item = classify(rec || {}, asOf, dupIds);
    if (item.action === 'expire_to_free' || item.action === 'enter_grace') {
      item.idempotencyKey = `${input.sweepId}:${item.memberId}:${rec.periodEnd}`;
    }
    return item;
  });
  const count = (a) => items.filter((i) => i.action === a).length;
  const expireCount = count('expire_to_free');
  if (expireCount > maxExpire) {
    return stop('mass_expiry_circuit_breaker', { expireCount, maxExpirePerSweep: maxExpire,
      hint: 'check_clock_and_snapshot_then_rerun_in_batches' });
  }
  return { decision: 'expiry_sweep_plan', ok: true, sweepId: input.sweepId, mode,
    asOf: new Date(asOf).toISOString(), items,
    summary: { total: items.length, expireToFree: expireCount,
      enterGrace: count('enter_grace'), defer: count('defer'),
      skip: count('skip'), attention: count('attention') },
    attentionIds: items.filter((i) => i.action === 'attention').map((i) => i.memberId),
    dataRetained: true, deleteContent: false,
    charge: 0, price: null, sellable: 0 };
}

module.exports = { RECORD_STATES, RENEWAL_STATES, DEFAULT_MAX_EXPIRE_PER_SWEEP,
  validateExpirySweepPolicy, planExpirySweep };
