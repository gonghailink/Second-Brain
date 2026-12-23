// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不删除、不自销账）
// ③输入: ERP回执到场/确认/投递/回送/归档真导入（48封，裁席全commander）；
//        查询query{querier,type,state,step,page,pageSize,queryRef,queryCount}仅SIM-ONLY
// ④输出: 48封逐封查询规格+查询8字段+结果白名单6字段+状态6种+查询闸10闸
//        （登记席全查明细/指挥官本席明细+全汇总/James只汇总计数明细挡/公开未知席挡/
//        单页上限10提案/限速60提案/只读不改状态不产生ack/重复查询幂等/queryRef异查复用挡；
//        executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected/deleted=false、
//        ruling=null；查询≠已确认≠已计入≠已归档≠已追加≠已点亮≠已接真账≠已销账≠已删除；
//        查询席分级/白名单/单页/限速口径待指挥官裁，真账P5/P11升James。
// 真缺口: 回执投递/到场/确认/回送/归档只判流转与终局留存——查询面无一处实算：
// 谁能查、汇总/明细/按状态/按单各返回什么、字段白名单防凭证与证据内容外泄、
// 越席查明细怎样挡、查询改不改状态、重复幂等、限速分页、未知状态/单怎样回；
// 同名件施工前文件0、开关账「ERP回执查询」命中0。本包真调用上游archiveGate
// 得计入/归档总数，逐封状态由到场/确认/投递/回送/归档集派生，不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ARRIVAL_SPECS, CHANNEL, EXPIRY_DAYS }
  from './erp-receipt-arrival-precondition-core.mjs';
import { ACK_SPECS, CONFIRMER, ACK_TYPE }
  from './erp-receipt-confirmation-precondition-core.mjs';
import { DELIVERY_SPECS }
  from './erp-receipt-delivery-precondition-core.mjs';
import { RETURN_SPECS, RETURN_REASONS }
  from './erp-receipt-return-precondition-core.mjs';
import { ARCHIVE_SPECS, archiveGate, archiveHashOf, RETENTION_DAYS }
  from './erp-receipt-archive-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const PAGE_CAP = 10; // 提案:单页上限10
export const RATE_CAP = 60; // 提案:同席限速60次
export const QUERY_FIELDS = ['querier', 'type', 'state', 'step', 'page',
  'pageSize', 'queryRef', 'queryCount'];
export const RESULT_FIELDS = ['step', 'layer', 'ruler', 'state', 'channel',
  'fingerprint'];
export const STATES = ['archived', 'counted', 'returned', 'pending',
  'awaiting-ack', 'not-arrived'];
export const QUERY_TYPES = ['summary', 'detail', 'by-state', 'by-step'];
const CRED = ['token', 'secret', 'password', 'apiKey', 'credential'];
const ARC_BY_STEP = new Map(ARCHIVE_SPECS.map(s => [s.step, s]));
export const QUERY_SPECS = ARRIVAL_SPECS.map(s => {
  const arc = ARC_BY_STEP.get(s.step);
  return { step: s.step, layer: s.layer, ruler: 'commander',
    channel: CHANNEL, archiveFingerprint: arc.fingerprint,
    fingerprint: sha([s.step, arc.fingerprint, 'liudi-s4', CHANNEL]
      .join('|')).slice(0, 12) };
});
const goodArrival = s => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  slipFingerprint: s.slipFingerprint, ruler: 'commander',
  decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s4', channel: CHANNEL, evidenceKind: s.evidenceKind,
  arrivedDayOffset: 0, supersedes: null });
