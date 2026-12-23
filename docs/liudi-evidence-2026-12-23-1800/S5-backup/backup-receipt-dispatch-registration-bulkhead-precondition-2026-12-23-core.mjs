// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记舱壁隔离前置包(回执链14单登记舱壁面:四池隔离并发上限/有界FIFO队列/等待上限超时拒/满舱快拒降级/不借空闲池/不抢占运行中/重操作洪泛不拖垮读池/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真隔离不真写)｜输入=真调用receiptDispatchRegistrationCircuitGate取上游状态,本地呈递调用集舱壁实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真隔离、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:熔断只判下游失败率开路,重试只判隔多久再试,限流只判三层配额——14单登记舱壁隔离面此前无一处实算(一个慢下游占满全部并发会不会拖垮其它操作/每类操作分多少并发/队列无界排队等死还是有界快拒/排队等太久超时还是无限等/空闲池能不能借给满舱池借了还算不算隔离/高优先级能不能抢占运行中/被拒降级冒充成功/一调用一线程无上限);同名件施工前文件0、开关账「备份回执派单登记舱壁」命中0(ERP舱壁判ERP单,不混)。本包真调用上游熔断闸取状态,本地舱壁实算,不复制熔断/重试/限流/幂等/查询/登记判定、不改上游本体。
// 诚实口径:舱壁齐≠已隔离≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);呈递调用集是提案,不证明真通道已有舱壁;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { circuitSpecs as upstreamCircuitSpecs,
  receiptDispatchRegistrationCircuitGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS }
  from './backup-receipt-dispatch-registration-circuit-breaker-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS };
export const MODES = ['plan', 'verify'];
export const CALL_CAP = 56, SLIP_CAP = 14, RATE_LIMIT = 10;
export const POOLS = {
  heavy: { cap: 4, queue: 8,
    operations: ['compression', 'decompression', 'export', 'import',
      'format-conversion', 'shard-transfer'] },
  crypto: { cap: 4, queue: 8,
    operations: ['decryption', 'encryption', 'signature-verification'] },
  read: { cap: 8, queue: 16,
    operations: ['audit', 'compare', 'query', 'total-order', 'validation'] },
  write: { cap: 8, queue: 16, operations: [] },
};
POOLS.write.operations = OPERATIONS.filter(op =>
  !POOLS.heavy.operations.includes(op)
  && !POOLS.crypto.operations.includes(op)
  && !POOLS.read.operations.includes(op));
export const POOL_NAMES = Object.keys(POOLS);
export const TOTAL_CONCURRENT = 24, TOTAL_QUEUE = 48;
export const CAP_MIN = 1, CAP_MAX = 16, QUEUE_MAX = 64;
export const MAX_WAIT_MS = 5000, WAIT_MIN_MS = 100, WAIT_MAX_MS = 60000;
export const poolOf = op => POOL_NAMES.find(p => POOLS[p].operations.includes(op)) ?? null;
export const BULKHEAD_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'circuitFingerprint', 'bulkheadFingerprint'];
export const OUTPUT_FIELDS = ['callCount', 'admittedCount', 'queuedCount',
  'rejectedCount', 'timeoutCount', 'maxConcurrent', 'maxQueueDepth',
  'heavyRejected', 'readAdmitted', 'poolCount', 'checksum'];
export const BULKHEAD_GATES = [
  '舱壁席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '四池隔离:重操作4/加密4/读8/写8并发上限,总并发24,共享一池宣称整拒,一调用一线程宣称整拒',
  '有界FIFO队列:重/加密各8,读/写各16,无界队列宣称整拒,队满快拒降级不排队等死',
  '等待上限5000ms:排队等待超限超时拒不无限等,忽略等待超时宣称整拒',
  '不借池:空闲池不借给满舱池,借池宣称整拒,借了隔离即失效',
  '不抢占:FIFO按序入舱,高优先级不抢占运行中,抢占宣称整拒',
  '被拒降级不冒充成功,被拒当成功宣称整拒,隔离不需要宣称整拒',
  '重操作洪泛只拒重池,读池照常放行,慢下游拖垮全舱靠分池挡',
  '输出白名单11字段不带调用本体外带,呈递舱壁表篡改逐名挡',
  '缺单标partialBulkhead,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已隔离宣称整拒'];
