'use strict';
/** ad_placement_check.js — 开发者广告展示位置校验（纯逻辑）
 * 分工：promo_slot_check 管卖家推广位怎样投/排期/冻结，
 * ad_receive_check 管接收方用户要不要看站内推广的开关，
 * share_link_check 管站外分享链接；本件专管「开发者广告
 * 允许出现在哪」这一件事。
 * 掌舵人定（2026-12-24 22:15-22:22）：开店照常、用户开通
 * 店铺发布开发产品，广告让用户接触最新开发者产品信息；
 * 用户可开关决定接不接受；站外的是分享功能。补定：用户
 * 打的广告只在开发者市场主界面的上方，不能让开发者的
 * 广告影响到我们的用户。落法：站内开发者广告唯一位置=
 * 开发者市场主界面上方推广位，一个位置、别无分店；
 * 驾驶舱/聊天/群聊/个人中心/商店/我的大脑/设置/通知等
 * 任何其它界面展示一律拒绝（未知界面同样 fail-closed，
 * 不在白名单即拒，不靠黑名单枚举漏网）；市场内其它位置
 * （类目中部、产品流里插、底部、弹窗、悬浮）同样不是
 * 主界面上方，一律拒绝——广告不进产品流、不打断用户。
 * 接收开关关则连主界面上方也不展示，自然产品照常；
 * 展示必须明标「推广」，付费不买自然排名；站外分享
 * 链接不受位置与接收开关限制（分享出去、别人点进来
 * 都照常），但把分享内容嵌回驾驶舱等站内界面展示，
 * 那就成了站内广告，仍按站内规矩拒绝。判定只到
 * intent，不真展示不落库，price=null、commission=0.10（卖出抽成默认、可配置明示；广告费取消、charge=0，没卖不收）。 */
const { COMMISSION, isValidCommissionRate } = require('./market_logic.js');
const ALLOWED_SURFACE = 'dev_market';
const ALLOWED_PLACEMENT = 'dev_market_main_top';
const ALLOWED_PLACEMENT_PATH = '🏪开发者市场 › 主界面上方推广位';
const FORBIDDEN_SURFACES = Object.freeze(['cockpit', 'cockpit_home',
  'home', 'chat', 'group', 'matrix_social', 'personal_center',
  'shop', 'my_brain', 'settings', 'display_settings',
  'notification', 'admin_console', 'public_page']);