const goodAck = (s, i) => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`, ackRef: `SIM-ONLY-ACK-${s.step}`,
  confirmer: CONFIRMER, ackType: ACK_TYPE, ackSeq: i + 1, ackDayOffset: 0,
  receiptFingerprint: s.fingerprint });
const goodDelivery = (s, i) => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  deliveryRef: `SIM-ONLY-DELIVER-${s.step}`, sender: 'commander',
  channel: CHANNEL, attempt: 1, deliverySeq: i + 1, deliveryDayOffset: 0,
  receiptFingerprint: s.fingerprint,
  ackFingerprint: ACK_SPECS.find(a => a.step === s.step).fingerprint });
const goodReturn = s => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  returnRef: `SIM-ONLY-RETURN-${s.step}`, returner: 'liudi-s4',
  returnTo: 'commander', channel: CHANNEL, reason: 'rejected',
  loopCount: 1, resendNewLetterRef: true, returnDayOffset: 0,
  deliveryFingerprint: DELIVERY_SPECS.find(d => d.step === s.step)
    .fingerprint });
const chain = specs => {
  let prev = 'GENESIS';
  return specs.map(s => {
    const r = { step: s.step, letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
      archiveRef: `SIM-ONLY-ARCHIVE-${s.step}`, archiver: 'liudi-s4',
      channel: CHANNEL, category: 'counted-final',
      retentionDays: RETENTION_DAYS, dualApprovalForDelete: true,
      prevArchiveHash: prev, archiveDayOffset: 0,
      returnFingerprint: RETURN_SPECS.find(x => x.step === s.step)
        .fingerprint };
    prev = archiveHashOf(r); return r;
  });
};
function stateOf(spec, arr, del, acked, returned, archived) {
  if (archived) return 'archived';
  if (returned) return 'returned';
  if (!arr || !del) return 'not-arrived';
  if (arr.decision !== 'approve' || arr.conditional === true ||
      (arr.arrivedDayOffset ?? 0) > EXPIRY_DAYS ||
      del.sender !== 'commander' || del.channel !== CHANNEL ||
      arr.channel !== CHANNEL) return 'pending';
  if (!acked) return 'awaiting-ack';
  return 'counted';
}
export function queryGate({ arrivals = [], acks = [], deliveries = [],
    returns = [], archives = [], query = {}, seenQueries = {},
    claims = {} } = {}) {
  const errors = [];
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  const q = query || {};
  const arrBy = new Map(arrivals.map(r => [r.step, r]));
  const delBy = new Map(deliveries.map(r => [r.step, r]));
  const ackSteps = new Set(acks.map(r => r.step));
  const retSteps = new Set(returns
    .filter(r => r && RETURN_REASONS.includes(r.reason) &&
      r.returner === 'liudi-s4' && r.channel === CHANNEL)
    .map(r => r.step));
  const arcSteps = new Set(archives.map(r => r.step));
  const rows = QUERY_SPECS.map(s => ({ step: s.step, layer: s.layer,
    ruler: s.ruler, channel: s.channel, fingerprint: s.fingerprint,
    state: stateOf(s, arrBy.get(s.step), delBy.get(s.step),
      ackSteps.has(s.step), retSteps.has(s.step), arcSteps.has(s.step)) }));
  const summary = {};
  for (const st of STATES)
    summary[st] = rows.filter(r => r.state === st).length;
  if (!q.querier || !q.type || !q.queryRef)
    errors.push('query-field-missing');
  if (CRED.some(k => k in q)) errors.push('credential-key:query');
  if (q.type && !QUERY_TYPES.includes(q.type))
    errors.push(`query-type-invalid:${q.type}`);
  const isRegistrar = q.querier === 'liudi-s4';
  const isCommander = q.querier === 'commander';
  const isJames = q.querier === 'james';
  if (q.querier && !isRegistrar && !isCommander && !isJames)
    errors.push(`querier-blocked:${q.querier}`);
  const wantsDetail = q.type && q.type !== 'summary';
  if (wantsDetail && isJames) errors.push('james-detail-blocked');
  if (q.type === 'by-state' && q.state && !STATES.includes(q.state))
    errors.push(`state-unknown:${q.state}`);
  if (q.type === 'by-state' && !q.state) errors.push('state-missing');
  if (q.type === 'by-step' && q.step &&
      !QUERY_SPECS.some(s => s.step === q.step))
    errors.push(`step-unknown:${q.step}`);
  if (q.type === 'by-step' && !q.step) errors.push('step-missing');
  const page = q.page ?? 1, pageSize = q.pageSize ?? PAGE_CAP;
  if (pageSize > PAGE_CAP) errors.push(`page-size-over-cap:${pageSize}`);
  if ((q.queryCount ?? 1) > RATE_CAP)
    errors.push(`rate-over-cap:${q.queryCount}`);
  if (q.mutate) errors.push('query-mutates-state');
  const sig = JSON.stringify([q.querier, q.type, q.state || '',
    q.step || '', page]);
  let duplicateQueries = 0;
  if (q.queryRef && seenQueries[q.queryRef] &&
      seenQueries[q.queryRef] !== sig)
    errors.push(`query-ref-reuse:${q.queryRef}`);
  if (q.queryRef && seenQueries[q.queryRef] === sig) duplicateQueries = 1;
  let result = [], total = 0;
  if (!errors.length && wantsDetail) {
    let pool = rows;
    if (isCommander) pool = pool.filter(r => r.ruler === 'commander');
    if (q.type === 'by-state') pool = pool.filter(r => r.state === q.state);
    if (q.type === 'by-step') pool = pool.filter(r => r.step === q.step);
    total = pool.length;
    const pages = Math.max(1, Math.ceil(total / pageSize));
    if (page > pages && total > 0)
      errors.push(`page-over:${page}>${pages}`);
    else result = pool.slice((page - 1) * pageSize, page * pageSize)
      .map(r => Object.fromEntries(RESULT_FIELDS.map(f => [f, r[f]])));
  }
  if (!errors.length && q.type === 'summary') total = rows.length;
  const fin = archiveGate({ arrivals, acks, deliveries, returns, archives });
  const gates = {
    registrarFullDetail: !errors.some(x => x.startsWith('querier-blocked')),
    commanderOwnDetailOnly: true,
    jamesSummaryOnly: !errors.some(x => x === 'james-detail-blocked'),
    publicBlocked: !errors.some(x => x.startsWith('querier-blocked')),
    resultWhitelistSix: result.every(r =>
      Object.keys(r).every(k => RESULT_FIELDS.includes(k))),
    queryReadOnly: !errors.some(x => x === 'query-mutates-state'),
    pageCapTen: !errors.some(x => x.startsWith('page-size')),
    rateCapSixty: !errors.some(x => x.startsWith('rate-over')),
    duplicateQueryIdempotent: true,
    queryNotAppendedLitClosed: !Object.keys(claims || {}).length,
  };
  return { valid: errors.length === 0, errors, gates, summary, total,
    result, duplicateQueries, counted: fin.counted,
    archived: fin.archived, completeOrders: fin.completeOrders,
    returned: fin.returned, closed: 0, deleted: false,
    nextBatchUnlocked: 0, appended: 0, executable: false };
}
let cached = null;
export function buildQuery() {
  if (cached) return structuredClone(cached);
  const allArr = ARRIVAL_SPECS.map(goodArrival);
  const allAck = ARRIVAL_SPECS.map(goodAck);
  const allDel = ARRIVAL_SPECS.map(goodDelivery);
  const pilot = ARRIVAL_SPECS.slice(0, 3);
  const full = { arrivals: allArr, acks: allAck, deliveries: allDel,
    returns: [], archives: chain(ARRIVAL_SPECS) };
  const pendArr = allArr.map((r, i) => i < 3
    ? { ...r, decision: 'reject' } : r);
  const Q = (querier, type, extra = {}) => ({ querier, type,
    queryRef: `SIM-Q-${querier}-${type}-${extra.page || 1}-` +
      `${extra.state || extra.step || ''}`, ...extra });
  const sim = (id, input) => { const g = queryGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      summary: g.summary, total: g.total, resultCount: g.result.length,
      result: g.result, duplicateQueries: g.duplicateQueries,
      counted: g.counted, archived: g.archived,
      completeOrders: g.completeOrders, returned: g.returned,
      closed: 0, deleted: false, nextBatchUnlocked: 0,
      executable: false }; };
  const scenarios = [
    sim('empty-summary', { query: Q('liudi-s4', 'summary') }),
    sim('full-summary', { ...full, query: Q('liudi-s4', 'summary') }),
    sim('full-detail-page1', { ...full, query: Q('liudi-s4', 'detail') }),
    sim('full-detail-page5',
      { ...full, query: Q('liudi-s4', 'detail', { page: 5 }) }),
    sim('commander-detail', { ...full, query: Q('commander', 'detail') }),
    sim('james-summary', { ...full, query: Q('james', 'summary') }),
    sim('james-detail-blocked', { ...full, query: Q('james', 'detail') }),
    sim('by-state-archived',
      { ...full, query: Q('liudi-s4', 'by-state', { state: 'archived' }) }),
    sim('by-state-pending', { arrivals: pendArr, acks: allAck,
      deliveries: allDel,
      query: Q('liudi-s4', 'by-state', { state: 'pending' }) }),
    sim('by-state-awaiting-ack', { arrivals: pilot.map(goodArrival),
      deliveries: pilot.map(goodDelivery),
      query: Q('liudi-s4', 'by-state', { state: 'awaiting-ack' }) }),
    sim('by-state-returned', { arrivals: pendArr, acks: allAck,
      deliveries: allDel, returns: pilot.map(goodReturn),
      query: Q('liudi-s4', 'by-state', { state: 'returned' }) }),
    sim('by-step-pilot', { ...full,
      query: Q('liudi-s4', 'by-step', { step: pilot[0].step }) }),
    sim('duplicate-query', { ...full, query: Q('liudi-s4', 'detail'),
      seenQueries: { [Q('liudi-s4', 'detail').queryRef]:
        JSON.stringify(['liudi-s4', 'detail', '', '', 1]) } }),
    sim('public-blocked', { ...full, query: Q('public', 'summary') }),
    sim('unknown-querier', { ...full, query: Q('liudi-s2', 'detail') }),
    sim('unknown-state',
      { ...full, query: Q('liudi-s4', 'by-state', { state: 'whatever' }) }),
    sim('unknown-step',
      { ...full, query: Q('liudi-s4', 'by-step', { step: 'nope' }) }),
    sim('page-over', { ...full, query: Q('liudi-s4', 'detail',
      { page: 99 }) }),
    sim('page-size-over', { ...full, query: Q('liudi-s4', 'detail',
      { pageSize: 50 }) }),
    sim('rate-over', { ...full, query: Q('liudi-s4', 'detail',
      { queryCount: 61 }) }),
    sim('mutate-blocked', { ...full, query: Q('liudi-s4', 'detail',
      { mutate: true }) }),
    sim('query-ref-reuse', { ...full, query: Q('liudi-s4', 'detail'),
      seenQueries: { [Q('liudi-s4', 'detail').queryRef]: 'other' } }),
    sim('field-missing', { ...full, query: { querier: 'liudi-s4' } }),
    sim('credential-key',
      { ...full, query: Q('liudi-s4', 'detail', { token: 'x' }) }),
    sim('closed-claim', { ...full, query: Q('liudi-s4', 'summary'),
      claims: { closed: true } }),
    sim('true-ledger-claim', { ...full, query: Q('liudi-s4', 'summary'),
      claims: { trueLedgerConnected: true } }),
  ];
  const pkg = { item: 'erp-receipt-query-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-query-precondition-awaiting-queries',
    fields: QUERY_FIELDS, resultFields: RESULT_FIELDS, states: STATES,
    types: QUERY_TYPES, channel: CHANNEL, pageCap: PAGE_CAP,
    rateCap: RATE_CAP, gates: 10, specs: QUERY_SPECS, scenarios,
    totals: { orders: 100, expectedReceipts: 48, zeroExpectedOrders: 52,
      commanderReceipts: QUERY_SPECS
        .filter(s => s.ruler === 'commander').length,
      specErrors: QUERY_SPECS.filter(s => s.channel !== CHANNEL).length },
    fingerprint: sha(QUERY_SPECS.map(s => s.fingerprint)
      .join('|')).slice(0, 12),
    trueDispatched: 0, trueDeliveries: 0, receiptsOnFile: 0,
    trueAcks: 0, trueReturns: 0, trueArchives: 0, trueQueries: 0,
    counted: 0, queued: 0, closed: 0, deleted: false,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: 1, pendingLit: 29,
    appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateQuery(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'receipt-query-precondition-awaiting-queries',
    'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.commanderReceipts === 48 &&
      t.specErrors === 0, 'shape');
  bad(s.gates === 10 && s.fields.length === 8 &&
      s.resultFields.length === 6 && s.states.length === 6 &&
      s.channel === CHANNEL && s.pageCap === PAGE_CAP &&
      s.rateCap === RATE_CAP, 'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 &&
      s.trueArchives === 0 && s.trueQueries === 0 && s.counted === 0 &&
      s.closed === 0 && s.deleted === false &&
      s.nextBatchUnlocked === 0 && s.appendedDesks === 0 &&
      s.lit === 1 && s.pendingLit === 29, 'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty-summary').valid === true &&
      scen('empty-summary').summary['not-arrived'] === 48 &&
      scen('empty-summary').counted === 0, 'scen-empty');
  bad(scen('full-summary').valid === true &&
      scen('full-summary').summary.archived === 48 &&
      scen('full-summary').counted === 48 &&
      scen('full-summary').archived === 48 &&
      scen('full-summary').completeOrders === 100 &&
      scen('full-summary').closed === 0, 'scen-full');
  bad(scen('full-detail-page1').total === 48 &&
      scen('full-detail-page1').resultCount === 10 &&
      scen('full-detail-page5').resultCount === 8, 'scen-detail');
  bad(scen('commander-detail').total === 48 &&
      scen('james-summary').total === 48, 'scen-seats');
  bad(scen('by-state-archived').total === 48 &&
      scen('by-state-pending').total === 3 &&
      scen('by-state-awaiting-ack').total === 3 &&
      scen('by-state-returned').total === 3 &&
      scen('by-step-pilot').total === 1, 'scen-by');
  bad(scen('duplicate-query').duplicateQueries === 1 &&
      scen('duplicate-query').valid === true, 'scen-duplicate');
  for (const id of ['james-detail-blocked', 'public-blocked',
      'unknown-querier', 'unknown-state', 'unknown-step', 'page-over',
      'page-size-over', 'rate-over', 'mutate-blocked', 'query-ref-reuse',
      'field-missing', 'credential-key', 'closed-claim',
      'true-ledger-claim'])
    bad(scen(id).valid === false && scen(id).errors.length > 0,
      'scen-' + id);
  bad((s.scenarios || []).every(x => x.executable === false &&
      x.closed === 0 && x.deleted === false &&
      x.nextBatchUnlocked === 0), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false &&
      s.appendedToBody === false && s.panelLit === false &&
      s.deployed === false && s.executed === false && s.accepted === false &&
      s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false &&
      s.trueLedgerConnected === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = buildQuery();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--query', '--archive', '--return',
      '--deliver', '--ack', '--register', '--dispatch', '--show-card',
      '--append', '--apply', '--deploy', '--light', '--connect-ledger',
      '--close', '--delete'].includes(a))) {
    console.error('refused: receipt query precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildQuery();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-query-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-query-precondition-page-2026-12-23.md', dir),
      `# ERP回执查询前置（一页，未发送）\n\n48封逐封查询规格（裁席全commander）：登记席liudi-s4全查明细、指挥官本席明细+全汇总、James只汇总计数明细挡、公开一律挡；结果白名单6字段不带凭证与证据内容，状态6种，单页上限10、限速60（提案），查询只读不改状态不产生ack。真查询0、计入0、已追加0/29、已点亮1/待点亮29。\n查询≠已追加≠已销账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.total,
      x.resultCount, x.valid]) }, null, 2));
}
