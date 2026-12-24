'use strict';
/**
 * market_logic.js — 市场逻辑（虚拟世界购物/开店/广告，驾驶舱市场大类共用纯逻辑）
 *
 * 掌舵人定版（2026-12-24）：
 *  - 商店 = 买会员等级套餐的地方；市场 = 虚拟世界用户购物、开店、打广告。
 *    两者分开：市场不卖会员，买会员一律去商店（见 shop_logic.js，本件复用其
 *    MARKET 定义与 venueFor 边界防漂移）。
 *  - 市场三区：购物 shopping / 开店 open_shop / 广告 advertising。
 *  - 市场尚未开通：三区默认「即将开放」占位，管理员同界面同流程，
 *    未开通功能不因管理员身份提前可用；意图校验 fail-closed。
 *  - 定价、支付与交易施工属保留域：本件不接支付、不下单、不扣款。
 *    分成定版（2026-12-24 22:39）：商品卖出平台抽成 10%、开发者 90%，
 *    没卖不收；比例可配置（商店设置，默认 0.10），须在商店明示。
 *  - 公共面不出现内部方法名。
 *
 * 纯逻辑零依赖（仅复用同目录 shop_logic 边界）：不读 DOM、不联网、不存偏好。
 * 宿主拿到目录/校验结果后渲染；市场开通后由宿主传入 marketOpen，
 * 本件只做意图与草稿校验，交易执行永远不在本件。
 */

const { MARKET, venueFor } = require('./shop_logic.js');

const DEFAULT_COMMISSION_RATE = 0.10; // 默认平台抽成 10%，商店设置可配置
const COMMISSION = DEFAULT_COMMISSION_RATE;
function isValidCommissionRate(v) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1;
}
function commissionTerms(rate) {
  const r = rate === undefined ? DEFAULT_COMMISSION_RATE : rate;
  if (!isValidCommissionRate(r)) return null;
  const developerShare = Math.round((1 - r) * 10000) / 10000;
  const pct = (x) => String(Math.round(x * 10000) / 100);
  return Object.freeze({ commission: r, commissionRate: r,
    developerShare, commissionOnSaleOnly: true, noSaleNoCharge: true,
    commissionSettingHome: 'shop_settings', commissionDisclosed: true,
    commissionDisplay: '卖出抽成' + pct(r) + '%，开发者' +
      pct(developerShare) + '%，没卖不收' });
}

const ZONES = Object.freeze([
  Object.freeze({ id: 'shopping', label: '购物', icon: '🛍️', action: 'buy_virtual_goods' }),
  Object.freeze({ id: 'open_shop', label: '开店', icon: '🏪', action: 'open_shop' }),
  Object.freeze({ id: 'advertising', label: '广告', icon: '📣', action: 'place_ad' }),
]);

const ACTION_ZONE = Object.freeze({
  buy_virtual_goods: 'shopping',
  open_shop: 'open_shop',
  place_ad: 'advertising',
});

const LISTING_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'virtual_item', label: '虚拟物品' }),
  Object.freeze({ id: 'digital_service', label: '数字服务' }),
  Object.freeze({ id: 'collectible', label: '收藏品' }),
  Object.freeze({ id: 'other', label: '其他' }),
]);

// 店名防冒充：平台名与官方口径保留
const RESERVED_SHOP_NAMES = Object.freeze([
  'nexus prime', 'nexusprime', 'admin', 'administrator', 'official', '官方', '商店', '市场',
]);

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function charLength(s) {
  return [...s].length;
}

/**
 * 市场目录：三区卡片状态。
 * marketOpen=false（默认）三区全 coming_soon、不可操作，管理员亦然——
 * 未开通是功能状态，不是会员锁，不引导去商店买会员。
 */
function marketCatalog({ marketOpen = false, commissionRate } = {}) {
  const terms = commissionTerms(commissionRate);
  return ZONES.map((zone) => Object.freeze({
    zone,
    state: marketOpen ? 'open' : 'coming_soon',
    actionable: marketOpen === true,
    disabledReason: marketOpen ? null : 'market_not_open',
    commission: terms ? terms.commission : null,
    developerShare: terms ? terms.developerShare : null,
    commissionOnSaleOnly: true, noSaleNoCharge: true,
    commissionSettingHome: 'shop_settings',
    commissionDisclosed: terms !== null,
    commissionDisplay: terms ? terms.commissionDisplay : null,
  }));
}

