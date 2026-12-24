'use strict';
/** membership_aggregate_consent_check.js — 会员脱敏聚合
 * 同意校验（纯逻辑，图纸行:会员系统）
 * 与 terms_consent（条款同意）/membership_data_export
 * （导出带走）/membership_audit_log（本人日志）分工：
 * 本件专管「本人行业数据经同意脱敏聚合后供平台参考」，
 * 防默认开/捆绑同意、拿原始数据冒充聚合、小群反推
 * 个人、撤回后还继续用、不同意就锁基础功能。
 * 铁律（掌舵人数据主权定版）：
 *  - 数据主权在用户：平台默认不看不筛，管理员亦不可
 *    看他人原始数据；只有逐类明确同意的脱敏聚合才
 *    能用，同意默认关、白话文案、可撤回；
 *  - 最小群草案默认 50 人、宿主可配置只许调高
 *    （50–10000，未定版不冒充承诺）；加噪声、延迟
 *    一周期（草案默认 1、宿主可配置 1–12），小群/
 *    未到期周期永不进聚合；
 *  - 不同意/撤回永不锁基础功能、永不降档扣数据；
 *    撤回即时停未来聚合，已脱敏聚合不冒充可拆回
 *    个人（诚实标注）；
 *  - 输出只带合格类目与计数，原始数据/可识别个人
 *    恒 false；入口个人中心/设置永不去市场，矩阵
 *    社交 OFF_RESERVED，凭证字段递归拒绝不回显。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'rawData', 'rawPayload', 'personalData', 'customerList'];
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
    eligibleCategories: [], eligibleCount: 0,
    rawDataShared: false, individualIdentifiable: false,
    basicUseLocked: false, charge: 0,
    price: null, sellable: 0,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateAggregatePolicy(p = {}) {
  const errors = [];
  if (p.defaultOn) errors.push('aggregate_consent_default_off');
  if (p.bundledConsent)
    errors.push('consent_must_be_per_category_never_bundled');
  if (p.rawDataAccess || p.adminViewOthersRaw)
    errors.push('raw_data_never_accessed_admin_included');
  if (p.sellRawData || p.identifyIndividuals)
    errors.push('aggregate_never_raw_or_identifiable');
  if (p.noiseDisabled) errors.push('noise_required');
  if (p.consentRequiredForBasicUse)
    errors.push('basic_use_never_locked_by_consent');
  if (p.withdrawalPenalty)
    errors.push('withdrawal_never_penalised');
  let minGroupSize = 50; // 草案默认，只许宿主调高
  if (p.minGroupSize !== undefined) {
    if (!Number.isInteger(p.minGroupSize) ||
        p.minGroupSize < 50 || p.minGroupSize > 10000)
      errors.push('min_group_size_integer_50_to_10000');
    else minGroupSize = p.minGroupSize;
  }
  let delayCycles = 1; // 草案默认延迟一周期
  if (p.delayCycles !== undefined) {
    if (!Number.isInteger(p.delayCycles) ||
        p.delayCycles < 1 || p.delayCycles > 12)
      errors.push('delay_cycles_integer_1_to_12');
    else delayCycles = p.delayCycles;
  }
  return { ok: errors.length === 0, errors,
    minGroupSize, delayCycles,
    minGroupIsDraft: p.minGroupSize === undefined,
    delayIsDraft: p.delayCycles === undefined };
}
function checkAggregateConsent(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateAggregatePolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_aggregate_policy',
    { errors: policy.errors });
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('consent_entry_personal_center_or_settings');
  if (typeof input.plainLanguageVersion !== 'string' ||
      input.plainLanguageVersion.length === 0)
    return stop('plain_language_consent_text_required');
  if (!Array.isArray(input.categories) ||
      input.categories.length === 0)
    return stop('categories_required');
  const ids = new Set();
  const eligible = [];
  const excluded = [];
  for (const c of input.categories) {
    if (!c || typeof c.id !== 'string' || c.id.length === 0)
      return stop('category_id_required');
    if (ids.has(c.id)) return stop('duplicate_category',
      { category: c.id });
    ids.add(c.id);
    if (typeof c.consented !== 'boolean')
      return stop('consented_boolean_required',
        { category: c.id });
    if (!Number.isInteger(c.groupSize) || c.groupSize < 0)
      return stop('group_size_non_negative_integer',
        { category: c.id });
    if (!Number.isInteger(c.cycleAge) || c.cycleAge < 0)
      return stop('cycle_age_non_negative_integer',
        { category: c.id });
    if (c.consented &&
        (typeof c.consentRecordedAt !== 'string' ||
         c.consentRecordedAt.length === 0))
      return stop('consent_timestamp_required',
        { category: c.id });
    // 合格派生：同意 + 群够大 + 延迟周期已满，三者缺一排除
    if (!c.consented) excluded.push(
      { id: c.id, why: 'not_consented_or_withdrawn' });
    else if (c.groupSize < policy.minGroupSize)
      excluded.push({ id: c.id, why: 'group_below_minimum' });
    else if (c.cycleAge < policy.delayCycles)
      excluded.push({ id: c.id, why: 'delay_not_elapsed' });
    else eligible.push(c.id);
  }
  if (input.declaredEligibleCount !== undefined &&
      input.declaredEligibleCount !== eligible.length)
    return stop('declared_eligible_mismatch',
      { derived: eligible.length });
  return { ok: true,
    decision: eligible.length > 0
      ? 'aggregate_categories_eligible'
      : 'no_category_eligible_nothing_shared',
    eligibleCategories: eligible,
    eligibleCount: eligible.length,
    excluded,
    minGroupSize: policy.minGroupSize,
    minGroupIsDraft: policy.minGroupIsDraft,
    delayCycles: policy.delayCycles,
    delayIsDraft: policy.delayIsDraft,
    noiseRequired: true,
    rawDataShared: false, individualIdentifiable: false,
    adminSeesOthersRaw: false,
    basicUseLocked: false,
    withdrawalStopsFutureOnly: true,
    venue: input.venue || 'personal_center',
    charge: 0, price: null, sellable: 0,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateAggregatePolicy,
  checkAggregateConsent };