const CHANNELS = Object.freeze(['in_app_promo', 'organic_listing',
  'external_share_link']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, show: false,
    allowedSurface: ALLOWED_SURFACE,
    allowedPlacement: ALLOWED_PLACEMENT,
    path: ALLOWED_PLACEMENT_PATH, redirectTo: ALLOWED_SURFACE,
    charge: 0, price: null, commission: COMMISSION, sellable: 0,
    ...extra };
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
/** 政策校验：唯一位置、不扰用户、开关关不展示、分享不受限。 */
function validateAdPlacementPolicy(p = {}) {
  const errors = [];
  if (p.adPlacement !== undefined && p.adPlacement !== ALLOWED_PLACEMENT) {
    errors.push('ads_only_dev_market_main_top');
  }
  if (p.adsOutsideDevMarket || p.adsInCockpit || p.adsInChat ||
      p.adsInPersonalCenter || p.adsInShop || p.adsInMyBrain ||
      p.adsInNotification || p.adsInSettings) {
    errors.push('ads_never_outside_dev_market');
  }
  if (p.adsInProductFeed || p.adsPopup || p.adsFloating ||
      p.multipleAdPlacements) {
    errors.push('single_placement_main_top_only');
  }
  if (p.switchOffStillShows) {
    errors.push('receive_switch_off_hides_even_main_top');
  }
  if (p.placementGovernsExternalShare || p.switchBlocksExternalShare) {
    errors.push('external_share_not_governed');
  }
  if (p.unlabeledPromo) errors.push('promo_must_be_labeled_sponsored');
  if (p.paidOrganicRanking) {
    errors.push('paid_promo_never_buys_organic_ranking');
  }
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  return { ok: errors.length === 0, errors,
    allowedSurface: ALLOWED_SURFACE,
    allowedPlacement: ALLOWED_PLACEMENT,
    path: ALLOWED_PLACEMENT_PATH,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 广告在哪：唯一位置，驾驶舱等处永不出现。 */
function locateAdPlacement() {
  return { decision: 'located', ok: true,
    allowedSurface: ALLOWED_SURFACE,
    allowedPlacement: ALLOWED_PLACEMENT,
    placements: Object.freeze([ALLOWED_PLACEMENT]),
    path: ALLOWED_PLACEMENT_PATH,
    forbiddenSurfaces: FORBIDDEN_SURFACES,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 位置集合校验：只能恰好一个主界面上方，多一个少一个都拒。 */
function validateAdPlacementSet(placements) {
  if (!Array.isArray(placements) || placements.length !== 1 ||
      placements[0] !== ALLOWED_PLACEMENT) {
    return stop('single_placement_main_top_only',
      { placements: placements === undefined ? null : placements });
  }
  return { decision: 'placed', ok: true, placements: placements.slice(),
    allowedSurface: ALLOWED_SURFACE,
    allowedPlacement: ALLOWED_PLACEMENT, path: ALLOWED_PLACEMENT_PATH,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 展示判定：站内广告只准市场主界面上方，开关/明标缺一不展示。 */
function checkAdPlacement(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validateAdPlacementPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const channel = input.channel === undefined
    ? 'in_app_promo' : input.channel;
  if (!CHANNELS.includes(channel)) {
    return stop('unknown_channel', { channel: channel || null,
      allowed: CHANNELS.slice() });
  }
  if (input.placements !== undefined) {
    const set = validateAdPlacementSet(input.placements);
    if (!set.ok) return set;
  }
  const receiveAds = input.receiveAds === undefined
    ? true : input.receiveAds;
  if (typeof receiveAds !== 'boolean') {
    return stop('receive_ads_must_be_boolean');
  }
  const base = { ok: true, channel, receiveAds,
    allowedSurface: ALLOWED_SURFACE,
    allowedPlacement: ALLOWED_PLACEMENT,
    path: ALLOWED_PLACEMENT_PATH, organicRankingAffected: false,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
  if (channel === 'external_share_link') {
    // 站外分享不受位置/开关限制；但嵌回站内禁区展示即站内广告
    if (FORBIDDEN_SURFACES.includes(input.surface)) {
      return stop('ads_never_outside_dev_market',
        { surface: input.surface, channel });
    }
    return { ...base, decision: 'allow', show: true,
      governedByPlacement: false, governedBySwitch: false,
      sponsored: false };
  }
  if (channel === 'organic_listing') {
    // 自然产品不是广告：位置规矩只管开发者广告，不误伤浏览
    return { ...base, decision: 'allow', show: true,
      governedByPlacement: false, governedBySwitch: false,
      sponsored: false };
  }
  // 站内开发者广告：界面与位置双白名单，任一不对一律拒绝
  if (input.surface !== ALLOWED_SURFACE ||
      input.placement !== ALLOWED_PLACEMENT) {
    return stop('ads_only_dev_market_main_top',
      { surface: input.surface || null,
        placement: input.placement || null, channel,
        organicUnaffected: true });
  }
  if (!receiveAds) {
    return { ...base, decision: 'hide', show: false,
      surface: input.surface, placement: input.placement,
      governedByPlacement: true, governedBySwitch: true,
      sponsored: true, reason: 'user_turned_off_product_ads',
      organicUnaffected: true };
  }
  if (input.sponsoredLabel !== true) {
    return stop('promo_must_be_labeled_sponsored',
      { surface: input.surface, placement: input.placement, channel });
  }
  return { ...base, decision: 'allow', show: true,
    surface: input.surface, placement: input.placement,
    governedByPlacement: true, governedBySwitch: true,
    sponsored: true, sponsoredLabel: true, intentOnly: true };
}
module.exports = { ALLOWED_SURFACE, ALLOWED_PLACEMENT,
  ALLOWED_PLACEMENT_PATH, FORBIDDEN_SURFACES, CHANNELS,
  validateAdPlacementPolicy, locateAdPlacement,
  validateAdPlacementSet, checkAdPlacement };
