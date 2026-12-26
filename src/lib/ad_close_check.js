'use strict';
/** ad_close_check.js — 推广位「× 不想看」顺手关校验（纯逻辑）
 * 分工：ad_receive_check 管接收开关本身（唯一家=个人中心，
 * 掌舵人 2026-12-24 22:28-22:30 纠正定版：开关集成到用户
 * 个人中心，备注「开发者商品广告开关」，手机电脑同开关）；
 * ad_placement_check 管广告只许开发者市场主界面上方；
 * 本件专管推广位旁那个「× 不想看」顺手入口怎样关。
 * 起因（掌舵人 22:26）：不是开发者的普通用户不知道去哪关，
 * 反感的人要能顺手关。落法：× 就在推广位旁边，一点即关，
 * 关的是个人中心那个开关本身（不是只藏这一条、下一条又来
 * 烦人）；不用先找设置、不用弹确认框吓人；关后给撤销提示
 * 防误触，撤销窗过了想再开回个人中心拨。关广告不罚卖家、
 * 不影响自然产品/站外分享/自己店铺；平台/卖家/他人不能
 * 代关代开。广告不进主聊天界面，× 也不出现在聊天里。
 * 判定只到 intent，不真关不落库，price=null、commission=0.10（卖出抽成默认、可配置明示；广告费取消、charge=0，没卖不收）。 */
const { COMMISSION, isValidCommissionRate } = require('./market_logic.js');
const SWITCH_HOME = 'personal_center';
const SWITCH_PATH = '👤个人中心 › 📣开发者商品广告开关';
const CLOSE_SURFACE = 'dev_market';
const CLOSE_PLACEMENT = 'dev_market_main_top';
const CLOSE_LABEL = '× 不想看';
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason,
    switchHome: SWITCH_HOME, path: SWITCH_PATH,
    closeSurface: CLOSE_SURFACE, closePlacement: CLOSE_PLACEMENT,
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
/** 政策校验：一点即关全关、不藏按钮、不罚卖家、不自动重开。 */
function validateAdClosePolicy(p = {}) {
  const errors = [];
  if (p.switchHome !== undefined && p.switchHome !== SWITCH_HOME) {
    errors.push('ad_switch_home_personal_center');
  }
  if (p.closeOnlyThisAd) errors.push('close_turns_off_switch_not_one_ad');
  if (p.hideCloseButton || p.closeButtonTinyOrHidden) {
    errors.push('close_button_must_be_visible_beside_promo');
  }
  if (p.closeRequiresFindingSettings) {
    errors.push('close_must_be_one_tap_beside_promo');
  }
  if (p.confirmDialogRequired) errors.push('one_tap_close_no_confirm_wall');
  if (p.noUndoForAccidentalTap) errors.push('undo_hint_required');
  if (p.sellerPenaltyOnClose) errors.push('close_never_penalizes_seller');
  if (p.closeAffectsOrganic || p.closeBlocksExternalShare ||
      p.closeAffectsOwnShop) {
    errors.push('close_only_hides_in_app_promo');
  }
  if (p.autoReopenLater || p.reopenOnLogin || p.reopenOnUpgrade) {
    errors.push('never_auto_reopen_user_choice');
  }
  if (p.closeInChat || p.adsInMainChat) {
    errors.push('ads_never_in_main_chat');
  }
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  return { ok: errors.length === 0, errors,
    switchHome: SWITCH_HOME, path: SWITCH_PATH,
    closeSurface: CLOSE_SURFACE, closePlacement: CLOSE_PLACEMENT,
    closeLabel: CLOSE_LABEL,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 开关与顺手关在哪：家在个人中心，× 在市场主界面上方推广旁。 */
function locateAdClose() {
  return { decision: 'located', ok: true,
    switchHome: SWITCH_HOME, path: SWITCH_PATH,
    closeSurface: CLOSE_SURFACE, closePlacement: CLOSE_PLACEMENT,
    closeLabel: CLOSE_LABEL, shortcutIsSecondHome: false,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 点 × 判定：本人一点即关个人中心开关，撤销提示防误触。 */
function checkAdClose(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validateAdClosePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!input.userId || typeof input.userId !== 'string') {
    return stop('user_required');
  }
  const actorId = input.actorId === undefined ? input.userId : input.actorId;
  if (actorId !== input.userId) {
    return stop('only_owner_can_close_own_ads', { actorId });
  }
  if (input.surface !== CLOSE_SURFACE ||
      input.placement !== CLOSE_PLACEMENT) {
    return stop('close_only_beside_dev_market_main_top_promo',
      { surface: input.surface || null,
        placement: input.placement || null });
  }
  const receiveAds = input.receiveAds === undefined
    ? true : input.receiveAds;
  if (typeof receiveAds !== 'boolean') {
    return stop('receive_ads_must_be_boolean');
  }
  const base = { ok: true, userId: input.userId,
    switchHome: SWITCH_HOME, path: SWITCH_PATH,
    organicUnaffected: true, externalShareUnaffected: true,
    ownShopUnaffected: true, sellerPenalty: false,
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
  if (!receiveAds) {
    return { ...base, decision: 'already_off', receiveAds: false,
      showPromo: false, idempotent: true, intentOnly: true };
  }
  return { ...base, decision: 'close', receiveAds: false,
    showPromo: false, closesSwitchItself: true,
    undo: Object.freeze({ available: true, action: 'undo_close',
      label: '已关闭开发者商品广告 · 撤销' }),
    reopenPath: SWITCH_PATH, intentOnly: true };
}
/** 撤销判定：撤销窗内本人可撤，窗外回个人中心拨，不自动重开。 */
function checkAdCloseUndo(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  if (!input.userId || typeof input.userId !== 'string') {
    return stop('user_required');
  }
  const actorId = input.actorId === undefined ? input.userId : input.actorId;
  if (actorId !== input.userId) {
    return stop('only_owner_can_undo_own_close', { actorId });
  }
  const { elapsedSeconds, undoWindowSeconds } = input;
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0 ||
      !Number.isFinite(undoWindowSeconds) || undoWindowSeconds <= 0) {
    return stop('undo_window_host_config_required');
  }
  if (elapsedSeconds > undoWindowSeconds) {
    return { ...stop('undo_window_passed_reopen_in_personal_center'),
      decision: 'go_personal_center', redirectTo: SWITCH_HOME };
  }
  return { decision: 'undo', ok: true, userId: input.userId,
    receiveAds: true, showPromo: true,
    switchHome: SWITCH_HOME, path: SWITCH_PATH,
    charge: 0, price: null, commission: COMMISSION, sellable: 0,
    intentOnly: true };
}
module.exports = { SWITCH_HOME, SWITCH_PATH, CLOSE_SURFACE,
  CLOSE_PLACEMENT, CLOSE_LABEL, validateAdClosePolicy,
  locateAdClose, checkAdClose, checkAdCloseUndo };
