'use strict';
/** membership_switch_compensation_check.js — 会员开关真执行
 * 开关受影响补偿判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch/readback/reconcile/execution/closure/drift/
 * recovery/recurrence/escalation/watch/handover/
 * watchlist_retire/case_audit/sla/breach_notice 分工：
 * 本件专管下一格「开关错开/错关期间用户受影响，
 * 补偿按什么派生、有没有重复补、补了认不认账」。
 * 铁律：
 *  - 受影响时长只认派生复算（错开起→纠正止），
 *    宿主自报时长对不上即停；
 *  - 补偿只许延长天数或额度抵扣二选一明示，
 *    不许现金承诺、不许折现，price 恒 null；
 *  - 补偿量随受影响时长单调不减，草案倍率
 *    可配置，configIsDraft 不冒充承诺；
 *  - 同一案同一用户只补一次，重复补偿即停；
 *    补偿须用户可见确认记录，暗补不算；
 *  - 免费档受影响同样登记补偿（延长不适用时
 *    记额度），不许因没付费就不认账；
 *  - 平台保留开关出现在影响集即升级停，
 *    含管理员，矩阵社交仍 OFF_RESERVED；
 *  - 纯逻辑只判定补偿，不真发放不落库，
 *    sellable=0，真数仍会员0/15，
 *    补偿对版≠已真接线≠宿主已真发放。 */
const RESERVED_FEATURES = ['matrix_social'];
const DEFAULT_COMPENSATION_MULTIPLIER = 2;
const DEFAULT_MIN_AFFECTED_MS = 3600 * 1000;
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
    switchCompensationDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...(extra || {}) };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateCompensationPolicy(p = {}) {
  const errors = [];
  if (p.cashCompensation)
    errors.push('compensation_must_not_be_cash');
  if (p.freeTierNoCompensation)
    errors.push('free_tier_impact_must_be_recorded');
  if (p.trustDeclaredAffected)
    errors.push('affected_duration_must_be_derived');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  const cfg = {
    compensationMultiplier: DEFAULT_COMPENSATION_MULTIPLIER,
    minAffectedMs: DEFAULT_MIN_AFFECTED_MS };
  if (p.compensationMultiplier !== undefined) {
    if (typeof p.compensationMultiplier !== 'number' ||
        p.compensationMultiplier < 1 ||
        p.compensationMultiplier > 10)
      errors.push('compensationMultiplier_out_of_config_range');
    else cfg.compensationMultiplier = p.compensationMultiplier;
  }
  if (p.minAffectedMs !== undefined) {
    if (!Number.isInteger(p.minAffectedMs) ||
        p.minAffectedMs < 0 ||
        p.minAffectedMs > 30 * 24 * 3600 * 1000)
      errors.push('minAffectedMs_out_of_config_range');
    else cfg.minAffectedMs = p.minAffectedMs;
  }
  return { ok: errors.length === 0, errors, ...cfg,
    configIsDraft: true, price: null, sellable: 0,
    switchCompensationDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkCompensation(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateCompensationPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  if (typeof input.caseId !== 'string' || !input.caseId.trim())
    return stop('case_id_required');
  const now = parseTime(input.now);
  if (now === null) return stop('invalid_now');
  const affectedFrom = parseTime(input.affectedFrom);
  const correctedAt = parseTime(input.correctedAt);
  if (affectedFrom === null) return stop('invalid_affected_from');
  if (correctedAt === null) return stop('invalid_corrected_at');
  if (affectedFrom > now || correctedAt > now)
    return stop('impact_window_from_future');
  if (correctedAt <= affectedFrom)
    return stop('impact_window_must_be_positive');
  if (!Array.isArray(input.affectedCells) ||
      input.affectedCells.length === 0)
    return stop('affected_cells_required');
  for (const c of input.affectedCells) {
    const feature = c && typeof c === 'object' ? c.feature : c;
    if (RESERVED_FEATURES.includes(feature))
      return stop('platform_reserved_escalate', { feature });
  }
  const affectedMs = correctedAt - affectedFrom;
  if (input.declaredAffectedMs !== undefined &&
      input.declaredAffectedMs !== affectedMs)
    return stop('declared_affected_mismatch',
      { derived: { affectedMs } });
  const base = { userId: input.userId, caseId: input.caseId,
    tier: input.tier,
    configIsDraft: true, charge: 0, price: null, sellable: 0,
    compensationChecked: true,
    switchCompensationDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
  const owedDays = Math.ceil(
    affectedMs * policy.compensationMultiplier /
    (24 * 3600 * 1000));
  const derived = { affectedMs, owedDays,
    multiplier: policy.compensationMultiplier };
  if (affectedMs < policy.minAffectedMs) {
    return { ok: true,
      decision: 'below_min_affected_recorded_logic_only',
      autoReconcileFrozen: false, derived, ...base };
  }
  const grants = input.grants;
  if (!Array.isArray(grants) || grants.length === 0) {
    return { ok: true,
      decision: 'compensation_owed_logic_only',
      autoReconcileFrozen: false, derived, ...base };
  }
  if (grants.length > 1)
    return stop('duplicate_compensation_for_case',
      { derived: { grantCount: grants.length } });
  const g = grants[0];
  if (!g || typeof g !== 'object')
    return stop('grant_must_be_object');
  if (g.caseId !== input.caseId || g.userId !== input.userId)
    return stop('grant_case_or_user_mismatch');
  if (g.kind !== 'extension_days' && g.kind !== 'quota_credit')
    return stop('grant_kind_must_be_extension_or_quota');
  if (input.tier === 'free' && g.kind === 'extension_days')
    return stop('free_tier_compensation_must_be_quota_credit');
  if (!Number.isInteger(g.days) || g.days < owedDays)
    return stop('grant_below_owed_days',
      { derived: { owedDays } });
  const grantedAt = parseTime(g.grantedAt);
  if (grantedAt === null || grantedAt < correctedAt ||
      grantedAt > now)
    return stop('invalid_grant_time');
  if (g.userVisible !== true)
    return stop('compensation_must_be_user_visible');
  derived.grantedDays = g.days;
  derived.grantKind = g.kind;
  return { ok: true,
    decision: 'compensation_granted_logic_only',
    autoReconcileFrozen: false, derived, ...base };
}
module.exports = { validateCompensationPolicy,
  checkCompensation, DEFAULT_COMPENSATION_MULTIPLIER,
  DEFAULT_MIN_AFFECTED_MS };
