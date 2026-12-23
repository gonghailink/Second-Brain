// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记死信队列前置包(回执链14单登记死信面:接收次数达上限入死信/不可重试失败直入死信不空转重试/毒消息具名隔离/保留期过期具名丢弃不静默/死信重投须指挥官批准且次数有界/重复消息按messageId去重/死信积压达阈值告警/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真入队不真写)｜输入=真调用receiptDispatchRegistrationCompensationGate取上游状态,本地呈递消息集死信实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真入死信、不真重投、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:补偿只判逆序退步与枢纽,取消只判传播,重试只判隔多久再试——14单登记死信队列面此前无一处实算(失败消息重试几次进死信/不可重试失败还空转重试吗/毒消息反复投递拖垮消费者怎么办/死信保留多久过期怎样丢/死信能不能自动重投回主队列/重投几次还失败怎么办/重复投递同一消息会不会双入死信/死信积压多少要告警/死信冒充已处理宣称);同名件施工前文件0、开关账「备份回执派单登记死信」命中0(ERP死信判ERP单,不混)。本包真调用上游补偿闸取状态,本地死信实算,不复制补偿/取消/超时/舱壁/熔断/重试/限流/幂等/查询/登记判定、不改上游本体。
// 诚实口径:死信齐≠已入死信≠已重投≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);呈递消息集是提案,不证明真通道已有死信队列,死信判定不证明下游真已隔离;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compensationSpecs as upstreamCompensationSpecs,
  receiptDispatchRegistrationCompensationGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS, poolOf }
  from './backup-receipt-dispatch-registration-compensation-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS, poolOf };
export const MODES = ['plan', 'verify'];
export const MESSAGE_CAP = 56, SLIP_CAP = 14, RATE_LIMIT = 10;
export const MAX_RECEIVE = 5, RECEIVE_MIN = 1, RECEIVE_MAX = 10;
export const RETENTION_DAYS = 14, RETENTION_MIN = 1, RETENTION_MAX = 30;
export const REDRIVE_CAP = 3, ALARM_THRESHOLD = 5;
export const FAILURE_CLASSES = ['retryable', 'non-retryable', 'poison'];
export const DEAD_LETTER_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'compensationFingerprint', 'deadLetterFingerprint'];
export const OUTPUT_FIELDS = ['messageCount', 'deadLetteredCount', 'retryingCount',
  'immediateDeadCount', 'poisonCount', 'expiredCount', 'redriveReadyCount',
  'redriveExhaustedCount', 'duplicateCount', 'alarmRaised', 'checksum'];
export const DEAD_LETTER_GATES = [
  '死信席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '接收上限入死信:可重试消息接收次数达上限5入死信不再投递,无限重试宣称整拒',
  '不可重试直入:不可重试失败首次即入死信不空转重试,重试不可重试宣称整拒',
  '毒消息隔离:毒消息达上限入死信具名计数,不反复投递拖垮消费者,毒消息继续投递宣称整拒',
  '保留期过期具名:死信保留14天,超期具名过期计数不静默丢弃,静默丢弃与无限保留宣称整拒',
  '重投须批准有界:死信重投只认指挥官批准,自动重投宣称整拒,重投上限3次耗尽具名不再重投',
  '重复消息去重:同messageId重复投递只计一次具名重复计数,不双入死信',
  '积压告警:死信数达阈值5告警具名,不告警积压宣称整拒,死信不冒充已处理',
  '未过期不丢弃:保留期内死信不提前丢弃,提前清理宣称整拒,过期丢弃须具名计数',
  '输出白名单11字段不带消息本体,缺单标partialDeadLetter,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已入死信已重投已处理宣称整拒'];
