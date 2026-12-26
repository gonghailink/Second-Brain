'use strict';
/** ban_check.js — 平台封禁校验（纯逻辑）
 * 平台侧对账号/矩阵社交/市场的封禁：阶梯处置末端
 * （警告→限流/关高级开关→冻结只读→封号），严重违法
 * 可直接冻结配合合法调查。商店=买会员，市场=虚拟世界
 * 购物/开店/广告。price=null。
 * 与邻件分工：kick 管群主/管理员移出群、freeze 管平台
 * 冻结只读复核、appeal/review 管申诉复核、cancel 管
 * 用户自愿取消，本件专管封禁本身（阶梯/证据/期限/
 * 双人复核/通知申诉/幂等）。
 * 铁律：封禁免费、买会员不能解封（nextStep 永不指商店
 * 卖解封）、不删对方大脑数据（只读保留可导出）、不
 * 公开私有知识、已付剩余天数不吃（顺延或转退款复核）、
 * 自动续费暂停不扣款；须明示原因+证据引用+通知+申诉
 * 通道，静默封禁拒绝；权限看平台审核角色不看会员档，
 * 群主不能封平台号、不能封自己、不能封平台管理员；
 * 长期/永久封禁须第二人复核，永久只限严重类。
 * 纯逻辑不联网不落库不真封禁。 */
const { TIERS } = require('./tier_charts.js');
const SCOPES = ['account', 'matrix_social', 'market'];
const REASONS = ['spam', 'harassment', 'fraud', 'security_risk',
  'rule_violation', 'severe_illegal'];
