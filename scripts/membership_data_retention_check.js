'use strict';
/** membership_data_retention_check.js — 会员数据保留校验
 * （纯逻辑，图纸行:会员系统）
 * 与 account_deletion（用户主动删号）/data_export（导出带走）/
 * expiry_sweep（到期回收开关）分工：本件专管「会员到期/取消后
 * 用户数据保留多久、何时才许进入删除复核」，防到期即删数据、
 * 拿数据扣人质逼续费、保留期自己说了算、静默自动删除。
 * 铁律：
 *  - 数据主权在用户：到期回落免费数据保留，读取/导出永不挡；
 *  - 永不自动删除：保留期满只进入删除复核，deletionExecuted
 *    恒 false，真删除须另行明确流程（保留域）；
 *  - 保留期草案默认 365 天、宿主可配置 30–3650 天（未定版）；
 *    删除前预警草案默认 30 天、宿主可配置 7–90 天且小于保留期；
 *  - 法律保留（legalHold）期间永不进入删除复核；
 *  - 活跃会员/免费档数据永不因档位进入删除复核；
 *  - 管理员超集同路；矩阵社交 OFF_RESERVED 不解锁；
 *  - 入口个人中心永不去市场；price=null、sellable=0、charge=0；
 *    凭证字段递归拒绝只报字段名不回显。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const CATEGORIES = Object.freeze(['brain_articles', 'files',
  'settings', 'membership_history', 'developer_products',
  'billing_records']);
const STATUSES = Object.freeze(['active', 'expired_free',
  'cancelled', 'free']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv', 'iban',
  'authorization', 'bearer'];
const DAY_MS = 86400000;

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
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, deletionExecuted: false,
    readAllowed: true, exportAllowed: true,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function parseTime(v) {
  if (typeof v !== 'string' || !/(Z|[+-]\d{2}:?\d{2})$/.test(v))
    return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

function validateRetentionPolicy(p = {}) {
  const errors = [];
  if (p.deleteOnExpiry) errors.push('expiry_never_deletes_data');
  if (p.blockReadOrExportAfterExpiry)
    errors.push('read_export_never_blocked');
  if (p.autoDeleteAfterRetention)
    errors.push('retention_end_is_review_never_auto_delete');
  if (p.holdDataToForceRenewal)
    errors.push('data_never_hostage_for_renewal');
  if (p.includeMatrixSocial)
    errors.push('matrix_social_off_reserved');
  let retentionDays = 365;
  let warningDays = 30;
  if (p.retentionDays !== undefined) {
    if (!Number.isInteger(p.retentionDays) ||
        p.retentionDays < 30 || p.retentionDays > 3650)
      errors.push('retention_days_draft_30_to_3650');
    else retentionDays = p.retentionDays;
  }
  if (p.warningDays !== undefined) {
    if (!Number.isInteger(p.warningDays) ||
        p.warningDays < 7 || p.warningDays > 90)
      errors.push('warning_days_draft_7_to_90');
    else warningDays = p.warningDays;
  }
  if (!errors.length && warningDays >= retentionDays)
    errors.push('warning_must_be_shorter_than_retention');
  return { ok: errors.length === 0, errors,
    retentionDays, warningDays, draft: true,
    deletionExecuted: false, price: null, sellable: 0 };
}

function checkDataRetention(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field', { field: bad });
  const policy = validateRetentionPolicy(input.policy || {});
  if (!policy.ok)
    return stop('invalid_policy', { errors: policy.errors });
  if (!TIER_IDS.includes(input.tier))
    return stop('unknown_tier');
  if (!STATUSES.includes(input.status))
    return stop('unknown_status');
  if (input.venue !== undefined &&
      input.venue !== 'personal_center')
    return stop('retention_home_is_personal_center_never_market');
  const cats = input.categories;
  if (!Array.isArray(cats) || cats.length === 0)
    return stop('categories_required');
  const seen = new Set();
  let totalBytes = 0;
  for (const c of cats) {
    if (!c || !CATEGORIES.includes(c.category))
      return stop('unknown_category');
    if (seen.has(c.category)) return stop('duplicate_category');
    seen.add(c.category);
    if (!Number.isInteger(c.bytes) || c.bytes < 0)
      return stop('bytes_non_negative_integer');
    totalBytes += c.bytes;
  }
  if (input.declaredTotalBytes !== undefined &&
      input.declaredTotalBytes !== totalBytes)
    return stop('declared_total_mismatch',
      { derivedTotalBytes: totalBytes });
  const now = parseTime(input.now);
  if (now === null) return stop('now_with_timezone_required');
  const legalHold = input.legalHold === true;

  // 活跃/免费：永不进入删除复核
  if (input.status === 'active' || input.status === 'free') {
    if (input.declaredPhase !== undefined &&
        input.declaredPhase !== 'retained')
      return stop('active_or_free_never_deletion_review',
        { derivedPhase: 'retained' });
    return { ok: true, decision: 'allow', phase: 'retained',
      tier: input.tier, status: input.status, totalBytes,
      retentionDays: policy.retentionDays,
      warningDays: policy.warningDays, draft: true,
      deletionReviewEligible: false, deletionExecuted: false,
      readAllowed: true, exportAllowed: true, legalHold,
      charge: 0, price: null, sellable: 0,
      matrixSocial: 'OFF_RESERVED' };
  }

  const endedAt = parseTime(input.endedAt);
  if (endedAt === null)
    return stop('ended_at_with_timezone_required');
  if (endedAt > now) return stop('ended_at_in_future');
  const reviewAfter = endedAt + policy.retentionDays * DAY_MS;
  const warningFrom = reviewAfter - policy.warningDays * DAY_MS;
  const daysRemaining = Math.ceil((reviewAfter - now) / DAY_MS);
  let phase = 'retained';
  if (now >= reviewAfter) phase = 'deletion_review';
  else if (now >= warningFrom) phase = 'warning';
  if (legalHold && phase === 'deletion_review')
    phase = 'legal_hold';
  if (input.declaredPhase !== undefined &&
      input.declaredPhase !== phase)
    return stop('declared_phase_mismatch',
      { derivedPhase: phase });
  if (input.declaredDaysRemaining !== undefined &&
      input.declaredDaysRemaining !== daysRemaining)
    return stop('declared_days_remaining_mismatch',
      { derivedDaysRemaining: daysRemaining });
  if (input.declaredReviewAfter !== undefined &&
      parseTime(input.declaredReviewAfter) !== reviewAfter)
    return stop('declared_review_after_mismatch',
      { derivedReviewAfter: new Date(reviewAfter).toISOString() });
  return { ok: true, decision: 'allow', phase,
    tier: input.tier, status: input.status, totalBytes,
    retentionDays: policy.retentionDays,
    warningDays: policy.warningDays, draft: true,
    reviewAfter: new Date(reviewAfter).toISOString(),
    warningFrom: new Date(warningFrom).toISOString(),
    daysRemaining,
    deletionReviewEligible: phase === 'deletion_review',
    deletionExecuted: false,
    readAllowed: true, exportAllowed: true, legalHold,
    charge: 0, price: null, sellable: 0,
    matrixSocial: 'OFF_RESERVED' };
}

module.exports = { validateRetentionPolicy, checkDataRetention,
  CATEGORIES, STATUSES };
