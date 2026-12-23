// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记幂等键前置包(回执链14单登记幂等键面:同键同载荷重放回原结果不重复应用/同键异载荷冲突/键作用域绑席位操作单号跨域复用挡/缺键写入挡/在途重复不双执行/失败键可重试/保留期过期重放口径/客户端生键服务端生键挡/载荷摘要绑定/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真写不真应用)｜输入=真调用receiptDispatchRegistrationOptimisticGate取上游状态,本地呈递尝试集与已存键集幂等实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真应用、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:乐观并发只判版本CAS与盲写挡,限流只判三层配额,各登记面闸只各自声明ref异参复用挡一句——14单登记幂等键面此前无一处实算(网络重试同请求再来会不会重复登记/同键换载荷怎样挡/键跨席跨操作跨单复用/在途未完重复请求双执行/失败后同键能不能重试/键保留多久过期重放怎样判/谁生键/只读查询要不要键);同名件施工前文件0、开关账「备份回执派单登记幂等」命中0(ERP幂等键判ERP单,不混)。本包真调用上游乐观并发闸取状态,本地幂等实算,不复制CAS/限流/矩阵/查询/登记判定、不改上游本体。
// 诚实口径:幂等键齐≠已去重≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);已存键集是呈递提案,不证明真存储已有幂等表;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimisticSpecs, receiptDispatchRegistrationOptimisticGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS }
  from './backup-receipt-dispatch-registration-optimistic-concurrency-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS };
export const MODES = ['plan', 'verify'];
export const WRITE_SEATS = ['liudi-s5', 'commander'];
export const KEY_MIN = 8, KEY_MAX = 128, ATTEMPT_CAP = 28, SLIP_CAP = 14, RATE_LIMIT = 10;
export const RETENTION_DEFAULT_HOURS = 168, RETENTION_MAX_HOURS = 720;
export const STORED_STATES = ['completed', 'in-flight', 'failed'];
export const IDEMPOTENCY_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'optimisticFingerprint', 'idempotencyFingerprint'];
export const OUTPUT_FIELDS = ['attemptCount', 'newCount', 'replayCount',
  'inFlightCount', 'failedRetryCount', 'expiredCount', 'conflictCount',
  'attemptCap', 'retentionHours', 'keyScope', 'checksum'];
export const IDEMPOTENCY_GATES = [
  '幂等席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '写入尝试必带幂等键,缺键整拒,键长8-128字符集钉版,服务端生键宣称整拒只认客户端生键',
  '同键同作用域同载荷摘要重放回原结果不重复应用,重放计数单列',
  '同键异载荷摘要冲突整拒具名,不静默覆盖原结果',
  '键作用域绑写席加操作加单号,跨席跨操作跨单复用同键整拒',
  '在途未完同键重复不双执行计inFlight须等原请求,失败键不存结果同键可重试',
  '键保留默认168小时上限720,过期完成键重放按新尝试计并标expired,宣称过期仍回原结果整拒',
  '只读query不带幂等键,未知操作整拒,尝试载荷白名单不带防重码/letterRef/证据/载荷本体',
  '输出白名单11字段不带键本体外带,呈递幂等表篡改逐名挡',
  '缺单标partialIdempotencyKey,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已去重宣称整拒'];
