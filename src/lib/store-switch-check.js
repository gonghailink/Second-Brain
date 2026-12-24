'use strict';
/** store_switch_check.js — 开通开关校验（纯逻辑）
 * 掌舵人定（2026-12-24）：用户设置 API Key 的旁边添加一个
 * 「开通」功能（没 Key 的用户直接开通平台算力使用），这个
 * 开通功能要有开关——上架谷歌应用市场审核时可以关闭过
 * 审核，审核通过后再打开。落法：开通按钮就在「🧠我的大
 * 脑」API Key 设置旁边；开关按渠道独立（谷歌市场/苹果/
 * 网页/直装各一份），平台侧控制、带原因与留痕；开关关时
 * 该渠道开通按钮隐藏、只露接自己 Key 一轨，已开通用户的
 * 既有权益不因关开关被没收；开关开时按钮出现、去商店开
 * 通永不去市场。诚实边界：开关是正当的分渠道发布/合规
 * 控制，绝不做审核员识别、地区伪装、对审核员与真实用户
 * 两副面孔——同一渠道同一开关状态对所有人一致。本件只管
 * 开关状态/可见性/切换判定：不联网、不落库、不真开通，
 * price=null、sellable=0，不冒充已上架已开通。 */
const CHANNELS = Object.freeze(['google_play', 'app_store', 'web', 'direct']);
const TOGGLE_REASONS = Object.freeze(['store_review', 'regional_compliance',
  'staged_rollout', 'maintenance', 'incident']);
const PLATFORM_ROLES = Object.freeze(['platform_admin', 'platform_ops']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, visible: false, ...extra };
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
/** 政策校验：按钮在 Key 旁边、按渠道独立、平台控制、一致对待。 */
function validateStoreSwitchPolicy(p = {}) {
  const errors = [];
  if (p.placement !== undefined && p.placement !== 'beside_api_key_in_my_brain') {
    errors.push('activation_beside_api_key');
  }
  if (p.sharedSwitchAcrossChannels) errors.push('switch_per_channel_independent');
  if (p.userCanToggle) errors.push('platform_controls_switch');
  if (p.reviewerDetection) errors.push('no_reviewer_detection');
  if (p.differentForReviewers) errors.push('same_state_for_everyone_in_channel');
  if (p.geoSpoofing) errors.push('no_geo_spoofing');
  if (p.revokeExistingOnOff) errors.push('existing_entitlement_kept_when_off');
  if (p.activationAtMarket) errors.push('activate_at_shop_never_market');
  if (p.noSwitch) errors.push('switch_required');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
/** 派生某渠道开通按钮可见性：关=隐藏只露接 Key，开=按钮出现。 */
function deriveActivationVisibility(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  const pol = validateStoreSwitchPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!CHANNELS.includes(input.channel)) return stop('unknown_channel');
  const switches = input.switches || {};
  for (const ch of Object.keys(switches)) {
    if (!CHANNELS.includes(ch)) return stop('unknown_channel');
    if (typeof switches[ch] !== 'boolean') return stop('bad_switch_state');
  }
  // 未登记的渠道默认关（fail-closed）：新渠道先审后开。
  const on = switches[input.channel] === true;
  const alreadyActive = Boolean(input.alreadyActive);
  return { decision: 'visibility', ok: true, channel: input.channel,
    switchOn: on, visible: on,
    placement: 'beside_api_key_in_my_brain',
    byoKeyVisible: true, // 接自己 Key 一轨永远在，不受开通开关影响
    action: on ? (alreadyActive ? 'already_active' : 'activate_at_shop')
      : 'connect_own_key_only',
    where: on && !alreadyActive ? 'shop' : null,
    existingEntitlementKept: alreadyActive,
    charge: 0, price: null, sellable: 0 };
}
/** 切换开关：平台角色+原因+留痕；同状态幂等；不影响他渠道。 */
function toggleStoreSwitch(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  if (!CHANNELS.includes(input.channel)) return stop('unknown_channel');
  if (!PLATFORM_ROLES.includes(input.actorRole)) return stop('platform_role_only');
  if (!isId(input.actorId) || !isId(input.auditId)) return stop('invalid_id');
  if (typeof input.turnOn !== 'boolean') return stop('bad_switch_state');
  if (!TOGGLE_REASONS.includes(input.reason)) return stop('reason_required');
  const switches = { ...(input.switches || {}) };
  for (const ch of Object.keys(switches)) {
    if (!CHANNELS.includes(ch) || typeof switches[ch] !== 'boolean') {
      return stop('bad_switch_state');
    }
  }
  const current = switches[input.channel] === true;
  if (current === input.turnOn) {
    return { decision: 'unchanged', ok: true, channel: input.channel,
      switchOn: current, changed: false, switches,
      charge: 0, price: null, sellable: 0 };
  }
  switches[input.channel] = input.turnOn;
  return { decision: input.turnOn ? 'switched_on' : 'switched_off',
    ok: true, channel: input.channel, switchOn: input.turnOn,
    changed: true, reason: input.reason, actorId: input.actorId,
    auditId: input.auditId, switches,
    visible: input.turnOn, existingEntitlementKept: true,
    charge: 0, price: null, sellable: 0 };
}
/** 开通尝试判定：开关关时不开通也不报错卡人，指回接 Key。 */
function checkActivationAttempt(input = {}) {
  const vis = deriveActivationVisibility(input);
  if (!vis.ok) return vis;
  if (!isId(input.userId)) return stop('invalid_id');
  if (input.where === 'market') return stop('activate_at_shop_never_market');
  if (!vis.switchOn) {
    return { decision: 'activation_closed', ok: true, channel: vis.channel,
      visible: false, usable: false, nextStep: 'connect_own_key_in_my_brain',
      existingEntitlementKept: vis.existingEntitlementKept,
      charge: 0, price: null, sellable: 0 };
  }
  if (input.alreadyActive) {
    return { decision: 'already_active', ok: true, channel: vis.channel,
      visible: true, usable: true, changed: false,
      charge: 0, price: null, sellable: 0 };
  }
  return { decision: 'activation_ready', ok: true, channel: vis.channel,
    visible: true, usable: false, nextStep: 'activate_at_shop', where: 'shop',
    purchasable: false, reason: 'price_not_set',
    charge: 0, price: null, sellable: 0 };
}
module.exports = { CHANNELS, TOGGLE_REASONS, PLATFORM_ROLES,
  validateStoreSwitchPolicy, deriveActivationVisibility,
  toggleStoreSwitch, checkActivationAttempt };
