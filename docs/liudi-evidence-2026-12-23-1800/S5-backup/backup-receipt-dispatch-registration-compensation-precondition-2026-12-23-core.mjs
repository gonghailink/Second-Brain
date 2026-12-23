// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记补偿事务前置包(回执链14单登记补偿面:正向失败后已完成可补偿步逆序补偿/枢纽步已完成不回滚只正向重试/补偿幂等重复请求无操作/补偿失败重试上限转人工/补偿先于正向到达留墓碑挡后到正向/在途未知结果冻结补偿/未开始与失败步不补偿/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真补偿不真写)｜输入=真调用receiptDispatchRegistrationCancellationGate取上游状态,本地呈递步集补偿实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真补偿、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:取消传播只判信号传播与清理宽限,超时只判预算,舱壁只判并发隔离——14单登记补偿事务面此前无一处实算(正向中途失败已完成步怎样退/补偿顺序正序还是逆序/枢纽步过后还能不能回滚/补偿重复执行会不会二次退/补偿本身失败重试几次转人工/补偿请求比正向先到怎么办/在途步结果未知时能不能先退前面的/未开始步要不要补偿/补偿冒充原子回滚宣称);同名件施工前文件0、开关账「备份回执派单登记补偿」命中0(ERP补偿判ERP单,不混)。本包真调用上游取消闸取状态,本地补偿实算,不复制取消/超时/舱壁/熔断/重试/限流/幂等/查询/登记判定、不改上游本体。
// 诚实口径:补偿齐≠已补偿≠已回滚≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);呈递步集是提案,不证明真通道已有补偿器,补偿判定不证明下游真已退回;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cancellationSpecs as upstreamCancellationSpecs,
  receiptDispatchRegistrationCancellationGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS, poolOf }
  from './backup-receipt-dispatch-registration-cancellation-propagation-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS, poolOf };
export const MODES = ['plan', 'verify'];
export const STEP_CAP = 56, SLIP_CAP = 14, RATE_LIMIT = 10;
export const MAX_ATTEMPTS = 3, ATTEMPTS_MIN = 1, ATTEMPTS_MAX = 10;
export const PHASES = ['compensable', 'pivot', 'retryable'];
export const FORWARD_STATES = ['completed', 'failed', 'not-started', 'in-flight'];
export const OUTCOMES = ['ok', 'fail'];
export const COMPENSATION_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'cancellationFingerprint', 'compensationFingerprint'];
export const OUTPUT_FIELDS = ['stepCount', 'compensatedCount', 'retryPendingCount',
  'escalatedCount', 'uncertainCount', 'tombstoneCount', 'skippedCount',
  'duplicateNoopCount', 'forwardRetryCount', 'pivotPassed', 'checksum'];
export const COMPENSATION_GATES = [
  '补偿席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '逆序补偿:正向失败触发后只补偿已完成可补偿步,严格逆完成序,正序补偿宣称整拒',
  '枢纽点不回滚:枢纽步已完成即过点不回头,枢纽前步不补偿,枢纽后失败只正向重试,补偿枢纽宣称整拒',
  '阶段序钉版:可补偿步在枢纽前、可重试步在枢纽后,枢纽至多一个,阶段倒置整拒',
  '补偿幂等:同一步重复补偿请求无操作具名计数,非幂等补偿宣称整拒,补偿不二次退',
  '补偿失败有界:补偿失败重试上限3次,耗尽转人工具名升级,不静默跳过失败补偿,跳过宣称整拒',
  '墓碑挡后到正向:补偿先于正向到达的未开始步留墓碑,后到正向被挡,不无墓碑丢弃',
  '在途未知冻结:在途步结果未知时冻结全部补偿先对账,不猜测已完成或已失败先退',
  '未开始与失败步不补偿:失败步按原子无效果不补偿、未开始步无效果不补偿,补偿未执行宣称整拒',
  '输出白名单11字段不带步本体,缺单标partialCompensation,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已补偿已回滚原子宣称整拒'];
