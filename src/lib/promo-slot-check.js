'use strict';
/** promo_slot_check.js — 开发者市场推广产品位校验（纯逻辑）
 * 分工：shop_tier_check 管套餐带多少广告位/加购/降档冻，
 * product_listing_check 管产品页本身，listing_review_check
 * 管上架审核；本件专管旧「打广告」改成的推广产品位本身
 * 「推什么、推在哪、怎样标、怎样排期冻结」。
 * 掌舵人定（2026-12-24 22:07-22:11）：市场改开发者市场，
 * 开店改上架开发产品、广告改推广产品位，不卖传统商品
 * 广告；不搞开发者融资（金融法律红线），专心开发服务
 * 平台。补定（22:15-22:23）：开店照常发布产品，广告让
 * 用户接触最新开发者产品信息，但只在开发者市场主界面
 * 上方，不能影响用户、要保留平台好体验。落法：推广位
 * 只推已审核上架的开发产品，位置唯一=
 * dev_market_main_top（开发者市场主界面上方），旧四类
 * 位置（市场首页精选/类目顶部/搜索推广/相关产品）全部
 * 退役、投放一律拒绝并指回唯一位置，与
 * ad_placement_check 同口径；推广必须明标
 * 「推广」不冒充自然排名、付费不买自然排名；素材存卖家
 * 自己空间占其容量，平台只提供系统功能不代写；宣称须
 * 有依据，收益保证/融资类宣称一律拒；定向只按类目与
 * 国家，不用用户私人知识/个人数据定向；逐国合规未过
 * 不投；会员档位+加购决定可用位数（数字宿主配置传入，
 * 本件不写死），普通/到期去商店、永不去市场买会员；
 * 市场未开通含管理员全锁；降档/到期超额推广冻结停投
 * 不删素材，续费自动恢复；同产品同位置时间重叠不重复
 * 占位，位置容量满了排队不超卖。补定（22:36-22:37）：
 * 开发者不容易，不收广告费、广告费取消，收费模型=
 * free_no_ad_fee，广告费字段一律拒绝；卖出才分成，
 * 分成比例未定 commission=0.10默认可配置，卖出抽成10%开发者90%，没卖不收。判定只
 * 到 intent，不真投放不扣款，price=null。 */
const { COMMISSION, commissionTerms } = require('./market_logic.js');
const { DEV_CATEGORIES, REJECTED_CATEGORIES } = require('./dev_market_check.js');
const ALLOWED_PLACEMENT = 'dev_market_main_top';
const PRICING_MODEL = 'free_no_ad_fee';
const PLACEMENTS = Object.freeze([ALLOWED_PLACEMENT]);
/** 旧位置表已退役：出现即拒，不静默映射到主界面上方。 */
const RETIRED_PLACEMENTS = Object.freeze(['market_home_featured',
  'category_top', 'search_sponsored', 'product_related']);
const BANNED_CLAIMS = ['guaranteed income', 'guaranteed return',
  'risk free profit', '保证收益', '稳赚', '融资', 'fundraising'];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
const AD_FEE_FIELDS = ['amount', 'paymentMethod', 'price', 'rate',
  'bid', 'bidAmount', 'costPerClick', 'costPerDay', 'fee',
  'adFee', 'ad_fee', 'advertisingFee', 'advertising_fee',
  'promoFee', 'promo_fee', 'promotionFee', 'promotion_fee',
  'sponsoredFee', 'sponsored_fee', 'placementFee', 'slotFee'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason,
    pricingModel: PRICING_MODEL, adFee: 0, charge: 0, price: null,
    commission: COMMISSION, commissionOnSaleOnly: true,
    sellable: 0, usable: false, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function isText(v, min, max) {
  return typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
}
function isCount(v) { return Number.isInteger(v) && v >= 0; }
function findField(obj, fields) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (fields.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = findField(v, fields); if (hit) return hit; }
  }
  return null;
}
function hasCredentialField(obj) { return findField(obj, CREDENTIAL_FIELDS); }
function validatePromoSlotPolicy(p = {}) {
  const errors = [];
  if (p.unlabeledPromo) errors.push('promo_must_be_labeled_sponsored');
  if (p.paidOrganicRanking) errors.push('paid_promo_never_buys_organic_ranking');
  if (p.traditionalGoodsAds) errors.push('promo_only_for_dev_products');
  if (p.financingPromo) errors.push('no_developer_financing');
  if (p.privateDataTargeting) errors.push('no_private_knowledge_or_personal_data_targeting');
  if (p.platformWritesCreative) errors.push('creative_in_seller_space_seller_writes');
  if (p.freezeDeletesCreative) errors.push('freeze_stops_promo_keeps_creative');
  if (p.placement !== undefined && p.placement !== ALLOWED_PLACEMENT) {
    errors.push('ads_only_dev_market_main_top');
  }
  if (p.multipleAdPlacements || p.adsInProductFeed || p.adsPopup ||
      p.adsFloating || p.adsOutsideDevMarket) {
    errors.push('single_placement_main_top_only');
  }
  if ((p.chargingModel !== undefined &&
       p.chargingModel !== PRICING_MODEL) ||
      (p.pricingModel !== undefined &&
       p.pricingModel !== PRICING_MODEL)) {
    errors.push('free_no_ad_fee_only');
  }
  if (p.chargeAdFee || p.adFeeCharged || p.payForPromo ||
      p.paidPromoPriority) errors.push('no_ad_fee_charged');
  if (p.commissionBeforeSale || p.commissionOnPromoShow ||
      p.commissionWithoutSale) errors.push('commission_only_on_sale');
  if (p.price !== undefined && p.price !== null) errors.push('price_null_pending_ruling');
  const rate = p.commissionRate !== undefined
    ? p.commissionRate : p.commission;
  if (rate !== undefined && commissionTerms(rate) === null) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  const terms = commissionTerms(rate) || commissionTerms();
  return { ok: errors.length === 0, errors, ...terms,
    pricingModel: PRICING_MODEL, adFee: 0, charge: 0, price: null,
    commission: COMMISSION, commissionOnSaleOnly: true, sellable: 0 };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}
