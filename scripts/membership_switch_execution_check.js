'use strict';
/** membership_switch_execution_check.js — 会员开关真执行
 * 回执对账判定（纯逻辑，图纸行:会员系统真接线优先）
 * 与 membership_switch（应然派生）/membership_switch_
 * readback（回读逐格对账）/membership_switch_reconcile
 * （不符纠偏计划）分工：本件专管下一格「宿主声称已
 * 执行纠偏计划后，执行回执与计划逐格对账——回执
 * 对版才许进回读验收，回执本身不算落地」。
 * 铁律：
 *  - planKey 只认 derivePlanKey(userId+档位+纠偏集)
 *    派生复算，计划自报/回执自报对不上即停；
 *  - 已执行集必须与计划集逐格全等：少翻（部分
 *    执行）/多翻/重复翻/from-to 不符任一即停并
 *    点名，不许部分执行冒充完成；
 *  - 回执时刻不早于计划签发、不晚于现在，
 *    过期回执（草案上限宿主可配置）明报 stale；
 *  - 空计划只许零执行回执判 noop，不许凭空翻格；
 *  - 回执对版后必须再走全格回读（readback 格），
 *    跳过回读直接报落地即策略拒绝；
 *  - 纯逻辑只判定回执，不真翻开关不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    回执对版≠已真接线≠开关已真落地。 */
const { derivePlanKey } =
  require('./membership_switch_reconcile_check.js');
const DEFAULT_MAX_RECEIPT_AGE_MS = 5 * 60 * 1000;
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
    executionReceiptVerified: false,
    switchExecutionDelivered: false,
    requiresReadback: true, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateExecutionPolicy(p = {}) {
  const errors = [];
  if (p.trustHostReceipt)
    errors.push('receipt_only_against_derived_plan_key');
  if (p.partialCountsDone)
    errors.push('partial_execution_never_done');
  if (p.skipReadbackAfterExecution)
    errors.push('readback_required_after_execution');
  if (p.executeReservedLayer)
    errors.push('reserved_layer_platform_only');
  if (p.deleteDataOnClose)
    errors.push('execution_close_keeps_data');
  let maxAgeMs = DEFAULT_MAX_RECEIPT_AGE_MS;
  if (p.maxReceiptAgeMs !== undefined) {
    if (!Number.isInteger(p.maxReceiptAgeMs) ||
        p.maxReceiptAgeMs < 1000 ||
        p.maxReceiptAgeMs > 24 * 3600 * 1000)
      errors.push('max_receipt_age_out_of_config_range');
    else maxAgeMs = p.maxReceiptAgeMs;
  }
  return { ok: errors.length === 0, errors, maxAgeMs,
    configIsDraft: true, price: null, sellable: 0,
    executionReceiptVerified: false,
    switchExecutionDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function normalizeFlips(rows, label) {
  if (!Array.isArray(rows)) return { error: label + '_must_be_array' };
  const seen = new Map();
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        typeof row.feature !== 'string' || !row.feature.trim() ||
        typeof row.fromOn !== 'boolean' ||
        typeof row.toOn !== 'boolean')
      return { error: label + '_row_must_be_feature_from_to_boolean' };
    const feature = row.feature.trim();
    if (row.fromOn === row.toOn)
      return { error: label + '_flip_must_change_state', feature };
    if (seen.has(feature))
      return { error: label + '_flip_duplicated', feature };
    seen.set(feature, { feature, fromOn: row.fromOn, toOn: row.toOn });
  }
  const flips = [...seen.values()]
    .sort((a, b) => a.feature.localeCompare(b.feature));
  return { flips, seen };
}
function checkSwitchExecution(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateExecutionPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  const userId = input.userId.trim();
  if (typeof input.tier !== 'string' || !input.tier.trim())
    return stop('tier_required');
  const plan = normalizeFlips(input.planFlips, 'plan');
  if (plan.error) return stop(plan.error, { feature: plan.feature });
  const applied = normalizeFlips(input.appliedFlips, 'applied');
  if (applied.error)
    return stop(applied.error, { feature: applied.feature });
  const planKey = derivePlanKey(userId, input.tier, plan.flips);
  if (input.planKey !== planKey)
    return stop('plan_key_mismatch_derivation_wins', { planKey });
  if (input.receiptPlanKey !== planKey)
    return stop('receipt_plan_key_mismatch', { planKey });
  const issuedAt = parseTime(input.planIssuedAt);
  const executedAt = parseTime(input.executedAt);
  const now = parseTime(input.now);
  if (issuedAt === null) return stop('invalid_plan_issued_at');
  if (executedAt === null) return stop('invalid_executed_at');
  if (now === null) return stop('invalid_now');
  if (executedAt < issuedAt)
    return stop('receipt_before_plan_issued');
  if (executedAt > now) return stop('receipt_from_future');
  const ageMs = now - executedAt;
  if (ageMs > policy.maxAgeMs)
    return stop('receipt_stale',
      { derived: { ageMs, maxAgeMs: policy.maxAgeMs } });
  const missing = plan.flips
    .filter((f) => !applied.seen.has(f.feature))
    .map((f) => f.feature);
  const extra = applied.flips
    .filter((f) => !plan.seen.has(f.feature))
    .map((f) => f.feature);
  const mismatched = plan.flips.filter((f) => {
    const a = applied.seen.get(f.feature);
    return a && (a.fromOn !== f.fromOn || a.toOn !== f.toOn);
  }).map((f) => f.feature);
  const derived = { planFlipCount: plan.flips.length,
    appliedFlipCount: applied.flips.length,
    missingCount: missing.length, extraCount: extra.length,
    mismatchedCount: mismatched.length, ageMs,
    maxAgeMs: policy.maxAgeMs };
  if (input.declaredAppliedCount !== undefined &&
      input.declaredAppliedCount !== applied.flips.length)
    return stop('declared_applied_count_mismatch',
      { derived, planKey });
  if (missing.length)
    return stop('partial_execution_never_claim_done',
      { derived, planKey, missing });
  if (extra.length)
    return stop('executed_beyond_plan_never_allowed',
      { derived, planKey, extra });
  if (mismatched.length)
    return stop('executed_flip_direction_mismatch',
      { derived, planKey, mismatched });
  return { ok: true,
    decision: plan.flips.length === 0
      ? 'noop_receipt_verified'
      : 'execution_receipt_matches_plan_require_readback',
    userId, tier: input.tier, planKey,
    flips: plan.flips, derived, configIsDraft: true,
    charge: 0, price: null, sellable: 0,
    executionReceiptVerified: true,
    switchExecutionDelivered: false,
    requiresReadback: true, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateExecutionPolicy,
  checkSwitchExecution, DEFAULT_MAX_RECEIPT_AGE_MS };
