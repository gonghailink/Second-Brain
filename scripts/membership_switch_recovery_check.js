'use strict';
/** membership_switch_recovery_check.js — 会员开关真执行
 * 漂移后恢复闭环判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch（应然派生）/readback（回读对账）/
 * reconcile（纠偏计划）/execution（执行回执）/
 * closure（闭环验收）/drift（闭环后漂移巡检）分工：
 * 本件专管下一格「巡检检出漂移后，重开纠偏并
 * 再次闭环，漂移格有没有真被全覆盖修复」。
 * 铁律：
 *  - 恢复计划只许翻漂移格：漂移格缺翻即停，
 *    计划多翻非漂移格即停，方向须 observed→expected；
 *  - 恢复计划须在漂移检出之后签发，planKey 须
 *    与原闭环计划不同，旧计划重放永不算恢复；
 *  - 恢复仍须走完整 closure 两段（执行回执 +
 *    执行后二次全格回读），跳段声称恢复即拒；
 *  - 无漂移不许凭空恢复（noop 明报），平台保留
 *    开关漂移读开升级停，含管理员，矩阵社交仍
 *    OFF_RESERVED，永不进恢复纠偏集；
 *  - 纯逻辑只判定恢复链，不真翻开关不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    恢复对版≠已真接线≠宿主已真修复。 */
const { checkSwitchClosure } =
  require('./membership_switch_closure_check.js');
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
    recoveryVerified: false,
    switchRecoveryDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateRecoveryPolicy(p = {}) {
  const errors = [];
  if (p.skipReopenReconcile)
    errors.push('drift_must_reopen_reconcile');
  if (p.recoverWithoutClosure)
    errors.push('recovery_requires_full_closure');
  if (p.replayOriginalPlan)
    errors.push('original_plan_replay_never_recovers');
  if (p.flipBeyondDriftCells)
    errors.push('recovery_flips_only_drift_cells');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  return { ok: errors.length === 0, errors,
    configIsDraft: true, price: null, sellable: 0,
    recoveryVerified: false,
    switchRecoveryDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchRecovery(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateRecoveryPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  const driftCells = input.driftCells;
  if (!Array.isArray(driftCells))
    return stop('drift_cells_required');
  if (driftCells.length === 0)
    return stop('no_drift_no_recovery_needed',
      { decision: 'noop_no_drift_logic_only' });
  const driftAt = parseTime(input.driftDetectedAt);
  const planAt = parseTime(input.planIssuedAt);
  if (driftAt === null) return stop('invalid_drift_detected_at');
  if (planAt === null) return stop('invalid_plan_issued_at');
  if (planAt < driftAt)
    return stop('recovery_plan_before_drift_detected');
  if (typeof input.originalPlanKey !== 'string' ||
      !input.originalPlanKey.trim())
    return stop('original_plan_key_required');
  if (input.planKey === input.originalPlanKey)
    return stop('original_plan_replay_never_recovers');
  const driftMap = new Map();
  for (const d of driftCells) {
    if (!d || typeof d.feature !== 'string' ||
        typeof d.expectedOn !== 'boolean' ||
        typeof d.observedOn !== 'boolean' ||
        d.expectedOn === d.observedOn)
      return stop('invalid_drift_cell');
    const f = d.feature.trim();
    if (driftMap.has(f)) return stop('duplicate_drift_cell');
    driftMap.set(f, d);
  }
  const flips = Array.isArray(input.planFlips)
    ? input.planFlips : [];
  const uncovered = [];
  const beyond = [];
  const wrongDirection = [];
  const flipFeatures = new Set();
  for (const f of flips) {
    if (!f || typeof f.feature !== 'string') continue;
    const name = f.feature.trim();
    flipFeatures.add(name);
    const d = driftMap.get(name);
    if (!d) { beyond.push(name); continue; }
    if (f.fromOn !== d.observedOn || f.toOn !== d.expectedOn)
      wrongDirection.push(name);
  }
  for (const name of driftMap.keys())
    if (!flipFeatures.has(name)) uncovered.push(name);
  if (uncovered.length)
    return stop('drift_cells_not_covered_by_recovery_plan',
      { uncovered });
  if (beyond.length)
    return stop('recovery_flips_beyond_drift_cells', { beyond });
  if (wrongDirection.length)
    return stop('recovery_flip_direction_mismatch',
      { wrongDirection });
  const derived = { driftCount: driftCells.length,
    flipCount: flips.length };
  if (input.declaredDriftCount !== undefined &&
      input.declaredDriftCount !== derived.driftCount)
    return stop('declared_drift_count_mismatch', { derived });
  const closure = checkSwitchClosure(input);
  if (!closure.ok)
    return stop('recovery_closure_failed_' + closure.reason,
      { stage: closure.stage || 'closure',
        planKey: closure.planKey || null,
        missing: closure.missing, extra: closure.extra,
        mismatched: closure.mismatched,
        reservedReadOn: closure.reservedReadOn });
  return { ok: true,
    decision: 'switch_drift_recovered_logic_only',
    userId: input.userId, tier: input.tier,
    planKey: closure.planKey,
    recoveredCells: [...driftMap.keys()].sort(),
    derived: { ...derived,
      expectedCount: closure.derived.expectedCount,
      mismatchCount: closure.derived.mismatchCount },
    configIsDraft: true,
    charge: 0, price: null, sellable: 0,
    recoveryVerified: true,
    switchRecoveryDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateRecoveryPolicy, checkSwitchRecovery };
