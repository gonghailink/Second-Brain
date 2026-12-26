'use strict';
/**
 * quota_check.js — 会员配额判定（存储/设备/群/数据源/图表纯逻辑）
 *
 * 现行口径（2026-12-23 四档定版 + 2026-12-24 指挥官裁定）：
 *  - 免费 free：4M，普通用户只显示基础图表（2 格）。
 *  - 入门 entry：300M + 自选 1 源 + 万物互联 2 台。
 *  - 中级 medium：1G + 万物互联 5 台 + 1 群 + 自有源，数据接口单买。
 *  - 高级 advanced：10G + 万物互联 10 台 + 10 群，全数据按类单买。
 *  - 高档含低档；数值可由宿主配置覆盖（不写死为不可调），配置须
 *    单调不减，坏配置 fail-closed，不静默发明配额。
 *  - 管理员 = 公共用户超集：配额不限（同界面同流程），但用量照报。
 *  - 超额下一步恒为商店（买会员升级），永不指向市场；已最高档
 *    超额只报超额、不给购买动作。price = null，定价/支付保留域，
 *    本件不扣款、不开通、不落库，只判定。
 *  - 数据源配额只管「自选源个数」：中级自有源、高级按类单买是
 *    授权面（见 entitlement），不折算成个数冒充无限。
 *  - 公共面不出现内部方法名。
 *
 * 纯逻辑零依赖（仅复用同目录 tier_charts 档位表防漂移）：不读 DOM、
 * 不联网、不存偏好、不改输入。宿主传入当前档位（到期降档由宿主
 * 先算）与用量，本件出判定。
 */

const { PRICE, TIERS, tierById } = require('./tier_charts.js');

const MIB = 1024 * 1024;

// 默认配额（定版数值；宿主配置可覆盖，覆盖须过 validateQuotaConfig）
const DEFAULT_QUOTAS = Object.freeze({
  free: Object.freeze({
    storageBytes: 4 * MIB, devices: 0, groups: 0, selectedSources: 0,
    ownSources: false, dataByCategory: false,
  }),
  entry: Object.freeze({
    storageBytes: 300 * MIB, devices: 2, groups: 0, selectedSources: 1,
    ownSources: false, dataByCategory: false,
  }),
  medium: Object.freeze({
    storageBytes: 1024 * MIB, devices: 5, groups: 1, selectedSources: 1,
    ownSources: true, dataByCategory: false,
  }),
  advanced: Object.freeze({
    storageBytes: 10240 * MIB, devices: 10, groups: 10, selectedSources: 1,
    ownSources: true, dataByCategory: true,
  }),
});

// 可计数的配额维度（用量/增量按这些键传入）
const DIMENSIONS = Object.freeze(['storageBytes', 'devices', 'groups', 'selectedSources']);

function isNonNegInt(v) {
  return Number.isInteger(v) && v >= 0;
}

/**
 * 校验宿主配额配置：只许已知档位/维度，数值非负整数（存储须为正），
 * 布尔面须为布尔，且沿档位序单调不减（高档含低档，防配反）。
 * 返回 { ok, errors:[{tier, field, reason}] }，不改输入。
 */
