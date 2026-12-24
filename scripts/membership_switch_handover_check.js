'use strict';
/** membership_switch_handover_check.js — 会员开关真执行
 * 观察期满回日常巡检交接判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch（应然派生）/readback（回读对账）/
 * reconcile（纠偏计划）/execution（执行回执）/
 * closure（闭环验收）/drift（日常漂移巡检）/
 * recovery（漂移后恢复）/recurrence（复发升级冻结）/
 * escalation（升级解冻资格）/watch（解冻后加强观察）
 * 分工：本件专管下一格「加强观察期满判回日常巡检
 * 之后，交接有没有断档、旧复发格有没有带进
 * 巡检名单、首巡样本是不是真干净」。
 * 铁律：
 *  - 交接不断档：观察完成到交接的间隔不超草案
 *    上限，超限即停，不许无主空窗冒充已交接；
 *  - 旧复发格必须全数带入巡检名单，缺一格、
 *    多一格都点名停，名单保留期不短于草案下限；
 *  - 交接须换手：交出方与接收方同人即停，
 *    自交自接不算交接；
 *  - 首巡样本须在交接之后、延迟不超草案上限、
 *    不晚于现在；旧复发格首巡再漂移一击判
 *    再冻结升级，非旧格漂移判重开纠偏，
 *    都不许静默忽略；无首巡只判待首巡；
 *  - 名单格数只认派生计数，宿主自报不作数；
 *  - 平台保留开关出现在复发集、名单或首巡
 *    漂移集即升级停，含管理员，矩阵社交仍
 *    OFF_RESERVED，永不进纠偏集；
 *  - 纯逻辑只判定交接，不真交接不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    交接对版≠已真接线≠宿主已真恢复巡检。 */
