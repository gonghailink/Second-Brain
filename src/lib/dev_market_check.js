'use strict';
/** dev_market_check.js — 虚拟世界改用户卖开发产品市场校验（纯逻辑）
 * 掌舵人定（2026-12-24 21:56-22:00）：权限一体化管理后，
 * 虚拟世界变成用户卖开发产品的市场；虚拟人生传统市场
 * 方向迷茫、容易触犯法律，还要避讳每个国家的商品法律。
 * 落法：主市场只卖开发产品（应用/技能/数据产品/API 服务/
 * 插件/模板/AI 伙伴配置），实物商品与虚拟人生传统商品
 * 不上架（类目未定版、法律口径未清，fail-closed）；每个
 * 国家法律不同——卖家国与目标国逐国过宿主合规配置，
 * 配置缺失不放行、被禁国/受限类目逐件拒，不冒充全球
 * 可卖。开店资格仍走会员套餐（普通档不可上架、去商店
 * 升套餐，永不去市场买会员）；市场总开关最高，未开通
 * 含管理员全锁、不引导买套餐。内容存卖家自己空间占其
 * 容量，平台只提供上架系统功能、不代写不代卖，卖家对
 * 产品与权利负责：须声明自有权利或授权、带许可证类型；
 * 含凭证/含他人个人数据/金融医疗博彩等受监管类一律拒
 * 待法律审核。上架只到待审 intent，不真上架不扣款，
 * price=null、commission=0.10（卖出抽成10%默认、商店设置可配置明示、没卖不收）、sellable=0。 */
const { COMMISSION, isValidCommissionRate } = require('./market_logic.js');
const DEV_CATEGORIES = ['app', 'skill', 'data_product', 'api_service',
  'plugin', 'template', 'ai_agent_config'];
const REJECTED_CATEGORIES = ['physical_goods', 'virtual_life_goods',
  'financial_product', 'medical_product', 'gambling', 'adult'];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    commission: COMMISSION, sellable: 0, usable: false, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function isCountry(v) { return typeof v === 'string' && /^[A-Z]{2}$/.test(v); }
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}
function validateDevMarketPolicy(p = {}) {
  const errors = [];
  if (p.virtualLifeTraditionalMarket) errors.push('dev_products_main_market');
  if (p.physicalGoodsAllowed) errors.push('physical_goods_not_listed');
  if (p.globalSellWithoutCountryCheck) errors.push('each_country_law_checked');
  if (p.platformWritesOrSellsForUser) errors.push('platform_system_only_seller_responsible');
  if (p.contentOnMothership) errors.push('product_content_in_seller_space');
  if (p.marketSellsMembership) errors.push('membership_at_shop_never_market');
  if (p.price !== undefined && p.price !== null) errors.push('price_null_pending_ruling');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) errors.push('commission_rate_invalid_default_0_10_configurable');
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) errors.push('commission_rate_invalid_default_0_10_configurable');
  return { ok: errors.length === 0, errors, charge: 0, price: null,
    commission: COMMISSION, sellable: 0 };
}
/** 逐国合规：配置缺失 fail-closed，被禁国/受限类目逐件点名。 */
function checkCountryCompliance(input = {}) {
  const c = input.compliance;
  if (!c || typeof c !== 'object' || !Array.isArray(c.blockedCountries)) {
    return { ok: false, reason: 'compliance_config_required' };
  }
  if (!isCountry(input.sellerCountry)) return { ok: false, reason: 'seller_country_required' };
  const targets = input.targetCountries;
  if (!Array.isArray(targets) || targets.length === 0 || !targets.every(isCountry)) {
    return { ok: false, reason: 'target_countries_required' };
  }
  if (new Set(targets).size !== targets.length) return { ok: false, reason: 'duplicate_target_country' };
  const blocked = new Set(c.blockedCountries);
  if (blocked.has(input.sellerCountry)) {
    return { ok: false, reason: 'seller_country_blocked', country: input.sellerCountry };
  }
  const restricted = c.restrictedCategoriesByCountry || {};
  for (const country of targets) {
    if (blocked.has(country)) return { ok: false, reason: 'target_country_blocked', country };
    const list = restricted[country] || [];
    if (Array.isArray(list) && list.includes(input.category)) {
      return { ok: false, reason: 'category_restricted_in_country', country };
    }
  }
  return { ok: true, checkedCountries: targets.slice() };
}
/** 开发产品上架判定：市场开关 × 会员档 × 类目 × 逐国合规 × 权利声明。 */
function checkDevProductListing(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input || 'price' in input) {
    return stop('payment_fields_not_accepted');
  }
  const pol = validateDevMarketPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.sellerId)) return stop('seller_required');
  const actorId = input.actorId === undefined ? input.sellerId : input.actorId;
  if (actorId !== input.sellerId) return stop('seller_manages_own_listing');
  // ①平台市场总开关最高：未开通含管理员全锁，不引导买套餐
  if (input.marketOpen !== true) {
    return stop('market_not_open', { manager: 'platform_reserved', goTo: null,
      shopState: 'coming_soon' });
  }
  // ②类目：只卖开发产品，实物/虚拟人生传统/受监管类拒
  if (REJECTED_CATEGORIES.includes(input.category)) {
    return stop('category_not_listed', { category: input.category,
      goTo: null, pendingLegalReview: true });
  }
  if (!DEV_CATEGORIES.includes(input.category)) return stop('unknown_category');
  // ③会员套餐管开店：普通/到期不可上架，去商店升套餐
  const state = input.membershipState || 'active';
  if (!['active', 'expired'].includes(state)) return stop('unknown_membership_state');
  const tier = state === 'expired' ? 'free' : (input.tier || 'free');
  if (!['free', 'entry', 'medium', 'advanced'].includes(tier)) return stop('unknown_tier');
  if (tier === 'free' && input.isAdmin !== true) {
    return stop('membership_switch_off', { manager: 'membership_group',
      goTo: 'shop', unlockTier: 'entry', dataRetained: true });
  }
  // ④权利与内容红线：卖家负责，平台不代写代卖
  if (input.ownsRights !== true && input.hasLicense !== true) {
    return stop('rights_declaration_required');
  }
  if (!isId(input.licenseType)) return stop('license_type_required');
  if (input.containsCredentials) return stop('credentials_in_product_rejected');
  if (input.containsPersonalData) return stop('personal_data_in_product_rejected');
  if (input.contentLocation !== undefined && input.contentLocation !== 'seller_space') {
    return stop('product_content_in_seller_space');
  }
  // ⑤逐国法律：卖家国+每个目标国都过配置才放行
  const compliance = checkCountryCompliance(input);
  if (!compliance.ok) return stop(compliance.reason, { country: compliance.country || null });
  return { decision: 'allow', ok: true, usable: true, action: 'list_dev_product',
    venue: 'market', zone: 'dev_products', category: input.category,
    sellerId: input.sellerId, tier, manager: 'membership_group',
    checkedCountries: compliance.checkedCountries,
    listingState: 'pending_review', contentInSellerSpace: true,
    sellerResponsible: true, platformWritesOrSells: false,
    status: 'intent_only_not_executed',
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
module.exports = { DEV_CATEGORIES, REJECTED_CATEGORIES,
  validateDevMarketPolicy, checkCountryCompliance, checkDevProductListing };
