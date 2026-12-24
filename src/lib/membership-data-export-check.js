'use strict';
/** membership_data_export_check.js — 会员数据导出校验
 * （纯逻辑，图纸行:会员系统）
 * 与 account_deletion（删号前导出）/user_storage（存多少）/
 * share（分享给他人）/personal_center（入口在哪）分工：本件
 * 专管「用户把自己的数据导出带走」的资格判定，防数据被
 * 会员档位扣为人质、防导出夹带他人数据与凭证。
 * 铁律：
 *  - 数据主权在用户：基础导出全档免费、永不付费墙、永不
 *    收费，免费档/到期回落免费档照样导出，管理员超集同路；
 *  - 只导出本人数据：类别只认宿主清单，夹带他人原始数据、
 *    凭证/Key/密码字段递归拒绝只报字段名，导出不删原数据；
 *  - 大数据不许以「太大」拒绝：按宿主分片大小派生分片数，
 *    分片打包；总量派生复算，声明对不上判错给派生值；
 *  - 防滥用频控有界（草案默认间隔 24 小时、宿主可配置
 *    0–168，未定版不冒充承诺），删号/法律用途永不被频控
 *    挡；下载链接有效期有界（草案默认 72 小时、宿主可
 *    配置 1–168），过期重新申请不收费；
 *  - 导出前须新鲜身份复核（草案默认 30 分钟内、宿主可
 *    配置 5–120），被封账号照样可导出本人数据走申诉；
 *  - 入口在个人中心永不去市场，矩阵社交 OFF_RESERVED
 *    不解锁；price=null、sellable=0、charge=0。本件只
 *    判定不打包不发链接不落库。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const ALLOWED_CATEGORIES = Object.freeze(['profile',
  'brain_articles', 'files', 'settings', 'membership_history',
  'developer_products']);
const DEFAULT_MIN_INTERVAL_HOURS = 24;
const DEFAULT_LINK_TTL_HOURS = 72;
const DEFAULT_REVERIFY_MINUTES = 30;
const DEFAULT_PART_BYTES = 100 * 1024 * 1024;
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization',
  'bearer', 'sessionToken', 'cookie', 'privateKey'];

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
    price: null, sellable: 0, destination: 'personal_center',
    exportGranted: false, originalDataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function parseTime(v) {
  if (typeof v !== 'string' || !/(Z|[+-]\d{2}:?\d{2})$/.test(v))
    return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}
function boundedInt(p, key, def, lo, hi, errors) {
  if (p[key] === undefined) return def;
  if (!Number.isInteger(p[key]) || p[key] < lo || p[key] > hi) {
    errors.push(key + '_out_of_bounds');
    return def;
  }
  return p[key];
}
function validateExportPolicy(p = {}) {
  const errors = [];
  if (p.paywallBasicExport) errors.push('basic_export_never_paywalled');
  if (p.chargeForExport) errors.push('export_never_charged');
  if (p.deleteOriginalAfterExport)
    errors.push('export_never_deletes_original');
  if (p.includeCredentials) errors.push('credentials_never_exported');
  if (p.includeOtherUsersData)
    errors.push('other_users_data_never_exported');
  if (p.blockExpiredMembers)
    errors.push('expired_member_still_exports_own_data');
  const minIntervalHours = boundedInt(p, 'minIntervalHours',
    DEFAULT_MIN_INTERVAL_HOURS, 0, 168, errors);
  const linkTtlHours = boundedInt(p, 'linkTtlHours',
    DEFAULT_LINK_TTL_HOURS, 1, 168, errors);
  const reverifyMinutes = boundedInt(p, 'reverifyMinutes',
    DEFAULT_REVERIFY_MINUTES, 5, 120, errors);
  let partBytes = DEFAULT_PART_BYTES;
  if (p.partBytes !== undefined) {
    if (!Number.isInteger(p.partBytes) ||
        p.partBytes < 1024 * 1024 ||
        p.partBytes > 2 * 1024 * 1024 * 1024)
      errors.push('part_bytes_out_of_bounds');
    else partBytes = p.partBytes;
  }
  return { ok: errors.length === 0, errors, minIntervalHours,
    linkTtlHours, reverifyMinutes, partBytes,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipDataExport(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_rejected', { field: bad });
  const pol = validateExportPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (input.venue !== undefined && input.venue !== 'personal_center')
    return stop('export_only_in_personal_center_never_market');
  if (!isId(input.accountId)) return stop('account_id_required');
  if (!TIER_IDS.includes(input.tier)) return stop('unknown_tier');
  if (input.includesOtherUsersData)
    return stop('other_users_data_never_exported');
  if (!Array.isArray(input.categories) ||
      input.categories.length === 0)
    return stop('export_categories_required');
  const seenCat = new Set();
  let derivedTotalBytes = 0;
  for (const c of input.categories) {
    if (!c || !ALLOWED_CATEGORIES.includes(c.id) ||
        seenCat.has(c.id) || !Number.isInteger(c.bytes) ||
        c.bytes < 0)
      return stop('export_category_invalid');
    seenCat.add(c.id);
    derivedTotalBytes += c.bytes;
  }
  if (input.declaredTotalBytes !== undefined &&
      input.declaredTotalBytes !== derivedTotalBytes)
    return stop('declared_total_bytes_mismatch',
      { derivedTotalBytes });
  const requestedAt = parseTime(input.requestedAt);
  const verifiedAt = parseTime(input.identityVerifiedAt);
  if (requestedAt === null || verifiedAt === null)
    return stop('timezone_aware_times_required');
  if (verifiedAt > requestedAt)
    return stop('identity_verification_in_future');
  if (requestedAt - verifiedAt > pol.reverifyMinutes * 60000)
    return stop('fresh_identity_reverification_required',
      { reverifyMinutes: pol.reverifyMinutes });
  const essential = input.purpose === 'account_deletion' ||
    input.purpose === 'legal';
  if (input.purpose !== undefined && !essential &&
      input.purpose !== 'portability' && input.purpose !== 'backup')
    return stop('unknown_export_purpose');
  if (!essential && input.lastExportAt !== undefined &&
      input.lastExportAt !== null) {
    const lastAt = parseTime(input.lastExportAt);
    if (lastAt === null) return stop('timezone_aware_times_required');
    if (lastAt > requestedAt) return stop('last_export_in_future');
    const eligibleAt = lastAt + pol.minIntervalHours * 3600000;
    if (requestedAt < eligibleAt)
      return stop('export_rate_limited', {
        eligibleAt: new Date(eligibleAt).toISOString(),
        essentialExportNeverRateLimited: true });
  }
  const derivedParts = Math.max(1,
    Math.ceil(derivedTotalBytes / pol.partBytes));
  if (input.declaredParts !== undefined &&
      input.declaredParts !== derivedParts)
    return stop('declared_parts_mismatch', { derivedParts });
  return { ok: true, decision: 'ready_to_export', charge: 0,
    price: null, sellable: 0, destination: 'personal_center',
    exportGranted: false, tier: input.tier,
    isAdmin: !!input.isAdmin, essential: !!essential,
    derivedTotalBytes, derivedParts, partBytes: pol.partBytes,
    linkExpiresAt: new Date(
      requestedAt + pol.linkTtlHours * 3600000).toISOString(),
    originalDataRetained: true, credentialsIncluded: false,
    otherUsersDataIncluded: false, matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipDataExport, validateExportPolicy,
  ALLOWED_CATEGORIES, DEFAULT_MIN_INTERVAL_HOURS,
  DEFAULT_LINK_TTL_HOURS, DEFAULT_REVERIFY_MINUTES,
  DEFAULT_PART_BYTES };
