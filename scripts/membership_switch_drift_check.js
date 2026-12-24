'use strict';
/** membership_switch_drift_check.js — 会员开关真执行
 * 闭环后漂移巡检判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch（应然派生）/readback（回读对账）/
 * reconcile（纠偏计划）/execution（执行回执）/
 * closure（闭环验收）分工：本件专管下一格
 * 「闭环之后周期回读巡检，开关有没有悄悄漂移」。
 * 铁律：
 *  - 巡检样本须在闭环之后、时刻严格递增，
 *    闭环前旧快照冒充巡检即停；
 *  - 每份样本全格回读对派生应然，缺格/多格/
 *    重复格即停，不许抽查冒充巡检；
 *  - 末份样本须新鲜、相邻样本间隔不超草案
 *    上限（宿主可配置），巡检断档明报不冒充
 *    一直盯着；
 *  - 漂移格逐格点名并判重开纠偏，声明漂移数
 *    派生复算对不上即停；
 *  - 平台保留开关任一样本读开即升级停，
 *    含管理员，矩阵社交仍 OFF_RESERVED，
 *    永不进会员纠偏集；
 *  - 纯逻辑只判定巡检，不真翻开关不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    巡检对版≠已真接线≠宿主已真巡检。 */
const { checkSwitchReadback } =
  require('./membership_switch_readback_check.js');
// 草案默认（宿主可配置，未定版不冒充承诺）
const DEFAULT_MAX_SAMPLE_AGE_MS = 3600 * 1000;
const DEFAULT_MAX_GAP_MS = 24 * 3600 * 1000;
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
    driftChecked: false,
    switchDriftDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateDriftPolicy(p = {}) {
  const errors = [];
  if (p.skipPeriodicReadback)
    errors.push('periodic_readback_required_after_closure');
  if (p.sampleOnlyDriftCheck)
    errors.push('drift_check_must_cover_every_switch');
  if (p.acceptMonitoringGap)
    errors.push('monitoring_gap_never_counts_as_watched');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  if (p.ignoreDrift)
    errors.push('drift_must_reopen_reconcile');
  let maxSampleAgeMs = DEFAULT_MAX_SAMPLE_AGE_MS;
  if (p.maxSampleAgeMs !== undefined) {
    if (!Number.isInteger(p.maxSampleAgeMs) ||
        p.maxSampleAgeMs < 60 * 1000 ||
        p.maxSampleAgeMs > 7 * 24 * 3600 * 1000)
      errors.push('max_sample_age_out_of_config_range');
    else maxSampleAgeMs = p.maxSampleAgeMs;
  }
  let maxGapMs = DEFAULT_MAX_GAP_MS;
  if (p.maxGapMs !== undefined) {
    if (!Number.isInteger(p.maxGapMs) ||
        p.maxGapMs < 60 * 1000 ||
        p.maxGapMs > 30 * 24 * 3600 * 1000)
      errors.push('max_gap_out_of_config_range');
    else maxGapMs = p.maxGapMs;
  }
  return { ok: errors.length === 0, errors,
    maxSampleAgeMs, maxGapMs,
    configIsDraft: true, price: null, sellable: 0,
    driftChecked: false,
    switchDriftDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchDrift(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateDriftPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  const closedAt = parseTime(input.closedAt);
  const now = parseTime(input.now);
  if (closedAt === null) return stop('invalid_closed_at');
  if (now === null) return stop('invalid_now');
  if (closedAt > now) return stop('closure_from_future');
  const samples = input.samples;
  if (!Array.isArray(samples) || samples.length === 0)
    return stop('drift_samples_required_after_closure');
  if (input.declaredSampleCount !== undefined &&
      input.declaredSampleCount !== samples.length)
    return stop('declared_sample_count_mismatch',
      { derived: { sampleCount: samples.length } });
  let prev = closedAt;
  let maxGapSeenMs = 0;
  const driftByFeature = new Map();
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (!s || typeof s !== 'object' || Array.isArray(s))
      return stop('sample_must_be_object', { sampleIndex: i });
    const observedAt = parseTime(s.observedAt);
    if (observedAt === null)
      return stop('invalid_sample_observed_at',
        { sampleIndex: i });
    if (observedAt < closedAt)
      return stop('sample_before_closure_is_stale_snapshot',
        { sampleIndex: i });
    if (i > 0 && observedAt <= prev)
      return stop('samples_must_be_strictly_increasing',
        { sampleIndex: i });
    if (observedAt > now)
      return stop('sample_from_future', { sampleIndex: i });
    const gapMs = observedAt - prev;
    if (gapMs > maxGapSeenMs) maxGapSeenMs = gapMs;
    if (gapMs > policy.maxGapMs)
      return stop('monitoring_gap_exceeds_draft_limit',
        { sampleIndex: i,
          derived: { gapMs, maxGapMs: policy.maxGapMs } });
    prev = observedAt;
    const readback = checkSwitchReadback({
      userId: input.userId, tier: input.tier,
      isAdmin: input.isAdmin,
      singleGrants: input.singleGrants,
      platformSwitches: input.platformSwitches,
      appliedAt: input.closedAt,
      observedAt: s.observedAt, now: s.observedAt,
      observedSwitches: s.observedSwitches,
    });
    if (!readback.ok) {
      if (readback.reason === 'platform_reserved_read_on')
        return stop('platform_reserved_read_on_escalate',
          { sampleIndex: i,
            reservedReadOn: readback.reservedReadOn,
            mismatched: readback.mismatched });
      if (readback.reason ===
          'readback_not_matching_derived_switches' &&
          !readback.missing.length && !readback.extra.length) {
        for (const m of readback.mismatched)
          driftByFeature.set(m.feature,
            { feature: m.feature, expectedOn: m.expectedOn,
              observedOn: m.observedOn,
              firstSeenSample: driftByFeature.has(m.feature)
                ? driftByFeature.get(m.feature).firstSeenSample
                : i });
        continue;
      }
      return stop('sample_readback_invalid_' + readback.reason,
        { sampleIndex: i, missing: readback.missing,
          extra: readback.extra });
    }
  }
  const lastAgeMs = now - prev;
  if (lastAgeMs > policy.maxSampleAgeMs)
    return stop('latest_sample_stale_monitoring_lapsed',
      { derived: { lastAgeMs,
        maxSampleAgeMs: policy.maxSampleAgeMs } });
  const driftCells = [...driftByFeature.values()]
    .sort((a, b) => a.feature.localeCompare(b.feature));
  const derived = {
    sampleCount: samples.length,
    driftCount: driftCells.length,
    maxGapSeenMs, lastAgeMs,
    maxSampleAgeMs: policy.maxSampleAgeMs,
    maxGapMs: policy.maxGapMs,
  };
  if (input.declaredDriftCount !== undefined &&
      input.declaredDriftCount !== driftCells.length)
    return stop('declared_drift_count_mismatch', { derived });
  return { ok: true,
    decision: driftCells.length === 0
      ? 'no_drift_logic_only'
      : 'drift_detected_reopen_reconcile_logic_only',
    userId: input.userId, tier: input.tier,
    driftCells, derived, configIsDraft: true,
    charge: 0, price: null, sellable: 0,
    driftChecked: true,
    switchDriftDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateDriftPolicy, checkSwitchDrift,
  DEFAULT_MAX_SAMPLE_AGE_MS, DEFAULT_MAX_GAP_MS };
