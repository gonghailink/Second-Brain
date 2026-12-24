'use strict';
/** restrict_check.js — 平台限流/关高级开关校验（纯逻辑）
 * 阶梯处置第二步（警告→限流/关高级开关→冻结只读→封号）：
 * 本件只管限流与关高级开关本身。商店=买会员，市场=虚拟
 * 世界购物/开店/广告。price=null。与邻件分工：warn 管警告
 * （不施加限制）、freeze 管冻结只读、ban 管封禁、kick 管
 * 群内移出、appeal/review 管申诉复核，本件专管限制种类/
 * 范围配对/期限/到期自动恢复/叠加上限。
 * 铁律：限制免费、买会员不能解除（nextStep 永不指商店卖
 * 解除）；自己大脑基础对话永不限（own brain first）；不删
 * 数据、自己知识照常可读写导出、私有永不公开；关高级开关
 * 期间已付天数顺延不吃，自动续费不因限制扣款变化；须明
 * 示原因+证据+通知+申诉，静默限制与公开示众拒绝；非严重
 * 类须先有警告记录（阶梯），严重类不许只限流了事须升级；
 * 权限看平台审核角色不看会员档，群主不能发平台限制、不
 * 能限自己、不能限平台管理员；期限有上限、到期自动恢复、
 * 同范围同种类活跃限制不重复叠。纯逻辑不联网不落库。 */
const { TIERS } = require('./tier_charts.js');
const SCOPES = ['account', 'matrix_social', 'market'];
const REASONS = ['spam', 'harassment', 'fraud', 'security_risk',
  'rule_violation', 'severe_illegal'];
