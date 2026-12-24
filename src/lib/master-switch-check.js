'use strict';
/** master_switch_check.js — 总开关一并校验（纯逻辑）
 * 掌舵人定（2026-12-24）：把购买 Key 的功能也集成到总
 * 设置里面，可以一并关闭或者一并打开；记录好并对齐好。
 * 落法：总设置里一个总开关，一并管两个入口——「开通平
 * 台算力」（没 Key 直接开通，在 API Key 设置旁边）与
 * 「购买 Key/套餐」（去商店）；关时两个一起隐藏、只露接
 * 自己的 Key，开时两个一起出现。审核/合规一键搞定，不
 * 漏一个入口。分工：store_switch_check 管单个开通开关，
 * 本件管总开关对两入口的一并治理——子入口不得各开各的
 * 漂移，总开关关时子开关再开也不露。总开关仍按渠道独
 * 立（关谷歌市场不误伤网页）、未登记渠道默认关、平台角
 * 色带原因留痕切换、已开通/已购既有权益不因关开关没
 * 收、接自己 Key 一轨永远在。诚实边界：分渠道发布/合
 * 规控制，拒绝审核员识别/地区伪装/两副面孔，同一渠道
 * 同一状态对所有人一致。本件不联网不落库不真开通不真
 * 购买，price=null、sellable=0。 */
const CHANNELS = Object.freeze(['google_play', 'app_store', 'web', 'direct']);
const ENTRIES = Object.freeze(['activate_platform_compute', 'buy_key_or_plan']);
const TOGGLE_REASONS = Object.freeze(['store_review', 'regional_compliance',
  'staged_rollout', 'maintenance', 'incident']);
