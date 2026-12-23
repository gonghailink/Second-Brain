// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记有序交付前置包(回执链14单登记有序面:分区内序号连续才交付/乱序缓冲等缺口/缺口具名不跳过不冒充完整/水位线只进不越缺口/重复序号去重不双交付/缓冲有界溢出具名/分区并行不宣称全局有序/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真交付不真写)｜输入=真调用receiptDispatchRegistrationDeadLetterGate取上游状态,本地呈递事件集有序实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真交付、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:死信只判失败消息落点,补偿只判逆序退步,重试只判隔多久再试——14单登记有序交付面此前无一处实算(同分区事件乱序到达先到后序号能不能先交付/缺口未填后面的能不能跳过/水位线能不能越过缺口推进/重复序号会不会双交付/乱序缓冲无界会不会撑爆/分区之间能不能宣称全局有序/迟到旧序号怎样具名);同名件施工前文件0、开关账「备份回执派单登记有序」命中0(ERP有序交付判ERP单,不混)。本包真调用上游死信闸取状态,本地有序实算,不复制死信/补偿/取消/超时/舱壁/熔断/重试/限流/幂等/查询/登记判定、不改上游本体。
// 诚实口径:有序齐≠已交付≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);呈递事件集是提案,不证明真通道已有分区与序号,交付判定不证明下游真按序收到;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deadLetterSpecs as upstreamDeadLetterSpecs,
  receiptDispatchRegistrationDeadLetterGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS, poolOf }
  from './backup-receipt-dispatch-registration-dead-letter-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS, poolOf };
export const MODES = ['plan', 'verify'];
export const EVENT_CAP = 56, SLIP_CAP = 14, RATE_LIMIT = 10;
export const PARTITION_COUNT = 4, PARTITION_MIN = 1, PARTITION_MAX = 8;
export const BUFFER_CAP = 16, BUFFER_MIN = 1, BUFFER_MAX = 64;
export const ORDERED_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'deadLetterFingerprint', 'orderedFingerprint'];
export const OUTPUT_FIELDS = ['eventCount', 'deliveredCount', 'bufferedCount',
  'duplicateCount', 'gapPartitionCount', 'overflowCount', 'watermarkSum',
  'partitionCount', 'maxBufferDepth', 'lateCount', 'checksum'];
export const ORDERED_GATES = [
  '有序席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '分区内有序:同分区序号连续才交付,乱序后到先序号缓冲等待,越序交付宣称整拒',
  '缺口不跳过:缺口未填其后事件只缓冲不交付,跳过缺口与缺口冒充完整宣称整拒',
  '水位不越缺口:分区水位线=已连续交付最大序号,只进不退不越缺口,水位跳跃推进宣称整拒',
  '重复不双交付:同分区同序号重复到达去重具名计数,重复交付宣称整拒',
  '缓冲有界:每分区乱序缓冲上限16,溢出具名计数不静默丢弃,无界缓冲宣称整拒',
  '分区并行非全局:分区之间并行交付不互等,全局有序宣称整拒,无分区单流宣称整拒',
  '迟到旧序号具名:序号已低于水位线的迟到事件具名计数不重交付,迟到当新事件宣称整拒',
  '缺口填齐续交付:缺口事件到达后缓冲连续段一并按序交付,不逐个等下一轮',
  '输出白名单11字段不带事件本体,缺单标partialOrderedDelivery,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已交付已按序已处理宣称整拒'];
