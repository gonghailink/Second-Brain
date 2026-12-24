'use strict';
/** membership_switch_case_archive_check.js — 会员开关真执行
 * 开关结案归档判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch/readback/reconcile/execution/closure/drift/
 * recovery/recurrence/escalation/watch/handover/
 * watchlist_retire/case_audit/sla/breach_notice/
 * compensation 分工：本件专管下一格「一个开关案
 * 审计、通知、补偿都闭合之后，归档册齐不齐、
 * 保留期满没满、能不能删、调阅留没留痕」。
 * 铁律：
 *  - 归档前提三闭合缺一不可：审计已完成、
 *    违约已通知、补偿已发放或已判不欠，
 *    任一未闭合判未达归档，不许提前封箱；
 *  - 归档清单须带案号、证据哈希集、结案时刻，
 *    哈希 64hex 全册唯一，缺项即停；
 *  - 保留期内不许删除，期满删除须双人批准
 *    且无法律保留，法律保留在即永不删；
 *  - 调阅须留痕：调阅人、时刻、事由实文，
 *    无痕调阅判违规升级；
 *  - 保留期草案可配置，configIsDraft 不冒充承诺；
 *  - 平台保留开关出现在案内格集即升级停，
 *    含管理员，矩阵社交仍 OFF_RESERVED；
 *  - 纯逻辑只判定归档，不真归档不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    归档对版≠已真接线≠宿主已真归档。 */
const RESERVED_FEATURES = ['matrix_social'];
const DEFAULT_RETENTION_MS = 365 * 24 * 3600 * 1000;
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
    switchCaseArchiveDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...(extra || {}) };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function isRealText(v) {
  return typeof v === 'string' && v.trim().length >= 4 &&
    !PLACEHOLDERS.includes(v.trim().toLowerCase());
}
function validateArchivePolicy(p = {}) {
  const errors = [];
  if (p.archiveBeforeClosure)
    errors.push('archive_requires_all_closures');
  if (p.deleteDuringRetention)
    errors.push('retention_must_block_deletion');
  if (p.unloggedAccessAllowed)
    errors.push('archive_access_must_be_logged');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  const cfg = { retentionMs: DEFAULT_RETENTION_MS };
  if (p.retentionMs !== undefined) {
    if (!Number.isInteger(p.retentionMs) ||
        p.retentionMs < 30 * 24 * 3600 * 1000 ||
        p.retentionMs > 10 * 365 * 24 * 3600 * 1000)
      errors.push('retentionMs_out_of_config_range');
    else cfg.retentionMs = p.retentionMs;
  }
  return { ok: errors.length === 0, errors, ...cfg,
    configIsDraft: true, price: null, sellable: 0,
    switchCaseArchiveDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkCaseArchive(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateArchivePolicy(input.policy);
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
  const base = { userId: input.userId, caseId: input.caseId,
    tier: input.tier,
    configIsDraft: true, charge: 0, price: null, sellable: 0,
    caseArchiveChecked: true,
    switchCaseArchiveDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
  const closures = {
    audit: input.auditCompleted === true,
    notice: input.noticeCompleted === true,
    compensation: input.compensationSettled === true };
  const open = Object.entries(closures)
    .filter(([, v]) => !v).map(([k]) => k);
  if (open.length > 0) {
    return { ok: true,
      decision: 'not_ready_to_archive_logic_only',
      autoReconcileFrozen: false,
      derived: { openClosures: open }, ...base };
  }
  const closedAt = parseTime(input.closedAt);
  if (closedAt === null) return stop('invalid_closed_at');
  if (closedAt > now) return stop('closure_from_future');
  const hashes = input.evidenceHashes;
  if (!Array.isArray(hashes) || hashes.length === 0)
    return stop('evidence_hashes_required');
  const seen = new Set();
  for (const h of hashes) {
    if (typeof h !== 'string' || !/^[0-9a-f]{64}$/.test(h))
      return stop('evidence_hash_must_be_64hex');
    if (seen.has(h))
      return stop('evidence_hash_duplicated');
    seen.add(h);
  }
  const accessLog = input.accessLog === undefined
    ? [] : input.accessLog;
  if (!Array.isArray(accessLog))
    return stop('access_log_must_be_array');
  let prevAccess = null;
  for (const a of accessLog) {
    if (!a || typeof a !== 'object' ||
        typeof a.by !== 'string' || !a.by.trim() ||
        !isRealText(a.reason))
      return stop('archive_access_must_be_logged');
    const at = parseTime(a.at);
    if (at === null || at < closedAt || at > now)
      return stop('invalid_archive_access_time');
    if (prevAccess !== null && at <= prevAccess)
      return stop('access_log_must_be_strictly_increasing');
    prevAccess = at;
  }
  const retentionEndsAt = closedAt + policy.retentionMs;
  const derived = { evidenceCount: hashes.length,
    accessCount: accessLog.length,
    retentionEndsAt: new Date(retentionEndsAt).toISOString(),
    retentionExpired: now >= retentionEndsAt };
  if (input.deletion !== undefined && input.deletion !== null) {
    if (input.legalHold === true)
      return stop('legal_hold_blocks_deletion');
    if (now < retentionEndsAt)
      return stop('deletion_before_retention_expires');
    const d = input.deletion;
    if (!d.requestedBy || !d.approvedBy ||
        d.requestedBy === d.approvedBy)
      return stop('deletion_requires_two_people');
    const at = parseTime(d.at);
    if (at === null || at < retentionEndsAt || at > now)
      return stop('invalid_deletion_time');
    return { ok: true,
      decision: 'archive_deletion_allowed_logic_only',
      autoReconcileFrozen: false, derived, ...base };
  }
  return { ok: true,
    decision: derived.retentionExpired
      ? 'archived_retention_expired_logic_only'
      : 'archived_within_retention_logic_only',
    autoReconcileFrozen: false, derived, ...base };
}
module.exports = { validateArchivePolicy, checkCaseArchive,
  DEFAULT_RETENTION_MS };
