'use strict';
/** market_shop_check.js — 虚拟世界市场开店集成会员系统校验（纯逻辑）
 * 掌舵人定（2026-12-24）：虚拟世界市场开店也是可以集成到
 * 会员系统。落法沿会员组管开关三层：①平台市场总开关最高
 * ——市场未开通（coming_soon）含管理员全锁，会员档再高也
 * 开不了店；②会员组管开店开关——virtual_shop 入门档定版，
 * 开通/升级到入门自动打开开店权限、零手工，到期/降到普通
 * 自动冻结店铺（只读、商品隐藏、数据保留不删，续费自动
 * 恢复），普通档引导去商店买会员（商店≠市场，市场不卖
 * 会员）；③店主自己管自己的店（店名/上下架草稿），平台与
 * 他人不得代管，合规冻结是平台保留动作、须留理由。单项
 * 已购授权降档不没收。店铺数/商品数上限未定版：只认宿主
 * 配置传入，不写死数字。价格/支付保留域 price=null、
 * sellable=0，不接支付不扣款不上架；卖出抽成 commission
 * =0.10 默认（商店设置可配置明示、没卖不收）。 */
const { deriveMembershipSwitches } = require('./membership_switch_check.js');
const { validateShopfrontName, COMMISSION, isValidCommissionRate } = require('./market_logic.js');
const FEATURE = 'virtual_shop';
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    commission: COMMISSION, sellable: 0, usable: false, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}
function validateMarketShopPolicy(p = {}) {
  const errors = [];
  if (p.marketSellsMembership) errors.push('membership_at_shop_never_market');
  if (p.manualShopActivation) errors.push('tier_activation_auto_opens_shop');
  if (p.expiryDeletesShop) errors.push('expiry_freezes_shop_keeps_data');
  if (p.downgradeRevokesSinglePurchase) errors.push('single_purchase_kept_on_downgrade');
  if (p.tierBypassesMarketClosed) errors.push('market_platform_switch_highest');
  if (p.platformManagesUserShop) errors.push('owner_manages_own_shop');
  if (p.hardcodedShopLimit) errors.push('shop_limit_host_config_not_hardcoded');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) errors.push('commission_rate_invalid_default_0_10_configurable');
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) errors.push('commission_rate_invalid_default_0_10_configurable');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null,
    commission: COMMISSION, sellable: 0 };
}
/** 开店资格判定：市场开关 × 会员档开关 × 店主亲管，fail-closed。 */
function checkMarketShopOpen(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input) {
    return stop('payment_fields_not_accepted');
  }
  const pol = validateMarketShopPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.ownerId)) return stop('owner_required');
  const derived = deriveMembershipSwitches(input);
  if (!derived.ok) return derived;
  const sw = derived.switches.find((s) => s.feature === FEATURE);
  // ①平台市场总开关最高：未开通含管理员全锁，不引导买会员
  if (input.marketOpen !== true) {
    return stop('market_not_open', { manager: 'platform_reserved',
      membershipWouldOpen: sw.on, goTo: null, shopState: 'coming_soon' });
  }
  // ②会员组开关：普通/到期未开 → 去商店买会员，永不去市场
  if (!sw.on) {
    return stop('membership_switch_off', { manager: 'membership_group',
      goTo: 'shop', unlockTier: sw.unlockTier || sw.minTier,
      shopState: input.hasShop ? 'frozen_readonly' : 'not_opened',
      dataRetained: true, listingsVisible: false });
  }
  // ③店主亲管：他人/平台不得代开代管
  const actorId = input.actorId === undefined ? input.ownerId : input.actorId;
  if (actorId !== input.ownerId) return stop('owner_manages_own_shop');
  const nameCheck = validateShopfrontName(input.shopName);
  if (!nameCheck.ok) return stop(nameCheck.reason);
  // 店铺数上限只认宿主配置，未配置不写死、不冒充无限承诺
  if (input.shopLimit !== undefined && input.shopLimit !== null) {
    if (!Number.isInteger(input.shopLimit) || input.shopLimit < 0) {
      return stop('invalid_shop_limit_config');
    }
    const owned = input.ownedShopCount === undefined ? 0 : input.ownedShopCount;
    if (!Number.isInteger(owned) || owned < 0) return stop('invalid_owned_shop_count');
    if (!input.hasShop && owned >= input.shopLimit) {
      return stop('shop_limit_reached', { goTo: 'shop', shopLimit: input.shopLimit });
    }
  }
  return { decision: 'allow', ok: true, usable: true, action: 'open_shop',
    venue: 'market', zone: 'open_shop', feature: FEATURE,
    ownerId: input.ownerId, shopName: nameCheck.name,
    manager: 'membership_group', auto: sw.reason === 'membership_tier_auto_open',
    openReason: sw.reason, shopState: input.hasShop ? 'reopened' : 'ready_to_open',
    status: 'intent_only_not_executed',
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 档位变化对店铺的影响：升级自动可开、降档/到期冻结不删、续费恢复。 */
function checkMarketShopTierChange(input = {}) {
  const before = checkMarketShopOpen({ ...input, tier: input.fromTier,
    membershipState: 'active', hasShop: true });
  const after = checkMarketShopOpen({ ...input, tier: input.toTier,
    membershipState: input.toState || 'active', hasShop: true });
  if (after.reason === 'market_not_open') return after;
  const wasOpen = before.ok === true;
  const nowOpen = after.ok === true;
  return { decision: 'shop_tier_change', ok: true,
    transition: !wasOpen && nowOpen ? 'auto_open'
      : wasOpen && !nowOpen ? 'auto_freeze'
        : nowOpen ? 'stays_open' : 'stays_frozen',
    auto: true, manualSteps: 0, dataRetained: true,
    listingsVisible: nowOpen, shopDeleted: false,
    goTo: nowOpen ? null : 'shop',
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
module.exports = { FEATURE, validateMarketShopPolicy,
  checkMarketShopOpen, checkMarketShopTierChange };
