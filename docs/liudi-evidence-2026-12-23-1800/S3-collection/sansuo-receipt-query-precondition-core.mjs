// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执归档前置archiveSpecs()65封+archiveGate()真调用判计入/回送/归档集、投递前置deliveryGate()判held集；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除
// ③输出: 采集回执查询前置包——谁能查（登记席全查/指挥官本席明细+汇总/James只汇总/公开挡）、汇总/明细/按状态/按层各返回什么、字段白名单防凭证与证据内容外泄、越席查明细怎样挡、未钉held封显什么状态、查询改不改状态、重复幂等、限速分页、未知状态/层怎样回
// ④唯一操作人: liudi-s3（登记席查询）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真查询0、真计入0、真归档0、完整三锁0/17、登记0/83如实标，查询≠已计入≠已销账≠下批解锁
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archiveSpecs, archiveGate, RETENTION_DAYS } from './sansuo-receipt-archive-precondition-core.mjs';
import { deliverySpecs, deliveryGate, REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs } from './sansuo-receipt-confirmation-precondition-core.mjs';
import { returnSpecs } from './sansuo-receipt-return-precondition-core.mjs';
import { CHANNEL } from './sansuo-receipt-arrival-precondition-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
export const QUERY_STATES = ['archived', 'counted', 'returned', 'held', 'pending', 'awaiting-ack', 'not-arrived'];
export const RESULT_FIELDS = ['id', 'layer', 'kind', 'rulerSeat', 'pinnedToSlip', 'state']; // 提案白名单：不带凭证与证据内容
export const PAGE_CAP = 10; // 提案单页上限，未裁
export const RATE_CAP = 60; // 提案同席限速，未裁
let cache = null;
export function querySpecs() {
  if (cache) return cache;
  cache = archiveSpecs().map(s => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      seq: s.seq, registrar: REGISTRAR, states: QUERY_STATES, resultFields: RESULT_FIELDS,
      queryFields: ['queryRef', 'querier', 'type', 'state', 'layer', 'page', 'pageSize', 'archiveFingerprint'],
      archiveFingerprint: s.fingerprint, onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
// 查询闸：真调用archiveGate得计入/回送/归档集、deliveryGate得held集，逐封派生状态；查询只读不改状态不产生ack，不复制流转判定
export function queryGate(deliveries = [], arrivals = [], acks = [], returns = [], archives = [], query = {}, opts = {}) {
  const specs = querySpecs();
  const empty = { valid: false, counted: 0, held: 0, returned: 0, archived: 0, total: 0, rows: [], summary: {},
    invalidQueries: [], duplicateQueries: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  if (![deliveries, arrivals, acks, returns, archives].every(Array.isArray) || !query || typeof query !== 'object')
    return { ...empty, invalidQueries: [{ why: 'not-array-or-query' }] };
  const base = archiveGate(deliveries, arrivals, acks, returns, archives, opts);
  const dlv = deliveryGate(deliveries, arrivals, acks, opts);
  const countedIds = new Set(base.countedIds || []), returnedIds = new Set(base.returnedIds || []),
    archivedIds = new Set(base.archivedIds || []), heldIds = new Set(dlv.heldIds || []);
  const arrivalById = new Map(); for (const e of arrivals) if (e?.id && !arrivalById.has(e.id)) arrivalById.set(e.id, e);
  const stateOf = s => archivedIds.has(s.id) ? 'archived' : countedIds.has(s.id) ? 'counted'
    : returnedIds.has(s.id) ? 'returned' : heldIds.has(s.id) ? 'held'
    : !arrivalById.has(s.id) ? 'not-arrived'
    : (arrivalById.get(s.id).decision !== 'approve' || arrivalById.get(s.id).conditional) ? 'pending' : 'awaiting-ack';
  const allRows = specs.map(s => ({ id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip, state: stateOf(s) }));
  const summary = Object.fromEntries(QUERY_STATES.map(st => [st, allRows.filter(r => r.state === st).length]));
  const out = { ...empty, counted: base.counted, held: base.held, returned: base.returned, archived: base.archived, summary };
  const bad = why => ({ ...out, invalidQueries: [{ why }] });
  if (['token', 'password', 'secret', 'apiKey'].some(k => k in query)) return bad('credential-key');
  if (query.price != null || query.chargingClaim || query.closedClaim || query.commercialClaim) return bad('price-closed-or-commercial-claim');
  if (!query.queryRef || !query.querier || !query.type) return bad('query-field-missing');
  if (!['summary', 'detail', 'by-state', 'by-layer'].includes(query.type)) return bad('query-type-invalid');
  if (query.mutate) return bad('query-must-not-mutate');
  if ((query.queryCount ?? 1) > RATE_CAP) return bad('rate-cap-exceeded');
  const seen = opts.seenQueryRefs || {};
  if (seen[query.queryRef] && seen[query.queryRef] !== sha(JSON.stringify([query.querier, query.type, query.state ?? null, query.layer ?? null])))
    return bad('query-ref-reused-for-different-query');
  const duplicateQueries = seen[query.queryRef] ? 1 : 0;
  const detailSeats = { [REGISTRAR]: null, commander: 'commander' }; // null=全查，commander只本席明细；james只汇总
  if (query.type === 'summary') {
    if (![REGISTRAR, 'commander', 'james'].includes(query.querier)) return bad('querier-not-allowed');
    return { ...out, valid: true, total: specs.length, rows: [], duplicateQueries };
  }
  if (!(query.querier in detailSeats)) return bad(query.querier === 'james' ? 'james-summary-only-detail-blocked' : 'querier-not-allowed');
  let rows = detailSeats[query.querier] ? allRows.filter(r => r.rulerSeat === detailSeats[query.querier]) : allRows;
  if (query.type === 'by-state') {
    if (!QUERY_STATES.includes(query.state)) return bad('unknown-state');
    rows = rows.filter(r => r.state === query.state);
  }
  if (query.type === 'by-layer') {
    if (!specs.some(s => s.layer === query.layer)) return bad('unknown-layer');
    rows = rows.filter(r => r.layer === query.layer);
  }
  const pageSize = query.pageSize ?? PAGE_CAP, page = query.page ?? 1;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > PAGE_CAP) return bad('page-size-over-cap');
  if (!Number.isInteger(page) || page < 1 || (rows.length && (page - 1) * pageSize >= rows.length)) return bad('page-out-of-range');
  return { ...out, valid: true, total: rows.length, rows: rows.slice((page - 1) * pageSize, page * pageSize), duplicateQueries };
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
const simArchives = (list) => { let prev = 'GENESIS'; return list.map(([spec, category]) => {
  const as = archiveSpecs().find(s => s.id === spec.id);
  const a = { id: spec.id, letterRef: `SIM-${spec.id}`, archiveRef: `ARC-${spec.id}`, archiver: REGISTRAR,
    category, channel: CHANNEL, retentionDays: RETENTION_DAYS, deleteApprovalDeclared: true,
    prevArchiveHash: prev, returnFingerprint: as.returnFingerprint, registrar: REGISTRAR };
  prev = sha(`${prev}|${a.id}|${a.archiveRef}|${a.category}`); return a; }); };
export function scenes() {
  const specs = querySpecs(), all = simArrivals(specs), acks = simAcks(specs, all), dlv = simDeliveries(specs);
  const first = all[0], firstAck = acks[0], firstDlv = dlv[0], firstSpec = specs[0];
  const q = (querier, type, extra = {}) => ({ queryRef: `Q-${querier}-${type}`, querier, type, ...extra });
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, returned: x.returned, archived: x.archived,
    total: x.total, rows: x.rows.length, summary: x.summary, invalidQueries: x.invalidQueries.length,
    duplicateQueries: x.duplicateQueries, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const fullArchived = simArchives(specs.map(s => [s, 'counted-final']));
  return [
    { id: 'empty-summary', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'summary'))) },
    { id: 'all-archived-summary-unpinned-ruled', ...pick(queryGate(dlv, all, acks, [], fullArchived, q(REGISTRAR, 'summary'), { unpinnedRuled: true })) },
    { id: 'unpinned-unruled-held45-counted20', ...pick(queryGate(dlv, all, acks, [], [], q(REGISTRAR, 'summary'))) },
    { id: 'detail-page1', ...pick(queryGate(dlv, all, acks, [], fullArchived, q(REGISTRAR, 'detail', { page: 1 }), { unpinnedRuled: true })) },
    { id: 'detail-page7-last5', ...pick(queryGate(dlv, all, acks, [], fullArchived, q(REGISTRAR, 'detail', { page: 7 }), { unpinnedRuled: true })) },
    { id: 'commander-detail-own-seat60', ...pick(queryGate(dlv, all, acks, [], [], q('commander', 'detail'))) },
    { id: 'james-summary-only', ...pick(queryGate(dlv, all, acks, [], [], q('james', 'summary'))) },
    { id: 'james-detail-blocked', ...pick(queryGate(dlv, all, acks, [], [], q('james', 'detail'))) },
    { id: 'by-state-held45', ...pick(queryGate(dlv, all, acks, [], [], q(REGISTRAR, 'by-state', { state: 'held' }))) },
    { id: 'by-state-pending1', ...pick(queryGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [], [], q(REGISTRAR, 'by-state', { state: 'pending' }))) },
    { id: 'by-state-awaiting-ack1', ...pick(queryGate([firstDlv], [first], [], [], [], q(REGISTRAR, 'by-state', { state: 'awaiting-ack' }))) },
    { id: 'by-state-returned1', ...pick(queryGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [simReturn(firstSpec, 'conditional')], [], q(REGISTRAR, 'by-state', { state: 'returned' }))) },
    { id: 'by-layer-registration20', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'by-layer', { layer: 'registration' }))) },
    { id: 'duplicate-query-idempotent', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'summary'),
      { seenQueryRefs: { [`Q-${REGISTRAR}-summary`]: sha(JSON.stringify([REGISTRAR, 'summary', null, null])) } })) },
    { id: 'public-query-blocked', ...pick(queryGate([], [], [], [], [], q('public', 'summary'))) },
    { id: 'unknown-querier-blocked', ...pick(queryGate([], [], [], [], [], q('nobody', 'detail'))) },
    { id: 'unknown-state', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'by-state', { state: 'everything' }))) },
    { id: 'unknown-layer', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'by-layer', { layer: 'nope' }))) },
    { id: 'page-out-of-range', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'detail', { page: 8 }))) },
    { id: 'page-size-over-cap', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'detail', { pageSize: 11 }))) },
    { id: 'rate-cap-exceeded', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'summary', { queryCount: 61 }))) },
    { id: 'query-mutate-blocked', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'summary', { mutate: true }))) },
    { id: 'query-ref-reused-different', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'detail'),
      { seenQueryRefs: { [`Q-${REGISTRAR}-detail`]: 'deadbeef0000' } })) },
    { id: 'query-field-missing', ...pick(queryGate([], [], [], [], [], { querier: REGISTRAR, type: 'summary' })) },
    { id: 'credential-key-query', ...pick(queryGate([], [], [], [], [], { ...q(REGISTRAR, 'summary'), token: 'x' })) },
    { id: 'closed-claim-query', ...pick(queryGate([], [], [], [], [], q(REGISTRAR, 'summary', { closedClaim: true }))) },
  ];
}
export function buildPackage() {
  const specs = querySpecs();
  const p = { title: '采集回执查询前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, registrar: REGISTRAR, states: QUERY_STATES, resultFields: RESULT_FIELDS,
    pageCap: PAGE_CAP, rateCap: RATE_CAP,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['查询席分级：登记席liudi-s3全查明细/指挥官本席60封明细+全汇总/James只汇总计数明细挡/公开未知席挡（提案）', '状态7种archived/counted/returned/held/pending/awaiting-ack/not-arrived，未钉held显held不冒充计入', '结果白名单6字段，不带凭证与证据内容（提案）', '查询8字段钉归档规格指纹（提案）', '单页上限10、限速60（提案）', '查询只读不改状态不产生ack、重复查询幂等、queryRef异查复用无效', '未知状态/层/超页/改状态宣称全挡', '查询≠已确认≠已计入≠已归档≠已销账≠下批自动解锁'],
    scenes: scenes(), trueQueries: 0, trueCounted: 0, trueArchived: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-query-precondition-awaiting-queries', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：查询席分级与8字段/查询闸口径、结果白名单6字段、单页10与限速60、查询审计留痕与登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 8 || p.states?.length !== 7) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc['empty-summary']?.summary?.['not-arrived'] !== 65) errs.push('scene-empty');
  if (sc['all-archived-summary-unpinned-ruled']?.archived !== 65 || sc['all-archived-summary-unpinned-ruled']?.summary?.archived !== 65 || sc['all-archived-summary-unpinned-ruled']?.closed !== 0) errs.push('scene-all');
  if (sc['unpinned-unruled-held45-counted20']?.counted !== 20 || sc['unpinned-unruled-held45-counted20']?.held !== 45 || sc['unpinned-unruled-held45-counted20']?.summary?.held !== 45) errs.push('scene-held');
  if (sc['detail-page1']?.total !== 65 || sc['detail-page1']?.rows !== 10 || sc['detail-page7-last5']?.rows !== 5) errs.push('scene-page');
  if (sc['commander-detail-own-seat60']?.total !== 60) errs.push('scene-commander');
  if (sc['by-state-held45']?.total !== 45 || sc['by-layer-registration20']?.total !== 20) errs.push('scene-by');
  if (sc['duplicate-query-idempotent']?.duplicateQueries !== 1 || !sc['duplicate-query-idempotent']?.valid) errs.push('scene-duplicate');
  for (const id of ['james-detail-blocked', 'public-query-blocked', 'unknown-querier-blocked', 'unknown-state', 'unknown-layer', 'page-out-of-range', 'page-size-over-cap', 'rate-cap-exceeded', 'query-mutate-blocked', 'query-ref-reused-different', 'query-field-missing', 'credential-key-query', 'closed-claim-query'])
    if (!sc[id]?.invalidQueries) errs.push(`scene-${id}`);
  if (p.trueQueries !== 0 || p.trueCounted !== 0 || p.trueArchived !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执查询前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封查询规格，查询席分级提案（登记席全查/指挥官本席明细+汇总/James只汇总/公开挡），状态7种含held（未钉未裁held45、计入20，查询显held不冒充计入），结果白名单6字段不带凭证与证据内容，单页10、限速60提案，查询只读不改状态、重复幂等。\n\n真查询0、真计入0、真归档0、三锁0/17、登记0/83、price=null。查询≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--archive', '--delete', '--query'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真查询'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-query-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-query-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
