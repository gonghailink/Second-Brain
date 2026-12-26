'use strict';
/** activation_check.js — 会员开通即开开关 / 到期收回校验（纯逻辑）
 * 掌舵人定版（2026-12-24 22:58–23:01）：四档暂定价普通免费/
 * 入门 USD15/中级35/高级70（可配置不写死，支付开通时点保留
 * 域）；根据定版开发会员管理系统，开通即打开对应开关。
 * 与 membership_switch_check 分工：那件派生「某档开关开/关」，
 * 本件管「开通事件本身」——凭什么开通（付费档须支付确认事件、
 * 免费档注册即开）、何时生效/到期、重复开通幂等、升级立即开
 * 增量、降档到期才收、到期自动收回付费开关（基础永开、数据
 * 保留、单项已购不没收、平台保留开关压顶含管理员）。
 * 配额默认（宿主可覆盖、须单调）：空间 4M/300M/1G/10G、图表
 * 2/4/6/6+深数据、万物 0/2/5/10、群 0/0/1/10、开店入门起、
 * 展示权重 0/1/2/4。本件不联网不落库不扣款不真开通，
 * price=null、sellable=0；暂定价只作 provisionalMonthly 明示。 */
const { TIERS } = require('./tier_charts.js');
const { deriveMembershipSwitches } = require('./membership_switch_check.js');
const { DEFAULT_PRICE_TABLE, resolvePriceTable } = require('./price_check.js');

const TIER_IDS = Object.freeze(TIERS.map((t) => t.id));
const DEFAULT_QUOTAS = Object.freeze({
  free:     Object.freeze({ storageMB: 4,     charts: 2, deepData: false, devices: 0,  groups: 0,  sources: 0, shop: false, showcaseWeight: 0 }),
  entry:    Object.freeze({ storageMB: 300,   charts: 4, deepData: false, devices: 2,  groups: 0,  sources: 1, shop: true,  showcaseWeight: 1 }),
  medium:   Object.freeze({ storageMB: 1024,  charts: 6, deepData: false, devices: 5,  groups: 1,  sources: 1, shop: true,  showcaseWeight: 2 }),
  advanced: Object.freeze({ storageMB: 10240, charts: 6, deepData: true,  devices: 10, groups: 10, sources: 1, shop: true,  showcaseWeight: 4 }),
});
const QUOTA_KEYS = Object.freeze(['storageMB', 'charts', 'devices', 'groups', 'sources', 'showcaseWeight']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'secret', 'token', 'password',
  'authorization', 'bearer', 'cardNumber', 'card_number', 'cvv', 'bankAccount'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, activated: false, ...extra };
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
function resolveQuotas(overrides) {
  const out = {};
  for (const id of TIER_IDS) {
    out[id] = { ...DEFAULT_QUOTAS[id],
      ...((overrides && typeof overrides[id] === 'object' && overrides[id]) || {}) };
  }
  return out;
}
function validateQuotas(quotas) {
  const errors = [];
  for (const id of TIER_IDS) {
    for (const k of QUOTA_KEYS) {
      const v = quotas[id][k];
      if (!Number.isInteger(v) || v < 0) errors.push(`invalid_quota:${id}.${k}`);
    }
    if (typeof quotas[id].shop !== 'boolean') errors.push(`invalid_quota:${id}.shop`);
    if (typeof quotas[id].deepData !== 'boolean') errors.push(`invalid_quota:${id}.deepData`);
  }
  if (errors.length) return errors;
  for (let i = 1; i < TIER_IDS.length; i++) {
    for (const k of QUOTA_KEYS) {
      if (quotas[TIER_IDS[i]][k] < quotas[TIER_IDS[i - 1]][k]) {
        errors.push(`quota_not_monotonic:${TIER_IDS[i]}.${k}`);
      }
    }
    if (quotas[TIER_IDS[i - 1]].shop && !quotas[TIER_IDS[i]].shop) {
      errors.push(`quota_not_monotonic:${TIER_IDS[i]}.shop`);
    }
  }
  if (quotas.free.shop || quotas.free.showcaseWeight !== 0) {
    errors.push('free_cannot_shop_or_showcase');
  }
  return errors;
}
function validateActivationPolicy(p = {}) {
  const errors = [];
  if (p.manualPerFeatureActivation) errors.push('activation_auto_opens_switches');
  if (p.activateWithoutPayment) errors.push('paid_tier_requires_payment_confirmed');
  if (p.expiryDeletesData) errors.push('expiry_keeps_data');
  if (p.expiryRevokesSinglePurchase) errors.push('single_purchase_kept_on_expiry');
  if (p.downgradeClosesImmediately) errors.push('downgrade_takes_effect_at_period_end');
  if (p.tierBypassesReservedOff) errors.push('platform_reserved_switch_highest');
  if (p.hardcodedPrice) errors.push('price_configurable_not_hardcoded');
  if (p.basicLockedByTier) errors.push('basic_always_on');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.sellable) errors.push('sellable_zero_until_payment_opened');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
