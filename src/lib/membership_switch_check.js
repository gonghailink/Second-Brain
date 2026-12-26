'use strict';
/** membership_switch_check.js — 会员组管开关校验（纯逻辑）
 * 掌舵人定（2026-12-24）：用户开通会员等级后就自动打开这
 * 个功能和权限；这些都是由会员组来管理这些开关。AI 身份
 * 权限是用户接入的、由用户来管理。
 * 落法三层不打架：①平台保留开关最高（矩阵社交 OFF_RESERVED
 * 关时含管理员全锁，会员档再高也打不开）；②会员组管功能
 * 开关——档位一开通/升级，本档及以下已定版功能自动开、零
 * 手工逐项开通，到期/降档自动关（基础功能永不关、数据保
 * 留、单项已购授权不因降档没收）；③用户管自己接入的 AI
 * 身份权限（范围/移除），但不能越过会员档位自己开功能，
 * 平台也不替用户管他的 AI。总线不带数据开关、会员组带。
 * minTier 草案行（draft）未定版不自动开、不冒充承诺，单
 * 项已购授权可开。锁格去商店永不去市场。本件不联网不落
 * 库不真开通不扣款，price=null、sellable=0。 */
const { TIERS } = require('./tier_charts.js');
const { FEATURES } = require('./entitlement.js');
const SWITCH_LAYERS = Object.freeze(['platform_reserved', 'membership_group', 'user_own_ai']);
const AI_SCOPES = Object.freeze(['authorized_public_only', 'none']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, usable: false, ...extra };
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
function tierIndex(id) { return TIERS.findIndex((t) => t.id === id); }
function validateMembershipSwitchPolicy(p = {}) {
  const errors = [];
  if (p.manualPerFeatureActivation) errors.push('tier_activation_auto_opens');
  if (p.busCarriesSwitches) errors.push('membership_group_carries_switches_not_bus');
  if (p.userCanOverrideTier) errors.push('user_cannot_open_above_tier');
  if (p.platformManagesUserAi) errors.push('owner_manages_own_ai');
  if (p.tierBypassesReservedOff) errors.push('platform_reserved_switch_highest');
  if (p.downgradeDeletesData) errors.push('downgrade_keeps_data');
  if (p.downgradeRevokesSinglePurchase) errors.push('single_purchase_kept_on_downgrade');
  if (p.basicLockedByTier) errors.push('basic_always_on');
  if (p.draftPromisedAsFinal) errors.push('draft_min_tier_not_promised');
  if (p.upgradeAtMarket) errors.push('upgrade_at_shop_never_market');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
/** 派生全功能开关：会员档决定开/关，平台保留开关压顶。 */
function deriveMembershipSwitches(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateMembershipSwitchPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const state = input.membershipState || 'active';
  if (!['active', 'expired'].includes(state)) return stop('unknown_membership_state');
  const tier = state === 'expired' ? 'free' : (input.tier || 'free');
  if (tierIndex(tier) < 0) return stop('unknown_tier');
  const single = input.singleGrants || [];
  if (!Array.isArray(single) || single.some((id) => !FEATURES.some((f) => f.id === id))) {
    return stop('unknown_single_grant');
  }
  const platform = input.platformSwitches || {};
  const switches = FEATURES.map((f) => {
    const tierCovers = tierIndex(tier) >= tierIndex(f.minTier);
    const base = { feature: f.id, minTier: f.minTier, minTierStatus: f.minTierStatus };
    if (f.reservedOff && platform[f.id] !== true) {
      return { ...base, on: false, reason: 'platform_reserved_off',
        manager: 'platform_reserved', membershipWouldOpen: tierCovers, goTo: null };
    }
    if (f.level === 'basic') {
      return { ...base, on: true, reason: 'basic_always_on', manager: 'membership_group' };
    }
    if (input.isAdmin) {
      return { ...base, on: true, reason: 'admin_superset', manager: 'membership_group' };
    }
    if (tierCovers && f.minTierStatus === 'finalized') {
      return { ...base, on: true, reason: 'membership_tier_auto_open',
        manager: 'membership_group', auto: true };
    }
    if (single.includes(f.id)) {
      return { ...base, on: true, reason: 'single_purchase_kept', manager: 'single_grant' };
    }
    if (tierCovers) { // 草案行：档位够但未定版，不自动开不承诺
      return { ...base, on: false, reason: 'draft_min_tier_pending_ruling',
        manager: 'membership_group', goTo: null };
    }
    return { ...base, on: false, reason: 'tier_locked',
      manager: 'membership_group', goTo: 'shop', unlockTier: f.minTier };
  });
  return { decision: 'switches', ok: true, tier, membershipState: state,
    manager: 'membership_group', layers: [...SWITCH_LAYERS], switches,
    onCount: switches.filter((s) => s.on).length,
    offCount: switches.filter((s) => !s.on).length,
    reservedOffCount: switches.filter((s) => s.reason === 'platform_reserved_off').length,
    charge: 0, price: null, sellable: 0 };
}
/** 档位变化：升级自动开增量、降档/到期自动关增量，零手工。 */
function checkTierChange(input = {}) {
  const before = deriveMembershipSwitches({ ...input, tier: input.fromTier,
    membershipState: 'active' });
  if (!before.ok) return before;
  const after = deriveMembershipSwitches({ ...input, tier: input.toTier,
    membershipState: input.toState || 'active' });
  if (!after.ok) return after;
  const was = new Map(before.switches.map((s) => [s.feature, s.on]));
  const opened = after.switches.filter((s) => s.on && !was.get(s.feature)).map((s) => s.feature);
  const closed = after.switches.filter((s) => !s.on && was.get(s.feature)).map((s) => s.feature);
  const dir = tierIndex(after.tier) > tierIndex(before.tier) ? 'upgrade'
    : tierIndex(after.tier) < tierIndex(before.tier) ? 'downgrade' : 'same';
  return { decision: 'tier_change', ok: true, direction: dir,
    fromTier: before.tier, toTier: after.tier, auto: true, manualSteps: 0,
    opened, closed, dataRetained: true,
    singleGrantsKept: (input.singleGrants || []).filter((id) =>
      after.switches.some((s) => s.feature === id && s.on)),
    reservedStillOff: after.switches
      .filter((s) => s.reason === 'platform_reserved_off').map((s) => s.feature),
    charge: 0, price: null, sellable: 0 };
}
/** 用户管自己 AI 身份权限：主人亲管、不越档、私密不进群。 */
function checkUserAiPermission(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.ownerId) || !isId(input.actorId)) return stop('missing_ids');
  if (input.actorId !== input.ownerId) return stop('owner_manages_own_ai');
  const feature = input.feature || 'matrix_social';
  const derived = deriveMembershipSwitches(input);
  if (!derived.ok) return derived;
  const sw = derived.switches.find((s) => s.feature === feature);
  if (!sw) return stop('unknown_feature');
  if (!sw.on) {
    return stop(sw.reason === 'platform_reserved_off'
      ? 'platform_reserved_off' : 'membership_switch_off',
    { goTo: sw.goTo, unlockTier: sw.unlockTier || null, manager: sw.manager });
  }
  if (input.action === 'remove_ai') {
    return { decision: 'allow', ok: true, usable: true, action: 'remove_ai',
      manager: 'user_own_ai', charge: 0, price: null, sellable: 0 };
  }
  if (!AI_SCOPES.includes(input.scope)) {
    return stop('ai_authorized_public_scope_only', { allowedScopes: [...AI_SCOPES] });
  }
  return { decision: 'allow', ok: true, usable: true, action: 'set_scope',
    scope: input.scope, manager: 'user_own_ai',
    charge: 0, price: null, sellable: 0 };
}
module.exports = { SWITCH_LAYERS, AI_SCOPES, validateMembershipSwitchPolicy,
  deriveMembershipSwitches, checkTierChange, checkUserAiPermission };