export function evaluateBulkhead(calls, policy = {}) {
  const caps = { heavy: policy.heavyCap ?? POOLS.heavy.cap,
    crypto: policy.cryptoCap ?? POOLS.crypto.cap,
    read: policy.readCap ?? POOLS.read.cap,
    write: policy.writeCap ?? POOLS.write.cap };
  const queues = { heavy: policy.heavyQueue ?? POOLS.heavy.queue,
    crypto: policy.cryptoQueue ?? POOLS.crypto.queue,
    read: policy.readQueue ?? POOLS.read.queue,
    write: policy.writeQueue ?? POOLS.write.queue };
  const maxWaitMs = policy.maxWaitMs ?? MAX_WAIT_MS;
  const jobs = Object.fromEntries(POOL_NAMES.map(p => [p, []]));
  const stats = Object.fromEntries(POOL_NAMES.map(p =>
    [p, { admitted: 0, queued: 0, rejected: 0, timeout: 0 }]));
  let admittedCount = 0, queuedCount = 0, rejectedCount = 0, timeoutCount = 0;
  let maxConcurrent = 0, maxQueueDepth = 0;
  const decisions = [];
  (calls ?? []).forEach((c, i) => {
    const t = c.atMs ?? i * 1000;
    const pool = poolOf(c.operation) ?? 'write';
    const list = jobs[pool];
    const running = list.filter(j => j.start <= t && t < j.end);
    const queued = list.filter(j => j.arrival <= t && t < j.start);
    let start = null, wasQueued = false;
    if (running.length < caps[pool] && queued.length === 0) start = t;
    else if (queued.length < queues[pool]) {
      const candidates = [...new Set(list.map(j => j.end).filter(e => e > t))]
        .sort((a, b) => a - b);
      for (const cand of candidates) {
        const covering = list.filter(j => j.start <= cand && cand < j.end).length;
        if (covering < caps[pool]) { start = cand; break; }
      }
      if (start === null) start = t;
      wasQueued = start > t;
      if (start - t > maxWaitMs) {
        timeoutCount++; stats[pool].timeout++;
        decisions.push({ slipNo: c.slipNo, pool, decision: 'rejected-queue-timeout' });
        return;
      }
    } else {
      rejectedCount++; stats[pool].rejected++;
      decisions.push({ slipNo: c.slipNo, pool, decision: 'rejected-bulkhead-full' });
      return;
    }
    const job = { arrival: t, start, end: start + (c.durationMs ?? 0) };
    list.push(job);
    admittedCount++; stats[pool].admitted++;
    if (wasQueued) { queuedCount++; stats[pool].queued++;
      maxQueueDepth = Math.max(maxQueueDepth, queued.length + 1); }
    const conc = list.filter(j => j.start <= start && start < j.end).length;
    maxConcurrent = Math.max(maxConcurrent, conc);
    decisions.push({ slipNo: c.slipNo, pool,
      decision: wasQueued ? 'queued-admitted' : 'admitted' });
  });
  return { callCount: (calls ?? []).length, admittedCount, queuedCount,
    rejectedCount, timeoutCount, maxConcurrent, maxQueueDepth,
    heavyRejected: stats.heavy.rejected + stats.heavy.timeout,
    readAdmitted: stats.read.admitted, poolCount: POOL_NAMES.length,
    pools: stats, decisions };
}
let _specs = null;
export function bulkheadSpecs() { if (_specs) return _specs;
  _specs = upstreamCircuitSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint, circuitFingerprint: s.circuitFingerprint };
    spec.bulkheadFingerprint = sha('bulkhead:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationBulkheadGate(input = {}) {
  const invalid = [];
  const specs = bulkheadSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.bulkhead ?? {};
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
  const policy = { heavyCap: x.heavyCap ?? POOLS.heavy.cap,
    cryptoCap: x.cryptoCap ?? POOLS.crypto.cap,
    readCap: x.readCap ?? POOLS.read.cap,
    writeCap: x.writeCap ?? POOLS.write.cap,
    heavyQueue: x.heavyQueue ?? POOLS.heavy.queue,
    cryptoQueue: x.cryptoQueue ?? POOLS.crypto.queue,
    readQueue: x.readQueue ?? POOLS.read.queue,
    writeQueue: x.writeQueue ?? POOLS.write.queue,
    maxWaitMs: x.maxWaitMs ?? MAX_WAIT_MS };
  for (const p of POOL_NAMES) {
    const cap = policy[p + 'Cap'], queue = policy[p + 'Queue'];
    if (!Number.isInteger(cap) || cap < CAP_MIN || cap > CAP_MAX)
      invalid.push(p + '-cap-invalid:' + cap);
    if (!Number.isInteger(queue) || queue < 0 || queue > QUEUE_MAX)
      invalid.push(p + '-queue-invalid:' + queue);
  }
  if (!Number.isInteger(policy.maxWaitMs) || policy.maxWaitMs < WAIT_MIN_MS
    || policy.maxWaitMs > WAIT_MAX_MS)
    invalid.push('max-wait-invalid:' + policy.maxWaitMs);
  const defaultCalls = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map((n, i) => ({ slipNo: n, operation: 'import', writerSeat: REGISTRAR,
      durationMs: 100, atMs: i * 1000 }));
  const calls = Array.isArray(x.calls) ? x.calls : defaultCalls;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.bulkheadRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('bulkhead-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('bulkhead-seat-not-registrar:' + x.seat);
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
  if (x.sharedPoolClaim === true) invalid.push('shared-pool-forbidden');
  if (x.unboundedQueueClaim === true) invalid.push('unbounded-queue-forbidden');
  if (x.borrowPoolClaim === true) invalid.push('borrow-pool-forbidden');
  if (x.rejectedAsSuccessClaim === true) invalid.push('rejected-as-success-forbidden');
  if (x.preemptClaim === true) invalid.push('preempt-forbidden');
  if (x.threadPerCallClaim === true) invalid.push('thread-per-call-forbidden');
  if (x.isolationNotNeededClaim === true) invalid.push('isolation-not-needed-forbidden');
  if (x.queueTimeoutIgnoredClaim === true) invalid.push('queue-timeout-ignored-forbidden');
  if (!Array.isArray(calls)) invalid.push('calls-invalid');
  if (Array.isArray(calls) && calls.length > CALL_CAP) invalid.push('calls-over-cap');
  if (Array.isArray(calls) && calls.length === 0 && x.calls !== undefined)
    invalid.push('calls-empty');
  let lastAt = -1;
  for (const c of Array.isArray(calls) ? calls : []) {
    const n = c?.slipNo;
    if (!byNo[n]) { invalid.push('call-slip-unknown:' + n); continue; }
    const writer = c.writerSeat ?? REGISTRAR;
    if (!WRITE_SEATS.includes(writer)) invalid.push('writer-seat-denied:' + writer + ':' + n);
    if (!OPERATIONS.includes(c.operation)) invalid.push('operation-unknown:' + c.operation + ':' + n);
    if (!Number.isInteger(c.durationMs) || c.durationMs < 0 || c.durationMs > 600000)
      invalid.push('duration-invalid:' + n);
    if (c.atMs !== undefined) {
      if (!Number.isInteger(c.atMs) || c.atMs < 0) invalid.push('at-invalid:' + n);
      else if (c.atMs < lastAt) invalid.push('at-not-monotonic:' + n);
      else lastAt = c.atMs;
    }
    for (const f of ['antiDupeCode', 'letterRef', 'evidence', 'payload', 'responseBody'])
      if (f in (c ?? {})) invalid.push('call-field-not-whitelisted:' + f + ':' + n);
  }
  const clean = (Array.isArray(calls) ? calls : []).filter(c =>
    byNo[c?.slipNo] && OPERATIONS.includes(c.operation)
    && Number.isInteger(c.durationMs) && c.durationMs >= 0);
  const safePolicy = {};
  for (const [k, v] of Object.entries(policy))
    safePolicy[k] = Number.isInteger(v) && v >= 0 ? v : undefined;
  const evaluated = evaluateBulkhead(clean, safePolicy);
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
  if (x.closedClaim === true || x.bulkheadClaim === true || x.appliedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doBulkhead === true) invalid.push('execute-forbidden');
  const circuitBreaker = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, circuitRef: 'bh-cb-' + (x.bulkheadRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') circuitBreaker.slips = x.slips;
  const up = receiptDispatchRegistrationCircuitGate(
    { circuitBreaker, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialBulkhead = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialBulkhead = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialBulkhead) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.calls) && x.calls.length)
    invalid.push('summary-with-calls');
  const queuedNight = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedBulkhead) invalid.push('presented-bulkhead-required');
  if (x.presentedBulkhead) {
    const p = x.presentedBulkhead, mismatched = [];
    const expect = { heavyCap: 4, cryptoCap: 4, readCap: 8, writeCap: 8,
      heavyQueue: 8, cryptoQueue: 8, readQueue: 16, writeQueue: 16,
      maxWaitMs: MAX_WAIT_MS, totalConcurrent: TOTAL_CONCURRENT,
      executeQuota: 0, borrow: false, queueMode: 'bounded-fifo' };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.borrow === true) invalid.push('presented-borrow');
    if (p.queueMode && p.queueMode !== 'bounded-fifo')
      invalid.push('presented-queue-mode:' + p.queueMode);
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    policy.heavyCap, policy.cryptoCap, policy.readCap, policy.writeCap,
    policy.heavyQueue, policy.cryptoQueue, policy.readQueue, policy.writeQueue,
    policy.maxWaitMs,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    calls.map(c => `${c.slipNo}:${c.operation}:${c.durationMs}:${c.atMs ?? ''}`).sort().join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenBulkhead ?? {};
  if (x.bulkheadRef && seenRefs[x.bulkheadRef]) {
    if (seenRefs[x.bulkheadRef] === sig) duplicates = 1;
    else invalid.push('bulkhead-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queuedNight;
  const checksum = sha(JSON.stringify([evaluated.admittedCount, evaluated.rejectedCount,
    evaluated.timeoutCount, evaluated.maxConcurrent])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialBulkhead: active ? partialBulkhead : false,
    bulkhead: active ? { callCount: evaluated.callCount,
      admittedCount: evaluated.admittedCount, queuedCount: evaluated.queuedCount,
      rejectedCount: evaluated.rejectedCount, timeoutCount: evaluated.timeoutCount,
      maxConcurrent: evaluated.maxConcurrent, maxQueueDepth: evaluated.maxQueueDepth,
      heavyRejected: evaluated.heavyRejected, readAdmitted: evaluated.readAdmitted,
      poolCount: evaluated.poolCount, pools: evaluated.pools,
      maxWaitMs: policy.maxWaitMs, checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued: queuedNight,
    bulkheadIsolated: false, applied: false, persisted: false,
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
const KEYS = () => bulkheadSpecs().map(s => s.nodeKey);
const ALL = () => bulkheadSpecs().map(s => s.slipNo);
const CANON = { heavyCap: 4, cryptoCap: 4, readCap: 8, writeCap: 8,
  heavyQueue: 8, cryptoQueue: 8, readQueue: 16, writeQueue: 16,
  maxWaitMs: 5000, totalConcurrent: 24, executeQuota: 0, borrow: false,
  queueMode: 'bounded-fifo' };
const K = (all, i, extra = {}) => ({ slipNo: all[i % all.length],
  operation: 'import', writerSeat: REGISTRAR,
  durationMs: 100, atMs: i * 1000, ...extra });
const seq = (all, n, extra = {}) => Array.from({ length: n },
  (_, i) => K(all, i, typeof extra === 'function' ? extra(i) : extra));
const flood = (all, n, operation, durationMs) => Array.from({ length: n },
  (_, i) => K(all, i, { operation, durationMs, atMs: 0 }));
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-bulkhead',
    bulkheadRef: 'bh1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { bulkhead: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationBulkheadGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialBulkhead: r.partialBulkhead,
      bulkhead: r.bulkhead, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary, duplicates: r.duplicates,
      queued: r.queued, bulkheadIsolated: r.bulkheadIsolated, applied: r.applied,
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
    S('heavy-flood-full', C({ calls: flood(all, 14, 'import', 2000) })),
    S('heavy-flood-read-isolated', C({ calls: [
      ...flood(all, 14, 'import', 2000), ...flood(all, 8, 'query', 100)] })),
    S('queue-timeout', C({ calls: [
      ...flood(all, 4, 'import', 20000),
      ...flood(all, 4, 'export', 100)] })),
    S('wait-boundary', C({ calls: [
      ...flood(all, 4, 'import', 5000), K(all, 4, { atMs: 0 })] })),
    S('wait-over', C({ calls: [
      ...flood(all, 4, 'import', 5001), K(all, 4, { atMs: 0 })] })),
    S('crypto-flood-heavy-isolated', C({ calls: [
      ...flood(all, 14, 'encryption', 2000), ...flood(all, 4, 'import', 100)] })),
    S('write-pool-queue', C({ calls: flood(all, 14, 'notification', 4000) })),
    S('read-pool-queue', C({ calls: flood(all, 14, 'query', 4000) })),
    S('fifo-release', C({ calls: [
      ...flood(all, 4, 'import', 4000),
      ...flood(all, 2, 'export', 1000),
      K(all, 6, { atMs: 4500 })] })),
    S('slot-release', C({ calls: [
      ...flood(all, 4, 'import', 1000),
      ...Array.from({ length: 4 }, (_, i) => K(all, i, { atMs: 1000, durationMs: 1000 }))] })),
    S('semaphore-no-queue', C({ heavyQueue: 0,
      calls: flood(all, 6, 'import', 1000) })),
    S('heavy-cap-two', C({ heavyCap: 2, calls: flood(all, 6, 'import', 1000) })),
    S('max-wait-override', C({ maxWaitMs: 1000, calls: [
      ...flood(all, 4, 'import', 1000), K(all, 4, { atMs: 0 })] })),
    S('commander-writer', C({ calls: seq(all, 14, { writerSeat: 'commander' }) })),
    S('output-fields-subset', C({ outputFields: ['admittedCount', 'checksum'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedBulkhead: { ...CANON } })),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
  ];
  const seen = {};
  const probe = C();
  const sigProbe = JSON.stringify([probe.bulkhead.seat, 'plan',
    probe.bulkhead.viewLevel, probe.bulkhead.audience,
    probe.bulkhead.purpose, probe.bulkhead.saltRef,
    4, 4, 8, 8, 8, 8, 16, 16, MAX_WAIT_MS,
    [...all].sort().join(','),
    all.map((n, i) => `${n}:import:100:${i * 1000}`).sort().join(','),
    OUTPUT_FIELDS.join(',')]);
  seen[probe.bulkhead.bulkheadRef] = sigProbe;
  list.push(S('duplicate-idempotent', { ...C(), seenBulkhead: seen }));
  const B = (name, extra, registrations, completed) =>
    list.push(S(name, C(extra, registrations, completed)));
  B('upstream-invalid', {}, [{ registerRef: 'x' }]);
  B('bulkhead-seat-wrong', { seat: 'liudi-s1' });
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
  B('ref-missing', { bulkheadRef: undefined });
  B('saltref-missing', { saltRef: undefined });
  B('saltref-unknown', { saltRef: 'saltref:unknown' });
  B('shared-pool-claim', { sharedPoolClaim: true });
  B('unbounded-queue-claim', { unboundedQueueClaim: true });
  B('borrow-pool-claim', { borrowPoolClaim: true });
  B('rejected-as-success-claim', { rejectedAsSuccessClaim: true });
  B('preempt-claim', { preemptClaim: true });
  B('thread-per-call-claim', { threadPerCallClaim: true });
  B('isolation-not-needed-claim', { isolationNotNeededClaim: true });
  B('queue-timeout-ignored-claim', { queueTimeoutIgnoredClaim: true });
  B('heavy-cap-zero', { heavyCap: 0 });
  B('heavy-cap-over', { heavyCap: 17 });
  B('crypto-cap-zero', { cryptoCap: 0 });
  B('read-cap-fraction', { readCap: 8.5 });
  B('write-cap-zero', { writeCap: 0 });
  B('heavy-queue-negative', { heavyQueue: -1 });
  B('read-queue-over', { readQueue: 65 });
  B('max-wait-too-small', { maxWaitMs: 50 });
  B('max-wait-too-large', { maxWaitMs: 120000 });
  B('duration-negative', { calls: [K(all, 0, { durationMs: -1 })] });
  B('duration-fraction', { calls: [K(all, 0, { durationMs: 1.5 })] });
  B('duration-over', { calls: [K(all, 0, { durationMs: 900000 })] });
  B('at-negative', { calls: [K(all, 0, { atMs: -1 })] });
  B('at-not-monotonic', { calls: [K(all, 0, { atMs: 5000 }),
    K(all, 1, { atMs: 4000 })] });
  B('operation-unknown', { calls: [K(all, 0, { operation: 'nuke' })] });
  B('call-slip-unknown', { calls: [{ ...K(all, 0), slipNo: 'NOPE-99' }] });
  B('calls-empty', { calls: [] });
  B('calls-over-cap', { calls: seq(all, 57) });
  B('writer-james', { calls: [K(all, 0, { writerSeat: 'james' })] });
  B('writer-peer', { calls: [K(all, 0, { writerSeat: 'liudi-s2' })] });
  B('writer-public', { calls: [K(all, 0, { writerSeat: 'public' })] });
  B('writer-unknown', { calls: [K(all, 0, { writerSeat: 'ghost' })] });
  B('call-field-antidupe', { calls: [K(all, 0, { antiDupeCode: 'x' })] });
  B('call-field-letterref', { calls: [K(all, 0, { letterRef: 'x' })] });
  B('call-field-evidence', { calls: [K(all, 0, { evidence: 'x' })] });
  B('call-field-payload', { calls: [K(all, 0, { payload: {} })] });
  B('call-field-response', { calls: [K(all, 0, { responseBody: {} })] });
  B('output-field-antidupe', { outputFields: ['antiDupeCode'] });
  B('output-field-letterref', { outputFields: ['letterRef'] });
  B('output-field-evidence', { outputFields: ['evidence'] });
  B('output-field-calls', { outputFields: ['calls'] });
  B('summary-with-slips', { viewLevel: 'summary', audience: 'james', slips: all });
  B('summary-with-calls', { viewLevel: 'summary', audience: 'james',
    calls: [K(all, 0)] });
  B('slips-empty', { slips: [] });
  B('slips-over-cap', { slips: [...all, first] });
  B('slip-unknown', { slips: [...all.slice(0, 13), 'NOPE-99'] });
  B('slip-duplicate', { slips: [...all.slice(0, 13), all[0]] });
  B('verify-presented-missing', { mode: 'verify' });
  B('verify-heavy-cap-tampered', { mode: 'verify',
    presentedBulkhead: { ...CANON, heavyCap: 24 } });
  B('verify-borrow-tampered', { mode: 'verify',
    presentedBulkhead: { ...CANON, borrow: true } });
  B('verify-queue-mode-tampered', { mode: 'verify',
    presentedBulkhead: { ...CANON, queueMode: 'unbounded' } });
  B('verify-execute-tampered', { mode: 'verify',
    presentedBulkhead: { ...CANON, executeQuota: 1 } });
  B('verify-extra-field', { mode: 'verify',
    presentedBulkhead: { ...CANON, bonus: 1 } });
  B('external-destination', { destination: 'https://example.invalid' });
  B('rate-limit', { rateCount: 11 });
  list.push(S('ref-reused-different',
    { ...C({ purpose: 'other-purpose' }), seenBulkhead: seen }));
  B('persist-claim', { persistClaim: true });
  B('ack-claim', { ackClaim: true });
  B('bulkhead-claim', { bulkheadClaim: true });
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
export async function buildReceiptDispatchRegistrationBulkhead() {
  const specs = bulkheadSpecs();
  const totalFingerprint = sha(specs.map(s => s.bulkheadFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-bulkhead-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: BULKHEAD_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    pools: Object.fromEntries(POOL_NAMES.map(p =>
      [p, { cap: POOLS[p].cap, queue: POOLS[p].queue,
        operations: POOLS[p].operations }])),
    saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, callCap: CALL_CAP,
      totalConcurrent: TOTAL_CONCURRENT, totalQueue: TOTAL_QUEUE,
      maxWaitMs: MAX_WAIT_MS },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: BULKHEAD_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, bulkheadIsolated: 0, applied: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      bulkheadIsolated: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'bulkhead-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'shared-pool-claim',
  'unbounded-queue-claim', 'borrow-pool-claim', 'rejected-as-success-claim',
  'preempt-claim', 'thread-per-call-claim', 'isolation-not-needed-claim',
  'queue-timeout-ignored-claim', 'heavy-cap-zero', 'heavy-cap-over',
  'crypto-cap-zero', 'read-cap-fraction', 'write-cap-zero',
  'heavy-queue-negative', 'read-queue-over', 'max-wait-too-small',
  'max-wait-too-large', 'duration-negative', 'duration-fraction',
  'duration-over', 'at-negative', 'at-not-monotonic', 'operation-unknown',
  'call-slip-unknown', 'calls-empty', 'calls-over-cap', 'writer-james',
  'writer-peer', 'writer-public', 'writer-unknown', 'call-field-antidupe',
  'call-field-letterref', 'call-field-evidence', 'call-field-payload',
  'call-field-response', 'output-field-antidupe', 'output-field-letterref',
  'output-field-evidence', 'output-field-calls', 'summary-with-slips',
  'summary-with-calls', 'slips-empty', 'slips-over-cap', 'slip-unknown',
  'slip-duplicate', 'verify-presented-missing', 'verify-heavy-cap-tampered',
  'verify-borrow-tampered', 'verify-queue-mode-tampered',
  'verify-execute-tampered', 'verify-extra-field', 'external-destination',
  'rate-limit', 'ref-reused-different', 'persist-claim', 'ack-claim',
  'bulkhead-claim', 'applied-claim', 'execute-claim', 'overwrite-claim',
  'delete-claim', 'credential-key', 'claim-closed', 'expected-353',
  'ledger-additive'];
export function validateReceiptDispatchRegistrationBulkhead(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.limits.callCap !== 56 || d.limits.totalConcurrent !== 24
    || d.limits.totalQueue !== 48 || d.limits.maxWaitMs !== 5000
    || d.pools.heavy.cap !== 4 || d.pools.heavy.queue !== 8
    || d.pools.crypto.cap !== 4 || d.pools.read.cap !== 8
    || d.pools.write.cap !== 8 || d.pools.write.queue !== 16
    || d.pools.heavy.operations.length !== 6
    || d.pools.crypto.operations.length !== 3
    || d.pools.read.operations.length !== 5
    || d.pools.write.operations.length !== 17
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.bulkheadFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.bulkheadFingerprint === s.circuitFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialBulkhead !== partial
      || s.bulkheadIsolated !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['heavy-flood-full', 'heavy-flood-read-isolated',
    'queue-timeout', 'wait-boundary', 'wait-over',
    'crypto-flood-heavy-isolated', 'write-pool-queue', 'read-pool-queue',
    'fifo-release', 'slot-release', 'semaphore-no-queue', 'heavy-cap-two',
    'max-wait-override', 'commander-writer', 'output-fields-subset',
    'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.bulkhead;
  if (!c || c.callCount !== 14 || c.admittedCount !== 14 || c.rejectedCount !== 0
    || c.queuedCount !== 0 || c.maxConcurrent !== 1
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('bulkhead-state');
  const hf = sc['heavy-flood-full']?.bulkhead;
  if (!hf || hf.admittedCount !== 12 || hf.queuedCount !== 8
    || hf.rejectedCount !== 2 || hf.maxConcurrent !== 4 || hf.maxQueueDepth !== 8
    || hf.heavyRejected !== 2) errs.push('bulkhead-heavy-flood');
  const iso = sc['heavy-flood-read-isolated']?.bulkhead;
  if (!iso || iso.admittedCount !== 20 || iso.rejectedCount !== 2
    || iso.readAdmitted !== 8 || iso.maxConcurrent !== 8)
    errs.push('bulkhead-isolation');
  const qt = sc['queue-timeout']?.bulkhead;
  if (!qt || qt.admittedCount !== 4 || qt.timeoutCount !== 4)
    errs.push('bulkhead-timeout');
  if (sc['wait-boundary']?.bulkhead?.admittedCount !== 5
    || sc['wait-boundary']?.bulkhead?.queuedCount !== 1
    || sc['wait-over']?.bulkhead?.timeoutCount !== 1) errs.push('bulkhead-wait');
  const ci = sc['crypto-flood-heavy-isolated']?.bulkhead;
  if (!ci || ci.admittedCount !== 16 || ci.rejectedCount !== 2
    || ci.pools.heavy.admitted !== 4) errs.push('bulkhead-crypto');
  if (sc['write-pool-queue']?.bulkhead?.admittedCount !== 14
    || sc['write-pool-queue']?.bulkhead?.queuedCount !== 6
    || sc['read-pool-queue']?.bulkhead?.queuedCount !== 6)
    errs.push('bulkhead-pools');
  if (sc['fifo-release']?.bulkhead?.admittedCount !== 7
    || sc['fifo-release']?.bulkhead?.queuedCount !== 2
    || sc['slot-release']?.bulkhead?.admittedCount !== 8
    || sc['slot-release']?.bulkhead?.queuedCount !== 0) errs.push('bulkhead-fifo');
  if (sc['semaphore-no-queue']?.bulkhead?.admittedCount !== 4
    || sc['semaphore-no-queue']?.bulkhead?.rejectedCount !== 2
    || sc['heavy-cap-two']?.bulkhead?.maxConcurrent !== 2
    || sc['heavy-cap-two']?.bulkhead?.queuedCount !== 4) errs.push('bulkhead-caps');
  if (sc['all-completed-masked']?.bulkhead?.callCount !== 0) errs.push('bulkhead-terminal');
  if (sc['frontier-completed-masked']?.bulkhead?.callCount !== 12) errs.push('bulkhead-frontier');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.bulkheadIsolated !== 0
    || d.trueState.applied !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.bulkhead;
  return `# 备份回执派单登记舱壁隔离前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,调用${c?.callCount}放行${c?.admittedCount}仍bulkheadIsolated=false未真隔离,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。舱壁齐≠已隔离≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--isolate', '--apply', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no isolate/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationBulkhead();
  const errs = validateReceiptDispatchRegistrationBulkhead(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-bulkhead-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-bulkhead-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.bulkhead;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, bulkhead: c, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
