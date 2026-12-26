'use strict';
/** membership_switch_reconcile_check.js — 会员开关回读不符
 * 纠偏对账判定（纯逻辑，图纸行:会员系统真接线优先）
 * 与 membership_switch（应然派生）/membership_switch_
 * readback（回读逐格对账）分工：本件专管下一格
 * 「回读发现不符后，宿主只许按派生纠偏计划翻
 * 不符格——不多翻、不漏翻、不乱翻」。
 * 铁律：
 *  - 纠偏集只认 deriveMembershipSwitches 派生与
 *    全格回读的差集，宿主自报 flips 不作数；
 *  - 只翻不符格：已对的格永不重翻（防闪断），
 *    缺格/多格/重复格先停，不许猜着纠偏；
 *  - 平台保留开关回读为开不进会员纠偏集，
 *    升级平台处置（会员执行永不碰保留层，
 *    更永不打开它）；基础功能回读为关必须
 *    纠回开，单项已购授权不因纠偏被关；
 *  - 计划幂等：planKey 由 userId+档位+纠偏集
 *    派生复算，同一不符同一计划，重复执行
 *    同一 planKey 只许判 noop 不许二次翻转；
 *  - 重试封顶（草案默认3次宿主可配置1-10），
 *    超限停并升级，不许无限重试打爆宿主；
 *  - 纠偏关格不删数据；纯逻辑只出计划判定，
 *    不真翻开关不落库，price=null、sellable=0，
 *    真数仍会员0/15，计划对版≠已真接线。 */
const crypto = require('node:crypto');
const { deriveMembershipSwitches } =
  require('../src/lib/membership_switch_check.js');
const DEFAULT_MAX_ATTEMPTS = 3;
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'privateKey', 'seedPhrase', 'cookie', 'sessionId',
  'cardNumber', 'cvv'];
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
    charge: 0, price: null, sellable: 0,
    reconcilePlanReady: false,
    switchReconcileDelivered: false,
    dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateReconcilePolicy(p = {}) {
  const errors = [];
  if (p.flipAllSwitches)
    errors.push('only_mismatched_cells_flip');
  if (p.trustHostFlips)
    errors.push('flips_only_from_derivation_diff');
  if (p.guessMissingCells)
    errors.push('missing_cells_stop_never_guess');
  if (p.membershipTouchesReserved)
    errors.push('reserved_layer_platform_only');
  if (p.closeSingleGrantsOnReconcile)
    errors.push('single_purchase_kept');
  if (p.deleteDataOnClose)
    errors.push('reconcile_close_keeps_data');
  if (p.retryUnbounded)
    errors.push('retry_must_be_capped');
  let maxAttempts = DEFAULT_MAX_ATTEMPTS;
  if (p.maxAttempts !== undefined) {
    if (!Number.isInteger(p.maxAttempts) ||
        p.maxAttempts < 1 || p.maxAttempts > 10)
      errors.push('max_attempts_out_of_config_range');
    else maxAttempts = p.maxAttempts;
  }
  return { ok: errors.length === 0, errors, maxAttempts,
    configIsDraft: true, price: null, sellable: 0,
    reconcilePlanReady: false,
    switchReconcileDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function derivePlanKey(userId, tier, flips) {
  const body = JSON.stringify({ userId, tier,
    flips: flips.map((f) => [f.feature, f.fromOn, f.toOn]) });
  return crypto.createHash('sha256')
    .update(body).digest('hex').slice(0, 32);
}
function checkSwitchReconcile(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateReconcilePolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  const userId = input.userId.trim();
  const attempt = input.attempt === undefined ? 1 : input.attempt;
  if (!Number.isInteger(attempt) || attempt < 1)
    return stop('attempt_must_be_positive_integer');
  const expected = deriveMembershipSwitches({
    tier: input.tier, isAdmin: !!input.isAdmin,
    singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {},
  });
  if (!expected.ok) return stop(expected.reason);
  const observed = input.observedSwitches;
  if (!Array.isArray(observed) || observed.length === 0)
    return stop('observed_switches_required_full_coverage');
  const seen = new Map();
  for (const row of observed) {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        typeof row.feature !== 'string' || !row.feature.trim() ||
        typeof row.on !== 'boolean')
      return stop('observed_row_must_be_feature_and_boolean_on');
    const feature = row.feature.trim();
    if (seen.has(feature))
      return stop('observed_switch_duplicated', { feature });
    seen.set(feature, row.on);
  }
  const expectedMap = new Map(
    expected.switches.map((s) => [s.feature, s]));
  const missing = [...expectedMap.keys()]
    .filter((f) => !seen.has(f));
  const extra = [...seen.keys()]
    .filter((f) => !expectedMap.has(f));
  if (missing.length || extra.length)
    return stop('reconcile_needs_full_coverage_never_guess',
      { missing, extra,
        derived: { expectedCount: expectedMap.size,
          observedCount: seen.size } });
  const flips = [];
  const reservedReadOn = [];
  for (const [feature, sw] of expectedMap) {
    const observedOn = seen.get(feature);
    if (observedOn === sw.on) continue;
    if (sw.reason === 'platform_reserved_off' && observedOn) {
      reservedReadOn.push(feature);
      continue;
    }
    flips.push({ feature, fromOn: observedOn, toOn: sw.on,
      reason: sw.reason });
  }
  flips.sort((a, b) => a.feature.localeCompare(b.feature));
  const derived = { expectedCount: expectedMap.size,
    observedCount: seen.size, flipCount: flips.length,
    matchedCount: expectedMap.size - flips.length -
      reservedReadOn.length,
    attempt, maxAttempts: policy.maxAttempts };
  if (input.declaredFlipCount !== undefined &&
      input.declaredFlipCount !== flips.length)
    return stop('declared_flip_count_mismatch', { derived });
  if (reservedReadOn.length)
    return stop('platform_reserved_read_on_escalate_platform',
      { derived, reservedReadOn, flips });
  const planKey = derivePlanKey(userId, input.tier, flips);
  if (input.declaredPlanKey !== undefined &&
      input.declaredPlanKey !== planKey)
    return stop('declared_plan_key_mismatch',
      { derived, planKey });
  if (flips.length === 0)
    return { ok: true, decision: 'noop', userId,
      tier: input.tier, flips, planKey, derived,
      reconcileNeeded: false, configIsDraft: true,
      charge: 0, price: null, sellable: 0,
      reconcilePlanReady: false,
      switchReconcileDelivered: false,
      dataRetained: true, matrixSocial: 'OFF_RESERVED' };
  if (input.alreadyExecutedPlanKey === planKey)
    return stop('plan_already_executed_no_second_flip',
      { derived, planKey, flips });
  if (attempt > policy.maxAttempts)
    return stop('reconcile_retry_cap_exceeded_escalate',
      { derived, planKey, flips });
  return { ok: true, decision: 'reconcile_plan', userId,
    tier: input.tier, flips, planKey, derived,
    reconcileNeeded: true, configIsDraft: true,
    charge: 0, price: null, sellable: 0,
    reconcilePlanReady: true,
    switchReconcileDelivered: false,
    dataRetained: true, matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateReconcilePolicy,
  checkSwitchReconcile, derivePlanKey,
  DEFAULT_MAX_ATTEMPTS };
