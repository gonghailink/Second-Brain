'use strict';
/** downgrade_check.js — 会员降档调度校验（纯逻辑）
 * 会员管理下一步（2026-12-24 定版图纸）：开通即自动打开对应
 * 开关，降档反向同规——用户申请降档不立即生效，本周期已付
 * 权益用到周期末（periodEnd）才切换；生效前可撤销降档，
 * 生效后只能去商店重新升级。降档自动关增量开关（复用
 * membership_switch_check 派生），基础功能永不关、数据保留
 * 不删、单项已购授权不没收；超额储存/店铺只冻结写入与
 * 新增、不删内容不关已上架商品的存量记录。降到免费档等同
 * 关自动续费。平台保留开关（矩阵社交 OFF_RESERVED）降档不
 * 解锁。本件只判定意图：不联网不落库不退款不扣款，
 * price=null、sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');
const { checkTierChange } = require('./membership_switch_check.js');

// 各档储存上限字节（宿主可经 capacityBytes 覆盖，不写死业务数值）
const DEFAULT_CAPACITY_BYTES = Object.freeze({
  free: 4 * 1024 * 1024,
  entry: 300 * 1024 * 1024,
  medium: 1024 * 1024 * 1024,
  advanced: 10 * 1024 * 1024 * 1024,
});
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, refund: 0,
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

function validateDowngradePolicy(p = {}) {
  const errors = [];
  if (p.immediateDowngrade) errors.push('downgrade_effective_at_period_end');
  if (p.downgradeDeletesData) errors.push('downgrade_keeps_data');
  if (p.downgradeRevokesSinglePurchase) errors.push('single_purchase_kept_on_downgrade');
  if (p.excessContentDeleted) errors.push('excess_frozen_not_deleted');
  if (p.basicLockedAfterDowngrade) errors.push('basic_always_on');
  if (p.downgradeUnlocksReserved) errors.push('platform_reserved_switch_highest');
  if (p.cannotCancelScheduled) errors.push('scheduled_downgrade_cancellable_before_effective');
  if (p.upgradeAtMarket) errors.push('upgrade_at_shop_never_market');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, refund: 0, price: null, sellable: 0 };
}

function excessPreview(input, toTier) {
  const caps = { ...DEFAULT_CAPACITY_BYTES, ...(input.capacityBytes || {}) };
  const cap = caps[toTier];
  const used = input.storageUsedBytes;
  const shops = input.shopCount;
  const shopCap = input.shopCapAfter;
  return {
    storageCapBytes: Number.isFinite(cap) && cap >= 0 ? cap : null,
    storageOverBytes: Number.isFinite(used) && Number.isFinite(cap)
      ? Math.max(0, used - cap) : null,
    freezeWrites: Number.isFinite(used) && Number.isFinite(cap) ? used > cap : null,
    shopFreezeNew: Number.isInteger(shops) && Number.isInteger(shopCap)
      ? shops > shopCap : null,
    deleteContent: false,
  };
}

/** 申请降档：只登记调度，周期末生效；生效前当前档开关全保留。 */
function scheduleDowngrade(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateDowngradePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.ownerId) || !isId(input.actorId)) return stop('missing_ids');
  if (input.actorId !== input.ownerId) return stop('owner_only_downgrade');
  if (tierIndex(input.fromTier) < 0 || tierIndex(input.toTier) < 0) return stop('unknown_tier');
  if (tierIndex(input.toTier) >= tierIndex(input.fromTier)) {
    return stop('not_a_downgrade', { goTo: 'shop' });
  }
  const now = parseTime(input.now);
  const periodEnd = parseTime(input.periodEnd);
  if (now === null || periodEnd === null) return stop('missing_or_invalid_time');
  if (periodEnd <= now) return stop('period_already_ended_apply_directly');
  const preview = checkTierChange({ ...input, fromTier: input.fromTier, toTier: input.toTier });
  if (!preview.ok) return preview;
  return { decision: 'downgrade_scheduled', ok: true, state: 'scheduled',
    fromTier: input.fromTier, toTier: input.toTier,
    effectiveAt: new Date(periodEnd).toISOString(), immediate: false,
    switchesUntilEffective: 'current_tier_kept',
    closedAtEffective: preview.closed, dataRetained: true,
    singleGrantsKept: preview.singleGrantsKept,
    reservedStillOff: preview.reservedStillOff,
    excess: excessPreview(input, input.toTier),
    autoRenewAfter: input.toTier !== 'free',
    cancellableUntil: new Date(periodEnd).toISOString(),
    charge: 0, refund: 0, price: null, sellable: 0 };
}

/** 撤销已调度降档：生效前主人可撤；生效后只能去商店升级。 */
function cancelScheduledDowngrade(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.ownerId) || !isId(input.actorId)) return stop('missing_ids');
  if (input.actorId !== input.ownerId) return stop('owner_only_downgrade');
  if (input.state !== 'scheduled') return stop('no_scheduled_downgrade');
  const now = parseTime(input.now);
  const effectiveAt = parseTime(input.effectiveAt);
  if (now === null || effectiveAt === null) return stop('missing_or_invalid_time');
  if (now >= effectiveAt) return stop('already_effective_upgrade_at_shop', { goTo: 'shop' });
  return { decision: 'downgrade_cancelled', ok: true, state: 'active',
    tierKept: input.fromTier || null, charge: 0, refund: 0, price: null, sellable: 0 };
}

/** 到期执行降档：未到生效时刻拒绝；执行只关增量开关，幂等键防重复。 */
function applyDowngrade(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateDowngradePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.requestId)) return stop('missing_request_id');
  if (input.state !== 'scheduled') return stop('no_scheduled_downgrade');
  if (tierIndex(input.fromTier) < 0 || tierIndex(input.toTier) < 0) return stop('unknown_tier');
  if (tierIndex(input.toTier) >= tierIndex(input.fromTier)) return stop('not_a_downgrade');
  const now = parseTime(input.now);
  const effectiveAt = parseTime(input.effectiveAt);
  if (now === null || effectiveAt === null) return stop('missing_or_invalid_time');
  if (now < effectiveAt) {
    return stop('not_yet_effective', { effectiveAt: new Date(effectiveAt).toISOString() });
  }
  const change = checkTierChange({ ...input, fromTier: input.fromTier, toTier: input.toTier });
  if (!change.ok) return change;
  return { decision: 'downgrade_applied', ok: true, state: 'active',
    requestId: input.requestId, fromTier: input.fromTier, toTier: input.toTier,
    auto: true, manualSteps: 0, closed: change.closed,
    dataRetained: true, singleGrantsKept: change.singleGrantsKept,
    reservedStillOff: change.reservedStillOff,
    excess: excessPreview(input, input.toTier),
    upgradeGoTo: 'shop', charge: 0, refund: 0, price: null, sellable: 0 };
}

module.exports = { DEFAULT_CAPACITY_BYTES, validateDowngradePolicy,
  scheduleDowngrade, cancelScheduledDowngrade, applyDowngrade };