const RESERVED_FEATURES = ['matrix_social'];
const DEFAULT_MAX_HANDOVER_GAP_MS = 48 * 3600 * 1000;
const DEFAULT_MIN_CARRY_MS = 30 * 24 * 3600 * 1000;
const DEFAULT_MAX_FIRST_PATROL_DELAY_MS = 24 * 3600 * 1000;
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
    switchHandoverDelivered: false,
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
function validateHandoverPolicy(p = {}) {
  const errors = [];
  if (p.skipHandover)
    errors.push('watch_to_patrol_handover_required');
  if (p.dropWatchlist)
    errors.push('recurrent_cells_must_carry_into_patrol');
  if (p.allowHandoverGap)
    errors.push('handover_gap_must_not_be_unowned');
  if (p.selfHandover)
    errors.push('handover_must_change_owner');
  if (p.trustDeclaredCounts)
    errors.push('handover_counts_must_be_derived');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  const cfg = { maxHandoverGapMs: DEFAULT_MAX_HANDOVER_GAP_MS,
    minCarryMs: DEFAULT_MIN_CARRY_MS,
    maxFirstPatrolDelayMs: DEFAULT_MAX_FIRST_PATROL_DELAY_MS };
  const ranges = {
    maxHandoverGapMs: [3600 * 1000, 30 * 24 * 3600 * 1000],
    minCarryMs: [24 * 3600 * 1000, 365 * 24 * 3600 * 1000],
    maxFirstPatrolDelayMs: [3600 * 1000, 30 * 24 * 3600 * 1000] };
  for (const [k, [lo, hi]] of Object.entries(ranges)) {
    if (p[k] !== undefined) {
      if (!Number.isInteger(p[k]) || p[k] < lo || p[k] > hi)
        errors.push(k + '_out_of_config_range');
      else cfg[k] = p[k];
    }
  }
  return { ok: errors.length === 0, errors, ...cfg,
    configIsDraft: true, price: null, sellable: 0,
    switchHandoverDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchHandover(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateHandoverPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  const now = parseTime(input.now);
  if (now === null) return stop('invalid_now');
  const watchCompletedAt = parseTime(input.watchCompletedAt);
  if (watchCompletedAt === null)
    return stop('invalid_watch_completed_at');
  if (watchCompletedAt > now)
    return stop('watch_completion_from_future');
  if (!Array.isArray(input.recurrentCells) ||
      input.recurrentCells.length === 0)
    return stop('recurrent_cells_required');
  const recurrentParsed = parseCells(input.recurrentCells,
    'recurrent');
  if (recurrentParsed.error)
    return stop(recurrentParsed.error,
      { feature: recurrentParsed.feature });
  const recurrent = recurrentParsed.cells;
  const base = { userId: input.userId, tier: input.tier,
    recurrentCells: [...recurrent].sort(),
    configIsDraft: true, charge: 0, price: null, sellable: 0,
    handoverChecked: true, switchHandoverDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
  const h = input.handover;
  if (h === undefined || h === null) {
    const overdue = now - watchCompletedAt >
      policy.maxHandoverGapMs;
    return { ok: true,
      decision: overdue
        ? 'handover_overdue_logic_only'
        : 'handover_pending_logic_only',
      autoReconcileFrozen: false,
      derived: { recurrentCount: recurrent.size,
        watchlistCount: 0,
        sinceWatchCompleteMs: now - watchCompletedAt,
        maxHandoverGapMs: policy.maxHandoverGapMs },
      ...base };
  }
  if (typeof h !== 'object' || Array.isArray(h))
    return stop('handover_must_be_object');
  const handedAt = parseTime(h.handedAt);
  if (handedAt === null) return stop('invalid_handed_at');
  if (handedAt <= watchCompletedAt)
    return stop('handover_must_follow_watch_completion');
  if (handedAt > now) return stop('handover_from_future');
  if (handedAt - watchCompletedAt > policy.maxHandoverGapMs)
    return stop('handover_gap_too_wide',
      { derived: { gapMs: handedAt - watchCompletedAt,
        maxHandoverGapMs: policy.maxHandoverGapMs } });
  if (typeof h.fromOwnerId !== 'string' ||
      !h.fromOwnerId.trim())
    return stop('from_owner_id_required');
  if (typeof h.toOwnerId !== 'string' || !h.toOwnerId.trim())
    return stop('to_owner_id_required');
  if (h.fromOwnerId === h.toOwnerId)
    return stop('handover_must_change_owner');
  if (!Array.isArray(h.watchlistCells))
    return stop('watchlist_cells_must_be_array');
  if (h.declaredWatchlistCount !== undefined &&
      h.declaredWatchlistCount !== h.watchlistCells.length)
    return stop('declared_watchlist_count_mismatch',
      { derived: { watchlistCount: h.watchlistCells.length } });
  const watchParsed = parseCells(h.watchlistCells, 'watchlist');
  if (watchParsed.error)
    return stop(watchParsed.error,
      { feature: watchParsed.feature });
  const watchlist = watchParsed.cells;
  const missing = [...recurrent]
    .filter((c) => !watchlist.has(c)).sort();
  if (missing.length > 0)
    return stop('watchlist_missing_recurrent_cells',
      { missing });
  const extra = [...watchlist]
    .filter((c) => !recurrent.has(c)).sort();
  if (extra.length > 0)
    return stop('watchlist_extra_cells', { extra });
  const carryUntil = parseTime(h.carryUntil);
  if (carryUntil === null) return stop('invalid_carry_until');
  if (carryUntil - handedAt < policy.minCarryMs)
    return stop('watchlist_carry_too_short',
      { derived: { carryMs: carryUntil - handedAt,
        minCarryMs: policy.minCarryMs } });
  const derived = { recurrentCount: recurrent.size,
    watchlistCount: watchlist.size,
    handoverGapMs: handedAt - watchCompletedAt,
    carryMs: carryUntil - handedAt,
    minCarryMs: policy.minCarryMs };
  const fp = h.firstPatrol;
  if (fp === undefined || fp === null) {
    const overdue = now - handedAt >
      policy.maxFirstPatrolDelayMs;
    return { ok: true,
      decision: overdue
        ? 'handover_first_patrol_overdue_logic_only'
        : 'handover_done_first_patrol_pending_logic_only',
      autoReconcileFrozen: false, derived, ...base };
  }
  if (typeof fp !== 'object' || Array.isArray(fp))
    return stop('first_patrol_must_be_object');
  const patrolledAt = parseTime(fp.patrolledAt);
  if (patrolledAt === null) return stop('invalid_patrolled_at');
  if (patrolledAt <= handedAt)
    return stop('first_patrol_must_follow_handover');
  if (patrolledAt > now)
    return stop('first_patrol_from_future');
  if (patrolledAt - handedAt > policy.maxFirstPatrolDelayMs)
    return stop('first_patrol_delay_too_wide',
      { derived: { delayMs: patrolledAt - handedAt,
        maxFirstPatrolDelayMs:
          policy.maxFirstPatrolDelayMs } });
  if (!Array.isArray(fp.driftCells))
    return stop('first_patrol_drift_cells_must_be_array');
  const driftParsed = parseCells(fp.driftCells, 'drift');
  if (driftParsed.error)
    return stop(driftParsed.error === 'platform_reserved_escalate'
        ? 'platform_reserved_drift_escalate'
        : driftParsed.error,
      { feature: driftParsed.feature });
  const relapseCells = [...driftParsed.cells]
    .filter((c) => recurrent.has(c)).sort();
  const otherCells = [...driftParsed.cells]
    .filter((c) => !recurrent.has(c)).sort();
  if (relapseCells.length > 0) {
    return { ok: true,
      decision: 'handover_relapse_refreeze_escalate_logic_only',
      autoReconcileFrozen: true, relapseCells,
      derived, ...base };
  }
  if (otherCells.length > 0) {
    return { ok: true,
      decision:
        'handover_other_drift_reopen_reconcile_logic_only',
      autoReconcileFrozen: false, otherCells,
      derived, ...base };
  }
  return { ok: true,
    decision: 'handover_complete_patrol_resumed_logic_only',
    autoReconcileFrozen: false, derived, ...base };
}
module.exports = { validateHandoverPolicy, checkSwitchHandover,
  DEFAULT_MAX_HANDOVER_GAP_MS, DEFAULT_MIN_CARRY_MS,
  DEFAULT_MAX_FIRST_PATROL_DELAY_MS };
