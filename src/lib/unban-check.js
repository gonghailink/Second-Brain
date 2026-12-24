'use strict';
/** unban_check.js — 平台解封校验（纯逻辑）
 * 解除 ban_check 施加的账号/矩阵社交/市场封禁。
 * 商店=买会员，市场=虚拟世界购物/开店/广告。price=null。
 * 与邻件分工：ban 管封禁本身、appeal/review 管申诉复核
 * 过程、freeze 管冻结只读、kick 管群内移出，本件专管
 * 解封本身（路径/权限/复核/恢复范围/通知/幂等）。
 * 铁律：解封免费、买会员不能解封（nextStep 永不指商店
 * 卖解封）、不删不公开对方大脑数据、会员档不变、已付
 * 天数不吃（顺延保留）、自动续费不擅自恢复（须本人
 * 同意）、群 @大脑授权不自动恢复（须重新加入/授权）；
 * 须明示路径+复核引用+通知，静默解封拒绝；权限看平台
 * 审核角色不看会员档，本人不能自解（走申诉）、群主不能
 * 解平台封；永久/严重/长期封禁解封须第二人复核且异于
 * 执行人，申诉成立路径复核人须异于原封禁人；合法调查
 * 保留（legal hold）期间不解封，指申诉/复核不指商店。
 * 纯逻辑不联网不落库不真解封。 */
