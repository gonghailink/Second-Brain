'use strict';
/** membership_switch_closure_check.js — 会员开关真执行
 * 闭环判定（纯逻辑，图纸行:会员系统真接线优先）
 * 与 membership_switch（应然派生）/readback（回读
 * 逐格对账）/reconcile（不符纠偏计划）/execution
 * （执行回执对账）分工：本件专管下一格「回执对版
 * + 执行后二次全格回读全对，整链才算逻辑闭环」。
 * 铁律：
 *  - 两段缺一不可：执行回执须先过 execution 格，
 *    执行后回读须再过 readback 格，跳任一段
 *    声称闭环即策略拒绝；
 *  - 时序链 planIssuedAt ≤ executedAt ≤ observedAt
 *    ≤ now，执行前回读是旧快照永不算二次回读；
 *  - 被翻格二次回读必须等于计划 toOn，逐格点名，
 *    不许回执对版冒充开关已真落地；
 *  - 平台保留开关二次回读为开整链停，含管理员，
 *    矩阵社交仍 OFF_RESERVED；
 *  - 纯逻辑只判定整链，不真翻开关不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    闭环对版≠已真接线≠宿主已真执行。 */
const { checkSwitchExecution } =
  require('./membership_switch_execution_check.js');
const { checkSwitchReadback } =
  require('./membership_switch_readback_check.js');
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
    closureVerified: false,
    switchClosureDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateClosurePolicy(p = {}) {
  const errors = [];
  if (p.skipExecutionReceipt)
    errors.push('execution_receipt_required_before_closure');
  if (p.skipPostExecutionReadback)
    errors.push('post_execution_readback_required');
  if (p.trustHostClosed)
    errors.push('closure_only_from_both_stages_derived');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  if (p.closeOnPartialExecution)
    errors.push('partial_execution_never_closes');
  return { ok: errors.length === 0, errors,
    configIsDraft: true, price: null, sellable: 0,
    closureVerified: false,
    switchClosureDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchClosure(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateClosurePolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  const execution = checkSwitchExecution({
    userId: input.userId, tier: input.tier,
    planFlips: input.planFlips,
    appliedFlips: input.appliedFlips,
    planKey: input.planKey,
    receiptPlanKey: input.receiptPlanKey,
    planIssuedAt: input.planIssuedAt,
    executedAt: input.executedAt, now: input.now,
    declaredAppliedCount: input.declaredAppliedCount,
    policy: input.executionPolicy,
  });
  if (!execution.ok)
    return stop('execution_stage_failed_' + execution.reason,
      { stage: 'execution', planKey: execution.planKey || null,
        missing: execution.missing, extra: execution.extra,
        mismatched: execution.mismatched });
  const readback = checkSwitchReadback({
    userId: input.userId, tier: input.tier,
    isAdmin: input.isAdmin,
    singleGrants: input.singleGrants,
    platformSwitches: input.platformSwitches,
    appliedAt: input.executedAt,
    observedAt: input.observedAt, now: input.now,
    observedSwitches: input.observedSwitches,
    declaredMismatchCount: input.declaredMismatchCount,
    policy: input.readbackPolicy,
  });
  if (!readback.ok)
    return stop('readback_stage_failed_' + readback.reason,
      { stage: 'readback', planKey: execution.planKey,
        missing: readback.missing, extra: readback.extra,
        mismatched: readback.mismatched,
        reservedReadOn: readback.reservedReadOn });
  const observedMap = new Map(input.observedSwitches
    .map((r) => [r.feature.trim(), r.on]));
  const flippedNotLanded = execution.flips
    .filter((f) => observedMap.get(f.feature) !== f.toOn)
    .map((f) => f.feature);
  if (flippedNotLanded.length)
    return stop('flipped_cells_not_landed_in_readback',
      { stage: 'readback', planKey: execution.planKey,
        flippedNotLanded });
  const derived = {
    flipCount: execution.flips.length,
    expectedCount: readback.derived.expectedCount,
    observedCount: readback.derived.observedCount,
    mismatchCount: readback.derived.mismatchCount,
  };
  if (input.declaredFlipCount !== undefined &&
      input.declaredFlipCount !== derived.flipCount)
    return stop('declared_flip_count_mismatch',
      { derived, planKey: execution.planKey });
  return { ok: true,
    decision: derived.flipCount === 0
      ? 'noop_chain_closed_logic_only'
      : 'switch_chain_closed_logic_only',
    userId: input.userId, tier: input.tier,
    planKey: execution.planKey, flips: execution.flips,
    derived, configIsDraft: true,
    charge: 0, price: null, sellable: 0,
    closureVerified: true,
    switchClosureDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateClosurePolicy, checkSwitchClosure };
