'use strict';
/** membership_switch_readback_check.js — 会员开关真执行回读验收
 * 判定（纯逻辑，图纸行:会员系统真接线优先）
 * 与 activation（开通事件/派生应开开关）/
 * membership_switch（某档开关应开应关派生）/
 * membership_ledger（账本）分工：本件专管
 * 「宿主声称已执行开关后，回读到的真实开关
 * 状态与派生应然逐格对账——没回读不算落地」。
 * 铁律：
 *  - 应然只认 deriveMembershipSwitches 派生，
 *    宿主自报 expected 不作数；
 *  - 回读须全格覆盖：缺格/多格/重复格/
 *    开关状态不符，任一即停并逐格点名，
 *    不许抽查一格冒充全对；
 *  - 回读时刻须不早于执行时刻，旧快照
 *    冒充新回读即停；回读过期（草案上限
 *    宿主可配置）明报 stale 不冒充新鲜；
 *  - 平台保留开关（含管理员）回读必须为关，
 *    回读为开即最高级不符停；
 *  - 声明不符数派生复算，自报对不上即停；
 *  - 纯逻辑只判定对账，不真执行开关、
 *    不落库，price=null、sellable=0，
 *    真数仍会员0/15，回读对版≠已真接线。 */
const { deriveMembershipSwitches } =
  require('../src/lib/membership_switch_check.js');
// 草案默认（宿主可配置，未定版不冒充承诺）
const DEFAULT_MAX_READBACK_AGE_MS = 5 * 60 * 1000;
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
    readbackVerified: false,
    switchReadbackDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateReadbackPolicy(p = {}) {
  const errors = [];
  if (p.trustHostExpected)
    errors.push('expected_only_from_derivation');
  if (p.sampleOnlyReadback)
    errors.push('readback_must_cover_every_switch');
  if (p.acceptStaleSnapshot)
    errors.push('stale_snapshot_never_fresh_readback');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  let maxAgeMs = DEFAULT_MAX_READBACK_AGE_MS;
  if (p.maxReadbackAgeMs !== undefined) {
    if (!Number.isInteger(p.maxReadbackAgeMs) ||
        p.maxReadbackAgeMs < 1000 ||
        p.maxReadbackAgeMs > 24 * 3600 * 1000)
      errors.push('max_readback_age_out_of_config_range');
    else maxAgeMs = p.maxReadbackAgeMs;
  }
  return { ok: errors.length === 0, errors, maxAgeMs,
    configIsDraft: true, price: null, sellable: 0,
    readbackVerified: false,
    switchReadbackDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchReadback(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateReadbackPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  const appliedAt = parseTime(input.appliedAt);
  const observedAt = parseTime(input.observedAt);
  const now = parseTime(input.now);
  if (appliedAt === null) return stop('invalid_applied_at');
  if (observedAt === null) return stop('invalid_observed_at');
  if (now === null) return stop('invalid_now');
  if (observedAt < appliedAt)
    return stop('readback_before_apply_is_stale_snapshot',
      { derived: { appliedAt: input.appliedAt,
        observedAt: input.observedAt } });
  if (observedAt > now)
    return stop('readback_from_future');
  const ageMs = now - observedAt;
  if (ageMs > policy.maxAgeMs)
    return stop('readback_stale',
      { derived: { ageMs, maxAgeMs: policy.maxAgeMs } });
  const expected = deriveMembershipSwitches({
    tier: input.tier, isAdmin: !!input.isAdmin,
    singleGrants: input.singleGrants || [],
    platformSwitches: input.platformSwitches || {},
  });
  if (!expected.ok) return stop(expected.reason);
  const observed = input.observedSwitches;
  if (!Array.isArray(observed) || observed.length === 0)
    return stop('observed_switches_required_full_coverage');
  const seen = new Map();
  for (const row of observed) {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        typeof row.feature !== 'string' || !row.feature.trim() ||
        typeof row.on !== 'boolean')
      return stop('observed_row_must_be_feature_and_boolean_on');
    const feature = row.feature.trim();
    if (seen.has(feature))
      return stop('observed_switch_duplicated', { feature });
    seen.set(feature, row.on);
  }
  const expectedMap = new Map(
    expected.switches.map((s) => [s.feature, s]));
  const missing = [];
  const mismatched = [];
  const reservedReadOn = [];
  for (const [feature, sw] of expectedMap) {
    if (!seen.has(feature)) { missing.push(feature); continue; }
    if (seen.get(feature) !== sw.on) {
      mismatched.push({ feature, expectedOn: sw.on,
        observedOn: seen.get(feature), reason: sw.reason });
      if (sw.reason === 'platform_reserved_off' &&
          seen.get(feature) === true)
        reservedReadOn.push(feature);
    }
  }
  const extra = [...seen.keys()]
    .filter((f) => !expectedMap.has(f));
  const derived = {
    expectedCount: expectedMap.size,
    observedCount: seen.size,
    missingCount: missing.length,
    extraCount: extra.length,
    mismatchCount: mismatched.length,
    ageMs, maxAgeMs: policy.maxAgeMs,
  };
  if (input.declaredMismatchCount !== undefined &&
      input.declaredMismatchCount !== mismatched.length)
    return stop('declared_mismatch_count_mismatch', { derived });
  if (reservedReadOn.length)
    return stop('platform_reserved_read_on',
      { derived, reservedReadOn, mismatched });
  if (missing.length || extra.length || mismatched.length)
    return stop('readback_not_matching_derived_switches',
      { derived, missing, extra, mismatched });
  return { ok: true, decision: 'allow',
    userId: input.userId, tier: input.tier,
    derived, configIsDraft: true, charge: 0,
    price: null, sellable: 0,
    readbackVerified: true,
    switchReadbackDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateReadbackPolicy,
  checkSwitchReadback, DEFAULT_MAX_READBACK_AGE_MS };
