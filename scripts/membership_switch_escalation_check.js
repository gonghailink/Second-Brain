'use strict';
/** membership_switch_escalation_check.js — 会员开关真执行
 * 复发升级解冻判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch（应然派生）/readback（回读对账）/
 * reconcile（纠偏计划）/execution（执行回执）/
 * closure（闭环验收）/drift（漂移巡检）/
 * recovery（漂移后恢复）/recurrence（复发升级冻结）
 * 分工：本件专管下一格「升级冻结自动纠偏之后，
 * 凭什么才许解冻恢复自动」。
 * 铁律：
 *  - 无根因记录永不解冻，根因须实文不许占位；
 *  - 处置人与批准人须为两人，自批自解冻即停；
 *  - 解冻前须过观察期：处置后足量全格回读样本
 *    逐份零漂移，任一样本再漂移即停并继续冻结；
 *  - 冷却期未满不许解冻，样本数只认派生计数，
 *    宿主自报不作数；时序严格递增不许未来样本；
 *  - 平台保留开关出现在复发集或观察漂移集即
 *    升级停，含管理员，矩阵社交仍 OFF_RESERVED；
 *  - 纯逻辑只判定解冻资格，不真解冻不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    解冻对版≠已真接线≠宿主已真恢复自动。 */
const RESERVED_FEATURES = ['matrix_social'];
const DEFAULT_MIN_PROBATION_SAMPLES = 3;
const DEFAULT_MIN_COOLDOWN_MS = 24 * 3600 * 1000;
const PLACEHOLDERS = ['todo', 'tbd', 'n/a', 'unknown',
  '待定', '未知', '无'];
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'credential', 'privateKey', 'seedPhrase', 'cookie',
  'sessionId', 'cardNumber', 'cvv'];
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
    autoReconcileFrozen: true,
    charge: 0, price: null, sellable: 0,
    switchEscalationDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...(extra || {}) };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateEscalationPolicy(p = {}) {
  const errors = [];
  if (p.autoUnfreeze)
    errors.push('escalation_must_not_auto_unfreeze');
  if (p.unfreezeWithoutRootCause)
    errors.push('root_cause_required_before_unfreeze');
  if (p.selfApprove)
    errors.push('resolver_must_not_self_approve');
  if (p.skipProbation)
    errors.push('probation_samples_required');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  let minProbationSamples = DEFAULT_MIN_PROBATION_SAMPLES;
  if (p.minProbationSamples !== undefined) {
    if (!Number.isInteger(p.minProbationSamples) ||
        p.minProbationSamples < 1 ||
        p.minProbationSamples > 20)
      errors.push('min_probation_samples_out_of_config_range');
    else minProbationSamples = p.minProbationSamples;
  }
  let minCooldownMs = DEFAULT_MIN_COOLDOWN_MS;
  if (p.minCooldownMs !== undefined) {
    if (!Number.isInteger(p.minCooldownMs) ||
        p.minCooldownMs < 3600 * 1000 ||
        p.minCooldownMs > 30 * 24 * 3600 * 1000)
      errors.push('min_cooldown_out_of_config_range');
    else minCooldownMs = p.minCooldownMs;
  }
  return { ok: errors.length === 0, errors,
    minProbationSamples, minCooldownMs, configIsDraft: true,
    price: null, sellable: 0,
    switchEscalationDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchEscalation(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateEscalationPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  const now = parseTime(input.now);
  if (now === null) return stop('invalid_now');
  const esc = input.escalation;
  if (!esc || typeof esc !== 'object' || Array.isArray(esc))
    return stop('escalation_required');
  const escalatedAt = parseTime(esc.escalatedAt);
  if (escalatedAt === null) return stop('invalid_escalated_at');
  if (escalatedAt > now) return stop('escalation_from_future');
  if (!Array.isArray(esc.recurrentCells) ||
      esc.recurrentCells.length === 0)
    return stop('recurrent_cells_required');
  const recurrent = new Set();
  for (const c of esc.recurrentCells) {
    const feature = c && typeof c === 'object' ? c.feature : c;
    if (typeof feature !== 'string' || !feature.trim())
      return stop('recurrent_cell_must_be_feature_name');
    if (recurrent.has(feature))
      return stop('duplicate_recurrent_cell', { feature });
    recurrent.add(feature);
    if (RESERVED_FEATURES.includes(feature))
      return stop('platform_reserved_escalate', { feature });
  }
  const base = { userId: input.userId, tier: input.tier,
    recurrentCells: [...recurrent].sort(),
    configIsDraft: true, charge: 0, price: null, sellable: 0,
    escalationChecked: true,
    switchEscalationDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
  const res = input.resolution;
  if (res === undefined || res === null) {
    return { ok: true,
      decision: 'escalation_open_auto_frozen_logic_only',
      autoReconcileFrozen: true,
      derived: { recurrentCount: recurrent.size,
        probationSampleCount: 0 }, ...base };
  }
  if (typeof res !== 'object' || Array.isArray(res))
    return stop('resolution_must_be_object');
  if (typeof res.rootCause !== 'string' ||
      res.rootCause.trim().length < 8 ||
      PLACEHOLDERS.includes(res.rootCause.trim().toLowerCase()))
    return stop('root_cause_must_be_real_text');
  const resolvedAt = parseTime(res.resolvedAt);
  if (resolvedAt === null) return stop('invalid_resolved_at');
  if (resolvedAt <= escalatedAt)
    return stop('resolution_must_follow_escalation');
  if (resolvedAt > now) return stop('resolution_from_future');
  if (typeof res.resolverId !== 'string' ||
      !res.resolverId.trim())
    return stop('resolver_id_required');
  if (typeof res.approverId !== 'string' ||
      !res.approverId.trim())
    return stop('approver_id_required');
  if (res.resolverId === res.approverId)
    return stop('resolver_must_not_self_approve');
  if (typeof res.fixPlanKey !== 'string' ||
      !res.fixPlanKey.trim())
    return stop('fix_plan_key_required');
  const samples = input.probationSamples;
  if (!Array.isArray(samples))
    return stop('probation_samples_must_be_array');
  if (input.declaredProbationSampleCount !== undefined &&
      input.declaredProbationSampleCount !== samples.length)
    return stop('declared_probation_sample_count_mismatch',
      { derived: { probationSampleCount: samples.length } });
  let prev = null;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (!s || typeof s !== 'object' || Array.isArray(s))
      return stop('probation_sample_must_be_object',
        { sampleIndex: i });
    const observedAt = parseTime(s.observedAt);
    if (observedAt === null)
      return stop('invalid_observed_at', { sampleIndex: i });
    if (observedAt <= resolvedAt)
      return stop('probation_must_follow_resolution',
        { sampleIndex: i });
    if (observedAt > now)
      return stop('probation_sample_from_future',
        { sampleIndex: i });
    if (prev !== null && observedAt <= prev)
      return stop('probation_samples_must_be_strictly_increasing',
        { sampleIndex: i });
    prev = observedAt;
    if (!Array.isArray(s.driftCells))
      return stop('probation_drift_cells_must_be_array',
        { sampleIndex: i });
    for (const c of s.driftCells) {
      if (RESERVED_FEATURES.includes(c))
        return stop('platform_reserved_drift_escalate',
          { sampleIndex: i, feature: c });
    }
    if (s.driftCells.length > 0)
      return stop('probation_drift_stays_frozen',
        { sampleIndex: i, driftCells: s.driftCells });
  }
  const derived = { recurrentCount: recurrent.size,
    probationSampleCount: samples.length,
    minProbationSamples: policy.minProbationSamples,
    cooldownElapsedMs: now - escalatedAt,
    minCooldownMs: policy.minCooldownMs };
  if (samples.length < policy.minProbationSamples ||
      now - escalatedAt < policy.minCooldownMs) {
    return { ok: true,
      decision: 'probation_incomplete_auto_frozen_logic_only',
      autoReconcileFrozen: true, derived, ...base };
  }
  return { ok: true,
    decision: 'escalation_resolved_unfreeze_auto_logic_only',
    autoReconcileFrozen: false, derived, ...base };
}
module.exports = { validateEscalationPolicy,
  checkSwitchEscalation, DEFAULT_MIN_PROBATION_SAMPLES,
  DEFAULT_MIN_COOLDOWN_MS };
