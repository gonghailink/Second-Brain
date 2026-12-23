// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记熔断器前置包(回执链14单登记熔断面:滑窗失败率慢调用率开路/最小调用数防误熔/开路快失败降级不计失败/半开探针恢复或重开/客户端错误忽略不计数/窗口淘汰旧失败/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真熔断不真写)｜输入=真调用receiptDispatchRegistrationRetryGate取上游状态,本地呈递调用集熔断实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真熔断、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:重试退避只判单请求隔多久再试,限流只判三层配额,幂等只判同键重放——14单登记熔断器面此前无一处实算(下游持续失败还硬打会不会雪崩/失败率到多少开路/样本太少误熔/开路后请求快失败还是排队等死/降级结果冒充成功/被拒请求计入失败率永不恢复/半开探针放多少失败重开成功关闭/慢调用不失败也拖垮/客户端4xx算不算下游失败);同名件施工前文件0、开关账「备份回执派单登记熔断」命中0(ERP熔断判ERP单,不混)。本包真调用上游重试退避闸取状态,本地熔断实算,不复制重试/限流/幂等/查询/登记判定、不改上游本体。
// 诚实口径:熔断齐≠已熔断≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);呈递调用集是提案,不证明真通道已有熔断器;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { retrySpecs as upstreamRetrySpecs, receiptDispatchRegistrationRetryGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS }
  from './backup-receipt-dispatch-registration-retry-backoff-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS };
export const MODES = ['plan', 'verify'];
export const CALL_CAP = 56, SLIP_CAP = 14, RATE_LIMIT = 10;
export const WINDOW_SIZE = 20, WINDOW_MIN = 10, WINDOW_MAX = 100;
export const MIN_CALLS = 10;
export const FAILURE_RATE_PCT = 50, SLOW_RATE_PCT = 50;
export const SLOW_MS = 2000, SLOW_MIN_MS = 100, SLOW_MAX_MS = 60000;
export const WAIT_OPEN_MS = 30000, WAIT_MIN_MS = 1000, WAIT_MAX_MS = 300000;
export const HALF_OPEN_PROBES = 3, PROBES_MAX = 10;
export const OUTCOMES = ['success', 'failure', 'ignored'];
export const STATES = ['closed', 'open', 'half-open'];
export const CIRCUIT_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'retryFingerprint', 'circuitFingerprint'];
export const OUTPUT_FIELDS = ['callCount', 'allowedCount', 'rejectedCount',
  'fallbackCount', 'failureCount', 'slowCount', 'state', 'openedCount',
  'halfOpenProbeCount', 'failureRatePct', 'checksum'];
export const CIRCUIT_GATES = [
  '熔断席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '滑窗20最小调用10:样本不足不熔断防误熔,窗内失败率达50%开路,永不开路宣称整拒',
  '慢调用率:耗时达2000ms计慢,窗内慢率达50%同样开路,慢调用不计宣称整拒',
  '客户端错误ignored不计入窗不算下游失败,ignored计失败宣称整拒',
  '开路等待30000ms内请求快失败降级不排队不打下游,降级冒充成功宣称整拒,无降级宣称整拒',
  '被拒请求不计入失败率不刷新开路计时,被拒计失败宣称整拒防永不恢复',
  '半开探针上限3:等待满后放探针,探针失败立即重开,探针成功满3关闭清窗,无限探针宣称整拒',
  '窗口淘汰:只算最近20次计数调用,旧失败滑出窗后不拖住恢复',
  '输出白名单11字段不带调用本体外带,呈递熔断表篡改逐名挡',
  '缺单标partialCircuitBreaker,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已熔断宣称整拒'];
