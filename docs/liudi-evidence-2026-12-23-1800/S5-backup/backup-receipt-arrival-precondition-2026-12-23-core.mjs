// 接口卡五栏：归件=器官backup｜功能=备份回执到场前置包(27封回执到场收件:通道/重复投递/乱序隔离/ack水位,只读本地)｜输入=真调用receiptSpecs/arrivalGate(全链回执前置)｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真登记、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:全链回执前置只判逐封格式/决定值/替代过期、派单回执全链只判逐批计入——
// 回执真到场这一层无实算:从哪条通道到场才算数(信即门铃仓内信件vs聊天转述)、门铃重复投递
// 怎样幂等不双计、乱序到场(关闭封先于裁定封)怎样隔离不抢跑、未派先到/同单异信冲突怎样隔离、
// 到场未ack算不算计入、轮询水位重放/序号缺口怎样检、席位不一致6封到场怎样挂起,无一处实算;
// 同名件施工前文件0、开关账「回执到场」命中0。本包真调用上游arrivalGate计数,不复制格式判定、不改上游本体。
// 诚实口径:到场≠已登记≠已计入≠已关闭≠四证齐(仍0/4);executable恒false;
// 批6零回执封靠判据证据完成不在本包;S09/S12席位不一致6封到场挂起待指挥官裁,未擅自改席;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { receiptSpecs, arrivalGate, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const ARRIVAL_CHANNEL = 'mesh-repo-events'; // 提案:信即门铃仓内信件为唯一到场通道,聊天转述不算到场
export function arrivalSpecs() {
  return receiptSpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, registrarSeat: REGISTRAR,
      expectedChannel: ARRIVAL_CHANNEL,
      arrivalFields: ['id', 'letterRef', 'channel', 'arrivedSeq', 'rulerSeat', 'decision', 'conditions', 'evidenceRef', 'evidenceKind', 'issuedDay', 'registrarSeat'],
      ackRequiredBeforeCount: true, duplicateDeliveryIdempotent: true,
      outOfOrderHeld: true, undispatchedQuarantined: true,
      seatMismatchHeld: !s.seatConsistent, upstreamSpecHash: s.specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateArrivalSpec(spec) {
  const errs = [], want = arrivalSpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (spec.expectedChannel !== ARRIVAL_CHANNEL) errs.push(`${spec.id}:channel-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (spec.registrarSeat === spec.rulerSeat) errs.push(`${spec.id}:registrar-equals-ruler`);
  if (!spec.ackRequiredBeforeCount || !spec.duplicateDeliveryIdempotent || !spec.outOfOrderHeld || !spec.undispatchedQuarantined)
    errs.push(`${spec.id}:intake-clause-missing`);
  if (spec.seatMismatchHeld !== want.seatMismatchHeld) errs.push(`${spec.id}:seat-hold-drift`);
  if (spec.upstreamSpecHash !== want.upstreamSpecHash) errs.push(`${spec.id}:upstream-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.counted === true || spec.arrived === true) errs.push('claim-forbidden');
  return errs;
}
// 到场收件闸(干跑投影):逐件到场事件先过收件层(通道/已派发/重复投递幂等/同单异信冲突/
// 水位重放/席位挂起),再按派发批序放行(前批未齐后批隔离,批6零封跳过),ack齐才喂上游arrivalGate计数。
// 到场本身不计入:未ack=awaitingAck、乱序=held、隔离=quarantined,三者都不喂计数。
export function intakeGate({ arrivals = [], dispatchedIds = [], ackedRefs = [], watermark = 0, seatRuled = false } = {}) {
  const specs = arrivalSpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const dispatched = new Set(dispatchedIds), acked = new Set(ackedRefs);
  const quarantined = [], duplicates = [], candidates = [], seenRef = new Map(), seenId = new Map();
  const seqs = arrivals.map(a => a?.arrivedSeq).filter(x => typeof x === 'number');
  const seqGaps = [];
  if (seqs.length) for (let i = Math.min(...seqs); i <= Math.max(...seqs); i++) if (!seqs.includes(i)) seqGaps.push(i);
  for (const a of arrivals) {
    const spec = byId.get(a?.id);
    if (!spec) { quarantined.push({ id: a?.id ?? null, why: 'unknown-receipt' }); continue; }
    const errs = [];
    for (const k of Object.keys(a)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    if (a.channel !== ARRIVAL_CHANNEL) errs.push('wrong-channel-not-arrival');
    if (!dispatched.has(a.id)) errs.push('arrived-before-dispatch');
    if (typeof a.arrivedSeq === 'number' && a.arrivedSeq <= watermark) errs.push('watermark-replay');
    if (spec.seatMismatchHeld && !seatRuled) errs.push('seat-mismatch-held-unruled');
    if (a.letterRef && seenRef.has(a.letterRef)) {
      if (seenRef.get(a.letterRef) === a.id) { duplicates.push({ id: a.id, letterRef: a.letterRef, why: 'duplicate-delivery-idempotent' }); continue; }
      errs.push('letter-ref-reused-across-receipts');
    }
    if (seenId.has(a.id) && seenId.get(a.id) !== a.letterRef && !a.supersedes) errs.push('same-receipt-conflicting-letter');
    if (errs.length) { quarantined.push({ id: a.id, why: errs.join('+') }); continue; }
    if (a.letterRef) seenRef.set(a.letterRef, a.id);
    seenId.set(a.id, a.letterRef);
    candidates.push(a);
  }
  // 批序放行:批b候选须前序各批(有封批)候选齐全才放行,否则held不抢跑
  const batches = [...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y);
  const batchSize = Object.fromEntries(batches.map(b => [b, specs.filter(s => s.dispatchBatch === b).length]));
  const held = [], released = [];
  let frontierOpen = true;
  for (const b of batches) {
    const inBatch = candidates.filter(a => byId.get(a.id).dispatchBatch === b);
    if (!frontierOpen) { held.push(...inBatch.map(a => ({ id: a.id, why: 'out-of-order-held' }))); continue; }
    released.push(...inBatch);
    if (inBatch.length < batchSize[b]) frontierOpen = false;
  }
  const awaitingAck = released.filter(a => !acked.has(a.letterRef)).map(a => a.id);
  const toCount = released.filter(a => acked.has(a.letterRef));
  const g = arrivalGate({ receipts: toCount });
  return {
    arrived: arrivals.length, released: released.map(a => a.id), held, quarantined, duplicates,
    awaitingAck, counted: g.counted, pending: g.pendingIds, invalid: g.invalid,
    seqGaps, fullChainCounted: g.fullChainCounted, closed: false, executable: false,
  };
}
const sim = (rows = arrivalSpecs()) => rows.map((s, i) => ({
  id: s.id, letterRef: 'SIM-ONLY-arrival-' + s.id, channel: ARRIVAL_CHANNEL, arrivedSeq: i + 1,
  rulerSeat: s.rulerSeat, decision: 'approved', conditions: [],
  evidenceRef: 'SIM-ONLY-ref-' + s.id, evidenceKind: receiptSpecs()[i].evidenceKind,
  issuedDay: 0, registrarSeat: REGISTRAR, simOnly: true,
}));
export async function buildIntake() {
  const specs = arrivalSpecs(), all = sim(), allIds = specs.map(s => s.id), allRefs = all.map(a => a.letterRef);
  const A = (name, opts) => { const r = intakeGate(opts);
    return { name, counted: r.counted, released: r.released.length, held: r.held, quarantined: r.quarantined,
      duplicates: r.duplicates.length, awaitingAck: r.awaitingAck, seqGaps: r.seqGaps, full: r.fullChainCounted }; };
  const full = { arrivals: all, dispatchedIds: allIds, ackedRefs: allRefs, seatRuled: true };
  const scenes = [
    A('no-arrival', {}),
    A('frontier-one-arrived-acked', { arrivals: all.slice(0, 1), dispatchedIds: allIds.slice(0, 1), ackedRefs: allRefs.slice(0, 1) }),
    A('arrived-not-acked-not-counted', { arrivals: all.slice(0, 1), dispatchedIds: allIds.slice(0, 1) }),
    A('all-27-arrived-acked-seat-ruled', full),
    A('all-27-no-ack', { arrivals: all, dispatchedIds: allIds, seatRuled: true }),
    A('all-27-seat-unruled-held', { arrivals: all, dispatchedIds: allIds, ackedRefs: allRefs }),
    A('duplicate-delivery-idempotent', { arrivals: [...all.slice(0, 1), { ...all[0], arrivedSeq: 2 }],
      dispatchedIds: allIds.slice(0, 1), ackedRefs: allRefs.slice(0, 1) }),
    A('close-arrives-first-held', { arrivals: [all[26]], dispatchedIds: allIds, ackedRefs: [allRefs[26]], seatRuled: true }),
    A('batch1-plus-close-held', { arrivals: [...all.slice(0, 4), all[26]], dispatchedIds: allIds,
      ackedRefs: [...allRefs.slice(0, 4), allRefs[26]], seatRuled: true }),
    A('arrived-before-dispatch', { arrivals: all.slice(0, 1), ackedRefs: allRefs.slice(0, 1) }),
    A('chat-relay-not-arrival', { arrivals: [{ ...all[0], channel: 'chat-relay' }],
      dispatchedIds: allIds.slice(0, 1), ackedRefs: allRefs.slice(0, 1) }),
    A('same-receipt-conflicting-letter', { arrivals: [...all.slice(0, 1), { ...all[0], letterRef: 'SIM-ONLY-other', arrivedSeq: 2 }],
      dispatchedIds: allIds.slice(0, 1), ackedRefs: [...allRefs.slice(0, 1), 'SIM-ONLY-other'] }),
    A('watermark-replay', { arrivals: all.slice(0, 1), dispatchedIds: allIds.slice(0, 1), ackedRefs: allRefs.slice(0, 1), watermark: 1 }),
    A('seq-gap-detected', { arrivals: [all[0], { ...all[1], arrivedSeq: 3 }], dispatchedIds: allIds.slice(0, 2), ackedRefs: allRefs.slice(0, 2) }),
    A('credential-field-quarantined', { arrivals: [{ ...all[0], secret: 'SIM' }], dispatchedIds: allIds.slice(0, 1), ackedRefs: allRefs.slice(0, 1) }),
    A('unknown-receipt-quarantined', { arrivals: [{ ...all[0], id: 'RULING-S99' }], dispatchedIds: allIds, ackedRefs: allRefs }),
    A('batch1-complete-batch2-partial', { arrivals: all.slice(0, 5), dispatchedIds: allIds.slice(0, 6), ackedRefs: allRefs.slice(0, 5) }),
    A('conditional-arrival-pending', { arrivals: [{ ...all[0], decision: 'conditional', conditions: ['SIM条件'] }],
      dispatchedIds: allIds.slice(0, 1), ackedRefs: allRefs.slice(0, 1) }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-arrival-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    totalReceipts: specs.length, arrivalChannel: ARRIVAL_CHANNEL,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateArrivalSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: arrivalGate({}).counted,
    trueArrivals: 0, trueCounted: 0, trueQuarantined: 0, fourEvidence: '0/4',
    judgement: 'receipt-arrival-precondition-awaiting-arrivals',
    boundary: '到场≠已登记≠已计入≠已关闭≠四证齐(仍0/4);仓内信件通道才算到场,聊天转述不算,重复投递幂等不双计,乱序隔离不抢跑,未派先到隔离,未ack不计入,批6零封靠判据证据,S09/S12席位不一致6封到场挂起待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateIntake(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-arrival']?.counted !== 0 || sc['frontier-one-arrived-acked']?.counted !== 1) errs.push('基础场景漂移');
  if (sc['arrived-not-acked-not-counted']?.counted !== 0 || sc['arrived-not-acked-not-counted']?.awaitingAck?.length !== 1) errs.push('未ack误计');
  if (sc['all-27-arrived-acked-seat-ruled']?.counted !== 27 || !sc['all-27-arrived-acked-seat-ruled']?.full) errs.push('全27到场场景漂移');
  if (sc['all-27-no-ack']?.counted !== 0 || sc['all-27-no-ack']?.awaitingAck?.length !== 27) errs.push('全未ack误计');
  if (sc['all-27-seat-unruled-held']?.quarantined?.length !== 6) errs.push('席位挂起未挡6封');
  if (sc['duplicate-delivery-idempotent']?.counted !== 1 || sc['duplicate-delivery-idempotent']?.duplicates !== 1) errs.push('重复投递双计');
  if (sc['close-arrives-first-held']?.counted !== 0 || sc['close-arrives-first-held']?.held?.length !== 1) errs.push('乱序关闭未隔离');
  if (sc['batch1-plus-close-held']?.counted !== 4 || sc['batch1-plus-close-held']?.held?.length !== 1) errs.push('批1加关闭乱序漂移');
  for (const n of ['arrived-before-dispatch', 'chat-relay-not-arrival', 'same-receipt-conflicting-letter',
    'watermark-replay', 'credential-field-quarantined', 'unknown-receipt-quarantined'])
    if (!sc[n]?.quarantined?.length) errs.push(n + '未隔离');
  if (sc['seq-gap-detected']?.seqGaps?.join(',') !== '2') errs.push('序号缺口未检');
  if (sc['batch1-complete-batch2-partial']?.counted !== 5) errs.push('批2部分到场漂移');
  if (sc['conditional-arrival-pending']?.counted !== 0) errs.push('带条件到场误计');
  if (d.trueArrivals || d.trueCounted || d.trueQuarantined || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执到场前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封到场收件规格(通道${d.arrivalChannel},批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真到场0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})到场挂起待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send'].includes(x))) {
    console.error('拒绝:回执到场前置包只读本地不派发不登记不真写'); process.exit(2);
  }
  const d = await buildIntake();
  const errs = validateIntake(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-arrival-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-arrival-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:counted${s.counted}/held${s.held.length}/quar${s.quarantined.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
