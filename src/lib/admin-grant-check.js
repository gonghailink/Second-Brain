'use strict';
/** admin_grant_check.js — 管理员赠送/补偿开通校验（纯逻辑）
 * 会员管理下一步（2026-12-24 定版后）：与 activation_check
 * （付费开通须支付确认）/ entitlement（单项功能授权）分工，
 * 本件专管平台管理员手工赠送会员档（补偿/客服/试用延长/
 * 合作/内测）。铁律：只许平台管理员、不得给自己赠、必须
 * 有理由码+实文+审计号+通知用户（不许静默赠送）、必须有
 * 到期日（不许永久赠送，时长上限宿主可配置默认 90 天）、
 * 不向用户收费、赠送档与付费档取高不降档、付费到期日原
 * 样保留不被赠送吞掉、撤销赠送回落付费档（无付费才回免
 * 费）数据保留、平台保留开关压顶（赠高级也打不开矩阵）、
 * 管理员本人超集不需要赠送。开通即开开关复用
 * membership_switch_check 派生。本件不联网不落库不真开通
 * 不扣款，price=null、sellable=0。 */
const { TIERS } = require('./tier_charts.js');
const { deriveMembershipSwitches } = require('./membership_switch_check.js');

const GRANT_REASONS = Object.freeze(['compensation', 'support',
  'trial_extension', 'partner', 'internal_test']);
const DEFAULT_MAX_GRANT_DAYS = 90;
const DAY = 86400000;
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'secret', 'token', 'password',
  'authorization', 'bearer', 'cardNumber', 'card_number', 'cvv', 'bankAccount'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, granted: false, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function findForbidden(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(obj[k]);
    if (hit) return hit;
  }
  return null;
}
function tierIndex(id) { return TIERS.findIndex((t) => t.id === id); }

function validateAdminGrantPolicy(p = {}) {
  const errors = [];
  if (p.selfGrantAllowed) errors.push('no_self_grant');
  if (p.permanentGrantAllowed) errors.push('grant_must_expire');
  if (p.silentGrantAllowed) errors.push('grant_must_notify_user');
  if (p.grantWithoutAuditAllowed) errors.push('grant_requires_audit');
  if (p.chargeUserForGrant) errors.push('grant_never_charges_user');
  if (p.grantBypassesReservedOff) errors.push('platform_reserved_switch_highest');
  if (p.grantOverwritesPaid) errors.push('paid_tier_and_expiry_preserved');
  if (p.revokeDeletesData) errors.push('revoke_keeps_data');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}

/** 有效档派生：付费档（未到期）与生效赠送取高，来源明标。 */
function deriveEffectiveTier(input = {}) {
  const now = parseTime(input.now);
  if (now === null) return stop('invalid_now');
  let paidTier = input.paidTier || 'free';
  if (tierIndex(paidTier) < 0) return stop('unknown_tier');
  const paidExp = parseTime(input.paidExpiresAt);
  if (paidTier !== 'free' && (paidExp === null || paidExp <= now)) paidTier = 'free';
  const grants = Array.isArray(input.grants) ? input.grants : [];
  let grantTier = 'free';
  const activeGrantIds = [];
  for (const g of grants) {
    if (!g || tierIndex(g.tier) < 0) return stop('unknown_grant_tier');
    const s = parseTime(g.startsAt); const e = parseTime(g.expiresAt);
    if (s === null || e === null || e <= s) return stop('invalid_grant_window');
    if (!g.revoked && s <= now && now < e) {
      activeGrantIds.push(g.grantId || null);
      if (tierIndex(g.tier) > tierIndex(grantTier)) grantTier = g.tier;
    }
  }
  const eff = tierIndex(grantTier) > tierIndex(paidTier) ? grantTier : paidTier;
  const source = eff === 'free' ? 'free'
    : tierIndex(grantTier) > tierIndex(paidTier) ? 'admin_grant'
    : tierIndex(paidTier) > tierIndex(grantTier) ? 'paid' : 'paid_and_grant';
  return { decision: 'effective_tier', ok: true, effectiveTier: eff,
    paidTier, grantTier, source, activeGrantIds,
    paidExpiresAt: input.paidExpiresAt || null,
    charge: 0, price: null, sellable: 0 };
}

