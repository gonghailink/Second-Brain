// 接口卡五栏：归件=器官backup｜功能=备份回执投递前置包(27封回执投递:投递席/通道/重试幂等/夜里离线挂队,只读本地)｜输入=真调用confirmationSpecs/confirmationGate(回执确认前置)+arrivalSpecs(回执到场前置)｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真投递、不真登记、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:回执到场前置只判到场收件、回执确认前置只判ack确认——回执投递(发送侧)这一层无实算:
// 谁能投递(裁席发信vs登记席自投自收)、投递须带什么字段钉哪版指纹、走哪条通道才算投递
// (信即门铃仓内信件vs聊天转述)、重复投递/重试上限怎样幂等不双计、未派发先投递怎样隔离、
// 夜里不新投/离线挂队不连环重试怎样挡、投递序号与到场序号怎样对版、席位不一致6封未裁
// 投递能不能先行,无一处实算;同名件施工前文件0、开关账「回执投递」命中0。
// 本包真调用上游confirmationGate计数,不复制到场/确认/格式判定、不改上游本体。
// 诚实口径:投递≠到场≠确认≠已计入≠已关闭≠四证齐(仍0/4);executable恒false;
// 投递只喂到场层arrivals,计入仍过到场批序+ack确认+上游格式闸;S09/S12席位不一致6封
// 未裁投递可先行但确认挂起待指挥官裁,未擅自改席;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { confirmationSpecs, confirmationGate, ACK_TYPE } from './backup-receipt-confirmation-precondition-2026-12-23-core.mjs';
import { arrivalSpecs, ARRIVAL_CHANNEL } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { receiptSpecs, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const MAX_ATTEMPTS = 3; // 提案:单封投递重试上限3次,超限挂人工不连环重试
export function deliverySpecs() {
  return confirmationSpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, senderSeat: s.rulerSeat, registrarSeat: REGISTRAR,
      channel: ARRIVAL_CHANNEL, maxAttempts: MAX_ATTEMPTS,
      deliveryFields: ['id', 'letterRef', 'deliveryRef', 'channel', 'senderSeat', 'deliveredSeq', 'attempt', 'decision', 'conditions', 'evidenceRef', 'evidenceKind', 'issuedDay', 'confirmationSpecHash'],
      senderIsRuler: true, duplicateDeliveryIdempotent: true,
      nightQueueHeld: true, offlineQueueHeld: true, undispatchedQuarantined: true,
      seatMismatchDeliveryAllowedAckHeld: !s.seatConsistent,
      confirmationSpecHash: s.specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateDeliverySpec(spec) {
  const errs = [], want = deliverySpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (spec.senderSeat !== want.rulerSeat) errs.push(`${spec.id}:sender-not-ruler`);
  if (spec.senderSeat === REGISTRAR) errs.push(`${spec.id}:registrar-self-delivery`);
  if (spec.channel !== ARRIVAL_CHANNEL) errs.push(`${spec.id}:channel-drift`);
  if (spec.maxAttempts !== MAX_ATTEMPTS) errs.push(`${spec.id}:max-attempts-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (!spec.senderIsRuler || !spec.duplicateDeliveryIdempotent || !spec.nightQueueHeld || !spec.offlineQueueHeld || !spec.undispatchedQuarantined)
    errs.push(`${spec.id}:delivery-clause-missing`);
  if (spec.seatMismatchDeliveryAllowedAckHeld !== want.seatMismatchDeliveryAllowedAckHeld) errs.push(`${spec.id}:seat-hold-drift`);
  if (spec.confirmationSpecHash !== want.confirmationSpecHash) errs.push(`${spec.id}:confirmation-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.counted === true || spec.delivered === true) errs.push('claim-forbidden');
  return errs;
}
// 投递闸(干跑投影):逐件投递先过投递层(投递席=裁席∩通道∩已派发∩重试上限∩指纹钉版∩
// deliveryRef唯一∩夜里/离线挂队),合法投递才转到场事件喂confirmationGate;
// 投递本身不计入:未确认=awaitingAck、挂队=queued、隔离=quarantined,三者都不喂计数。
export function deliveryGate({ deliveries = [], acks = [], dispatchedIds = [], watermark = 0, seatRuled = false, night = false, offline = false } = {}) {
  const specs = deliverySpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const dispatched = new Set(dispatchedIds);
  const invalid = [], duplicates = [], queued = [], valid = [], seenDeliveryRef = new Map(), deliveredIds = new Map();
  for (const d of deliveries) {
    const spec = byId.get(d?.id);
    if (!spec) { invalid.push({ id: d?.id ?? null, why: 'unknown-receipt' }); continue; }
    if (d.deliveryRef && seenDeliveryRef.has(d.deliveryRef)) {
      if (seenDeliveryRef.get(d.deliveryRef) === d.id) { duplicates.push({ id: d.id, deliveryRef: d.deliveryRef, why: 'duplicate-delivery-idempotent' }); continue; }
      invalid.push({ id: d.id, why: 'delivery-ref-reused-across-receipts' }); continue;
    }
    if (deliveredIds.has(d.id)) {
      if (deliveredIds.get(d.id) === d.letterRef) { duplicates.push({ id: d.id, deliveryRef: d.deliveryRef, why: 'duplicate-delivery-idempotent' }); continue; }
      invalid.push({ id: d.id, why: 'same-receipt-conflicting-delivery' }); continue;
    }
    const errs = [];
    for (const k of Object.keys(d)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    if (d.channel !== ARRIVAL_CHANNEL) errs.push('wrong-channel-not-delivery');
    if (d.senderSeat !== spec.rulerSeat) errs.push(d.senderSeat === REGISTRAR ? 'registrar-self-delivery' : 'sender-not-ruler');
    if (!dispatched.has(d.id)) errs.push('delivered-before-dispatch');
    if (typeof d.attempt !== 'number' || d.attempt < 1) errs.push('attempt-invalid');
    else if (d.attempt > MAX_ATTEMPTS) errs.push('attempt-over-max-held-manual');
    if (typeof d.deliveredSeq !== 'number' || d.deliveredSeq < 1) errs.push('delivered-seq-invalid');
    if (d.confirmationSpecHash !== spec.confirmationSpecHash) errs.push('confirmation-hash-drift');
    if (!d.deliveryRef) errs.push('delivery-ref-missing');
    if (!d.letterRef) errs.push('letter-ref-missing');
    if (errs.length) { invalid.push({ id: d.id, why: errs.join('+') }); continue; }
    if (night || offline) { queued.push({ id: d.id, why: night ? 'night-queue-held' : 'offline-queue-held' }); continue; }
    seenDeliveryRef.set(d.deliveryRef, d.id); deliveredIds.set(d.id, d.letterRef); valid.push(d);
  }
  const arrivals = valid.map(d => ({
    id: d.id, letterRef: d.letterRef, channel: d.channel, arrivedSeq: d.deliveredSeq,
    rulerSeat: d.senderSeat, decision: d.decision, conditions: d.conditions ?? [],
    evidenceRef: d.evidenceRef, evidenceKind: d.evidenceKind,
    issuedDay: d.issuedDay ?? 0, registrarSeat: REGISTRAR, simOnly: true,
  }));
  const g = confirmationGate({ arrivals, acks, dispatchedIds, watermark, seatRuled });
  return {
    deliveries: deliveries.length, validDeliveries: valid.map(d => d.id),
    invalid, duplicates, queued, released: g.released, held: g.held, quarantined: g.quarantined,
    awaitingAck: g.awaitingAck, counted: g.counted, pending: g.pending,
    fullChainCounted: g.fullChainCounted, closed: false, executable: false,
  };
}
const simDeliveries = (rows = deliverySpecs()) => rows.map((s, i) => ({
  id: s.id, letterRef: 'SIM-ONLY-arrival-' + s.id, deliveryRef: 'SIM-ONLY-delivery-' + s.id,
  channel: ARRIVAL_CHANNEL, senderSeat: s.rulerSeat, deliveredSeq: i + 1, attempt: 1,
  decision: 'approved', conditions: [], evidenceRef: 'SIM-ONLY-ref-' + s.id,
  evidenceKind: receiptSpecs()[deliverySpecs().findIndex(x => x.id === s.id)].evidenceKind,
  issuedDay: 0, confirmationSpecHash: s.confirmationSpecHash, simOnly: true,
}));
const simAcks = (rows = confirmationSpecs()) => rows.map((s, i) => ({
  id: s.id, letterRef: 'SIM-ONLY-arrival-' + s.id, ackRef: 'SIM-ONLY-ack-' + s.id,
  ackType: ACK_TYPE, confirmerSeat: REGISTRAR, ackSeq: 100 + i + 1,
  arrivalSpecHash: s.arrivalSpecHash, simOnly: true,
}));
export async function buildDelivery() {
  const specs = deliverySpecs(), all = simDeliveries(), acks = simAcks(), allIds = specs.map(s => s.id);
  const A = (name, opts) => { const r = deliveryGate(opts);
    return { name, counted: r.counted, validDeliveries: r.validDeliveries.length, invalid: r.invalid,
      duplicates: r.duplicates.length, queued: r.queued, held: r.held, quarantined: r.quarantined,
      awaitingAck: r.awaitingAck, full: r.fullChainCounted }; };
  const full = { deliveries: all, acks, dispatchedIds: allIds, seatRuled: true };
  const scenes = [
    A('no-delivery', {}),
    A('frontier-delivered-acked', { deliveries: all.slice(0, 1), acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
    A('delivered-no-ack', { deliveries: all.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
    A('all-27-delivered-acked-seat-ruled', full),
    A('all-27-delivered-no-ack', { deliveries: all, dispatchedIds: allIds, seatRuled: true }),
    A('all-27-seat-unruled-ack-held', { deliveries: all, acks, dispatchedIds: allIds }),
    A('duplicate-delivery-idempotent', { deliveries: [...all.slice(0, 1), { ...all[0], attempt: 2 }], acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
    A('delivery-ref-reused-across', { deliveries: [all[0], { ...all[1], deliveryRef: all[0].deliveryRef }], dispatchedIds: allIds.slice(0, 2) }),
    A('wrong-channel-chat', { deliveries: [{ ...all[0], channel: 'chat-relay' }], dispatchedIds: allIds.slice(0, 1) }),
    A('registrar-self-delivery', { deliveries: [{ ...all[0], senderSeat: REGISTRAR }], dispatchedIds: allIds.slice(0, 1) }),
    A('sender-not-ruler', { deliveries: [{ ...all[0], senderSeat: 'outsider' }], dispatchedIds: allIds.slice(0, 1) }),
    A('delivered-before-dispatch', { deliveries: all.slice(0, 1), acks: acks.slice(0, 1) }),
    A('night-queue-held', { deliveries: all.slice(0, 1), acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1), night: true }),
    A('offline-queue-held', { deliveries: all.slice(0, 1), acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1), offline: true }),
    A('attempt-over-max', { deliveries: [{ ...all[0], attempt: MAX_ATTEMPTS + 1 }], dispatchedIds: allIds.slice(0, 1) }),
    A('retry-attempt2-ok', { deliveries: [{ ...all[0], attempt: 2 }], acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
    A('confirmation-hash-drift', { deliveries: [{ ...all[0], confirmationSpecHash: 'deadbeef0000' }], dispatchedIds: allIds.slice(0, 1) }),
    A('credential-field-invalid', { deliveries: [{ ...all[0], secret: 'SIM' }], dispatchedIds: allIds.slice(0, 1) }),
    A('unknown-receipt-delivery', { deliveries: [{ ...all[0], id: 'RULING-S99' }], dispatchedIds: allIds }),
    A('batch1-delivered-batch2-partial', { deliveries: all.slice(0, 5), acks: acks.slice(0, 5), dispatchedIds: allIds.slice(0, 6) }),
    A('conditional-delivered-pending', { deliveries: [{ ...all[0], decision: 'conditional', conditions: ['SIM条件'] }], acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-delivery-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    channel: ARRIVAL_CHANNEL, maxAttempts: MAX_ATTEMPTS,
    totalReceipts: specs.length,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateDeliverySpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: confirmationGate({}).counted,
    trueDeliveries: 0, trueArrivals: 0, trueAcks: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'receipt-delivery-precondition-awaiting-deliveries',
    boundary: '投递≠到场≠确认≠已计入≠已关闭≠四证齐(仍0/4);投递席须裁席发信,登记席自投自收不算,聊天转述不算投递,重复投递幂等不双计,重试上限3次超限挂人工,未派发先投递隔离,夜里/离线挂队不连环重试,指纹钉确认规格,席位不一致6封未裁投递可先行但确认挂起待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateDelivery(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (d.channel !== ARRIVAL_CHANNEL || d.maxAttempts !== MAX_ATTEMPTS) errs.push('通道/重试上限漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-delivery']?.counted !== 0 || sc['frontier-delivered-acked']?.counted !== 1) errs.push('基础场景漂移');
  if (sc['delivered-no-ack']?.counted !== 0 || sc['delivered-no-ack']?.awaitingAck?.length !== 1) errs.push('投递未确认误计');
  if (sc['all-27-delivered-acked-seat-ruled']?.counted !== 27 || !sc['all-27-delivered-acked-seat-ruled']?.full) errs.push('全27投递场景漂移');
  if (sc['all-27-delivered-no-ack']?.counted !== 0 || sc['all-27-delivered-no-ack']?.awaitingAck?.length !== 27) errs.push('全投递未确认误计');
  if (sc['all-27-seat-unruled-ack-held']?.validDeliveries !== 27 || sc['all-27-seat-unruled-ack-held']?.counted !== 12) errs.push('席位未裁投递/确认挂起漂移');
  if (sc['duplicate-delivery-idempotent']?.counted !== 1 || sc['duplicate-delivery-idempotent']?.duplicates !== 1) errs.push('重复投递双计');
  if (sc['night-queue-held']?.counted !== 0 || sc['night-queue-held']?.queued?.length !== 1) errs.push('夜里挂队漂移');
  if (sc['offline-queue-held']?.counted !== 0 || sc['offline-queue-held']?.queued?.length !== 1) errs.push('离线挂队漂移');
  if (sc['retry-attempt2-ok']?.counted !== 1) errs.push('重试投递漂移');
  for (const n of ['delivery-ref-reused-across', 'wrong-channel-chat', 'registrar-self-delivery', 'sender-not-ruler',
    'delivered-before-dispatch', 'attempt-over-max', 'confirmation-hash-drift', 'credential-field-invalid', 'unknown-receipt-delivery'])
    if (!sc[n]?.invalid?.length) errs.push(n + '未挡');
  if (sc['batch1-delivered-batch2-partial']?.counted !== 5) errs.push('批2部分投递漂移');
  if (sc['conditional-delivered-pending']?.counted !== 0) errs.push('带条件投递误计');
  if (d.trueDeliveries || d.trueArrivals || d.trueAcks || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执投递前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封投递规格(投递席=裁席发信,通道${d.channel},重试上限${d.maxAttempts}次,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真投递0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})未裁确认挂起待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver'].includes(x))) {
    console.error('拒绝:回执投递前置包只读本地不派发不投递不登记不真写'); process.exit(2);
  }
  const d = await buildDelivery();
  const errs = validateDelivery(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-delivery-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-delivery-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:counted${s.counted}/valid${s.validDeliveries}/invalid${s.invalid.length}/queued${s.queued.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
