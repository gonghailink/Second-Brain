'use strict';
/** membership_switch_breach_notice_check.js — 会员开关真执行
 * 开关违约通知判定（纯逻辑，图纸行:会员系统真接线）
 * 与 switch/readback/reconcile/execution/closure/drift/
 * recovery/recurrence/escalation/watch/handover/
 * watchlist_retire/case_audit/sla 分工：本件专管下一格
 * 「SLA 违约或漂移升级之后，有没有在草案时限内
 * 通知到用户与运维，通知内容齐不齐，有没有藏」。
 * 铁律：
 *  - 违约一经检出必须通知用户与运维双路，
 *    缺一路即判未通知，不许只报内部藏用户；
 *  - 通知时刻只认派生时差，宿主自报延迟
 *    对不上即停；超草案时限判迟报升级；
 *  - 通知内容须带案号、违约段、影响格集，
 *    缺项判内容不全，不许一句「异常」蒙混；
 *  - 重复通知须带新进展，同一内容刷屏即停；
 *    用户确认只认本人确认，代确认即停；
 *  - 平台保留开关出现在影响集即升级停，
 *    含管理员，矩阵社交仍 OFF_RESERVED；
 *  - 时限全为草案可配置，configIsDraft 不冒充承诺；
 *  - 纯逻辑只判定通知，不真发送不落库，
 *    price=null、sellable=0，真数仍会员0/15，
 *    通知对版≠已真接线≠宿主已真通知。 */