const PLATFORM_ROLES = Object.freeze(['platform_admin', 'platform_ops']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, visible: false, entriesVisible: [], ...extra };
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
function validSwitches(switches) {
  for (const ch of Object.keys(switches)) {
    if (!CHANNELS.includes(ch) || typeof switches[ch] !== 'boolean') return false;
  }
  return true;
}
/** 政策校验：一并开关、总设置一处、平台控制、一致对待。 */
function validateMasterSwitchPolicy(p = {}) {
  const errors = [];
  if (p.placement !== undefined && p.placement !== 'general_settings_master') {
    errors.push('master_in_general_settings');
  }
  if (p.separateSwitches) errors.push('one_master_switch_together');
  if (p.entryCanOverrideMaster) errors.push('entry_cannot_override_master');
  if (p.onlyActivationCovered || p.onlyPurchaseCovered) {
    errors.push('master_covers_activation_and_purchase');
  }
  if (p.sharedSwitchAcrossChannels) errors.push('master_per_channel_independent');
  if (p.userCanToggle) errors.push('platform_controls_master');
  if (p.reviewerDetection) errors.push('no_reviewer_detection');
  if (p.differentForReviewers) errors.push('same_state_for_everyone_in_channel');
  if (p.geoSpoofing) errors.push('no_geo_spoofing');
  if (p.revokeExistingOnOff) errors.push('existing_entitlement_kept_when_off');
  if (p.hideByoKeyWhenOff) errors.push('byo_key_always_visible');
  if (p.purchaseAtMarket) errors.push('buy_at_shop_never_market');
  if (p.noMasterSwitch) errors.push('master_switch_required');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
/** 派生两入口可见性：总关=两入口一起藏，总开=一起现。 */
function deriveMasterVisibility(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  const pol = validateMasterSwitchPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!CHANNELS.includes(input.channel)) return stop('unknown_channel');
  const switches = input.switches || {};
  if (!validSwitches(switches)) return stop('bad_switch_state');
  // 子入口开关只登记不生效于总关之下：防一漏一。
  const sub = input.subSwitches || {};
  for (const e of Object.keys(sub)) {
    if (!ENTRIES.includes(e) || typeof sub[e] !== 'boolean') {
      return stop('bad_sub_switch_state');
    }
  }
  const on = switches[input.channel] === true; // 未登记默认关
  const alreadyActive = Boolean(input.alreadyActive);
  const entriesVisible = on ? [...ENTRIES] : [];
  return { decision: 'visibility', ok: true, channel: input.channel,
    masterOn: on, visible: on, entriesVisible,
    placement: 'general_settings_master',
    activationPlacement: 'beside_api_key_in_my_brain',
    purchaseWhere: on ? 'shop' : null,
    byoKeyVisible: true,
    action: on ? 'activate_or_buy_at_shop' : 'connect_own_key_only',
    existingEntitlementKept: alreadyActive,
    charge: 0, price: null, sellable: 0 };
}
/** 切换总开关：平台角色+原因+留痕；同状态幂等；不伤他渠道。 */
function toggleMasterSwitch(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  if (!CHANNELS.includes(input.channel)) return stop('unknown_channel');
  if (!PLATFORM_ROLES.includes(input.actorRole)) return stop('platform_role_only');
  if (!isId(input.actorId) || !isId(input.auditId)) return stop('invalid_id');
  if (typeof input.turnOn !== 'boolean') return stop('bad_switch_state');
  if (!TOGGLE_REASONS.includes(input.reason)) return stop('reason_required');
  const switches = { ...(input.switches || {}) };
  if (!validSwitches(switches)) return stop('bad_switch_state');
  const current = switches[input.channel] === true;
  if (current === input.turnOn) {
    return { decision: 'unchanged', ok: true, channel: input.channel,
      masterOn: current, changed: false, switches,
      entriesVisible: current ? [...ENTRIES] : [],
      charge: 0, price: null, sellable: 0 };
  }
  switches[input.channel] = input.turnOn;
  return { decision: input.turnOn ? 'master_switched_on' : 'master_switched_off',
    ok: true, channel: input.channel, masterOn: input.turnOn,
    changed: true, reason: input.reason, actorId: input.actorId,
    auditId: input.auditId, switches,
    entriesVisible: input.turnOn ? [...ENTRIES] : [],
    byoKeyVisible: true, existingEntitlementKept: true,
    charge: 0, price: null, sellable: 0 };
}
/** 入口尝试判定：总关时两入口都不通，指回接 Key，不卡人。 */
function checkEntryAttempt(input = {}) {
  if (!ENTRIES.includes(input.entry)) return stop('unknown_entry');
  const vis = deriveMasterVisibility(input);
  if (!vis.ok) return vis;
  if (!isId(input.userId)) return stop('invalid_id');
  if (input.where === 'market') return stop('buy_at_shop_never_market');
  if (!vis.masterOn) {
    return { decision: 'entry_closed_by_master', ok: true, entry: input.entry,
      channel: vis.channel, visible: false, usable: false,
      nextStep: 'connect_own_key_in_my_brain',
      existingEntitlementKept: vis.existingEntitlementKept,
      charge: 0, price: null, sellable: 0 };
  }
  if (input.alreadyActive && input.entry === 'activate_platform_compute') {
    return { decision: 'already_active', ok: true, entry: input.entry,
      channel: vis.channel, visible: true, usable: true, changed: false,
      charge: 0, price: null, sellable: 0 };
  }
  return { decision: 'entry_ready', ok: true, entry: input.entry,
    channel: vis.channel, visible: true, usable: false,
    nextStep: input.entry === 'activate_platform_compute'
      ? 'activate_at_shop' : 'buy_at_shop',
    where: 'shop', purchasable: false, reason: 'price_not_set',
    charge: 0, price: null, sellable: 0 };
}
module.exports = { CHANNELS, ENTRIES, TOGGLE_REASONS, PLATFORM_ROLES,
  validateMasterSwitchPolicy, deriveMasterVisibility,
  toggleMasterSwitch, checkEntryAttempt };
