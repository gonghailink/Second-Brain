'use strict';
/** product_listing_check.js — 开发者市场产品页校验（纯逻辑）
 * 分工：dev_market_check 管「能不能提交待审」（类目/会员/
 * 逐国合规/权利），listing_review_check 管「谁审怎样批」，
 * shop_tier_check 管套餐店数广告位；本件专管产品页本身
 * 「写什么、怎样交付、怎样上下架」。
 * 掌舵人定（2026-12-24 22:07-22:09）：市场改开发者市场，
 * 旧开店/打广告对应功能随之修改完善。落法：产品页是
 * 开发产品页不是传统商品页——无库存/物流/发货字段，
 * 只有数字交付（下载/API 接入/装进大脑）；标题/简介/
 * 详情/版本/许可证/兼容范围/支持渠道缺一不可，制品
 * 哈希+大小明账、存卖家自己空间占其容量，超容去商店
 * 升套餐不删内容；同卖家同制品同版本重复上架拒，新
 * 版本走更新不另开重复页；生命周期 draft→pending_review
 * →approved→listed，卖家可暂停/下架（内容保留），恢复
 * 上架须会员开关仍开，驳回/退回改回 draft 编辑；到期
 * 冻结隐藏不删除。判定只到 intent，不真上架不扣款，
 * price=null、commission=0.10（卖出抽成10%默认、商店设置可配置明示、没卖不收）、sellable=0。 */
const { COMMISSION, isValidCommissionRate } = require('./market_logic.js');
const { DEV_CATEGORIES, REJECTED_CATEGORIES } = require('./dev_market_check.js');
const DELIVERY_TYPES = ['digital_download', 'api_access', 'in_brain_install'];
const TRADITIONAL_FIELDS = ['stock', 'inventory', 'shippingFee',
  'shipping_fee', 'deliveryAddress', 'weightKg', 'sku'];