/** 推广位投放判定：产品 × 位置 × 素材 × 定向 × 排期 × 位数。 */
function checkPromoSlot(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const adFeeField = findField(input, AD_FEE_FIELDS);
  if (adFeeField) {
    return stop('ad_fee_fields_rejected_free_no_ad_fee',
      { field: adFeeField });
  }
  const pol = validatePromoSlotPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const terms = commissionTerms(input.commissionRate !== undefined
    ? input.commissionRate : pol.commissionRate);
  if (!terms) return stop('commission_rate_invalid_default_0_10_configurable');
  if (!isId(input.sellerId)) return stop('seller_required');
  const actorId = input.actorId === undefined ? input.sellerId : input.actorId;
  if (actorId !== input.sellerId) return stop('seller_manages_own_promo');
  if (!isId(input.listingId)) return stop('listing_required');
  if (REJECTED_CATEGORIES.includes(input.category)) {
    return stop('category_not_promoted', { category: input.category, pendingLegalReview: true });
  }
  if (!DEV_CATEGORIES.includes(input.category)) return stop('unknown_category');
  if (input.listingState !== 'listed') {
    return stop('only_listed_product_promoted', { listingState: input.listingState || null });
  }
  if (RETIRED_PLACEMENTS.includes(input.placement)) {
    return stop('placement_retired_only_dev_market_main_top',
      { placement: input.placement, allowed: PLACEMENTS.slice() });
  }
  if (!PLACEMENTS.includes(input.placement)) {
    return stop('unknown_placement', { allowed: PLACEMENTS.slice() });
  }
  // 市场总开关最高：未开通含管理员全锁，不引导买套餐
  if (input.marketOpen !== true) {
    return stop('market_not_open', { manager: 'platform_reserved', goTo: null });
  }
  const admin = input.isAdmin === true;
  const tier = input.membershipState === 'expired' ? 'free' : (input.tier || 'free');
  for (const [name, v] of [['baseAdSlots', input.baseAdSlots],
    ['addOnAdSlots', input.addOnAdSlots], ['usedAdSlots', input.usedAdSlots]]) {
    if (v !== undefined && !isCount(v)) return stop('invalid_count', { field: name });
  }
  const slots = admin ? null : (input.baseAdSlots || 0) + (input.addOnAdSlots || 0);
  const used = input.usedAdSlots || 0;
  if (!admin && (tier === 'free' || used >= slots)) {
    return stop('promo_slot_unavailable', { manager: 'membership_group',
      goTo: 'shop', upgradeOrAddOn: tier === 'advanced' ? 'addon_only' : 'upgrade_or_addon',
      adSlots: slots, usedAdSlots: used, dataRetained: true });
  }
  const c = input.creative || {};
  if (!isText(c.headline, 3, 60)) return stop('headline_required_3_60');
  if (!isText(c.summary, 10, 120)) return stop('summary_required_10_120');
  if (c.sponsoredLabel !== true) return stop('promo_must_be_labeled_sponsored');
  if (c.location !== 'seller_space') return stop('creative_in_seller_space');
  const mediaBytes = c.mediaBytes === undefined ? 0 : c.mediaBytes;
  if (!isCount(mediaBytes)) return stop('media_size_invalid');
  if (Number.isInteger(input.sellerRemainingBytes) &&
      mediaBytes > input.sellerRemainingBytes) {
    return stop('seller_space_insufficient', { goTo: 'shop',
      upgradeForCapacity: true, dataRetained: true });
  }
  const claimText = (c.headline + ' ' + c.summary).toLowerCase();
  const banned = BANNED_CLAIMS.find((b) => claimText.includes(b.toLowerCase()));
  if (banned) return stop('banned_claim', { claim: banned });
  if (Array.isArray(c.claims) && c.claims.length > 0 && c.claimsSubstantiated !== true) {
    return stop('claims_must_be_substantiated');
  }
  if (input.targetingBasis !== undefined &&
      !['category', 'country', 'category_country'].includes(input.targetingBasis)) {
    return stop('targeting_category_country_only');
  }
  const countries = input.targetCountries;
  if (!Array.isArray(countries) || countries.length === 0 ||
      !countries.every((x) => typeof x === 'string' && /^[A-Z]{2}$/.test(x)) ||
      new Set(countries).size !== countries.length) {
    return stop('target_countries_required_unique_iso2');
  }
  if (input.countryComplianceChecked !== true) {
    return stop('country_compliance_not_checked');
  }
  const blocked = Array.isArray(input.blockedCountries) ? input.blockedCountries : [];
  const hitCountry = countries.find((x) => blocked.includes(x));
  if (hitCountry) return stop('country_blocked', { country: hitCountry });
  const starts = parseTime(input.startsAt);
  const ends = parseTime(input.endsAt);
  if (starts === null || ends === null || ends <= starts) {
    return stop('schedule_window_invalid');
  }
  const maxDays = Number.isInteger(input.maxDurationDays) && input.maxDurationDays > 0
    ? input.maxDurationDays : 90;
  if (ends - starts > maxDays * 86400000) {
    return stop('schedule_too_long', { maxDurationDays: maxDays });
  }
  // 同产品同位置时间重叠不重复占位；位置容量满了不超卖
  const active = Array.isArray(input.activePromos) ? input.activePromos : [];
  const overlap = active.find((a) => a && a.listingId === input.listingId &&
    a.placement === input.placement && a.promoId !== input.promoId &&
    parseTime(a.startsAt) !== null && parseTime(a.endsAt) !== null &&
    parseTime(a.startsAt) < ends && starts < parseTime(a.endsAt));
  if (overlap) return stop('duplicate_promo_overlap', { existingPromoId: overlap.promoId || null });
  if (input.placementCapacity !== undefined) {
    if (!Number.isInteger(input.placementCapacity) || input.placementCapacity <= 0) {
      return stop('placement_capacity_invalid');
    }
    const inPlacement = active.filter((a) => a && a.placement === input.placement &&
      a.promoId !== input.promoId && parseTime(a.startsAt) !== null &&
      parseTime(a.endsAt) !== null &&
      parseTime(a.startsAt) < ends && starts < parseTime(a.endsAt)).length;
    if (inPlacement >= input.placementCapacity) {
      return stop('placement_full_queue_not_oversold', { placement: input.placement });
    }
  }
  return { decision: 'allow', ok: true, usable: true,
    action: 'schedule_promo_slot', promoState: 'scheduled',
    listingId: input.listingId, sellerId: input.sellerId,
    category: input.category, placement: input.placement,
    sponsoredLabel: true, organicRankingAffected: false,
    manager: 'membership_group', adSlots: slots, usedAdSlots: used,
    adminSuperset: admin, creativeInSellerSpace: true,
    occupiesSellerCapacityBytes: mediaBytes,
    sellerResponsible: true, platformWritesOrSells: false,
    status: 'intent_only_not_executed',
    pricingModel: PRICING_MODEL, adFee: 0,
    charge: 0, price: null, ...terms, sellable: 0 };
}
/** 降档/到期：超额推广冻结停投不删，续费恢复；加购不没收。 */
function checkPromoSlotFreeze(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const adFeeField = findField(input, AD_FEE_FIELDS);
  if (adFeeField) {
    return stop('ad_fee_fields_rejected_free_no_ad_fee',
      { field: adFeeField });
  }
  for (const [name, v] of [['baseAdSlots', input.baseAdSlots],
    ['addOnAdSlots', input.addOnAdSlots], ['activePromos', input.activePromos]]) {
    if (v !== undefined && !isCount(v)) return stop('invalid_count', { field: name });
  }
  const admin = input.isAdmin === true;
  const expired = input.membershipState === 'expired';
  const base = expired ? 0 : (input.baseAdSlots || 0);
  const addOn = input.addOnAdSlots || 0;
  const active = input.activePromos || 0;
  const slots = admin ? null : base + addOn;
  const terms = commissionTerms(input.commissionRate);
  if (!terms) return stop('commission_rate_invalid_default_0_10_configurable');
  const frozen = admin ? 0 : Math.max(0, active - slots);
  return { decision: 'promo_slot_freeze', ok: true, auto: true, manualSteps: 0,
    manager: 'membership_group', adSlots: slots, activePromos: active,
    frozenPromos: frozen, addOnsKept: addOn, adminSuperset: admin,
    creativeRetained: true, promoDeleted: false,
    goTo: frozen > 0 ? 'shop' : null,
    status: 'intent_only_not_executed',
    pricingModel: PRICING_MODEL, adFee: 0,
    charge: 0, price: null, ...terms, sellable: 0 };
}
module.exports = { ALLOWED_PLACEMENT, PRICING_MODEL, PLACEMENTS, RETIRED_PLACEMENTS,
  BANNED_CLAIMS, validatePromoSlotPolicy, checkPromoSlot,
  checkPromoSlotFreeze };
