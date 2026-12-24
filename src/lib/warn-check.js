'use strict';
/** warn_check.js — 平台警告校验（纯逻辑）
 * 阶梯处置第一步（警告→限流/关高级开关→冻结只读→封号）：
 * 本件只管警告本身。商店=买会员，市场=虚拟世界购物/开店/
 * 广告。price=null。与邻件分工：kick 管群内移出、freeze 管
 * 冻结只读、ban 管封禁、appeal/review 管申诉复核，本件专管
 * 警告（证据/通知/纠正通道/冷却防连发/阶梯计数/记录过期）。
 * 铁律：警告免费且本身不施加任何限制（不限流、不关开关、
 * 不删数据、不吃已付天数、不停自动续费）；须明示原因+证据
 * 引用+通知+申诉/纠正通道，静默警告与公开示众拒绝；买会
 * 员不能消警告记录（nextStep 永不指商店卖消除）；确认收到
 * ≠认罪，申诉通道照开；严重类（fraud/severe_illegal）不
 * 许只警告了事，须升级复核；权限看平台审核角色不看会员
 * 档，群主不能发平台警告、不能警告自己、不能警告平台管
 * 理员；同因警告有冷却防连发骚扰，记录有保留期、过期不
 * 计入阶梯。纯逻辑不联网不落库不真发警告。 */
const { TIERS } = require('./tier_charts.js');
const SCOPES = ['account', 'matrix_social', 'market'];
const REASONS = ['spam', 'harassment', 'fraud', 'security_risk',
  'rule_violation', 'severe_illegal'];