const SEVERE = ['fraud', 'severe_illegal'];
const ACTOR_ROLES = ['platform_moderator', 'platform_admin'];
/* 限制种类与适用范围：基础大脑对话不在任何种类内 */
const KINDS = {
  rate_limit: ['account', 'matrix_social', 'market'],
  advanced_switch_off: ['account'],
  group_create_off: ['matrix_social'],
  group_post_off: ['matrix_social'],
  ai_partner_off: ['matrix_social'],
  meeting_off: ['matrix_social'],
  listing_off: ['market'],
  advertising_off: ['market'],
};
const DEFAULT_MAX_DAYS = 30;
const HARD_MAX_DAYS = 90;
const LONG_DAYS = 14;
const MAX_CONCURRENT = 3;
const DAY = 86400000;
function tierIndex(id) { const i = TIERS.findIndex(t => t.id === id); if (i < 0) throw new RangeError(`unknown tier: ${id}`); return i; }
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
function diffDays(a, b) { return Math.round((a - b) / DAY); }
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    restricted: false, ownBrainChat: true, dataAfter: 'writable_unchanged', ...extra };
}
function validateRestrictPolicy(p = {}) {
  const errors = [];
  if (p.chargeForRestrict || p.restrictFee) errors.push('restrict_must_be_free');
  if (p.liftByPurchase || p.sellLift) errors.push('lift_not_for_sale');
  if (p.restrictOwnBrain || p.brainChatOff) errors.push('own_brain_never_restricted');
  if (p.deleteDataOnRestrict) errors.push('own_data_unchanged');
  if (p.sharePrivateOnRestrict) errors.push('private_never_auto_shared');
  if (p.silentRestrict || p.notice === false) errors.push('notice_required');
  if (p.publicRestrict || p.publicShaming) errors.push('no_public_shaming');
  if (p.appealChannel === false) errors.push('appeal_channel_required');
  if (p.consumePaidDays) errors.push('paid_days_must_extend');
  if (p.indefiniteRestrict) errors.push('restrict_must_expire');
  if (p.groupOwnerPlatformRestrict) errors.push('group_owner_cannot_platform_restrict');
  const maxDays = p.maxRestrictDays === undefined ? DEFAULT_MAX_DAYS : p.maxRestrictDays;
  if (!Number.isInteger(maxDays) || maxDays < 1 || maxDays > HARD_MAX_DAYS) {
    errors.push('bad_max_restrict_days');
  }
  return { ok: errors.length === 0, errors, maxRestrictDays: maxDays, charge: 0, price: null };
}
function normalizeHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'history_unknown_refused' };
  for (const h of history) {
    if (!h || !isId(h.requestId) || !isId(h.targetUserId) ||
        !SCOPES.includes(h.scope) || !KINDS[h.kind] ||
        !['restricted', 'lifted', 'overturned'].includes(h.status) ||
        !Number.isInteger(h.durationDays) || h.durationDays < 1) {
      return { ok: false, reason: 'bad_history' };
    }
    const at = parseDate(h.restrictedAt);
    if (!at || at > today) return { ok: false, reason: 'bad_history' };
  }
  return { ok: true };
}
function isActive(h, today) {
  return h.status === 'restricted' &&
    diffDays(today, parseDate(h.restrictedAt)) < h.durationDays;
}
function restrictDecision(input = {}) {
  const pol = validateRestrictPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.actorId) || !isId(input.targetUserId) ||
      !isId(input.requestId)) return stop('invalid_id');
  tierIndex(input.targetTierId || 'free'); /* 高级会员不免限制也不加重 */
  if (input.actorId === input.targetUserId) return stop('cannot_restrict_self');
  if (!ACTOR_ROLES.includes(input.actorRole)) return stop('actor_not_authorized');
  if (input.targetRole === 'platform_admin' || input.targetIsAdmin === true) {
    return stop('cannot_restrict_platform_admin');
  }
  if (!SCOPES.includes(input.scope)) return stop('unknown_scope');
  if (input.kind === 'brain_chat_off' || input.kind === 'own_brain_off') {
    return stop('own_brain_never_restricted');
  }
  if (!KINDS[input.kind]) return stop('unknown_kind');
  if (!KINDS[input.kind].includes(input.scope)) return stop('kind_scope_mismatch');
  if (!REASONS.includes(input.reason)) return stop('reason_required');
  /* 严重类不许只限流了事：升级冻结/封禁复核 */
  if (SEVERE.includes(input.reason)) {
    return stop('severe_needs_escalation', { nextStep: 'escalation_review' });
  }
  /* 阶梯：非严重类须先警告，security_risk 可即时限流防扩散 */
  if (input.reason !== 'security_risk' && input.priorWarn !== true) {
    return stop('ladder_warn_required', { nextStep: 'warn_first' });
  }
  if (!isId(input.evidenceRef)) return stop('evidence_required');
  if (input.confirm !== true) return stop('confirm_required');
  const days = input.durationDays;
  if (!Number.isInteger(days) || days < 1 || days > pol.maxRestrictDays) {
    return stop('bad_duration_days', { maxRestrictDays: pol.maxRestrictDays });
  }
  if (days > LONG_DAYS &&
      (!isId(input.reviewerId) || input.reviewerId === input.actorId)) {
    return stop('second_reviewer_required');
  }
  const today = parseDate(input.today);
  if (!today) return stop('bad_today');
  const hist = normalizeHistory(input.history, today);
  if (!hist.ok) return stop(hist.reason);
  const dup = input.history.find(h => h.requestId === input.requestId && h.status === 'restricted');
  if (dup) {
    return { decision: 'already_restricted', ok: true, duplicate: true, charge: 0, price: null,
      restricted: true, ownBrainChat: true, dataAfter: 'writable_unchanged',
      appealable: true, idempotencyKey: `restrict:${input.actorId}:${input.requestId}` };
  }
  const active = input.history.filter(h => h.targetUserId === input.targetUserId && isActive(h, today));
  if (active.some(h => h.scope === input.scope && h.kind === input.kind)) {
    return stop('already_restricted_active', { duplicate: true });
  }
  if (active.length >= MAX_CONCURRENT) {
    return stop('concurrent_limit', { activeCount: active.length, nextStep: 'escalation_review' });
  }
  const advancedOff = input.kind === 'advanced_switch_off';
  return { decision: 'restrict_allowed', ok: true, duplicate: false, charge: 0, price: null,
    scope: input.scope, kind: input.kind, reason: input.reason,
    evidenceRef: input.evidenceRef, durationDays: days,
    expiresAt: new Date(today.getTime() + days * DAY).toISOString().slice(0, 10),
    autoRestore: true, noticeRequired: true, appealable: true,
    ownBrainChat: true, dataAfter: 'writable_unchanged', exportAllowed: true,
    privateShared: false, publicShaming: false,
    /* 关高级开关才顺延已付天数；纯限流不吃天数也不顺延 */
    paidDaysConsumed: false, paidDaysExtended: advancedOff,
    autoRenewPaused: false, liftByPurchase: false, nextStep: 'appeal',
    activeAfter: active.length + 1,
    idempotencyKey: `restrict:${input.actorId}:${input.requestId}` };
}
function restrictState(input = {}) {
  const today = parseDate(input.today);
  if (!today || !Array.isArray(input.history)) return { state: 'unknown' };
  const active = input.history.filter(h => h && KINDS[h.kind] &&
    parseDate(h.restrictedAt) && isActive(h, today));
  const expired = input.history.filter(h => h && h.status === 'restricted' &&
    parseDate(h.restrictedAt) && !isActive(h, today)).length;
  return { state: active.length > 0 ? 'restricted' : 'none',
    active: active.length, activeKinds: active.map(h => h.kind), expired };
}
function validateRestrictIntent(input = {}) {
  /* 限制处置未开 fail-closed，不冒充已能限制；解除不卖 */
  if (input.restrictOpen !== true) {
    return { ok: false, reason: 'restrict_not_open', nextStep: 'appeal' };
  }
  const d = restrictDecision(input);
  if (d.decision === 'already_restricted') {
    return { ok: false, reason: 'already_restricted', duplicate: true };
  }
  return d.ok ? { ok: true, decision: d.decision, kind: d.kind } : { ok: false, reason: d.reason };
}
function validateRestrictAction(input = {}) {
  const a = input.action;
  if (['restrict', 'list', 'appeal', 'lift'].includes(a)) {
    return { ok: true, action: a, appealable: true };
  }
  if (a === 'sell_lift') return { ok: false, reason: 'lift_not_for_sale' };
  if (a === 'brain_chat_off') return { ok: false, reason: 'own_brain_never_restricted' };
  if (a === 'delete_data') return { ok: false, reason: 'own_data_unchanged' };
  if (a === 'charge') return { ok: false, reason: 'restrict_must_be_free' };
  if (a === 'silent_restrict') return { ok: false, reason: 'notice_required' };
  if (a === 'public_restrict') return { ok: false, reason: 'no_public_shaming' };
  if (a === 'group_owner_restrict') return { ok: false, reason: 'group_owner_cannot_platform_restrict' };
  if (a === 'indefinite') return { ok: false, reason: 'restrict_must_expire' };
  return { ok: false, reason: 'unknown_action' };
}
module.exports = { validateRestrictPolicy, restrictDecision, restrictState,
  validateRestrictIntent, validateRestrictAction, SCOPES, REASONS, KINDS, ACTOR_ROLES };
