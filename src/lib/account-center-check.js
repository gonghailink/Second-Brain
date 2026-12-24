'use strict';
/** account_center_check.js — 用户个人中心校验（纯逻辑）
 * 掌舵人定（2026-12-24 21:47）：用户有个人中心页面，储存
 * 空间只在个人中心显示、只有用户自己知道；里面可以修改
 * 账号密码和关联的平台账号。落法：个人中心一处管自己的事
 * ——储存空间/套餐/称呼/改密码/关联平台账号；市场商店做
 * 生意不混个人东西。API Key 设置只有一个家（我的大脑或
 * 个人中心二选一，落点待掌舵人拍板），不许两处重复设置。
 * 本件只判定 intent：不真改密码、不真关联、永不接收密码/
 * Key 值。price=null、sellable=0。 */
const CENTER = 'personal_center';
const SECTIONS = Object.freeze(['storage', 'membership', 'address',
  'change_password', 'linked_accounts', 'api_key']);
const PROVIDERS = Object.freeze(['google', 'github', 'apple',
  'microsoft', 'facebook']);
const API_KEY_HOMES = Object.freeze(['my_brain', 'personal_center']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'newPassword', 'currentPassword',
  'authorization', 'bearer', 'accessToken', 'refreshToken'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, surface: null,
    charge: 0, price: null, sellable: 0, ...extra };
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
function validateAccountCenterPolicy(p = {}) {
  const errors = [];
  if (p.storageOutsideCenter) errors.push('storage_only_in_personal_center');
  if (p.othersCanViewCenter) errors.push('only_owner_views_own_center');
  if (p.adminCanViewCenter) errors.push('admin_cannot_view_user_center');
  if (p.passwordChangeWithoutReauth) errors.push('password_change_requires_reauth');
  if (p.linkWithoutOwnershipProof) errors.push('link_requires_ownership_proof');
  if (p.unlinkLastLoginMethod) errors.push('cannot_unlink_last_login_method');
  if (p.apiKeyInBothPlaces) errors.push('api_key_single_home_only');
  if (p.apiKeyHome !== undefined && !API_KEY_HOMES.includes(p.apiKeyHome)) {
    errors.push('api_key_home_invalid');
  }
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, surface: CENTER,
    sections: SECTIONS, charge: 0, price: null, sellable: 0 };
}
/** 个人中心动作判定：主人本人 × 个人中心一处，fail-closed。 */
function checkAccountCenter(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input) {
    return stop('payment_fields_not_accepted');
  }
  const pol = validateAccountCenterPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.ownerId)) return stop('owner_required');
  const actorId = input.actorId === undefined ? input.ownerId : input.actorId;
  if (actorId !== input.ownerId) {
    return stop('only_owner_manages_own_center', { actorId });
  }
  const surface = input.surface === undefined ? CENTER : input.surface;
  if (surface !== CENTER) {
    return stop('account_actions_only_in_personal_center', { surface });
  }
  const action = input.action || 'view_center';
  const base = { decision: 'allow', ok: true, surface: CENTER,
    ownerId: input.ownerId, charge: 0, price: null, sellable: 0 };
  if (action === 'view_center') {
    return { ...base, action, sections: SECTIONS,
      storageVisibleOnlyHere: true };
  }
  if (action === 'change_password') {
    // 只判定能不能进改密码流程：须近期重新验证身份，
    // 新密码走安全录入，本件永不接收密码值
    if (input.reauthenticated !== true) {
      return stop('password_change_requires_reauth');
    }
    if (input.secureEntry !== true) {
      return stop('password_via_secure_entry_only');
    }
    return { ...base, action, intentOnly: true,
      sessionsRevokedAfterChange: true };
  }
  if (action === 'link_account') {
    if (!PROVIDERS.includes(input.provider)) {
      return stop('provider_not_supported', { provider: input.provider });
    }
    if (input.ownershipVerified !== true) {
      return stop('link_requires_ownership_proof', { provider: input.provider });
    }
    if (input.linkedToOtherUser === true) {
      return stop('provider_account_linked_to_other_user',
        { provider: input.provider });
    }
    const linked = Array.isArray(input.linkedProviders)
      ? input.linkedProviders : [];
    if (linked.includes(input.provider)) {
      return { ...base, action, provider: input.provider,
        alreadyLinked: true, idempotent: true };
    }
    return { ...base, action, provider: input.provider, intentOnly: true };
  }
  if (action === 'unlink_account') {
    if (!PROVIDERS.includes(input.provider)) {
      return stop('provider_not_supported', { provider: input.provider });
    }
    const linked = Array.isArray(input.linkedProviders)
      ? input.linkedProviders : [];
    if (!linked.includes(input.provider)) {
      return stop('provider_not_linked', { provider: input.provider });
    }
    // 解绑后至少留一种登录方式：密码或其它关联账号
    const remaining = linked.filter((p) => p !== input.provider).length
      + (input.hasPassword === true ? 1 : 0);
    if (remaining < 1) return stop('cannot_unlink_last_login_method',
      { provider: input.provider });
    return { ...base, action, provider: input.provider, intentOnly: true,
      remainingLoginMethods: remaining };
  }
  if (action === 'manage_api_key') {
    // API Key 只有一个设置家；不在当前面就指路过去，不重复开设置
    const home = (input.policy && input.policy.apiKeyHome) || 'my_brain';
    if (!API_KEY_HOMES.includes(home)) return stop('api_key_home_invalid');
    if (home !== CENTER) {
      return { ...base, action, apiKeyHome: home,
        redirectTo: home, duplicateSetting: false };
    }
    return { ...base, action, apiKeyHome: home, intentOnly: true,
      keyValueAccepted: false };
  }
  return stop('unknown_action', { action });
}
module.exports = { CENTER, SECTIONS, PROVIDERS, API_KEY_HOMES,
  validateAccountCenterPolicy, checkAccountCenter };
