// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记超时截止前置包(回执链14单登记超时截止面:四类操作分级超时/连接超时单列/整体截止预算传播只减不增/剩余预算钳制子超时/过期未始不打下游/超时不冒充成功/迟到响应丢弃/重试不重置截止/单调时钟/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真调用不真写)｜输入=真调用receiptDispatchRegistrationBulkheadGate取上游状态,本地呈递调用集超时截止实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真调用、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:舱壁只判并发隔离与排队等待,熔断只判失败率开路,重试只判隔多久再试——14单登记超时截止面此前无一处实算(下游挂住不回等多久/每类操作超时分多少/连接阶段与读阶段要不要分开/整体截止预算怎样向下游传播只减不增/剩余预算比子超时还小时谁钳制谁/预算已过期还打不打下游/超时后迟到响应收不收/超时冒充成功/重试把截止重置会不会无限拖/墙钟跳变误判过期);同名件施工前文件0、开关账「备份回执派单登记超时」命中0(ERP超时判ERP单,不混)。本包真调用上游舱壁闸取状态,本地超时截止实算,不复制舱壁/熔断/重试/限流/幂等/查询/登记判定、不改上游本体。
// 诚实口径:超时截止齐≠已超时≠已取消≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);呈递调用集是提案,不证明真通道已有超时器,超时判定不证明下游真被取消;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bulkheadSpecs as upstreamBulkheadSpecs,
  receiptDispatchRegistrationBulkheadGate, poolOf,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS }
  from './backup-receipt-dispatch-registration-bulkhead-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS, poolOf };
export const MODES = ['plan', 'verify'];
export const CALL_CAP = 56, SLIP_CAP = 14, RATE_LIMIT = 10;
export const TIMEOUTS = { heavy: 30000, crypto: 10000, read: 5000, write: 15000 };
export const CLASS_NAMES = Object.keys(TIMEOUTS);
export const CONNECT_TIMEOUT_MS = 1000;
export const OVERALL_BUDGET_MS = 60000;
export const TIMEOUT_MIN_MS = 100, TIMEOUT_MAX_MS = 120000;
export const CONNECT_MIN_MS = 50, CONNECT_MAX_MS = 10000;
export const BUDGET_MIN_MS = 1000, BUDGET_MAX_MS = 300000;
export const classOf = op => poolOf(op);
export const TIMEOUT_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'bulkheadFingerprint', 'timeoutFingerprint'];
export const OUTPUT_FIELDS = ['callCount', 'completedCount', 'timedOutCount',
  'expiredCount', 'lateDiscardedCount', 'connectTimeoutCount',
  'maxEffectiveMs', 'minRemainingMs', 'totalWaitedMs', 'classCount', 'checksum'];
export const TIMEOUT_GATES = [
  '超时席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '四类分级超时:重30000/加密10000/读5000/写15000ms,无超时与无限等待宣称整拒',
  '连接超时单列1000ms:连接阶段超限具名连接超时,不与读超时混计',
  '整体截止预算60000ms向下游传播只减不增,下游延长截止宣称整拒,忽略截止宣称整拒',
  '子超时钳制:有效超时=min(类超时,剩余预算),剩余预算更小以剩余为准',
  '过期未始不打下游:已耗>=预算具名过期拒绝,不发出注定迟到的调用',
  '超时不冒充成功:超时具名失败,超时当成功宣称整拒,超时不等于已取消下游',
  '迟到响应丢弃:超时后到达的响应不采纳,采纳迟到响应宣称整拒',
  '重试不重置截止:同请求重试共享同一截止预算,重置截止宣称整拒;只认单调时钟,墙钟宣称整拒',
  '输出白名单11字段不带调用本体,缺单标partialTimeout,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已超时宣称整拒'];
