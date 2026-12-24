'use strict';
/** membership_switch_watch_check.js — 会员开关真执行
 * 解冻后加强观察判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch（应然派生）/readback（回读对账）/
 * reconcile（纠偏计划）/execution（执行回执）/
 * closure（闭环验收）/drift（日常漂移巡检）/
 * recovery（漂移后恢复）/recurrence（复发升级冻结）/
 * escalation（升级解冻资格）分工：本件专管下一格
 * 「解冻恢复自动之后，加强观察期内旧复发格
 * 再漂移是不是一击即再冻结」。
 * 铁律：
 *  - 观察样本须在解冻之后、时刻严格递增、不晚于
 *    现在，解冻前旧快照冒充观察即停；
 *  - 旧复发格在观察期内任一样本再漂移，一击判
 *    再冻结升级，不许等攒够复发阈值；
 *  - 非旧复发格漂移只判重开纠偏，不冒充复发，
 *    也不许静默忽略；
 *  - 观察不断档：相邻样本间隔不超草案上限，末份
 *    样本须新鲜，样本数只认派生计数自报不作数；
 *  - 观察期满且样本足量全零漂移，才判回日常巡检；
 *  - 平台保留开关任一样本读开即升级停，含管理员，
 *    矩阵社交仍 OFF_RESERVED，永不进纠偏集；
 *  - 纯逻辑只判定观察，不真冻结不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    观察对版≠已真接线≠宿主已真再冻结。 */
