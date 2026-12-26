'use strict';
/** membership_offline_access_check.js — 会员离线访问校验
 * （纯逻辑，图纸行:会员系统）
 * 与 membership_data_export（导出带走）/download（下载）/
 * membership_concurrent_session（同时在线设备）/
 * membership_data_retention（到期保留）分工：
 * 本件专管「本人大脑数据离线缓存到自己设备」，
 * 防基础离线被付费墙扣住、缓存他人数据、明文落盘、
 * 离线编辑静默覆盖线上版、到期静默删本地数据。
 * 铁律：
 *  - 数据主权在用户：基础离线访问全档可用，免费档
 *    不排除；离线只缓存本人类别，永不缓存他人数据、
 *    矩阵社交内容（OFF_RESERVED）、凭证；
 *  - 离线缓存上限由档位容量派生：草案默认容量
 *    50%、宿主可配置 10–100%（未定版不冒充承诺），
 *    管理员超集按高级容量同路；总量/剩余/超额全
 *    派生复算，声明对不上即停并回派生值；
 *  - 落盘必须加密且绑定本人设备，未加密/未绑定
 *    一律不许缓存；登出/封号须远程擦除离线副本；
 *  - 离线编辑回线同步永不静默覆盖：冲突保留两份
 *    由用户选，策略层 silentOverwrite 全拒；
 *  - 到期回落免费：超免费上限的缓存只进入待清理
 *    提示（宽限草案默认 30 天、宿主可配置 0–90），
 *    永不静默自动删除，线上数据保留不变；
 *  - 入口个人中心永不去市场，升级去商店；
 *    price=null、sellable=0；凭证字段递归拒绝
 *    只报字段名不回显。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const STORAGE_MB = Object.freeze({
  free: 4, entry: 300, medium: 1024, advanced: 10240 });
const CATEGORIES = Object.freeze(['profile',
  'brain_articles', 'files', 'settings',
  'membership_history', 'developer_products']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv',
  'iban', 'authorization', 'bearer'];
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
    cached: false, charge: 0, price: null, sellable: 0,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateOfflinePolicy(p = {}) {
  const errors = [];
  if (p.paywallBasicOffline || p.freeTierExcluded)
    errors.push('basic_offline_never_paywalled');
  if (p.cacheOthersData || p.includesMatrixSocial)
    errors.push('offline_own_data_only_matrix_off');
  if (p.plaintextAllowed || p.unboundDeviceAllowed)
    errors.push('offline_must_be_encrypted_device_bound');
  if (p.silentOverwrite || p.lastWriteWinsSilent)
    errors.push('offline_conflict_never_silent_overwrite');
  if (p.silentAutoDeleteOnExpiry || p.deleteOnlineOnExpiry)
    errors.push('expiry_never_silent_delete');
  if (p.noRemoteWipe)
    errors.push('logout_ban_remote_wipe_required');
  let capPct = 50;
  if (p.capPctOfStorage !== undefined) {
    if (!Number.isInteger(p.capPctOfStorage) ||
        p.capPctOfStorage < 10 || p.capPctOfStorage > 100)
      errors.push('cap_pct_must_be_integer_10_100');
    else capPct = p.capPctOfStorage;
  }
  let graceDays = 30;
  if (p.expiryGraceDays !== undefined) {
    if (!Number.isInteger(p.expiryGraceDays) ||
        p.expiryGraceDays < 0 || p.expiryGraceDays > 90)
      errors.push('grace_days_must_be_integer_0_90');
    else graceDays = p.expiryGraceDays;
  }
  return { ok: errors.length === 0, errors, capPct,
    capIsDraft: p.capPctOfStorage === undefined,
    graceDays,
    graceIsDraft: p.expiryGraceDays === undefined };
}
function checkOfflineAccess(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateOfflinePolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_offline_policy',
    { errors: policy.errors });
  const tier = input.isAdmin ? 'advanced' : input.tier;
  if (!TIERS.some((t) => t.id === tier))
    return stop('unknown_tier');
  if (input.venue !== undefined &&
      input.venue !== 'personal_center')
    return stop('offline_entry_personal_center_only');
  if (input.ownerId !== undefined &&
      input.requesterId !== undefined &&
      input.ownerId !== input.requesterId)
    return stop('offline_own_data_only');
  if (input.deviceEncrypted !== true)
    return stop('device_encryption_required');
  if (input.deviceBound !== true)
    return stop('device_binding_required');
  const items = input.items === undefined ? [] : input.items;
  if (!Array.isArray(items)) return stop('items_must_be_array');
  const seenCat = new Set();
  let totalMB = 0;
  for (const it of items) {
    if (!it || !CATEGORIES.includes(it.category))
      return stop('unknown_offline_category');
    if (seenCat.has(it.category))
      return stop('duplicate_offline_category');
    seenCat.add(it.category);
    if (typeof it.sizeMB !== 'number' ||
        !Number.isFinite(it.sizeMB) || it.sizeMB < 0)
      return stop('size_mb_non_negative_number_required');
    totalMB += it.sizeMB;
  }
  totalMB = Math.round(totalMB * 1000) / 1000;
  if (input.declaredTotalMB !== undefined &&
      input.declaredTotalMB !== totalMB)
    return stop('declared_total_mismatch',
      { derived: totalMB });
  const capMB = Math.floor(
    STORAGE_MB[tier] * policy.capPct / 100);
  const overMB = Math.max(0,
    Math.round((totalMB - capMB) * 1000) / 1000);
  const fits = overMB === 0;
  // 到期回落免费后的待清理量（只提示，不自动删）
  const freeCapMB = Math.floor(
    STORAGE_MB.free * policy.capPct / 100);
  const expiryCleanupMB = tier === 'free' ? 0 : Math.max(0,
    Math.round((totalMB - freeCapMB) * 1000) / 1000);
  const edits = input.pendingOfflineEdits === undefined
    ? 0 : input.pendingOfflineEdits;
  if (!Number.isInteger(edits) || edits < 0)
    return stop('pending_edits_non_negative_integer');
  return { ok: true,
    decision: fits ? 'offline_cache_allowed'
      : 'offline_over_cap_trim_or_upgrade',
    tier, cached: fits,
    totalMB, capMB,
    capPctOfStorage: policy.capPct,
    capIsDraft: policy.capIsDraft,
    remainingMB: fits
      ? Math.round((capMB - totalMB) * 1000) / 1000 : 0,
    overMB,
    action: fits ? null : 'shop',
    expiryCleanupMB,
    expiryGraceDays: policy.graceDays,
    expiryGraceIsDraft: policy.graceIsDraft,
    autoDeleteOnExpiry: false,
    onlineDataRetainedOnExpiry: true,
    pendingOfflineEdits: edits,
    conflictHandling: 'keep_both_user_chooses',
    remoteWipeOnLogoutOrBan: true,
    venue: 'personal_center',
    charge: 0, price: null, sellable: 0,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { STORAGE_MB, CATEGORIES,
  validateOfflinePolicy, checkOfflineAccess };
