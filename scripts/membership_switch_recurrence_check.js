'use strict';
/** membership_switch_recurrence_check.js — 会员开关真执行
 * 恢复后复发升级判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch（应然派生）/readback（回读对账）/
 * reconcile（纠偏计划）/execution（执行回执）/
 * closure（闭环验收）/drift（漂移巡检）/
 * recovery（漂移后恢复闭环）分工：本件专管下一格
 * 「同一格恢复后反复漂移，是不是该停自动纠偏升级」。
 * 铁律：
 *  - 复发只认派生计数：窗口内同格漂移次数由
 *    episodes 逐件复算，宿主自报次数不作数；
 *  - 达草案阈值判升级并冻结自动纠偏（只判定，
 *    不真冻结），永不无限自动恢复掩盖根因；
 *  - 每轮恢复 planKey 须全册唯一，旧计划重放
 *    不算新一轮恢复；时序严格递增；
 *  - 平台保留开关出现在漂移集即升级停，含管理员，
 *    矩阵社交仍 OFF_RESERVED，永不进纠偏集；
 *  - 纯逻辑只判定复发，不真翻开关不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    复发对版≠已真接线≠宿主已真升级处置。 */
const RESERVED_FEATURES = ['matrix_social'];
const DEFAULT_THRESHOLD = 3;
const DEFAULT_WINDOW_MS = 30 * 24 * 3600 * 1000;
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'credential', 'privateKey'];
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
    switchRecurrenceDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...(extra || {}) };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateRecurrencePolicy(p = {}) {
  const errors = [];
  if (p.autoRecoverForever)
    errors.push('recurrence_must_escalate_not_auto_recover_forever');
  if (p.ignoreRecurrence)
    errors.push('repeated_drift_must_not_be_ignored');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  if (p.trustDeclaredCounts)
    errors.push('recurrence_counts_must_be_derived');
  let threshold = DEFAULT_THRESHOLD;
  if (p.threshold !== undefined) {
    if (!Number.isInteger(p.threshold) ||
        p.threshold < 2 || p.threshold > 10)
      errors.push('threshold_out_of_config_range');
    else threshold = p.threshold;
  }
  let windowMs = DEFAULT_WINDOW_MS;
  if (p.windowMs !== undefined) {
    if (!Number.isInteger(p.windowMs) ||
        p.windowMs < 3600 * 1000 ||
        p.windowMs > 365 * 24 * 3600 * 1000)
      errors.push('window_out_of_config_range');
    else windowMs = p.windowMs;
  }
  return { ok: errors.length === 0, errors,
    threshold, windowMs, configIsDraft: true,
    price: null, sellable: 0,
    switchRecurrenceDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchRecurrence(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateRecurrencePolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  const now = parseTime(input.now);
  if (now === null) return stop('invalid_now');
  const episodes = input.episodes;
  if (!Array.isArray(episodes))
    return stop('episodes_must_be_array');
  if (input.declaredEpisodeCount !== undefined &&
      input.declaredEpisodeCount !== episodes.length)
    return stop('declared_episode_count_mismatch',
      { derived: { episodeCount: episodes.length } });
  const planKeys = new Set();
  const byFeature = new Map();
  let prevDetected = null;
  let pendingRecovery = false;
  for (let i = 0; i < episodes.length; i++) {
    const e = episodes[i];
    if (!e || typeof e !== 'object' || Array.isArray(e))
      return stop('episode_must_be_object', { episodeIndex: i });
    const detectedAt = parseTime(e.driftDetectedAt);
    if (detectedAt === null)
      return stop('invalid_drift_detected_at', { episodeIndex: i });
    if (detectedAt > now)
      return stop('episode_from_future', { episodeIndex: i });
    if (prevDetected !== null && detectedAt <= prevDetected)
      return stop('episodes_must_be_strictly_increasing',
        { episodeIndex: i });
    prevDetected = detectedAt;
    if (!Array.isArray(e.driftCells) || e.driftCells.length === 0)
      return stop('drift_cells_required', { episodeIndex: i });
    const cells = new Set();
    for (const c of e.driftCells) {
      if (typeof c !== 'string' || !c.trim())
        return stop('drift_cell_must_be_feature_name',
          { episodeIndex: i });
      if (cells.has(c))
        return stop('duplicate_drift_cell_in_episode',
          { episodeIndex: i, feature: c });
      cells.add(c);
      if (RESERVED_FEATURES.includes(c))
        return stop('platform_reserved_drift_escalate',
          { episodeIndex: i, feature: c });
    }
    const isLast = i === episodes.length - 1;
    if (e.recoveredAt === undefined || e.recoveredAt === null) {
      if (!isLast)
        return stop('only_latest_episode_may_be_unrecovered',
          { episodeIndex: i });
      pendingRecovery = true;
    } else {
      const recoveredAt = parseTime(e.recoveredAt);
      if (recoveredAt === null)
        return stop('invalid_recovered_at', { episodeIndex: i });
      if (recoveredAt <= detectedAt)
        return stop('recovery_must_follow_detection',
          { episodeIndex: i });
      if (recoveredAt > now)
        return stop('recovery_from_future', { episodeIndex: i });
      if (typeof e.recoveryPlanKey !== 'string' ||
          !e.recoveryPlanKey.trim())
        return stop('recovery_plan_key_required',
          { episodeIndex: i });
      if (planKeys.has(e.recoveryPlanKey))
        return stop('recovery_plan_replay_never_counts',
          { episodeIndex: i });
      planKeys.add(e.recoveryPlanKey);
    }
    if (now - detectedAt <= policy.windowMs) {
      for (const c of cells) {
        const rec = byFeature.get(c) ||
          { feature: c, countInWindow: 0, episodeIndexes: [] };
        rec.countInWindow += 1;
        rec.episodeIndexes.push(i);
        byFeature.set(c, rec);
      }
    }
  }
  const recurrentCells = [...byFeature.values()]
    .filter((r) => r.countInWindow >= policy.threshold)
    .sort((a, b) => a.feature.localeCompare(b.feature));
  const derived = {
    episodeCount: episodes.length,
    recurrentCount: recurrentCells.length,
    threshold: policy.threshold,
    windowMs: policy.windowMs,
    pendingRecovery,
  };
  if (input.declaredRecurrentCount !== undefined &&
      input.declaredRecurrentCount !== recurrentCells.length)
    return stop('declared_recurrent_count_mismatch', { derived });
  return { ok: true,
    decision: recurrentCells.length > 0
      ? 'recurrence_escalate_freeze_auto_reconcile_logic_only'
      : pendingRecovery
        ? 'recovery_pending_logic_only'
        : 'no_recurrence_logic_only',
    userId: input.userId, tier: input.tier,
    recurrentCells, derived, configIsDraft: true,
    charge: 0, price: null, sellable: 0,
    recurrenceChecked: true,
    switchRecurrenceDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateRecurrencePolicy,
  checkSwitchRecurrence, DEFAULT_THRESHOLD, DEFAULT_WINDOW_MS };