export function evaluateDeadLetter(messages, policy = {}) {
  const maxReceive = policy.maxReceive ?? MAX_RECEIVE;
  const retentionDays = policy.retentionDays ?? RETENTION_DAYS;
  const alarmThreshold = policy.alarmThreshold ?? ALARM_THRESHOLD;
  const list = messages ?? [];
  let deadLetteredCount = 0, retryingCount = 0, immediateDeadCount = 0;
  let poisonCount = 0, expiredCount = 0, redriveReadyCount = 0;
  let redriveExhaustedCount = 0, duplicateCount = 0;
  const deadLetterOrder = [];
  const seenIds = new Set();
  for (const m of list) {
    const id = m.messageId ?? m.slipNo;
    if (seenIds.has(id)) { duplicateCount++; continue; }
    seenIds.add(id);
    if ((m.ageDays ?? 0) > retentionDays) { expiredCount++; continue; }
    const dead = m.failureClass === 'non-retryable'
      || (m.receiveCount ?? 1) >= maxReceive;
    if (!dead) { retryingCount++; continue; }
    deadLetteredCount++;
    deadLetterOrder.push(m.slipNo);
    if (m.failureClass === 'non-retryable') immediateDeadCount++;
    if (m.failureClass === 'poison') poisonCount++;
    if (m.redriveRequested === true) {
      if ((m.redriveCount ?? 0) >= REDRIVE_CAP) redriveExhaustedCount++;
      else redriveReadyCount++;
    }
  }
  return { messageCount: list.length, deadLetteredCount, retryingCount,
    immediateDeadCount, poisonCount, expiredCount, redriveReadyCount,
    redriveExhaustedCount, duplicateCount,
    alarmRaised: deadLetteredCount >= alarmThreshold, deadLetterOrder };
}
let _specs = null;
export function deadLetterSpecs() { if (_specs) return _specs;
  _specs = upstreamCompensationSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      compensationFingerprint: s.compensationFingerprint };
    spec.deadLetterFingerprint = sha('dead-letter:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationDeadLetterGate(input = {}) {
  const invalid = [];
  const specs = deadLetterSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.deadLetter ?? {};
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
  const policy = { maxReceive: x.maxReceive ?? MAX_RECEIVE,
    retentionDays: x.retentionDays ?? RETENTION_DAYS,
    alarmThreshold: x.alarmThreshold ?? ALARM_THRESHOLD };
  if (!Number.isInteger(policy.maxReceive) || policy.maxReceive < RECEIVE_MIN
    || policy.maxReceive > RECEIVE_MAX)
    invalid.push('max-receive-invalid:' + policy.maxReceive);
  if (!Number.isInteger(policy.retentionDays) || policy.retentionDays < RETENTION_MIN
    || policy.retentionDays > RETENTION_MAX)
    invalid.push('retention-days-invalid:' + policy.retentionDays);
  if (!Number.isInteger(policy.alarmThreshold) || policy.alarmThreshold < 1
    || policy.alarmThreshold > 56)
    invalid.push('alarm-threshold-invalid:' + policy.alarmThreshold);
  const defaultMessages = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map(n => ({ slipNo: n, messageId: 'MSG-' + n, operation: 'import',
      writerSeat: REGISTRAR, failureClass: 'retryable', receiveCount: 1,
      ageDays: 0, redriveRequested: false, redriveCount: 0 }));
  const messages = Array.isArray(x.messages) ? x.messages : defaultMessages;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.deadLetterRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('dead-letter-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('dead-letter-seat-not-registrar:' + x.seat);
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
  if (x.unboundedRetryClaim === true) invalid.push('unbounded-retry-forbidden');
  if (x.retryNonRetryableClaim === true) invalid.push('retry-non-retryable-forbidden');
  if (x.poisonRedeliverClaim === true) invalid.push('poison-redeliver-forbidden');
  if (x.silentDropClaim === true) invalid.push('silent-drop-forbidden');
  if (x.unboundedRetentionClaim === true) invalid.push('unbounded-retention-forbidden');
  if (x.autoRedriveClaim === true) invalid.push('auto-redrive-forbidden');
  if (x.unboundedRedriveClaim === true) invalid.push('unbounded-redrive-forbidden');
  if (x.noAlarmClaim === true) invalid.push('no-alarm-forbidden');
  if (x.deadAsProcessedClaim === true) invalid.push('dead-as-processed-forbidden');
  if (x.earlyPurgeClaim === true) invalid.push('early-purge-forbidden');
  if (!Array.isArray(messages)) invalid.push('messages-invalid');
  if (Array.isArray(messages) && messages.length > MESSAGE_CAP) invalid.push('messages-over-cap');
  if (Array.isArray(messages) && messages.length === 0 && x.messages !== undefined)
    invalid.push('messages-empty');
  (Array.isArray(messages) ? messages : []).forEach(m => {
    const n = m?.slipNo;
    if (!byNo[n]) { invalid.push('message-slip-unknown:' + n); return; }
    const writer = m.writerSeat ?? REGISTRAR;
    if (!WRITE_SEATS.includes(writer)) invalid.push('writer-seat-denied:' + writer + ':' + n);
    if (!OPERATIONS.includes(m.operation)) invalid.push('operation-unknown:' + m.operation + ':' + n);
    if (!FAILURE_CLASSES.includes(m.failureClass))
      invalid.push('failure-class-unknown:' + m.failureClass + ':' + n);
    if (typeof m.messageId !== 'string' || m.messageId.length < 4)
      invalid.push('message-id-invalid:' + n);
    if (m.receiveCount !== undefined
      && (!Number.isInteger(m.receiveCount) || m.receiveCount < 0 || m.receiveCount > 20))
      invalid.push('receive-count-invalid:' + n);
    if (m.ageDays !== undefined
      && (!Number.isInteger(m.ageDays) || m.ageDays < 0 || m.ageDays > 365))
      invalid.push('age-days-invalid:' + n);
    if (m.redriveCount !== undefined
      && (!Number.isInteger(m.redriveCount) || m.redriveCount < 0 || m.redriveCount > 10))
      invalid.push('redrive-count-invalid:' + n);
    if (m.redriveRequested !== undefined && typeof m.redriveRequested !== 'boolean')
      invalid.push('redrive-requested-invalid:' + n);
    for (const f of ['antiDupeCode', 'letterRef', 'evidence', 'payload', 'messageBody'])
      if (f in (m ?? {})) invalid.push('message-field-not-whitelisted:' + f + ':' + n);
  });
  const clean = (Array.isArray(messages) ? messages : []).filter(m =>
    byNo[m?.slipNo] && OPERATIONS.includes(m.operation)
    && FAILURE_CLASSES.includes(m.failureClass)
    && typeof m.messageId === 'string');
  const evaluated = evaluateDeadLetter(clean,
    { maxReceive: Number.isInteger(policy.maxReceive) && policy.maxReceive >= 1
        ? policy.maxReceive : MAX_RECEIVE,
      retentionDays: Number.isInteger(policy.retentionDays) && policy.retentionDays >= 1
        ? policy.retentionDays : RETENTION_DAYS,
      alarmThreshold: Number.isInteger(policy.alarmThreshold) && policy.alarmThreshold >= 1
        ? policy.alarmThreshold : ALARM_THRESHOLD });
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
  if (x.closedClaim === true || x.deadLetteredClaim === true
    || x.redrivenClaim === true || x.processedClaim === true
    || x.appliedClaim === true || x.registeredClaim === true
    || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doDeadLetter === true) invalid.push('execute-forbidden');
  const compensation = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, compensationRef: 'cp-dl-' + (x.deadLetterRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') compensation.slips = x.slips;
  const up = receiptDispatchRegistrationCompensationGate(
    { compensation, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialDeadLetter = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialDeadLetter = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialDeadLetter) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.messages) && x.messages.length)
    invalid.push('summary-with-messages');
  const queuedNight = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedDeadLetter) invalid.push('presented-dead-letter-required');
  if (x.presentedDeadLetter) {
    const p = x.presentedDeadLetter, mismatched = [];
    const expect = { boundedReceive: true, redriveApproval: true,
      maxReceiveCount: MAX_RECEIVE, retentionDays: RETENTION_DAYS,
      executeQuota: 0, alarm: true };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.boundedReceive === false) invalid.push('presented-bounded-receive');
    if (p.redriveApproval === false) invalid.push('presented-redrive-approval');
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    policy.maxReceive, policy.retentionDays, policy.alarmThreshold,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    messages.map(m => `${m.slipNo}:${m.messageId}:${m.operation}:${m.failureClass}:${m.receiveCount ?? 1}:${m.ageDays ?? 0}:${m.redriveRequested === true}:${m.redriveCount ?? 0}`).join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenDeadLetter ?? {};
  if (x.deadLetterRef && seenRefs[x.deadLetterRef]) {
    if (seenRefs[x.deadLetterRef] === sig) duplicates = 1;
    else invalid.push('dead-letter-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queuedNight;
  const checksum = sha(JSON.stringify([evaluated.deadLetteredCount,
    evaluated.expiredCount, evaluated.redriveReadyCount,
    evaluated.deadLetterOrder.join(',')])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialDeadLetter: active ? partialDeadLetter : false,
    deadLetter: active ? { messageCount: evaluated.messageCount,
      deadLetteredCount: evaluated.deadLetteredCount,
      retryingCount: evaluated.retryingCount,
      immediateDeadCount: evaluated.immediateDeadCount,
      poisonCount: evaluated.poisonCount,
      expiredCount: evaluated.expiredCount,
      redriveReadyCount: evaluated.redriveReadyCount,
      redriveExhaustedCount: evaluated.redriveExhaustedCount,
      duplicateCount: evaluated.duplicateCount,
      alarmRaised: evaluated.alarmRaised,
      deadLetterOrder: evaluated.deadLetterOrder,
      maxReceive: policy.maxReceive, retentionDays: policy.retentionDays,
      checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued: queuedNight,
    deadLettered: false, redriven: false, applied: false, persisted: false,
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
const KEYS = () => deadLetterSpecs().map(s => s.nodeKey);
const ALL = () => deadLetterSpecs().map(s => s.slipNo);
const CANON = { boundedReceive: true, redriveApproval: true, maxReceiveCount: 5,
  retentionDays: 14, executeQuota: 0, alarm: true };
const K = (all, i, extra = {}) => ({ slipNo: all[i % all.length],
  messageId: 'MSG-' + all[i % all.length] + '-' + i, operation: 'import',
  writerSeat: REGISTRAR, failureClass: 'retryable', receiveCount: 1,
  ageDays: 0, redriveRequested: false, redriveCount: 0, ...extra });
const seq = (all, n, extra = {}) => Array.from({ length: n },
  (_, i) => K(all, i, typeof extra === 'function' ? extra(i) : extra));
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-dl',
    deadLetterRef: 'dl1', viewLevel: 'masked', audience: 'liudi-s1',
    saltRef: SALT_REF, slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { deadLetter: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationDeadLetterGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialDeadLetter: r.partialDeadLetter,
      deadLetter: r.deadLetter, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary, duplicates: r.duplicates,
      queued: r.queued, deadLettered: r.deadLettered, applied: r.applied,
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
    S('all-dead-at-cap', C({ messages: seq(all, 14, { receiveCount: 5 }) })),
    S('below-cap-retrying', C({ messages: seq(all, 14, { receiveCount: 4 }) })),
    S('non-retryable-immediate', C({ messages: seq(all, 14,
      { failureClass: 'non-retryable', receiveCount: 1 }) })),
    S('poison-isolated', C({ messages: seq(all, 14,
      { failureClass: 'poison', receiveCount: 5 }) })),
    S('expired-retention', C({ messages: seq(all, 14,
      { receiveCount: 5, ageDays: 15 }) })),
    S('retention-boundary', C({ messages: seq(all, 14,
      { receiveCount: 5, ageDays: 14 }) })),
    S('redrive-ready', C({ messages: seq(all, 14,
      { receiveCount: 5, redriveRequested: true, redriveCount: 0 }) })),
    S('redrive-exhausted', C({ messages: seq(all, 14,
      { receiveCount: 5, redriveRequested: true, redriveCount: 3 }) })),
    S('duplicate-message', C({ messages: [...seq(all, 14, { receiveCount: 5 }),
      K(all, 0, { messageId: 'MSG-' + all[0] + '-0', receiveCount: 5 })] })),
    S('mixed-classes', C({ messages: seq(all, 14, i =>
      i < 5 ? { receiveCount: 5 }
        : i < 10 ? { receiveCount: 2 }
        : i < 12 ? { failureClass: 'non-retryable' }
        : i === 12 ? { receiveCount: 5, ageDays: 20 }
        : { failureClass: 'poison', receiveCount: 6 }) })),
    S('max-receive-override', C({ maxReceive: 3,
      messages: seq(all, 14, { receiveCount: 3 }) })),
    S('retention-override', C({ retentionDays: 7,
      messages: seq(all, 14, { receiveCount: 5, ageDays: 8 }) })),
    S('alarm-threshold-override', C({ alarmThreshold: 20,
      messages: seq(all, 14, { receiveCount: 5 }) })),
    S('commander-writer', C({ messages: seq(all, 14, { writerSeat: 'commander' }) })),
    S('output-fields-subset', C({ outputFields: ['deadLetteredCount', 'checksum'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedDeadLetter: { ...CANON } })),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
  ];
  const seen = {};
  const probe = C();
  const sigProbe = JSON.stringify([probe.deadLetter.seat, 'plan',
    probe.deadLetter.viewLevel, probe.deadLetter.audience,
    probe.deadLetter.purpose, probe.deadLetter.saltRef, 5, 14, 5,
    [...all].sort().join(','),
    all.map(n => `${n}:MSG-${n}:import:retryable:1:0:false:0`).join(','),
    OUTPUT_FIELDS.join(',')]);
  seen[probe.deadLetter.deadLetterRef] = sigProbe;
  list.push(S('duplicate-idempotent', { ...C(), seenDeadLetter: seen }));
  const B = (name, extra, registrations, completed) =>
    list.push(S(name, C(extra, registrations, completed)));
  B('upstream-invalid', {}, [{ registerRef: 'x' }]);
  B('dead-letter-seat-wrong', { seat: 'liudi-s1' });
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
  B('ref-missing', { deadLetterRef: undefined });
  B('saltref-missing', { saltRef: undefined });
  B('saltref-unknown', { saltRef: 'saltref:unknown' });
  B('unbounded-retry-claim', { unboundedRetryClaim: true });
  B('retry-non-retryable-claim', { retryNonRetryableClaim: true });
  B('poison-redeliver-claim', { poisonRedeliverClaim: true });
  B('silent-drop-claim', { silentDropClaim: true });
  B('unbounded-retention-claim', { unboundedRetentionClaim: true });
  B('auto-redrive-claim', { autoRedriveClaim: true });
  B('unbounded-redrive-claim', { unboundedRedriveClaim: true });
  B('no-alarm-claim', { noAlarmClaim: true });
  B('dead-as-processed-claim', { deadAsProcessedClaim: true });
  B('early-purge-claim', { earlyPurgeClaim: true });
  B('max-receive-zero', { maxReceive: 0 });
  B('max-receive-over', { maxReceive: 99 });
  B('max-receive-fraction', { maxReceive: 2.5 });
  B('retention-zero', { retentionDays: 0 });
  B('retention-over', { retentionDays: 99 });
  B('alarm-threshold-zero', { alarmThreshold: 0 });
  B('failure-class-unknown', { messages: [K(all, 0, { failureClass: 'magic' })] });
  B('message-id-invalid', { messages: [K(all, 0, { messageId: 'x' })] });
  B('receive-negative', { messages: [K(all, 0, { receiveCount: -1 })] });
  B('receive-over', { messages: [K(all, 0, { receiveCount: 99 })] });
  B('receive-fraction', { messages: [K(all, 0, { receiveCount: 1.5 })] });
  B('age-negative', { messages: [K(all, 0, { ageDays: -1 })] });
  B('age-over', { messages: [K(all, 0, { ageDays: 999 })] });
  B('redrive-count-negative', { messages: [K(all, 0, { redriveCount: -1 })] });
  B('redrive-count-over', { messages: [K(all, 0, { redriveCount: 99 })] });
  B('redrive-requested-invalid', { messages: [K(all, 0, { redriveRequested: 'yes' })] });
  B('operation-unknown', { messages: [K(all, 0, { operation: 'nuke' })] });
  B('message-slip-unknown', { messages: [{ ...K(all, 0), slipNo: 'NOPE-99' }] });
  B('messages-empty', { messages: [] });
  B('messages-over-cap', { messages: seq(all, 57) });
  B('writer-james', { messages: [K(all, 0, { writerSeat: 'james' })] });
  B('writer-peer', { messages: [K(all, 0, { writerSeat: 'liudi-s2' })] });
  B('writer-public', { messages: [K(all, 0, { writerSeat: 'public' })] });
  B('writer-unknown', { messages: [K(all, 0, { writerSeat: 'ghost' })] });
  B('message-field-antidupe', { messages: [K(all, 0, { antiDupeCode: 'x' })] });
  B('message-field-letterref', { messages: [K(all, 0, { letterRef: 'x' })] });
  B('message-field-evidence', { messages: [K(all, 0, { evidence: 'x' })] });
  B('message-field-payload', { messages: [K(all, 0, { payload: {} })] });
  B('message-field-body', { messages: [K(all, 0, { messageBody: {} })] });
  B('output-field-antidupe', { outputFields: ['antiDupeCode'] });
  B('output-field-letterref', { outputFields: ['letterRef'] });
  B('output-field-evidence', { outputFields: ['evidence'] });
  B('output-field-messages', { outputFields: ['messages'] });
  B('summary-with-slips', { viewLevel: 'summary', audience: 'james', slips: all });
  B('summary-with-messages', { viewLevel: 'summary', audience: 'james',
    messages: [K(all, 0)] });
  B('slips-empty', { slips: [] });
  B('slips-over-cap', { slips: [...all, first] });
  B('slip-unknown', { slips: [...all.slice(0, 13), 'NOPE-99'] });
  B('slip-duplicate', { slips: [...all.slice(0, 13), all[0]] });
  B('verify-presented-missing', { mode: 'verify' });
  B('verify-bounded-tampered', { mode: 'verify',
    presentedDeadLetter: { ...CANON, boundedReceive: false } });
  B('verify-redrive-tampered', { mode: 'verify',
    presentedDeadLetter: { ...CANON, redriveApproval: false } });
  B('verify-receive-tampered', { mode: 'verify',
    presentedDeadLetter: { ...CANON, maxReceiveCount: 99 } });
  B('verify-retention-tampered', { mode: 'verify',
    presentedDeadLetter: { ...CANON, retentionDays: 365 } });
  B('verify-execute-tampered', { mode: 'verify',
    presentedDeadLetter: { ...CANON, executeQuota: 1 } });
  B('verify-extra-field', { mode: 'verify',
    presentedDeadLetter: { ...CANON, bonus: 1 } });
  B('external-destination', { destination: 'https://example.invalid' });
  B('rate-limit', { rateCount: 11 });
  list.push(S('ref-reused-different',
    { ...C({ purpose: 'other-purpose' }), seenDeadLetter: seen }));
  B('persist-claim', { persistClaim: true });
  B('ack-claim', { ackClaim: true });
  B('dead-lettered-claim', { deadLetteredClaim: true });
  B('redriven-claim', { redrivenClaim: true });
  B('processed-claim', { processedClaim: true });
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
export async function buildReceiptDispatchRegistrationDeadLetter() {
  const specs = deadLetterSpecs();
  const totalFingerprint = sha(specs.map(s => s.deadLetterFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-dead-letter-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: DEAD_LETTER_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    failureClasses: FAILURE_CLASSES, saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, messageCap: MESSAGE_CAP,
      maxReceive: MAX_RECEIVE, retentionDays: RETENTION_DAYS,
      redriveCap: REDRIVE_CAP, alarmThreshold: ALARM_THRESHOLD },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: DEAD_LETTER_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, deadLettered: 0, redriven: 0, applied: 0,
      persisted: 0, dispatched: 0, receipts: 0, counted: 0, accepted: false,
      closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      deadLettered: false, redriven: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'dead-letter-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'unbounded-retry-claim',
  'retry-non-retryable-claim', 'poison-redeliver-claim', 'silent-drop-claim',
  'unbounded-retention-claim', 'auto-redrive-claim', 'unbounded-redrive-claim',
  'no-alarm-claim', 'dead-as-processed-claim', 'early-purge-claim',
  'max-receive-zero', 'max-receive-over', 'max-receive-fraction',
  'retention-zero', 'retention-over', 'alarm-threshold-zero',
  'failure-class-unknown', 'message-id-invalid', 'receive-negative',
  'receive-over', 'receive-fraction', 'age-negative', 'age-over',
  'redrive-count-negative', 'redrive-count-over', 'redrive-requested-invalid',
  'operation-unknown', 'message-slip-unknown', 'messages-empty',
  'messages-over-cap', 'writer-james', 'writer-peer', 'writer-public',
  'writer-unknown', 'message-field-antidupe', 'message-field-letterref',
  'message-field-evidence', 'message-field-payload', 'message-field-body',
  'output-field-antidupe', 'output-field-letterref', 'output-field-evidence',
  'output-field-messages', 'summary-with-slips', 'summary-with-messages',
  'slips-empty', 'slips-over-cap', 'slip-unknown', 'slip-duplicate',
  'verify-presented-missing', 'verify-bounded-tampered',
  'verify-redrive-tampered', 'verify-receive-tampered',
  'verify-retention-tampered', 'verify-execute-tampered', 'verify-extra-field',
  'external-destination', 'rate-limit', 'ref-reused-different',
  'persist-claim', 'ack-claim', 'dead-lettered-claim', 'redriven-claim',
  'processed-claim', 'applied-claim', 'execute-claim', 'overwrite-claim',
  'delete-claim', 'credential-key', 'claim-closed', 'expected-353',
  'ledger-additive'];
export function validateReceiptDispatchRegistrationDeadLetter(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.limits.messageCap !== 56 || d.limits.maxReceive !== 5
    || d.limits.retentionDays !== 14 || d.limits.redriveCap !== 3
    || d.limits.alarmThreshold !== 5
    || JSON.stringify(d.failureClasses) !== JSON.stringify(FAILURE_CLASSES)
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.deadLetterFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.deadLetterFingerprint === s.compensationFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialDeadLetter !== partial
      || s.deadLettered !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['all-dead-at-cap', 'below-cap-retrying',
    'non-retryable-immediate', 'poison-isolated', 'expired-retention',
    'retention-boundary', 'redrive-ready', 'redrive-exhausted',
    'duplicate-message', 'mixed-classes', 'max-receive-override',
    'retention-override', 'alarm-threshold-override', 'commander-writer',
    'output-fields-subset', 'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.deadLetter;
  if (!c || c.messageCount !== 14 || c.deadLetteredCount !== 0
    || c.retryingCount !== 14 || c.alarmRaised !== false
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('dead-letter-state');
  const ad = sc['all-dead-at-cap']?.deadLetter;
  if (!ad || ad.deadLetteredCount !== 14 || ad.retryingCount !== 0
    || ad.alarmRaised !== true || ad.deadLetterOrder.length !== 14)
    errs.push('dead-letter-cap');
  if (sc['below-cap-retrying']?.deadLetter?.retryingCount !== 14
    || sc['below-cap-retrying']?.deadLetter?.deadLetteredCount !== 0)
    errs.push('dead-letter-below-cap');
  if (sc['non-retryable-immediate']?.deadLetter?.immediateDeadCount !== 14
    || sc['non-retryable-immediate']?.deadLetter?.deadLetteredCount !== 14)
    errs.push('dead-letter-immediate');
  if (sc['poison-isolated']?.deadLetter?.poisonCount !== 14
    || sc['poison-isolated']?.deadLetter?.deadLetteredCount !== 14)
    errs.push('dead-letter-poison');
  if (sc['expired-retention']?.deadLetter?.expiredCount !== 14
    || sc['expired-retention']?.deadLetter?.deadLetteredCount !== 0
    || sc['retention-boundary']?.deadLetter?.deadLetteredCount !== 14
    || sc['retention-boundary']?.deadLetter?.expiredCount !== 0)
    errs.push('dead-letter-retention');
  if (sc['redrive-ready']?.deadLetter?.redriveReadyCount !== 14
    || sc['redrive-exhausted']?.deadLetter?.redriveExhaustedCount !== 14
    || sc['redrive-exhausted']?.deadLetter?.redriveReadyCount !== 0)
    errs.push('dead-letter-redrive');
  if (sc['duplicate-message']?.deadLetter?.duplicateCount !== 1
    || sc['duplicate-message']?.deadLetter?.deadLetteredCount !== 14
    || sc['duplicate-message']?.deadLetter?.messageCount !== 15)
    errs.push('dead-letter-duplicate');
  const mx = sc['mixed-classes']?.deadLetter;
  if (!mx || mx.deadLetteredCount !== 8 || mx.retryingCount !== 5
    || mx.immediateDeadCount !== 2 || mx.poisonCount !== 1
    || mx.expiredCount !== 1 || mx.alarmRaised !== true)
    errs.push('dead-letter-mixed');
  if (sc['max-receive-override']?.deadLetter?.deadLetteredCount !== 14
    || sc['retention-override']?.deadLetter?.expiredCount !== 14
    || sc['alarm-threshold-override']?.deadLetter?.alarmRaised !== false)
    errs.push('dead-letter-overrides');
  if (sc['all-completed-masked']?.deadLetter?.messageCount !== 0) errs.push('dead-letter-terminal');
  if (sc['frontier-completed-masked']?.deadLetter?.messageCount !== 12) errs.push('dead-letter-frontier');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.deadLettered !== 0
    || d.trueState.applied !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.deadLetter;
  return `# 备份回执派单登记死信队列前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,消息${c?.messageCount}死信${c?.deadLetteredCount}仍deadLettered=false未真入死信,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。死信齐≠已入死信≠已重投≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--dead-letter', '--redrive', '--apply', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no dead-letter/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationDeadLetter();
  const errs = validateReceiptDispatchRegistrationDeadLetter(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-dead-letter-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-dead-letter-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.deadLetter;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, deadLetter: c, errs,
    scenes: d.scenarios.length,
    valid: d.scenarios.filter(s => s.valid).length }));
  process.exit(1); // 四证0/4报警态
}
