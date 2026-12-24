'use strict';
/** kick_check.js — 群/团队移出成员校验（纯逻辑）
 * 群主/管理员把成员移出群聊或团队：须有权限、明示原因、
 * 通知对方、留申诉通道。商店=买会员，市场=虚拟世界
 * 购物/开店/广告。price=null。
 * 与邻件分工：leave 管本人自愿退出、join 管加入、invite
 * 管邀请、freeze 管平台冻结账号、appeal/review 管申诉
 * 复核，本件专管移出本身（权限/原因/通知/冷却/幂等）。
 * 铁律：移出免费、不删对方大脑数据、不取消对方会员、
 * 私有知识永不因移出公开、退群后该群 @大脑授权即撤销；
 * 移出≠封禁（冷却有界、到期可再申请，永久封禁走审核
 * 申诉不冒充移出）、不能移自己（走 leave）、不能移群主、
 * 同级/上级不互移、管理员不凭平台身份乱移用户群。
 * 纯逻辑不联网不落库不真移出。 */
const { TIERS } = require('./tier_charts.js');
const KINDS = ['group', 'team'];
const REASONS = ['spam', 'harassment', 'rule_violation', 'inactive', 'security_risk'];
const ROLE_RANK = { member: 1, moderator: 2, admin: 3, owner: 4 };
const DEFAULT_COOLDOWN_DAYS = 7;
const HARD_MAX_COOLDOWN_DAYS = 90;
function tierIndex(id) { const i = TIERS.findIndex(t => t.id === id); if (i < 0) throw new RangeError(`unknown tier: ${id}`); return i; }
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, venue: 'shop', charge: 0, price: null,
    kicked: false, dataKept: true, membershipKept: true, ...extra };
}
function validateKickPolicy(p = {}) {
  const errors = [];
  if (p.chargeForKick || p.kickFee) errors.push('kick_must_be_free');
  if (p.deleteDataOnKick) errors.push('own_data_kept_on_kick');
  if (p.cancelMembershipOnKick) errors.push('kick_is_not_cancel_membership');
  if (p.sharePrivateOnKick) errors.push('private_never_auto_shared');
  if (p.silentKick || p.notice === false) errors.push('notice_required');
  if (p.appealChannel === false) errors.push('appeal_channel_required');
  if (p.permanentBanOnKick) errors.push('permanent_ban_goes_moderation_appeal');
  if (p.platformAdminKickAnyGroup) errors.push('platform_admin_no_arbitrary_kick');
  const cooldown = p.cooldownDays === undefined ? DEFAULT_COOLDOWN_DAYS : p.cooldownDays;
  if (!Number.isInteger(cooldown) || cooldown < 0 || cooldown > HARD_MAX_COOLDOWN_DAYS) {
    errors.push('bad_cooldown_days');
  }
  return { ok: errors.length === 0, errors, cooldownDays: cooldown, charge: 0, price: null };
}
function kickDecision(input = {}) {
  const pol = validateKickPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.actorId) || !isId(input.targetUserId) ||
      !isId(input.requestId) || !isId(input.targetId)) return stop('invalid_id');
  tierIndex(input.actorTierId || 'free'); /* 档位只校验存在，权限看群内角色不看会员档 */
  if (input.actorId === input.targetUserId) return stop('cannot_kick_self_use_leave');
  if (!KINDS.includes(input.kind)) return stop('unknown_kind');
  if (!REASONS.includes(input.reason)) return stop('reason_required');
  if (input.confirm !== true) return stop('confirm_required');
  const actorRank = ROLE_RANK[input.actorRole];
  const targetRank = ROLE_RANK[input.targetRole];
  if (!actorRank || !targetRank) return stop('unknown_role');
  if (input.targetRole === 'owner') return stop('cannot_kick_owner');
  if (actorRank < ROLE_RANK.moderator) return stop('actor_not_authorized');
  if (actorRank <= targetRank) return stop('cannot_kick_peer_or_higher');
  if (!Array.isArray(input.history)) return stop('history_unknown_refused');
  for (const h of input.history) {
    if (!h || !isId(h.requestId) || !isId(h.targetId) || !isId(h.targetUserId)) {
      return stop('bad_history');
    }
  }
  const dup = input.history.find(h => h.requestId === input.requestId && h.status === 'kicked');
  if (dup) {
    return { decision: 'already_kicked', ok: true, duplicate: true, charge: 0, price: null,
      kicked: true, dataKept: true, membershipKept: true, appealable: true,
      idempotencyKey: `kick:${input.actorId}:${input.requestId}` };
  }
  const member = input.history.find(h => h.targetId === input.targetId &&
    h.targetUserId === input.targetUserId && h.status === 'joined');
  if (!member) return stop('not_member');
  return { decision: 'kick_allowed', ok: true, duplicate: false, charge: 0, price: null,
    kind: input.kind, reason: input.reason, confirm: true, noticeRequired: true,
    appealable: true, permanentBan: false, cooldownDays: pol.cooldownDays,
    rejoinAfterCooldown: true, dataKept: true, membershipKept: true,
    groupBrainAccessRevoked: input.kind === 'group', privateShared: false,
    idempotencyKey: `kick:${input.actorId}:${input.requestId}` };
}
function kickState(input = {}) {
  if (!Array.isArray(input.history)) return { state: 'unknown' };
  const joined = input.history.filter(h => h && h.status === 'joined').length;
  const kicked = input.history.filter(h => h && h.status === 'kicked').length;
  return { state: joined > 0 ? 'member' : (kicked > 0 ? 'kicked' : 'none'), joined, kicked };
}
function validateKickIntent(input = {}) {
  /* 矩阵社交未开通 fail-closed，不冒充已能移出 */
  if (input.kickOpen !== true || input.matrixSocialOpen !== true) {
    return { ok: false, reason: 'kick_not_open', nextStep: 'shop',
      hint: '开通会员解锁矩阵社交' };
  }
  const d = kickDecision(input);
  if (d.decision === 'already_kicked') return { ok: false, reason: 'already_kicked', duplicate: true };
  return d.ok ? { ok: true, decision: d.decision } : { ok: false, reason: d.reason, nextStep: d.nextStep };
}
function validateKickAction(input = {}) {
  const a = input.action;
  if (['kick', 'list', 'appeal'].includes(a)) return { ok: true, action: a };
  if (a === 'permanent_ban') return { ok: false, reason: 'permanent_ban_goes_moderation_appeal' };
  if (a === 'delete_data') return { ok: false, reason: 'own_data_kept_on_kick' };
  if (a === 'charge') return { ok: false, reason: 'kick_must_be_free' };
  if (a === 'silent_kick') return { ok: false, reason: 'notice_required' };
  if (a === 'cancel_membership') return { ok: false, reason: 'kick_is_not_cancel_membership' };
  return { ok: false, reason: 'unknown_action' };
}
module.exports = { validateKickPolicy, kickDecision, kickState,
  validateKickIntent, validateKickAction, KINDS, REASONS, ROLE_RANK };
