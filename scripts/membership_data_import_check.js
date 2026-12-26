'use strict';
/** membership_data_import_check.js — 会员数据导入校验
 * （纯逻辑，图纸行:会员系统）
 * 与 membership_data_export（导出带走）/user_storage（存多少）/
 * product_security（商品扫描）分工：本件专管「用户把自己的
 * 数据导入大脑」，防导入被付费墙扣住、超容量硬塞、未扫描
 * 文件直入、覆盖已有数据不经同意、夹带他人数据/凭证。
 * 铁律：
 *  - 基础导入全档免费、永不付费墙/收费；免费档照样导入
 *    本人数据（容量内），管理员超集同路；
 *  - 只导入本人数据：类别只认清单，未知/重复判错；夹带
 *    他人数据判错，凭证字段递归拒绝只报字段名不回显；
 *  - 容量派生：现有用量+导入量不得超档位容量（4M/300M/
 *    1G/10G，管理员按高级），超了给派生剩余量，不硬塞、
 *    不静默截断；分片数按宿主分片大小派生；
 *  - 安全扫描必过：未扫描/扫描未过永不入库，隔离待查；
 *  - 覆盖已有数据须显式同意，默认合并保留两份；
 *  - 入口个人中心永不去市场，矩阵社交 OFF_RESERVED
 *    不解锁；本件只判定：imported=false、charge=0、
 *    price=null、sellable=0。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const CAPACITY_MB = Object.freeze({
  free: 4, entry: 300, medium: 1024, advanced: 10240 });
const CATEGORIES = Object.freeze(['profile', 'brain_articles',
  'files', 'settings', 'membership_history',
  'developer_products']);
const FORMATS = Object.freeze(['json', 'markdown', 'csv',
  'zip', 'text']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv', 'iban',
  'authorization', 'bearer'];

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
    price: null, sellable: 0, imported: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function validateImportPolicy(p = {}) {
  const errors = [];
  if (p.paywallBasicImport || p.chargeForImport)
    errors.push('basic_import_free_all_tiers');
  if (p.skipSecurityScan)
    errors.push('security_scan_never_skipped');
  if (p.overwriteByDefault)
    errors.push('overwrite_never_default');
  if (p.silentTruncateOverCapacity)
    errors.push('never_silently_truncate');
  let shardMB = 100;
  if (p.shardSizeMB !== undefined) {
    if (!Number.isInteger(p.shardSizeMB) ||
        p.shardSizeMB < 1 || p.shardSizeMB > 2048)
      errors.push('shard_size_out_of_bounds');
    else shardMB = p.shardSizeMB;
  }
  return { ok: errors.length === 0, errors, shardMB,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipDataImport(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_rejected',
    { field: bad });
  const pol = validateImportPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy',
    { errors: pol.errors });
  if (input.venue !== undefined &&
      input.venue !== 'personal_center')
    return stop('import_only_in_personal_center');
  if (!isId(input.userId)) return stop('user_id_required');
  if (!TIER_IDS.includes(input.tier))
    return stop('unknown_tier');
  if (input.ownerId !== undefined &&
      input.ownerId !== input.userId)
    return stop('only_own_data_may_be_imported');
  const items = input.items;
  if (!Array.isArray(items) || items.length === 0)
    return stop('items_required');
  const seenCats = new Set();
  let totalMB = 0;
  for (const it of items) {
    if (!it || !CATEGORIES.includes(it.category) ||
        seenCats.has(it.category))
      return stop('category_must_be_known_and_unique');
    seenCats.add(it.category);
    if (!FORMATS.includes(it.format))
      return stop('unknown_format');
    if (typeof it.sizeMB !== 'number' ||
        !Number.isFinite(it.sizeMB) || it.sizeMB < 0)
      return stop('size_must_be_non_negative_number');
    totalMB += it.sizeMB;
  }
  totalMB = Math.round(totalMB * 1000) / 1000;
  if (input.declaredTotalMB !== undefined &&
      input.declaredTotalMB !== totalMB)
    return stop('declared_total_must_match_derived',
      { derivedTotalMB: totalMB });
  const usedMB = input.currentUsageMB === undefined
    ? 0 : input.currentUsageMB;
  if (typeof usedMB !== 'number' ||
      !Number.isFinite(usedMB) || usedMB < 0)
    return stop('current_usage_must_be_non_negative_number');
  const capacityMB = CAPACITY_MB[input.isAdmin === true
    ? 'advanced' : input.tier];
  const remainingMB = Math.round(
    (capacityMB - usedMB) * 1000) / 1000;
  if (totalMB > remainingMB)
    return stop('import_exceeds_tier_capacity',
      { capacityMB, currentUsageMB: usedMB, remainingMB,
        derivedTotalMB: totalMB, action: 'shop' });
  if (input.scanStatus !== 'passed')
    return stop('security_scan_must_pass_before_import',
      { scanStatus: input.scanStatus || 'not_scanned',
        quarantined: true });
  const overwrites = input.overwritesExisting === true;
  if (overwrites && input.overwriteConsent !== true)
    return stop('overwrite_requires_explicit_consent');
  const shardCount = Math.max(1,
    Math.ceil(totalMB / pol.shardMB));
  if (input.declaredShardCount !== undefined &&
      input.declaredShardCount !== shardCount)
    return stop('declared_shards_must_match_derived',
      { derivedShardCount: shardCount });
  return { ok: true, decision: 'import_ready',
    userId: input.userId, tier: input.tier,
    isAdmin: input.isAdmin === true,
    categories: [...seenCats], totalMB, capacityMB,
    currentUsageMB: usedMB, remainingMB,
    remainingAfterMB: Math.round(
      (remainingMB - totalMB) * 1000) / 1000,
    shardCount, shardSizeMB: pol.shardMB,
    mergeMode: overwrites ? 'overwrite_consented' : 'merge_keep_both',
    venue: 'personal_center',
    charge: 0, price: null, sellable: 0, imported: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipDataImport,
  validateImportPolicy, CAPACITY_MB, CATEGORIES, FORMATS };
