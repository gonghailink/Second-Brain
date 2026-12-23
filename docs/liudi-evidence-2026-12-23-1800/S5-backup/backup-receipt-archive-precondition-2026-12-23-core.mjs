// 接口卡五栏：归件=器官backup｜功能=备份回执归档前置包(27封回执归档:可归档集/归档席/哈希链/保留期,只读本地)｜输入=真调用returnSpecs/returnGate(回执回送前置)+deliveryGate released/pending/held+REGISTRAR｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真归档、不真登记、不真写、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:投递/到场/确认/回送只判流转——回执归档(终局留存)无实算:哪类封可归档(已计入approved封/已回送作废封
// 历史留存)、pending/awaitingAck/held/quarantined封能不能抢先归档、谁归档(登记席vs裁席自归)、
// 归档字段钉哪版指纹、哈希链怎样串防篡改、重复归档幂等、保留期多久、归档后删除谁批(双批)、
// 夜里/离线挂队、席位不一致6封未裁能不能归档,无一处实算;同名件施工前文件0、开关账「回执归档」命中0。
// 本包真调用上游returnGate得returned集+deliveryGate得released(计入)集,不复制流转判定、不改上游本体。
// 诚实口径:归档≠已关闭≠已删除≠四证齐(仍0/4);executable恒false;归档只留存不销账不删原件;
// 席位不一致6封未裁held不归档待指挥官裁,未擅自改席;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { returnSpecs, returnGate } from './backup-receipt-return-precondition-2026-12-23-core.mjs';
import { deliverySpecs, deliveryGate } from './backup-receipt-delivery-precondition-2026-12-23-core.mjs';
import { confirmationSpecs, ACK_TYPE } from './backup-receipt-confirmation-precondition-2026-12-23-core.mjs';
import { ARRIVAL_CHANNEL } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { receiptSpecs, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const RETENTION_DAYS = 2555; // 提案:归档保留7年,到期删除须指挥官+James双批,归档本身永不删
export const ARCHIVE_CLASSES = ['counted-final', 'returned-history'];
export function archiveSpecs() {
  return returnSpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, archiverSeat: REGISTRAR, channel: ARRIVAL_CHANNEL,
      retentionDays: RETENTION_DAYS, archiveClasses: ARCHIVE_CLASSES,
      archiveFields: ['id', 'originalLetterRef', 'archiveRef', 'archiveClass', 'channel', 'archiverSeat', 'archivedSeq', 'prevArchiveHash', 'retentionDays', 'deleteRequiresDualApproval', 'returnSpecHash'],
      archiverIsRegistrar: true, onlyCountedOrReturned: true, pendingNotArchivable: true,
      awaitingAckNotArchivable: true, heldNotArchivable: true, duplicateArchiveIdempotent: true,
      nightQueueHeld: true, offlineQueueHeld: true, archiveNeverDeletes: true,
      deleteRequiresDualApproval: true, hashChained: true,
      seatMismatchHeldNotArchivable: !s.seatConsistent,
      returnSpecHash: s.specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateArchiveSpec(spec) {
  const errs = [], want = archiveSpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (spec.archiverSeat !== REGISTRAR) errs.push(`${spec.id}:archiver-not-registrar`);
  if (spec.channel !== ARRIVAL_CHANNEL) errs.push(`${spec.id}:channel-drift`);
  if (spec.retentionDays !== RETENTION_DAYS) errs.push(`${spec.id}:retention-drift`);
  if (JSON.stringify(spec.archiveClasses) !== JSON.stringify(ARCHIVE_CLASSES)) errs.push(`${spec.id}:classes-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (!spec.archiverIsRegistrar || !spec.onlyCountedOrReturned || !spec.pendingNotArchivable || !spec.awaitingAckNotArchivable || !spec.heldNotArchivable || !spec.duplicateArchiveIdempotent || !spec.nightQueueHeld || !spec.offlineQueueHeld || !spec.archiveNeverDeletes || !spec.deleteRequiresDualApproval || !spec.hashChained)
    errs.push(`${spec.id}:archive-clause-missing`);
  if (spec.seatMismatchHeldNotArchivable !== want.seatMismatchHeldNotArchivable) errs.push(`${spec.id}:seat-held-drift`);
  if (spec.returnSpecHash !== want.returnSpecHash) errs.push(`${spec.id}:return-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.archived === true || spec.deleted === true) errs.push('claim-forbidden');
  return errs;
}
// 归档闸(干跑投影):真调用returnGate得returned(作废历史)+deliveryGate得released(计入终局),
// 可归档集=两集并集且类别须对版;逐件再过归档层(登记席∩通道∩类别∩保留期∩双批删除声明∩
// 指纹钉版∩archiveRef唯一∩哈希链prev串联∩夜里/离线挂队);归档不改counted,closed恒false。
export function archiveGate({ archives = [], returns = [], deliveries = [], acks = [], dispatchedIds = [], watermark = 0, seatRuled = false, night = false, offline = false } = {}) {
  const specs = archiveSpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const ret = returnGate({ returns, deliveries, acks, dispatchedIds, watermark, seatRuled });
  const del = deliveryGate({ deliveries, acks, dispatchedIds, watermark, seatRuled });
  const idsOf = arr => (arr ?? []).map(x => (typeof x === 'string' ? x : x?.id)).filter(Boolean);
  const pending0 = new Set(idsOf(del.pending)), awaiting0 = new Set(idsOf(del.awaitingAck));
  const held0 = new Set([...idsOf(del.held), ...idsOf(del.quarantined)]);
  const countedIds = new Set(idsOf(del.released).filter(id => !pending0.has(id) && !awaiting0.has(id) && !held0.has(id)));
  const returnedIds = new Set(ret.returned);
  const pendingIds = new Set(idsOf(del.pending)), awaitingIds = new Set(idsOf(del.awaitingAck));
  const heldIds = new Set([...idsOf(del.held), ...idsOf(del.quarantined)]);
  const invalid = [], duplicates = [], queued = [], valid = [], seenRef = new Map(), archivedIds = new Map();
  let chainTip = 'GENESIS';
  for (const a of archives) {
    const spec = byId.get(a?.id);
    if (!spec) { invalid.push({ id: a?.id ?? null, why: 'unknown-receipt' }); continue; }
    if (a.archiveRef && seenRef.has(a.archiveRef)) {
      if (seenRef.get(a.archiveRef) === a.id) { duplicates.push({ id: a.id, archiveRef: a.archiveRef, why: 'duplicate-archive-idempotent' }); continue; }
      invalid.push({ id: a.id, why: 'archive-ref-reused-across-receipts' }); continue;
    }
    if (archivedIds.has(a.id)) {
      if (archivedIds.get(a.id) === a.originalLetterRef) { duplicates.push({ id: a.id, archiveRef: a.archiveRef, why: 'duplicate-archive-idempotent' }); continue; }
      invalid.push({ id: a.id, why: 'same-receipt-conflicting-archive' }); continue;
    }
    const errs = [];
    for (const k of Object.keys(a)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    if (a.channel !== ARRIVAL_CHANNEL) errs.push('wrong-channel-not-archive');
    if (a.archiverSeat !== REGISTRAR) errs.push(a.archiverSeat === spec.rulerSeat ? 'ruler-self-archive' : 'archiver-not-registrar');
    if (!ARCHIVE_CLASSES.includes(a.archiveClass)) errs.push('archive-class-invalid');
    else if (a.archiveClass === 'counted-final' && !countedIds.has(a.id)) errs.push('not-counted-not-archivable-final');
    else if (a.archiveClass === 'returned-history' && !returnedIds.has(a.id)) errs.push('not-returned-not-archivable-history');
    if (pendingIds.has(a.id) && !returnedIds.has(a.id)) errs.push('pending-not-archivable');
    if (awaitingIds.has(a.id)) errs.push('awaiting-ack-not-archivable');
    if (heldIds.has(a.id) && !countedIds.has(a.id)) errs.push('held-not-archivable');
    if (a.retentionDays !== RETENTION_DAYS) errs.push('retention-drift');
    if (a.deleteRequiresDualApproval !== true) errs.push('dual-approval-delete-not-declared');
    if (typeof a.archivedSeq !== 'number' || a.archivedSeq < 1) errs.push('archived-seq-invalid');
    if (a.prevArchiveHash !== chainTip) errs.push('hash-chain-break');
    if (a.returnSpecHash !== spec.returnSpecHash) errs.push('return-hash-drift');
    if (!a.archiveRef) errs.push('archive-ref-missing');
    if (!a.originalLetterRef) errs.push('original-letter-ref-missing');
    if (errs.length) { invalid.push({ id: a.id, why: errs.join('+') }); continue; }
    if (night || offline) { queued.push({ id: a.id, why: night ? 'night-queue-held' : 'offline-queue-held' }); continue; }
    seenRef.set(a.archiveRef, a.id); archivedIds.set(a.id, a.originalLetterRef); valid.push(a);
    chainTip = sha(chainTip + '|' + a.id + '|' + a.archiveRef).slice(0, 12);
  }
  return {
    archives: archives.length, archived: valid.map(a => a.id),
    archivableCounted: [...countedIds], archivableReturned: [...returnedIds],
    invalid, duplicates, queued, chainTip,
    counted: del.counted, pending: del.pending, awaitingAck: del.awaitingAck,
    held: del.held, quarantined: del.quarantined, returned: ret.returned,
    fullChainCounted: del.fullChainCounted, closed: false, executable: false,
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
const simArchive = (s, i, archiveClass = 'counted-final', prev = 'GENESIS') => ({
  id: s.id, originalLetterRef: 'SIM-ONLY-arrival-' + s.id, archiveRef: 'SIM-ONLY-archive-' + s.id,
  archiveClass, channel: ARRIVAL_CHANNEL, archiverSeat: REGISTRAR, archivedSeq: 300 + i + 1,
  prevArchiveHash: prev, retentionDays: RETENTION_DAYS, deleteRequiresDualApproval: true,
  returnSpecHash: s.returnSpecHash, simOnly: true,
});
const chainArchives = (specs, cls = 'counted-final') => {
  let tip = 'GENESIS';
  return specs.map((s, i) => { const a = simArchive(s, i, cls, tip); tip = sha(tip + '|' + a.id + '|' + a.archiveRef).slice(0, 12); return a; });
};
export async function buildArchive() {
  const specs = archiveSpecs(), all = simDeliveries(), acks = simAcks(), allIds = specs.map(s => s.id);
  const one = { deliveries: all.slice(0, 1), acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) };
  const condDel = [{ ...all[0], decision: 'conditional', conditions: ['SIM条件'] }];
  const condBase = { deliveries: condDel, acks: acks.slice(0, 1), dispatchedIds: allIds.slice(0, 1) };
  const retOne = { id: specs[0].id, originalLetterRef: 'SIM-ONLY-arrival-' + specs[0].id, returnRef: 'SIM-ONLY-return-' + specs[0].id,
    channel: ARRIVAL_CHANNEL, returnerSeat: REGISTRAR, returnToSeat: specs[0].rulerSeat, reason: 'conditional',
    loop: 1, returnedSeq: 201, reissueRequiresNewLetterRef: true,
    deliverySpecHash: returnSpecs()[0].deliverySpecHash, simOnly: true };
  const A = (name, opts) => { const r = archiveGate(opts);
    return { name, counted: r.counted, archived: r.archived.length,
      archivable: r.archivableCounted.length + r.archivableReturned.length,
      invalid: r.invalid, duplicates: r.duplicates.length, queued: r.queued,
      awaitingAck: r.awaitingAck, full: r.fullChainCounted }; };
  const scenes = [
    A('no-archive', {}),
    A('counted-archived', { ...one, archives: [simArchive(specs[0], 0)] }),
    A('all-27-counted-archived', { deliveries: all, acks, dispatchedIds: allIds, seatRuled: true, archives: chainArchives(specs) }),
    A('seat-unruled-counted12-archivable', { deliveries: all, acks, dispatchedIds: allIds,
      archives: chainArchives(specs.filter(s => archiveGate({ deliveries: all, acks, dispatchedIds: allIds }).archivableCounted.includes(s.id))) }),
    A('returned-history-archived', { ...condBase, returns: [retOne], archives: [simArchive(specs[0], 0, 'returned-history')] }),
    A('pending-not-archivable', { ...condBase, archives: [simArchive(specs[0], 0)] }),
    A('awaiting-ack-not-archivable', { deliveries: all.slice(0, 1), dispatchedIds: allIds.slice(0, 1), archives: [simArchive(specs[0], 0)] }),
    A('absent-not-archivable', { archives: [simArchive(specs[0], 0)] }),
    A('class-mismatch-counted-as-history', { ...one, archives: [simArchive(specs[0], 0, 'returned-history')] }),
    A('duplicate-archive-idempotent', { ...one, archives: [simArchive(specs[0], 0), { ...simArchive(specs[0], 0), archivedSeq: 999 }] }),
    A('archive-ref-reused-across', { deliveries: all.slice(0, 2), acks: acks.slice(0, 2), dispatchedIds: allIds.slice(0, 2),
      archives: [simArchive(specs[0], 0), { ...simArchive(specs[1], 1, 'counted-final', sha('GENESIS|' + specs[0].id + '|SIM-ONLY-archive-' + specs[0].id).slice(0, 12)), archiveRef: 'SIM-ONLY-archive-' + specs[0].id }] }),
    A('wrong-channel-chat', { ...one, archives: [{ ...simArchive(specs[0], 0), channel: 'chat-relay' }] }),
    A('ruler-self-archive', { ...one, archives: [{ ...simArchive(specs[0], 0), archiverSeat: specs[0].rulerSeat }] }),
    A('retention-drift', { ...one, archives: [{ ...simArchive(specs[0], 0), retentionDays: 30 }] }),
    A('dual-approval-not-declared', { ...one, archives: [{ ...simArchive(specs[0], 0), deleteRequiresDualApproval: false }] }),
    A('hash-chain-break', { ...one, archives: [{ ...simArchive(specs[0], 0), prevArchiveHash: 'deadbeef0000' }] }),
    A('night-queue-held', { ...one, archives: [simArchive(specs[0], 0)], night: true }),
    A('offline-queue-held', { ...one, archives: [simArchive(specs[0], 0)], offline: true }),
    A('return-hash-drift', { ...one, archives: [{ ...simArchive(specs[0], 0), returnSpecHash: 'deadbeef0000' }] }),
    A('credential-field-invalid', { ...one, archives: [{ ...simArchive(specs[0], 0), secret: 'SIM' }] }),
    A('unknown-receipt-archive', { ...one, archives: [{ ...simArchive(specs[0], 0), id: 'RULING-S99' }] }),
    A('seat-mismatch-held-not-archivable', { deliveries: all, acks, dispatchedIds: allIds,
      archives: [simArchive(specs.find(s => !s.seatConsistent), 0)] }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-archive-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    channel: ARRIVAL_CHANNEL, retentionDays: RETENTION_DAYS, archiveClasses: ARCHIVE_CLASSES,
    totalReceipts: specs.length,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateArchiveSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: deliveryGate({}).counted,
    trueArchives: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'receipt-archive-precondition-awaiting-archives',
    boundary: '归档≠已关闭≠已删除≠四证齐(仍0/4);只已计入终局封与已回送作废历史封可归档,pending/未ack/held封不抢先归档,归档席须登记席,裁席自归不算,聊天转述不算归档,重复归档幂等,哈希链串联防篡改,保留期7年提案到期删除须指挥官+James双批,归档永不删原件,夜里/离线挂队,指纹钉回送规格,席位不一致6封未裁held不归档待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
}
export function validateArchive(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (d.channel !== ARRIVAL_CHANNEL || d.retentionDays !== RETENTION_DAYS) errs.push('通道/保留期漂移');
  if (JSON.stringify(d.archiveClasses) !== JSON.stringify(ARCHIVE_CLASSES)) errs.push('归档类别漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-archive']?.archived !== 0 || sc['no-archive']?.counted !== 0) errs.push('基础场景漂移');
  if (sc['counted-archived']?.archived !== 1 || sc['counted-archived']?.counted !== 1) errs.push('计入归档漂移');
  if (sc['all-27-counted-archived']?.archived !== 27 || sc['all-27-counted-archived']?.counted !== 27) errs.push('全27归档漂移');
  if (sc['seat-unruled-counted12-archivable']?.archived !== 12 || sc['seat-unruled-counted12-archivable']?.counted !== 12) errs.push('席位未裁可归档12漂移');
  if (sc['returned-history-archived']?.archived !== 1 || sc['returned-history-archived']?.counted !== 0) errs.push('回送历史归档漂移');
  if (sc['duplicate-archive-idempotent']?.archived !== 1 || sc['duplicate-archive-idempotent']?.duplicates !== 1) errs.push('重复归档双归');
  if (sc['night-queue-held']?.archived !== 0 || sc['night-queue-held']?.queued?.length !== 1) errs.push('夜里挂队漂移');
  if (sc['offline-queue-held']?.archived !== 0 || sc['offline-queue-held']?.queued?.length !== 1) errs.push('离线挂队漂移');
  for (const n of ['pending-not-archivable', 'awaiting-ack-not-archivable', 'absent-not-archivable',
    'class-mismatch-counted-as-history', 'wrong-channel-chat', 'ruler-self-archive',
    'retention-drift', 'dual-approval-not-declared', 'hash-chain-break',
    'return-hash-drift', 'credential-field-invalid', 'unknown-receipt-archive',
    'seat-mismatch-held-not-archivable'])
    if (!sc[n]?.invalid?.length || sc[n]?.archived !== 0) errs.push(n + '未挡');
  if (!sc['archive-ref-reused-across']?.invalid?.length || sc['archive-ref-reused-across']?.archived !== 1) errs.push('archive-ref-reused-across未挡');
  if (d.trueArchives || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执归档前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封归档规格(只计入终局/回送历史可归档,归档席=登记席,通道${d.channel},保留${d.retentionDays}天提案,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真归档0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})未裁held不归档、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete'].includes(x))) {
    console.error('拒绝:回执归档前置包只读本地不派发不归档不删除不登记不真写'); process.exit(2);
  }
  const d = await buildArchive();
  const errs = validateArchive(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-archive-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-archive-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:archived${s.archived}/archivable${s.archivable}/counted${s.counted}/invalid${s.invalid.length}/queued${s.queued.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
