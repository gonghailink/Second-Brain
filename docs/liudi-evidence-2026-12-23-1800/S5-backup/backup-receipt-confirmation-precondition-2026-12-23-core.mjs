// 接口卡五栏：归件=器官backup｜功能=备份回执确认前置包(27封回执ack确认:确认席/格式/先确认后到场/重复确认/乱序确认,只读本地)｜输入=真调用arrivalSpecs/intakeGate(回执到场前置)｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真登记、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:回执到场前置只收ackedRefs引用清单判未ack不计入——确认(ack)本身无实算:
// 谁能确认(登记席liudi-s5≠裁席,裁席自确认算不算)、确认须带什么字段钉哪版指纹、
// 未到场先确认/对held隔离封确认算不算、重复确认怎样幂等、同信异单确认冲突怎样挡、
// 确认序号须否后于到场序号、席位不一致6封未裁时确认能不能先行,无一处实算;
// 同名件施工前文件0、开关账「备份回执确认」命中0。本包真调用上游intakeGate计数,不复制到场/格式判定、不改上游本体。
// 诚实口径:确认≠已登记≠已计入≠已关闭≠四证齐(仍0/4);executable恒false;
// 确认只喂到场层ack清单,计入仍过到场批序+上游格式闸;S09/S12席位不一致6封未裁确认挂起待指挥官裁,未擅自改席;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { arrivalSpecs, intakeGate, ARRIVAL_CHANNEL } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { receiptSpecs, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const ACK_TYPE = 'receipt-ack'; // 提案:确认类型写死,口头/聊天确认不算
export function confirmationSpecs() {
  return arrivalSpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, confirmerSeat: REGISTRAR, ackType: ACK_TYPE,
      ackFields: ['id', 'letterRef', 'ackRef', 'ackType', 'confirmerSeat', 'ackSeq', 'arrivalSpecHash'],
      confirmerNotRuler: true, ackAfterArrival: true, duplicateAckIdempotent: true,
      heldAckQuarantined: true, seatMismatchAckHeld: !s.seatConsistent,
      arrivalSpecHash: s.specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateConfirmationSpec(spec) {
  const errs = [], want = confirmationSpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (spec.confirmerSeat !== REGISTRAR) errs.push(`${spec.id}:confirmer-drift`);
  if (spec.confirmerSeat === spec.rulerSeat) errs.push(`${spec.id}:confirmer-equals-ruler`);
  if (spec.ackType !== ACK_TYPE) errs.push(`${spec.id}:ack-type-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (!spec.confirmerNotRuler || !spec.ackAfterArrival || !spec.duplicateAckIdempotent || !spec.heldAckQuarantined)
    errs.push(`${spec.id}:ack-clause-missing`);
  if (spec.seatMismatchAckHeld !== want.seatMismatchAckHeld) errs.push(`${spec.id}:seat-hold-drift`);
  if (spec.arrivalSpecHash !== want.arrivalSpecHash) errs.push(`${spec.id}:arrival-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.counted === true || spec.confirmed === true) errs.push('claim-forbidden');
  return errs;
}
// 确认闸(干跑投影):先真调用intakeGate(无ack)拿到场放行/held/隔离面,逐件确认过确认层
// (已放行到场∩引用对版∩确认席=登记席≠裁席∩序号后于到场∩指纹钉版∩ackRef唯一),
// 合法确认的letterRef才喂回intakeGate计数;确认本身不计入,计入仍过批序+格式闸。
export function confirmationGate({ arrivals = [], acks = [], dispatchedIds = [], watermark = 0, seatRuled = false } = {}) {
  const specs = confirmationSpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const base = intakeGate({ arrivals, dispatchedIds, watermark, seatRuled });
  const released = new Set(base.released);
  const heldIds = new Set(base.held.map(h => h.id));
  const quarantinedIds = new Set(base.quarantined.map(q => q.id));
  const arrivalById = new Map();
  for (const a of arrivals) if (a?.id && !arrivalById.has(a.id)) arrivalById.set(a.id, a);
  const invalid = [], duplicates = [], valid = [], seenAckRef = new Map(), confirmedIds = new Map();
  for (const k of acks) {
    const spec = byId.get(k?.id);
    if (!spec) { invalid.push({ id: k?.id ?? null, why: 'unknown-receipt' }); continue; }
    if (k.ackRef && seenAckRef.has(k.ackRef)) {
      if (seenAckRef.get(k.ackRef) === k.id) { duplicates.push({ id: k.id, ackRef: k.ackRef, why: 'duplicate-ack-idempotent' }); continue; }
      invalid.push({ id: k.id, why: 'ack-ref-reused-across-receipts' }); continue;
    }
    if (confirmedIds.has(k.id)) {
      if (confirmedIds.get(k.id) === k.letterRef) { duplicates.push({ id: k.id, ackRef: k.ackRef, why: 'duplicate-ack-idempotent' }); continue; }
      invalid.push({ id: k.id, why: 'same-receipt-conflicting-ack' }); continue;
    }
    const errs = [];
    for (const key of Object.keys(k)) if (FORBIDDEN.some(f => key.toLowerCase().includes(f))) errs.push('credential-field');
    const arr = arrivalById.get(k.id);
    if (!arr) errs.push('ack-before-arrival');
    else if (heldIds.has(k.id)) errs.push('ack-for-held-receipt');
    else if (quarantinedIds.has(k.id) || !released.has(k.id)) errs.push('ack-for-quarantined-receipt');
    if (arr && k.letterRef !== arr.letterRef) errs.push('letter-ref-mismatch');
    if (k.ackType !== ACK_TYPE) errs.push('ack-type-mismatch');
    if (k.confirmerSeat !== REGISTRAR) errs.push(k.confirmerSeat === spec.rulerSeat ? 'ruler-self-ack' : 'confirmer-not-registrar');
    if (arr && typeof k.ackSeq === 'number' && typeof arr.arrivedSeq === 'number' && k.ackSeq <= arr.arrivedSeq) errs.push('ack-seq-not-after-arrival');
    if (k.arrivalSpecHash !== spec.arrivalSpecHash) errs.push('arrival-hash-drift');
    if (!k.ackRef) errs.push('ack-ref-missing');
    if (errs.length) { invalid.push({ id: k.id, why: errs.join('+') }); continue; }
    seenAckRef.set(k.ackRef, k.id); confirmedIds.set(k.id, k.letterRef); valid.push(k);
  }
  const g = intakeGate({ arrivals, dispatchedIds, ackedRefs: valid.map(k => k.letterRef), watermark, seatRuled });
  return {
    arrivals: arrivals.length, acks: acks.length, validAcks: valid.map(k => k.id),
    invalid, duplicates, released: g.released, held: g.held, quarantined: g.quarantined,
    awaitingAck: g.awaitingAck, counted: g.counted, pending: g.pending,
    fullChainCounted: g.fullChainCounted, closed: false, executable: false,
  };
}
const simArrivals = () => arrivalSpecs().map((s, i) => ({
  id: s.id, letterRef: 'SIM-ONLY-arrival-' + s.id, channel: ARRIVAL_CHANNEL, arrivedSeq: i + 1,
  rulerSeat: s.rulerSeat, decision: 'approved', conditions: [],
  evidenceRef: 'SIM-ONLY-ref-' + s.id, evidenceKind: receiptSpecs()[i].evidenceKind,
  issuedDay: 0, registrarSeat: REGISTRAR, simOnly: true,
}));
const simAcks = (rows = confirmationSpecs()) => rows.map((s, i) => ({
  id: s.id, letterRef: 'SIM-ONLY-arrival-' + s.id, ackRef: 'SIM-ONLY-ack-' + s.id,
  ackType: ACK_TYPE, confirmerSeat: REGISTRAR, ackSeq: 100 + i + 1,
  arrivalSpecHash: s.arrivalSpecHash, simOnly: true,
}));
export async function buildConfirmation() {
  const specs = confirmationSpecs(), all = simArrivals(), acks = simAcks(), allIds = specs.map(s => s.id);
  const A = (name, opts) => { const r = confirmationGate(opts);
    return { name, counted: r.counted, validAcks: r.validAcks.length, invalid: r.invalid,
      duplicates: r.duplicates.length, held: r.held, quarantined: r.quarantined,
      awaitingAck: r.awaitingAck, full: r.fullChainCounted }; };
  const full = { arrivals: all, acks, dispatchedIds: allIds, seatRuled: true };
  const scenes = [
    A('no-arrival-no-ack', {}),
    A('frontier-arrived-acked', { arrivals: all.slice(0, 1), acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
    A('arrived-no-ack', { arrivals: all.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
    A('all-27-confirmed-seat-ruled', full),
    A('all-27-arrived-no-ack', { arrivals: all, dispatchedIds: allIds, seatRuled: true }),
    A('all-27-seat-unruled-ack-held', { arrivals: all, acks, dispatchedIds: allIds }),
    A('ack-before-arrival', { acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
    A('ack-for-held-close', { arrivals: [all[26]], acks: [acks[26]], dispatchedIds: allIds, seatRuled: true }),
    A('duplicate-ack-idempotent', { arrivals: all.slice(0, 1), acks: [...acks.slice(0, 1), { ...acks[0], ackSeq: 200 }], dispatchedIds: allIds.slice(0, 1) }),
    A('ack-ref-reused-across', { arrivals: all.slice(0, 2), acks: [acks[0], { ...acks[1], ackRef: acks[0].ackRef }], dispatchedIds: allIds.slice(0, 2) }),
    A('ruler-self-ack', { arrivals: all.slice(0, 1), acks: [{ ...acks[0], confirmerSeat: specs[0].rulerSeat }], dispatchedIds: allIds.slice(0, 1) }),
    A('confirmer-not-registrar', { arrivals: all.slice(0, 1), acks: [{ ...acks[0], confirmerSeat: 'outsider' }], dispatchedIds: allIds.slice(0, 1) }),
    A('letter-ref-mismatch', { arrivals: all.slice(0, 1), acks: [{ ...acks[0], letterRef: 'SIM-ONLY-other' }], dispatchedIds: allIds.slice(0, 1) }),
    A('ack-seq-before-arrival', { arrivals: all.slice(0, 1), acks: [{ ...acks[0], ackSeq: 1 }], dispatchedIds: allIds.slice(0, 1) }),
    A('arrival-hash-drift', { arrivals: all.slice(0, 1), acks: [{ ...acks[0], arrivalSpecHash: 'deadbeef0000' }], dispatchedIds: allIds.slice(0, 1) }),
    A('ack-type-mismatch', { arrivals: all.slice(0, 1), acks: [{ ...acks[0], ackType: 'chat-ok' }], dispatchedIds: allIds.slice(0, 1) }),
    A('credential-field-invalid', { arrivals: all.slice(0, 1), acks: [{ ...acks[0], secret: 'SIM' }], dispatchedIds: allIds.slice(0, 1) }),
    A('unknown-receipt-ack', { arrivals: all.slice(0, 1), acks: [{ ...acks[0], id: 'RULING-S99' }], dispatchedIds: allIds }),
    A('batch1-confirmed-batch2-partial', { arrivals: all.slice(0, 5), acks: acks.slice(0, 5), dispatchedIds: allIds.slice(0, 6) }),
    A('conditional-confirmed-pending', { arrivals: [{ ...all[0], decision: 'conditional', conditions: ['SIM条件'] }], acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-confirmation-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint, ackType: ACK_TYPE,
    totalReceipts: specs.length,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateConfirmationSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: intakeGate({}).counted,
    trueArrivals: 0, trueAcks: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'receipt-confirmation-precondition-awaiting-acks',
    boundary: '确认≠已登记≠已计入≠已关闭≠四证齐(仍0/4);确认席须登记席liudi-s5≠裁席,裁席自确认不算,未到场先确认/对held隔离封确认无效,重复确认幂等不双计,确认序号须后于到场,指纹钉到场规格,席位不一致6封未裁确认挂起待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateConfirmation(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-arrival-no-ack']?.counted !== 0 || sc['frontier-arrived-acked']?.counted !== 1) errs.push('基础场景漂移');
  if (sc['arrived-no-ack']?.counted !== 0 || sc['arrived-no-ack']?.awaitingAck?.length !== 1) errs.push('未确认误计');
  if (sc['all-27-confirmed-seat-ruled']?.counted !== 27 || !sc['all-27-confirmed-seat-ruled']?.full) errs.push('全27确认场景漂移');
  if (sc['all-27-arrived-no-ack']?.counted !== 0 || sc['all-27-arrived-no-ack']?.awaitingAck?.length !== 27) errs.push('全未确认误计');
  if (sc['all-27-seat-unruled-ack-held']?.validAcks !== 12 || sc['all-27-seat-unruled-ack-held']?.invalid?.length !== 15 || sc['all-27-seat-unruled-ack-held']?.counted !== 12) errs.push('席位未裁确认未挂起');
  if (sc['ack-before-arrival']?.invalid?.length !== 1 || sc['ack-for-held-close']?.invalid?.length !== 1) errs.push('先确认/held确认未挡');
  if (sc['duplicate-ack-idempotent']?.counted !== 1 || sc['duplicate-ack-idempotent']?.duplicates !== 1) errs.push('重复确认双计');
  for (const n of ['ack-ref-reused-across', 'ruler-self-ack', 'confirmer-not-registrar', 'letter-ref-mismatch',
    'ack-seq-before-arrival', 'arrival-hash-drift', 'ack-type-mismatch', 'credential-field-invalid', 'unknown-receipt-ack'])
    if (!sc[n]?.invalid?.length) errs.push(n + '未挡');
  if (sc['batch1-confirmed-batch2-partial']?.counted !== 5) errs.push('批2部分确认漂移');
  if (sc['conditional-confirmed-pending']?.counted !== 0) errs.push('带条件确认误计');
  if (d.trueArrivals || d.trueAcks || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执确认前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封确认规格(确认席${d.operator}≠裁席,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真确认0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})未裁确认挂起待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack'].includes(x))) {
    console.error('拒绝:回执确认前置包只读本地不派发不登记不真写'); process.exit(2);
  }
  const d = await buildConfirmation();
  const errs = validateConfirmation(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-confirmation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-confirmation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:counted${s.counted}/validAck${s.validAcks}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
