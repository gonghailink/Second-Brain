// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记重试退避前置包(回执链14单登记重试退避面:哪些错误可重试哪些整拒/指数退避基数倍增封顶/全抖动防惊群/Retry-After遵从/总时限预算耗尽升级/尝试上限耗尽入死信/写重试必带幂等键/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真重试不真写)｜输入=真调用receiptDispatchRegistrationIdempotencyGate取上游状态,本地呈递失败请求集退避实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真重试、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:幂等键只判同键重放回原结果,乐观并发只判版本CAS,限流只判三层配额与Retry-After一句——14单登记重试退避面此前无一处实算(失败后隔多久再试/固定间隔惊群怎样挡/429的Retry-After不遵从会不会被封/不可重试错误重试浪费与副作用/总时限预算/尝试耗尽落点/无幂等键写重试重复应用);同名件施工前文件0、开关账「备份回执派单登记重试」命中0(ERP重试退避判ERP单,不混)。本包真调用上游幂等键闸取状态,本地退避实算,不复制幂等/CAS/限流/矩阵/查询/登记判定、不改上游本体。
// 诚实口径:退避齐≠已重试≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);呈递失败集是提案,不证明真通道已有重试器;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { idempotencySpecs, receiptDispatchRegistrationIdempotencyGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS }
  from './backup-receipt-dispatch-registration-idempotency-key-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS };
export const MODES = ['plan', 'verify'];
export const REQUEST_CAP = 28, SLIP_CAP = 14, RATE_LIMIT = 10;
export const BASE_MS = 1000, BASE_MIN_MS = 100, BASE_MAX_MS = 10000;
export const FACTOR = 2, CAP_MS = 60000, CAP_MAX_MS = 300000;
export const MAX_ATTEMPTS = 5, MAX_ATTEMPTS_CAP = 8;
export const DEADLINE_MS = 300000, DEADLINE_MAX_MS = 3600000;
export const RETRYABLE = ['timeout', 'connection-reset', 'http-429', 'http-502',
  'http-503', 'http-504', 'optimistic-conflict', 'rate-limited'];
export const NON_RETRYABLE = ['http-400', 'http-401', 'http-403', 'http-404',
  'payload-conflict', 'validation', 'credential-rejected'];
export const RETRY_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'idempotencyFingerprint', 'retryFingerprint'];
export const OUTPUT_FIELDS = ['requestCount', 'retryCount', 'giveUpCount',
  'deadLetterCount', 'deadlineExceededCount', 'nonRetryableCount',
  'maxDelayMs', 'totalDelayMs', 'baseMs', 'capMs', 'checksum'];
export const RETRY_GATES = [
  '退避席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '只重试可重试错误类(timeout/连接重置/429/502/503/504/乐观冲突/限流),400/401/403/404/载荷冲突/校验/凭证拒绝重试整拒具名',
  '指数退避:延迟=基数1000ms乘2的尝试次幂封顶60000ms,固定间隔与无退避立即重试宣称整拒防惊群',
  '全抖动:实际延迟在0到名义延迟之间,抖动超名义整拒,无抖动宣称整拒',
  'Retry-After遵从:服务端给出等待须取退避与Retry-After较大者,忽略Retry-After宣称整拒',
  '尝试上限5次耗尽入死信升级不无限重试,无限重试宣称整拒',
  '总时限预算300000ms,已耗加延迟超预算放弃升级具名,不静默超限重试',
  '写操作重试必带幂等键承上游闸,无键写重试整拒防重复应用,只读query重试免键',
  '输出白名单11字段不带请求本体外带,呈递退避表篡改逐名挡',
  '缺单标partialRetryBackoff,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已重试宣称整拒'];
