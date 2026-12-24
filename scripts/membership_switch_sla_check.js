'use strict';
/** membership_switch_sla_check.js — 会员开关真执行
 * 开关案全链时限 SLA 判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch/readback/reconcile/execution/closure/drift/
 * recovery/recurrence/escalation/watch/handover/
 * watchlist_retire/case_audit 分工：本件专管下一格
 * 「一个开关案从检出漂移到纠偏、恢复、结案，
 * 每段耗时有没有超草案时限，超限有没有藏」。
 * 铁律：
 *  - 里程碑时序检出→纠偏→恢复→结案严格递增，
 *    倒序、未来时刻即停；缺里程碑只判进行中/
 *    已逾期，不冒充达标；
 *  - 每段耗时只认派生复算，宿主自报耗时
 *    对不上即停，不许自报说了算；
 *  - 任一段超草案时限判 SLA 违约升级并逐段点名，
 *    恰等于时限算达标；违约不许豁免蒙混；
 *  - 时限全为草案可配置，configIsDraft 不冒充承诺；
 *  - 平台保留开关出现在案内格集即升级停，
 *    含管理员，矩阵社交仍 OFF_RESERVED；
 *  - 纯逻辑只判定 SLA，不真计时不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    SLA 对版≠已真接线≠宿主已真达标。 */
const RESERVED_FEATURES = ['matrix_social'];
const DEFAULT_MAX_RECONCILE_MS = 24 * 3600 * 1000;
const DEFAULT_MAX_RECOVER_MS = 72 * 3600 * 1000;
const DEFAULT_MAX_CLOSE_MS = 30 * 24 * 3600 * 1000;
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
    switchSlaDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...(extra || {}) };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateSlaPolicy(p = {}) {
  const errors = [];
  if (p.waiveSla)
    errors.push('sla_breach_must_not_be_waived');
  if (p.ignoreBreach)
    errors.push('sla_breach_must_escalate');
  if (p.trustDeclaredDurations)
    errors.push('sla_durations_must_be_derived');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  const cfg = { maxReconcileMs: DEFAULT_MAX_RECONCILE_MS,
    maxRecoverMs: DEFAULT_MAX_RECOVER_MS,
    maxCloseMs: DEFAULT_MAX_CLOSE_MS };
  const ranges = {
    maxReconcileMs: [60 * 1000, 30 * 24 * 3600 * 1000],
    maxRecoverMs: [60 * 1000, 90 * 24 * 3600 * 1000],
    maxCloseMs: [3600 * 1000, 365 * 24 * 3600 * 1000] };
  for (const [k, [lo, hi]] of Object.entries(ranges)) {
    if (p[k] !== undefined) {
      if (!Number.isInteger(p[k]) || p[k] < lo || p[k] > hi)
        errors.push(k + '_out_of_config_range');
      else cfg[k] = p[k];
    }
  }
  if (cfg.maxRecoverMs < cfg.maxReconcileMs)
    errors.push('recover_limit_must_not_precede_reconcile');
  if (cfg.maxCloseMs < cfg.maxRecoverMs)
    errors.push('close_limit_must_not_precede_recover');
  return { ok: errors.length === 0, errors, ...cfg,
    configIsDraft: true, price: null, sellable: 0,
    switchSlaDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchSla(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateSlaPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  if (typeof input.caseId !== 'string' || !input.caseId.trim())
    return stop('case_id_required');
  const now = parseTime(input.now);
  if (now === null) return stop('invalid_now');
  if (Array.isArray(input.caseCells)) {
    for (const c of input.caseCells) {
      const feature = c && typeof c === 'object' ? c.feature : c;
      if (RESERVED_FEATURES.includes(feature))
        return stop('platform_reserved_escalate', { feature });
    }
  }
  const m = input.milestones;
  if (!m || typeof m !== 'object' || Array.isArray(m))
    return stop('milestones_required');
  const detectedAt = parseTime(m.detectedAt);
  if (detectedAt === null) return stop('invalid_detected_at');
  if (detectedAt > now) return stop('detection_from_future');
  const legs = [
    { name: 'reconcile', field: 'reconciledAt',
      limitMs: policy.maxReconcileMs },
    { name: 'recover', field: 'recoveredAt',
      limitMs: policy.maxRecoverMs },
    { name: 'close', field: 'closedAt',
      limitMs: policy.maxCloseMs }];
  const base = { userId: input.userId, caseId: input.caseId,
    tier: input.tier,
    configIsDraft: true, charge: 0, price: null, sellable: 0,
    slaChecked: true, switchSlaDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
  const derived = { legs: {}, breaches: [],
    pendingLegs: [], overdueLegs: [] };
  let prev = detectedAt;
  let gapSeen = false;
  for (const leg of legs) {
    const raw = m[leg.field];
    if (raw === undefined || raw === null) {
      gapSeen = true;
      derived.pendingLegs.push(leg.name);
      if (now - detectedAt > leg.limitMs)
        derived.overdueLegs.push(leg.name);
      derived.legs[leg.name] = { durationMs: null,
        limitMs: leg.limitMs,
        elapsedMs: now - detectedAt };
      continue;
    }
    if (gapSeen)
      return stop('milestone_gap_before_' + leg.name,
        { leg: leg.name });
    const at = parseTime(raw);
    if (at === null)
      return stop('invalid_' + leg.field, { leg: leg.name });
    if (at > now)
      return stop('milestone_from_future', { leg: leg.name });
    if (at <= prev)
      return stop('milestones_must_be_strictly_increasing',
        { leg: leg.name });
    prev = at;
    const durationMs = at - detectedAt;
    const declared = input.declaredDurations &&
      input.declaredDurations[leg.name];
    if (declared !== undefined && declared !== durationMs)
      return stop('declared_duration_mismatch',
        { leg: leg.name, derived: { durationMs } });
    derived.legs[leg.name] = { durationMs,
      limitMs: leg.limitMs };
    if (durationMs > leg.limitMs)
      derived.breaches.push(leg.name);
  }
  if (derived.breaches.length > 0) {
    return { ok: true,
      decision: 'sla_breached_escalate_logic_only',
      autoReconcileFrozen: true, derived, ...base };
  }
  if (derived.overdueLegs.length > 0) {
    return { ok: true,
      decision: 'sla_overdue_escalate_logic_only',
      autoReconcileFrozen: true, derived, ...base };
  }
  if (derived.pendingLegs.length > 0) {
    return { ok: true,
      decision: 'sla_in_progress_logic_only',
      autoReconcileFrozen: false, derived, ...base };
  }
  return { ok: true,
    decision: 'sla_met_logic_only',
    autoReconcileFrozen: false, derived, ...base };
}
module.exports = { validateSlaPolicy, checkSwitchSla,
  DEFAULT_MAX_RECONCILE_MS, DEFAULT_MAX_RECOVER_MS,
  DEFAULT_MAX_CLOSE_MS };