const SEVERE = ['fraud', 'severe_illegal'];
const ACTOR_ROLES = ['platform_moderator', 'platform_admin'];
const DEFAULT_COOLDOWN_DAYS = 7;
const DEFAULT_RETENTION_DAYS = 180;
const HARD_MAX_RETENTION_DAYS = 365;
const LADDER_WINDOW_DAYS = 90;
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
    warned: false, restrictionApplied: false, dataAfter: 'writable_unchanged', ...extra };
}
function validateWarnPolicy(p = {}) {
  const errors = [];
  if (p.chargeForWarn || p.warnFee) errors.push('warn_must_be_free');
  if (p.eraseWarnByPurchase || p.sellWarnRemoval) errors.push('warn_removal_not_for_sale');
  if (p.restrictOnWarn || p.limitOnWarn) errors.push('warn_applies_no_restriction');
  if (p.deleteDataOnWarn) errors.push('own_data_unchanged');
  if (p.silentWarn || p.notice === false) errors.push('notice_required');
  if (p.publicWarn || p.publicShaming) errors.push('no_public_shaming');
  if (p.appealChannel === false) errors.push('appeal_channel_required');
  if (p.consumePaidDays) errors.push('paid_days_untouched');
  if (p.pauseAutoRenewOnWarn) errors.push('auto_renew_unchanged');
  if (p.groupOwnerPlatformWarn) errors.push('group_owner_cannot_platform_warn');
  if (p.indefiniteRecord) errors.push('record_must_expire');
  const cooldown = p.cooldownDays === undefined ? DEFAULT_COOLDOWN_DAYS : p.cooldownDays;
  if (!Number.isInteger(cooldown) || cooldown < 0 || cooldown > 90) errors.push('bad_cooldown_days');
  const retention = p.retentionDays === undefined ? DEFAULT_RETENTION_DAYS : p.retentionDays;
  if (!Number.isInteger(retention) || retention < 1 || retention > HARD_MAX_RETENTION_DAYS) {
    errors.push('bad_retention_days');
  }
  return { ok: errors.length === 0, errors, cooldownDays: cooldown,
    retentionDays: retention, charge: 0, price: null };
}
function normalizeHistory(history, today) {
  if (!Array.isArray(history)) return { ok: false, reason: 'history_unknown_refused' };
  for (const h of history) {
    if (!h || !isId(h.requestId) || !isId(h.targetUserId) ||
        !SCOPES.includes(h.scope) || !REASONS.includes(h.reason) ||
        !['warned', 'overturned'].includes(h.status)) {
      return { ok: false, reason: 'bad_history' };
    }
    const at = parseDate(h.warnedAt);
    if (!at || at > today) return { ok: false, reason: 'bad_history' };
  }
  return { ok: true };
}
function warnDecision(input = {}) {
  const pol = validateWarnPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.actorId) || !isId(input.targetUserId) ||
      !isId(input.requestId)) return stop('invalid_id');
  tierIndex(input.targetTierId || 'free'); /* 档位只校验存在，高级会员不免警告也不加重 */
  if (input.actorId === input.targetUserId) return stop('cannot_warn_self');
  if (!ACTOR_ROLES.includes(input.actorRole)) return stop('actor_not_authorized');
  if (input.targetRole === 'platform_admin' || input.targetIsAdmin === true) {
    return stop('cannot_warn_platform_admin');
  }
  if (!SCOPES.includes(input.scope)) return stop('unknown_scope');
  if (!REASONS.includes(input.reason)) return stop('reason_required');
  /* 严重类不许只警告了事：升级冻结/封禁复核，不在本件放行 */
  if (SEVERE.includes(input.reason)) {
    return stop('severe_needs_escalation', { nextStep: 'escalation_review' });
  }
  if (!isId(input.evidenceRef)) return stop('evidence_required');
  if (input.confirm !== true) return stop('confirm_required');
  const today = parseDate(input.today);
  if (!today) return stop('bad_today');
  const hist = normalizeHistory(input.history, today);
  if (!hist.ok) return stop(hist.reason);
  const dup = input.history.find(h => h.requestId === input.requestId && h.status === 'warned');
  if (dup) {
    return { decision: 'already_warned', ok: true, duplicate: true, charge: 0, price: null,
      warned: true, restrictionApplied: false, dataAfter: 'writable_unchanged',
      appealable: true, idempotencyKey: `warn:${input.actorId}:${input.requestId}` };
  }
  /* 有效记录：未推翻且未过保留期；过期/推翻不计阶梯 */
  const effective = input.history.filter(h => h.targetUserId === input.targetUserId &&
    h.status === 'warned' && diffDays(today, parseDate(h.warnedAt)) < pol.retentionDays);
  /* 冷却：同范围同因冷却期内不连发，防警告骚扰 */
  const recent = effective.find(h => h.scope === input.scope && h.reason === input.reason &&
    diffDays(today, parseDate(h.warnedAt)) < pol.cooldownDays);
  if (recent) return stop('warn_cooldown', { duplicate: true, cooldownDays: pol.cooldownDays });
  const priorInWindow = effective.filter(h =>
    diffDays(today, parseDate(h.warnedAt)) < LADDER_WINDOW_DAYS).length;
  const level = Math.min(3, priorInWindow + 1);
  return { decision: 'warn_allowed', ok: true, duplicate: false, charge: 0, price: null,
    scope: input.scope, reason: input.reason, evidenceRef: input.evidenceRef,
    level, priorWarnCount: priorInWindow,
    /* 第三次起建议升级限流复核，但警告本身仍不施加限制 */
    escalationSuggested: level >= 3,
    nextStep: level >= 3 ? 'limit_review' : 'none',
    noticeRequired: true, appealable: true, correctionChannel: true,
    restrictionApplied: false, dataAfter: 'writable_unchanged',
    paidDaysConsumed: false, autoRenewPaused: false, eraseByPurchase: false,
    publicShaming: false, retentionDays: pol.retentionDays,
    idempotencyKey: `warn:${input.actorId}:${input.requestId}` };
}
function warnState(input = {}) {
  const today = parseDate(input.today);
  if (!today || !Array.isArray(input.history)) return { state: 'unknown' };
  const retention = validateWarnPolicy(input.policy || {}).retentionDays;
  const effective = input.history.filter(h => h && h.status === 'warned' &&
    parseDate(h.warnedAt) && diffDays(today, parseDate(h.warnedAt)) < retention).length;
  const overturned = input.history.filter(h => h && h.status === 'overturned').length;
  return { state: effective > 0 ? 'warned' : 'none', effective, overturned };
}
function validateWarnIntent(input = {}) {
  /* 警告处置未开 fail-closed，不冒充已能发警告；消除不卖 */
  if (input.warnOpen !== true) {
    return { ok: false, reason: 'warn_not_open', nextStep: 'appeal' };
  }
  const d = warnDecision(input);
  if (d.decision === 'already_warned') return { ok: false, reason: 'already_warned', duplicate: true };
  return d.ok ? { ok: true, decision: d.decision, level: d.level } : { ok: false, reason: d.reason };
}
function validateWarnAction(input = {}) {
  const a = input.action;
  if (['warn', 'list', 'appeal', 'acknowledge'].includes(a)) {
    /* acknowledge 只确认收到，不等于认罪，申诉照开 */
    return { ok: true, action: a, appealable: true, admission: false };
  }
  if (a === 'sell_warn_removal') return { ok: false, reason: 'warn_removal_not_for_sale' };
  if (a === 'restrict') return { ok: false, reason: 'warn_applies_no_restriction' };
  if (a === 'delete_data') return { ok: false, reason: 'own_data_unchanged' };
  if (a === 'charge') return { ok: false, reason: 'warn_must_be_free' };
  if (a === 'silent_warn') return { ok: false, reason: 'notice_required' };
  if (a === 'public_warn') return { ok: false, reason: 'no_public_shaming' };
  if (a === 'group_owner_warn') return { ok: false, reason: 'group_owner_cannot_platform_warn' };
  return { ok: false, reason: 'unknown_action' };
}
module.exports = { validateWarnPolicy, warnDecision, warnState,
  validateWarnIntent, validateWarnAction, SCOPES, REASONS, ACTOR_ROLES };