const RESERVED_FEATURES = ['matrix_social'];
const DEFAULT_MAX_NOTICE_DELAY_MS = 3600 * 1000;
const DEFAULT_MAX_REPEAT_NOTICES = 5;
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
    switchBreachNoticeDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED', ...(extra || {}) };
}
function parseTime(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}
function validateNoticePolicy(p = {}) {
  const errors = [];
  if (p.notifyOpsOnly)
    errors.push('breach_must_notify_user_too');
  if (p.hideBreachFromUser)
    errors.push('breach_must_not_be_hidden');
  if (p.trustDeclaredDelay)
    errors.push('notice_delay_must_be_derived');
  if (p.reservedMayReadOn)
    errors.push('platform_reserved_must_read_off');
  const cfg = { maxNoticeDelayMs: DEFAULT_MAX_NOTICE_DELAY_MS,
    maxRepeatNotices: DEFAULT_MAX_REPEAT_NOTICES };
  const ranges = {
    maxNoticeDelayMs: [60 * 1000, 7 * 24 * 3600 * 1000],
    maxRepeatNotices: [1, 50] };
  for (const [k, [lo, hi]] of Object.entries(ranges)) {
    if (p[k] !== undefined) {
      if (!Number.isInteger(p[k]) || p[k] < lo || p[k] > hi)
        errors.push(k + '_out_of_config_range');
      else cfg[k] = p[k];
    }
  }
  return { ok: errors.length === 0, errors, ...cfg,
    configIsDraft: true, price: null, sellable: 0,
    switchBreachNoticeDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkBreachNotice(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateNoticePolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (typeof input.userId !== 'string' || !input.userId.trim())
    return stop('user_id_required');
  if (typeof input.caseId !== 'string' || !input.caseId.trim())
    return stop('case_id_required');
  const now = parseTime(input.now);
  if (now === null) return stop('invalid_now');
  const detectedAt = parseTime(input.breachDetectedAt);
  if (detectedAt === null) return stop('invalid_breach_detected_at');
  if (detectedAt > now) return stop('breach_from_future');
  if (!Array.isArray(input.breachedLegs) ||
      input.breachedLegs.length === 0)
    return stop('breached_legs_required');
  if (!Array.isArray(input.affectedCells) ||
      input.affectedCells.length === 0)
    return stop('affected_cells_required');
  for (const c of input.affectedCells) {
    const feature = c && typeof c === 'object' ? c.feature : c;
    if (RESERVED_FEATURES.includes(feature))
      return stop('platform_reserved_escalate', { feature });
  }
  const base = { userId: input.userId, caseId: input.caseId,
    tier: input.tier,
    configIsDraft: true, charge: 0, price: null, sellable: 0,
    breachNoticeChecked: true,
    switchBreachNoticeDelivered: false,
    flipsTrueNumber: false, dataRetained: true,
    matrixSocial: 'OFF_RESERVED' };
  const notices = input.notices;
  if (!Array.isArray(notices) || notices.length === 0) {
    const overdue = now - detectedAt > policy.maxNoticeDelayMs;
    return { ok: true,
      decision: overdue
        ? 'notice_overdue_escalate_logic_only'
        : 'notice_pending_logic_only',
      autoReconcileFrozen: overdue,
      derived: { noticeCount: 0, userNotified: false,
        opsNotified: false,
        elapsedMs: now - detectedAt }, ...base };
  }
  if (notices.length > policy.maxRepeatNotices)
    return stop('repeat_notice_cap_exceeded',
      { derived: { noticeCount: notices.length } });
  const seenDigests = new Set();
  let userNotified = false;
  let opsNotified = false;
  let firstDelayMs = null;
  let prevAt = null;
  for (const n of notices) {
    if (!n || typeof n !== 'object')
      return stop('notice_must_be_object');
    if (n.audience !== 'user' && n.audience !== 'ops')
      return stop('notice_audience_invalid');
    const at = parseTime(n.sentAt);
    if (at === null) return stop('invalid_notice_sent_at');
    if (at < detectedAt)
      return stop('notice_before_breach_detected');
    if (at > now) return stop('notice_from_future');
    if (prevAt !== null && at <= prevAt)
      return stop('notices_must_be_strictly_increasing');
    prevAt = at;
    if (n.caseId !== input.caseId)
      return stop('notice_case_mismatch');
    if (!Array.isArray(n.breachedLegs) ||
        input.breachedLegs.some((l) => !n.breachedLegs.includes(l)))
      return stop('notice_content_missing_breached_legs');
    if (!Array.isArray(n.affectedCells) ||
        n.affectedCells.length === 0)
      return stop('notice_content_missing_affected_cells');
    if (typeof n.progressDigest !== 'string' ||
        !/^[0-9a-f]{64}$/.test(n.progressDigest))
      return stop('notice_progress_digest_required');
    if (seenDigests.has(n.progressDigest))
      return stop('repeat_notice_without_new_progress');
    seenDigests.add(n.progressDigest);
    if (n.audience === 'user') userNotified = true;
    if (n.audience === 'ops') opsNotified = true;
    if (firstDelayMs === null) firstDelayMs = at - detectedAt;
  }
  if (input.declaredDelayMs !== undefined &&
      input.declaredDelayMs !== firstDelayMs)
    return stop('declared_delay_mismatch',
      { derived: { firstDelayMs } });
  const derived = { noticeCount: notices.length,
    userNotified, opsNotified, firstDelayMs };
  if (!userNotified || !opsNotified) {
    return { ok: true,
      decision: 'notice_incomplete_audience_logic_only',
      autoReconcileFrozen: true, derived, ...base };
  }
  if (input.userAck !== undefined && input.userAck !== null) {
    if (input.userAck.by !== input.userId)
      return stop('ack_must_be_by_user_themselves');
    const ackAt = parseTime(input.userAck.at);
    if (ackAt === null || ackAt < detectedAt || ackAt > now)
      return stop('invalid_user_ack_time');
    derived.userAcked = true;
  } else derived.userAcked = false;
  if (firstDelayMs > policy.maxNoticeDelayMs) {
    return { ok: true,
      decision: 'notice_late_escalate_logic_only',
      autoReconcileFrozen: true, derived, ...base };
  }
  return { ok: true,
    decision: 'notice_on_time_logic_only',
    autoReconcileFrozen: false, derived, ...base };
}
module.exports = { validateNoticePolicy, checkBreachNotice,
  DEFAULT_MAX_NOTICE_DELAY_MS, DEFAULT_MAX_REPEAT_NOTICES };
