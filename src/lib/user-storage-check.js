'use strict';
/** user_storage_check.js — 内容存用户空间校验（纯逻辑）
 * 掌舵人定（2026-12-24 21:38–21:39）：用户开店上架商品
 * 或者打广告，内容储存到用户的储存空间里面；我们只提供
 * 系统功能给用户上架和打广告。落法：①开关归会员组（见
 * membership_switch_check/market_shop_check），内容归用户
 * ——商品/广告/背景图/知识/附件一律存用户自己的空间（一人
 * 一仓），占用户会员容量（4M/300M/1G/10G，复用 quota_check
 * 防漂移），不占母舰、不进总线、不进共享池；容量不够引导
 * 去商店升级，永不去市场，最高档超额不给购买动作。
 * ②平台只提供系统功能：不替用户写商品/广告内容、不替他
 * 卖货，内容与责任归主人；平台（含管理员）默认不看用户
 * 原始内容。③主人亲管自己内容：他人/平台不得代存代删；
 * 主人主动删除释放空间（须确认），降档/到期超额只冻结新
 * 写入、内容保留只读可导出，永不自动删。price=null、
 * sellable=0，不接支付不扣款。 */
const { checkQuota, quotaFor } = require('./quota_check.js');
const CONTENT_KINDS = Object.freeze(['shop_listing', 'ad',
  'background_image', 'knowledge', 'attachment']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, usable: false, stored: false, ...extra };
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
function validateUserStoragePolicy(p = {}) {
  const errors = [];
  if (p.contentOnMotherShip) errors.push('content_in_user_space_not_mother_ship');
  if (p.contentOnBus) errors.push('content_never_on_bus');
  if (p.sharedPoolStorage) errors.push('one_warehouse_per_user_no_shared_pool');
  if (p.platformAuthorsContent) errors.push('platform_provides_function_only');
  if (p.platformSellsForUser) errors.push('owner_sells_own_goods');
  if (p.platformViewsRawContent) errors.push('platform_default_no_raw_view');
  if (p.adminViewsRawContent) errors.push('admin_default_no_raw_view');
  if (p.expiryDeletesContent) errors.push('expiry_freezes_writes_keeps_content');
  if (p.overQuotaDeletesContent) errors.push('over_quota_never_auto_delete');
  if (p.capacityUpgradeAtMarket) errors.push('capacity_upgrade_at_shop_never_market');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
/** 内容写入判定：存用户空间 × 容量配额 × 主人亲管，fail-closed。 */
function checkContentStore(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input) {
    return stop('payment_fields_not_accepted');
  }
  const pol = validateUserStoragePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.ownerId)) return stop('owner_required');
  if (!CONTENT_KINDS.includes(input.contentKind)) return stop('unknown_content_kind');
  // 内容只能进主人自己的空间：母舰/总线/共享池/他人空间全拒
  const dest = input.destination === undefined ? 'user_space' : input.destination;
  if (dest !== 'user_space') return stop('content_in_user_space_only', { destination: dest });
  if (input.spaceOwnerId !== undefined && input.spaceOwnerId !== input.ownerId) {
    return stop('content_in_own_space_only');
  }
  const actorId = input.actorId === undefined ? input.ownerId : input.actorId;
  if (actorId !== input.ownerId) return stop('owner_manages_own_content');
  if (!Number.isInteger(input.contentBytes) || input.contentBytes <= 0) {
    return stop('content_bytes_positive_integer');
  }
  const usedBytes = input.usedBytes === undefined ? 0 : input.usedBytes;
  if (!Number.isInteger(usedBytes) || usedBytes < 0) return stop('invalid_used_bytes');
  let verdict;
  try {
    verdict = checkQuota(input.tier, { usage: { storageBytes: usedBytes },
      increment: { storageBytes: input.contentBytes },
      config: input.quotaConfig, isAdmin: input.isAdmin === true });
  } catch (e) { return stop('invalid_tier_or_quota_config', { detail: e.message }); }
  const dim = verdict.dimensions.storageBytes;
  if (!verdict.allowed) {
    return stop('storage_quota_exceeded', { goTo: verdict.action,
      nextTier: verdict.nextTier, limitBytes: dim.limit,
      usedBytes, contentBytes: input.contentBytes, overBytes: dim.over,
      dataRetained: true, contentDeleted: false });
  }
  return { decision: 'allow', ok: true, usable: true, action: 'store_content',
    contentKind: input.contentKind, ownerId: input.ownerId,
    destination: 'user_space', spaceOwnerId: input.ownerId,
    countsToward: 'owner_membership_capacity',
    platformRole: 'system_function_only', contentResponsibility: 'owner',
    limitBytes: dim.limit, usedBytes, contentBytes: input.contentBytes,
    projectedBytes: dim.projected, remainingBytes: dim.remaining,
    storageState: dim.state, status: 'intent_only_not_executed',
    charge: 0, price: null, sellable: 0 };
}
/** 主人删自己内容释放空间：须确认；平台/他人不得代删。 */
function checkContentDelete(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.ownerId)) return stop('owner_required');
  const actorId = input.actorId === undefined ? input.ownerId : input.actorId;
  if (actorId !== input.ownerId) return stop('owner_manages_own_content');
  if (!Number.isInteger(input.contentBytes) || input.contentBytes <= 0) {
    return stop('content_bytes_positive_integer');
  }
  const usedBytes = input.usedBytes === undefined ? 0 : input.usedBytes;
  if (!Number.isInteger(usedBytes) || usedBytes < input.contentBytes) {
    return stop('invalid_used_bytes');
  }
  if (input.confirmed !== true) return stop('delete_requires_owner_confirm');
  return { decision: 'allow', ok: true, usable: true, action: 'delete_content',
    ownerId: input.ownerId, freedBytes: input.contentBytes,
    projectedBytes: usedBytes - input.contentBytes,
    status: 'intent_only_not_executed', charge: 0, price: null, sellable: 0 };
}
/** 档位变化对空间的影响：升级容量自动扩、降档超额冻结写入不删。 */
function checkStorageTierChange(input = {}) {
  const usedBytes = input.usedBytes === undefined ? 0 : input.usedBytes;
  if (!Number.isInteger(usedBytes) || usedBytes < 0) return stop('invalid_used_bytes');
  let before; let after;
  try {
    before = quotaFor(input.fromTier, { config: input.quotaConfig });
    after = quotaFor(input.toTier, { config: input.quotaConfig });
  } catch (e) { return stop('invalid_tier_or_quota_config', { detail: e.message }); }
  const fromLimit = before.limits.storageBytes;
  const toLimit = after.limits.storageBytes;
  const overBytes = Math.max(0, usedBytes - toLimit);
  return { decision: 'storage_tier_change', ok: true, auto: true, manualSteps: 0,
    fromTier: input.fromTier, toTier: input.toTier,
    fromLimitBytes: fromLimit, toLimitBytes: toLimit, usedBytes, overBytes,
    transition: toLimit > fromLimit ? 'capacity_expanded'
      : overBytes > 0 ? 'writes_frozen_over_quota' : 'capacity_shrunk_within_quota',
    writesAllowed: overBytes === 0, contentRetained: true,
    contentDeleted: false, exportAllowed: true,
    goTo: overBytes > 0 && input.toTier !== 'advanced' ? 'shop' : null,
    charge: 0, price: null, sellable: 0 };
}
module.exports = { CONTENT_KINDS, validateUserStoragePolicy,
  checkContentStore, checkContentDelete, checkStorageTierChange };