const RESERVED_FEATURES = ['matrix_social'];
const DEFAULT_WATCH_MS = 7 * 24 * 3600 * 1000;
const DEFAULT_MIN_WATCH_SAMPLES = 3;
const DEFAULT_MAX_GAP_MS = 48 * 3600 * 1000;
const DEFAULT_MAX_SAMPLE_AGE_MS = 48 * 3600 * 1000;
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
    switchWatchDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...(extra || {}) };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateWatchPolicy(p = {}) {
  const errors = [];
  if (p.skipWatch)
    errors.push('post_unfreeze_watch_required');
  if (p.waitForRecurrenceThreshold)
    errors.push('relapse_must_refreeze_on_first_strike');
  if (p.ignoreOtherDrift)
    errors.push('other_drift_must_reopen_reconcile');
  if (p.trustDeclaredCounts)
    errors.push('watch_counts_must_be_derived');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  const cfg = { watchMs: DEFAULT_WATCH_MS,
    minWatchSamples: DEFAULT_MIN_WATCH_SAMPLES,
    maxGapMs: DEFAULT_MAX_GAP_MS,
    maxSampleAgeMs: DEFAULT_MAX_SAMPLE_AGE_MS };
  const ranges = { watchMs: [3600 * 1000, 90 * 24 * 3600 * 1000],
    minWatchSamples: [1, 50],
    maxGapMs: [60 * 1000, 30 * 24 * 3600 * 1000],
    maxSampleAgeMs: [60 * 1000, 30 * 24 * 3600 * 1000] };
  for (const [k, [lo, hi]] of Object.entries(ranges)) {
    if (p[k] !== undefined) {
      if (!Number.isInteger(p[k]) || p[k] < lo || p[k] > hi)
        errors.push(k + '_out_of_config_range');
      else cfg[k] = p[k];
    }
  }
  return { ok: errors.length === 0, errors, ...cfg,
    configIsDraft: true, price: null, sellable: 0,
    switchWatchDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchWatch(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateWatchPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  const now = parseTime(input.now);
  if (now === null) return stop('invalid_now');
  const unfrozenAt = parseTime(input.unfrozenAt);
  if (unfrozenAt === null) return stop('invalid_unfrozen_at');
  if (unfrozenAt > now) return stop('unfreeze_from_future');
  if (!Array.isArray(input.recurrentCells) ||
      input.recurrentCells.length === 0)
    return stop('recurrent_cells_required');
  const recurrent = new Set();
  for (const c of input.recurrentCells) {
    const feature = c && typeof c === 'object' ? c.feature : c;
    if (typeof feature !== 'string' || !feature.trim())
      return stop('recurrent_cell_must_be_feature_name');
    if (recurrent.has(feature))
      return stop('duplicate_recurrent_cell', { feature });
    recurrent.add(feature);
    if (RESERVED_FEATURES.includes(feature))
      return stop('platform_reserved_escalate', { feature });
  }
  const samples = input.watchSamples;
  if (!Array.isArray(samples))
    return stop('watch_samples_must_be_array');
  if (input.declaredWatchSampleCount !== undefined &&
      input.declaredWatchSampleCount !== samples.length)
    return stop('declared_watch_sample_count_mismatch',
      { derived: { watchSampleCount: samples.length } });
  const base = { userId: input.userId, tier: input.tier,
    recurrentCells: [...recurrent].sort(),
    configIsDraft: true, charge: 0, price: null, sellable: 0,
    watchChecked: true, switchWatchDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
  let prev = null;
  let relapse = null;
  let otherDrift = null;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (!s || typeof s !== 'object' || Array.isArray(s))
      return stop('watch_sample_must_be_object',
        { sampleIndex: i });
    const observedAt = parseTime(s.observedAt);
    if (observedAt === null)
      return stop('invalid_observed_at', { sampleIndex: i });
    if (observedAt <= unfrozenAt)
      return stop('watch_must_follow_unfreeze',
        { sampleIndex: i });
    if (observedAt > now)
      return stop('watch_sample_from_future',
        { sampleIndex: i });
    if (prev !== null && observedAt <= prev)
      return stop('watch_samples_must_be_strictly_increasing',
        { sampleIndex: i });
    if (prev !== null && observedAt - prev > policy.maxGapMs)
      return stop('watch_gap_too_wide', { sampleIndex: i,
        derived: { gapMs: observedAt - prev,
          maxGapMs: policy.maxGapMs } });
    prev = observedAt;
    if (!Array.isArray(s.driftCells))
      return stop('watch_drift_cells_must_be_array',
        { sampleIndex: i });
    const seenCell = new Set();
    for (const c of s.driftCells) {
      if (typeof c !== 'string' || !c.trim())
        return stop('drift_cell_must_be_feature_name',
          { sampleIndex: i });
      if (seenCell.has(c))
        return stop('duplicate_drift_cell',
          { sampleIndex: i, feature: c });
      seenCell.add(c);
      if (RESERVED_FEATURES.includes(c))
        return stop('platform_reserved_drift_escalate',
          { sampleIndex: i, feature: c });
      if (recurrent.has(c) && relapse === null)
        relapse = { sampleIndex: i, feature: c };
      else if (!recurrent.has(c) && otherDrift === null)
        otherDrift = { sampleIndex: i, feature: c };
    }
  }
  const derived = { recurrentCount: recurrent.size,
    watchSampleCount: samples.length,
    minWatchSamples: policy.minWatchSamples,
    watchElapsedMs: now - unfrozenAt,
    watchMs: policy.watchMs,
    lastSampleAgeMs: prev === null ? null : now - prev };
  if (relapse !== null) {
    return { ok: true,
      decision: 'watch_relapse_refreeze_escalate_logic_only',
      autoReconcileFrozen: true, relapse, derived, ...base };
  }
  if (otherDrift !== null) {
    return { ok: true,
      decision: 'watch_other_drift_reopen_reconcile_logic_only',
      autoReconcileFrozen: false, otherDrift, derived,
      ...base };
  }
  if (samples.length === 0 ||
      now - prev > policy.maxSampleAgeMs) {
    return { ok: true,
      decision: 'watch_sample_stale_logic_only',
      autoReconcileFrozen: false, derived, ...base };
  }
  if (samples.length < policy.minWatchSamples ||
      now - unfrozenAt < policy.watchMs) {
    return { ok: true,
      decision: 'watch_ongoing_logic_only',
      autoReconcileFrozen: false, derived, ...base };
  }
  return { ok: true,
    decision: 'watch_complete_return_drift_patrol_logic_only',
    autoReconcileFrozen: false, derived, ...base };
}
module.exports = { validateWatchPolicy, checkSwitchWatch,
  DEFAULT_WATCH_MS, DEFAULT_MIN_WATCH_SAMPLES,
  DEFAULT_MAX_GAP_MS, DEFAULT_MAX_SAMPLE_AGE_MS };