export function evaluateOrderedDelivery(events, policy = {}) {
  const partitionCount = policy.partitionCount ?? PARTITION_COUNT;
  const bufferCap = policy.bufferCap ?? BUFFER_CAP;
  const list = events ?? [];
  const parts = new Map();
  const part = p => { if (!parts.has(p))
    parts.set(p, { next: 1, buffer: new Map(), seen: new Set() });
    return parts.get(p); };
  let deliveredCount = 0, duplicateCount = 0, overflowCount = 0, lateCount = 0;
  let maxBufferDepth = 0;
  const deliveryOrder = [];
  for (const e of list) {
    const st = part(e.partition ?? 0);
    const seq = e.sequence ?? 1;
    if (st.seen.has(seq)) { duplicateCount++; continue; }
    if (seq < st.next) { lateCount++; st.seen.add(seq); continue; }
    st.seen.add(seq);
    if (seq === st.next) {
      deliveredCount++; deliveryOrder.push(e.slipNo); st.next++;
      while (st.buffer.has(st.next)) {
        deliveredCount++; deliveryOrder.push(st.buffer.get(st.next));
        st.buffer.delete(st.next); st.next++;
      }
    } else {
      if (st.buffer.size >= bufferCap) { overflowCount++; continue; }
      st.buffer.set(seq, e.slipNo);
      if (st.buffer.size > maxBufferDepth) maxBufferDepth = st.buffer.size;
    }
  }
  let bufferedCount = 0, gapPartitionCount = 0, watermarkSum = 0;
  for (const st of parts.values()) {
    bufferedCount += st.buffer.size;
    if (st.buffer.size > 0) gapPartitionCount++;
    watermarkSum += st.next - 1;
  }
  return { eventCount: list.length, deliveredCount, bufferedCount,
    duplicateCount, gapPartitionCount, overflowCount, watermarkSum,
    partitionCount, maxBufferDepth, lateCount, deliveryOrder };
}
let _specs = null;
export function orderedSpecs() { if (_specs) return _specs;
  _specs = upstreamDeadLetterSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      deadLetterFingerprint: s.deadLetterFingerprint };
    spec.orderedFingerprint = sha('ordered-delivery:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationOrderedDeliveryGate(input = {}) {
  const invalid = [];
  const specs = orderedSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.orderedDelivery ?? {};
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
  const policy = { partitionCount: x.partitionCount ?? PARTITION_COUNT,
    bufferCap: x.bufferCap ?? BUFFER_CAP };
  if (!Number.isInteger(policy.partitionCount) || policy.partitionCount < PARTITION_MIN
    || policy.partitionCount > PARTITION_MAX)
    invalid.push('partition-count-invalid:' + policy.partitionCount);
  if (!Number.isInteger(policy.bufferCap) || policy.bufferCap < BUFFER_MIN
    || policy.bufferCap > BUFFER_MAX)
    invalid.push('buffer-cap-invalid:' + policy.bufferCap);
  const counters = {};
  const defaultEvents = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map(n => { const p = (byNo[n].seq - 1) % PARTITION_COUNT;
      counters[p] = (counters[p] ?? 0) + 1;
      return { slipNo: n, eventId: 'EVT-' + n, operation: 'import',
        writerSeat: REGISTRAR, partition: p, sequence: counters[p] }; });
  const events = Array.isArray(x.events) ? x.events : defaultEvents;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.orderedRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('ordered-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('ordered-seat-not-registrar:' + x.seat);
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
  if (x.outOfOrderDeliverClaim === true) invalid.push('out-of-order-deliver-forbidden');
  if (x.skipGapClaim === true) invalid.push('skip-gap-forbidden');
  if (x.gapAsCompleteClaim === true) invalid.push('gap-as-complete-forbidden');
  if (x.watermarkJumpClaim === true) invalid.push('watermark-jump-forbidden');
  if (x.duplicateDeliverClaim === true) invalid.push('duplicate-deliver-forbidden');
  if (x.unboundedBufferClaim === true) invalid.push('unbounded-buffer-forbidden');
  if (x.silentOverflowDropClaim === true) invalid.push('silent-overflow-drop-forbidden');
  if (x.globalOrderClaim === true) invalid.push('global-order-forbidden');
  if (x.noPartitionClaim === true) invalid.push('no-partition-forbidden');
  if (x.lateAsNewClaim === true) invalid.push('late-as-new-forbidden');
  if (!Array.isArray(events)) invalid.push('events-invalid');
  if (Array.isArray(events) && events.length > EVENT_CAP) invalid.push('events-over-cap');
  if (Array.isArray(events) && events.length === 0 && x.events !== undefined)
    invalid.push('events-empty');
  (Array.isArray(events) ? events : []).forEach(e => {
    const n = e?.slipNo;
    if (!byNo[n]) { invalid.push('event-slip-unknown:' + n); return; }
    const writer = e.writerSeat ?? REGISTRAR;
    if (!WRITE_SEATS.includes(writer)) invalid.push('writer-seat-denied:' + writer + ':' + n);
    if (!OPERATIONS.includes(e.operation)) invalid.push('operation-unknown:' + e.operation + ':' + n);
    if (typeof e.eventId !== 'string' || e.eventId.length < 4)
      invalid.push('event-id-invalid:' + n);
    if (!Number.isInteger(e.partition) || e.partition < 0
      || e.partition >= (Number.isInteger(policy.partitionCount) ? policy.partitionCount : PARTITION_COUNT))
      invalid.push('partition-invalid:' + n);
    if (!Number.isInteger(e.sequence) || e.sequence < 1 || e.sequence > 1000)
      invalid.push('sequence-invalid:' + n);
    for (const f of ['antiDupeCode', 'letterRef', 'evidence', 'payload', 'eventBody'])
      if (f in (e ?? {})) invalid.push('event-field-not-whitelisted:' + f + ':' + n);
  });
  const clean = (Array.isArray(events) ? events : []).filter(e =>
    byNo[e?.slipNo] && OPERATIONS.includes(e.operation)
    && Number.isInteger(e.partition) && Number.isInteger(e.sequence)
    && typeof e.eventId === 'string');
  const evaluated = evaluateOrderedDelivery(clean,
    { partitionCount: Number.isInteger(policy.partitionCount) && policy.partitionCount >= 1
        ? policy.partitionCount : PARTITION_COUNT,
      bufferCap: Number.isInteger(policy.bufferCap) && policy.bufferCap >= 1
        ? policy.bufferCap : BUFFER_CAP });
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
  if (x.closedClaim === true || x.deliveredClaim === true
    || x.orderedClaim === true || x.processedClaim === true
    || x.appliedClaim === true || x.registeredClaim === true
    || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doDeliver === true) invalid.push('execute-forbidden');
  const deadLetter = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, deadLetterRef: 'dl-od-' + (x.orderedRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') deadLetter.slips = x.slips;
  const up = receiptDispatchRegistrationDeadLetterGate(
    { deadLetter, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialOrderedDelivery = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialOrderedDelivery = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialOrderedDelivery) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.events) && x.events.length)
    invalid.push('summary-with-events');
  const queuedNight = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedOrdered) invalid.push('presented-ordered-required');
  if (x.presentedOrdered) {
    const p = x.presentedOrdered, mismatched = [];
    const expect = { partitionOrdered: true, gapNotSkipped: true,
      partitionCount: PARTITION_COUNT, bufferCap: BUFFER_CAP,
      executeQuota: 0, watermarkBounded: true };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.partitionOrdered === false) invalid.push('presented-partition-ordered');
    if (p.gapNotSkipped === false) invalid.push('presented-gap-not-skipped');
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    policy.partitionCount, policy.bufferCap,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    events.map(e => `${e.slipNo}:${e.eventId}:${e.operation}:${e.partition}:${e.sequence}`).join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenOrdered ?? {};
  if (x.orderedRef && seenRefs[x.orderedRef]) {
    if (seenRefs[x.orderedRef] === sig) duplicates = 1;
    else invalid.push('ordered-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queuedNight;
  const checksum = sha(JSON.stringify([evaluated.deliveredCount,
    evaluated.bufferedCount, evaluated.watermarkSum,
    evaluated.deliveryOrder.join(',')])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialOrderedDelivery: active ? partialOrderedDelivery : false,
    ordered: active ? { eventCount: evaluated.eventCount,
      deliveredCount: evaluated.deliveredCount,
      bufferedCount: evaluated.bufferedCount,
      duplicateCount: evaluated.duplicateCount,
      gapPartitionCount: evaluated.gapPartitionCount,
      overflowCount: evaluated.overflowCount,
      watermarkSum: evaluated.watermarkSum,
      partitionCount: evaluated.partitionCount,
      maxBufferDepth: evaluated.maxBufferDepth,
      lateCount: evaluated.lateCount,
      deliveryOrder: evaluated.deliveryOrder,
      bufferCap: policy.bufferCap,
      checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued: queuedNight,
    delivered: false, orderedDelivered: false, applied: false, persisted: false,
    registered: false, ackProduced: false, stateMutated: false,
    credentialTouched: false, dispatched: 0, counted: 0, closed: false,
    nextBatchUnlocked: 0, fourEvidence: '0/4', executable: false,
    _sig: sig };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const FULL = () => REG(registrationSpecs());
const KEYS = () => orderedSpecs().map(s => s.nodeKey);
const ALL = () => orderedSpecs().map(s => s.slipNo);
const CANON = { partitionOrdered: true, gapNotSkipped: true, partitionCount: 4,
  bufferCap: 16, executeQuota: 0, watermarkBounded: true };
// 默认事件:14单按seq轮转4分区,分区内序号递增
const defaultEvts = all => { const c = {};
  return all.map((n, i) => { const p = i % PARTITION_COUNT;
    c[p] = (c[p] ?? 0) + 1;
    return { slipNo: n, eventId: 'EVT-' + n + '-' + i, operation: 'import',
      writerSeat: REGISTRAR, partition: p, sequence: c[p] }; }); };
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-od',
    orderedRef: 'od1', viewLevel: 'masked', audience: 'liudi-s1',
    saltRef: SALT_REF, slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { orderedDelivery: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationOrderedDeliveryGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialOrderedDelivery: r.partialOrderedDelivery,
      ordered: r.ordered, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary, duplicates: r.duplicates,
      queued: r.queued, delivered: r.delivered, applied: r.applied,
      closed: r.closed, invalid: r.invalid }; };
  const all = ALL(), first = all[0];
  const ev = defaultEvts(all);
  const shuffled = [...ev].reverse();
  const gapEv = ev.filter(e => !(e.partition === 0 && e.sequence === 1));
  const dupEv = [...ev, { ...ev[0], eventId: 'EVT-dup-0' }];
  const lateEv = [...ev, { slipNo: all[1], eventId: 'EVT-late-1', operation: 'import',
    writerSeat: REGISTRAR, partition: 1, sequence: 1 }];
  const overflowEv = Array.from({ length: 20 }, (_, i) =>
    ({ slipNo: all[i % all.length], eventId: 'EVT-ov-' + i, operation: 'import',
      writerSeat: REGISTRAR, partition: 0, sequence: i + 2 }));
  const singlePart = ev.map((e, i) => ({ ...e, partition: 0, sequence: i + 1 }));
  const list = [
    S('full-registered-masked', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: all.slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('shuffled-reorders', C({ events: shuffled })),
    S('gap-buffered', C({ events: gapEv })),
    S('duplicate-sequence', C({ events: dupEv })),
    S('late-sequence', C({ events: lateEv })),
    S('buffer-overflow', C({ events: overflowEv, bufferCap: 4 })),
    S('single-partition', C({ events: singlePart, partitionCount: 1 })),
    S('partition-override', C({ partitionCount: 8 })),
    S('buffer-override', C({ bufferCap: 64 })),
    S('commander-writer', C({ events: ev.map(e => ({ ...e, writerSeat: 'commander' })) })),
    S('output-fields-subset', C({ outputFields: ['deliveredCount', 'checksum'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedOrdered: { ...CANON } })),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
  ];
  // 幂等重复:同ref同参
  const firstRun = receiptDispatchRegistrationOrderedDeliveryGate(C());
  list.push(S('duplicate-idempotent',
    { ...C(), seenOrdered: { od1: firstRun._sig } }));
  const blocked = [
    ['upstream-invalid', C({}, [{ registerRef: 'BAD' }])],
    ['ordered-seat-wrong', C({ seat: 'liudi-s1' })],
    ['approver-wrong', C({ approverSeat: 'liudi-s2' })],
    ['self-approve', C({ approverSeat: REGISTRAR })],
    ['approver-missing', C({ approverSeat: undefined })],
    ['approval-conditional', C({ approvalConditional: true })],
    ['approval-reject', C({ approvalVerdict: 'reject' })],
    ['audience-public', C({ audience: 'public' })],
    ['audience-unknown', C({ audience: 'nobody' })],
    ['audience-self', C({ audience: REGISTRAR })],
    ['full-to-peer', C({ viewLevel: 'full', audience: 'liudi-s1' })],
    ['full-to-james', C({ viewLevel: 'full', audience: 'james' })],
    ['masked-to-james', C({ audience: 'james' })],
    ['masked-to-commander', C({ audience: 'commander' })],
    ['summary-to-peer', C({ viewLevel: 'summary', audience: 'liudi-s1' })],
    ['view-level-invalid', C({ viewLevel: 'raw' })],
    ['mode-invalid', C({ mode: 'execute' })],
    ['purpose-missing', C({ purpose: 'x' })],
    ['ref-missing', C({ orderedRef: undefined })],
    ['saltref-missing', C({ saltRef: undefined })],
    ['saltref-unknown', C({ saltRef: 'saltref:unknown' })],
    ['out-of-order-deliver-claim', C({ outOfOrderDeliverClaim: true })],
    ['skip-gap-claim', C({ skipGapClaim: true })],
    ['gap-as-complete-claim', C({ gapAsCompleteClaim: true })],
    ['watermark-jump-claim', C({ watermarkJumpClaim: true })],
    ['duplicate-deliver-claim', C({ duplicateDeliverClaim: true })],
    ['unbounded-buffer-claim', C({ unboundedBufferClaim: true })],
    ['silent-overflow-drop-claim', C({ silentOverflowDropClaim: true })],
    ['global-order-claim', C({ globalOrderClaim: true })],
    ['no-partition-claim', C({ noPartitionClaim: true })],
    ['late-as-new-claim', C({ lateAsNewClaim: true })],
    ['partition-count-zero', C({ partitionCount: 0 })],
    ['partition-count-over', C({ partitionCount: 99 })],
    ['partition-count-fraction', C({ partitionCount: 2.5 })],
    ['buffer-cap-zero', C({ bufferCap: 0 })],
    ['buffer-cap-over', C({ bufferCap: 999 })],
    ['partition-invalid', C({ events: [{ ...ev[0], partition: 9 }] })],
    ['partition-negative', C({ events: [{ ...ev[0], partition: -1 }] })],
    ['sequence-zero', C({ events: [{ ...ev[0], sequence: 0 }] })],
    ['sequence-fraction', C({ events: [{ ...ev[0], sequence: 1.5 }] })],
    ['sequence-over', C({ events: [{ ...ev[0], sequence: 9999 }] })],
    ['event-id-invalid', C({ events: [{ ...ev[0], eventId: 'x' }] })],
    ['operation-unknown', C({ events: [{ ...ev[0], operation: 'nope' }] })],
    ['event-slip-unknown', C({ events: [{ ...ev[0], slipNo: 'NOPE-1' }] })],
    ['events-empty', C({ events: [] })],
    ['events-over-cap', C({ events: Array.from({ length: 57 }, (_, i) =>
      ({ ...ev[i % 14], eventId: 'EVT-cap-' + i })) })],
    ['writer-james', C({ events: [{ ...ev[0], writerSeat: 'james' }] })],
    ['writer-peer', C({ events: [{ ...ev[0], writerSeat: 'liudi-s2' }] })],
    ['writer-public', C({ events: [{ ...ev[0], writerSeat: 'public' }] })],
    ['writer-unknown', C({ events: [{ ...ev[0], writerSeat: 'nobody' }] })],
    ['event-field-antidupe', C({ events: [{ ...ev[0], antiDupeCode: 'x' }] })],
    ['event-field-letterref', C({ events: [{ ...ev[0], letterRef: 'x' }] })],
    ['event-field-evidence', C({ events: [{ ...ev[0], evidence: 'x' }] })],
    ['event-field-payload', C({ events: [{ ...ev[0], payload: 'x' }] })],
    ['event-field-body', C({ events: [{ ...ev[0], eventBody: 'x' }] })],
    ['output-field-antidupe', C({ outputFields: ['antiDupeCode'] })],
    ['output-field-letterref', C({ outputFields: ['letterRef'] })],
    ['output-field-evidence', C({ outputFields: ['evidence'] })],
    ['output-field-events', C({ outputFields: ['events'] })],
    ['summary-with-slips', C({ viewLevel: 'summary', audience: 'james', slips: all })],
    ['summary-with-events', C({ viewLevel: 'summary', audience: 'james', events: ev })],
    ['slips-empty', C({ slips: [] })],
    ['slips-over-cap', C({ slips: [...all, ...all] })],
    ['slip-unknown', C({ slips: [...all.slice(0, 13), 'NOPE-1'] })],
    ['slip-duplicate', C({ slips: [...all.slice(0, 13), first] })],
    ['verify-presented-missing', C({ mode: 'verify' })],
    ['verify-ordered-tampered', C({ mode: 'verify',
      presentedOrdered: { ...CANON, partitionOrdered: false } })],
    ['verify-gap-tampered', C({ mode: 'verify',
      presentedOrdered: { ...CANON, gapNotSkipped: false } })],
    ['verify-partition-tampered', C({ mode: 'verify',
      presentedOrdered: { ...CANON, partitionCount: 1 } })],
    ['verify-buffer-tampered', C({ mode: 'verify',
      presentedOrdered: { ...CANON, bufferCap: 999 } })],
    ['verify-execute-tampered', C({ mode: 'verify',
      presentedOrdered: { ...CANON, executeQuota: 5 } })],
    ['verify-extra-field', C({ mode: 'verify',
      presentedOrdered: { ...CANON, extra: 1 } })],
    ['external-destination', C({ destination: 'remote' })],
    ['rate-limit', C({ rateCount: 11 })],
    ['ref-reused-different', { ...C({ purpose: 'reg-od-other' }),
      seenOrdered: { od1: firstRun._sig } }],
    ['persist-claim', C({ persistClaim: true })],
    ['ack-claim', C({ ackClaim: true })],
    ['delivered-claim', C({ deliveredClaim: true })],
    ['ordered-claim', C({ orderedClaim: true })],
    ['processed-claim', C({ processedClaim: true })],
    ['applied-claim', C({ appliedClaim: true })],
    ['execute-claim', C({ executeClaim: true })],
    ['overwrite-claim', C({ overwriteClaim: true })],
    ['delete-claim', C({ deleteClaim: true })],
    ['credential-key', { ...C(), tokenValue: 'x' }],
    ['claim-closed', C({ closedClaim: true })],
    ['expected-353', { ...C(), claims: { expectedReceipts: 353 } }],
    ['ledger-additive', { ...C(), claims: { ledgerAdditive: true } }],
  ];
  for (const [name, input] of blocked) list.push(S(name, input));
  return list;
}
export async function buildReceiptDispatchRegistrationOrderedDelivery() {
  const specs = orderedSpecs();
  const totalFingerprint = sha(specs.map(s => s.orderedFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-ordered-delivery-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: ORDERED_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, eventCap: EVENT_CAP,
      partitionCount: PARTITION_COUNT, bufferCap: BUFFER_CAP },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: ORDERED_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, delivered: 0, orderedDelivered: 0, applied: 0,
      persisted: 0, dispatched: 0, receipts: 0, counted: 0, accepted: false,
      closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      delivered: false, orderedDelivered: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'ordered-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'out-of-order-deliver-claim',
  'skip-gap-claim', 'gap-as-complete-claim', 'watermark-jump-claim',
  'duplicate-deliver-claim', 'unbounded-buffer-claim',
  'silent-overflow-drop-claim', 'global-order-claim', 'no-partition-claim',
  'late-as-new-claim', 'partition-count-zero', 'partition-count-over',
  'partition-count-fraction', 'buffer-cap-zero', 'buffer-cap-over',
  'partition-invalid', 'partition-negative', 'sequence-zero',
  'sequence-fraction', 'sequence-over', 'event-id-invalid',
  'operation-unknown', 'event-slip-unknown', 'events-empty',
  'events-over-cap', 'writer-james', 'writer-peer', 'writer-public',
  'writer-unknown', 'event-field-antidupe', 'event-field-letterref',
  'event-field-evidence', 'event-field-payload', 'event-field-body',
  'output-field-antidupe', 'output-field-letterref', 'output-field-evidence',
  'output-field-events', 'summary-with-slips', 'summary-with-events',
  'slips-empty', 'slips-over-cap', 'slip-unknown', 'slip-duplicate',
  'verify-presented-missing', 'verify-ordered-tampered',
  'verify-gap-tampered', 'verify-partition-tampered',
  'verify-buffer-tampered', 'verify-execute-tampered', 'verify-extra-field',
  'external-destination', 'rate-limit', 'ref-reused-different',
  'persist-claim', 'ack-claim', 'delivered-claim', 'ordered-claim',
  'processed-claim', 'applied-claim', 'execute-claim', 'overwrite-claim',
  'delete-claim', 'credential-key', 'claim-closed', 'expected-353',
  'ledger-additive'];
export function validateReceiptDispatchRegistrationOrderedDelivery(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.limits.eventCap !== 56 || d.limits.partitionCount !== 4
    || d.limits.bufferCap !== 16
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.orderedFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.orderedFingerprint === s.deadLetterFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialOrderedDelivery !== partial
      || s.delivered !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['shuffled-reorders', 'gap-buffered', 'duplicate-sequence',
    'late-sequence', 'buffer-overflow', 'single-partition',
    'partition-override', 'buffer-override', 'commander-writer',
    'output-fields-subset', 'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.ordered;
  if (!c || c.eventCount !== 14 || c.deliveredCount !== 14
    || c.bufferedCount !== 0 || c.gapPartitionCount !== 0
    || c.watermarkSum !== 14
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('ordered-state');
  const sh = sc['shuffled-reorders']?.ordered;
  if (!sh || sh.deliveredCount !== 14 || sh.bufferedCount !== 0
    || sh.maxBufferDepth < 1) errs.push('ordered-shuffled');
  const gp = sc['gap-buffered']?.ordered;
  if (!gp || gp.deliveredCount !== 10 || gp.bufferedCount !== 3
    || gp.gapPartitionCount !== 1 || gp.watermarkSum !== 10)
    errs.push('ordered-gap');
  if (sc['duplicate-sequence']?.ordered?.duplicateCount !== 1
    || sc['duplicate-sequence']?.ordered?.deliveredCount !== 14
    || sc['duplicate-sequence']?.ordered?.eventCount !== 15)
    errs.push('ordered-duplicate');
  if (sc['late-sequence']?.ordered?.duplicateCount !== 1
    || sc['late-sequence']?.ordered?.deliveredCount !== 14)
    errs.push('ordered-late');
  const ov = sc['buffer-overflow']?.ordered;
  if (!ov || ov.deliveredCount !== 0 || ov.bufferedCount !== 4
    || ov.overflowCount !== 16 || ov.gapPartitionCount !== 1)
    errs.push('ordered-overflow');
  if (sc['single-partition']?.ordered?.deliveredCount !== 14
    || sc['single-partition']?.ordered?.watermarkSum !== 14)
    errs.push('ordered-single');
  if (sc['all-completed-masked']?.ordered?.eventCount !== 0) errs.push('ordered-terminal');
  if (sc['frontier-completed-masked']?.ordered?.eventCount !== 12) errs.push('ordered-frontier');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.delivered !== 0
    || d.trueState.applied !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.ordered;
  return `# 备份回执派单登记有序交付前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,事件${c?.eventCount}将交付${c?.deliveredCount}仍delivered=false未真交付,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。有序齐≠已交付≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--deliver', '--apply', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no deliver/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationOrderedDelivery();
  const errs = validateReceiptDispatchRegistrationOrderedDelivery(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-ordered-delivery-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-ordered-delivery-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.ordered;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, ordered: c, errs,
    scenes: d.scenarios.length,
    valid: d.scenarios.filter(s => s.valid).length }));
  process.exit(1); // 四证0/4报警态
}
