'use strict';
/** personal_center_check.js — 存储空间只在个人中心校验（纯逻辑）
 * 掌舵人定（2026-12-24 21:47）：用户的存储空间是在用户的
 * 个人中心里面，不再多个地方显示，只有用户自己知道存储
 * 空间。落法：①容量/用量/剩余/分类占用只许在主人自己的
 * 个人中心显示一处，市场/商店/设置/主页/分享链接/公开页/
 * 群聊/管理员后台等其它面一律不显示、不重复显示；升级扩容
 * 动作仍去商店，但商店面不摆用量数字。②只有主人本人可看
 * 自己的存储空间，他人/平台/管理员（含超集）不得代看；
 * 管理员看自己的空间走自己的个人中心。③内容存放与容量
 * 口径复用 user_storage_check/quota_check 防漂移，本件专管
 * 「显示在哪、谁能看」。price=null、sellable=0，只判定。 */
const { quotaFor } = require('./quota_check.js');
const STORAGE_SURFACE = 'personal_center';
const FORBIDDEN_SURFACES = Object.freeze(['market', 'shop', 'settings',
  'home', 'cockpit_home', 'share_link', 'public_page', 'group',
  'matrix_social', 'admin_console', 'notification', 'chat']);
const BREAKDOWN_KINDS = Object.freeze(['shop_listing', 'ad',
  'background_image', 'knowledge', 'attachment', 'other']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, visible: false,
    surface: null, charge: 0, price: null, sellable: 0, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') {
      const hit = hasCredentialField(v); if (hit) return hit;
    }
  }
  return null;
}
function validatePersonalCenterPolicy(p = {}) {
  const errors = [];
  if (p.storageOutsidePersonalCenter) errors.push('storage_only_in_personal_center');
  if (p.storageInMarket) errors.push('storage_not_shown_in_market');
  if (p.storageInShop) errors.push('storage_not_shown_in_shop');
  if (p.storageInSettings) errors.push('storage_not_shown_in_settings');
  if (p.multipleStorageDisplays) errors.push('storage_single_display_only');
  if (p.othersCanViewStorage) errors.push('only_owner_knows_own_storage');
  if (p.platformCanViewStorage) errors.push('platform_cannot_view_user_storage');
  if (p.adminCanViewStorage) errors.push('admin_cannot_view_user_storage');
  if (p.publicStorageUsage) errors.push('storage_usage_never_public');
  if (p.storageInShareLink) errors.push('storage_not_in_share_link');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, surface: STORAGE_SURFACE,
    charge: 0, price: null, sellable: 0 };
}
/** 存储空间显示判定：个人中心一处 × 主人本人，fail-closed。 */
function checkStorageDisplay(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input) {
    return stop('payment_fields_not_accepted');
  }
  const pol = validatePersonalCenterPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.ownerId)) return stop('owner_required');
  const viewerId = input.viewerId === undefined ? input.ownerId : input.viewerId;
  if (viewerId !== input.ownerId) {
    return stop('only_owner_knows_own_storage', { viewerId });
  }
  const surface = input.surface === undefined ? STORAGE_SURFACE : input.surface;
  if (surface !== STORAGE_SURFACE) {
    return stop('storage_only_in_personal_center', { surface,
      forbidden: FORBIDDEN_SURFACES.includes(surface) });
  }
  // 全站显示面清单若传入，必须恰好一处个人中心，不许多处重复
  if (input.displays !== undefined) {
    if (!Array.isArray(input.displays) || input.displays.length !== 1
      || input.displays[0] !== STORAGE_SURFACE) {
      return stop('storage_single_display_only', { displays: input.displays });
    }
  }
  const usedBytes = input.usedBytes === undefined ? 0 : input.usedBytes;
  if (!Number.isInteger(usedBytes) || usedBytes < 0) {
    return stop('invalid_used_bytes');
  }
  let breakdown = null;
  if (input.breakdown !== undefined) {
    if (!input.breakdown || typeof input.breakdown !== 'object'
      || Array.isArray(input.breakdown)) return stop('invalid_breakdown');
    let sum = 0; breakdown = {};
    for (const [kind, bytes] of Object.entries(input.breakdown)) {
      if (!BREAKDOWN_KINDS.includes(kind)) {
        return stop('unknown_breakdown_kind', { kind });
      }
      if (!Number.isInteger(bytes) || bytes < 0) {
        return stop('invalid_breakdown_bytes', { kind });
      }
      breakdown[kind] = bytes; sum += bytes;
    }
    if (sum > usedBytes) return stop('breakdown_exceeds_used');
    breakdown = Object.freeze({ ...breakdown, unclassifiedBytes: usedBytes - sum });
  }
  let quota;
  try {
    quota = quotaFor(input.tier, { config: input.quotaConfig,
      isAdmin: input.isAdmin === true });
  } catch (e) { return stop('invalid_tier_or_quota_config', { detail: e.message }); }
  const limitBytes = quota.limits.storageBytes;
  const overBytes = limitBytes === null ? 0 : Math.max(0, usedBytes - limitBytes);
  return { decision: 'allow', ok: true, visible: true,
    action: 'show_storage_in_personal_center', surface: STORAGE_SURFACE,
    displays: Object.freeze([STORAGE_SURFACE]), ownerId: input.ownerId,
    viewerId, tier: input.tier, isAdmin: input.isAdmin === true,
    limitBytes, usedBytes,
    remainingBytes: limitBytes === null ? null
      : Math.max(0, limitBytes - usedBytes),
    overBytes, breakdown,
    state: limitBytes === null ? 'unlimited'
      : overBytes > 0 ? 'over' : usedBytes === limitBytes ? 'full' : 'ok',
    // 扩容动作去商店，但用量数字只留个人中心，不在商店面显示
    upgradeGoTo: overBytes > 0 && input.tier !== 'advanced' ? 'shop' : null,
    upgradeShowsUsage: false, status: 'intent_only_not_executed',
    charge: 0, price: null, sellable: 0 };
}
module.exports = { STORAGE_SURFACE, FORBIDDEN_SURFACES, BREAKDOWN_KINDS,
  validatePersonalCenterPolicy, checkStorageDisplay };