export function evaluateCircuit(calls, policy = {}) {
  const windowSize = policy.windowSize ?? WINDOW_SIZE;
  const minCalls = policy.minimumCalls ?? MIN_CALLS;
  const failureRatePct = policy.failureRatePct ?? FAILURE_RATE_PCT;
  const slowRatePct = policy.slowRatePct ?? SLOW_RATE_PCT;
  const slowMs = policy.slowMs ?? SLOW_MS;
  const waitOpenMs = policy.waitOpenMs ?? WAIT_OPEN_MS;
  const probeCap = policy.halfOpenProbes ?? HALF_OPEN_PROBES;
  let state = 'closed', window = [], openedAt = null, openedCount = 0;
  let allowedCount = 0, rejectedCount = 0, fallbackCount = 0;
  let failureCount = 0, slowCount = 0, halfOpenProbeCount = 0;
  let probeSuccess = 0;
  const decisions = [];
  (calls ?? []).forEach((c, i) => {
    const at = c.atMs ?? i * 1000;
    const slow = (c.durationMs ?? 0) >= slowMs;
    if (state === 'open') {
      if (at - openedAt < waitOpenMs) {
        rejectedCount++; fallbackCount++;
        decisions.push({ slipNo: c.slipNo, decision: 'rejected-open-fallback' });
        return;
      }
      state = 'half-open'; probeSuccess = 0;
    }
    if (state === 'half-open') {
      if (c.outcome === 'ignored') {
        allowedCount++;
        decisions.push({ slipNo: c.slipNo, decision: 'probe-ignored-not-counted' });
        return;
      }
      allowedCount++; halfOpenProbeCount++;
      if (c.outcome === 'failure') {
        failureCount++; if (slow) slowCount++;
        state = 'open'; openedAt = at; openedCount++;
        decisions.push({ slipNo: c.slipNo, decision: 'probe-failure-reopen' });
        return;
      }
      if (slow) slowCount++;
      probeSuccess++;
      if (probeSuccess >= probeCap) {
        state = 'closed'; window = [];
        decisions.push({ slipNo: c.slipNo, decision: 'probe-success-closed' });
      } else decisions.push({ slipNo: c.slipNo, decision: 'probe-success' });
      return;
    }
    allowedCount++;
    if (c.outcome === 'ignored') {
      decisions.push({ slipNo: c.slipNo, decision: 'ignored-not-counted' });
      return;
    }
    const failed = c.outcome === 'failure';
    if (failed) failureCount++;
    if (slow) slowCount++;
    window.push({ failed, slow });
    if (window.length > windowSize) window = window.slice(-windowSize);
    let decision = failed ? 'allowed-failure' : 'allowed-success';
    if (window.length >= minCalls) {
      const fr = window.filter(w => w.failed).length * 100 / window.length;
      const sr = window.filter(w => w.slow).length * 100 / window.length;
      if (fr >= failureRatePct || sr >= slowRatePct) {
        state = 'open'; openedAt = at; openedCount++;
        decision = fr >= failureRatePct ? 'opened-failure-rate' : 'opened-slow-rate';
      }
    }
    decisions.push({ slipNo: c.slipNo, decision });
  });
  const failureRate = window.length
    ? Math.round(window.filter(w => w.failed).length * 100 / window.length) : 0;
  return { callCount: (calls ?? []).length, allowedCount, rejectedCount,
    fallbackCount, failureCount, slowCount, state, openedCount,
    halfOpenProbeCount, failureRatePct: failureRate, windowCount: window.length,
    decisions };
}
let _specs = null;
export function circuitSpecs() { if (_specs) return _specs;
  _specs = upstreamRetrySpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint, retryFingerprint: s.retryFingerprint };
    spec.circuitFingerprint = sha('circuit-breaker:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationCircuitGate(input = {}) {
  const invalid = [];
  const specs = circuitSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.circuitBreaker ?? {};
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
  const windowSize = x.windowSize ?? WINDOW_SIZE;
  const minimumCalls = x.minimumCalls ?? MIN_CALLS;
  const failureRatePct = x.failureRatePct ?? FAILURE_RATE_PCT;
  const slowRatePct = x.slowRatePct ?? SLOW_RATE_PCT;
  const slowMs = x.slowMs ?? SLOW_MS;
  const waitOpenMs = x.waitOpenMs ?? WAIT_OPEN_MS;
  const halfOpenProbes = x.halfOpenProbes ?? HALF_OPEN_PROBES;
  if (!Number.isInteger(windowSize) || windowSize < WINDOW_MIN || windowSize > WINDOW_MAX)
    invalid.push('window-size-invalid:' + windowSize);
  if (!Number.isInteger(minimumCalls) || minimumCalls < 1
    || (Number.isInteger(windowSize) && minimumCalls > windowSize))
    invalid.push('minimum-calls-invalid:' + minimumCalls);
  if (!Number.isInteger(failureRatePct) || failureRatePct < 1 || failureRatePct > 100)
    invalid.push('failure-rate-invalid:' + failureRatePct);
  if (!Number.isInteger(slowRatePct) || slowRatePct < 1 || slowRatePct > 100)
    invalid.push('slow-rate-invalid:' + slowRatePct);
  if (!Number.isInteger(slowMs) || slowMs < SLOW_MIN_MS || slowMs > SLOW_MAX_MS)
    invalid.push('slow-ms-invalid:' + slowMs);
  if (!Number.isInteger(waitOpenMs) || waitOpenMs < WAIT_MIN_MS || waitOpenMs > WAIT_MAX_MS)
    invalid.push('wait-open-invalid:' + waitOpenMs);
  if (!Number.isInteger(halfOpenProbes) || halfOpenProbes < 1 || halfOpenProbes > PROBES_MAX)
    invalid.push('half-open-probes-invalid:' + halfOpenProbes);
  const defaultCalls = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map((n, i) => ({ slipNo: n, operation: 'import', writerSeat: REGISTRAR,
      outcome: 'success', durationMs: 100, atMs: i * 1000 }));
  const calls = Array.isArray(x.calls) ? x.calls : defaultCalls;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.circuitRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('circuit-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('circuit-seat-not-registrar:' + x.seat);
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
  if (x.neverOpenClaim === true) invalid.push('never-open-forbidden');
  if (x.fallbackAsSuccessClaim === true) invalid.push('fallback-as-success-forbidden');
  if (x.countRejectedAsFailureClaim === true) invalid.push('count-rejected-forbidden');
  if (x.infiniteHalfOpenClaim === true) invalid.push('infinite-half-open-forbidden');
  if (x.noFallbackClaim === true) invalid.push('no-fallback-forbidden');
  if (x.slowIgnoredClaim === true) invalid.push('slow-ignored-forbidden');
  if (x.ignoredAsFailureClaim === true) invalid.push('ignored-as-failure-forbidden');
  if (x.manualResetClaim === true) invalid.push('manual-reset-forbidden');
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
    if (!OUTCOMES.includes(c.outcome)) invalid.push('outcome-unknown:' + c.outcome + ':' + n);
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
    byNo[c?.slipNo] && OUTCOMES.includes(c.outcome)
    && Number.isInteger(c.durationMs) && c.durationMs >= 0);
  const evaluated = evaluateCircuit(clean, {
    windowSize: Number.isInteger(windowSize) ? windowSize : WINDOW_SIZE,
    minimumCalls: Number.isInteger(minimumCalls) ? minimumCalls : MIN_CALLS,
    failureRatePct: Number.isInteger(failureRatePct) ? failureRatePct : FAILURE_RATE_PCT,
    slowRatePct: Number.isInteger(slowRatePct) ? slowRatePct : SLOW_RATE_PCT,
    slowMs: Number.isInteger(slowMs) ? slowMs : SLOW_MS,
    waitOpenMs: Number.isInteger(waitOpenMs) ? waitOpenMs : WAIT_OPEN_MS,
    halfOpenProbes: Number.isInteger(halfOpenProbes) ? halfOpenProbes : HALF_OPEN_PROBES });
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
  if (x.closedClaim === true || x.circuitOpenedClaim === true || x.appliedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doCircuit === true) invalid.push('execute-forbidden');
  const retryBackoff = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, retryRef: 'cb-rb-' + (x.circuitRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') retryBackoff.slips = x.slips;
  const up = receiptDispatchRegistrationRetryGate(
    { retryBackoff, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialCircuitBreaker = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialCircuitBreaker = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialCircuitBreaker) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.calls) && x.calls.length)
    invalid.push('summary-with-calls');
  const queued = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedCircuit) invalid.push('presented-circuit-required');
  if (x.presentedCircuit) {
    const p = x.presentedCircuit, mismatched = [];
    const expect = { windowSize: WINDOW_SIZE, minimumCalls: MIN_CALLS,
      failureRatePct: FAILURE_RATE_PCT, slowRatePct: SLOW_RATE_PCT,
      slowMs: SLOW_MS, waitOpenMs: WAIT_OPEN_MS,
      halfOpenProbes: HALF_OPEN_PROBES, executeQuota: 0,
      fallback: 'fast-fail', rejectedCounted: false };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.fallback && p.fallback !== 'fast-fail') invalid.push('presented-fallback:' + p.fallback);
    if (p.rejectedCounted === true) invalid.push('presented-rejected-counted');
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    windowSize, minimumCalls, failureRatePct, slowRatePct, slowMs, waitOpenMs,
    halfOpenProbes,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    calls.map(c => `${c.slipNo}:${c.operation}:${c.outcome}:${c.durationMs}:${c.atMs ?? ''}`).sort().join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenCircuit ?? {};
  if (x.circuitRef && seenRefs[x.circuitRef]) {
    if (seenRefs[x.circuitRef] === sig) duplicates = 1;
    else invalid.push('circuit-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  const checksum = sha(JSON.stringify([evaluated.allowedCount, evaluated.rejectedCount,
    evaluated.failureCount, evaluated.state])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialCircuitBreaker: active ? partialCircuitBreaker : false,
    circuit: active ? { callCount: evaluated.callCount,
      allowedCount: evaluated.allowedCount, rejectedCount: evaluated.rejectedCount,
      fallbackCount: evaluated.fallbackCount, failureCount: evaluated.failureCount,
      slowCount: evaluated.slowCount, state: evaluated.state,
      openedCount: evaluated.openedCount,
      halfOpenProbeCount: evaluated.halfOpenProbeCount,
      failureRatePct: evaluated.failureRatePct,
      windowSize, minimumCalls, waitOpenMs, checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    circuitOpened: false, applied: false, persisted: false,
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
const KEYS = () => circuitSpecs().map(s => s.nodeKey);
const ALL = () => circuitSpecs().map(s => s.slipNo);
const CANON = { windowSize: 20, minimumCalls: 10, failureRatePct: 50,
  slowRatePct: 50, slowMs: 2000, waitOpenMs: 30000, halfOpenProbes: 3,
  executeQuota: 0, fallback: 'fast-fail', rejectedCounted: false };
const K = (all, i, extra = {}) => ({ slipNo: all[i % all.length],
  operation: 'import', writerSeat: REGISTRAR, outcome: 'success',
  durationMs: 100, atMs: i * 1000, ...extra });
const seq = (all, n, extra = {}) => Array.from({ length: n },
  (_, i) => K(all, i, typeof extra === 'function' ? extra(i) : extra));
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-circuit-breaker',
    circuitRef: 'cb1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { circuitBreaker: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationCircuitGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialCircuitBreaker: r.partialCircuitBreaker,
      circuit: r.circuit, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary, duplicates: r.duplicates,
      queued: r.queued, circuitOpened: r.circuitOpened, applied: r.applied,
      closed: r.closed, invalid: r.invalid }; };
  const all = ALL(), first = all[0];
  const failBurst = seq(all, 14, { outcome: 'failure' });
  const recovery = [...seq(all, 10, { outcome: 'failure' }),
    K(all, 10, { atMs: 20000 }),
    K(all, 11, { atMs: 39000 }), K(all, 12, { atMs: 40000 }),
    K(all, 13, { atMs: 41000 }), K(all, 0, { atMs: 42000 })];
  const reopen = [...seq(all, 10, { outcome: 'failure' }),
    K(all, 11, { atMs: 39000 }),
    K(all, 12, { atMs: 40000, outcome: 'failure' }),
    K(all, 13, { atMs: 41000 })];
  const list = [
    S('full-registered-masked', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: all.slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('failure-burst-open', C({ calls: failBurst })),
    S('slow-burst-open', C({ calls: seq(all, 14, { durationMs: 3000 }) })),
    S('mixed-half-failure-open', C({ calls: seq(all, 14,
      i => ({ outcome: i < 10 && i % 2 === 0 ? 'failure' : 'success' })) })),
    S('below-threshold-closed', C({ calls: seq(all, 10,
      i => ({ outcome: i < 4 ? 'failure' : 'success' })) })),
    S('min-calls-not-reached', C({ calls: seq(all, 9, { outcome: 'failure' }) })),
    S('ignored-not-counted', C({ calls: seq(all, 14, { outcome: 'ignored' }) })),
    S('half-open-recovery', C({ calls: recovery })),
    S('half-open-failure-reopen', C({ calls: reopen })),
    S('window-eviction', C({ windowSize: 10, calls: seq(all, 20,
      i => ({ outcome: i < 4 ? 'failure' : 'success' })) })),
    S('probe-cap-one', C({ halfOpenProbes: 1, calls: [
      ...seq(all, 10, { outcome: 'failure' }), K(all, 11, { atMs: 39000 })] })),
    S('commander-writer', C({ calls: seq(all, 14, { writerSeat: 'commander' }) })),
    S('window-min', C({ windowSize: 10 })),
    S('wait-min', C({ waitOpenMs: 1000 })),
    S('failure-rate-boundary', C({ failureRatePct: 100,
      calls: seq(all, 10, { outcome: 'failure' }) })),
    S('output-fields-subset', C({ outputFields: ['state', 'checksum'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedCircuit: { ...CANON } })),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
  ];
  const seen = {};
  const probe = C();
  const sigProbe = JSON.stringify([probe.circuitBreaker.seat, 'plan',
    probe.circuitBreaker.viewLevel, probe.circuitBreaker.audience,
    probe.circuitBreaker.purpose, probe.circuitBreaker.saltRef,
    WINDOW_SIZE, MIN_CALLS, FAILURE_RATE_PCT, SLOW_RATE_PCT, SLOW_MS,
    WAIT_OPEN_MS, HALF_OPEN_PROBES,
    [...all].sort().join(','),
    all.map((n, i) => `${n}:import:success:100:${i * 1000}`).sort().join(','),
    OUTPUT_FIELDS.join(',')]);
  seen[probe.circuitBreaker.circuitRef] = sigProbe;
  list.push(S('duplicate-idempotent', { ...C(), seenCircuit: seen }));
  const B = (name, extra, registrations, completed) =>
    list.push(S(name, C(extra, registrations, completed)));
  B('upstream-invalid', {}, [{ registerRef: 'x' }]);
  B('circuit-seat-wrong', { seat: 'liudi-s1' });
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
  B('ref-missing', { circuitRef: undefined });
  B('saltref-missing', { saltRef: undefined });
  B('saltref-unknown', { saltRef: 'saltref:unknown' });
  B('never-open-claim', { neverOpenClaim: true });
  B('fallback-as-success-claim', { fallbackAsSuccessClaim: true });
  B('count-rejected-claim', { countRejectedAsFailureClaim: true });
  B('infinite-half-open-claim', { infiniteHalfOpenClaim: true });
  B('no-fallback-claim', { noFallbackClaim: true });
  B('slow-ignored-claim', { slowIgnoredClaim: true });
  B('ignored-as-failure-claim', { ignoredAsFailureClaim: true });
  B('manual-reset-claim', { manualResetClaim: true });
  B('window-too-small', { windowSize: 5 });
  B('window-too-large', { windowSize: 200 });
  B('window-fraction', { windowSize: 20.5 });
  B('min-calls-zero', { minimumCalls: 0 });
  B('min-calls-over-window', { minimumCalls: 21 });
  B('failure-rate-zero', { failureRatePct: 0 });
  B('failure-rate-over', { failureRatePct: 101 });
  B('slow-rate-zero', { slowRatePct: 0 });
  B('slow-ms-too-small', { slowMs: 50 });
  B('slow-ms-too-large', { slowMs: 120000 });
  B('wait-too-small', { waitOpenMs: 500 });
  B('wait-too-large', { waitOpenMs: 600000 });
  B('probes-zero', { halfOpenProbes: 0 });
  B('probes-over', { halfOpenProbes: 11 });
  B('outcome-unknown', { calls: [K(all, 0, { outcome: 'timeout' })] });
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
  B('verify-window-tampered', { mode: 'verify',
    presentedCircuit: { ...CANON, windowSize: 10 } });
  B('verify-fallback-tampered', { mode: 'verify',
    presentedCircuit: { ...CANON, fallback: 'queue-wait' } });
  B('verify-rejected-counted-tampered', { mode: 'verify',
    presentedCircuit: { ...CANON, rejectedCounted: true } });
  B('verify-execute-tampered', { mode: 'verify',
    presentedCircuit: { ...CANON, executeQuota: 1 } });
  B('verify-extra-field', { mode: 'verify',
    presentedCircuit: { ...CANON, bonus: 1 } });
  B('external-destination', { destination: 'https://example.invalid' });
  B('rate-limit', { rateCount: 11 });
  list.push(S('ref-reused-different',
    { ...C({ purpose: 'other-purpose' }), seenCircuit: seen }));
  B('persist-claim', { persistClaim: true });
  B('ack-claim', { ackClaim: true });
  B('circuit-opened-claim', { circuitOpenedClaim: true });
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
export async function buildReceiptDispatchRegistrationCircuit() {
  const specs = circuitSpecs();
  const totalFingerprint = sha(specs.map(s => s.circuitFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-circuit-breaker-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: CIRCUIT_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    outcomes: OUTCOMES, states: STATES, saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, callCap: CALL_CAP, windowSize: WINDOW_SIZE,
      minimumCalls: MIN_CALLS, failureRatePct: FAILURE_RATE_PCT,
      slowRatePct: SLOW_RATE_PCT, slowMs: SLOW_MS, waitOpenMs: WAIT_OPEN_MS,
      halfOpenProbes: HALF_OPEN_PROBES },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: CIRCUIT_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, circuitOpened: 0, applied: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      circuitOpened: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'circuit-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'never-open-claim',
  'fallback-as-success-claim', 'count-rejected-claim', 'infinite-half-open-claim',
  'no-fallback-claim', 'slow-ignored-claim', 'ignored-as-failure-claim',
  'manual-reset-claim', 'window-too-small', 'window-too-large',
  'window-fraction', 'min-calls-zero', 'min-calls-over-window',
  'failure-rate-zero', 'failure-rate-over', 'slow-rate-zero',
  'slow-ms-too-small', 'slow-ms-too-large', 'wait-too-small', 'wait-too-large',
  'probes-zero', 'probes-over', 'outcome-unknown', 'duration-negative',
  'duration-fraction', 'duration-over', 'at-negative', 'at-not-monotonic',
  'operation-unknown', 'call-slip-unknown', 'calls-empty', 'calls-over-cap',
  'writer-james', 'writer-peer', 'writer-public', 'writer-unknown',
  'call-field-antidupe', 'call-field-letterref', 'call-field-evidence',
  'call-field-payload', 'call-field-response', 'output-field-antidupe',
  'output-field-letterref', 'output-field-evidence', 'output-field-calls',
  'summary-with-slips', 'summary-with-calls', 'slips-empty', 'slips-over-cap',
  'slip-unknown', 'slip-duplicate', 'verify-presented-missing',
  'verify-window-tampered', 'verify-fallback-tampered',
  'verify-rejected-counted-tampered', 'verify-execute-tampered',
  'verify-extra-field', 'external-destination', 'rate-limit',
  'ref-reused-different', 'persist-claim', 'ack-claim', 'circuit-opened-claim',
  'applied-claim', 'execute-claim', 'overwrite-claim', 'delete-claim',
  'credential-key', 'claim-closed', 'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationCircuit(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.limits.callCap !== 56 || d.limits.windowSize !== 20
    || d.limits.minimumCalls !== 10 || d.limits.failureRatePct !== 50
    || d.limits.slowRatePct !== 50 || d.limits.slowMs !== 2000
    || d.limits.waitOpenMs !== 30000 || d.limits.halfOpenProbes !== 3
    || d.outcomes.length !== 3 || d.states.length !== 3
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.circuitFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.circuitFingerprint === s.retryFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialCircuitBreaker !== partial
      || s.circuitOpened !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['failure-burst-open', 'slow-burst-open',
    'mixed-half-failure-open', 'below-threshold-closed',
    'min-calls-not-reached', 'ignored-not-counted', 'half-open-recovery',
    'half-open-failure-reopen', 'window-eviction', 'probe-cap-one',
    'commander-writer', 'window-min', 'wait-min', 'failure-rate-boundary',
    'output-fields-subset', 'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.circuit;
  if (!c || c.callCount !== 14 || c.allowedCount !== 14 || c.rejectedCount !== 0
    || c.state !== 'closed' || c.failureCount !== 0
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('circuit-state');
  const fb = sc['failure-burst-open']?.circuit;
  if (!fb || fb.state !== 'open' || fb.allowedCount !== 10 || fb.rejectedCount !== 4
    || fb.fallbackCount !== 4 || fb.failureCount !== 10 || fb.openedCount !== 1
    || fb.failureRatePct !== 100) errs.push('circuit-failure-burst');
  const sb = sc['slow-burst-open']?.circuit;
  if (!sb || sb.state !== 'open' || sb.slowCount !== 10 || sb.rejectedCount !== 4)
    errs.push('circuit-slow-burst');
  const mx = sc['mixed-half-failure-open']?.circuit;
  if (!mx || mx.state !== 'open' || mx.failureCount !== 5 || mx.rejectedCount !== 4)
    errs.push('circuit-mixed');
  if (sc['below-threshold-closed']?.circuit?.state !== 'closed'
    || sc['below-threshold-closed']?.circuit?.failureRatePct !== 40)
    errs.push('circuit-below');
  if (sc['min-calls-not-reached']?.circuit?.state !== 'closed'
    || sc['min-calls-not-reached']?.circuit?.failureCount !== 9)
    errs.push('circuit-min-calls');
  if (sc['ignored-not-counted']?.circuit?.state !== 'closed'
    || sc['ignored-not-counted']?.circuit?.failureCount !== 0)
    errs.push('circuit-ignored');
  const rec = sc['half-open-recovery']?.circuit;
  if (!rec || rec.state !== 'closed' || rec.rejectedCount !== 1
    || rec.halfOpenProbeCount !== 3 || rec.allowedCount !== 14)
    errs.push('circuit-recovery');
  const reo = sc['half-open-failure-reopen']?.circuit;
  if (!reo || reo.state !== 'open' || reo.openedCount !== 2
    || reo.rejectedCount !== 1 || reo.halfOpenProbeCount !== 2)
    errs.push('circuit-reopen');
  if (sc['window-eviction']?.circuit?.state !== 'closed'
    || sc['window-eviction']?.circuit?.failureRatePct !== 0)
    errs.push('circuit-eviction');
  if (sc['probe-cap-one']?.circuit?.state !== 'closed'
    || sc['probe-cap-one']?.circuit?.halfOpenProbeCount !== 1)
    errs.push('circuit-probe-one');
  if (sc['all-completed-masked']?.circuit?.callCount !== 0) errs.push('circuit-terminal');
  if (sc['frontier-completed-masked']?.circuit?.callCount !== 12) errs.push('circuit-frontier');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.circuitOpened !== 0
    || d.trueState.applied !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.circuit;
  return `# 备份回执派单登记熔断器前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,调用${c?.callCount}放行${c?.allowedCount}状态${c?.state}仍circuitOpened=false未真熔断,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。熔断齐≠已熔断≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--trip', '--apply', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no trip/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationCircuit();
  const errs = validateReceiptDispatchRegistrationCircuit(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-circuit-breaker-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-circuit-breaker-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.circuit;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, circuit: c, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
