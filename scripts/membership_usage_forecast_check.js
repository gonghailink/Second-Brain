'use strict';
/** membership_usage_forecast_check.js — 会员用量预测校验
 * （纯逻辑，图纸行:会员系统）
 * 与 quota（超没超）/membership_usage_alert（阈值预警）/
 * membership_overage（超额收费同意）/membership_addon
 * （单买加量）分工：本件专管「按本周期已用速度推算
 * 周期末会不会耗尽、预计哪天耗尽」，防拿预测吓人
 * 自动收费/自动升级、样本不足硬装算得准、预测当承诺。
 * 铁律：
 *  - 预测只是估算永不保证，永不自动收费/自动升级/
 *    自动买加量，charge=0，要不要加量升级用户自己去商店；
 *  - 样本天数不足草案默认 3 天（宿主可配置 1–14）
 *    只报样本不足，forecast=null 不硬算；
 *  - 剩余/日均/预计周期用量/预计超额/预计耗尽日
 *    全派生复算，声明对不上即停并回派生值；
 *  - 提前预警天数草案默认 3 天（宿主可配置 0–14，
 *    未定版不冒充承诺）；免费档同规则不排除；
 *  - 入口个人中心，升级去商店永不去市场；矩阵社交
 *    OFF_RESERVED 不解锁；price=null、sellable=0、
 *    forecastShown=false；凭证字段递归拒绝不回显。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const KINDS = Object.freeze(['data_calls', 'compute_units',
  'exports', 'deep_queries']);
const VENUES = Object.freeze(['personal_center']);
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
    price: null, sellable: 0, forecastShown: false,
    forecastIsEstimate: true, guaranteed: false,
    autoCharge: false, autoUpgrade: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isNonNegInt(v) {
  return Number.isInteger(v) && v >= 0;
}
function validateForecastPolicy(p = {}) {
  const errors = [];
  if (p.autoChargeOnForecast || p.autoUpgradeOnForecast ||
      p.autoBuyAddonOnForecast)
    errors.push('forecast_never_auto_charges_or_upgrades');
  if (p.hideForecast || p.scareCopy || p.pressureUpgrade)
    errors.push('forecast_plain_words_no_pressure');
  if (p.presentAsGuarantee)
    errors.push('forecast_is_estimate_never_guarantee');
  if (p.freeTierExcluded)
    errors.push('forecast_same_rules_every_tier');
  if (p.sellForecastData)
    errors.push('usage_forecast_never_sold');
  let minSampleDays = 3;
  if (p.minSampleDays !== undefined) {
    if (!Number.isInteger(p.minSampleDays) ||
        p.minSampleDays < 1 || p.minSampleDays > 14)
      errors.push('min_sample_days_must_be_integer_1_14');
    else minSampleDays = p.minSampleDays;
  }
  let warnLeadDays = 3;
  if (p.warnLeadDays !== undefined) {
    if (!Number.isInteger(p.warnLeadDays) ||
        p.warnLeadDays < 0 || p.warnLeadDays > 14)
      errors.push('warn_lead_days_must_be_integer_0_14');
    else warnLeadDays = p.warnLeadDays;
  }
  return { ok: errors.length === 0, errors, minSampleDays,
    warnLeadDays,
    minSampleIsDraft: p.minSampleDays === undefined,
    warnLeadIsDraft: p.warnLeadDays === undefined };
}
function checkUsageForecast(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateForecastPolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_forecast_policy',
    { errors: policy.errors });
  if (!TIER_IDS.includes(input.tier) && !input.isAdmin)
    return stop('unknown_tier');
  if (!KINDS.includes(input.kind))
    return stop('unknown_forecast_kind');
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('forecast_entry_personal_center_only');
  const { quota, used, elapsedDays, cycleDays } = input;
  for (const [name, v] of [['quota', quota], ['used', used],
      ['elapsedDays', elapsedDays],
      ['cycleDays', cycleDays]]) {
    if (!isNonNegInt(v))
      return stop('amounts_must_be_non_negative_integers',
        { field: name });
  }
  if (quota === 0) return stop('quota_must_be_positive');
  if (cycleDays < 1 || cycleDays > 366)
    return stop('cycle_days_must_be_1_366');
  if (elapsedDays > cycleDays)
    return stop('elapsed_exceeds_cycle');
  if (used > quota)
    return stop('used_exceeds_quota_overage_is_separate',
      { quota, used });
  const remaining = quota - used;
  const daysLeftInCycle = cycleDays - elapsedDays;
  const base = { ok: true,
    tier: input.isAdmin ? 'admin' : input.tier,
    kind: input.kind, quota, used, remaining,
    elapsedDays, cycleDays, daysLeftInCycle,
    minSampleDays: policy.minSampleDays,
    minSampleIsDraft: policy.minSampleIsDraft,
    warnLeadDays: policy.warnLeadDays,
    warnLeadIsDraft: policy.warnLeadIsDraft,
    venue: 'personal_center', upgradeVenue: 'shop',
    charge: 0, price: null, sellable: 0,
    forecastShown: false, forecastIsEstimate: true,
    guaranteed: false, autoCharge: false,
    autoUpgrade: false, matrixSocial: 'OFF_RESERVED' };
  if (remaining === 0) {
    return { ...base, decision: 'already_exhausted',
      forecastAvailable: true, level: 'exhausted',
      warnRequired: true, warnEssential: true,
      suggestedAction: 'consider_addon_or_upgrade_in_shop' };
  }
  if (elapsedDays < policy.minSampleDays) {
    return { ...base, decision: 'insufficient_sample',
      forecastAvailable: false, forecast: null,
      level: 'unknown', warnRequired: false,
      suggestedAction: 'wait_for_more_usage_sample' };
  }
  const avgDailyUse = used / elapsedDays;
  const projectedCycleUse = Math.ceil(avgDailyUse * cycleDays);
  const projectedOverage =
    Math.max(0, projectedCycleUse - quota);
  const willExhaustBeforeCycleEnd = projectedOverage > 0;
  const exhaustionDay = avgDailyUse > 0
    ? Math.ceil(quota / avgDailyUse) : null;
  const daysUntilExhaustion = exhaustionDay === null
    ? null : Math.max(0, exhaustionDay - elapsedDays);
  const declared = [['declaredRemaining', remaining],
    ['declaredProjectedCycleUse', projectedCycleUse],
    ['declaredProjectedOverage', projectedOverage],
    ['declaredExhaustionDay', exhaustionDay]];
  for (const [name, derived] of declared) {
    if (input[name] !== undefined && input[name] !== derived)
      return stop('declared_forecast_mismatch',
        { field: name, derived });
  }
  const sampleRatio = elapsedDays / cycleDays;
  const confidence = sampleRatio >= 0.5 ? 'high'
    : sampleRatio >= 0.25 ? 'medium' : 'low';
  const warnRequired = willExhaustBeforeCycleEnd &&
    daysUntilExhaustion <= policy.warnLeadDays;
  const level = warnRequired ? 'warn'
    : willExhaustBeforeCycleEnd ? 'watch' : 'ok';
  return { ...base, decision: 'forecast_computed',
    forecastAvailable: true, avgDailyUse,
    projectedCycleUse, projectedOverage,
    willExhaustBeforeCycleEnd, exhaustionDay,
    daysUntilExhaustion, confidence, level, warnRequired,
    warnEssential: warnRequired,
    suggestedAction: level === 'ok' ? 'none'
      : 'consider_addon_or_upgrade_in_shop' };
}
module.exports = { KINDS, validateForecastPolicy,
  checkUsageForecast };
