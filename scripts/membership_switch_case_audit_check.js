'use strict';
/** membership_switch_case_audit_check.js — 会员开关真执行
 * 开关全案审计册完整性判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch/readback/reconcile/execution/closure/drift/
 * recovery/recurrence/escalation/watch/handover/
 * watchlist_retire 分工：本件专管下一格「一个开关案
 * 走完全链之后，审计册每格事件齐不齐、时序对不对、
 * 证据哈希有没有重用、审计人独不独立」。
 * 铁律：
 *  - 预期阶段须是全链正序的子集且含核心五格
 *    switch/readback/reconcile/execution/closure，
 *    乱序、编造阶段、缺核心格即停；
 *  - 事件须与预期阶段逐格对齐：缺格、多格、
 *    同格重复都点名停，格数只认派生计数；
 *  - 事件时刻严格递增、不晚于现在，倒序即停；
 *  - 每格证据哈希须 64hex 且全册唯一，
 *    同一证据冒充两格即停；
 *  - 审计人须独立于全案所有操作人，自审即停；
 *    无审计只判待审计/审计逾期，不凭空结案；
 *  - 平台保留开关出现在案内格集即升级停，
 *    含管理员，矩阵社交仍 OFF_RESERVED；
 *  - 纯逻辑只判定审计册，不真审计不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    审计对版≠已真接线≠宿主已真结案。 */
const RESERVED_FEATURES = ['matrix_social'];
const CHAIN_STAGES = ['switch', 'readback', 'reconcile',
  'execution', 'closure', 'drift', 'recovery', 'recurrence',
  'escalation', 'watch', 'handover', 'watchlist_retire'];
const CORE_STAGES = ['switch', 'readback', 'reconcile',
  'execution', 'closure'];
