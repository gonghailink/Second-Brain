'use strict';
/** ad_receive_check.js — 用户接收产品广告开关校验（纯逻辑）
 * 分工：promo_slot_check 管卖家推广产品位怎样投，share_link_check
 * 管站外分享链接怎样生成/撤销；本件专管接收方用户自己
 * 「要不要在站内看到开发者产品推广」的开关。
 * 掌舵人定（2026-12-24 22:15-22:20）：开店照常、用户开通
 * 店铺发布开发产品，广告位让用户接触最新开发者产品信息；
 * 设一个用户可打开/关闭的开关决定接不接受产品广告；
 * 用户广告分站内与站外，站外的是分享功能。落法（掌舵人
 * 2026-12-24 22:28 纠正，取代 22:20 旧落法）：开关唯一家
 * =用户个人中心（与储存/API Key/密码/关联账号同处，用户
 * 自己的偏好自己管），开发者市场功能内设置不再放完整开关；
 * 市场只在主界面上方推广位旁留「× 不想看」顺手关——那是
 * 同一开关的快捷入口、只能关不能开、不算第二家，免得非
 * 开发者用户不知道去哪关；想再打开回个人中心。默认开，用户自管、随时可关可开、不按会员档卡、
 * 不收费；关后站内推广不展示，但自然产品浏览/搜索/类目
 * 照常，关广告不等于关市场；站外分享链接不受此开关管
 * （自己分享出去、别人点链接进来，都不因接收开关被拦）；
 * 平台/管理员/卖家不能替用户打开或覆盖用户的关闭，升级/
 * 续费/重新登录也不自动重开；站内推广展示必须明标
 * 「推广」，付费不买自然排名。判定只到 intent，不落库
 * 不真展示，price=null、commission=0.10（卖出抽成默认、可配置明示；广告费取消、charge=0，没卖不收）。 */
const { COMMISSION, isValidCommissionRate } = require('./market_logic.js');
const SWITCH_HOME = 'personal_center';
const SWITCH_HOME_PATH = '👤个人中心 › 📣接收产品广告';
const QUICK_CLOSE_SURFACE = 'dev_market_promo_top';
const QUICK_CLOSE_LABEL = '× 不想看';
const DEFAULT_RECEIVE_ADS = true;
const FORBIDDEN_SURFACES = Object.freeze(['dev_market',
  'dev_market_settings', 'settings',
  'display_settings', 'shop', 'my_brain', 'home', 'cockpit_home',
  'chat', 'group', 'matrix_social', 'admin_console', 'share_link',
  'public_page', 'notification']);
