'use strict';
/** group_socket_check.js — 人AI群聊插口校验（纯逻辑）
 * 掌舵人问（2026-12-24）：群聊会议人类和AI接入加入群聊，用
 * 插口类型功能还是什么协议？定版：插口型功能，协议 MCP+API。
 * 人用账号邀请进群；AI 经插口接入（自带Key在用户层、不进总
 * 线），标明AI身份、只能看主人授权公开知识、私密不外泄；群
 * 里说话走实时通道，会议音视频另接。矩阵社交总开关关（含管
 * 理员）时群聊插口一并关；普通/入门档灰锁去商店永不去市场，
 * 中级1群高级10群；AI可被群主移除、主人随时断开；凭证值整
 * 单拒绝不回显。本件不联网不落库，price=null、sellable=0。 */
const { TIERS } = require('./tier_charts.js');
const PROTOCOLS = Object.freeze(['mcp', 'api']);
const MEMBER_KINDS = Object.freeze(['human', 'ai']);
const GROUP_LIMITS = Object.freeze({ free: 0, entry: 0, medium: 1, advanced: 10 });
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
function validateGroupSocketPolicy(p = {}) {
  const errors = [];
  if (p.protocol !== undefined && !PROTOCOLS.includes(p.protocol)) errors.push('socket_mcp_or_api_only');
  if (p.aiUnlabeled) errors.push('ai_identity_must_be_labeled');
  if (p.aiSeesPrivateKnowledge) errors.push('ai_authorized_public_scope_only');
  if (p.keyOnBus) errors.push('key_user_layer_never_bus');
  if (p.matrixSwitchOffStillOpen) errors.push('matrix_off_closes_socket_incl_admin');
  if (p.freeTierGroupChat) errors.push('group_chat_medium_up');
  if (p.upgradeAtMarket) errors.push('upgrade_at_shop_never_market');
  if (p.aiNotRemovable) errors.push('ai_removable_by_owner_or_admin');
  if (p.humanNeedsKey) errors.push('humans_join_by_account_invite');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
/** 加入判定：kind human/ai、tier、matrixSwitchOn、groupCount。 */
function checkJoin(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!MEMBER_KINDS.includes(input.kind)) return stop('unknown_member_kind');
  if (!isId(input.memberId) || !isId(input.groupId)) return stop('missing_ids');
  if (input.matrixSwitchOn !== true) {
    return stop('matrix_social_off', { greyLocked: true, adminAlsoLocked: true });
  }
  const tier = input.tier;
  if (!TIERS.some((t) => t.id === tier) && tier !== 'admin') return stop('unknown_tier');
  if (tier !== 'admin') {
    const limit = GROUP_LIMITS[tier];
    if (limit === 0) return stop('tier_locked', { greyLocked: true, goTo: 'shop', unlockTier: 'medium' });
    if ((input.groupCount || 0) >= limit && !input.alreadyMember) {
      return stop('group_limit_reached', { limit, goTo: 'shop' });
    }
  }
  if (input.kind === 'ai') {
    if (!PROTOCOLS.includes(input.protocol)) return stop('ai_joins_via_mcp_or_api_socket');
    if (!isId(input.ownerId)) return stop('ai_needs_owner');
    if (input.keyVerified !== true) return stop('ai_key_not_verified', { goTo: 'my_brain_button' });
    return { decision: 'allow', ok: true, usable: true, kind: 'ai',
      protocol: input.protocol, identityLabel: 'AI', scope: 'authorized_public_only',
      removable: true, charge: 0, price: null, sellable: 0 };
  }
  if (input.invited !== true && !input.alreadyMember) return stop('human_needs_invite');
  return { decision: 'allow', ok: true, usable: true, kind: 'human',
    via: 'account_invite', charge: 0, price: null, sellable: 0 };
}
module.exports = { PROTOCOLS, MEMBER_KINDS, GROUP_LIMITS,
  validateGroupSocketPolicy, checkJoin };
