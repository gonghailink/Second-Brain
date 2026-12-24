'use strict';
/** membership_switch_watchlist_retire_check.js — 会员开关真执行
 * 巡检名单保留期满退役判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch/readback/reconcile/execution/closure/drift/
 * recovery/recurrence/escalation/watch/handover 分工：
 * 本件专管下一格「交接带入巡检名单的旧复发格，
 * 保留期满后凭什么才许退役出名单」。
 * 铁律：
 *  - 保留期未满永不退役，提前退役申请即停；
 *  - 退役须有足量巡检样本证据：样本在交接之后、
 *    时刻严格递增、不晚于现在、间隔不超草案上限，
 *    样本数只认派生计数自报不作数；
 *  - 名单格在任一样本再漂移一击判再冻结升级，
 *    非名单格漂移判重开纠偏，都不许退役蒙混；
 *  - 退役申请与批准须双人，申请人自批即停；
 *  - 无退役申请只判待退役/可退役，不凭空退役；
 *  - 平台保留开关出现在名单或样本漂移集即升级停，
 *    含管理员，矩阵社交仍 OFF_RESERVED；
 *  - 纯逻辑只判定退役，不真退役不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    退役对版≠已真接线≠宿主已真移出名单。 */
const RESERVED_FEATURES = ['matrix_social'];
const DEFAULT_MIN_PATROL_SAMPLES = 4;
const DEFAULT_MAX_PATROL_GAP_MS = 14 * 24 * 3600 * 1000;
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
    switchWatchlistRetireDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...(extra || {}) };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function parseCells(list, label) {
  const cells = new Set();
  for (const c of list) {
    const feature = c && typeof c === 'object' ? c.feature : c;
    if (typeof feature !== 'string' || !feature.trim())
      return { error: label + '_cell_must_be_feature_name' };
    if (cells.has(feature))
      return { error: 'duplicate_' + label + '_cell', feature };
    cells.add(feature);
    if (RESERVED_FEATURES.includes(feature))
      return { error: 'platform_reserved_escalate', feature };
  }
  return { cells };
}
function validateRetirePolicy(p = {}) {
  const errors = [];
  if (p.earlyRetire)
    errors.push('watchlist_must_serve_full_carry');
  if (p.retireWithoutPatrolEvidence)
    errors.push('retirement_requires_patrol_evidence');
  if (p.selfApprove)
    errors.push('retirement_must_be_dual_approved');
  if (p.ignoreRelapse)
    errors.push('relapse_must_refreeze_on_first_strike');
  if (p.trustDeclaredCounts)
    errors.push('retire_counts_must_be_derived');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  const cfg = { minPatrolSamples: DEFAULT_MIN_PATROL_SAMPLES,
    maxPatrolGapMs: DEFAULT_MAX_PATROL_GAP_MS };
  const ranges = { minPatrolSamples: [1, 100],
    maxPatrolGapMs: [3600 * 1000, 90 * 24 * 3600 * 1000] };
  for (const [k, [lo, hi]] of Object.entries(ranges)) {
    if (p[k] !== undefined) {
      if (!Number.isInteger(p[k]) || p[k] < lo || p[k] > hi)
        errors.push(k + '_out_of_config_range');
      else cfg[k] = p[k];
    }
  }
  return { ok: errors.length === 0, errors, ...cfg,
    configIsDraft: true, price: null, sellable: 0,
    switchWatchlistRetireDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchWatchlistRetire(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateRetirePolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  const now = parseTime(input.now);
  if (now === null) return stop('invalid_now');
  const handedAt = parseTime(input.handedAt);
  if (handedAt === null) return stop('invalid_handed_at');
  if (handedAt > now) return stop('handover_from_future');
  const carryUntil = parseTime(input.carryUntil);
  if (carryUntil === null) return stop('invalid_carry_until');
  if (carryUntil <= handedAt)
    return stop('carry_must_follow_handover');
  if (!Array.isArray(input.watchlistCells) ||
      input.watchlistCells.length === 0)
    return stop('watchlist_cells_required');
  const watchParsed = parseCells(input.watchlistCells, 'watchlist');
  if (watchParsed.error)
    return stop(watchParsed.error,
      { feature: watchParsed.feature });
  const watchlist = watchParsed.cells;
  if (input.declaredWatchlistCount !== undefined &&
      input.declaredWatchlistCount !== watchlist.size)
    return stop('declared_watchlist_count_mismatch',
      { derived: { watchlistCount: watchlist.size } });
  const samples = input.patrolSamples;
  if (!Array.isArray(samples))
    return stop('patrol_samples_must_be_array');
  if (input.declaredPatrolSampleCount !== undefined &&
      input.declaredPatrolSampleCount !== samples.length)
    return stop('declared_patrol_sample_count_mismatch',
      { derived: { patrolSampleCount: samples.length } });
  const base = { userId: input.userId, tier: input.tier,
    watchlistCells: [...watchlist].sort(),
    configIsDraft: true, charge: 0, price: null, sellable: 0,
    retireChecked: true, switchWatchlistRetireDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
  let prev = null;
  let relapse = null;
  let otherDrift = null;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (!s || typeof s !== 'object' || Array.isArray(s))
      return stop('patrol_sample_must_be_object',
        { sampleIndex: i });
    const observedAt = parseTime(s.observedAt);
    if (observedAt === null)
      return stop('invalid_observed_at', { sampleIndex: i });
    if (observedAt <= handedAt)
      return stop('patrol_must_follow_handover',
        { sampleIndex: i });
    if (observedAt > now)
      return stop('patrol_sample_from_future',
        { sampleIndex: i });
    if (prev !== null && observedAt <= prev)
      return stop('patrol_samples_must_be_strictly_increasing',
        { sampleIndex: i });
    if (prev !== null &&
        observedAt - prev > policy.maxPatrolGapMs)
      return stop('patrol_gap_too_wide', { sampleIndex: i,
        derived: { gapMs: observedAt - prev,
          maxPatrolGapMs: policy.maxPatrolGapMs } });
    prev = observedAt;
    if (!Array.isArray(s.driftCells))
      return stop('patrol_drift_cells_must_be_array',
        { sampleIndex: i });
    const driftParsed = parseCells(s.driftCells, 'drift');
    if (driftParsed.error)
      return stop(driftParsed.error ===
          'platform_reserved_escalate'
          ? 'platform_reserved_drift_escalate'
          : driftParsed.error,
        { sampleIndex: i, feature: driftParsed.feature });
    for (const c of driftParsed.cells) {
      if (watchlist.has(c) && relapse === null)
        relapse = { sampleIndex: i, feature: c };
      else if (!watchlist.has(c) && otherDrift === null)
        otherDrift = { sampleIndex: i, feature: c };
    }
  }
  const derived = { watchlistCount: watchlist.size,
    patrolSampleCount: samples.length,
    minPatrolSamples: policy.minPatrolSamples,
    carryElapsedMs: now - handedAt,
    carryMs: carryUntil - handedAt,
    carryRemainingMs: Math.max(0, carryUntil - now) };
  if (relapse !== null) {
    return { ok: true,
      decision: 'watchlist_relapse_refreeze_escalate_logic_only',
      autoReconcileFrozen: true, relapse, derived, ...base };
  }
  if (otherDrift !== null) {
    return { ok: true,
      decision: 'watchlist_other_drift_reopen_reconcile_logic_only',
      autoReconcileFrozen: false, otherDrift, derived, ...base };
  }
  const carryServed = now >= carryUntil;
  const evidenceEnough =
    samples.length >= policy.minPatrolSamples;
  const eligible = carryServed && evidenceEnough;
  const r = input.retirement;
  if (r === undefined || r === null) {
    return { ok: true,
      decision: eligible
        ? 'watchlist_retire_eligible_logic_only'
        : 'watchlist_retire_not_eligible_logic_only',
      autoReconcileFrozen: false, derived, ...base };
  }
  if (typeof r !== 'object' || Array.isArray(r))
    return stop('retirement_must_be_object');
  const requestedAt = parseTime(r.requestedAt);
  if (requestedAt === null) return stop('invalid_requested_at');
  if (requestedAt > now) return stop('retirement_from_future');
  if (requestedAt < carryUntil)
    return stop('early_retirement_forbidden',
      { derived: { requestedBeforeCarryMs:
        carryUntil - requestedAt } });
  if (typeof r.requestedBy !== 'string' || !r.requestedBy.trim())
    return stop('requested_by_required');
  if (typeof r.approvedBy !== 'string' || !r.approvedBy.trim())
    return stop('approved_by_required');
  if (r.requestedBy === r.approvedBy)
    return stop('retirement_must_be_dual_approved');
  if (!evidenceEnough)
    return stop('patrol_evidence_insufficient', { derived });
  return { ok: true,
    decision: 'watchlist_retired_logic_only',
    autoReconcileFrozen: false, derived, ...base };
}
module.exports = { validateRetirePolicy,
  checkSwitchWatchlistRetire,
  DEFAULT_MIN_PATROL_SAMPLES, DEFAULT_MAX_PATROL_GAP_MS };