export function evaluateTimeout(calls, policy = {}) {
  const timeouts = { heavy: policy.heavyTimeoutMs ?? TIMEOUTS.heavy,
    crypto: policy.cryptoTimeoutMs ?? TIMEOUTS.crypto,
    read: policy.readTimeoutMs ?? TIMEOUTS.read,
    write: policy.writeTimeoutMs ?? TIMEOUTS.write };
  const connectTimeoutMs = policy.connectTimeoutMs ?? CONNECT_TIMEOUT_MS;
  const overallBudgetMs = policy.overallBudgetMs ?? OVERALL_BUDGET_MS;
  const stats = Object.fromEntries(CLASS_NAMES.map(p =>
    [p, { completed: 0, timedOut: 0, expired: 0 }]));
  let completedCount = 0, timedOutCount = 0, expiredCount = 0;
  let lateDiscardedCount = 0, connectTimeoutCount = 0;
  let maxEffectiveMs = 0, minRemainingMs = null, totalWaitedMs = 0;
  const decisions = [];
  for (const c of calls ?? []) {
    const cls = classOf(c.operation) ?? 'write';
    const budget = c.budgetMs ?? overallBudgetMs;
    const elapsed = c.elapsedMs ?? 0;
    const remaining = budget - elapsed;
    minRemainingMs = minRemainingMs === null ? remaining
      : Math.min(minRemainingMs, remaining);
    if (remaining <= 0) {
      expiredCount++; stats[cls].expired++;
      decisions.push({ slipNo: c.slipNo, class: cls, decision: 'expired-before-start',
        remainingMs: remaining });
      continue;
    }
    const effective = Math.min(timeouts[cls], remaining);
    maxEffectiveMs = Math.max(maxEffectiveMs, effective);
    if ((c.connectMs ?? 0) > connectTimeoutMs) {
      timedOutCount++; connectTimeoutCount++; stats[cls].timedOut++;
      totalWaitedMs += connectTimeoutMs;
      decisions.push({ slipNo: c.slipNo, class: cls, decision: 'connect-timeout',
        effectiveMs: effective });
      continue;
    }
    if ((c.durationMs ?? 0) <= effective) {
      completedCount++; stats[cls].completed++;
      totalWaitedMs += c.durationMs ?? 0;
      decisions.push({ slipNo: c.slipNo, class: cls, decision: 'completed',
        effectiveMs: effective });
    } else {
      timedOutCount++; lateDiscardedCount++; stats[cls].timedOut++;
      totalWaitedMs += effective;
      decisions.push({ slipNo: c.slipNo, class: cls, decision: 'timed-out-late-discarded',
        effectiveMs: effective });
    }
  }
  return { callCount: (calls ?? []).length, completedCount, timedOutCount,
    expiredCount, lateDiscardedCount, connectTimeoutCount, maxEffectiveMs,
    minRemainingMs: minRemainingMs ?? 0, totalWaitedMs,
    classCount: CLASS_NAMES.length, classes: stats, decisions };
}
let _specs = null;
export function timeoutSpecs() { if (_specs) return _specs;
  _specs = upstreamBulkheadSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint, bulkheadFingerprint: s.bulkheadFingerprint };
    spec.timeoutFingerprint = sha('timeout-deadline:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationTimeoutGate(input = {}) {
  const invalid = [];
  const specs = timeoutSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.timeout ?? {};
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
  const policy = { heavyTimeoutMs: x.heavyTimeoutMs ?? TIMEOUTS.heavy,
    cryptoTimeoutMs: x.cryptoTimeoutMs ?? TIMEOUTS.crypto,
    readTimeoutMs: x.readTimeoutMs ?? TIMEOUTS.read,
    writeTimeoutMs: x.writeTimeoutMs ?? TIMEOUTS.write,
    connectTimeoutMs: x.connectTimeoutMs ?? CONNECT_TIMEOUT_MS,
    overallBudgetMs: x.overallBudgetMs ?? OVERALL_BUDGET_MS };
  for (const p of CLASS_NAMES) {
    const v = policy[p + 'TimeoutMs'];
    if (!Number.isInteger(v) || v < TIMEOUT_MIN_MS || v > TIMEOUT_MAX_MS)
      invalid.push(p + '-timeout-invalid:' + v);
  }
  if (!Number.isInteger(policy.connectTimeoutMs)
    || policy.connectTimeoutMs < CONNECT_MIN_MS
    || policy.connectTimeoutMs > CONNECT_MAX_MS)
    invalid.push('connect-timeout-invalid:' + policy.connectTimeoutMs);
  if (!Number.isInteger(policy.overallBudgetMs)
    || policy.overallBudgetMs < BUDGET_MIN_MS
    || policy.overallBudgetMs > BUDGET_MAX_MS)
    invalid.push('overall-budget-invalid:' + policy.overallBudgetMs);
  const defaultCalls = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map((n, i) => ({ slipNo: n, operation: 'import', writerSeat: REGISTRAR,
      durationMs: 100, elapsedMs: 0, atMs: i * 1000 }));
  const calls = Array.isArray(x.calls) ? x.calls : defaultCalls;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.timeoutRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('timeout-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('timeout-seat-not-registrar:' + x.seat);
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
  if (x.noTimeoutClaim === true) invalid.push('no-timeout-forbidden');
  if (x.infiniteWaitClaim === true) invalid.push('infinite-wait-forbidden');
  if (x.extendDeadlineClaim === true) invalid.push('extend-deadline-forbidden');
  if (x.timeoutAsSuccessClaim === true) invalid.push('timeout-as-success-forbidden');
  if (x.lateResponseAcceptedClaim === true) invalid.push('late-response-accepted-forbidden');
  if (x.wallClockOnlyClaim === true) invalid.push('wall-clock-only-forbidden');
  if (x.retryResetsDeadlineClaim === true) invalid.push('retry-resets-deadline-forbidden');
  if (x.downstreamIgnoresDeadlineClaim === true) invalid.push('downstream-ignores-deadline-forbidden');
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
    if (c.elapsedMs !== undefined
      && (!Number.isInteger(c.elapsedMs) || c.elapsedMs < 0 || c.elapsedMs > 600000))
      invalid.push('elapsed-invalid:' + n);
    if (c.budgetMs !== undefined
      && (!Number.isInteger(c.budgetMs) || c.budgetMs < BUDGET_MIN_MS
        || c.budgetMs > BUDGET_MAX_MS))
      invalid.push('budget-invalid:' + n);
    if (c.connectMs !== undefined
      && (!Number.isInteger(c.connectMs) || c.connectMs < 0 || c.connectMs > 600000))
      invalid.push('connect-invalid:' + n);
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
  const evaluated = evaluateTimeout(clean, safePolicy);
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
  if (x.closedClaim === true || x.timeoutClaim === true || x.appliedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true
    || x.cancelledClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doTimeout === true) invalid.push('execute-forbidden');
  const bulkhead = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, bulkheadRef: 'to-bh-' + (x.timeoutRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') bulkhead.slips = x.slips;
  const up = receiptDispatchRegistrationBulkheadGate(
    { bulkhead, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialTimeout = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialTimeout = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialTimeout) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.calls) && x.calls.length)
    invalid.push('summary-with-calls');
  const queuedNight = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedTimeout) invalid.push('presented-timeout-required');
  if (x.presentedTimeout) {
    const p = x.presentedTimeout, mismatched = [];
    const expect = { heavyTimeoutMs: 30000, cryptoTimeoutMs: 10000,
      readTimeoutMs: 5000, writeTimeoutMs: 15000,
      connectTimeoutMs: CONNECT_TIMEOUT_MS, overallBudgetMs: OVERALL_BUDGET_MS,
      executeQuota: 0, extend: false, clock: 'monotonic' };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.extend === true) invalid.push('presented-extend');
    if (p.clock && p.clock !== 'monotonic')
      invalid.push('presented-clock:' + p.clock);
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    policy.heavyTimeoutMs, policy.cryptoTimeoutMs, policy.readTimeoutMs,
    policy.writeTimeoutMs, policy.connectTimeoutMs, policy.overallBudgetMs,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    calls.map(c => `${c.slipNo}:${c.operation}:${c.durationMs}:${c.elapsedMs ?? 0}:${c.budgetMs ?? ''}:${c.connectMs ?? 0}`).sort().join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenTimeout ?? {};
  if (x.timeoutRef && seenRefs[x.timeoutRef]) {
    if (seenRefs[x.timeoutRef] === sig) duplicates = 1;
    else invalid.push('timeout-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queuedNight;
  const checksum = sha(JSON.stringify([evaluated.completedCount,
    evaluated.timedOutCount, evaluated.expiredCount,
    evaluated.maxEffectiveMs])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialTimeout: active ? partialTimeout : false,
    timeout: active ? { callCount: evaluated.callCount,
      completedCount: evaluated.completedCount,
      timedOutCount: evaluated.timedOutCount,
      expiredCount: evaluated.expiredCount,
      lateDiscardedCount: evaluated.lateDiscardedCount,
      connectTimeoutCount: evaluated.connectTimeoutCount,
      maxEffectiveMs: evaluated.maxEffectiveMs,
      minRemainingMs: evaluated.minRemainingMs,
      totalWaitedMs: evaluated.totalWaitedMs,
      classCount: evaluated.classCount, classes: evaluated.classes,
      overallBudgetMs: policy.overallBudgetMs, checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued: queuedNight,
    timedOut: false, cancelled: false, applied: false, persisted: false,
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
const KEYS = () => timeoutSpecs().map(s => s.nodeKey);
const ALL = () => timeoutSpecs().map(s => s.slipNo);
const CANON = { heavyTimeoutMs: 30000, cryptoTimeoutMs: 10000,
  readTimeoutMs: 5000, writeTimeoutMs: 15000, connectTimeoutMs: 1000,
  overallBudgetMs: 60000, executeQuota: 0, extend: false, clock: 'monotonic' };
const K = (all, i, extra = {}) => ({ slipNo: all[i % all.length],
  operation: 'import', writerSeat: REGISTRAR,
  durationMs: 100, elapsedMs: 0, atMs: i * 1000, ...extra });
const seq = (all, n, extra = {}) => Array.from({ length: n },
  (_, i) => K(all, i, typeof extra === 'function' ? extra(i) : extra));
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-timeout',
    timeoutRef: 'to1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { timeout: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationTimeoutGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialTimeout: r.partialTimeout,
      timeout: r.timeout, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary, duplicates: r.duplicates,
      queued: r.queued, timedOut: r.timedOut, applied: r.applied,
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
    S('read-timeout', C({ calls: seq(all, 14, { operation: 'query', durationMs: 6000 }) })),
    S('heavy-within', C({ calls: seq(all, 14, { durationMs: 20000 }) })),
    S('heavy-over', C({ calls: seq(all, 14, { durationMs: 30001 }) })),
    S('crypto-boundary', C({ calls: seq(all, 14,
      { operation: 'encryption', durationMs: 10000 }) })),
    S('crypto-over', C({ calls: seq(all, 14,
      { operation: 'encryption', durationMs: 10001 }) })),
    S('write-boundary', C({ calls: seq(all, 14,
      { operation: 'notification', durationMs: 15000 }) })),
    S('read-boundary', C({ calls: seq(all, 14,
      { operation: 'query', durationMs: 5000 }) })),
    S('deadline-clamps', C({ calls: seq(all, 14,
      { durationMs: 20000, elapsedMs: 50000 }) })),
    S('deadline-exact-fit', C({ calls: seq(all, 14,
      { durationMs: 10000, elapsedMs: 50000 }) })),
    S('expired-before-start', C({ calls: seq(all, 14, { elapsedMs: 60000 }) })),
    S('expired-over', C({ calls: seq(all, 14, { elapsedMs: 70000 }) })),
    S('connect-timeout', C({ calls: seq(all, 14, { connectMs: 1001 }) })),
    S('connect-boundary', C({ calls: seq(all, 14, { connectMs: 1000 }) })),
    S('mixed-classes', C({ calls: [
      ...seq(all, 4, { operation: 'query', durationMs: 6000 }),
      ...seq(all, 4, { durationMs: 100 }),
      ...seq(all, 3, { operation: 'encryption', durationMs: 20000 }),
      ...seq(all, 3, { elapsedMs: 60000 })]
      .map((c, i) => ({ ...c, atMs: i * 1000 })) })),
    S('budget-override', C({ overallBudgetMs: 1000 })),
    S('budget-clamp', C({ overallBudgetMs: 1000,
      calls: seq(all, 14, { durationMs: 2000 }) })),
    S('timeout-override', C({ readTimeoutMs: 1000,
      calls: seq(all, 14, { operation: 'query', durationMs: 2000 }) })),
    S('per-call-budget', C({ calls: seq(all, 14,
      { durationMs: 2000, budgetMs: 1000 }) })),
    S('commander-writer', C({ calls: seq(all, 14, { writerSeat: 'commander' }) })),
    S('output-fields-subset', C({ outputFields: ['completedCount', 'checksum'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedTimeout: { ...CANON } })),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
  ];
  const seen = {};
  const probe = C();
  const sigProbe = JSON.stringify([probe.timeout.seat, 'plan',
    probe.timeout.viewLevel, probe.timeout.audience,
    probe.timeout.purpose, probe.timeout.saltRef,
    30000, 10000, 5000, 15000, 1000, 60000,
    [...all].sort().join(','),
    all.map(n => `${n}:import:100:0::0`).sort().join(','),
    OUTPUT_FIELDS.join(',')]);
  seen[probe.timeout.timeoutRef] = sigProbe;
  list.push(S('duplicate-idempotent', { ...C(), seenTimeout: seen }));
  const B = (name, extra, registrations, completed) =>
    list.push(S(name, C(extra, registrations, completed)));
  B('upstream-invalid', {}, [{ registerRef: 'x' }]);
  B('timeout-seat-wrong', { seat: 'liudi-s1' });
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
  B('ref-missing', { timeoutRef: undefined });
  B('saltref-missing', { saltRef: undefined });
  B('saltref-unknown', { saltRef: 'saltref:unknown' });
  B('no-timeout-claim', { noTimeoutClaim: true });
  B('infinite-wait-claim', { infiniteWaitClaim: true });
  B('extend-deadline-claim', { extendDeadlineClaim: true });
  B('timeout-as-success-claim', { timeoutAsSuccessClaim: true });
  B('late-response-claim', { lateResponseAcceptedClaim: true });
  B('wall-clock-claim', { wallClockOnlyClaim: true });
  B('retry-resets-claim', { retryResetsDeadlineClaim: true });
  B('downstream-ignores-claim', { downstreamIgnoresDeadlineClaim: true });
  B('heavy-timeout-too-small', { heavyTimeoutMs: 50 });
  B('heavy-timeout-over', { heavyTimeoutMs: 999999 });
  B('crypto-timeout-zero', { cryptoTimeoutMs: 0 });
  B('read-timeout-fraction', { readTimeoutMs: 5000.5 });
  B('write-timeout-zero', { writeTimeoutMs: 0 });
  B('connect-too-small', { connectTimeoutMs: 10 });
  B('connect-over', { connectTimeoutMs: 60000 });
  B('budget-too-small', { overallBudgetMs: 100 });
  B('budget-over', { overallBudgetMs: 999999 });
  B('duration-negative', { calls: [K(all, 0, { durationMs: -1 })] });
  B('duration-fraction', { calls: [K(all, 0, { durationMs: 1.5 })] });
  B('duration-over', { calls: [K(all, 0, { durationMs: 900000 })] });
  B('elapsed-negative', { calls: [K(all, 0, { elapsedMs: -1 })] });
  B('elapsed-fraction', { calls: [K(all, 0, { elapsedMs: 0.5 })] });
  B('budget-call-too-small', { calls: [K(all, 0, { budgetMs: 100 })] });
  B('budget-call-over', { calls: [K(all, 0, { budgetMs: 999999 })] });
  B('connect-negative', { calls: [K(all, 0, { connectMs: -1 })] });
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
  B('verify-heavy-tampered', { mode: 'verify',
    presentedTimeout: { ...CANON, heavyTimeoutMs: 999999 } });
  B('verify-extend-tampered', { mode: 'verify',
    presentedTimeout: { ...CANON, extend: true } });
  B('verify-clock-tampered', { mode: 'verify',
    presentedTimeout: { ...CANON, clock: 'wall' } });
  B('verify-execute-tampered', { mode: 'verify',
    presentedTimeout: { ...CANON, executeQuota: 1 } });
  B('verify-extra-field', { mode: 'verify',
    presentedTimeout: { ...CANON, bonus: 1 } });
  B('external-destination', { destination: 'https://example.invalid' });
  B('rate-limit', { rateCount: 11 });
  list.push(S('ref-reused-different',
    { ...C({ purpose: 'other-purpose' }), seenTimeout: seen }));
  B('persist-claim', { persistClaim: true });
  B('ack-claim', { ackClaim: true });
  B('timeout-claim', { timeoutClaim: true });
  B('cancelled-claim', { cancelledClaim: true });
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
export async function buildReceiptDispatchRegistrationTimeout() {
  const specs = timeoutSpecs();
  const totalFingerprint = sha(specs.map(s => s.timeoutFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-timeout-deadline-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: TIMEOUT_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    timeouts: { ...TIMEOUTS }, saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, callCap: CALL_CAP,
      connectTimeoutMs: CONNECT_TIMEOUT_MS, overallBudgetMs: OVERALL_BUDGET_MS },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: TIMEOUT_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, timedOut: 0, cancelled: 0, applied: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      timedOut: false, cancelled: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'timeout-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'no-timeout-claim', 'infinite-wait-claim',
  'extend-deadline-claim', 'timeout-as-success-claim', 'late-response-claim',
  'wall-clock-claim', 'retry-resets-claim', 'downstream-ignores-claim',
  'heavy-timeout-too-small', 'heavy-timeout-over', 'crypto-timeout-zero',
  'read-timeout-fraction', 'write-timeout-zero', 'connect-too-small',
  'connect-over', 'budget-too-small', 'budget-over', 'duration-negative',
  'duration-fraction', 'duration-over', 'elapsed-negative', 'elapsed-fraction',
  'budget-call-too-small', 'budget-call-over', 'connect-negative', 'at-negative',
  'at-not-monotonic', 'operation-unknown', 'call-slip-unknown', 'calls-empty',
  'calls-over-cap', 'writer-james', 'writer-peer', 'writer-public',
  'writer-unknown', 'call-field-antidupe', 'call-field-letterref',
  'call-field-evidence', 'call-field-payload', 'call-field-response',
  'output-field-antidupe', 'output-field-letterref', 'output-field-evidence',
  'output-field-calls', 'summary-with-slips', 'summary-with-calls', 'slips-empty',
  'slips-over-cap', 'slip-unknown', 'slip-duplicate', 'verify-presented-missing',
  'verify-heavy-tampered', 'verify-extend-tampered', 'verify-clock-tampered',
  'verify-execute-tampered', 'verify-extra-field', 'external-destination',
  'rate-limit', 'ref-reused-different', 'persist-claim', 'ack-claim',
  'timeout-claim', 'cancelled-claim', 'applied-claim', 'execute-claim',
  'overwrite-claim', 'delete-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationTimeout(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.limits.callCap !== 56 || d.limits.connectTimeoutMs !== 1000
    || d.limits.overallBudgetMs !== 60000
    || d.timeouts.heavy !== 30000 || d.timeouts.crypto !== 10000
    || d.timeouts.read !== 5000 || d.timeouts.write !== 15000
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.timeoutFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.timeoutFingerprint === s.bulkheadFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialTimeout !== partial
      || s.timedOut !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['read-timeout', 'heavy-within', 'heavy-over', 'crypto-boundary',
    'crypto-over', 'write-boundary', 'read-boundary', 'deadline-clamps',
    'deadline-exact-fit', 'expired-before-start', 'expired-over',
    'connect-timeout', 'connect-boundary', 'mixed-classes', 'budget-override',
    'budget-clamp', 'timeout-override', 'per-call-budget', 'commander-writer',
    'output-fields-subset', 'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.timeout;
  if (!c || c.callCount !== 14 || c.completedCount !== 14 || c.timedOutCount !== 0
    || c.expiredCount !== 0 || c.maxEffectiveMs !== 30000
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('timeout-state');
  if (sc['read-timeout']?.timeout?.timedOutCount !== 14
    || sc['read-timeout']?.timeout?.completedCount !== 0
    || sc['read-timeout']?.timeout?.lateDiscardedCount !== 14
    || sc['heavy-within']?.timeout?.completedCount !== 14
    || sc['heavy-over']?.timeout?.timedOutCount !== 14) errs.push('timeout-classes');
  if (sc['crypto-boundary']?.timeout?.completedCount !== 14
    || sc['crypto-over']?.timeout?.timedOutCount !== 14
    || sc['write-boundary']?.timeout?.completedCount !== 14
    || sc['read-boundary']?.timeout?.completedCount !== 14) errs.push('timeout-boundary');
  if (sc['deadline-clamps']?.timeout?.timedOutCount !== 14
    || sc['deadline-clamps']?.timeout?.maxEffectiveMs !== 10000
    || sc['deadline-exact-fit']?.timeout?.completedCount !== 14
    || sc['deadline-exact-fit']?.timeout?.minRemainingMs !== 10000)
    errs.push('timeout-deadline-clamp');
  if (sc['expired-before-start']?.timeout?.expiredCount !== 14
    || sc['expired-before-start']?.timeout?.completedCount !== 0
    || sc['expired-over']?.timeout?.expiredCount !== 14
    || sc['expired-over']?.timeout?.minRemainingMs !== -10000) errs.push('timeout-expired');
  if (sc['connect-timeout']?.timeout?.connectTimeoutCount !== 14
    || sc['connect-timeout']?.timeout?.timedOutCount !== 14
    || sc['connect-boundary']?.timeout?.completedCount !== 14) errs.push('timeout-connect');
  const mx = sc['mixed-classes']?.timeout;
  if (!mx || mx.completedCount !== 4 || mx.timedOutCount !== 7 || mx.expiredCount !== 3)
    errs.push('timeout-mixed');
  if (sc['budget-clamp']?.timeout?.timedOutCount !== 14
    || sc['budget-clamp']?.timeout?.maxEffectiveMs !== 1000
    || sc['timeout-override']?.timeout?.timedOutCount !== 14
    || sc['per-call-budget']?.timeout?.timedOutCount !== 14) errs.push('timeout-overrides');
  if (sc['all-completed-masked']?.timeout?.callCount !== 0) errs.push('timeout-terminal');
  if (sc['frontier-completed-masked']?.timeout?.callCount !== 12) errs.push('timeout-frontier');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.timedOut !== 0
    || d.trueState.cancelled !== 0 || d.trueState.applied !== 0
    || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.timeout;
  return `# 备份回执派单登记超时截止前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,调用${c?.callCount}完成${c?.completedCount}仍timedOut=false未真调用,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。超时截止齐≠已超时≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--timeout', '--call', '--apply', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no timeout/call/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationTimeout();
  const errs = validateReceiptDispatchRegistrationTimeout(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-timeout-deadline-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-timeout-deadline-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.timeout;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, timeout: c, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