/** 店名校验：去首尾空格、合并内部空白，2–30 字，保留名拒绝。 */
function validateShopfrontName(name) {
  if (!isNonEmptyString(name)) return { ok: false, reason: 'shop_name_required' };
  const normalized = name.trim().replace(/\s+/g, ' ');
  if (/[\u0000-\u001f\u007f]/.test(normalized)) return { ok: false, reason: 'shop_name_control_chars' };
  const len = charLength(normalized);
  if (len < 2) return { ok: false, reason: 'shop_name_too_short' };
  if (len > 30) return { ok: false, reason: 'shop_name_too_long' };
  if (RESERVED_SHOP_NAMES.includes(normalized.toLowerCase())) {
    return { ok: false, reason: 'shop_name_reserved' };
  }
  return { ok: true, name: normalized };
}

/**
 * 市场意图校验（fail-closed）。只校验、不下单、不扣款、不开通店铺/广告。
 * 买会员类动作直接指回商店；携带支付字段一律拒绝（交易不在本件）；
 * 市场未开通时永远不过——这是未开通闸，不是 bug。
 */
function validateMarketIntent(input = {}) {
  const { action, marketOpen = false } = input;
  let venue;
  try {
    venue = venueFor(action);
  } catch {
    return { ok: false, reason: 'unknown_action' };
  }
  if (venue !== 'market') return { ok: false, reason: 'wrong_venue', venue };
  if ('amount' in input || 'price' in input || 'paymentMethod' in input) {
    return { ok: false, reason: 'payment_fields_not_accepted' };
  }
  if (!marketOpen) return { ok: false, reason: 'market_not_open' };

  const zone = ACTION_ZONE[action];
  if (action === 'buy_virtual_goods') {
    const { buyerId, sellerId, itemId } = input;
    if (!isNonEmptyString(buyerId) || !isNonEmptyString(sellerId) || !isNonEmptyString(itemId)) {
      return { ok: false, reason: 'buyer_seller_item_required' };
    }
    if (buyerId === sellerId) return { ok: false, reason: 'self_purchase_not_allowed' };
    return {
      ok: true,
      intent: Object.freeze({
        action, venue: 'market', zone, buyerId, sellerId, itemId,
        status: 'intent_only_not_executed',
      }),
    };
  }
  if (action === 'open_shop') {
    const { ownerId, shopName } = input;
    if (!isNonEmptyString(ownerId)) return { ok: false, reason: 'owner_required' };
    const nameCheck = validateShopfrontName(shopName);
    if (!nameCheck.ok) return nameCheck;
    return {
      ok: true,
      intent: Object.freeze({
        action, venue: 'market', zone, ownerId, shopName: nameCheck.name,
        status: 'intent_only_not_executed',
      }),
    };
  }
  // place_ad
  const { ownerId, shopId, headline } = input;
  if (!isNonEmptyString(ownerId) || !isNonEmptyString(shopId)) {
    return { ok: false, reason: 'owner_shop_required' };
  }
  const adCheck = validateAdDraft({ headline });
  if (!adCheck.ok) return adCheck;
  return {
    ok: true,
    intent: Object.freeze({
      action, venue: 'market', zone, ownerId, shopId, headline: adCheck.headline,
      status: 'intent_only_not_executed',
    }),
  };
}

/**
 * 商品草稿校验：只到草稿，永不上架（listed 恒 false）。
 * 价格不在本件定：price 必须缺省/null，带价草稿拒绝，防冒充可售。
 */
