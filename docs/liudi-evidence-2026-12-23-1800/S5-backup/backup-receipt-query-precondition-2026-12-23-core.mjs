// 接口卡五栏：归件=器官backup｜功能=备份回执查询前置包(27封回执只读查询:查询席/范围/字段白名单/限速分页,只读本地)｜输入=真调用archiveSpecs/archiveGate(回执归档前置)+REGISTRAR｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真查询生产、不真登记、不真写、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:投递/到场/确认/回送/归档只判流转与终局留存——回执查询面无实算:谁能查(登记席全查vs裁席只查本席vs
// 公开查)、查单封/按批/按状态/汇总各返回什么、返回字段白名单怎样防凭证与证据内容外泄、越席查他人保留域封
// 怎样挡、席位不一致6封查询显什么状态、查询会不会改状态(ack/计入/归档)、重复查询幂等、限速与分页上限、
// 未知封/未知状态怎样回,无一处实算;同名件施工前文件0、开关账「回执查询」命中0。
// 本包真调用上游archiveGate得archived/counted/pending/awaitingAck/held/returned集派生逐封状态,
// 不复制流转判定、不改上游本体。诚实口径:查询≠已确认≠已计入≠已归档≠已关闭≠四证齐(仍0/4);
// executable恒false;查询只读不改任何状态不产生ack;公开查询一律挡;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archiveSpecs, archiveGate } from './backup-receipt-archive-precondition-2026-12-23-core.mjs';
import { deliverySpecs } from './backup-receipt-delivery-precondition-2026-12-23-core.mjs';
import { confirmationSpecs, ACK_TYPE } from './backup-receipt-confirmation-precondition-2026-12-23-core.mjs';
import { ARRIVAL_CHANNEL } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { receiptSpecs, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const QUERY_SEATS = [REGISTRAR, 'commander', 'james']; // 提案:登记席全查,裁席只查本席明细+全汇总,公开不查
export const QUERY_TYPES = ['by-id', 'by-batch', 'by-state', 'summary'];
export const QUERY_STATES = ['archived', 'counted', 'returned', 'pending', 'awaiting-ack', 'held', 'not-arrived'];
export const RESULT_FIELDS = ['id', 'layer', 'rulerSeat', 'dispatchBatch', 'seatConsistent', 'state'];
export const MAX_PAGE_SIZE = 10; // 提案:单页上限10,防整表拖走
export const RATE_LIMIT_PER_SEAT = 60; // 提案:同席单批查询上限60,超限挡不连环重试
export function querySpecs() {
  return archiveSpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, channel: ARRIVAL_CHANNEL,
      querySeats: QUERY_SEATS, queryTypes: QUERY_TYPES, resultFields: RESULT_FIELDS,
      maxPageSize: MAX_PAGE_SIZE, rateLimitPerSeat: RATE_LIMIT_PER_SEAT,
      registrarFullDetail: true, rulerOwnDetailOnly: true, publicQueryDenied: true,
      summaryCountsOnlyForRulers: true, queryReadOnlyNoStateChange: true,
      queryNeverAcks: true, duplicateQueryIdempotent: true,
      seatMismatchStateVisibleHeld: !s.seatConsistent,
      archiveSpecHash: s.specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateQuerySpec(spec) {
  const errs = [], want = querySpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (JSON.stringify(spec.querySeats) !== JSON.stringify(QUERY_SEATS)) errs.push(`${spec.id}:seats-drift`);
  if (JSON.stringify(spec.queryTypes) !== JSON.stringify(QUERY_TYPES)) errs.push(`${spec.id}:types-drift`);
  if (JSON.stringify(spec.resultFields) !== JSON.stringify(RESULT_FIELDS)) errs.push(`${spec.id}:fields-drift`);
  if (spec.maxPageSize !== MAX_PAGE_SIZE || spec.rateLimitPerSeat !== RATE_LIMIT_PER_SEAT) errs.push(`${spec.id}:limit-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (!spec.registrarFullDetail || !spec.rulerOwnDetailOnly || !spec.publicQueryDenied || !spec.summaryCountsOnlyForRulers || !spec.queryReadOnlyNoStateChange || !spec.queryNeverAcks || !spec.duplicateQueryIdempotent)
    errs.push(`${spec.id}:query-clause-missing`);
  if (spec.seatMismatchStateVisibleHeld !== want.seatMismatchStateVisibleHeld) errs.push(`${spec.id}:seat-held-drift`);
  if (spec.archiveSpecHash !== want.archiveSpecHash) errs.push(`${spec.id}:archive-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.queried === true) errs.push('claim-forbidden');
  return errs;
}
// 逐封状态派生:真调用archiveGate,优先级archived>counted>returned>pending>awaiting-ack>held>not-arrived
export function receiptStates(opts = {}) {
  const g = archiveGate(opts);
  const idsOf = arr => new Set((arr ?? []).map(x => (typeof x === 'string' ? x : x?.id)).filter(Boolean));
  const archived = new Set(g.archived), returned = new Set(g.returned);
  const pending = idsOf(g.pending), awaiting = idsOf(g.awaitingAck);
  const held = new Set([...idsOf(g.held), ...idsOf(g.quarantined)]);
  const counted = new Set(g.archivableCounted);
  const states = {};
  for (const s of querySpecs()) {
    states[s.id] = archived.has(s.id) ? 'archived'
      : counted.has(s.id) ? 'counted'
      : returned.has(s.id) ? 'returned'
      : pending.has(s.id) ? 'pending'
      : awaiting.has(s.id) ? 'awaiting-ack'
      : held.has(s.id) ? 'held' : 'not-arrived';
  }
  return { states, gate: g };
}
// 查询闸(干跑投影):逐件过查询层(席位∩类型∩范围∩分页∩限速∩queryRef唯一∩只读声明),
// 结果行只出白名单字段;查询不改状态,前后counted/archived须一致。
export function queryGate({ queries = [], archives = [], returns = [], deliveries = [], acks = [], dispatchedIds = [], watermark = 0, seatRuled = false } = {}) {
  const specs = querySpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const { states, gate } = receiptStates({ archives, returns, deliveries, acks, dispatchedIds, watermark, seatRuled });
  const row = s => ({ id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch, seatConsistent: s.seatConsistent, state: states[s.id] });
  const visible = (seat, s) => seat === REGISTRAR || seat === s.rulerSeat;
  const invalid = [], duplicates = [], results = [], seenRef = new Map(), perSeat = {};
  for (const q of queries) {
    if (q?.queryRef && seenRef.has(q.queryRef)) {
      if (seenRef.get(q.queryRef) === JSON.stringify([q.querierSeat, q.queryType, q.targetId ?? null, q.batch ?? null, q.state ?? null])) {
        duplicates.push({ queryRef: q.queryRef, why: 'duplicate-query-idempotent' }); continue;
      }
      invalid.push({ queryRef: q.queryRef, why: 'query-ref-reused-different-query' }); continue;
    }
    const errs = [];
    for (const k of Object.keys(q ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    if (q?.mutate === true || q?.ack === true || q?.close === true || q?.delete === true) errs.push('query-must-be-readonly');
    if (!QUERY_SEATS.includes(q?.querierSeat)) errs.push(q?.querierSeat === 'public' ? 'public-query-denied' : 'querier-seat-unknown');
    if (!QUERY_TYPES.includes(q?.queryType)) errs.push('query-type-invalid');
    const pageSize = q?.pageSize ?? MAX_PAGE_SIZE, page = q?.page ?? 1;
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) errs.push('page-size-over-limit');
    if (!Number.isInteger(page) || page < 1) errs.push('page-invalid');
    if (!q?.queryRef) errs.push('query-ref-missing');
    let rows = null, summary = null;
    if (!errs.length) {
      perSeat[q.querierSeat] = (perSeat[q.querierSeat] ?? 0) + 1;
      if (perSeat[q.querierSeat] > RATE_LIMIT_PER_SEAT) errs.push('rate-limit-exceeded');
    }
    if (!errs.length && q.queryType === 'by-id') {
      const s = byId.get(q.targetId);
      if (!s) errs.push('unknown-receipt');
      else if (!visible(q.querierSeat, s)) errs.push('cross-seat-detail-denied');
      else if (q.archiveSpecHash !== s.archiveSpecHash) errs.push('archive-hash-drift');
      else rows = [row(s)];
    } else if (!errs.length && q.queryType === 'by-batch') {
      if (!specs.some(s => s.dispatchBatch === q.batch)) errs.push('unknown-batch');
      else rows = specs.filter(s => s.dispatchBatch === q.batch && visible(q.querierSeat, s)).map(row);
    } else if (!errs.length && q.queryType === 'by-state') {
      if (!QUERY_STATES.includes(q.state)) errs.push('unknown-state');
      else rows = specs.filter(s => states[s.id] === q.state && visible(q.querierSeat, s)).map(row);
    } else if (!errs.length && q.queryType === 'summary') {
      summary = Object.fromEntries(QUERY_STATES.map(st => [st, specs.filter(s => states[s.id] === st).length]));
      rows = [];
    }
    if (errs.length) { invalid.push({ queryRef: q?.queryRef ?? null, why: errs.join('+') }); continue; }
    seenRef.set(q.queryRef, JSON.stringify([q.querierSeat, q.queryType, q.targetId ?? null, q.batch ?? null, q.state ?? null]));
    const total = rows.length;
    results.push({ queryRef: q.queryRef, querierSeat: q.querierSeat, queryType: q.queryType,
      total, page, pageSize, rows: rows.slice((page - 1) * pageSize, page * pageSize), summary });
  }
  return { queries: queries.length, results, invalid, duplicates, states,
    counted: gate.counted, archived: gate.archived.length,
    fullChainCounted: gate.fullChainCounted, closed: false, executable: false };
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
const simArchive = (s, i, prev = 'GENESIS') => ({
  id: s.id, originalLetterRef: 'SIM-ONLY-arrival-' + s.id, archiveRef: 'SIM-ONLY-archive-' + s.id,
  archiveClass: 'counted-final', channel: ARRIVAL_CHANNEL, archiverSeat: REGISTRAR, archivedSeq: 300 + i + 1,
  prevArchiveHash: prev, retentionDays: 2555, deleteRequiresDualApproval: true,
  returnSpecHash: archiveSpecs().find(x => x.id === s.id).returnSpecHash, simOnly: true,
});
const chainArchives = specs => {
  let tip = 'GENESIS';
  return specs.map((s, i) => { const a = simArchive(s, i, tip); tip = sha(tip + '|' + a.id + '|' + a.archiveRef).slice(0, 12); return a; });
};
export async function buildQuery() {
  const specs = querySpecs(), all = simDeliveries(), acks = simAcks(), allIds = specs.map(s => s.id);
  const full = { deliveries: all, acks, dispatchedIds: allIds, seatRuled: true, archives: chainArchives(specs) };
  const unruled = { deliveries: all, acks, dispatchedIds: allIds };
  const jamesOne = specs.find(s => s.rulerSeat === 'james'), cmdOne = specs.find(s => s.rulerSeat === 'commander');
  const mismatchOne = specs.find(s => !s.seatConsistent);
  const Q = (over = {}) => ({ queryRef: 'SIM-ONLY-q1', querierSeat: REGISTRAR, queryType: 'summary', simOnly: true, ...over });
  const byId = (s, seat = REGISTRAR) => Q({ queryType: 'by-id', targetId: s.id, querierSeat: seat, archiveSpecHash: s.archiveSpecHash });
  const A = (name, opts) => { const r = queryGate(opts);
    return { name, counted: r.counted, archived: r.archived,
      results: r.results.map(x => ({ queryType: x.queryType, total: x.total, rows: x.rows.length, summary: x.summary, states: x.rows.map(y => y.state) })),
      invalid: r.invalid, duplicates: r.duplicates.length, full: r.fullChainCounted }; };
  const scenes = [
    A('no-query', {}),
    A('registrar-summary-empty', { queries: [Q()] }),
    A('registrar-by-id-not-arrived', { queries: [byId(specs[0])] }),
    A('all-archived-summary', { ...full, queries: [Q()] }),
    A('registrar-by-state-archived-page1', { ...full, queries: [Q({ queryType: 'by-state', state: 'archived' })] }),
    A('registrar-by-state-archived-page3', { ...full, queries: [Q({ queryType: 'by-state', state: 'archived', page: 3 })] }),
    A('commander-own-by-id', { ...full, queries: [byId(cmdOne, 'commander')] }),
    A('james-own-by-id', { ...full, queries: [byId(jamesOne, 'james')] }),
    A('commander-cross-james-denied', { ...full, queries: [byId(jamesOne, 'commander')] }),
    A('james-cross-commander-denied', { ...full, queries: [byId(cmdOne, 'james')] }),
    A('public-denied', { queries: [Q({ querierSeat: 'public' })] }),
    A('unknown-seat-denied', { queries: [Q({ querierSeat: 'stranger' })] }),
    A('commander-by-batch-filtered-own', { ...full, queries: [Q({ querierSeat: 'commander', queryType: 'by-batch', batch: 2 })] }),
    A('registrar-by-batch-all', { ...full, queries: [Q({ queryType: 'by-batch', batch: 3 })] }),
    A('seat-mismatch-held-visible', { ...unruled, queries: [byId(mismatchOne)] }),
    A('duplicate-query-idempotent', { queries: [Q(), Q()] }),
    A('query-ref-reused-different', { queries: [Q(), Q({ queryType: 'by-batch', batch: 1 })] }),
    A('page-size-over-limit', { queries: [Q({ pageSize: MAX_PAGE_SIZE + 1 })] }),
    A('rate-limit-exceeded', { queries: Array.from({ length: RATE_LIMIT_PER_SEAT + 1 }, (_, i) => Q({ queryRef: 'SIM-ONLY-q' + i })) }),
    A('unknown-receipt', { queries: [Q({ queryType: 'by-id', targetId: 'RULING-S99', archiveSpecHash: 'x' })] }),
    A('unknown-state', { queries: [Q({ queryType: 'by-state', state: 'lost' })] }),
    A('unknown-batch', { queries: [Q({ queryType: 'by-batch', batch: 99 })] }),
    A('mutate-query-denied', { queries: [Q({ mutate: true })] }),
    A('credential-field-invalid', { queries: [Q({ secret: 'SIM' })] }),
    A('hash-drift-denied', { queries: [{ ...byId(specs[0]), archiveSpecHash: 'deadbeef0000' }] }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-query-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    channel: ARRIVAL_CHANNEL, querySeats: QUERY_SEATS, queryTypes: QUERY_TYPES,
    queryStates: QUERY_STATES, resultFields: RESULT_FIELDS,
    maxPageSize: MAX_PAGE_SIZE, rateLimitPerSeat: RATE_LIMIT_PER_SEAT,
    totalReceipts: specs.length,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateQuerySpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: archiveGate({}).counted,
    trueQueries: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'receipt-query-precondition-awaiting-queries',
    boundary: '查询≠已确认≠已计入≠已归档≠已关闭≠四证齐(仍0/4);登记席全查明细,裁席只查本席明细加全汇总计数,公开查询一律挡,结果只出白名单字段不带凭证与证据内容,查询只读不改状态不产生ack,重复查询幂等,单页上限10与同席限速60提案,席位不一致6封未裁查询显held待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
}
export function validateQuery(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (JSON.stringify(d.querySeats) !== JSON.stringify(QUERY_SEATS)) errs.push('查询席漂移');
  if (JSON.stringify(d.resultFields) !== JSON.stringify(RESULT_FIELDS)) errs.push('字段白名单漂移');
  if (d.maxPageSize !== MAX_PAGE_SIZE || d.rateLimitPerSeat !== RATE_LIMIT_PER_SEAT) errs.push('限速分页漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-query']?.results.length !== 0 || sc['no-query']?.counted !== 0) errs.push('基础场景漂移');
  if (sc['registrar-summary-empty']?.results[0]?.summary?.['not-arrived'] !== 27) errs.push('空汇总漂移');
  if (sc['registrar-by-id-not-arrived']?.results[0]?.states[0] !== 'not-arrived') errs.push('单封未到场漂移');
  if (sc['all-archived-summary']?.results[0]?.summary?.archived !== 27 || sc['all-archived-summary']?.counted !== 27) errs.push('全归档汇总漂移');
  if (sc['registrar-by-state-archived-page1']?.results[0]?.total !== 27 || sc['registrar-by-state-archived-page1']?.results[0]?.rows !== 10) errs.push('分页1漂移');
  if (sc['registrar-by-state-archived-page3']?.results[0]?.rows !== 7) errs.push('分页3漂移');
  if (sc['commander-own-by-id']?.results[0]?.states[0] !== 'archived') errs.push('指挥官查本席漂移');
  if (sc['james-own-by-id']?.results[0]?.states[0] !== 'archived') errs.push('James查本席漂移');
  if (sc['commander-by-batch-filtered-own']?.results[0]?.total !== 0) errs.push('批2指挥官过滤漂移');
  if (sc['registrar-by-batch-all']?.results[0]?.total !== 9) errs.push('登记席按批漂移');
  if (sc['seat-mismatch-held-visible']?.results[0]?.states[0] !== 'held') errs.push('席位不一致held漂移');
  if (sc['duplicate-query-idempotent']?.results.length !== 1 || sc['duplicate-query-idempotent']?.duplicates !== 1) errs.push('重复查询双查');
  if (sc['rate-limit-exceeded']?.results.length !== RATE_LIMIT_PER_SEAT || !sc['rate-limit-exceeded']?.invalid.length) errs.push('限速漂移');
  for (const n of ['commander-cross-james-denied', 'james-cross-commander-denied', 'public-denied',
    'unknown-seat-denied', 'query-ref-reused-different', 'page-size-over-limit',
    'unknown-receipt', 'unknown-state', 'unknown-batch', 'mutate-query-denied',
    'credential-field-invalid', 'hash-drift-denied'])
    if (!sc[n]?.invalid?.length) errs.push(n + '未挡');
  if (d.trueQueries || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执查询前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封查询规格(登记席全查/裁席本席明细+汇总/公开挡,字段白名单${d.resultFields.join('/')},单页≤${d.maxPageSize}限速${d.rateLimitPerSeat}提案,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真查询0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})未裁显held、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query'].includes(x))) {
    console.error('拒绝:回执查询前置包只读本地不派发不真查询生产不登记不真写'); process.exit(2);
  }
  const d = await buildQuery();
  const errs = validateQuery(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-query-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-query-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:results${s.results.length}/counted${s.counted}/archived${s.archived}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