function switchesFor(tier, input) {
  return deriveMembershipSwitches({ tier, isAdmin: !!input.isAdmin,
    singleGrants: input.singleGrants || [], platformSwitches: input.platformSwitches || {} });
}
/** 开通：付费档只认 payment_confirmed 事件；开通即开对应开关。 */
function checkActivation(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('credential_or_payment_field_rejected', { field: bad });
  const pol = validateActivationPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.activationId)) return stop('activation_id_required');
  if (!isId(input.userId)) return stop('user_id_required');
  const tier = input.tier;
  if (!TIER_IDS.includes(tier)) return stop('unknown_tier');
  const quotas = resolveQuotas(input.quotaOverrides);
  const qErrors = validateQuotas(quotas);
  if (qErrors.length) return stop('invalid_quotas', { errors: qErrors });
  const priceTable = resolvePriceTable(input.priceOverrides || {});
  const monthly = priceTable.monthly[tier];
  if (tier === 'free') {
    if (input.event !== 'registered') return stop('free_tier_opens_on_registration');
    if (monthly !== 0) return stop('free_must_be_zero');
  } else {
    if (input.event !== 'payment_confirmed') {
      return stop('paid_tier_requires_payment_confirmed', { event: input.event || null });
    }
    if (!isId(input.orderId)) return stop('order_id_required');
    if (typeof monthly !== 'number' || !(monthly > 0)) return stop('tier_price_not_configured');
  }
  const startsAt = parseTime(input.startsAt);
  if (startsAt === null) return stop('invalid_starts_at');
  let expiresAt = null;
  if (tier !== 'free') {
    expiresAt = parseTime(input.expiresAt);
    if (expiresAt === null) return stop('invalid_expires_at');
    if (expiresAt <= startsAt) return stop('expires_at_must_be_after_starts_at');
  } else if (input.expiresAt !== undefined && input.expiresAt !== null) {
    return stop('free_tier_never_expires');
  }
  // 幂等：同 activationId 同用户同档重复投递不重复开通；
  // 同 id 换用户/换档是冲突，拒绝不覆盖。
  const prev = input.existingActivation || null;
  if (prev) {
    if (prev.activationId !== input.activationId) return stop('existing_activation_mismatch');
    if (prev.userId !== input.userId || prev.tier !== tier) {
      return stop('activation_id_conflict');
    }
    return { decision: 'already_active', ok: true, activated: false, idempotent: true,
      activationId: input.activationId, userId: input.userId, tier,
      charge: 0, price: null, sellable: 0 };
  }
  const fromTier = input.fromTier || 'free';
  if (!TIER_IDS.includes(fromTier)) return stop('unknown_from_tier');
  const before = switchesFor(fromTier, input);
  const after = switchesFor(tier, input);
  if (!before.ok) return stop(before.reason);
  if (!after.ok) return stop(after.reason);
  const was = new Map(before.switches.map((s) => [s.feature, s.on]));
  const opened = after.switches.filter((s) => s.on && !was.get(s.feature)).map((s) => s.feature);
  const closed = after.switches.filter((s) => !s.on && was.get(s.feature)).map((s) => s.feature);
  const dir = TIER_IDS.indexOf(tier) > TIER_IDS.indexOf(fromTier) ? 'upgrade'
    : TIER_IDS.indexOf(tier) < TIER_IDS.indexOf(fromTier) ? 'downgrade' : 'same';
  // 降档不在期内立即关：只登记 scheduledTier，到期才收回。
  if (dir === 'downgrade') {
    return { decision: 'downgrade_scheduled', ok: true, activated: false,
      activationId: input.activationId, userId: input.userId,
      tier: fromTier, scheduledTier: tier, effectiveAt: input.expiresAt || null,
      opened: [], closed: [], manualSteps: 0, dataRetained: true,
      quotas: quotas[fromTier], provisionalMonthly: monthly,
      currency: priceTable.currency, priceStatus: priceTable.status,
      charge: 0, price: null, sellable: 0 };
  }
  return { decision: 'activated', ok: true, activated: true, auto: true, manualSteps: 0,
    activationId: input.activationId, userId: input.userId, tier, fromTier, direction: dir,
    startsAt: input.startsAt, expiresAt: input.expiresAt || null,
    opened, closed, quotas: quotas[tier],
    switches: after.switches,
    reservedStillOff: after.switches
      .filter((s) => s.reason === 'platform_reserved_off').map((s) => s.feature),
    provisionalMonthly: monthly, currency: priceTable.currency,
    priceStatus: priceTable.status, dataRetained: true,
    charge: 0, price: null, sellable: 0 };
}
/** 到期收回：到期点自动落回免费档开关，数据/单项已购保留。 */
function checkExpiry(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('credential_or_payment_field_rejected', { field: bad });
  const pol = validateActivationPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const tier = input.tier;
  if (!TIER_IDS.includes(tier)) return stop('unknown_tier');
  if (tier === 'free') return stop('free_tier_never_expires');
  const expiresAt = parseTime(input.expiresAt);
  const now = parseTime(input.now);
  if (expiresAt === null) return stop('invalid_expires_at');
  if (now === null) return stop('invalid_now');
  if (now < expiresAt) {
    return { decision: 'not_expired', ok: true, expired: false, tier,
      remainingMs: expiresAt - now, closed: [], dataRetained: true,
      charge: 0, price: null, sellable: 0 };
  }
  const before = switchesFor(tier, input);
  const after = switchesFor('free', input);
  if (!before.ok) return stop(before.reason);
  if (!after.ok) return stop(after.reason);
  const stillOn = new Set(after.switches.filter((s) => s.on).map((s) => s.feature));
  const closed = before.switches.filter((s) => s.on && !stillOn.has(s.feature))
    .map((s) => s.feature);
  const quotas = resolveQuotas(input.quotaOverrides);
  return { decision: 'expired', ok: true, expired: true, auto: true, manualSteps: 0,
    fromTier: tier, tier: 'free', closed,
    basicStillOn: after.switches.filter((s) => s.reason === 'basic_always_on')
      .map((s) => s.feature),
    singleGrantsKept: (input.singleGrants || []).filter((id) => stillOn.has(id)),
    quotas: quotas.free, dataRetained: true, contentFrozenNotDeleted: true,
    renewAt: 'shop', charge: 0, price: null, sellable: 0 };
}
module.exports = { DEFAULT_QUOTAS, validateActivationPolicy, checkActivation, checkExpiry };