export function evaluateIdempotency(attempts, stored, retentionHours = RETENTION_DEFAULT_HOURS) {
  const byKey = new Map();
  for (const s of stored ?? []) byKey.set(s.key, s);
  let newCount = 0, replayCount = 0, inFlightCount = 0,
    failedRetryCount = 0, expiredCount = 0;
  const conflicts = [];
  const seenInBatch = new Map();
  for (const a of attempts ?? []) {
    const scope = `${a.writerSeat ?? REGISTRAR}|${a.operation}|${a.slipNo}`;
    const prior = seenInBatch.get(a.key) ?? byKey.get(a.key);
    if (!prior) { newCount++; seenInBatch.set(a.key,
      { key: a.key, slipNo: a.slipNo, operation: a.operation,
        writerSeat: a.writerSeat ?? REGISTRAR, payloadDigest: a.payloadDigest,
        state: 'completed', ageHours: 0 }); continue; }
    const priorScope = `${prior.writerSeat ?? REGISTRAR}|${prior.operation}|${prior.slipNo}`;
    if (priorScope !== scope) { conflicts.push(`key-scope-reuse:${a.key}`); continue; }
    if (prior.payloadDigest !== a.payloadDigest) {
      conflicts.push(`key-payload-conflict:${a.key}`); continue; }
    if (prior.state === 'in-flight') { inFlightCount++; continue; }
    if (prior.state === 'failed') { failedRetryCount++; newCount++; continue; }
    if ((prior.ageHours ?? 0) > retentionHours) { expiredCount++; newCount++; continue; }
    replayCount++;
  }
  return { attemptCount: (attempts ?? []).length, newCount, replayCount,
    inFlightCount, failedRetryCount, expiredCount,
    conflictCount: conflicts.length, conflicts,
    wouldExecute: newCount, wouldReplay: replayCount };
}
let _specs = null;
export function idempotencySpecs() { if (_specs) return _specs;
  _specs = optimisticSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      optimisticFingerprint: s.optimisticFingerprint };
    spec.idempotencyFingerprint = sha('idempotency:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export const defaultKeyFor = slipNo => `idem-${slipNo.toLowerCase()}-v1`;
export const defaultDigestFor = spec =>
  sha('payload:' + spec.slipNo + ':' + spec.idempotencyFingerprint).slice(0, 16);
export function receiptDispatchRegistrationIdempotencyGate(input = {}) {
  const invalid = [];
  const specs = idempotencySpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.idempotency ?? {};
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
  const retentionHours = x.retentionHours ?? RETENTION_DEFAULT_HOURS;
  if (!Number.isInteger(retentionHours) || retentionHours < 1
    || retentionHours > RETENTION_MAX_HOURS)
    invalid.push('retention-hours-invalid:' + retentionHours);
  const defaultAttempts = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map(n => ({ key: defaultKeyFor(n), slipNo: n, operation: 'import',
      writerSeat: REGISTRAR, payloadDigest: defaultDigestFor(byNo[n]) }));
  const attempts = Array.isArray(x.attempts) ? x.attempts : defaultAttempts;
  const stored = Array.isArray(x.stored) ? x.stored : [];
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.idempotencyRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('idempotency-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('idempotency-seat-not-registrar:' + x.seat);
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
  if (x.serverGeneratedKeyClaim === true) invalid.push('server-generated-key-forbidden');
  if (x.expiredReplayClaim === true) invalid.push('expired-replay-claim-forbidden');
  const checkEntry = (e, tag) => {
    const n = e?.slipNo;
    if (!byNo[n]) { invalid.push(`${tag}-slip-unknown:` + n); return false; }
    const writer = e.writerSeat ?? REGISTRAR;
    if (!WRITE_SEATS.includes(writer)) invalid.push('writer-seat-denied:' + writer + ':' + n);
    if (!e.key || typeof e.key !== 'string') invalid.push('idempotency-key-missing:' + n);
    else if (e.key.length < KEY_MIN || e.key.length > KEY_MAX
      || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(e.key))
      invalid.push('idempotency-key-format:' + n);
    if (!OPERATIONS.includes(e.operation)) invalid.push('operation-unknown:' + e.operation + ':' + n);
    else if (e.operation === 'query') invalid.push('query-key-forbidden:' + n);
    if (!e.payloadDigest || typeof e.payloadDigest !== 'string' || e.payloadDigest.length < 8)
      invalid.push('payload-digest-missing:' + n);
    for (const f of ['antiDupeCode', 'letterRef', 'evidence', 'payload', 'responseBody'])
      if (f in (e ?? {})) invalid.push(`${tag}-field-not-whitelisted:` + f + ':' + n);
    return true;
  };
  if (!Array.isArray(attempts)) invalid.push('attempts-invalid');
  if (Array.isArray(attempts) && attempts.length > ATTEMPT_CAP) invalid.push('attempts-over-cap');
  if (Array.isArray(attempts) && attempts.length === 0 && x.attempts !== undefined)
    invalid.push('attempts-empty');
  for (const a of Array.isArray(attempts) ? attempts : []) checkEntry(a, 'attempt');
  const storedKeys = new Set();
  for (const s of stored) {
    checkEntry(s, 'stored');
    if (!STORED_STATES.includes(s?.state)) invalid.push('stored-state-invalid:' + s?.state);
    if (s?.ageHours !== undefined && (!Number.isInteger(s.ageHours) || s.ageHours < 0))
      invalid.push('stored-age-invalid:' + s?.slipNo);
    if (storedKeys.has(s?.key)) invalid.push('stored-key-duplicate:' + s?.key);
    storedKeys.add(s?.key);
  }
  const cleanAttempts = (Array.isArray(attempts) ? attempts : []).filter(a =>
    byNo[a?.slipNo] && typeof a?.key === 'string' && a.key.length >= KEY_MIN
    && OPERATIONS.includes(a.operation) && a.operation !== 'query'
    && typeof a.payloadDigest === 'string' && a.payloadDigest.length >= 8);
  const cleanStored = stored.filter(s => byNo[s?.slipNo]
    && STORED_STATES.includes(s.state) && typeof s?.key === 'string');
  const evaluated = evaluateIdempotency(cleanAttempts, cleanStored,
    Number.isInteger(retentionHours) ? retentionHours : RETENTION_DEFAULT_HOURS);
  for (const c of evaluated.conflicts) invalid.push(c);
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
  if (x.closedClaim === true || x.dedupedClaim === true || x.appliedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doApply === true) invalid.push('execute-forbidden');
  const optimisticConcurrency = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, optimisticRef: 'ik-oc-' + (x.idempotencyRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') optimisticConcurrency.slips = x.slips;
  const up = receiptDispatchRegistrationOptimisticGate(
    { optimisticConcurrency, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialIdempotencyKey = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialIdempotencyKey = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialIdempotencyKey) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.attempts) && x.attempts.length)
    invalid.push('summary-with-attempts');
  const queued = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedIdempotency) invalid.push('presented-idempotency-required');
  if (x.presentedIdempotency) {
    const p = x.presentedIdempotency, mismatched = [];
    const expect = { attemptCap: ATTEMPT_CAP, keyMin: KEY_MIN, keyMax: KEY_MAX,
      retentionDefaultHours: RETENTION_DEFAULT_HOURS,
      retentionMaxHours: RETENTION_MAX_HOURS, executeQuota: 0,
      missingKeyAllowed: false, sameKeyDifferentPayload: 'conflict',
      inFlightDuplicate: 'conflict-retry-after' };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.missingKeyAllowed === true) invalid.push('presented-missing-key-allowed');
    if (p.sameKeyDifferentPayload && p.sameKeyDifferentPayload !== 'conflict')
      invalid.push('presented-different-payload:' + p.sameKeyDifferentPayload);
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    retentionHours,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    attempts.map(a => `${a.key}:${a.slipNo}:${a.operation}:${a.payloadDigest}`).sort().join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenIdempotency ?? {};
  if (x.idempotencyRef && seenRefs[x.idempotencyRef]) {
    if (seenRefs[x.idempotencyRef] === sig) duplicates = 1;
    else invalid.push('idempotency-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  const checksum = sha(JSON.stringify([evaluated.newCount, evaluated.replayCount,
    evaluated.inFlightCount, evaluated.expiredCount])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialIdempotencyKey: active ? partialIdempotencyKey : false,
    idempotency: active ? { attemptCount: evaluated.attemptCount,
      newCount: evaluated.newCount, replayCount: evaluated.replayCount,
      inFlightCount: evaluated.inFlightCount,
      failedRetryCount: evaluated.failedRetryCount,
      expiredCount: evaluated.expiredCount,
      conflictCount: evaluated.conflictCount,
      wouldExecute: evaluated.wouldExecute, wouldReplay: evaluated.wouldReplay,
      attemptCap: ATTEMPT_CAP, retentionHours,
      keyScope: 'writerSeat+operation+slipNo', checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    deduped: false, applied: false, persisted: false,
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
const KEYS = () => idempotencySpecs().map(s => s.nodeKey);
const ALL = () => idempotencySpecs().map(s => s.slipNo);
const CANON = { attemptCap: 28, keyMin: 8, keyMax: 128,
  retentionDefaultHours: 168, retentionMaxHours: 720, executeQuota: 0,
  missingKeyAllowed: false, sameKeyDifferentPayload: 'conflict',
  inFlightDuplicate: 'conflict-retry-after' };
const A = (slipNo, extra = {}) => { const spec = idempotencySpecs()
  .find(s => s.slipNo === slipNo);
  return { key: defaultKeyFor(slipNo), slipNo, operation: 'import',
    writerSeat: REGISTRAR, payloadDigest: spec ? defaultDigestFor(spec) : 'deadbeef00',
    ...extra }; };
const ST = (slipNo, state, extra = {}) => ({ ...A(slipNo), state, ageHours: 1, ...extra });
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-idempotency',
    idempotencyRef: 'ik1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { idempotency: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationIdempotencyGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialIdempotencyKey: r.partialIdempotencyKey,
      idempotency: r.idempotency, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      deduped: r.deduped, applied: r.applied, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'plan', 'masked', 'liudi-s1',
    'reg-idempotency', SALT_REF, RETENTION_DEFAULT_HOURS,
    [...ALL()].sort().join(','),
    ALL().map(n => { const a = A(n);
      return `${a.key}:${a.slipNo}:${a.operation}:${a.payloadDigest}`; }).sort().join(','),
    OUTPUT_FIELDS.join(',')]);
  const list = [
    S('full-registered-masked', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: ALL().slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('replay-all-completed', C({ stored: ALL().map(n => ST(n, 'completed')) })),
    S('replay-one', C({ stored: [ST(ALL()[0], 'completed')] })),
    S('in-flight-one', C({ stored: [ST(ALL()[0], 'in-flight')] })),
    S('failed-retry-one', C({ stored: [ST(ALL()[0], 'failed')] })),
    S('expired-replay-new', C({ stored: [ST(ALL()[0], 'completed', { ageHours: 169 })] })),
    S('retention-boundary-age', C({ stored: [ST(ALL()[0], 'completed', { ageHours: 168 })] })),
    S('retention-max', C({ retentionHours: 720,
      stored: [ST(ALL()[0], 'completed', { ageHours: 720 })] })),
    S('batch-duplicate-replay', C({ attempts: [A(ALL()[0]), A(ALL()[0]),
      ...ALL().slice(1).map(n => A(n))] })),
    S('commander-writer', C({ attempts: ALL().map(n => A(n, { writerSeat: 'commander' })) })),
    S('key-max-length', C({ attempts: [A(ALL()[0], { key: 'k'.repeat(128) })] })),
    S('key-min-length', C({ attempts: [A(ALL()[0], { key: 'k'.repeat(8) })] })),
    S('output-fields-subset', C({ outputFields: ['newCount', 'replayCount'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedIdempotency: { ...CANON } })),
    S('duplicate-idempotent', { ...C(), seenIdempotency: { ik1: sigFull } }),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
    S('upstream-invalid', C({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('idempotency-seat-wrong', C({ seat: 'liudi-s1' })),
    S('approver-wrong', C({ approverSeat: 'liudi-s1' })),
    S('self-approve', C({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = C(); delete i.idempotency.approverSeat; return i; })()),
    S('approval-conditional', C({ approvalConditional: true })),
    S('approval-reject', C({ approvalVerdict: 'reject' })),
    S('audience-public', C({ audience: 'public' })),
    S('audience-unknown', C({ audience: 'nobody' })),
    S('audience-self', C({ audience: REGISTRAR })),
    S('full-to-peer', C({ viewLevel: 'full', audience: 'liudi-s1' })),
    S('full-to-james', C({ viewLevel: 'full', audience: 'james' })),
    S('masked-to-james', C({ audience: 'james' })),
    S('masked-to-commander', C({ audience: 'commander' })),
    S('summary-to-peer', C({ viewLevel: 'summary', audience: 'liudi-s1' })),
    S('view-level-invalid', C({ viewLevel: 'blurred' })),
    S('mode-invalid', C({ mode: 'apply' })),
    S('purpose-missing', (() => { const i = C(); delete i.idempotency.purpose; return i; })()),
    S('ref-missing', (() => { const i = C(); delete i.idempotency.idempotencyRef; return i; })()),
    S('saltref-missing', (() => { const i = C(); delete i.idempotency.saltRef; return i; })()),
    S('saltref-unknown', C({ saltRef: 'saltref:other-v9' })),
    S('key-missing', C({ attempts: [A(ALL()[0], { key: undefined })] })),
    S('key-too-short', C({ attempts: [A(ALL()[0], { key: 'short' })] })),
    S('key-too-long', C({ attempts: [A(ALL()[0], { key: 'k'.repeat(129) })] })),
    S('key-bad-charset', C({ attempts: [A(ALL()[0], { key: 'bad key!!' })] })),
    S('same-key-different-payload', C({ stored: [ST(ALL()[0], 'completed',
      { payloadDigest: '0123456789abcdef' })] })),
    S('key-cross-slip-reuse', C({ attempts: [A(ALL()[1], { key: defaultKeyFor(ALL()[0]) })],
      stored: [ST(ALL()[0], 'completed')] })),
    S('key-cross-operation-reuse', C({ attempts: [A(ALL()[0], { operation: 'export' })],
      stored: [ST(ALL()[0], 'completed')] })),
    S('key-cross-seat-reuse', C({ attempts: [A(ALL()[0], { writerSeat: 'commander' })],
      stored: [ST(ALL()[0], 'completed')] })),
    S('batch-same-key-different-payload', C({ attempts: [A(ALL()[0]),
      A(ALL()[0], { payloadDigest: '0123456789abcdef' })] })),
    S('server-generated-key-claim', C({ serverGeneratedKeyClaim: true })),
    S('expired-replay-claim', C({ expiredReplayClaim: true })),
    S('query-with-key', C({ attempts: [A(ALL()[0], { operation: 'query' })] })),
    S('operation-unknown', C({ attempts: [A(ALL()[0], { operation: 'teleport' })] })),
    S('payload-digest-missing', C({ attempts: [A(ALL()[0], { payloadDigest: undefined })] })),
    S('attempt-slip-unknown', C({ attempts: [A('S5-ORD-099')] })),
    S('attempts-empty', C({ attempts: [] })),
    S('attempts-over-cap', C({ attempts: Array.from({ length: 29 },
      (_, i) => A(ALL()[i % 14], { key: `idem-over-${i}` })) })),
    S('writer-james', C({ attempts: [A(ALL()[0], { writerSeat: 'james' })] })),
    S('writer-peer', C({ attempts: [A(ALL()[0], { writerSeat: 'liudi-s1' })] })),
    S('writer-public', C({ attempts: [A(ALL()[0], { writerSeat: 'public' })] })),
    S('writer-unknown', C({ attempts: [A(ALL()[0], { writerSeat: 'nobody' })] })),
    S('stored-state-invalid', C({ stored: [ST(ALL()[0], 'pending')] })),
    S('stored-age-negative', C({ stored: [ST(ALL()[0], 'completed', { ageHours: -1 })] })),
    S('stored-key-duplicate', C({ stored: [ST(ALL()[0], 'completed'),
      ST(ALL()[0], 'completed')] })),
    S('retention-zero', C({ retentionHours: 0 })),
    S('retention-over-max', C({ retentionHours: 721 })),
    S('retention-fraction', C({ retentionHours: 1.5 })),
    S('attempt-field-antidupe', C({ attempts: [A(ALL()[0], { antiDupeCode: 'x' })] })),
    S('attempt-field-letterref', C({ attempts: [A(ALL()[0], { letterRef: 'x' })] })),
    S('attempt-field-evidence', C({ attempts: [A(ALL()[0], { evidence: 'x' })] })),
    S('attempt-field-payload', C({ attempts: [A(ALL()[0], { payload: 'x' })] })),
    S('attempt-field-response', C({ attempts: [A(ALL()[0], { responseBody: 'x' })] })),
    S('output-field-antidupe', C({ outputFields: ['newCount', 'antiDupeCode'] })),
    S('output-field-letterref', C({ outputFields: ['newCount', 'letterRef'] })),
    S('output-field-evidence', C({ outputFields: ['newCount', 'evidence'] })),
    S('output-field-key', C({ outputFields: ['newCount', 'key'] })),
    S('summary-with-slips', C({ viewLevel: 'summary', audience: 'james', slips: ALL() })),
    S('summary-with-attempts', C({ viewLevel: 'summary', audience: 'james',
      attempts: [A(ALL()[0])] })),
    S('slips-missing', (() => { const i = C(); delete i.idempotency.slips; return i; })()),
    S('slips-empty', C({ slips: [] })),
    S('slips-over-cap', C({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', C({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', C({ slips: [ALL()[0], ALL()[0]] })),
    S('verify-presented-missing', C({ mode: 'verify' })),
    S('verify-attemptcap-tampered', C({ mode: 'verify',
      presentedIdempotency: { ...CANON, attemptCap: 29 } })),
    S('verify-missingkey-tampered', C({ mode: 'verify',
      presentedIdempotency: { ...CANON, missingKeyAllowed: true } })),
    S('verify-payload-tampered', C({ mode: 'verify',
      presentedIdempotency: { ...CANON, sameKeyDifferentPayload: 'overwrite' } })),
    S('verify-execute-tampered', C({ mode: 'verify',
      presentedIdempotency: { ...CANON, executeQuota: 1 } })),
    S('verify-extra-field', C({ mode: 'verify',
      presentedIdempotency: { ...CANON, antiDupeCode: 'x' } })),
    S('external-destination', C({ destination: 'public-web' })),
    S('rate-limit', C({ rateCount: 11 })),
    S('ref-reused-different', { ...C(), seenIdempotency: { ik1: 'other-sig' } }),
    S('persist-claim', C({ persistClaim: true })),
    S('ack-claim', C({ ackClaim: true })),
    S('deduped-claim', C({ dedupedClaim: true })),
    S('applied-claim', C({ appliedClaim: true })),
    S('execute-claim', C({ doApply: true })),
    S('overwrite-claim', C({ overwriteClaim: true })),
    S('delete-claim', C({ deleteClaim: true })),
    S('credential-key', { ...C(), apiToken: 'x' }),
    S('claim-closed', { ...C(), claim: 'closed' }),
    S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationIdempotency() {
  const specs = idempotencySpecs();
  const totalFingerprint = sha(specs.map(s => s.idempotencyFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-idempotency-key-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: IDEMPOTENCY_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, attemptCap: ATTEMPT_CAP, keyMin: KEY_MIN,
      keyMax: KEY_MAX, retentionDefaultHours: RETENTION_DEFAULT_HOURS,
      retentionMaxHours: RETENTION_MAX_HOURS },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: IDEMPOTENCY_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, deduped: 0, applied: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      deduped: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'idempotency-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'key-missing', 'key-too-short',
  'key-too-long', 'key-bad-charset', 'same-key-different-payload',
  'key-cross-slip-reuse', 'key-cross-operation-reuse', 'key-cross-seat-reuse',
  'batch-same-key-different-payload', 'server-generated-key-claim',
  'expired-replay-claim', 'query-with-key', 'operation-unknown',
  'payload-digest-missing', 'attempt-slip-unknown', 'attempts-empty',
  'attempts-over-cap', 'writer-james', 'writer-peer', 'writer-public',
  'writer-unknown', 'stored-state-invalid', 'stored-age-negative',
  'stored-key-duplicate', 'retention-zero', 'retention-over-max',
  'retention-fraction', 'attempt-field-antidupe', 'attempt-field-letterref',
  'attempt-field-evidence', 'attempt-field-payload', 'attempt-field-response',
  'output-field-antidupe', 'output-field-letterref', 'output-field-evidence',
  'output-field-key', 'summary-with-slips', 'summary-with-attempts',
  'slips-missing', 'slips-empty', 'slips-over-cap', 'slip-unknown',
  'slip-duplicate', 'verify-presented-missing', 'verify-attemptcap-tampered',
  'verify-missingkey-tampered', 'verify-payload-tampered',
  'verify-execute-tampered', 'verify-extra-field', 'external-destination',
  'rate-limit', 'ref-reused-different', 'persist-claim', 'ack-claim',
  'deduped-claim', 'applied-claim', 'execute-claim', 'overwrite-claim',
  'delete-claim', 'credential-key', 'claim-closed', 'expected-353',
  'ledger-additive'];
export function validateReceiptDispatchRegistrationIdempotency(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.limits.attemptCap !== 28 || d.limits.keyMin !== 8 || d.limits.keyMax !== 128
    || d.limits.retentionDefaultHours !== 168 || d.limits.retentionMaxHours !== 720
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.idempotencyFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.idempotencyFingerprint === s.optimisticFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialIdempotencyKey !== partial
      || s.deduped !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['replay-all-completed', 'replay-one', 'in-flight-one',
    'failed-retry-one', 'expired-replay-new', 'retention-boundary-age',
    'retention-max', 'batch-duplicate-replay', 'commander-writer',
    'key-max-length', 'key-min-length', 'output-fields-subset',
    'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.idempotency;
  if (!c || c.attemptCount !== 14 || c.newCount !== 14 || c.replayCount !== 0
    || c.inFlightCount !== 0 || c.conflictCount !== 0 || c.wouldExecute !== 14
    || c.attemptCap !== 28 || c.retentionHours !== 168
    || c.keyScope !== 'writerSeat+operation+slipNo'
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('idem-state');
  if (sc['replay-all-completed']?.idempotency?.replayCount !== 14
    || sc['replay-all-completed']?.idempotency?.newCount !== 0
    || sc['replay-all-completed']?.idempotency?.wouldExecute !== 0) errs.push('idem-replay-all');
  if (sc['replay-one']?.idempotency?.replayCount !== 1
    || sc['replay-one']?.idempotency?.newCount !== 13) errs.push('idem-replay-one');
  if (sc['in-flight-one']?.idempotency?.inFlightCount !== 1
    || sc['in-flight-one']?.idempotency?.newCount !== 13) errs.push('idem-in-flight');
  if (sc['failed-retry-one']?.idempotency?.failedRetryCount !== 1
    || sc['failed-retry-one']?.idempotency?.newCount !== 14) errs.push('idem-failed-retry');
  if (sc['expired-replay-new']?.idempotency?.expiredCount !== 1
    || sc['expired-replay-new']?.idempotency?.replayCount !== 0
    || sc['expired-replay-new']?.idempotency?.newCount !== 14) errs.push('idem-expired');
  if (sc['retention-boundary-age']?.idempotency?.replayCount !== 1) errs.push('idem-retention-boundary');
  if (sc['batch-duplicate-replay']?.idempotency?.attemptCount !== 15
    || sc['batch-duplicate-replay']?.idempotency?.replayCount !== 1
    || sc['batch-duplicate-replay']?.idempotency?.newCount !== 14) errs.push('idem-batch-dup');
  if (sc['all-completed-masked']?.idempotency?.attemptCount !== 0) errs.push('idem-terminal');
  if (sc['frontier-completed-masked']?.idempotency?.attemptCount !== 12) errs.push('idem-frontier');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.deduped !== 0
    || d.trueState.applied !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.idempotency;
  return `# 备份回执派单登记幂等键前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,尝试${c?.attemptCount}新${c?.newCount}重放${c?.replayCount}仍deduped=false未真去重,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。幂等键齐≠已去重≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--apply', '--dedup', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no apply/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationIdempotency();
  const errs = validateReceiptDispatchRegistrationIdempotency(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-idempotency-key-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-idempotency-key-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.idempotency;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, idempotency: c, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
