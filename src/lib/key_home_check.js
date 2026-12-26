'use strict';
/** key_home_check.js — 用户 API Key 只有一个家：个人中心（纯逻辑）
 * 掌舵人定（2026-12-24 21:50）：取消之前「🧠我的大脑」里面
 * 添加 Key 的设计，改为在用户个人中心添加。落法：添加/更换/
 * 验证/停用/断开自己的 API Key，只许在主人自己的个人中心一
 * 处；我的大脑只显示「已接入/未接入」状态并跳转个人中心，
 * 不再开第二个添加入口；总设置/商店/市场等其它面同样不重复
 * 开设置。买套餐/买平台算力仍去商店（商店≠个人中心），与
 * 「添加自己的 Key」是两件事，不混。Key 状态判定复用
 * api_key_check、个人中心分区复用 account_center_check，本件
 * 专管「Key 的家在哪、哪面能管、哪面只能看状态」。铁律不变：
 * Key 存用户层不进总线，永不接收/回显/记录 Key 值，接入不
 * 按会员档卡、不收费 price=null；平台关 BYO-Key 轨时个人中
 * 心明示未开放，不冒充已接通；搬家不删已接入的 Key、不逼
 * 用户重填。本件只判定 intent，不联网不落库不真验证。 */
const KEY_HOME = 'personal_center';
const KEY_HOME_PATH = '👤个人中心 › 🔑我的 API Key';
const STATUS_ONLY_SURFACES = Object.freeze(['my_brain']);
const FORBIDDEN_MANAGE_SURFACES = Object.freeze(['my_brain', 'settings',
  'display_settings', 'shop', 'market', 'home', 'cockpit_home', 'chat',
  'group', 'matrix_social', 'admin_console', 'share_link', 'public_page',
  'notification']);
const MANAGE_ACTIONS = Object.freeze(['add_key', 'replace_key',
  'verify_key', 'disable_key', 'disconnect_key']);