export function evaluateCompensation(steps, policy = {}) {
  const maxAttempts = policy.maxAttempts ?? MAX_ATTEMPTS;
  const list = steps ?? [];
  const pivot = list.find(s => s.phase === 'pivot');
  const pivotPassed = !!pivot && pivot.forwardState === 'completed';
  const trigger = policy.trigger === true
    || list.some(s => s.forwardState === 'failed');
  let compensatedCount = 0, retryPendingCount = 0, escalatedCount = 0;
  let uncertainCount = 0, tombstoneCount = 0, skippedCount = 0;
  let duplicateNoopCount = 0, forwardRetryCount = 0;
  const compensationOrder = [];
  for (const s of list)
    if (s.forwardState === 'not-started' && s.compensateRequested === true)
      tombstoneCount++;
  if (pivotPassed) {
    for (const s of list) {
      if (s.phase === 'compensable' && s.forwardState === 'completed')
        skippedCount++;
      else if (s.phase === 'retryable' && s.forwardState === 'failed') {
        if ((s.attempts ?? 0) >= maxAttempts) escalatedCount++;
        else forwardRetryCount++;
      } else if (s.forwardState === 'in-flight') uncertainCount++;
    }
  } else if (!trigger) {
    for (const s of list)
      if (s.forwardState === 'in-flight') uncertainCount++;
  } else if (list.some(s => s.forwardState === 'in-flight')) {
    uncertainCount = list.filter(s => s.forwardState === 'in-flight').length;
    skippedCount = list.filter(s => s.phase === 'compensable'
      && s.forwardState === 'completed').length;
  } else {
    for (const s of list)
      if (s.forwardState === 'failed'
        || (s.forwardState === 'not-started' && s.compensateRequested !== true))
        skippedCount++;
    const eligible = list.filter(s => s.phase === 'compensable'
      && s.forwardState === 'completed').reverse();
    for (const s of eligible) {
      if ((s.compensateOutcome ?? 'ok') === 'fail') {
        if ((s.attempts ?? 0) >= maxAttempts) escalatedCount++;
        else retryPendingCount++;
      } else {
        compensatedCount++;
        compensationOrder.push(s.slipNo);
        duplicateNoopCount += Math.max(0, (s.compensateCount ?? 1) - 1);
      }
    }
  }
  return { stepCount: list.length, compensatedCount, retryPendingCount,
    escalatedCount, uncertainCount, tombstoneCount, skippedCount,
    duplicateNoopCount, forwardRetryCount, pivotPassed, trigger,
    compensationOrder };
}
let _specs = null;
export function compensationSpecs() { if (_specs) return _specs;
  _specs = upstreamCancellationSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      cancellationFingerprint: s.cancellationFingerprint };
    spec.compensationFingerprint = sha('compensation:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationCompensationGate(input = {}) {
  const invalid = [];
  const specs = compensationSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.compensation ?? {};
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
  const policy = { maxAttempts: x.maxAttempts ?? MAX_ATTEMPTS,
    trigger: x.trigger === true };
  if (!Number.isInteger(policy.maxAttempts) || policy.maxAttempts < ATTEMPTS_MIN
    || policy.maxAttempts > ATTEMPTS_MAX)
    invalid.push('max-attempts-invalid:' + policy.maxAttempts);
  const defaultSteps = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map(n => ({ slipNo: n, operation: 'import', writerSeat: REGISTRAR,
      phase: 'compensable', forwardState: 'completed',
      compensateOutcome: 'ok', attempts: 0, compensateCount: 1 }));
  const steps = Array.isArray(x.steps) ? x.steps : defaultSteps;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.compensationRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('compensation-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('compensation-seat-not-registrar:' + x.seat);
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
  if (x.forwardOrderClaim === true) invalid.push('forward-order-forbidden');
  if (x.compensatePivotClaim === true) invalid.push('compensate-pivot-forbidden');
  if (x.nonIdempotentClaim === true) invalid.push('non-idempotent-forbidden');
  if (x.skipFailedCompensationClaim === true) invalid.push('skip-failed-compensation-forbidden');
  if (x.noTombstoneClaim === true) invalid.push('no-tombstone-forbidden');
  if (x.guessInflightClaim === true) invalid.push('guess-inflight-forbidden');
  if (x.compensateUnexecutedClaim === true) invalid.push('compensate-unexecuted-forbidden');
  if (x.atomicClaim === true) invalid.push('atomic-claim-forbidden');
  if (x.instantRollbackClaim === true) invalid.push('instant-rollback-forbidden');
  if (x.unboundedRetryClaim === true) invalid.push('unbounded-retry-forbidden');
  if (!Array.isArray(steps)) invalid.push('steps-invalid');
  if (Array.isArray(steps) && steps.length > STEP_CAP) invalid.push('steps-over-cap');
  if (Array.isArray(steps) && steps.length === 0 && x.steps !== undefined)
    invalid.push('steps-empty');
  let pivotCount = 0, lastRank = 0;
  (Array.isArray(steps) ? steps : []).forEach(s => {
    const n = s?.slipNo;
    if (!byNo[n]) { invalid.push('step-slip-unknown:' + n); return; }
    const writer = s.writerSeat ?? REGISTRAR;
    if (!WRITE_SEATS.includes(writer)) invalid.push('writer-seat-denied:' + writer + ':' + n);
    if (!OPERATIONS.includes(s.operation)) invalid.push('operation-unknown:' + s.operation + ':' + n);
    if (!PHASES.includes(s.phase)) invalid.push('phase-unknown:' + s.phase + ':' + n);
    else {
      const rank = PHASES.indexOf(s.phase);
      if (rank < lastRank) invalid.push('phase-order-violation:' + n);
      lastRank = Math.max(lastRank, rank);
      if (s.phase === 'pivot') pivotCount++;
    }
    if (!FORWARD_STATES.includes(s.forwardState))
      invalid.push('forward-state-unknown:' + s.forwardState + ':' + n);
    if (s.compensateOutcome !== undefined && !OUTCOMES.includes(s.compensateOutcome))
      invalid.push('outcome-unknown:' + s.compensateOutcome + ':' + n);
    if (s.attempts !== undefined
      && (!Number.isInteger(s.attempts) || s.attempts < 0 || s.attempts > 10))
      invalid.push('attempts-invalid:' + n);
    if (s.compensateCount !== undefined
      && (!Number.isInteger(s.compensateCount) || s.compensateCount < 1
        || s.compensateCount > 10))
      invalid.push('compensate-count-invalid:' + n);
    if (s.compensateRequested !== undefined
      && typeof s.compensateRequested !== 'boolean')
      invalid.push('compensate-requested-invalid:' + n);
    for (const f of ['antiDupeCode', 'letterRef', 'evidence', 'payload', 'stepBody'])
      if (f in (s ?? {})) invalid.push('step-field-not-whitelisted:' + f + ':' + n);
  });
  if (pivotCount > 1) invalid.push('pivot-duplicate:' + pivotCount);
  const clean = (Array.isArray(steps) ? steps : []).filter(s =>
    byNo[s?.slipNo] && OPERATIONS.includes(s.operation)
    && PHASES.includes(s.phase) && FORWARD_STATES.includes(s.forwardState));
  const evaluated = evaluateCompensation(clean,
    { maxAttempts: Number.isInteger(policy.maxAttempts)
        && policy.maxAttempts >= 1 ? policy.maxAttempts : MAX_ATTEMPTS,
      trigger: policy.trigger });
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
  if (x.closedClaim === true || x.compensatedClaim === true
    || x.rolledBackClaim === true || x.appliedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true
    || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doCompensate === true) invalid.push('execute-forbidden');
  const cancellation = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, cancellationRef: 'cx-cp-' + (x.compensationRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') cancellation.slips = x.slips;
  const up = receiptDispatchRegistrationCancellationGate(
    { cancellation, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialCompensation = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialCompensation = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialCompensation) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.steps) && x.steps.length)
    invalid.push('summary-with-steps');
  const queuedNight = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedCompensation) invalid.push('presented-compensation-required');
  if (x.presentedCompensation) {
    const p = x.presentedCompensation, mismatched = [];
    const expect = { reverseOrder: true, idempotent: true, pivotBlocks: true,
      maxAttempts: MAX_ATTEMPTS, executeQuota: 0, tombstone: true };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.reverseOrder === false) invalid.push('presented-order');
    if (p.idempotent === false) invalid.push('presented-idempotent');
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    policy.maxAttempts, policy.trigger,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    steps.map(s => `${s.slipNo}:${s.operation}:${s.phase}:${s.forwardState}:${s.compensateOutcome ?? 'ok'}:${s.attempts ?? 0}:${s.compensateCount ?? 1}:${s.compensateRequested === true}`).join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenCompensation ?? {};
  if (x.compensationRef && seenRefs[x.compensationRef]) {
    if (seenRefs[x.compensationRef] === sig) duplicates = 1;
    else invalid.push('compensation-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queuedNight;
  const checksum = sha(JSON.stringify([evaluated.compensatedCount,
    evaluated.escalatedCount, evaluated.tombstoneCount,
    evaluated.compensationOrder.join(',')])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialCompensation: active ? partialCompensation : false,
    compensation: active ? { stepCount: evaluated.stepCount,
      compensatedCount: evaluated.compensatedCount,
      retryPendingCount: evaluated.retryPendingCount,
      escalatedCount: evaluated.escalatedCount,
      uncertainCount: evaluated.uncertainCount,
      tombstoneCount: evaluated.tombstoneCount,
      skippedCount: evaluated.skippedCount,
      duplicateNoopCount: evaluated.duplicateNoopCount,
      forwardRetryCount: evaluated.forwardRetryCount,
      pivotPassed: evaluated.pivotPassed,
      compensationOrder: evaluated.compensationOrder,
      maxAttempts: policy.maxAttempts, checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued: queuedNight,
    compensated: false, rolledBack: false, applied: false, persisted: false,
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
const KEYS = () => compensationSpecs().map(s => s.nodeKey);
const ALL = () => compensationSpecs().map(s => s.slipNo);
const CANON = { reverseOrder: true, idempotent: true, pivotBlocks: true,
  maxAttempts: 3, executeQuota: 0, tombstone: true };
const K = (all, i, extra = {}) => ({ slipNo: all[i % all.length],
  operation: 'import', writerSeat: REGISTRAR, phase: 'compensable',
  forwardState: 'completed', compensateOutcome: 'ok', attempts: 0,
  compensateCount: 1, ...extra });
const seq = (all, n, extra = {}) => Array.from({ length: n },
  (_, i) => K(all, i, typeof extra === 'function' ? extra(i) : extra));
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-comp',
    compensationRef: 'cp1', viewLevel: 'masked', audience: 'liudi-s1',
    saltRef: SALT_REF, slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { compensation: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationCompensationGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialCompensation: r.partialCompensation,
      compensation: r.compensation, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary, duplicates: r.duplicates,
      queued: r.queued, compensated: r.compensated, applied: r.applied,
      closed: r.closed, invalid: r.invalid }; };
  const all = ALL(), first = all[0];
  const pivotSteps = (pivotState, retryExtra = {}) => [
    ...seq(all, 5),
    K(all, 5, { phase: 'pivot', forwardState: pivotState }),
    ...Array.from({ length: 8 }, (_, i) =>
      K(all, 6 + i, { phase: 'retryable', ...retryExtra }))];
  const list = [
    S('full-registered-masked', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: all.slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('failure-last-reverse', C({ steps: seq(all, 14,
      i => i === 13 ? { forwardState: 'failed' } : {}) })),
    S('failure-mid', C({ steps: seq(all, 14, i =>
      i < 7 ? {} : i === 7 ? { forwardState: 'failed' }
        : { forwardState: 'not-started' }) })),
    S('no-failure-no-compensate', C({ steps: seq(all, 14) })),
    S('explicit-trigger', C({ trigger: true, steps: seq(all, 14) })),
    S('pivot-passed-blocks', C({ steps: pivotSteps('completed',
      { forwardState: 'failed', attempts: 1 }) })),
    S('pivot-failed-compensates', C({ steps: pivotSteps('failed',
      { forwardState: 'not-started' }) })),
    S('retryable-escalated', C({ steps: pivotSteps('completed',
      { forwardState: 'failed', attempts: 3 }) })),
    S('compensation-fail-retry', C({ steps: seq(all, 14, i =>
      i === 0 ? { compensateOutcome: 'fail', attempts: 1 }
        : i === 13 ? { forwardState: 'failed' } : {}) })),
    S('compensation-fail-escalated', C({ steps: seq(all, 14, i =>
      i === 0 ? { compensateOutcome: 'fail', attempts: 3 }
        : i === 13 ? { forwardState: 'failed' } : {}) })),
    S('compensation-duplicate-noop', C({ steps: seq(all, 14, i =>
      i === 13 ? { forwardState: 'failed' } : { compensateCount: 2 }) })),
    S('tombstone-before-forward', C({ steps: seq(all, 14,
      { forwardState: 'not-started', compensateRequested: true }) })),
    S('inflight-freezes', C({ steps: seq(all, 14, i =>
      i === 13 ? { forwardState: 'failed' }
        : i === 12 ? { forwardState: 'in-flight' } : {}) })),
    S('max-attempts-override', C({ maxAttempts: 1, steps: seq(all, 14, i =>
      i === 0 ? { compensateOutcome: 'fail', attempts: 1 }
        : i === 13 ? { forwardState: 'failed' } : {}) })),
    S('commander-writer', C({ steps: seq(all, 14, { writerSeat: 'commander' }) })),
    S('output-fields-subset', C({ outputFields: ['compensatedCount', 'checksum'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedCompensation: { ...CANON } })),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
  ];
  const seen = {};
  const probe = C();
  const sigProbe = JSON.stringify([probe.compensation.seat, 'plan',
    probe.compensation.viewLevel, probe.compensation.audience,
    probe.compensation.purpose, probe.compensation.saltRef, 3, false,
    [...all].sort().join(','),
    all.map(n => `${n}:import:compensable:completed:ok:0:1:false`).join(','),
    OUTPUT_FIELDS.join(',')]);
  seen[probe.compensation.compensationRef] = sigProbe;
  list.push(S('duplicate-idempotent', { ...C(), seenCompensation: seen }));
  const B = (name, extra, registrations, completed) =>
    list.push(S(name, C(extra, registrations, completed)));
  B('upstream-invalid', {}, [{ registerRef: 'x' }]);
  B('compensation-seat-wrong', { seat: 'liudi-s1' });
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
  B('ref-missing', { compensationRef: undefined });
  B('saltref-missing', { saltRef: undefined });
  B('saltref-unknown', { saltRef: 'saltref:unknown' });
  B('forward-order-claim', { forwardOrderClaim: true });
  B('compensate-pivot-claim', { compensatePivotClaim: true });
  B('non-idempotent-claim', { nonIdempotentClaim: true });
  B('skip-failed-claim', { skipFailedCompensationClaim: true });
  B('no-tombstone-claim', { noTombstoneClaim: true });
  B('guess-inflight-claim', { guessInflightClaim: true });
  B('compensate-unexecuted-claim', { compensateUnexecutedClaim: true });
  B('atomic-claim', { atomicClaim: true });
  B('instant-rollback-claim', { instantRollbackClaim: true });
  B('unbounded-retry-claim', { unboundedRetryClaim: true });
  B('max-attempts-zero', { maxAttempts: 0 });
  B('max-attempts-over', { maxAttempts: 99 });
  B('max-attempts-fraction', { maxAttempts: 2.5 });
  B('phase-unknown', { steps: [K(all, 0, { phase: 'magic' })] });
  B('phase-order-retryable-first', { steps: [
    K(all, 0, { phase: 'retryable' }), K(all, 1)] });
  B('phase-order-after-pivot', { steps: [
    K(all, 0, { phase: 'pivot' }), K(all, 1)] });
  B('pivot-duplicate', { steps: [
    K(all, 0, { phase: 'pivot' }), K(all, 1, { phase: 'pivot' })] });
  B('forward-state-unknown', { steps: [K(all, 0, { forwardState: 'zombie' })] });
  B('outcome-unknown', { steps: [K(all, 0, { compensateOutcome: 'maybe' })] });
  B('attempts-negative', { steps: [K(all, 0, { attempts: -1 })] });
  B('attempts-over', { steps: [K(all, 0, { attempts: 99 })] });
  B('attempts-fraction', { steps: [K(all, 0, { attempts: 1.5 })] });
  B('compensate-count-zero', { steps: [K(all, 0, { compensateCount: 0 })] });
  B('compensate-count-over', { steps: [K(all, 0, { compensateCount: 99 })] });
  B('compensate-requested-invalid', { steps: [K(all, 0, { compensateRequested: 'yes' })] });
  B('operation-unknown', { steps: [K(all, 0, { operation: 'nuke' })] });
  B('step-slip-unknown', { steps: [{ ...K(all, 0), slipNo: 'NOPE-99' }] });
  B('steps-empty', { steps: [] });
  B('steps-over-cap', { steps: seq(all, 57) });
  B('writer-james', { steps: [K(all, 0, { writerSeat: 'james' })] });
  B('writer-peer', { steps: [K(all, 0, { writerSeat: 'liudi-s2' })] });
  B('writer-public', { steps: [K(all, 0, { writerSeat: 'public' })] });
  B('writer-unknown', { steps: [K(all, 0, { writerSeat: 'ghost' })] });
  B('step-field-antidupe', { steps: [K(all, 0, { antiDupeCode: 'x' })] });
  B('step-field-letterref', { steps: [K(all, 0, { letterRef: 'x' })] });
  B('step-field-evidence', { steps: [K(all, 0, { evidence: 'x' })] });
  B('step-field-payload', { steps: [K(all, 0, { payload: {} })] });
  B('step-field-body', { steps: [K(all, 0, { stepBody: {} })] });
  B('output-field-antidupe', { outputFields: ['antiDupeCode'] });
  B('output-field-letterref', { outputFields: ['letterRef'] });
  B('output-field-evidence', { outputFields: ['evidence'] });
  B('output-field-steps', { outputFields: ['steps'] });
  B('summary-with-slips', { viewLevel: 'summary', audience: 'james', slips: all });
  B('summary-with-steps', { viewLevel: 'summary', audience: 'james',
    steps: [K(all, 0)] });
  B('slips-empty', { slips: [] });
  B('slips-over-cap', { slips: [...all, first] });
  B('slip-unknown', { slips: [...all.slice(0, 13), 'NOPE-99'] });
  B('slip-duplicate', { slips: [...all.slice(0, 13), all[0]] });
  B('verify-presented-missing', { mode: 'verify' });
  B('verify-order-tampered', { mode: 'verify',
    presentedCompensation: { ...CANON, reverseOrder: false } });
  B('verify-idempotent-tampered', { mode: 'verify',
    presentedCompensation: { ...CANON, idempotent: false } });
  B('verify-pivot-tampered', { mode: 'verify',
    presentedCompensation: { ...CANON, pivotBlocks: false } });
  B('verify-attempts-tampered', { mode: 'verify',
    presentedCompensation: { ...CANON, maxAttempts: 99 } });
  B('verify-execute-tampered', { mode: 'verify',
    presentedCompensation: { ...CANON, executeQuota: 1 } });
  B('verify-extra-field', { mode: 'verify',
    presentedCompensation: { ...CANON, bonus: 1 } });
  B('external-destination', { destination: 'https://example.invalid' });
  B('rate-limit', { rateCount: 11 });
  list.push(S('ref-reused-different',
    { ...C({ purpose: 'other-purpose' }), seenCompensation: seen }));
  B('persist-claim', { persistClaim: true });
  B('ack-claim', { ackClaim: true });
  B('compensated-claim', { compensatedClaim: true });
  B('rolled-back-claim', { rolledBackClaim: true });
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
export async function buildReceiptDispatchRegistrationCompensation() {
  const specs = compensationSpecs();
  const totalFingerprint = sha(specs.map(s => s.compensationFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-compensation-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: COMPENSATION_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    phases: PHASES, forwardStates: FORWARD_STATES, outcomes: OUTCOMES,
    saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, stepCap: STEP_CAP,
      maxAttempts: MAX_ATTEMPTS },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: COMPENSATION_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, compensated: 0, rolledBack: 0, applied: 0,
      persisted: 0, dispatched: 0, receipts: 0, counted: 0, accepted: false,
      closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      compensated: false, rolledBack: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'compensation-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'forward-order-claim',
  'compensate-pivot-claim', 'non-idempotent-claim', 'skip-failed-claim',
  'no-tombstone-claim', 'guess-inflight-claim', 'compensate-unexecuted-claim',
  'atomic-claim', 'instant-rollback-claim', 'unbounded-retry-claim',
  'max-attempts-zero', 'max-attempts-over', 'max-attempts-fraction',
  'phase-unknown', 'phase-order-retryable-first', 'phase-order-after-pivot',
  'pivot-duplicate', 'forward-state-unknown', 'outcome-unknown',
  'attempts-negative', 'attempts-over', 'attempts-fraction',
  'compensate-count-zero', 'compensate-count-over',
  'compensate-requested-invalid', 'operation-unknown', 'step-slip-unknown',
  'steps-empty', 'steps-over-cap', 'writer-james', 'writer-peer',
  'writer-public', 'writer-unknown', 'step-field-antidupe',
  'step-field-letterref', 'step-field-evidence', 'step-field-payload',
  'step-field-body', 'output-field-antidupe', 'output-field-letterref',
  'output-field-evidence', 'output-field-steps', 'summary-with-slips',
  'summary-with-steps', 'slips-empty', 'slips-over-cap', 'slip-unknown',
  'slip-duplicate', 'verify-presented-missing', 'verify-order-tampered',
  'verify-idempotent-tampered', 'verify-pivot-tampered',
  'verify-attempts-tampered', 'verify-execute-tampered', 'verify-extra-field',
  'external-destination', 'rate-limit', 'ref-reused-different',
  'persist-claim', 'ack-claim', 'compensated-claim', 'rolled-back-claim',
  'applied-claim', 'execute-claim', 'overwrite-claim', 'delete-claim',
  'credential-key', 'claim-closed', 'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationCompensation(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.limits.stepCap !== 56 || d.limits.maxAttempts !== 3
    || JSON.stringify(d.phases) !== JSON.stringify(PHASES)
    || JSON.stringify(d.forwardStates) !== JSON.stringify(FORWARD_STATES)
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.compensationFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.compensationFingerprint === s.cancellationFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialCompensation !== partial
      || s.compensated !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['failure-last-reverse', 'failure-mid',
    'no-failure-no-compensate', 'explicit-trigger', 'pivot-passed-blocks',
    'pivot-failed-compensates', 'retryable-escalated',
    'compensation-fail-retry', 'compensation-fail-escalated',
    'compensation-duplicate-noop', 'tombstone-before-forward',
    'inflight-freezes', 'max-attempts-override', 'commander-writer',
    'output-fields-subset', 'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.compensation;
  if (!c || c.stepCount !== 14 || c.compensatedCount !== 0
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('compensation-state');
  const rev = sc['failure-last-reverse']?.compensation;
  if (!rev || rev.compensatedCount !== 13 || rev.skippedCount !== 1
    || rev.compensationOrder.length !== 13
    || rev.compensationOrder[0] !== d.specs[12].slipNo
    || rev.compensationOrder[12] !== d.specs[0].slipNo) errs.push('compensation-reverse');
  const mid = sc['failure-mid']?.compensation;
  if (!mid || mid.compensatedCount !== 7 || mid.skippedCount !== 7)
    errs.push('compensation-mid');
  if (sc['no-failure-no-compensate']?.compensation?.compensatedCount !== 0
    || sc['explicit-trigger']?.compensation?.compensatedCount !== 14)
    errs.push('compensation-trigger');
  const pv = sc['pivot-passed-blocks']?.compensation;
  if (!pv || pv.pivotPassed !== true || pv.compensatedCount !== 0
    || pv.forwardRetryCount !== 8 || pv.skippedCount !== 5)
    errs.push('compensation-pivot');
  const pf = sc['pivot-failed-compensates']?.compensation;
  if (!pf || pf.pivotPassed !== false || pf.compensatedCount !== 5
    || pf.skippedCount !== 9) errs.push('compensation-pivot-failed');
  if (sc['retryable-escalated']?.compensation?.escalatedCount !== 8
    || sc['retryable-escalated']?.compensation?.forwardRetryCount !== 0)
    errs.push('compensation-retryable-escalated');
  if (sc['compensation-fail-retry']?.compensation?.retryPendingCount !== 1
    || sc['compensation-fail-retry']?.compensation?.compensatedCount !== 12
    || sc['compensation-fail-escalated']?.compensation?.escalatedCount !== 1
    || sc['max-attempts-override']?.compensation?.escalatedCount !== 1)
    errs.push('compensation-fail');
  if (sc['compensation-duplicate-noop']?.compensation?.duplicateNoopCount !== 13
    || sc['compensation-duplicate-noop']?.compensation?.compensatedCount !== 13)
    errs.push('compensation-idempotent');
  if (sc['tombstone-before-forward']?.compensation?.tombstoneCount !== 14
    || sc['tombstone-before-forward']?.compensation?.compensatedCount !== 0
    || sc['tombstone-before-forward']?.compensation?.skippedCount !== 0)
    errs.push('compensation-tombstone');
  const inf = sc['inflight-freezes']?.compensation;
  if (!inf || inf.uncertainCount !== 1 || inf.compensatedCount !== 0
    || inf.skippedCount !== 12) errs.push('compensation-inflight');
  if (sc['all-completed-masked']?.compensation?.stepCount !== 0) errs.push('compensation-terminal');
  if (sc['frontier-completed-masked']?.compensation?.stepCount !== 12) errs.push('compensation-frontier');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.compensated !== 0
    || d.trueState.applied !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.compensation;
  return `# 备份回执派单登记补偿事务前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,步${c?.stepCount}补偿${c?.compensatedCount}仍compensated=false未真补偿,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。补偿齐≠已补偿≠已回滚≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--compensate', '--rollback', '--apply', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no compensate/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationCompensation();
  const errs = validateReceiptDispatchRegistrationCompensation(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-compensation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-compensation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.compensation;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, compensation: c, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