function validateQuotaConfig(config) {
  const errors = [];
  if (config === undefined || config === null) return { ok: true, errors };
  if (typeof config !== 'object' || Array.isArray(config)) {
    return { ok: false, errors: [{ tier: null, field: null, reason: 'config_not_object' }] };
  }
  for (const [tierId, row] of Object.entries(config)) {
    if (!TIERS.some((t) => t.id === tierId)) {
      errors.push({ tier: tierId, field: null, reason: 'unknown_tier' });
      continue;
    }
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      errors.push({ tier: tierId, field: null, reason: 'row_not_object' });
      continue;
    }
    for (const [field, value] of Object.entries(row)) {
      if (DIMENSIONS.includes(field)) {
        if (!isNonNegInt(value)) errors.push({ tier: tierId, field, reason: 'not_non_negative_integer' });
        else if (field === 'storageBytes' && value === 0) {
          errors.push({ tier: tierId, field, reason: 'storage_must_be_positive' });
        }
      } else if (field === 'ownSources' || field === 'dataByCategory') {
        if (typeof value !== 'boolean') errors.push({ tier: tierId, field, reason: 'not_boolean' });
      } else {
        errors.push({ tier: tierId, field, reason: 'unknown_field' });
      }
    }
  }
  if (errors.length) return { ok: false, errors };
  // 单调性：合并默认值后逐维度沿档位序不减，布尔面只许 false→true
  const merged = TIERS.map((t) => ({ ...DEFAULT_QUOTAS[t.id], ...(config[t.id] || {}) }));
  for (const field of [...DIMENSIONS, 'ownSources', 'dataByCategory']) {
    for (let i = 1; i < merged.length; i += 1) {
      const prev = field === 'ownSources' || field === 'dataByCategory'
        ? Number(merged[i - 1][field]) : merged[i - 1][field];
      const cur = field === 'ownSources' || field === 'dataByCategory'
        ? Number(merged[i][field]) : merged[i][field];
      if (cur < prev) {
        errors.push({ tier: TIERS[i].id, field, reason: 'not_monotonic' });
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

/**
 * 某档位的有效配额（默认 + 宿主覆盖 + 图表格数）。
 * 坏配置抛错不静默降级；管理员 limit=null 表示不限（超集）。
 */
function quotaFor(tierId, { config, isAdmin = false } = {}) {
  const tier = tierById(tierId); // 未知档位抛 RangeError
  const check = validateQuotaConfig(config);
  if (!check.ok) {
    const e = new RangeError('invalid quota config');
    e.errors = check.errors;
    throw e;
  }
  const row = { ...DEFAULT_QUOTAS[tierId], ...((config && config[tierId]) || {}) };
  const limits = {};
  for (const d of DIMENSIONS) limits[d] = isAdmin ? null : row[d];
  return Object.freeze({
    tier: tierId,
    label: tier.label,
    isAdmin,
    limits: Object.freeze(limits),
    ownSources: isAdmin ? true : row.ownSources,
    dataByCategory: isAdmin ? true : row.dataByCategory,
    chartCount: isAdmin ? 6 : tier.chartCount,
    deepData: isAdmin ? true : tier.deepData,
    price: PRICE,
  });
}

function readUsage(usage, label) {
  const out = {};
  if (usage === undefined || usage === null) {
    for (const d of DIMENSIONS) out[d] = 0;
    return out;
  }
  if (typeof usage !== 'object' || Array.isArray(usage)) {
    throw new TypeError(`${label} must be an object`);
  }
  for (const key of Object.keys(usage)) {
    if (!DIMENSIONS.includes(key)) throw new RangeError(`unknown quota dimension: ${key}`);
  }
  for (const d of DIMENSIONS) {
    const v = usage[d] === undefined ? 0 : usage[d];
    if (!isNonNegInt(v)) throw new RangeError(`invalid ${label}.${d}: ${v}`);
    out[d] = v;
  }
  return out;
}

/**
 * 配额判定：当前用量 + 本次增量是否放行。
 * 返回逐维度 { limit, used, requested, projected, remaining, over,
 * ratio, state }，state: ok / near（>=warnRatio）/ full / over /
 * unlimited（管理员）。总判定 allowed=false 时 action='shop'（有更高
 * 档可升）或 null（已最高档）；管理员恒 allowed。
 * warnRatio 默认 0.8，宿主可调（0<warnRatio<=1）。
 */
function checkQuota(tierId, {
  usage, increment, config, isAdmin = false, warnRatio = 0.8,
} = {}) {
  if (!(typeof warnRatio === 'number' && warnRatio > 0 && warnRatio <= 1)) {
    throw new RangeError(`invalid warnRatio: ${warnRatio}`);
  }
  const quota = quotaFor(tierId, { config, isAdmin });
  const used = readUsage(usage, 'usage');
  const inc = readUsage(increment, 'increment');
  const dimensions = {};
  let allowed = true;
  for (const d of DIMENSIONS) {
    const limit = quota.limits[d];
    const projected = used[d] + inc[d];
    if (limit === null) {
      dimensions[d] = Object.freeze({
        limit: null, used: used[d], requested: inc[d], projected,
        remaining: null, over: 0, ratio: null, state: 'unlimited',
      });
      continue;
    }
    const over = Math.max(0, projected - limit);
    if (over > 0) allowed = false;
    const ratio = limit === 0 ? (projected > 0 ? Infinity : 0) : projected / limit;
    const state = over > 0 ? 'over'
      : projected === limit ? 'full'
        : ratio >= warnRatio ? 'near' : 'ok';
    dimensions[d] = Object.freeze({
      limit, used: used[d], requested: inc[d], projected,
      remaining: Math.max(0, limit - projected), over, ratio, state,
    });
  }
  const idx = TIERS.findIndex((t) => t.id === tierId);
  const nextTier = !isAdmin && idx >= 0 && idx < TIERS.length - 1 ? TIERS[idx + 1].id : null;
  return Object.freeze({
    tier: tierId,
    isAdmin,
    allowed,
    reason: allowed ? (isAdmin ? 'admin_superset' : 'within_quota') : 'quota_exceeded',
    action: !allowed && nextTier ? 'shop' : null, // 升级去商店，永不去市场
    nextTier: !allowed ? nextTier : null,
    dimensions: Object.freeze(dimensions),
    ownSources: quota.ownSources,
    dataByCategory: quota.dataByCategory,
    chartCount: quota.chartCount,
    deepData: quota.deepData,
    price: PRICE,
  });
}

/** 单维度快捷判定：当前 current 再加 amount 是否放行（amount 默认 1）。 */
function canAdd(tierId, dimension, current, amount = 1, opts = {}) {
  if (!DIMENSIONS.includes(dimension)) {
    return Object.freeze({ ok: false, reason: 'unknown_dimension', action: null });
  }
  const verdict = checkQuota(tierId, {
    ...opts,
    usage: { [dimension]: current },
    increment: { [dimension]: amount },
  });
  const dim = verdict.dimensions[dimension];
  return Object.freeze({
    ok: verdict.allowed,
    reason: verdict.reason,
    dimension,
    limit: dim.limit,
    projected: dim.projected,
    remaining: dim.remaining,
    over: dim.over,
    action: verdict.action,
    nextTier: verdict.nextTier,
    price: PRICE,
  });
}

/** 降档/到期后用量是否已超新档配额（只报超额，不删数据不降级执行）。 */
function overQuotaAfterDowngrade(fromTierId, toTierId, usage, opts = {}) {
  tierById(fromTierId);
  const verdict = checkQuota(toTierId, { ...opts, usage });
  const exceeded = DIMENSIONS.filter((d) => verdict.dimensions[d].over > 0);
  return Object.freeze({
    fromTier: fromTierId,
    toTier: toTierId,
    overQuota: exceeded.length > 0,
    exceeded: Object.freeze(exceeded),
    dimensions: verdict.dimensions,
    action: exceeded.length > 0 ? 'shop' : null,
    price: PRICE,
  });
}

module.exports = {
  PRICE,
  MIB,
  DEFAULT_QUOTAS,
  DIMENSIONS,
  validateQuotaConfig,
  quotaFor,
  checkQuota,
  canAdd,
  overQuotaAfterDowngrade,
};
