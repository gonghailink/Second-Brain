'use strict';
/** share_link_check.js — 站外分享链接校验（纯逻辑）
 * 掌舵人定（2026-12-24 21:40–21:41）：用户有分享功能链接
 * 可以分享到站外的其它网站；用户把商品分享出去，给我们
 * 带来流量。落法：商品/广告/公开页可生成分享链接发到站外，
 * 点开看主人公开内容、顺便认识大脑可注册（双赢）；分享什么
 * 公开多少主人自己定，私密永不外泄；内容仍存主人自己空间，
 * 平台只提供系统功能不替写不替卖；链接随时可撤销、到期
 * 自动失效，目标冻结/隐藏时链接同步不可见不泄内容。
 * 与邻件分工：share_check 管知识范围分享（群/好友/AI伙伴），
 * 本件专管站外公开链接（引流面）；market_shop_check 管开店
 * 资格，user_storage_check 管内容存放。商店=买会员，市场=
 * 虚拟世界购物/开店/广告，分享本身免费。price=null、
 * sellable=0、commission=0.10默认可配置（卖出抽成10%开发者90%，没卖不收），不联网
 * 不落库不真生成链接。 */
const TARGET_KINDS = Object.freeze(['shop_listing', 'ad', 'public_page']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer', 'linkToken'];
const PRIVATE_FIELDS = ['privateKnowledge', 'private_knowledge', 'apiKey',
  'storagePath', 'ownerEmail', 'ownerPhone', 'balance', 'paymentInfo'];
const HARD_EXPIRY_DAYS = 365;
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, commission: 0.1, usable: false, linkCreated: false,
    contentVisible: false, ...extra };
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
function validateShareLinkPolicy(p = {}) {
  const errors = [];
  if (p.privateShareable) errors.push('private_never_shared');
  if (p.irrevocable) errors.push('share_link_must_be_revocable');
  if (p.platformDecidesScope) errors.push('owner_decides_share_scope');
  if (p.platformAuthorsContent) errors.push('platform_provides_function_only');
  if (p.forcedRegistrationToView) errors.push('view_without_account_register_optional');
  if (p.shareTransfersOwnership) errors.push('share_never_transfers_ownership');
  if (p.credentialInLink) errors.push('credentials_never_in_link');
  if (p.chargeForShare) errors.push('share_must_be_free');
  if (p.adminCanShareOthers) errors.push('admin_never_shares_others');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.commission !== undefined && !(typeof p.commission === 'number' && p.commission >= 0 && p.commission < 1)) errors.push('commission_rate_invalid_default_0_10_configurable');
  return { ok: errors.length === 0, errors, charge: 0, price: null,
    sellable: 0, commission: 0.1 };
}
/** 生成站外分享链接判定：主人亲定范围 × 目标公开 × 内容在主人空间。 */
function checkShareLinkCreate(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input) {
    return stop('payment_fields_not_accepted');
  }
  const pol = validateShareLinkPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.ownerId) || !isId(input.requestId) || !isId(input.targetId)) {
    return stop('invalid_id');
  }
  const actorId = input.actorId === undefined ? input.ownerId : input.actorId;
  if (actorId !== input.ownerId) return stop('owner_shares_own_content_only');
  if (!TARGET_KINDS.includes(input.targetKind)) return stop('unknown_target_kind');
  if (input.targetVisibility === 'private') return stop('private_never_shared');
  if (input.targetVisibility !== 'public') return stop('target_not_public');
  // 目标冻结/隐藏/下架（到期自动收回等）时链接不得泄内容
  const state = input.targetState === undefined ? 'active' : input.targetState;
  if (state !== 'active') return stop('target_not_active', { targetState: state });
  // 内容存主人自己空间，链接只是入口不搬内容
  const dest = input.contentStoredIn === undefined ? 'user_space' : input.contentStoredIn;
  if (dest !== 'user_space') return stop('content_in_user_space_only', { destination: dest });
  if (input.spaceOwnerId !== undefined && input.spaceOwnerId !== input.ownerId) {
    return stop('content_in_own_space_only');
  }
  // 公开字段主人定：只能在主人划定的公开集内，私密字段永不入链
  const allowed = input.publicFields;
  const requested = input.shareFields === undefined ? allowed : input.shareFields;
  if (!Array.isArray(allowed) || allowed.length === 0) return stop('public_fields_required');
  if (!Array.isArray(requested) || requested.length === 0) return stop('share_fields_required');
  for (const f of requested) {
    if (PRIVATE_FIELDS.includes(f)) return stop('private_field_never_shared', { field: f });
    if (!allowed.includes(f)) return stop('field_outside_owner_public_scope', { field: f });
  }
  // 到期可选：null=撤销前有效；给了就须在硬上限内
  const expiryDays = input.expiryDays === undefined ? null : input.expiryDays;
  if (expiryDays !== null &&
      (!Number.isInteger(expiryDays) || expiryDays < 1 || expiryDays > HARD_EXPIRY_DAYS)) {
    return stop('expiry_out_of_bounds');
  }
  if (!Array.isArray(input.history)) return stop('history_unknown_refused');
  for (const h of input.history) {
    if (!h || !isId(h.requestId)) return stop('bad_history');
  }
  const dup = input.history.find(h => h.requestId === input.requestId && h.status === 'active');
  if (dup) {
    return { decision: 'already_shared', ok: true, duplicate: true,
      charge: 0, price: null, sellable: 0, commission: 0.1, revocable: true,
      idempotencyKey: `share-link:${input.ownerId}:${input.requestId}` };
  }
  return { decision: 'allow', ok: true, usable: true, action: 'create_share_link',
    ownerId: input.ownerId, targetKind: input.targetKind, targetId: input.targetId,
    shareFields: [...requested], expiryDays, revocable: true,
    destination: 'external_web', contentStoredIn: 'user_space',
    viewWithoutAccount: true, registerOptional: true,
    trafficAttribution: 'owner_shop', platformRole: 'system_function_only',
    ownershipTransferred: false, privateLeaked: false,
    status: 'intent_only_not_executed',
    idempotencyKey: `share-link:${input.ownerId}:${input.requestId}`,
    charge: 0, price: null, sellable: 0, commission: 0.1 };
}
/** 站外点开链接判定：只见主人公开集，撤销/到期/目标隐藏即不可见。 */
function checkShareLinkView(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.linkId) || !isId(input.ownerId)) return stop('invalid_id');
  if (input.linkStatus === 'revoked') return stop('link_revoked');
  if (input.linkStatus === 'expired') return stop('link_expired');
  if (input.linkStatus !== 'active') return stop('link_not_active');
  if (input.targetVisibility !== 'public') return stop('private_never_shared');
  const state = input.targetState === undefined ? 'active' : input.targetState;
  if (state !== 'active') return stop('target_not_active', { targetState: state });
  const fields = input.shareFields;
  if (!Array.isArray(fields) || fields.length === 0) return stop('share_fields_required');
  for (const f of fields) {
    if (PRIVATE_FIELDS.includes(f)) return stop('private_field_never_shared', { field: f });
  }
  return { decision: 'allow', ok: true, usable: true, action: 'view_shared',
    ownerId: input.ownerId, visibleFields: [...fields], contentVisible: true,
    viewWithoutAccount: true, registerOptional: true,
    funnel: 'discover_brain_may_register', privateLeaked: false,
    charge: 0, price: null, sellable: 0, commission: 0.1 };
}
/** 撤销判定：主人随时可撤销，撤销后立即不可见；他人/平台不得代撤。 */
function checkShareLinkRevoke(input = {}) {
  if (!isId(input.ownerId) || !isId(input.linkId)) return stop('invalid_id');
  const actorId = input.actorId === undefined ? input.ownerId : input.actorId;
  if (actorId !== input.ownerId) return stop('owner_manages_own_link');
  if (input.linkStatus === 'revoked') {
    return { decision: 'already_revoked', ok: true, duplicate: true,
      contentVisible: false, charge: 0, price: null, sellable: 0, commission: 0.1 };
  }
  return { decision: 'allow', ok: true, usable: true, action: 'revoke_share_link',
    ownerId: input.ownerId, linkId: input.linkId, contentVisible: false,
    effectiveImmediately: true, contentDeleted: false,
    status: 'intent_only_not_executed',
    charge: 0, price: null, sellable: 0, commission: 0.1 };
}
module.exports = { TARGET_KINDS, validateShareLinkPolicy,
  checkShareLinkCreate, checkShareLinkView, checkShareLinkRevoke };