const DEFAULT_MAX_AUDIT_DELAY_MS = 7 * 24 * 3600 * 1000;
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
    switchCaseAuditDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...(extra || {}) };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateAuditPolicy(p = {}) {
  const errors = [];
  if (p.skipAudit)
    errors.push('closed_case_audit_required');
  if (p.selfAudit)
    errors.push('auditor_must_be_independent');
  if (p.allowMissingStage)
    errors.push('audit_stages_must_be_complete');
  if (p.reuseEvidence)
    errors.push('evidence_hash_must_be_unique_per_stage');
  if (p.trustDeclaredCounts)
    errors.push('audit_counts_must_be_derived');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  const cfg = { maxAuditDelayMs: DEFAULT_MAX_AUDIT_DELAY_MS };
  if (p.maxAuditDelayMs !== undefined) {
    if (!Number.isInteger(p.maxAuditDelayMs) ||
        p.maxAuditDelayMs < 3600 * 1000 ||
        p.maxAuditDelayMs > 90 * 24 * 3600 * 1000)
      errors.push('maxAuditDelayMs_out_of_config_range');
    else cfg.maxAuditDelayMs = p.maxAuditDelayMs;
  }
  return { ok: errors.length === 0, errors, ...cfg,
    configIsDraft: true, price: null, sellable: 0,
    switchCaseAuditDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkSwitchCaseAudit(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateAuditPolicy(input.policy);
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
  const expected = input.expectedStages;
  if (!Array.isArray(expected) || expected.length === 0)
    return stop('expected_stages_required');
  let lastIdx = -1;
  const expectedSet = new Set();
  for (const s of expected) {
    const idx = CHAIN_STAGES.indexOf(s);
    if (idx === -1)
      return stop('unknown_stage', { stage: s });
    if (expectedSet.has(s))
      return stop('duplicate_expected_stage', { stage: s });
    if (idx <= lastIdx)
      return stop('expected_stages_out_of_chain_order',
        { stage: s });
    lastIdx = idx;
    expectedSet.add(s);
  }
  const missingCore = CORE_STAGES
    .filter((s) => !expectedSet.has(s));
  if (missingCore.length > 0)
    return stop('core_stages_missing', { missingCore });
  const events = input.events;
  if (!Array.isArray(events))
    return stop('events_must_be_array');
  if (input.declaredEventCount !== undefined &&
      input.declaredEventCount !== events.length)
    return stop('declared_event_count_mismatch',
      { derived: { eventCount: events.length } });
  const base = { userId: input.userId, caseId: input.caseId,
    tier: input.tier, expectedStages: [...expected],
    configIsDraft: true, charge: 0, price: null, sellable: 0,
    auditChecked: true, switchCaseAuditDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
  const seenStages = new Set();
  const seenHashes = new Set();
  const actors = new Set();
  let prev = null;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (!e || typeof e !== 'object' || Array.isArray(e))
      return stop('event_must_be_object', { eventIndex: i });
    if (!CHAIN_STAGES.includes(e.stage))
      return stop('unknown_stage', { eventIndex: i,
        stage: e.stage });
    if (seenStages.has(e.stage))
      return stop('duplicate_event_stage', { eventIndex: i,
        stage: e.stage });
    seenStages.add(e.stage);
    if (e.stage !== expected[i])
      return stop('event_stage_misaligned', { eventIndex: i,
        stage: e.stage, expectedStage: expected[i] || null });
    const at = parseTime(e.at);
    if (at === null)
      return stop('invalid_event_at', { eventIndex: i });
    if (at > now)
      return stop('event_from_future', { eventIndex: i });
    if (prev !== null && at <= prev)
      return stop('events_must_be_strictly_increasing',
        { eventIndex: i });
    prev = at;
    if (typeof e.actorId !== 'string' || !e.actorId.trim())
      return stop('actor_id_required', { eventIndex: i });
    actors.add(e.actorId);
    if (typeof e.evidenceHash !== 'string' ||
        !/^[0-9a-f]{64}$/.test(e.evidenceHash))
      return stop('evidence_hash_must_be_64hex',
        { eventIndex: i });
    if (seenHashes.has(e.evidenceHash))
      return stop('evidence_hash_reused', { eventIndex: i });
    seenHashes.add(e.evidenceHash);
  }
  const missing = expected.filter((s) => !seenStages.has(s));
  if (missing.length > 0)
    return stop('audit_stages_missing', { missing });
  if (events.length > expected.length)
    return stop('audit_stages_extra',
      { extra: events.slice(expected.length)
        .map((e) => e.stage) });
  const derived = { eventCount: events.length,
    expectedCount: expected.length,
    actorCount: actors.size,
    caseSpanMs: events.length > 1
      ? prev - parseTime(events[0].at) : 0,
    sinceLastEventMs: prev === null ? null : now - prev,
    maxAuditDelayMs: policy.maxAuditDelayMs };
  const a = input.audit;
  if (a === undefined || a === null) {
    const overdue = prev !== null &&
      now - prev > policy.maxAuditDelayMs;
    return { ok: true,
      decision: overdue
        ? 'case_audit_overdue_logic_only'
        : 'case_audit_pending_logic_only',
      autoReconcileFrozen: false, derived, ...base };
  }
  if (typeof a !== 'object' || Array.isArray(a))
    return stop('audit_must_be_object');
  const auditedAt = parseTime(a.auditedAt);
  if (auditedAt === null) return stop('invalid_audited_at');
  if (auditedAt <= prev)
    return stop('audit_must_follow_last_event');
  if (auditedAt > now) return stop('audit_from_future');
  if (auditedAt - prev > policy.maxAuditDelayMs)
    return stop('audit_delay_too_wide',
      { derived: { delayMs: auditedAt - prev,
        maxAuditDelayMs: policy.maxAuditDelayMs } });
  if (typeof a.auditorId !== 'string' || !a.auditorId.trim())
    return stop('auditor_id_required');
  if (actors.has(a.auditorId))
    return stop('auditor_must_be_independent');
  return { ok: true,
    decision: 'case_audit_complete_logic_only',
    autoReconcileFrozen: false, derived, ...base };
}
module.exports = { validateAuditPolicy, checkSwitchCaseAudit,
  CHAIN_STAGES, CORE_STAGES, DEFAULT_MAX_AUDIT_DELAY_MS };
