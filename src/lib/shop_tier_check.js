'use strict';
/** shop_tier_check.js — 开店/广告集成会员套餐校验（纯逻辑）
 * 掌舵人定（2026-12-24 21:54-21:55）：虚拟世界开店和用户
 * 打广告集成到会员套餐里面，不单独设计一套系统——等级带
 * 店数、广告位，用户一眼懂，开关会员组统一管；想多开店、
 * 多打广告再单独加购。集成后套餐价值更高、价格相应提高
 * （金额仍保留域 price=null，本件不写死、不接支付）。
 * 与 market_shop_check（开店资格三层）/membership_switch_
 * check（全功能开关）分工：本件专管「套餐里带多少店数/
 * 广告位、加购怎样叠、降档超额怎样冻」。
 * 口径：每档店数/广告位数字未定版，只认宿主配置 tierTable
 * 传入、不写死；配置须单调（高档不少于低档）、普通档为 0
 * （普通可购物、不可开店打广告）；加购位叠在套餐位之上、
 * 降档/到期不没收已购加购；降档/到期超额部分冻结（店铺
 * 只读商品隐藏、广告停投，数据保留不删，续费/升级自动
 * 恢复）；市场未开通含管理员全锁、不引导买会员；锁位去
 * 商店买套餐/加购，永不去市场买会员；商品/广告内容存
 * 用户自己空间，平台只提供系统功能。 */
