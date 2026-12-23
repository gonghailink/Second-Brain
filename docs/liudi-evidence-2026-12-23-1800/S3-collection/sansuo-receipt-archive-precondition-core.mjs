// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执回送前置returnSpecs()65封+returnGate()真调用判已计入/已回送集；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除
// ③输出: 采集回执归档前置包——哪类封可归档（已计入approved终局封/已回送作废历史封）、pending未回送/未确认/未钉held未回送/缺席封能不能抢先归档、谁归档、字段指纹、哈希链防篡改、重复幂等、保留期、删除双批、夜里离线挂队、未钉35封归档标注
// ④唯一操作人: liudi-s3（登记席归档，裁席自归不算）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真归档0、真计入0、真回送0、完整三锁0/17、登记0/83如实标，归档≠已销账≠已删除≠下批解锁
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { returnSpecs, returnGate } from './sansuo-receipt-return-precondition-core.mjs';
import { deliverySpecs, REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs } from './sansuo-receipt-confirmation-precondition-core.mjs';
import { CHANNEL } from './sansuo-receipt-arrival-precondition-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
export const RETENTION_DAYS = 2555; // 提案：保留期2555天（7年），到期删除须指挥官+James双批、永不删原件，未裁
export const ARCHIVE_CATEGORIES = ['counted-final', 'returned-history'];
let cache = null;
export function archiveSpecs() {
  if (cache) return cache;
  cache = returnSpecs().map(s => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      seq: s.seq, archiver: REGISTRAR, channel: CHANNEL, retentionDays: RETENTION_DAYS, categories: ARCHIVE_CATEGORIES,
      deleteApproval: 'commander+james', deleteOriginal: false,
      archiveFields: ['id', 'letterRef', 'archiveRef', 'archiver', 'category', 'channel', 'retentionDays', 'deleteApprovalDeclared', 'prevArchiveHash', 'returnFingerprint', 'registrar'],
      returnFingerprint: s.fingerprint, onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
// 归档闸：真调用returnGate得counted/returned集；只有已计入终局封与已回送历史封可归档，哈希链逐封串联，不复制投递/到场/确认/回送判定
export function archiveGate(deliveries = [], arrivals = [], acks = [], returns = [], archives = [], opts = {}) {
  const specs = archiveSpecs(), byId = Object.fromEntries(specs.map(s => [s.id, s]));
  const empty = { valid: false, counted: 0, held: 0, returned: 0, archived: 0, invalidArchives: [], duplicateArchives: 0, queued: 0, closed: 0, nextBatchUnlocked: 0, deleted: false, executable: false };
  if (![deliveries, arrivals, acks, returns, archives].every(Array.isArray)) return { ...empty, invalidArchives: [{ id: null, why: 'not-array' }] };
  const base = returnGate(deliveries, arrivals, acks, returns, opts);
  const countedIds = new Set(base.countedIds || []), returnedIds = new Set(base.returnedIds || []);
  const arrivalById = new Map(); for (const e of arrivals) if (e?.id && !arrivalById.has(e.id)) arrivalById.set(e.id, e);
  const categoryOf = id => countedIds.has(id) ? 'counted-final' : returnedIds.has(id) ? 'returned-history' : null;
  const invalidArchives = [], archivedIds = new Set(), archiveRefOwner = new Map();
  let duplicateArchives = 0, queued = 0, prevHash = 'GENESIS';
  for (const a of archives) {
    const spec = byId[a?.id];
    const bad = why => invalidArchives.push({ id: a?.id ?? null, why });
    if (!spec) { bad('unknown-receipt'); continue; }
    if (['token', 'password', 'secret', 'apiKey'].some(k => k in a)) { bad('credential-key'); continue; }
    if (a.price != null || a.chargingClaim || a.closedClaim || a.commercialClaim || a.deleteClaim) { bad('price-closed-commercial-or-delete-claim'); continue; }
    if (a.archiver === spec.rulerSeat) { bad('ruler-self-archive'); continue; }
    if (a.archiver !== REGISTRAR) { bad('archiver-not-registrar'); continue; }
    if (a.channel !== CHANNEL) { bad('channel-not-mesh-repo-events'); continue; }
    if (!ARCHIVE_CATEGORIES.includes(a.category)) { bad('category-invalid'); continue; }
    if (a.retentionDays !== RETENTION_DAYS) { bad('retention-drift'); continue; }
    if (!a.deleteApprovalDeclared) { bad('delete-dual-approval-not-declared'); continue; }
    if (a.returnFingerprint !== spec.returnFingerprint) { bad('fingerprint-drift'); continue; }
    if (!a.letterRef || a.letterRef !== arrivalById.get(a.id)?.letterRef) { bad('letter-ref-mismatch'); continue; }
    const want = categoryOf(a.id);
    if (!want) { bad(arrivalById.has(a.id) ? 'not-archivable-pending-unacked-or-held' : 'absent-receipt-not-archivable'); continue; }
    if (a.category !== want) { bad('category-mismatch'); continue; }
    if (!a.archiveRef) { bad('archive-ref-missing'); continue; }
    const owner = archiveRefOwner.get(a.archiveRef);
    if (owner && owner !== a.id) { bad('archive-ref-reused-across-receipts'); continue; }
    if (archivedIds.has(a.id)) { duplicateArchives++; continue; }
    if (a.prevArchiveHash !== prevHash) { bad('hash-chain-broken'); continue; }
    if (a.night || a.offline) { queued++; continue; }
    archiveRefOwner.set(a.archiveRef, a.id); archivedIds.add(a.id);
    prevHash = sha(`${prevHash}|${a.id}|${a.archiveRef}|${a.category}`);
  }
  return { valid: invalidArchives.length === 0, counted: base.counted, countedIds: [...countedIds], held: base.held,
    returned: base.returned, returnedIds: [...returnedIds], archived: archivedIds.size, archivedIds: [...archivedIds],
    invalidArchives, duplicateArchives, queued, lastArchiveHash: prevHash,
    closed: 0, nextBatchUnlocked: 0, deleted: false, executable: false };
}
const evidenceKindOf = id => receiptSpecs().find(r => r.id === id).evidenceKind;
const simArrivals = specs => specs.map(s => ({ id: s.id, layer: s.layer, letterRef: `SIM-${s.id}`, rulerSeat: s.rulerSeat,
  decision: 'approve', conditional: false, evidencePath: 'comms-methods/sim-evidence.md', evidenceKind: evidenceKindOf(s.id),
  verify: '1/0', registrar: REGISTRAR, arrivedDayOffset: 0, supersedes: null, channel: CHANNEL, seq: s.seq, acked: false, dispatchedBefore: true }));
const simAcks = (specs, arrivals) => specs.map((s, i) => ({ id: s.id, letterRef: arrivals.find(e => e.id === s.id).letterRef,
  ackRef: `ACK-${s.id}`, confirmer: REGISTRAR, ackSeq: 1000 + i,
  intakeFingerprint: confirmationSpecs().find(c => c.id === s.id).intakeFingerprint, ackType: 'receipt-ack' }));
const simDeliveries = specs => deliverySpecs().map((s, i) => ({ id: s.id, letterRef: `SIM-${s.id}`, deliveryRef: `DLV-${s.id}`,
  deliverer: s.deliverer, channel: CHANNEL, attempt: 1, deliverySeq: i + 1, confirmationFingerprint: s.confirmationFingerprint,
  dispatchedBefore: true, night: false, offline: false, queued: false, registrar: REGISTRAR }));
const simReturn = (spec, cause) => { const rs = returnSpecs().find(s => s.id === spec.id);
  return { id: spec.id, letterRef: `SIM-${spec.id}`, returnRef: `RTN-${spec.id}`, returner: REGISTRAR,
    returnTo: rs.returnTo, cause, loop: 1, channel: CHANNEL, deliveryFingerprint: rs.deliveryFingerprint,
    resendNewLetterDeclared: true, registrar: REGISTRAR }; };
// 归档单逐封串哈希链：prev按归档序递推，与闸内同口径
const simArchives = (list) => { let prev = 'GENESIS'; return list.map(([spec, category]) => {
  const a = { id: spec.id, letterRef: `SIM-${spec.id}`, archiveRef: `ARC-${spec.id}`, archiver: REGISTRAR,
    category, channel: CHANNEL, retentionDays: RETENTION_DAYS, deleteApprovalDeclared: true,
    prevArchiveHash: prev, returnFingerprint: spec.returnFingerprint, registrar: REGISTRAR };
  prev = sha(`${prev}|${a.id}|${a.archiveRef}|${a.category}`); return a; }); };
export function scenes() {
  const specs = archiveSpecs(), all = simArrivals(specs), acks = simAcks(specs, all), dlv = simDeliveries(specs);
  const first = all[0], firstAck = acks[0], firstDlv = dlv[0], firstSpec = specs[0];
  const unpinned = specs.filter(s => !s.pinnedToSlip);
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, returned: x.returned, archived: x.archived,
    invalidArchives: x.invalidArchives.length, duplicateArchives: x.duplicateArchives, queued: x.queued,
    closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked, deleted: x.deleted });
  const countedOne = (archives, extra = {}) => pick(archiveGate([firstDlv], [first], [firstAck], [], archives, extra));
  return [
    { id: 'none', ...pick(archiveGate([], [], [], [], [])) },
    { id: 'counted-final-archived', ...countedOne(simArchives([[firstSpec, 'counted-final']])) },
    { id: 'returned-history-archived', ...pick(archiveGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [simReturn(firstSpec, 'conditional')], simArchives([[firstSpec, 'returned-history']]))) },
    { id: 'all-counted-archived-unpinned-ruled', ...pick(archiveGate(dlv, all, acks, [], simArchives(specs.map(s => [s, 'counted-final'])), { unpinnedRuled: true })) },
    { id: 'unpinned-unruled-counted20-archived20', ...pick(archiveGate(dlv, all, acks, [], simArchives((returnGate(dlv, all, acks, []).countedIds || []).map(id => [specs.find(s => s.id === id), 'counted-final'])))) },
    { id: 'unpinned-held-returned-archived35-counted20', ...pick(archiveGate(dlv, all, acks, unpinned.map(s => simReturn(s, 'unpinned-held')), simArchives(unpinned.map(s => [s, 'returned-history'])))) },
    { id: 'pending-not-returned-archive-blocked', ...pick(archiveGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [], simArchives([[firstSpec, 'returned-history']]))) },
    { id: 'unacked-archive-blocked', ...pick(archiveGate([firstDlv], [first], [], [], simArchives([[firstSpec, 'counted-final']]))) },
    { id: 'absent-archive-blocked', ...pick(archiveGate([], [], [], [], simArchives([[firstSpec, 'counted-final']]))) },
    { id: 'category-mismatch', ...countedOne(simArchives([[firstSpec, 'returned-history']])) },
    { id: 'category-invalid', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], category: 'everything' }]) },
    { id: 'duplicate-archive-idempotent', ...countedOne([...simArchives([[firstSpec, 'counted-final']]), ...simArchives([[firstSpec, 'counted-final']])]) },
    { id: 'archive-ref-reused-across-receipts', ...pick(archiveGate([firstDlv, dlv[1]], [first, all[1]], [firstAck, acks[1]], [], (() => { const a = simArchives([[firstSpec, 'counted-final'], [specs[1], 'counted-final']]); a[1].archiveRef = a[0].archiveRef; return a; })())) },
    { id: 'hash-chain-broken', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], prevArchiveHash: 'deadbeef0000' }]) },
    { id: 'ruler-self-archive', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], archiver: 'commander' }]) },
    { id: 'archiver-not-registrar', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], archiver: 'james' }]) },
    { id: 'chat-channel-archive', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], channel: 'chat-relay' }]) },
    { id: 'retention-drift', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], retentionDays: 30 }]) },
    { id: 'delete-dual-approval-not-declared', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], deleteApprovalDeclared: false }]) },
    { id: 'night-archive-queued', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], night: true }]) },
    { id: 'offline-archive-queued', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], offline: true }]) },
    { id: 'fingerprint-drift', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], returnFingerprint: 'deadbeef0000' }]) },
    { id: 'unknown-receipt-archive', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], id: 'NOPE' }]) },
    { id: 'credential-key-archive', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], token: 'x' }]) },
    { id: 'closed-claim-archive', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], closedClaim: true }]) },
    { id: 'delete-claim-archive', ...countedOne([{ ...simArchives([[firstSpec, 'counted-final']])[0], deleteClaim: true }]) },
  ];
}
export function buildPackage() {
  const specs = archiveSpecs();
  const p = { title: '采集回执归档前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, channel: CHANNEL, retentionDays: RETENTION_DAYS, categories: ARCHIVE_CATEGORIES, registrar: REGISTRAR,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['归档席=登记席liudi-s3、裁席自归不算（提案）', '可归档2类：已计入approved终局封/已回送作废历史封，类别须与实况对版', 'pending未回送/未确认/未钉held未回送/缺席封抢先归档挡', '归档11字段钉回送规格指纹（提案）', '通道唯一mesh-repo-events、聊天转述不算归档（提案）', '哈希链prevArchiveHash逐封串联（GENESIS起）、断链无效', '重复归档幂等不双计、archiveRef跨封复用无效', '保留期2555天（7年）、到期删除须指挥官+James双批、永不删原件（提案）', '夜里/离线挂队不连环重试、不计归档', '归档≠已销账≠已删除≠下批自动解锁'],
    scenes: scenes(), trueArchived: 0, trueCounted: 0, trueReturned: 0, closed: 0, nextBatchUnlocked: 0, deleted: false, executable: false,
    verdict: 'receipt-archive-precondition-awaiting-archives', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：可归档2类与11字段/通道唯一口径、保留期2555天与双批删除口径、哈希链串联口径、未钉35封回送历史归档标注口径、登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费不删除' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 10 || p.categories?.length !== 2) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc['counted-final-archived']?.archived !== 1 || sc['counted-final-archived']?.counted !== 1) errs.push('scene-counted');
  if (sc['returned-history-archived']?.archived !== 1 || sc['returned-history-archived']?.returned !== 1 || sc['returned-history-archived']?.counted !== 0) errs.push('scene-returned');
  if (sc['all-counted-archived-unpinned-ruled']?.archived !== 65 || sc['all-counted-archived-unpinned-ruled']?.counted !== 65 || sc['all-counted-archived-unpinned-ruled']?.closed !== 0 || sc['all-counted-archived-unpinned-ruled']?.deleted !== false) errs.push('scene-all');
  if (sc['unpinned-held-returned-archived35-counted20']?.archived !== 35 || sc['unpinned-held-returned-archived35-counted20']?.returned !== 35 || sc['unpinned-held-returned-archived35-counted20']?.counted !== 20 || sc['unpinned-held-returned-archived35-counted20']?.held !== 45) errs.push('scene-unpinned');
  if (sc['duplicate-archive-idempotent']?.archived !== 1 || sc['duplicate-archive-idempotent']?.duplicateArchives !== 1) errs.push('scene-duplicate');
  if (sc['night-archive-queued']?.queued !== 1 || sc['night-archive-queued']?.archived !== 0 || sc['offline-archive-queued']?.queued !== 1) errs.push('scene-queued');
  for (const id of ['pending-not-returned-archive-blocked', 'unacked-archive-blocked', 'absent-archive-blocked', 'category-mismatch', 'category-invalid', 'archive-ref-reused-across-receipts', 'hash-chain-broken', 'ruler-self-archive', 'archiver-not-registrar', 'chat-channel-archive', 'retention-drift', 'delete-dual-approval-not-declared', 'fingerprint-drift', 'unknown-receipt-archive', 'credential-key-archive', 'closed-claim-archive', 'delete-claim-archive'])
    if (!sc[id]?.invalidArchives) errs.push(`scene-${id}`);
  if (p.trueArchived !== 0 || p.trueCounted !== 0 || p.trueReturned !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.deleted || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执归档前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封归档规格，可归档2类（已计入终局封/已回送历史封），归档席提案=登记席、裁席自归不算，通道唯一信即门铃仓内信件，哈希链逐封串联，保留期2555天提案、删除双批、永不删原件，夜里/离线挂队。未钉35封held回送后作历史封归档35、计入仍20、held45（归档标注不改计入）。\n\n真归档0、真计入0、真回送0、三锁0/17、登记0/83、price=null。归档≠已销账≠已删除。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--archive', '--delete'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真归档不删除'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-archive-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-archive-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