const SEVERE = ['fraud', 'severe_illegal'];
const ACTOR_ROLES = ['platform_moderator', 'platform_admin'];
const DEFAULT_MAX_BAN_DAYS = 90;
const HARD_MAX_BAN_DAYS = 365;
const LONG_BAN_DAYS = 30;
function tierIndex(id) { const i = TIERS.findIndex(t => t.id === id); if (i < 0) throw new RangeError(`unknown tier: ${id}`); return i; }
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    banned: false, dataAfter: 'readonly_keep', ...extra };
}
function validateBanPolicy(p = {}) {
  const errors = [];
  if (p.chargeForBan || p.banFee) errors.push('ban_must_be_free');
  if (p.unbanByPurchase || p.sellUnban) errors.push('unban_not_for_sale');
  if (p.deleteDataOnBan) errors.push('own_data_readonly_keep');
  if (p.sharePrivateOnBan) errors.push('private_never_auto_shared');
  if (p.silentBan || p.notice === false) errors.push('notice_required');
  if (p.appealChannel === false) errors.push('appeal_channel_required');
  if (p.consumePaidDays) errors.push('paid_days_must_not_be_consumed');
  if (p.autoRenewDuringBan) errors.push('auto_renew_paused_during_ban');
  if (p.groupOwnerPlatformBan) errors.push('group_owner_cannot_platform_ban');
  const maxDays = p.maxBanDays === undefined ? DEFAULT_MAX_BAN_DAYS : p.maxBanDays;
  if (!Number.isInteger(maxDays) || maxDays < 1 || maxDays > HARD_MAX_BAN_DAYS) {
    errors.push('bad_max_ban_days');
  }
  return { ok: errors.length === 0, errors, maxBanDays: maxDays, charge: 0, price: null };
}
function banDecision(input = {}) {
  const pol = validateBanPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.actorId) || !isId(input.targetUserId) ||
      !isId(input.requestId)) return stop('invalid_id');
  tierIndex(input.targetTierId || 'free'); /* 档位只校验存在，高级会员不免封也不加重 */
  if (input.actorId === input.targetUserId) return stop('cannot_ban_self');
  if (!ACTOR_ROLES.includes(input.actorRole)) return stop('actor_not_authorized');
  if (input.targetRole === 'platform_admin' || input.targetIsAdmin === true) {
    return stop('cannot_ban_platform_admin');
  }
  if (!SCOPES.includes(input.scope)) return stop('unknown_scope');
  if (!REASONS.includes(input.reason)) return stop('reason_required');
  if (!isId(input.evidenceRef)) return stop('evidence_required');
  if (input.confirm !== true) return stop('confirm_required');
  const permanent = input.permanent === true;
  const days = permanent ? null : input.durationDays;
  if (!permanent && (!Number.isInteger(days) || days < 1 || days > pol.maxBanDays)) {
    return stop('bad_duration_days', { maxBanDays: pol.maxBanDays });
  }
  if (permanent && !SEVERE.includes(input.reason)) {
    return stop('permanent_only_severe');
  }
  /* 阶梯：非严重类须先有警告/限流/冻结记录，不许一步封号 */
  if (!SEVERE.includes(input.reason) && input.priorSteps !== true) {
    return stop('ladder_steps_required');
  }
  /* 长期/永久须第二人复核，且复核人异于执行人 */
  if ((permanent || days > LONG_BAN_DAYS) &&
      (!isId(input.reviewerId) || input.reviewerId === input.actorId)) {
    return stop('second_reviewer_required');
  }
  if (!Array.isArray(input.history)) return stop('history_unknown_refused');
  for (const h of input.history) {
    if (!h || !isId(h.requestId) || !isId(h.targetUserId)) return stop('bad_history');
  }
  const dup = input.history.find(h => h.requestId === input.requestId && h.status === 'banned');
  if (dup) {
    return { decision: 'already_banned', ok: true, duplicate: true, charge: 0, price: null,
      banned: true, dataAfter: 'readonly_keep', appealable: true,
      idempotencyKey: `ban:${input.actorId}:${input.requestId}` };
  }
  const active = input.history.find(h => h.targetUserId === input.targetUserId &&
    h.scope === input.scope && h.status === 'banned' && h.active === true);
  if (active) return stop('already_banned_active', { duplicate: true });
  return { decision: 'ban_allowed', ok: true, duplicate: false, charge: 0, price: null,
    scope: input.scope, reason: input.reason, evidenceRef: input.evidenceRef,
    permanent, durationDays: days, noticeRequired: true, appealable: true,
    dataAfter: 'readonly_keep', exportAllowed: true, privateShared: false,
    paidDaysConsumed: false, autoRenewPaused: true, unbanByPurchase: false,
    groupBrainAccessRevoked: input.scope !== 'market',
    idempotencyKey: `ban:${input.actorId}:${input.requestId}` };
}
function banState(input = {}) {
  if (!Array.isArray(input.history)) return { state: 'unknown' };
  const banned = input.history.filter(h => h && h.status === 'banned').length;
  const lifted = input.history.filter(h => h && h.status === 'lifted').length;
  return { state: banned > lifted ? 'banned' : (lifted > 0 ? 'lifted' : 'none'), banned, lifted };
}
function validateBanIntent(input = {}) {
  /* 封禁处置未开 fail-closed，不冒充已能封禁；解封不卖 */
  if (input.banOpen !== true) {
    return { ok: false, reason: 'ban_not_open', nextStep: 'appeal' };
  }
  const d = banDecision(input);
  if (d.decision === 'already_banned') return { ok: false, reason: 'already_banned', duplicate: true };
  return d.ok ? { ok: true, decision: d.decision } : { ok: false, reason: d.reason };
}
function validateBanAction(input = {}) {
  const a = input.action;
  if (['ban', 'list', 'appeal', 'lift'].includes(a)) return { ok: true, action: a };
  if (a === 'sell_unban') return { ok: false, reason: 'unban_not_for_sale' };
  if (a === 'delete_data') return { ok: false, reason: 'own_data_readonly_keep' };
  if (a === 'charge') return { ok: false, reason: 'ban_must_be_free' };
  if (a === 'silent_ban') return { ok: false, reason: 'notice_required' };
  if (a === 'group_owner_ban') return { ok: false, reason: 'group_owner_cannot_platform_ban' };
  return { ok: false, reason: 'unknown_action' };
}
module.exports = { validateBanPolicy, banDecision, banState,
  validateBanIntent, validateBanAction, SCOPES, REASONS, ACTOR_ROLES };
