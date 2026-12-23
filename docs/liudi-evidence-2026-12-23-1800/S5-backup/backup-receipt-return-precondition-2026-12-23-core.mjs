// 接口卡五栏：归件=器官backup｜功能=备份回执回送前置包(27封回执回送:回送席/回送因/回送环上限/重发新信,只读本地)｜输入=真调用deliverySpecs/deliveryGate(回执投递前置)+confirmationSpecs/ACK_TYPE+receiptSpecs/REGISTRAR｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真回送、不真登记、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:回执投递前置只判发送侧投递、到场只判收件、确认只判ack——回执回送(退回重裁)这一层无实算:
// 带条件/驳回/缓办/改批pending封、投递invalid隔离封、席位不一致挂起封怎样回送裁席重裁,
// 谁能回送(登记席回送vs裁席自退自收)、回送须带什么字段钉哪版指纹、走哪条通道才算回送
// (信即门铃仓内信件vs聊天转述)、已计入approved封能不能回送、未ack封能不能抢先回送、
// 回送环几次封顶超限挂谁、回送后重发须不须新letterRef旧封作废、重复回送怎样幂等、
// 夜里/离线回送挂队怎样挡,无一处实算;同名件施工前文件0、开关账「回执回送」命中0。
// 本包真调用上游deliveryGate判可回送集(pending/invalid/quarantined/held),不复制投递/到场/确认/格式判定、不改上游本体。
// 诚实口径:回送≠终裁≠已计入≠已关闭≠四证齐(仍0/4);executable恒false;
// 回送只把封退回裁席重裁,回送本身不计入不销账;已计入封不回送、未ack封不抢先回送;
// S09/S12席位不一致6封未裁可回送标注挂起待指挥官裁,未擅自改席;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deliverySpecs, deliveryGate } from './backup-receipt-delivery-precondition-2026-12-23-core.mjs';
import { confirmationSpecs, ACK_TYPE } from './backup-receipt-confirmation-precondition-2026-12-23-core.mjs';
import { arrivalSpecs, ARRIVAL_CHANNEL } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { receiptSpecs, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const MAX_RETURN_LOOPS = 2; // 提案:单封回送环上限2次,超限挂人工升级不无限退回
export const RETURN_REASONS = ['conditional', 'rejected', 'deferred', 'amended', 'invalid-delivery', 'seat-mismatch-held', 'attempt-over-max'];
export function returnSpecs() {
  return deliverySpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, returnerSeat: REGISTRAR, returnToSeat: s.rulerSeat,
      channel: ARRIVAL_CHANNEL, maxReturnLoops: MAX_RETURN_LOOPS, returnReasons: RETURN_REASONS,
      returnFields: ['id', 'originalLetterRef', 'returnRef', 'channel', 'returnerSeat', 'returnToSeat', 'reason', 'loop', 'returnedSeq', 'reissueRequiresNewLetterRef', 'deliverySpecHash'],
      returnerIsRegistrar: true, countedNotReturnable: true, awaitingAckNotReturnable: true,
      duplicateReturnIdempotent: true, nightQueueHeld: true, offlineQueueHeld: true,
      reissueRequiresNewLetterRef: true, originalVoidedOnReturn: true,
      seatMismatchReturnAnnotatedHeld: !s.seatConsistent,
      deliverySpecHash: s.specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateReturnSpec(spec) {
  const errs = [], want = returnSpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (spec.returnerSeat !== REGISTRAR) errs.push(`${spec.id}:returner-not-registrar`);
  if (spec.returnToSeat !== want.rulerSeat) errs.push(`${spec.id}:return-to-not-ruler`);
  if (spec.returnToSeat === REGISTRAR) errs.push(`${spec.id}:return-to-registrar-self`);
  if (spec.channel !== ARRIVAL_CHANNEL) errs.push(`${spec.id}:channel-drift`);
  if (spec.maxReturnLoops !== MAX_RETURN_LOOPS) errs.push(`${spec.id}:max-loops-drift`);
  if (JSON.stringify(spec.returnReasons) !== JSON.stringify(RETURN_REASONS)) errs.push(`${spec.id}:reasons-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (!spec.returnerIsRegistrar || !spec.countedNotReturnable || !spec.awaitingAckNotReturnable || !spec.duplicateReturnIdempotent || !spec.nightQueueHeld || !spec.offlineQueueHeld || !spec.reissueRequiresNewLetterRef || !spec.originalVoidedOnReturn)
    errs.push(`${spec.id}:return-clause-missing`);
  if (spec.seatMismatchReturnAnnotatedHeld !== want.seatMismatchReturnAnnotatedHeld) errs.push(`${spec.id}:seat-annotate-drift`);
  if (spec.deliverySpecHash !== want.deliverySpecHash) errs.push(`${spec.id}:delivery-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.counted === true || spec.returned === true) errs.push('claim-forbidden');
  return errs;
}
// 回送闸(干跑投影):先真调用deliveryGate得可回送集(pending/invalid/quarantined/held),
// 逐件回送再过回送层(回送席=登记席∩回送至裁席∩通道∩回送因∩环上限∩指纹钉版∩
// returnRef唯一∩夜里/离线挂队∩重发新信声明);回送本身不计入:合法=returned(退回重裁)、
// 挂队=queued、重复=duplicates,三者都不改上游counted,closed恒false。
export function returnGate({ returns = [], deliveries = [], acks = [], dispatchedIds = [], watermark = 0, seatRuled = false, night = false, offline = false } = {}) {
  const specs = returnSpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const base = deliveryGate({ deliveries, acks, dispatchedIds, watermark, seatRuled });
  const idsOf = arr => (arr ?? []).map(x => (typeof x === 'string' ? x : x?.id)).filter(Boolean);
  const returnable = new Set([...idsOf(base.pending), ...idsOf(base.invalid), ...idsOf(base.quarantined), ...idsOf(base.held)]);
  const awaiting = new Set(idsOf(base.awaitingAck));
  const invalid = [], duplicates = [], queued = [], valid = [], seenReturnRef = new Map(), returnedIds = new Map();
  for (const r of returns) {
    const spec = byId.get(r?.id);
    if (!spec) { invalid.push({ id: r?.id ?? null, why: 'unknown-receipt' }); continue; }
    if (r.returnRef && seenReturnRef.has(r.returnRef)) {
      if (seenReturnRef.get(r.returnRef) === r.id) { duplicates.push({ id: r.id, returnRef: r.returnRef, why: 'duplicate-return-idempotent' }); continue; }
      invalid.push({ id: r.id, why: 'return-ref-reused-across-receipts' }); continue;
    }
    if (returnedIds.has(r.id)) {
      if (returnedIds.get(r.id) === r.originalLetterRef) { duplicates.push({ id: r.id, returnRef: r.returnRef, why: 'duplicate-return-idempotent' }); continue; }
      invalid.push({ id: r.id, why: 'same-receipt-conflicting-return' }); continue;
    }
    const errs = [];
    for (const k of Object.keys(r)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    if (r.channel !== ARRIVAL_CHANNEL) errs.push('wrong-channel-not-return');
    if (r.returnerSeat !== REGISTRAR) errs.push(r.returnerSeat === spec.rulerSeat ? 'ruler-self-return' : 'returner-not-registrar');
    if (r.returnToSeat !== spec.rulerSeat) errs.push('return-to-not-ruler');
    if (!RETURN_REASONS.includes(r.reason)) errs.push('return-reason-invalid');
    if (typeof r.loop !== 'number' || r.loop < 1) errs.push('loop-invalid');
    else if (r.loop > MAX_RETURN_LOOPS) errs.push('loop-over-max-held-manual');
    if (typeof r.returnedSeq !== 'number' || r.returnedSeq < 1) errs.push('returned-seq-invalid');
    if (r.deliverySpecHash !== spec.deliverySpecHash) errs.push('delivery-hash-drift');
    if (!r.returnRef) errs.push('return-ref-missing');
    if (!r.originalLetterRef) errs.push('original-letter-ref-missing');
    if (r.reissueRequiresNewLetterRef !== true) errs.push('reissue-new-letter-not-declared');
    if (!returnable.has(r.id)) errs.push(awaiting.has(r.id) ? 'awaiting-ack-not-returnable' : 'not-returnable-counted-or-absent');
    if (errs.length) { invalid.push({ id: r.id, why: errs.join('+') }); continue; }
    if (night || offline) { queued.push({ id: r.id, why: night ? 'night-queue-held' : 'offline-queue-held' }); continue; }
    seenReturnRef.set(r.returnRef, r.id); returnedIds.set(r.id, r.originalLetterRef); valid.push(r);
  }
  return {
    returns: returns.length, returned: valid.map(r => r.id),
    returnable: [...returnable], invalid, duplicates, queued,
    counted: base.counted, pending: base.pending, awaitingAck: base.awaitingAck,
    held: base.held, quarantined: base.quarantined,
    fullChainCounted: base.fullChainCounted, closed: false, executable: false,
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
const simReturn = (s, i, reason = 'conditional') => ({
  id: s.id, originalLetterRef: 'SIM-ONLY-arrival-' + s.id, returnRef: 'SIM-ONLY-return-' + s.id,
  channel: ARRIVAL_CHANNEL, returnerSeat: REGISTRAR, returnToSeat: s.rulerSeat,
  reason, loop: 1, returnedSeq: 200 + i + 1, reissueRequiresNewLetterRef: true,
  deliverySpecHash: s.deliverySpecHash, simOnly: true,
});
export async function buildReturn() {
  const specs = returnSpecs(), all = simDeliveries(), acks = simAcks(), allIds = specs.map(s => s.id);
  const cond = [{ ...all[0], decision: 'conditional', conditions: ['SIM条件'] }];
  const condBase = { deliveries: cond, acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) };
  const A = (name, opts) => { const r = returnGate(opts);
    return { name, counted: r.counted, returned: r.returned.length, returnable: r.returnable.length,
      invalid: r.invalid, duplicates: r.duplicates.length, queued: r.queued,
      awaitingAck: r.awaitingAck, full: r.fullChainCounted }; };
  const scenes = [
    A('no-return', {}),
    A('conditional-returned', { ...condBase, returns: [simReturn(specs[0], 0)] }),
    A('conditional-no-return-pending', condBase),
    A('rejected-returned', { deliveries: [{ ...all[0], decision: 'rejected' }], acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1), returns: [simReturn(specs[0], 0, 'rejected')] }),
    A('counted-not-returnable', { deliveries: all.slice(0, 1), acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1), returns: [simReturn(specs[0], 0)] }),
    A('awaiting-ack-not-returnable', { deliveries: all.slice(0, 1), dispatchedIds: allIds.slice(0, 1), returns: [simReturn(specs[0], 0)] }),
    A('absent-not-returnable', { returns: [simReturn(specs[0], 0)] }),
    A('duplicate-return-idempotent', { ...condBase, returns: [simReturn(specs[0], 0), { ...simReturn(specs[0], 0), loop: 2 }] }),
    A('return-ref-reused-across', { ...condBase, returns: [simReturn(specs[0], 0), { ...simReturn(specs[1], 1), returnRef: 'SIM-ONLY-return-' + specs[0].id }] }),
    A('wrong-channel-chat', { ...condBase, returns: [{ ...simReturn(specs[0], 0), channel: 'chat-relay' }] }),
    A('ruler-self-return', { ...condBase, returns: [{ ...simReturn(specs[0], 0), returnerSeat: specs[0].rulerSeat }] }),
    A('return-to-not-ruler', { ...condBase, returns: [{ ...simReturn(specs[0], 0), returnToSeat: 'outsider' }] }),
    A('reason-invalid', { ...condBase, returns: [simReturn(specs[0], 0, 'approved')] }),
    A('loop-over-max', { ...condBase, returns: [{ ...simReturn(specs[0], 0), loop: MAX_RETURN_LOOPS + 1 }] }),
    A('loop2-ok', { ...condBase, returns: [{ ...simReturn(specs[0], 0), loop: 2 }] }),
    A('night-queue-held', { ...condBase, returns: [simReturn(specs[0], 0)], night: true }),
    A('offline-queue-held', { ...condBase, returns: [simReturn(specs[0], 0)], offline: true }),
    A('delivery-hash-drift', { ...condBase, returns: [{ ...simReturn(specs[0], 0), deliverySpecHash: 'deadbeef0000' }] }),
    A('reissue-not-declared', { ...condBase, returns: [{ ...simReturn(specs[0], 0), reissueRequiresNewLetterRef: false }] }),
    A('credential-field-invalid', { ...condBase, returns: [{ ...simReturn(specs[0], 0), secret: 'SIM' }] }),
    A('unknown-receipt-return', { ...condBase, returns: [{ ...simReturn(specs[0], 0), id: 'RULING-S99' }] }),
    A('seat-unruled-held-returnable', { deliveries: all, acks, dispatchedIds: allIds,
      returns: specs.filter(s => !s.seatConsistent).map((s, i) => simReturn(s, i, 'seat-mismatch-held')) }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-return-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    channel: ARRIVAL_CHANNEL, maxReturnLoops: MAX_RETURN_LOOPS, returnReasons: RETURN_REASONS,
    totalReceipts: specs.length,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateReturnSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: deliveryGate({}).counted,
    trueReturns: 0, trueDeliveries: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'receipt-return-precondition-awaiting-returns',
    boundary: '回送≠终裁≠已计入≠已关闭≠四证齐(仍0/4);回送席须登记席退回裁席,裁席自退自收不算,聊天转述不算回送,已计入封不回送,未ack封不抢先回送,重复回送幂等不双退,回送环上限2次超限挂人工,回送后重发须新letterRef旧封作废,夜里/离线挂队,指纹钉投递规格,席位不一致6封未裁回送标注挂起待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateReturn(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (d.channel !== ARRIVAL_CHANNEL || d.maxReturnLoops !== MAX_RETURN_LOOPS) errs.push('通道/回送环上限漂移');
  if (JSON.stringify(d.returnReasons) !== JSON.stringify(RETURN_REASONS)) errs.push('回送因漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-return']?.returned !== 0 || sc['no-return']?.counted !== 0) errs.push('基础场景漂移');
  if (sc['conditional-returned']?.returned !== 1 || sc['conditional-returned']?.counted !== 0) errs.push('带条件回送漂移');
  if (sc['conditional-no-return-pending']?.returned !== 0 || sc['conditional-no-return-pending']?.returnable !== 1) errs.push('pending可回送集漂移');
  if (sc['rejected-returned']?.returned !== 1) errs.push('驳回回送漂移');
  if (sc['duplicate-return-idempotent']?.returned !== 1 || sc['duplicate-return-idempotent']?.duplicates !== 1) errs.push('重复回送双退');
  if (sc['night-queue-held']?.returned !== 0 || sc['night-queue-held']?.queued?.length !== 1) errs.push('夜里挂队漂移');
  if (sc['offline-queue-held']?.returned !== 0 || sc['offline-queue-held']?.queued?.length !== 1) errs.push('离线挂队漂移');
  if (sc['loop2-ok']?.returned !== 1) errs.push('回送环2次漂移');
  for (const n of ['counted-not-returnable', 'awaiting-ack-not-returnable', 'absent-not-returnable',
    'wrong-channel-chat', 'ruler-self-return', 'return-to-not-ruler',
    'reason-invalid', 'loop-over-max', 'delivery-hash-drift', 'reissue-not-declared',
    'credential-field-invalid', 'unknown-receipt-return'])
    if (!sc[n]?.invalid?.length || sc[n]?.returned !== 0) errs.push(n + '未挡');
  if (!sc['return-ref-reused-across']?.invalid?.length || sc['return-ref-reused-across']?.returned !== 1) errs.push('return-ref-reused-across未挡');
  if (sc['seat-unruled-held-returnable']?.returned !== 6 || sc['seat-unruled-held-returnable']?.counted !== 12) errs.push('席位未裁回送/计入漂移');
  if (d.trueReturns || d.trueDeliveries || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执回送前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封回送规格(回送席=登记席退回裁席,通道${d.channel},回送环上限${d.maxReturnLoops}次,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真回送0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})未裁回送标注挂起待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return'].includes(x))) {
    console.error('拒绝:回执回送前置包只读本地不派发不回送不登记不真写'); process.exit(2);
  }
  const d = await buildReturn();
  const errs = validateReturn(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-return-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-return-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:returned${s.returned}/returnable${s.returnable}/counted${s.counted}/invalid${s.invalid.length}/queued${s.queued.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