const { TIERS } = require('./tier_charts.js');
const { COMMISSION, isValidCommissionRate } = require('./market_logic.js');
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    commission: COMMISSION, sellable: 0, usable: false, ...extra };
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
function isCount(v) { return Number.isInteger(v) && v >= 0; }
function validateShopTierPolicy(p = {}) {
  const errors = [];
  if (p.separateShopSystem) errors.push('shop_ads_integrated_into_membership_tier');
  if (p.marketSellsMembership) errors.push('membership_at_shop_never_market');
  if (p.manualSlotActivation) errors.push('tier_activation_auto_opens_slots');
  if (p.downgradeDeletesShopOrAds) errors.push('downgrade_freezes_excess_keeps_data');
  if (p.downgradeRevokesAddOns) errors.push('purchased_addons_kept_on_downgrade');
  if (p.hardcodedSlotNumbers) errors.push('slot_numbers_host_config_not_hardcoded');
  if (p.contentOnMothership) errors.push('shop_ad_content_in_user_space');
  if (p.price !== undefined && p.price !== null) errors.push('price_null_pending_ruling');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) errors.push('commission_rate_invalid_default_0_10_configurable');
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) errors.push('commission_rate_invalid_default_0_10_configurable');
  return { ok: errors.length === 0, errors, charge: 0, price: null,
    commission: COMMISSION, sellable: 0 };
}
/** 校验宿主套餐表：四档齐、非负整数、单调不减、普通档 0/0。 */
function validateTierTable(table) {
  if (!table || typeof table !== 'object') return { ok: false, reason: 'tier_table_config_required' };
  let prev = null;
  for (const t of TIERS) {
    const row = table[t.id];
    if (!row || !isCount(row.shopSlots) || !isCount(row.adSlots)) {
      return { ok: false, reason: 'tier_table_row_invalid', tier: t.id };
    }
    if (t.id === 'free' && (row.shopSlots !== 0 || row.adSlots !== 0)) {
      return { ok: false, reason: 'free_tier_no_shop_no_ads' };
    }
    if (prev && (row.shopSlots < prev.shopSlots || row.adSlots < prev.adSlots)) {
      return { ok: false, reason: 'tier_table_must_be_monotonic', tier: t.id };
    }
    prev = row;
  }
  return { ok: true };
}
/** 派生当前可用店数/广告位：套餐位 + 加购位，超额冻结数明账。 */
function deriveShopTierEntitlement(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input) return stop('payment_fields_not_accepted');
  const pol = validateShopTierPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const tableCheck = validateTierTable(input.tierTable);
  if (!tableCheck.ok) return stop(tableCheck.reason, { tier: tableCheck.tier || null });
  const state = input.membershipState || 'active';
  if (!['active', 'expired'].includes(state)) return stop('unknown_membership_state');
  const tier = state === 'expired' ? 'free' : (input.tier || 'free');
  if (!TIERS.some((t) => t.id === tier)) return stop('unknown_tier');
  const addOns = input.addOns || {};
  const usage = input.usage || {};
  for (const [name, v] of [['addOns.shop', addOns.shop], ['addOns.ad', addOns.ad],
    ['usage.shops', usage.shops], ['usage.ads', usage.ads]]) {
    if (v !== undefined && !isCount(v)) return stop('invalid_count', { field: name });
  }
  const base = input.tierTable[tier];
  const addShop = addOns.shop || 0;
  const addAd = addOns.ad || 0;
  const usedShops = usage.shops || 0;
  const usedAds = usage.ads || 0;
  // 平台市场总开关最高：未开通含管理员全锁，不引导买套餐
  if (input.marketOpen !== true) {
    return stop('market_not_open', { manager: 'platform_reserved', goTo: null,
      shopState: 'coming_soon', membershipWouldOpen: base.shopSlots + addShop > 0 });
  }
  const admin = input.isAdmin === true;
  const shopSlots = admin ? null : base.shopSlots + addShop; // null=管理员超集不限
  const adSlots = admin ? null : base.adSlots + addAd;
  const frozenShops = admin ? 0 : Math.max(0, usedShops - shopSlots);
  const frozenAds = admin ? 0 : Math.max(0, usedAds - adSlots);
  return { decision: 'shop_tier_entitlement', ok: true, tier, membershipState: state,
    manager: 'membership_group', auto: true, manualSteps: 0,
    baseShopSlots: base.shopSlots, baseAdSlots: base.adSlots,
    addOnShopSlots: addShop, addOnAdSlots: addAd,
    shopSlots, adSlots, adminSuperset: admin,
    usedShops, usedAds, frozenShops, frozenAds,
    canOpenShop: admin || usedShops < shopSlots,
    canPlaceAd: admin || usedAds < adSlots,
    // 位不够去商店升套餐或加购，永不去市场；最高档只剩加购
    goTo: (!admin && (usedShops >= shopSlots || usedAds >= adSlots)) ? 'shop' : null,
    upgradeOrAddOn: tier === 'advanced' ? 'addon_only' : 'upgrade_or_addon',
    dataRetained: true, contentInUserSpace: true,
    status: 'intent_only_not_executed',
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 档位变化：升级位自动扩、降档/到期超额自动冻、加购不没收。 */
function checkShopTierChange(input = {}) {
  const before = deriveShopTierEntitlement({ ...input, tier: input.fromTier,
    membershipState: 'active' });
  if (!before.ok) return before;
  const after = deriveShopTierEntitlement({ ...input, tier: input.toTier,
    membershipState: input.toState || 'active' });
  if (!after.ok) return after;
  return { decision: 'shop_tier_change', ok: true,
    fromTier: before.tier, toTier: after.tier, auto: true, manualSteps: 0,
    shopSlotsBefore: before.shopSlots, shopSlotsAfter: after.shopSlots,
    adSlotsBefore: before.adSlots, adSlotsAfter: after.adSlots,
    frozenShops: after.frozenShops, frozenAds: after.frozenAds,
    addOnsKept: { shop: after.addOnShopSlots, ad: after.addOnAdSlots },
    dataRetained: true, shopOrAdDeleted: false,
    goTo: after.goTo, charge: 0, price: null,
    commission: COMMISSION, sellable: 0 };
}
module.exports = { validateShopTierPolicy, validateTierTable,
  deriveShopTierEntitlement, checkShopTierChange };