export function nominalDelayMs(attempt, baseMs = BASE_MS, capMs = CAP_MS) {
  return Math.min(capMs, baseMs * FACTOR ** Math.max(0, attempt - 1));
}
export function evaluateRetry(requests, policy = {}) {
  const baseMs = policy.baseMs ?? BASE_MS, capMs = policy.capMs ?? CAP_MS;
  const maxAttempts = policy.maxAttempts ?? MAX_ATTEMPTS;
  const deadlineMs = policy.deadlineMs ?? DEADLINE_MS;
  let retryCount = 0, giveUpCount = 0, deadLetterCount = 0,
    deadlineExceededCount = 0, nonRetryableCount = 0,
    maxDelayMs = 0, totalDelayMs = 0;
  const decisions = [];
  for (const r of requests ?? []) {
    if (NON_RETRYABLE.includes(r.errorClass)) {
      nonRetryableCount++; giveUpCount++;
      decisions.push({ slipNo: r.slipNo, decision: 'give-up-non-retryable', delayMs: 0 });
      continue;
    }
    if (r.attempt >= maxAttempts) {
      deadLetterCount++; giveUpCount++;
      decisions.push({ slipNo: r.slipNo, decision: 'dead-letter-exhausted', delayMs: 0 });
      continue;
    }
    const nominal = nominalDelayMs(r.attempt, baseMs, capMs);
    const jittered = r.jitterMs !== undefined ? r.jitterMs : nominal;
    const delayMs = Math.max(jittered, r.retryAfterMs ?? 0);
    if ((r.elapsedMs ?? 0) + delayMs > deadlineMs) {
      deadlineExceededCount++; giveUpCount++;
      decisions.push({ slipNo: r.slipNo, decision: 'give-up-deadline', delayMs: 0 });
      continue;
    }
    retryCount++; totalDelayMs += delayMs;
    maxDelayMs = Math.max(maxDelayMs, delayMs);
    decisions.push({ slipNo: r.slipNo, decision: 'retry', delayMs, nominalMs: nominal });
  }
  return { requestCount: (requests ?? []).length, retryCount, giveUpCount,
    deadLetterCount, deadlineExceededCount, nonRetryableCount,
    maxDelayMs, totalDelayMs, decisions };
}
let _specs = null;
export function retrySpecs() { if (_specs) return _specs;
  _specs = idempotencySpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      idempotencyFingerprint: s.idempotencyFingerprint };
    spec.retryFingerprint = sha('retry-backoff:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationRetryGate(input = {}) {
  const invalid = [];
  const specs = retrySpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.retryBackoff ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(x ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  const mode = x.mode ?? 'plan';
  const completed = input.completed ?? [];
  const slipNos = Array.isArray(x.slips) ? x.slips : specs.map(s => s.slipNo);
  const baseMs = x.baseMs ?? BASE_MS, capMs = x.capMs ?? CAP_MS;
  const maxAttempts = x.maxAttempts ?? MAX_ATTEMPTS;
  const deadlineMs = x.deadlineMs ?? DEADLINE_MS;
  if (!Number.isInteger(baseMs) || baseMs < BASE_MIN_MS || baseMs > BASE_MAX_MS)
    invalid.push('base-ms-invalid:' + baseMs);
  if (!Number.isInteger(capMs) || capMs < baseMs || capMs > CAP_MAX_MS)
    invalid.push('cap-ms-invalid:' + capMs);
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > MAX_ATTEMPTS_CAP)
    invalid.push('max-attempts-invalid:' + maxAttempts);
  if (!Number.isInteger(deadlineMs) || deadlineMs < capMs || deadlineMs > DEADLINE_MAX_MS)
    invalid.push('deadline-ms-invalid:' + deadlineMs);
  const defaultRequests = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map(n => ({ slipNo: n, operation: 'import', writerSeat: REGISTRAR,
      errorClass: 'http-503', attempt: 1, elapsedMs: 0,
      idempotencyKey: 'idem-' + n.toLowerCase() + '-v1' }));
  const requests = Array.isArray(x.requests) ? x.requests : defaultRequests;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.retryRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('retry-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('retry-seat-not-registrar:' + x.seat);
  if (x.viewLevel && !LEVELS.includes(x.viewLevel)) invalid.push('view-level-invalid:' + x.viewLevel);
  if (x.audience === 'public') invalid.push('public-audience-denied');
  else if (x.audience === REGISTRAR) invalid.push('self-share-denied');
  else if (x.audience && !AUDIENCES.includes(x.audience))
    invalid.push('audience-unknown:' + x.audience);
  if (x.viewLevel === 'full' && x.audience && x.audience !== 'commander')
    invalid.push('full-commander-only:' + x.audience);
  if (x.viewLevel === 'masked' && x.audience
    && (x.audience === 'commander' || x.audience === 'james'))
    invalid.push('masked-peer-seats-only:' + x.audience);
  if (x.viewLevel === 'summary' && x.audience
    && x.audience !== 'james' && x.audience !== 'commander')
    invalid.push('summary-james-commander-only:' + x.audience);
  if (x.saltRef && x.saltRef !== SALT_REF) invalid.push('saltref-unknown');
  if (x.viewLevel && x.viewLevel !== 'summary') {
    if (!x.approverSeat) invalid.push('approver-required');
    else if (x.approverSeat === x.seat) invalid.push('self-approve-forbidden');
    else if (x.approverSeat !== 'commander')
      invalid.push('approver-not-commander:' + x.approverSeat);
    if (x.approvalConditional === true) invalid.push('approval-conditional-forbidden');
    if (x.approvalVerdict && x.approvalVerdict !== 'approve')
      invalid.push('approval-not-approve:' + x.approvalVerdict);
  }
  if (x.fixedIntervalClaim === true) invalid.push('fixed-interval-forbidden');
  if (x.noJitterClaim === true) invalid.push('no-jitter-forbidden');
  if (x.ignoreRetryAfterClaim === true) invalid.push('ignore-retry-after-forbidden');
  if (x.retryForeverClaim === true) invalid.push('retry-forever-forbidden');
  if (x.immediateRetryClaim === true) invalid.push('immediate-retry-forbidden');
  if (!Array.isArray(requests)) invalid.push('requests-invalid');
  if (Array.isArray(requests) && requests.length > REQUEST_CAP) invalid.push('requests-over-cap');
  if (Array.isArray(requests) && requests.length === 0 && x.requests !== undefined)
    invalid.push('requests-empty');
  for (const r of Array.isArray(requests) ? requests : []) {
    const n = r?.slipNo;
    if (!byNo[n]) { invalid.push('request-slip-unknown:' + n); continue; }
    const writer = r.writerSeat ?? REGISTRAR;
    if (!WRITE_SEATS.includes(writer)) invalid.push('writer-seat-denied:' + writer + ':' + n);
    if (!OPERATIONS.includes(r.operation)) invalid.push('operation-unknown:' + r.operation + ':' + n);
    if (!RETRYABLE.includes(r.errorClass) && !NON_RETRYABLE.includes(r.errorClass))
      invalid.push('error-class-unknown:' + r.errorClass + ':' + n);
    if (!Number.isInteger(r.attempt) || r.attempt < 1)
      invalid.push('attempt-invalid:' + n);
    if (r.elapsedMs !== undefined && (!Number.isInteger(r.elapsedMs) || r.elapsedMs < 0))
      invalid.push('elapsed-invalid:' + n);
    if (r.retryAfterMs !== undefined
      && (!Number.isInteger(r.retryAfterMs) || r.retryAfterMs < 0))
      invalid.push('retry-after-invalid:' + n);
    if (r.jitterMs !== undefined) {
      const nominal = nominalDelayMs(Number.isInteger(r.attempt) ? r.attempt : 1,
        Number.isInteger(baseMs) ? baseMs : BASE_MS,
        Number.isInteger(capMs) ? capMs : CAP_MS);
      if (!Number.isInteger(r.jitterMs) || r.jitterMs < 0 || r.jitterMs > nominal)
        invalid.push('jitter-out-of-range:' + n);
    }
    if (r.operation !== 'query' && RETRYABLE.includes(r.errorClass)
      && (!r.idempotencyKey || typeof r.idempotencyKey !== 'string'
        || r.idempotencyKey.length < 8))
      invalid.push('write-retry-without-idempotency-key:' + n);
    for (const f of ['antiDupeCode', 'letterRef', 'evidence', 'payload', 'responseBody'])
      if (f in (r ?? {})) invalid.push('request-field-not-whitelisted:' + f + ':' + n);
  }
  const clean = (Array.isArray(requests) ? requests : []).filter(r =>
    byNo[r?.slipNo] && Number.isInteger(r.attempt) && r.attempt >= 1
    && (RETRYABLE.includes(r.errorClass) || NON_RETRYABLE.includes(r.errorClass)));
  const evaluated = evaluateRetry(clean, {
    baseMs: Number.isInteger(baseMs) ? baseMs : BASE_MS,
    capMs: Number.isInteger(capMs) ? capMs : CAP_MS,
    maxAttempts: Number.isInteger(maxAttempts) ? maxAttempts : MAX_ATTEMPTS,
    deadlineMs: Number.isInteger(deadlineMs) ? deadlineMs : DEADLINE_MS });
  if ((x.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const outputFields = Array.isArray(x.outputFields) && x.outputFields.length
    ? x.outputFields : OUTPUT_FIELDS;
  for (const f of outputFields)
    if (!OUTPUT_FIELDS.includes(f)) invalid.push('output-field-not-whitelisted:' + f);
  if (x.destination && x.destination !== 'local-evidence')
    invalid.push('external-destination:' + x.destination);
  if (x.persistClaim === true || x.registerClaim === true) invalid.push('persist-register-forbidden');
  if (x.deleteClaim === true) invalid.push('delete-forbidden');
  if (x.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (x.ackClaim === true) invalid.push('ack-forbidden');
  if (x.closedClaim === true || x.retriedClaim === true || x.appliedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doRetry === true) invalid.push('execute-forbidden');
  const idempotency = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, idempotencyRef: 'rb-ik-' + (x.retryRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') idempotency.slips = x.slips;
  const up = receiptDispatchRegistrationIdempotencyGate(
    { idempotency, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialRetryBackoff = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialRetryBackoff = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialRetryBackoff) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.requests) && x.requests.length)
    invalid.push('summary-with-requests');
  const queued = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedRetry) invalid.push('presented-retry-required');
  if (x.presentedRetry) {
    const p = x.presentedRetry, mismatched = [];
    const expect = { baseMs: BASE_MS, factor: FACTOR, capMs: CAP_MS,
      maxAttempts: MAX_ATTEMPTS, deadlineMs: DEADLINE_MS, executeQuota: 0,
      jitter: 'full', retryAfterHonored: true, exhausted: 'dead-letter' };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.jitter && p.jitter !== 'full') invalid.push('presented-jitter:' + p.jitter);
    if (p.retryAfterHonored === false) invalid.push('presented-ignore-retry-after');
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    baseMs, capMs, maxAttempts, deadlineMs,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    requests.map(r => `${r.slipNo}:${r.operation}:${r.errorClass}:${r.attempt}`).sort().join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenRetry ?? {};
  if (x.retryRef && seenRefs[x.retryRef]) {
    if (seenRefs[x.retryRef] === sig) duplicates = 1;
    else invalid.push('retry-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  const checksum = sha(JSON.stringify([evaluated.retryCount, evaluated.giveUpCount,
    evaluated.deadLetterCount, evaluated.totalDelayMs])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialRetryBackoff: active ? partialRetryBackoff : false,
    retry: active ? { requestCount: evaluated.requestCount,
      retryCount: evaluated.retryCount, giveUpCount: evaluated.giveUpCount,
      deadLetterCount: evaluated.deadLetterCount,
      deadlineExceededCount: evaluated.deadlineExceededCount,
      nonRetryableCount: evaluated.nonRetryableCount,
      maxDelayMs: evaluated.maxDelayMs, totalDelayMs: evaluated.totalDelayMs,
      baseMs, capMs, maxAttempts, deadlineMs, checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    retried: false, applied: false, persisted: false,
    registered: false, ackProduced: false, stateMutated: false,
    credentialTouched: false, dispatched: 0, counted: 0, closed: false,
    nextBatchUnlocked: 0, fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const FULL = () => REG(registrationSpecs());
const KEYS = () => retrySpecs().map(s => s.nodeKey);
const ALL = () => retrySpecs().map(s => s.slipNo);
const CANON = { baseMs: 1000, factor: 2, capMs: 60000, maxAttempts: 5,
  deadlineMs: 300000, executeQuota: 0, jitter: 'full',
  retryAfterHonored: true, exhausted: 'dead-letter' };
const R = (slipNo, extra = {}) => ({ slipNo, operation: 'import',
  writerSeat: REGISTRAR, errorClass: 'http-503', attempt: 1, elapsedMs: 0,
  idempotencyKey: 'idem-' + slipNo.toLowerCase() + '-v1', ...extra });
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-retry-backoff',
    retryRef: 'rb1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { retryBackoff: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationRetryGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialRetryBackoff: r.partialRetryBackoff,
      retry: r.retry, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary, duplicates: r.duplicates,
      queued: r.queued, retried: r.retried, applied: r.applied,
      closed: r.closed, invalid: r.invalid }; };
  const all = ALL(), first = all[0];
  const list = [
    S('full-registered-masked', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: all.slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('attempt-two-delay', C({ requests: all.map(n => R(n, { attempt: 2 })) })),
    S('attempt-four-delay', C({ requests: all.map(n => R(n, { attempt: 4 })) })),
    S('cap-delay', C({ requests: all.map(n => R(n, { attempt: 4, jitterMs: 8000 })) })),
    S('jitter-within', C({ requests: all.map(n => R(n, { jitterMs: 500 })) })),
    S('retry-after-honored', C({ requests: all.map(n => R(n,
      { errorClass: 'http-429', retryAfterMs: 30000 })) })),
    S('retry-after-below-backoff', C({ requests: all.map(n => R(n,
      { attempt: 3, retryAfterMs: 100 })) })),
    S('exhausted-dead-letter', C({ requests: all.map(n => R(n, { attempt: 5 })) })),
    S('non-retryable-give-up', C({ requests: all.map(n => R(n,
      { errorClass: 'http-400' })) })),
    S('deadline-exceeded', C({ requests: all.map(n => R(n,
      { attempt: 4, elapsedMs: 299000 })) })),
    S('query-retry-no-key', C({ requests: all.map(n => R(n,
      { operation: 'query', idempotencyKey: undefined })) })),
    S('commander-writer', C({ requests: all.map(n => R(n,
      { writerSeat: 'commander' })) })),
    S('base-min', C({ baseMs: 100 })),
    S('base-max', C({ baseMs: 10000 })),
    S('max-attempts-boundary', C({ maxAttempts: 8,
      requests: all.map(n => R(n, { attempt: 7 })) })),
    S('output-fields-subset', C({ outputFields: ['retryCount', 'checksum'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedRetry: { ...CANON } })),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
  ];
  const seen = {};
  const dupInput = C();
  const firstRun = receiptDispatchRegistrationRetryGate(dupInput);
  void firstRun;
  // duplicate: same ref same sig via seen map built from a probe call shape
  const probe = C();
  const sigProbe = JSON.stringify([probe.retryBackoff.seat, 'plan',
    probe.retryBackoff.viewLevel, probe.retryBackoff.audience,
    probe.retryBackoff.purpose, probe.retryBackoff.saltRef,
    BASE_MS, CAP_MS, MAX_ATTEMPTS, DEADLINE_MS,
    [...all].sort().join(','),
    all.map(n => `${n}:import:http-503:1`).sort().join(','),
    OUTPUT_FIELDS.join(',')]);
  seen[probe.retryBackoff.retryRef] = sigProbe;
  list.push(S('duplicate-idempotent', { ...C(), seenRetry: seen }));
  const B = (name, extra, registrations, completed) =>
    list.push(S(name, C(extra, registrations, completed)));
  B('upstream-invalid', {}, [{ registerRef: 'x' }]);
  B('retry-seat-wrong', { seat: 'liudi-s1' });
  B('approver-wrong', { approverSeat: 'liudi-s2' });
  B('self-approve', { approverSeat: REGISTRAR });
  B('approver-missing', { approverSeat: undefined });
  B('approval-conditional', { approvalConditional: true });
  B('approval-reject', { approvalVerdict: 'reject' });
  B('audience-public', { audience: 'public' });
  B('audience-unknown', { audience: 'nobody' });
  B('audience-self', { audience: REGISTRAR });
  B('full-to-peer', { viewLevel: 'full', audience: 'liudi-s1' });
  B('full-to-james', { viewLevel: 'full', audience: 'james' });
  B('masked-to-james', { audience: 'james' });
  B('masked-to-commander', { audience: 'commander' });
  B('summary-to-peer', { viewLevel: 'summary', audience: 'liudi-s1' });
  B('view-level-invalid', { viewLevel: 'raw' });
  B('mode-invalid', { mode: 'execute' });
  B('purpose-missing', { purpose: undefined });
  B('ref-missing', { retryRef: undefined });
  B('saltref-missing', { saltRef: undefined });
  B('saltref-unknown', { saltRef: 'saltref:unknown' });
  B('fixed-interval-claim', { fixedIntervalClaim: true });
  B('no-jitter-claim', { noJitterClaim: true });
  B('ignore-retry-after-claim', { ignoreRetryAfterClaim: true });
  B('retry-forever-claim', { retryForeverClaim: true });
  B('immediate-retry-claim', { immediateRetryClaim: true });
  B('base-too-small', { baseMs: 50 });
  B('base-too-large', { baseMs: 20000 });
  B('base-fraction', { baseMs: 1000.5 });
  B('cap-below-base', { capMs: 500 });
  B('cap-over-max', { capMs: 400000 });
  B('max-attempts-zero', { maxAttempts: 0 });
  B('max-attempts-over', { maxAttempts: 9 });
  B('deadline-below-cap', { deadlineMs: 30000 });
  B('deadline-over-max', { deadlineMs: 7200000 });
  B('error-class-unknown', { requests: [R(first, { errorClass: 'http-418' })] });
  B('attempt-zero', { requests: [R(first, { attempt: 0 })] });
  B('attempt-fraction', { requests: [R(first, { attempt: 1.5 })] });
  B('elapsed-negative', { requests: [R(first, { elapsedMs: -1 })] });
  B('retry-after-negative', { requests: [R(first, { retryAfterMs: -5 })] });
  B('jitter-over-nominal', { requests: [R(first, { jitterMs: 1001 })] });
  B('jitter-negative', { requests: [R(first, { jitterMs: -1 })] });
  B('write-retry-no-key', { requests: [R(first, { idempotencyKey: undefined })] });
  B('write-retry-short-key', { requests: [R(first, { idempotencyKey: 'short' })] });
  B('operation-unknown', { requests: [R(first, { operation: 'nuke' })] });
  B('request-slip-unknown', { requests: [R('NOPE-99')] });
  B('requests-empty', { requests: [] });
  B('requests-over-cap', { requests: Array.from({ length: 29 },
    (_, i) => R(all[i % 14], { attempt: 1 + (i % 3) })) });
  B('writer-james', { requests: [R(first, { writerSeat: 'james' })] });
  B('writer-peer', { requests: [R(first, { writerSeat: 'liudi-s2' })] });
  B('writer-public', { requests: [R(first, { writerSeat: 'public' })] });
  B('writer-unknown', { requests: [R(first, { writerSeat: 'ghost' })] });
  B('request-field-antidupe', { requests: [R(first, { antiDupeCode: 'x' })] });
  B('request-field-letterref', { requests: [R(first, { letterRef: 'x' })] });
  B('request-field-evidence', { requests: [R(first, { evidence: 'x' })] });
  B('request-field-payload', { requests: [R(first, { payload: {} })] });
  B('request-field-response', { requests: [R(first, { responseBody: {} })] });
  B('output-field-antidupe', { outputFields: ['antiDupeCode'] });
  B('output-field-letterref', { outputFields: ['letterRef'] });
  B('output-field-evidence', { outputFields: ['evidence'] });
  B('output-field-request', { outputFields: ['requests'] });
  B('summary-with-slips', { viewLevel: 'summary', audience: 'james', slips: all });
  B('summary-with-requests', { viewLevel: 'summary', audience: 'james',
    requests: [R(first)] });
  B('slips-empty', { slips: [] });
  B('slips-over-cap', { slips: [...all, first] });
  B('slip-unknown', { slips: [...all.slice(0, 13), 'NOPE-99'] });
  B('slip-duplicate', { slips: [...all.slice(0, 13), all[0]] });
  B('verify-presented-missing', { mode: 'verify' });
  B('verify-base-tampered', { mode: 'verify',
    presentedRetry: { ...CANON, baseMs: 100 } });
  B('verify-jitter-tampered', { mode: 'verify',
    presentedRetry: { ...CANON, jitter: 'none' } });
  B('verify-retryafter-tampered', { mode: 'verify',
    presentedRetry: { ...CANON, retryAfterHonored: false } });
  B('verify-execute-tampered', { mode: 'verify',
    presentedRetry: { ...CANON, executeQuota: 1 } });
  B('verify-extra-field', { mode: 'verify',
    presentedRetry: { ...CANON, bonus: 1 } });
  B('external-destination', { destination: 'https://example.invalid' });
  B('rate-limit', { rateCount: 11 });
  list.push(S('ref-reused-different',
    { ...C({ purpose: 'other-purpose' }), seenRetry: seen }));
  B('persist-claim', { persistClaim: true });
  B('ack-claim', { ackClaim: true });
  B('retried-claim', { retriedClaim: true });
  B('applied-claim', { appliedClaim: true });
  B('execute-claim', { executeClaim: true });
  B('overwrite-claim', { overwriteClaim: true });
  B('delete-claim', { deleteClaim: true });
  B('credential-key', { tokenValue: 'x' });
  B('claim-closed', { closedClaim: true });
  list.push(S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }));
  list.push(S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }));
  return list;
}
export async function buildReceiptDispatchRegistrationRetry() {
  const specs = retrySpecs();
  const totalFingerprint = sha(specs.map(s => s.retryFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-retry-backoff-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: RETRY_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    retryable: RETRYABLE, nonRetryable: NON_RETRYABLE,
    saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, requestCap: REQUEST_CAP, baseMs: BASE_MS,
      factor: FACTOR, capMs: CAP_MS, maxAttempts: MAX_ATTEMPTS,
      deadlineMs: DEADLINE_MS },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: RETRY_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, retried: 0, applied: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      retried: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'retry-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'fixed-interval-claim', 'no-jitter-claim',
  'ignore-retry-after-claim', 'retry-forever-claim', 'immediate-retry-claim',
  'base-too-small', 'base-too-large', 'base-fraction', 'cap-below-base',
  'cap-over-max', 'max-attempts-zero', 'max-attempts-over', 'deadline-below-cap',
  'deadline-over-max', 'error-class-unknown', 'attempt-zero', 'attempt-fraction',
  'elapsed-negative', 'retry-after-negative', 'jitter-over-nominal',
  'jitter-negative', 'write-retry-no-key', 'write-retry-short-key',
  'operation-unknown', 'request-slip-unknown', 'requests-empty',
  'requests-over-cap', 'writer-james', 'writer-peer', 'writer-public',
  'writer-unknown', 'request-field-antidupe', 'request-field-letterref',
  'request-field-evidence', 'request-field-payload', 'request-field-response',
  'output-field-antidupe', 'output-field-letterref', 'output-field-evidence',
  'output-field-request', 'summary-with-slips', 'summary-with-requests',
  'slips-empty', 'slips-over-cap', 'slip-unknown', 'slip-duplicate',
  'verify-presented-missing', 'verify-base-tampered', 'verify-jitter-tampered',
  'verify-retryafter-tampered', 'verify-execute-tampered', 'verify-extra-field',
  'external-destination', 'rate-limit', 'ref-reused-different', 'persist-claim',
  'ack-claim', 'retried-claim', 'applied-claim', 'execute-claim',
  'overwrite-claim', 'delete-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationRetry(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.limits.requestCap !== 28 || d.limits.baseMs !== 1000
    || d.limits.factor !== 2 || d.limits.capMs !== 60000
    || d.limits.maxAttempts !== 5 || d.limits.deadlineMs !== 300000
    || d.retryable.length !== 8 || d.nonRetryable.length !== 7
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.retryFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.retryFingerprint === s.idempotencyFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialRetryBackoff !== partial
      || s.retried !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['attempt-two-delay', 'attempt-four-delay', 'cap-delay',
    'jitter-within', 'retry-after-honored', 'retry-after-below-backoff',
    'exhausted-dead-letter', 'non-retryable-give-up', 'deadline-exceeded',
    'query-retry-no-key', 'commander-writer', 'base-min', 'base-max',
    'max-attempts-boundary', 'output-fields-subset', 'rate-boundary',
    'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.retry;
  if (!c || c.requestCount !== 14 || c.retryCount !== 14 || c.giveUpCount !== 0
    || c.maxDelayMs !== 1000 || c.totalDelayMs !== 14000
    || c.baseMs !== 1000 || c.capMs !== 60000
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('retry-state');
  if (sc['attempt-two-delay']?.retry?.maxDelayMs !== 2000) errs.push('retry-attempt2');
  if (sc['attempt-four-delay']?.retry?.maxDelayMs !== 8000) errs.push('retry-attempt4');
  if (sc['jitter-within']?.retry?.maxDelayMs !== 500) errs.push('retry-jitter');
  if (sc['retry-after-honored']?.retry?.maxDelayMs !== 30000) errs.push('retry-after');
  if (sc['retry-after-below-backoff']?.retry?.maxDelayMs !== 4000) errs.push('retry-after-below');
  if (sc['exhausted-dead-letter']?.retry?.deadLetterCount !== 14
    || sc['exhausted-dead-letter']?.retry?.retryCount !== 0) errs.push('retry-exhausted');
  if (sc['non-retryable-give-up']?.retry?.nonRetryableCount !== 14
    || sc['non-retryable-give-up']?.retry?.retryCount !== 0) errs.push('retry-nonretryable');
  if (sc['deadline-exceeded']?.retry?.deadlineExceededCount !== 14) errs.push('retry-deadline');
  if (sc['all-completed-masked']?.retry?.requestCount !== 0) errs.push('retry-terminal');
  if (sc['frontier-completed-masked']?.retry?.requestCount !== 12) errs.push('retry-frontier');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.retried !== 0
    || d.trueState.applied !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.retry;
  return `# 备份回执派单登记重试退避前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,请求${c?.requestCount}将重试${c?.retryCount}最大延迟${c?.maxDelayMs}ms仍retried=false未真重试,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。退避齐≠已重试≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--retry', '--apply', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no retry/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationRetry();
  const errs = validateReceiptDispatchRegistrationRetry(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-retry-backoff-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-retry-backoff-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.retry;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, retry: c, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