const ACTIONS = Object.freeze(['turn_on', 'turn_off', 'view_setting']);
const CHANNELS = Object.freeze(['in_app_promo', 'organic_listing',
  'external_share_link']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, switchHome: SWITCH_HOME,
    redirectTo: SWITCH_HOME, path: SWITCH_HOME_PATH, manageHere: false,
    platformCanTurnOn: false, charge: 0, price: null,
    commission: COMMISSION, sellable: 0, ...extra };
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
function rejectSensitive(input) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input || 'price' in input) {
    return stop('payment_fields_not_accepted');
  }
  return null;
}
/** 政策校验：唯一家、默认开、用户自管、关不误伤自然与分享。 */
function validateAdReceivePolicy(p = {}) {
  const errors = [];
  if (p.adReceiveHome !== undefined && p.adReceiveHome !== SWITCH_HOME) {
    errors.push('ad_receive_only_in_personal_center');
  }
  if (p.switchInDevMarketSettings || p.devMarketCanToggleAds) {
    errors.push('not_duplicated_in_dev_market_settings');
  }
  if (p.quickCloseCanTurnOn || p.quickCloseIsSecondHome ||
      p.noQuickCloseOnPromo) {
    errors.push('quick_close_only_turn_off_not_second_home');
  }
  if (p.duplicateSwitchEntries || p.multipleSwitchHomes) {
    errors.push('ad_receive_single_home_only');
  }
  if (p.defaultReceiveAds !== undefined &&
      p.defaultReceiveAds !== DEFAULT_RECEIVE_ADS) {
    errors.push('default_receive_ads_on');
  }
  if (p.platformCanTurnOn || p.adminCanTurnOnForUser ||
      p.sellerCanOverrideReceiver || p.autoReenableOnUpgrade ||
      p.autoReenableOnRenewal || p.autoReenableOnLogin) {
    errors.push('platform_never_turns_on_for_user');
  }
  if (p.offHidesOrganic || p.offBlocksMarket) {
    errors.push('off_hides_promo_only_organic_stays');
  }
  if (p.offBlocksExternalShare || p.switchGovernsShareLink) {
    errors.push('external_share_not_governed_by_switch');
  }
  if (p.unlabeledPromo) errors.push('promo_must_be_labeled_sponsored');
  if (p.paidOrganicRanking) {
    errors.push('paid_promo_never_buys_organic_ranking');
  }
  if (p.gateByTier || p.paidToTurnOff) errors.push('never_gated_or_charged');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  return { ok: errors.length === 0, errors, switchHome: SWITCH_HOME,
    path: SWITCH_HOME_PATH, defaultReceiveAds: DEFAULT_RECEIVE_ADS,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 开关在哪：唯一家个人中心；市场推广位旁 × 只是顺手关快捷。 */
function locateAdReceiveSetting() {
  return { decision: 'located', ok: true, switchHome: SWITCH_HOME,
    path: SWITCH_HOME_PATH, manageSurfaces: Object.freeze([SWITCH_HOME]),
    quickCloseSurface: QUICK_CLOSE_SURFACE,
    quickCloseLabel: QUICK_CLOSE_LABEL, quickCloseAction: 'turn_off',
    quickCloseIsSecondHome: false,
    defaultReceiveAds: DEFAULT_RECEIVE_ADS, userManaged: true,
    platformCanTurnOn: false,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 放置校验：完整开关只放个人中心；市场上方只许 × 快捷关。 */
function validateAdReceivePlacement(surface) {
  if (surface === QUICK_CLOSE_SURFACE) {
    return { decision: 'shortcut_only', ok: true, surface,
      switchHome: SWITCH_HOME, path: SWITCH_HOME_PATH,
      manageHere: false, quickClose: true,
      quickCloseLabel: QUICK_CLOSE_LABEL, quickCloseAction: 'turn_off',
      isSecondHome: false,
      charge: 0, price: null, commission: COMMISSION, sellable: 0 };
  }
  if (surface !== SWITCH_HOME) {
    return stop('ad_receive_only_in_personal_center', { surface });
  }
  return { decision: 'placed', ok: true, surface, switchHome: SWITCH_HOME,
    path: SWITCH_HOME_PATH, manageHere: true,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 状态解析：没设过默认开；用户明确关了就一直关，不被默认覆盖。 */
function resolveAdReceiveState(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validateAdReceivePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.platformOverride !== undefined) {
    return stop('platform_never_turns_on_for_user');
  }
  if (input.receiveAds === undefined) {
    return { decision: 'resolved', ok: true, receiveAds: true,
      source: 'default_on', userSet: false, switchHome: SWITCH_HOME,
      path: SWITCH_HOME_PATH, platformCanTurnOn: false,
      charge: 0, price: null, commission: COMMISSION, sellable: 0 };
  }
  if (typeof input.receiveAds !== 'boolean') {
    return stop('receive_ads_must_be_boolean');
  }
  return { decision: 'resolved', ok: true, receiveAds: input.receiveAds,
    source: 'explicit_user_choice', userSet: true,
    switchHome: SWITCH_HOME, path: SWITCH_HOME_PATH,
    platformCanTurnOn: false,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 开关动作判定：完整开关在个人中心管；市场 × 只能顺手关。 */
function checkAdReceiveToggle(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validateAdReceivePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.ownerId)) return stop('owner_required');
  const actorId = input.actorId === undefined ? input.ownerId : input.actorId;
  if (actorId !== input.ownerId) {
    // 平台/管理员/卖家都不能替用户拨这个开关，尤其不能替他打开
    return stop('only_user_manages_own_ad_receive', { actorId });
  }
  const action = input.action || 'view_setting';
  if (!ACTIONS.includes(action)) return stop('unknown_action', { action });
  if (input.manageHomes !== undefined) {
    if (!Array.isArray(input.manageHomes) || input.manageHomes.length !== 1 ||
        input.manageHomes[0] !== SWITCH_HOME) {
      return stop('ad_receive_single_home_only',
        { manageHomes: input.manageHomes });
    }
  }
  const surface = input.surface === undefined ? SWITCH_HOME : input.surface;
  const viaQuickClose = surface === QUICK_CLOSE_SURFACE;
  if (viaQuickClose && action !== 'turn_off') {
    // × 只是顺手关：想再打开/查看完整设置，回个人中心
    return stop('quick_close_only_turn_off_manage_in_personal_center',
      { surface, action, quickCloseLabel: QUICK_CLOSE_LABEL });
  }
  if (!viaQuickClose && surface !== SWITCH_HOME) {
    return stop('ad_receive_only_in_personal_center',
      { surface, action });
  }
  const cur = resolveAdReceiveState({ receiveAds: input.receiveAds });
  if (!cur.ok) return cur;
  const next = action === 'turn_on' ? true
    : action === 'turn_off' ? false : cur.receiveAds;
  return { decision: 'allow', ok: true, action, ownerId: input.ownerId,
    surface, switchHome: SWITCH_HOME, path: SWITCH_HOME_PATH,
    manageHere: !viaQuickClose, viaQuickClose,
    sameSwitch: true, isSecondHome: false, receiveAds: next, previousReceiveAds: cur.receiveAds,
    idempotent: next === cur.receiveAds, userManaged: true,
    platformCanTurnOn: false, gatedByTier: false,
    // 接收开关只管自己站内看不看推广：不影响自己开店/投放/分享
    affectsOwnShop: false, affectsOwnPromo: false,
    affectsExternalShare: false, intentOnly: true,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 展示判定：站内推广看开关，自然产品照常，站外分享不受管。 */
function checkAdDisplay(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validateAdReceivePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!CHANNELS.includes(input.channel)) {
    return stop('unknown_channel', { channel: input.channel || null,
      allowed: CHANNELS.slice() });
  }
  const cur = resolveAdReceiveState({ receiveAds: input.receiveAds });
  if (!cur.ok) return cur;
  const base = { ok: true, channel: input.channel,
    receiveAds: cur.receiveAds, switchHome: SWITCH_HOME,
    path: SWITCH_HOME_PATH, organicRankingAffected: false,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
  if (input.channel === 'external_share_link') {
    // 站外是分享功能：生成/点开都不受接收开关管，关了也照常
    return { ...base, decision: 'allow', show: true,
      governedBySwitch: false, sponsored: false };
  }
  if (input.channel === 'organic_listing') {
    // 自然产品不是广告：关推广后浏览/搜索/类目照常
    return { ...base, decision: 'allow', show: true,
      governedBySwitch: false, sponsored: false };
  }
  // 站内推广：先看用户开关，再看明标，缺一不展示
  if (!cur.receiveAds) {
    return { ...base, decision: 'hide', show: false,
      governedBySwitch: true, sponsored: true,
      reason: 'user_turned_off_product_ads', organicUnaffected: true };
  }
  if (input.sponsoredLabel !== true) {
    return stop('promo_must_be_labeled_sponsored',
      { channel: input.channel, show: false });
  }
  return { ...base, decision: 'allow', show: true,
    governedBySwitch: true, sponsored: true, sponsoredLabel: true,
    quickClose: { surface: QUICK_CLOSE_SURFACE,
      label: QUICK_CLOSE_LABEL, action: 'turn_off',
      isSecondHome: false } };
}
module.exports = { SWITCH_HOME, SWITCH_HOME_PATH, QUICK_CLOSE_SURFACE,
  QUICK_CLOSE_LABEL, DEFAULT_RECEIVE_ADS,
  FORBIDDEN_SURFACES, ACTIONS, CHANNELS, validateAdReceivePolicy,
  locateAdReceiveSetting, validateAdReceivePlacement,
  resolveAdReceiveState, checkAdReceiveToggle, checkAdDisplay };