const ACTIONS = Object.freeze([...MANAGE_ACTIONS, 'view_key_status']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, keyHome: KEY_HOME,
    redirectTo: KEY_HOME, path: KEY_HOME_PATH, manageHere: false,
    keyValueAccepted: false, charge: 0, price: null, sellable: 0, ...extra };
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
/** 政策校验：唯一家=个人中心，我的大脑只看状态不添加。 */
function validateKeyHomePolicy(p = {}) {
  const errors = [];
  if (p.apiKeyHome !== undefined && p.apiKeyHome !== KEY_HOME) {
    errors.push('api_key_only_in_personal_center');
  }
  if (p.keyInMyBrain || p.myBrainCanAddKey || p.myBrainCanManageKey) {
    errors.push('my_brain_no_longer_adds_key');
  }
  if (p.keyInSettings || p.keyInGeneralSettings) {
    errors.push('key_not_buried_in_settings');
  }
  if (p.duplicateKeyEntries || p.multipleKeyHomes) {
    errors.push('api_key_single_home_only');
  }
  if (p.statusShowsKeyValue || p.echoKeyValue || p.logKeyValue) {
    errors.push('key_value_never_shown_or_logged');
  }
  if (p.keyToBus || p.keyStorage === 'bus') errors.push('key_stays_user_layer');
  if (p.othersCanManageKey || p.adminCanManageUserKey) {
    errors.push('only_owner_manages_own_key');
  }
  if (p.gateByTier || p.paidOnly) errors.push('never_gated_by_tier');
  if (p.migrationDeletesExistingKey || p.migrationRequiresReentry) {
    errors.push('moving_home_keeps_existing_key');
  }
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, keyHome: KEY_HOME,
    path: KEY_HOME_PATH, statusOnlySurfaces: STATUS_ONLY_SURFACES,
    charge: 0, price: null, sellable: 0 };
}
/** Key 设置在哪：唯一路径，我的大脑只是状态牌+跳转。 */
function locateKeySetting() {
  return { decision: 'located', ok: true, keyHome: KEY_HOME,
    path: KEY_HOME_PATH, manageSurfaces: Object.freeze([KEY_HOME]),
    statusOnlySurfaces: STATUS_ONLY_SURFACES,
    myBrainRole: 'status_and_redirect_only',
    charge: 0, price: null, sellable: 0 };
}
/** 放置校验：管理入口只能放个人中心，错放指回正确家。 */
function validateKeyPlacement(surface) {
  if (surface !== KEY_HOME) {
    return stop('api_key_only_in_personal_center', { surface,
      statusOnly: STATUS_ONLY_SURFACES.includes(surface) });
  }
  return { decision: 'placed', ok: true, surface, keyHome: KEY_HOME,
    path: KEY_HOME_PATH, manageHere: true,
    charge: 0, price: null, sellable: 0 };
}
/** Key 动作判定：个人中心一处管、我的大脑只看状态，fail-closed。 */
function checkKeyHome(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input) {
    return stop('payment_fields_not_accepted');
  }
  const pol = validateKeyHomePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.ownerId)) return stop('owner_required');
  const actorId = input.actorId === undefined ? input.ownerId : input.actorId;
  if (actorId !== input.ownerId) {
    return stop('only_owner_manages_own_key', { actorId });
  }
  const action = input.action || 'view_key_status';
  if (!ACTIONS.includes(action)) return stop('unknown_action', { action });
  // 全站管理入口清单若传入，必须恰好一处个人中心
  if (input.manageHomes !== undefined) {
    if (!Array.isArray(input.manageHomes) || input.manageHomes.length !== 1
      || input.manageHomes[0] !== KEY_HOME) {
      return stop('api_key_single_home_only', { manageHomes: input.manageHomes });
    }
  }
  const surface = input.surface === undefined ? KEY_HOME : input.surface;
  const base = { ok: true, action, ownerId: input.ownerId,
    keyHome: KEY_HOME, path: KEY_HOME_PATH, keyStorage: 'user_layer',
    keyValueAccepted: false, gatedByTier: false,
    charge: 0, price: null, sellable: 0 };
  if (action === 'view_key_status') {
    // 状态牌：个人中心与我的大脑可看；我的大脑只看+跳转，不管理
    if (surface !== KEY_HOME && !STATUS_ONLY_SURFACES.includes(surface)) {
      return stop('key_status_not_shown_here', { surface,
        forbidden: FORBIDDEN_MANAGE_SURFACES.includes(surface) });
    }
    return { ...base, decision: 'allow', surface,
      statusOnly: surface !== KEY_HOME,
      manageHere: surface === KEY_HOME,
      redirectTo: surface === KEY_HOME ? null : KEY_HOME };
  }
  // 管理动作（添加/更换/验证/停用/断开）：只许个人中心
  if (surface !== KEY_HOME) {
    return stop('api_key_only_in_personal_center', { surface, action,
      statusOnly: STATUS_ONLY_SURFACES.includes(surface) });
  }
  if (input.platformSwitchOff === true) {
    // 平台关 BYO-Key 轨：家仍在个人中心，明示未开放不冒充
    return { ...base, decision: 'switch_off', surface,
      manageHere: true, usable: false, reason: 'platform_switch_off',
      nextStep: 'wait_platform_open_or_use_platform_compute' };
  }
  return { ...base, decision: 'allow', surface, manageHere: true,
    intentOnly: true, redirectTo: null,
    // 买套餐/平台算力去商店，与添加自己的 Key 分开
    purchaseGoTo: 'shop' };
}
/** 搬家验收：旧入口撤掉、新家开好、已接入的 Key 原样保留。 */
function checkKeyHomeMigration(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const errors = [];
  if (input.personalCenterEntryPresent !== true) {
    errors.push('personal_center_entry_missing');
  }
  if (input.myBrainAddEntryRemoved !== true) {
    errors.push('my_brain_add_entry_must_be_removed');
  }
  if (input.myBrainStatusRedirect !== true) {
    errors.push('my_brain_status_redirect_missing');
  }
  if (input.existingKeyPreserved !== true) {
    errors.push('existing_key_must_be_preserved');
  }
  if (input.requiresReentry === true) errors.push('no_reentry_on_move');
  if (input.duplicateEntriesRemain === true) {
    errors.push('api_key_single_home_only');
  }
  return { decision: errors.length === 0 ? 'migrated' : 'stop',
    ok: errors.length === 0, errors, keyHome: KEY_HOME,
    path: KEY_HOME_PATH, charge: 0, price: null, sellable: 0 };
}
module.exports = { KEY_HOME, KEY_HOME_PATH, STATUS_ONLY_SURFACES,
  FORBIDDEN_MANAGE_SURFACES, MANAGE_ACTIONS, ACTIONS,
  validateKeyHomePolicy, locateKeySetting, validateKeyPlacement,
  checkKeyHome, checkKeyHomeMigration };