const { TIERS } = require('./tier_charts.js');
const SCOPES = ['account', 'matrix_social', 'market'];
const ROUTES = ['appeal_upheld', 'mistaken_ban', 'review_completed', 'expired'];
const SEVERE = ['fraud', 'severe_illegal'];
const ACTOR_ROLES = ['platform_moderator', 'platform_admin'];
const LONG_BAN_DAYS = 30;
function tierIndex(id) { const i = TIERS.findIndex(t => t.id === id); if (i < 0) throw new RangeError(`unknown tier: ${id}`); return i; }
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    unbanned: false, nextStep: 'appeal', dataAfter: 'readonly_keep', ...extra };
}
function validateUnbanPolicy(p = {}) {
  const errors = [];
  if (p.chargeForUnban || p.unbanFee) errors.push('unban_must_be_free');
  if (p.unbanByPurchase || p.sellUnban) errors.push('unban_not_for_sale');
  if (p.deleteDataOnUnban) errors.push('own_data_kept');
  if (p.sharePrivateOnUnban) errors.push('private_never_auto_shared');
  if (p.silentUnban || p.notice === false) errors.push('notice_required');
  if (p.consumePaidDays) errors.push('paid_days_must_not_be_consumed');
  if (p.autoRenewResumeWithoutConsent) errors.push('auto_renew_resume_needs_consent');
  if (p.autoRestoreGroupBrain) errors.push('group_brain_reauthorize_required');
  if (p.selfUnban) errors.push('self_unban_via_appeal_only');
  if (p.groupOwnerPlatformUnban) errors.push('group_owner_cannot_platform_unban');
  if (p.skipReviewForPermanent) errors.push('permanent_unban_needs_review');
  return { ok: errors.length === 0, errors, charge: 0, price: null };
}
function unbanDecision(input = {}) {
  const pol = validateUnbanPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.actorId) || !isId(input.targetUserId) ||
      !isId(input.requestId)) return stop('invalid_id');
  tierIndex(input.targetTierId || 'free'); /* 档位只校验存在，高级会员不优先解封 */
  if (input.actorId === input.targetUserId) return stop('cannot_unban_self_use_appeal');
  if (!ACTOR_ROLES.includes(input.actorRole)) return stop('actor_not_authorized');
  if (!SCOPES.includes(input.scope)) return stop('unknown_scope');
  if (!ROUTES.includes(input.route)) return stop('route_required');
  if (input.route !== 'expired' && !isId(input.reviewRef)) return stop('review_ref_required');
  if (input.confirm !== true) return stop('confirm_required');
  if (input.legalHold === true) return stop('legal_hold_blocks_unban');
  if (!Array.isArray(input.history)) return stop('history_unknown_refused');
  for (const h of input.history) {
    if (!h || !isId(h.requestId) || !isId(h.targetUserId)) return stop('bad_history');
  }
  const dup = input.history.find(h => h.requestId === input.requestId && h.status === 'lifted');
  if (dup) {
    return { decision: 'already_lifted', ok: true, duplicate: true, charge: 0, price: null,
      unbanned: true, scope: input.scope, noticeRequired: true,
      idempotencyKey: `unban:${input.actorId}:${input.requestId}` };
  }
  let actives = input.history.filter(h => h.targetUserId === input.targetUserId &&
    h.scope === input.scope && h.status === 'banned' && h.active === true);
  if (isId(input.banRequestId)) {
    actives = actives.filter(h => h.requestId === input.banRequestId);
  }
  if (actives.length === 0) return stop('not_banned', { nextStep: 'none' });
  if (actives.length > 1) return stop('ambiguous_active_bans', { activeCount: actives.length });
  const ban = actives[0];
  /* 到期路径：须有到期时刻且已到，未到期不冒充到期解封 */
  if (input.route === 'expired') {
    if (ban.permanent === true) return stop('permanent_never_expires');
    const exp = Date.parse(ban.expiresAt || '');
    const now = Date.parse(input.now || '');
    if (!Number.isFinite(exp) || !Number.isFinite(now)) return stop('expiry_unknown_refused');
    if (now < exp) return stop('not_yet_expired', { expiresAt: ban.expiresAt });
  }
  /* 永久/严重/长期：第二人复核，异于执行人 */
  const needsReviewer = ban.permanent === true || SEVERE.includes(ban.reason) ||
    (Number.isInteger(ban.durationDays) && ban.durationDays > LONG_BAN_DAYS);
  if (needsReviewer && (!isId(input.reviewerId) || input.reviewerId === input.actorId)) {
    return stop('second_reviewer_required');
  }
  /* 申诉成立：复核人/执行人不得是原封禁人，防自审自结 */
  if (input.route === 'appeal_upheld' && isId(ban.actorId) &&
      (input.actorId === ban.actorId || input.reviewerId === ban.actorId)) {
    return stop('appeal_reviewer_must_differ_from_banner');
  }
  return { decision: 'unban_allowed', ok: true, duplicate: false, charge: 0, price: null,
    scope: input.scope, route: input.route, banRequestId: ban.requestId,
    reviewRef: input.reviewRef || null, noticeRequired: true,
    accessRestored: input.scope, otherScopesUnchanged: true,
    dataAfter: 'owner_control', exportAllowed: true, privateShared: false,
    membershipTierUnchanged: true, paidDaysPreserved: true,
    autoRenewResumed: input.autoRenewConsent === true,
    groupBrainAccessRestored: false, groupRejoinRequired: input.scope !== 'market',
    unbanByPurchase: false,
    idempotencyKey: `unban:${input.actorId}:${input.requestId}` };
}
function unbanState(input = {}) {
  if (!Array.isArray(input.history)) return { state: 'unknown' };
  const active = input.history.filter(h => h && h.status === 'banned' && h.active === true).length;
  const lifted = input.history.filter(h => h && h.status === 'lifted').length;
  return { state: active > 0 ? 'banned' : (lifted > 0 ? 'lifted' : 'none'), active, lifted };
}
function validateUnbanIntent(input = {}) {
  /* 解封处置未开 fail-closed，不冒充已能解封；解封不卖 */
  if (input.unbanOpen !== true) {
    return { ok: false, reason: 'unban_not_open', nextStep: 'appeal' };
  }
  const d = unbanDecision(input);
  if (d.decision === 'already_lifted') return { ok: false, reason: 'already_lifted', duplicate: true };
  return d.ok ? { ok: true, decision: d.decision } : { ok: false, reason: d.reason, nextStep: d.nextStep };
}
function validateUnbanAction(input = {}) {
  const a = input.action;
  if (['unban', 'list', 'appeal'].includes(a)) return { ok: true, action: a };
  if (a === 'sell_unban') return { ok: false, reason: 'unban_not_for_sale' };
  if (a === 'charge') return { ok: false, reason: 'unban_must_be_free' };
  if (a === 'silent_unban') return { ok: false, reason: 'notice_required' };
  if (a === 'delete_data') return { ok: false, reason: 'own_data_kept' };
  if (a === 'self_unban') return { ok: false, reason: 'self_unban_via_appeal_only' };
  if (a === 'group_owner_unban') return { ok: false, reason: 'group_owner_cannot_platform_unban' };
  if (a === 'auto_restore_group_brain') return { ok: false, reason: 'group_brain_reauthorize_required' };
  return { ok: false, reason: 'unknown_action' };
}
module.exports = { validateUnbanPolicy, unbanDecision, unbanState,
  validateUnbanIntent, validateUnbanAction, SCOPES, ROUTES, ACTOR_ROLES };