const LIFECYCLE = {
  draft: ['pending_review'],
  pending_review: ['approved', 'rejected', 'changes_requested'],
  changes_requested: ['draft'],
  rejected: ['draft'],
  approved: ['listed', 'draft'],
  listed: ['paused', 'delisted'],
  paused: ['listed', 'delisted'],
  delisted: ['pending_review'],
};
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    commission: COMMISSION, sellable: 0, usable: false, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function isText(v, min, max) {
  return typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
}
function isSemver(v) {
  return typeof v === 'string' &&
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v);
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
function validateProductListingPolicy(p = {}) {
  const errors = [];
  if (p.traditionalGoodsFields) errors.push('dev_product_page_no_stock_shipping');
  if (p.platformHostsArtifact) errors.push('artifact_in_seller_space');
  if (p.duplicateListingsAllowed) errors.push('same_artifact_version_no_duplicate');
  if (p.delistDeletesContent) errors.push('delist_retains_content');
  if (p.resumeWithoutMembershipCheck) errors.push('resume_requires_membership_switch');
  if (p.price !== undefined && p.price !== null) errors.push('price_null_pending_ruling');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) errors.push('commission_rate_invalid_default_0_10_configurable');
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) errors.push('commission_rate_invalid_default_0_10_configurable');
  return { ok: errors.length === 0, errors, charge: 0, price: null,
    commission: COMMISSION, sellable: 0 };
}
/** 产品页完整性：内容字段 × 数字交付 × 制品明账 × 容量。 */
function checkProductListing(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input || 'price' in input) {
    return stop('payment_fields_not_accepted');
  }
  const pol = validateProductListingPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const traditional = TRADITIONAL_FIELDS.filter((f) => f in input);
  if (traditional.length > 0) {
    return stop('traditional_goods_fields_rejected', { fields: traditional });
  }
  if (!isId(input.sellerId)) return stop('seller_required');
  const actorId = input.actorId === undefined ? input.sellerId : input.actorId;
  if (actorId !== input.sellerId) return stop('seller_manages_own_listing');
  if (REJECTED_CATEGORIES.includes(input.category)) {
    return stop('category_not_listed', { category: input.category, pendingLegalReview: true });
  }
  if (!DEV_CATEGORIES.includes(input.category)) return stop('unknown_category');
  if (!isText(input.title, 3, 80)) return stop('title_required_3_80');
  if (!isText(input.summary, 10, 200)) return stop('summary_required_10_200');
  if (!isText(input.description, 30, 5000)) return stop('description_required_30_5000');
  if (!isSemver(input.version)) return stop('version_semver_required');
  if (!isId(input.licenseType)) return stop('license_type_required');
  if (!Array.isArray(input.compatibility) || input.compatibility.length === 0 ||
      !input.compatibility.every((c) => isId(c))) {
    return stop('compatibility_required');
  }
  if (!DELIVERY_TYPES.includes(input.deliveryType)) {
    return stop('digital_delivery_type_required', { allowed: DELIVERY_TYPES.slice() });
  }
  if (!isId(input.supportChannel)) return stop('support_channel_required');
  const a = input.artifact || {};
  if (a.location !== 'seller_space') return stop('artifact_in_seller_space');
  if (typeof a.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(a.sha256)) {
    return stop('artifact_sha256_required');
  }
  if (!Number.isInteger(a.sizeBytes) || a.sizeBytes <= 0) {
    return stop('artifact_size_required');
  }
  const mediaBytes = input.mediaBytes === undefined ? 0 : input.mediaBytes;
  if (!Number.isInteger(mediaBytes) || mediaBytes < 0) return stop('media_size_invalid');
  if (Number.isInteger(input.sellerRemainingBytes) &&
      a.sizeBytes + mediaBytes > input.sellerRemainingBytes) {
    return stop('seller_space_insufficient', { goTo: 'shop',
      upgradeForCapacity: true, dataRetained: true });
  }
  // 同卖家同制品同版本重复页拒；新版本是更新不是新页
  const existing = Array.isArray(input.existingListings) ? input.existingListings : [];
  const dup = existing.find((e) => e && e.sellerId === input.sellerId &&
    e.artifactSha256 === a.sha256 && e.version === input.version &&
    e.listingId !== input.listingId);
  if (dup) return stop('duplicate_listing', { existingListingId: dup.listingId || null });
  return { decision: 'allow', ok: true, usable: true,
    action: 'save_product_listing', listingState: 'draft',
    category: input.category, sellerId: input.sellerId,
    version: input.version, deliveryType: input.deliveryType,
    artifactInSellerSpace: true, occupiesSellerCapacityBytes: a.sizeBytes + mediaBytes,
    sellerResponsible: true, platformWritesOrSells: false,
    status: 'intent_only_not_executed',
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 生命周期：状态机 + 恢复上架会员开关 + 下架保留内容。 */
function checkListingLifecycle(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.listingId)) return stop('listing_required');
  if (!isId(input.sellerId)) return stop('seller_required');
  const actorId = input.actorId === undefined ? input.sellerId : input.actorId;
  const sellerAction = ['pending_review', 'listed', 'paused', 'delisted', 'draft']
    .includes(input.toState);
  if (sellerAction && actorId !== input.sellerId &&
      !(input.toState === 'draft' && input.actorRole === 'platform_reviewer')) {
    return stop('seller_manages_own_listing');
  }
  const allowed = LIFECYCLE[input.fromState];
  if (!allowed) return stop('unknown_listing_state', { fromState: input.fromState || null });
  if (!allowed.includes(input.toState)) {
    return stop('invalid_transition', { fromState: input.fromState,
      toState: input.toState || null, allowed: allowed.slice() });
  }
  if (input.toState === 'listed') {
    if (input.marketOpen !== true) {
      return stop('market_not_open', { manager: 'platform_reserved', goTo: null });
    }
    const tier = input.membershipState === 'expired' ? 'free' : (input.tier || 'free');
    if (tier === 'free' && input.isAdmin !== true) {
      return stop('membership_switch_off', { manager: 'membership_group',
        goTo: 'shop', unlockTier: 'entry', dataRetained: true,
        listingHiddenNotDeleted: true });
    }
  }
  return { decision: 'allow', ok: true, usable: true,
    action: 'transition_listing', listingId: input.listingId,
    fromState: input.fromState, listingState: input.toState,
    visible: input.toState === 'listed',
    dataRetained: true, contentInSellerSpace: true,
    status: 'intent_only_not_executed',
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
module.exports = { DELIVERY_TYPES, TRADITIONAL_FIELDS, LIFECYCLE,
  validateProductListingPolicy, checkProductListing, checkListingLifecycle };