function validateListingDraft({ title, categoryId, description = '', price = null } = {}) {
  if (!isNonEmptyString(title)) return { ok: false, reason: 'title_required' };
  const cleanTitle = title.trim();
  if (charLength(cleanTitle) > 80) return { ok: false, reason: 'title_too_long' };
  if (!LISTING_CATEGORIES.some((c) => c.id === categoryId)) {
    return { ok: false, reason: 'unknown_category' };
  }
  if (typeof description !== 'string' || charLength(description) > 500) {
    return { ok: false, reason: 'description_too_long' };
  }
  if (price !== null && price !== undefined) return { ok: false, reason: 'price_not_set_in_logic' };
  return {
    ok: true,
    draft: Object.freeze({
      title: cleanTitle,
      categoryId,
      description,
      price: null,
      status: 'draft',
      listed: false,
    }),
  };
}

/** 广告草稿校验：标题 1–60 字；时长为正整数天，上限由宿主配置传入（不写死）。 */
function validateAdDraft({ headline, durationDays, maxDurationDays = null } = {}) {
  if (!isNonEmptyString(headline)) return { ok: false, reason: 'headline_required' };
  const clean = headline.trim();
  if (charLength(clean) > 60) return { ok: false, reason: 'headline_too_long' };
  if (durationDays !== undefined) {
    if (!Number.isInteger(durationDays) || durationDays <= 0) {
      return { ok: false, reason: 'invalid_duration_days' };
    }
    if (maxDurationDays !== null && durationDays > maxDurationDays) {
      return { ok: false, reason: 'duration_exceeds_limit' };
    }
  }
  return { ok: true, headline: clean };
}

/**
 * 上架商品过滤（纯函数，不改输入）：只露 status='listed'，
 * 可按区与关键词过滤，按 createdAt 新到旧，limit 截断。
 * 草稿/下架商品永不出现在购物区。
 */
function filterListings(listings, { zone = null, query = '', limit = null } = {}) {
  if (!Array.isArray(listings)) throw new TypeError('listings must be an array');
  if (zone !== null && !ZONES.some((z) => z.id === zone)) {
    throw new RangeError(`unknown zone: ${zone}`);
  }
  if (limit !== null && (!Number.isInteger(limit) || limit <= 0)) {
    throw new RangeError(`invalid limit: ${limit}`);
  }
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const rows = listings
    .filter((x) => x && x.status === 'listed')
    .filter((x) => zone === null || x.zone === zone)
    .filter((x) => q === '' || `${x.title || ''} ${x.categoryId || ''}`.toLowerCase().includes(q))
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return limit === null ? rows : rows.slice(0, limit);
}

/** 市场自身设置默认值（功能内附加设置；正式版服务端偏好记忆）。 */
function defaultMarketSettings() {
  return Object.freeze({
    zoneOrder: Object.freeze(ZONES.map((z) => z.id)),
    showComingSoon: true,
    notifications: false,
  });
}

/** 设置校验：区顺序须为三区全排列，开关须为布尔；坏设置拒绝不静默修正。 */
function validateMarketSettings(input = {}) {
  const defaults = defaultMarketSettings();
  const zoneOrder = input.zoneOrder === undefined ? defaults.zoneOrder : input.zoneOrder;
  const ids = ZONES.map((z) => z.id);
  if (
    !Array.isArray(zoneOrder)
    || zoneOrder.length !== ids.length
    || !ids.every((id) => zoneOrder.includes(id))
  ) {
    return { ok: false, reason: 'zone_order_must_be_permutation' };
  }
  const showComingSoon = input.showComingSoon === undefined
    ? defaults.showComingSoon : input.showComingSoon;
  const notifications = input.notifications === undefined
    ? defaults.notifications : input.notifications;
  if (typeof showComingSoon !== 'boolean' || typeof notifications !== 'boolean') {
    return { ok: false, reason: 'settings_flags_must_be_boolean' };
  }
  return {
    ok: true,
    settings: Object.freeze({
      zoneOrder: Object.freeze([...zoneOrder]),
      showComingSoon,
      notifications,
    }),
  };
}

module.exports = {
  MARKET,
  COMMISSION,
  DEFAULT_COMMISSION_RATE,
  isValidCommissionRate,
  commissionTerms,
  ZONES,
  LISTING_CATEGORIES,
  marketCatalog,
  validateMarketIntent,
  validateShopfrontName,
  validateListingDraft,
  validateAdDraft,
  filterListings,
  defaultMarketSettings,
  validateMarketSettings,
  venueFor,
};