/** 赠送意图判定：全闸过才给 grant_intent，落库不在本件。 */
function checkAdminGrant(input = {}) {
  const cred = findForbidden(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateAdminGrantPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.actorId) || !isId(input.targetUserId) || !isId(input.grantId)) {
    return stop('missing_ids');
  }
  if (input.actorRole !== 'platform_admin') return stop('platform_admin_only');
  if (input.actorId === input.targetUserId) return stop('no_self_grant');
  if (input.targetIsAdmin) return stop('admin_superset_no_grant_needed');
  if (tierIndex(input.tier) < 0) return stop('unknown_tier');
  if (input.tier === 'free') return stop('grant_paid_tier_only');
  if (!GRANT_REASONS.includes(input.reasonCode)) {
    return stop('unknown_reason_code', { allowedReasons: [...GRANT_REASONS] });
  }
  if (!isId(input.reasonText)) return stop('reason_text_required');
  if (!isId(input.auditId)) return stop('grant_requires_audit');
  if (input.notifyUser !== true) return stop('grant_must_notify_user');
  const starts = parseTime(input.startsAt); const expires = parseTime(input.expiresAt);
  if (starts === null || expires === null) return stop('grant_must_expire');
  if (expires <= starts) return stop('invalid_grant_window');
  const maxDays = input.maxGrantDays === undefined
    ? DEFAULT_MAX_GRANT_DAYS : input.maxGrantDays;
  if (!Number.isInteger(maxDays) || maxDays <= 0 || maxDays > 365) {
    return stop('invalid_max_grant_days');
  }
  if (expires - starts > maxDays * DAY) return stop('grant_duration_over_limit', { maxDays });
  const existing = Array.isArray(input.existingGrantIds) ? input.existingGrantIds : [];
  if (existing.includes(input.grantId)) return stop('duplicate_grant_id');
  const eff = deriveEffectiveTier({ now: input.startsAt,
    paidTier: input.paidTier, paidExpiresAt: input.paidExpiresAt,
    grants: [{ grantId: input.grantId, tier: input.tier,
      startsAt: input.startsAt, expiresAt: input.expiresAt }] });
  if (!eff.ok) return eff;
  const derived = deriveMembershipSwitches({ tier: eff.effectiveTier,
    platformSwitches: input.platformSwitches || {} });
  if (!derived.ok) return derived;
  return { decision: 'grant_intent', ok: true, granted: false,
    grantId: input.grantId, tier: input.tier, reasonCode: input.reasonCode,
    startsAt: input.startsAt, expiresAt: input.expiresAt,
    effectiveTier: eff.effectiveTier, effectiveSource: eff.source,
    paidTierPreserved: eff.paidTier, paidExpiresAt: eff.paidExpiresAt,
    notifyUser: true, auditId: input.auditId,
    switches: derived.switches, onCount: derived.onCount,
    reservedOffCount: derived.reservedOffCount,
    charge: 0, price: null, sellable: 0 };
}

/** 撤销赠送：回落付费档，数据保留，须审计+通知。 */
function checkAdminGrantRevoke(input = {}) {
  const cred = findForbidden(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.actorId) || !isId(input.targetUserId) || !isId(input.grantId)) {
    return stop('missing_ids');
  }
  if (input.actorRole !== 'platform_admin') return stop('platform_admin_only');
  if (!isId(input.auditId)) return stop('grant_requires_audit');
  if (!isId(input.reasonText)) return stop('reason_text_required');
  if (input.notifyUser !== true) return stop('grant_must_notify_user');
  const grants = (Array.isArray(input.grants) ? input.grants : [])
    .map((g) => (g && g.grantId === input.grantId ? { ...g, revoked: true } : g));
  if (!grants.some((g) => g && g.grantId === input.grantId)) {
    return stop('unknown_grant_id');
  }
  const eff = deriveEffectiveTier({ now: input.now, paidTier: input.paidTier,
    paidExpiresAt: input.paidExpiresAt, grants });
  if (!eff.ok) return eff;
  return { decision: 'revoke_intent', ok: true, grantId: input.grantId,
    effectiveTierAfter: eff.effectiveTier, effectiveSource: eff.source,
    dataRetained: true, notifyUser: true, auditId: input.auditId,
    charge: 0, price: null, sellable: 0 };
}

module.exports = { GRANT_REASONS, DEFAULT_MAX_GRANT_DAYS,
  validateAdminGrantPolicy, deriveEffectiveTier,
  checkAdminGrant, checkAdminGrantRevoke };
