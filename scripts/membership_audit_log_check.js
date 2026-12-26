'use strict';
/** membership_audit_log_check.js — 会员审计日志校验
 * （纯逻辑，图纸行:会员系统）
 * 与 personal_center（入口）/membership_data_export
 * （导出带走）/account_center（账号中心）分工：
 * 本件专管「本人账号活动/安全审计日志能看多久」，
 * 防拿安全记录当付费墙、看他人原始数据、藏安全事件、
 * 静默截断历史冒充全量。
 * 铁律：
 *  - 基础安全事件（登录/改密/付款/会员变更/安全告警）
 *    全档免费可看，永不付费墙；扩展历史保留期按档
 *    草案 free30/entry90/medium365/advanced730 天，
 *    宿主可配置（未定版不冒充承诺）；
 *  - 只看本人日志：管理员超集同路看自己，永不看
 *    他人原始数据（数据主权）；原始 IP 永不暴露，
 *    只给脱敏形式；
 *  - 请求天数超保留期：有效天数派生复算并明示截断，
 *    声明对不上即停，不静默截断冒充全量；
 *  - 类别只认清单，未知/重复判错；本人导出全档免费；
 *  - 入口个人中心永不去市场，矩阵社交 OFF_RESERVED；
 *    price=null、sellable=0；凭证字段递归拒绝只报
 *    字段名不回显。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const DRAFT_RETENTION_DAYS = Object.freeze({
  free: 30, entry: 90, medium: 365, advanced: 730 });
const ESSENTIAL = Object.freeze(['login', 'password_change',
  'payment', 'membership_change', 'security_alert']);
const EXTENDED = Object.freeze(['api_usage', 'export',
  'sharing_change', 'settings_change']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv', 'iban',
  'authorization', 'bearer', 'rawIp', 'ipAddress'];
function findForbidden(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason,
    auditLogDelivered: false, charge: 0, price: null,
    sellable: 0, matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateAuditLogPolicy(p = {}) {
  const errors = [];
  if (p.paywallBasicSecurityEvents)
    errors.push('basic_security_events_never_paywalled');
  if (p.adminCanViewOthersRawLogs)
    errors.push('admin_never_views_others_raw_data');
  if (p.sellAuditData || p.shareAuditDataForAds)
    errors.push('audit_data_never_sold_or_used_for_ads');
  if (p.hideSecurityEvents)
    errors.push('security_events_never_hidden');
  if (p.exposeRawIp)
    errors.push('raw_ip_never_exposed_masked_only');
  if (p.silentTruncation)
    errors.push('truncation_must_be_disclosed');
  const retention = { ...DRAFT_RETENTION_DAYS };
  if (p.retentionDaysByTier !== undefined) {
    if (!p.retentionDaysByTier ||
        typeof p.retentionDaysByTier !== 'object' ||
        Array.isArray(p.retentionDaysByTier))
      errors.push('retention_by_tier_must_be_object');
    else {
      for (const [tier, days] of
          Object.entries(p.retentionDaysByTier)) {
        if (!TIER_IDS.includes(tier))
          errors.push('retention_unknown_tier');
        else if (!Number.isInteger(days) ||
            days < 7 || days > 3650)
          errors.push('retention_days_integer_7_3650');
        else retention[tier] = days;
      }
    }
  }
  // 保留期随档不倒退：高档不得比低档短
  for (let i = 1; i < TIER_IDS.length; i++) {
    if (retention[TIER_IDS[i]] < retention[TIER_IDS[i - 1]])
      errors.push('retention_must_not_shrink_with_tier');
  }
  return { ok: errors.length === 0, errors, retention,
    retentionIsDraft: p.retentionDaysByTier === undefined };
}
function checkAuditLog(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateAuditLogPolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_audit_log_policy',
    { errors: policy.errors });
  if (!TIER_IDS.includes(input.tier))
    return stop('unknown_tier');
  if (input.venue !== undefined &&
      input.venue !== 'personal_center')
    return stop('audit_log_entry_personal_center_only');
  if (typeof input.ownerId !== 'string' || !input.ownerId ||
      typeof input.requesterId !== 'string' ||
      !input.requesterId)
    return stop('owner_and_requester_required');
  if (input.ownerId !== input.requesterId)
    return stop('own_audit_log_only_data_sovereignty');
  if (input.includeRawIp)
    return stop('raw_ip_never_exposed_masked_only');
  const cats = input.categories === undefined
    ? [...ESSENTIAL] : input.categories;
  if (!Array.isArray(cats) || cats.length === 0)
    return stop('categories_non_empty_array_required');
  if (new Set(cats).size !== cats.length)
    return stop('categories_must_not_repeat');
  const unknown = cats.filter((c) =>
    !ESSENTIAL.includes(c) && !EXTENDED.includes(c));
  if (unknown.length)
    return stop('unknown_category', { unknown });
  const requestedDays = input.requestedDays === undefined
    ? policy.retention[input.tier] : input.requestedDays;
  if (!Number.isInteger(requestedDays) || requestedDays <= 0)
    return stop('requested_days_positive_integer');
  const retentionDays = input.isAdmin
    ? policy.retention.advanced
    : policy.retention[input.tier];
  const effectiveDays = Math.min(requestedDays, retentionDays);
  if (input.declaredEffectiveDays !== undefined &&
      input.declaredEffectiveDays !== effectiveDays)
    return stop('declared_effective_days_mismatch',
      { derived: effectiveDays });
  const truncated = requestedDays > retentionDays;
  return { ok: true,
    decision: 'audit_log_view_allowed',
    tier: input.tier,
    isAdmin: input.isAdmin === true,
    categories: cats,
    essentialIncluded: cats.some((c) =>
      ESSENTIAL.includes(c)),
    basicSecurityFree: true,
    retentionDays,
    retentionIsDraft: policy.retentionIsDraft,
    requestedDays, effectiveDays, truncated,
    truncationNoticeRequired: truncated,
    ipDisplay: 'masked_only',
    exportOwnLogFree: true,
    venue: 'personal_center',
    auditLogDelivered: false,
    charge: 0, price: null, sellable: 0,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { DRAFT_RETENTION_DAYS, ESSENTIAL, EXTENDED,
  validateAuditLogPolicy, checkAuditLog };
