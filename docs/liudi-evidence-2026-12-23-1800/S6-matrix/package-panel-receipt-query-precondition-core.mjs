// 套餐回执查询前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——回执归档 archiveSpecs/receiptArchiveGate、
//        回送 returnSpecs/RETURN_REASONS、投递 deliverySpecs、
//        确认 confirmationSpecs、到场 arrivalSpecs（36封/78单/
//        零预期42）；回读归档 status 对版；查询仅 SIM-ONLY
//        （真派发0真投递0真确认0真回送0真归档0真查询0）；
//        口径 CMD20261223052/053+LIUDI20261223081，price=null；
//        不复制计入判定不改上游本体
//  输出：查询规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；查询
//        8字段、结果白名单6字段（step/kind/layer/ruler/state/
//        fingerprint，不带凭证与证据内容）、状态6种、类型4种；
//        查询席分级提案：登记席liudi-s6全量明细、指挥官本席
//        明细+全汇总、James只汇总计数明细挡、公开/未知席挡；
//        单页上限10、限速60（提案）；查询只读不改状态不产生
//        ack、重复查询幂等、queryRef异查复用挡；查询闸
//        receiptQueryGate() 十一闸提案；判定
//        receipt-query-precondition-awaiting-queries
//  字段：specs[]；scenarios[]；totals；trueDispatched=0；
//        delivered=0；confirmed=0；returned=0；archived=0；
//        queried=0；counted=0；closed=0；deleted=false；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：上游归档/回送/投递/确认/到场闸错误逐名透传 +
//        query_missing_field:*/querier_blocked:*/
//        query_type_illegal:*/query_state_illegal:*/
//        query_unknown_step:*/query_detail_blocked:*/
//        query_page_illegal/query_page_size_over_cap/
//        query_rate_over_cap/query_ref_reused/
//        query_extra_field:*/closed_claim/deleted_claim/
//        appended_claim/next_batch_unlock_claim/charging_claim/
//        executable_claim/credential_key:*/price_field
//  验收数：verify-package-panel-receipt-query-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不删除不自销账；
//       查询齐≠已确认≠已计入≠已归档≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费；查询席分级/白名单/单页/限速
//       口径待指挥官裁；价格1封 James 单独，price=null，
//       军师API不外卖。
// 真缺口：投递只判发送侧、确认只判ack层、回送只判pending/
// invalid/超窗封退回、归档只判终局留存——查询面无一处实算：
// 谁能查（登记席全量vs指挥官本席明细+汇总vs James只汇总vs
// 公开）、汇总/明细/按状态/按单各返回什么、结果字段白名单
// 防凭证与证据内容外泄、越席查明细怎样挡、分页限速、未知
// 状态/单怎样回、查询改不改状态产生不产生ack、重复幂等；
// 同名件施工前文件0、开关账「套餐回执查询」命中0。本包真
// 调用上游 receiptArchiveGate 聚合计入/归档总数，逐封状态
// 由到场/确认/投递/回送/归档集派生，不改上游本体。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { archiveSpecs, receiptArchiveGate, archiveHashOf,
  RETENTION_DAYS }
  from './package-panel-receipt-archive-precondition-core.mjs';
import { returnSpecs, RETURN_REASONS }
  from './package-panel-receipt-return-precondition-core.mjs';
import { deliverySpecs }
  from './package-panel-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs }
  from './package-panel-receipt-confirmation-precondition-core.mjs';
import { arrivalSpecs }
  from './package-panel-receipt-arrival-precondition-core.mjs';
import { RECEIPT_SPECS }
  from './package-panel-dispatch-receipt-full-chain-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const QUERY_FIELDS = ['querier', 'type', 'state', 'step',
  'page', 'pageSize', 'queryRef', 'queryCount'];
export const RESULT_FIELDS = ['step', 'kind', 'layer', 'ruler',
  'state', 'fingerprint'];
export const QUERY_STATES = ['archived', 'counted', 'returned',
  'pending', 'awaiting-ack', 'not-arrived'];
export const QUERY_TYPES = ['summary', 'detail', 'by-state', 'by-step'];
export const PAGE_CAP = 10; // 提案:单页上限10
export const RATE_CAP = 60; // 提案:同席限速60次
const arc0 = archiveSpecs();
const ret0 = returnSpecs();
const del0 = deliverySpecs();
const conf0 = confirmationSpecs();
const arr0 = arrivalSpecs();
const ARC = new Map(arc0.map((s) => [s.step, s]));

export function querySpecs() {
  return arc0.map((s) => ({ seq: s.seq, step: s.step, kind: s.kind,
    layer: s.layer, ruler: s.ruler, channel: s.channel,
    archiveFingerprint: s.fingerprint,
    fingerprint: sha([s.step, s.fingerprint, 'liudi-s6',
      s.channel].join('|')).slice(0, 12) }));
}

const receiptOf = (s) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  slipFingerprint: arr0.find((a) => a.step === s.step)
    .slipFingerprint,
  ruler: 'commander', decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s6', channel: 'mesh-repo-events',
  acked: false, ageDays: 0 });
const ackOf = (s, i) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`, ackRef: `SIM-ACK-${s.step}`,
  confirmer: 'liudi-s6', ackType: 'receipt-ack',
  arrivalSeq: i + 1, confirmSeq: 100 + i + 1,
  arrivalFingerprint: s.arrivalFingerprint });
const deliveryOf = (s, i) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  deliveryRef: `SIM-DELIVERY-${s.step}`, deliverer: 'commander',
  channel: 'mesh-repo-events', attempt: 1, deliverySeq: i + 1,
  night: false, offline: false,
  confirmationFingerprint: conf0.find((c) => c.step === s.step)
    .fingerprint });
const returnOf = (s, reason) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  returnRef: `SIM-RETURN-${s.step}`, returner: 'liudi-s6',
  returnTo: 'commander', channel: 'mesh-repo-events', reason,
  loopCount: 1, resendNewLetterRef: true, oldVoidDeclared: true,
  deliveryFingerprint: del0.find((d) => d.step === s.step)
    .fingerprint });
const chain = (list, categoryOf = () => 'counted-final') => {
  let prev = 'GENESIS';
  return list.map((s) => {
    const r = { step: s.step, letterRef: `SIM-RECEIPT-${s.step}`,
      archiveRef: `SIM-ARCHIVE-${s.step}`, archiver: 'liudi-s6',
      channel: 'mesh-repo-events', category: categoryOf(s),
      retentionDays: RETENTION_DAYS, dualApprovalForDelete: true,
      prevArchiveHash: prev, archiveDayOffset: 0,
      returnFingerprint: ret0.find((x) => x.step === s.step)
        .fingerprint };
    prev = archiveHashOf(r); return r;
  });
};

// 逐封状态派生（只读显状态，不判计入——计入归上游归档闸聚合）。
function stateOf(step, receipts, acks, deliveries, returns, archives) {
  if (archives.some((a) => a.step === step)) return 'archived';
  const ret = returns.find((x) => x.step === step);
  if (ret && RETURN_REASONS.includes(ret.reason) &&
      ret.returner === 'liudi-s6' && ret.returnTo === 'commander' &&
      ret.channel === 'mesh-repo-events') return 'returned';
  const r = receipts.find((x) => x.step === step);
  const d = deliveries.find((x) => x.step === step);
  if (!r || !d) return 'not-arrived';
  if (r.decision !== 'approve' || r.conditional === true ||
      (typeof r.ageDays === 'number' && r.ageDays > 30) ||
      d.deliverer !== 'commander' ||
      d.channel !== 'mesh-repo-events' ||
      (typeof d.attempt === 'number' && d.attempt > 3)) {
    return 'pending';
  }
  if (!acks.some((a) => a.step === step)) return 'awaiting-ack';
  return 'counted';
}

// 查询闸（十一闸提案）：字段/查询席/类型/状态/单/明细分级/分页/
// 限速/queryRef唯一/额外字段/宣称在本层判，计入真调用上游
// receiptArchiveGate，不复制判定；查询只读不改状态不产生ack。
export function receiptQueryGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const acks = Array.isArray(input.acks) ? input.acks : [];
  const deliveries = Array.isArray(input.deliveries)
    ? input.deliveries : [];
  const returns = Array.isArray(input.returns) ? input.returns : [];
  const archives = Array.isArray(input.archives) ? input.archives : [];
  const q = input.query && typeof input.query === 'object'
    ? input.query : {};
  const seen = input.seenQueries && typeof input.seenQueries === 'object'
    ? input.seenQueries : {};
  const errors = [];
  const specs = querySpecs();
  const rows = specs.map((s) => ({ step: s.step, kind: s.kind,
    layer: s.layer, ruler: s.ruler, fingerprint: s.fingerprint,
    state: stateOf(s.step, receipts, acks, deliveries, returns,
      archives) }));
  const summary = {};
  for (const st of QUERY_STATES) {
    summary[st] = rows.filter((r) => r.state === st).length;
  }
  for (const f of ['querier', 'type', 'queryRef']) {
    if (!(f in q) || q[f] === null || q[f] === '') {
      errors.push(`query_missing_field:${f}`);
    }
  }
  for (const k of Object.keys(q)) {
    if (!QUERY_FIELDS.includes(k)) errors.push(`query_extra_field:${k}`);
  }
  const detailSeats = ['liudi-s6', 'commander'];
  if (q.querier && !detailSeats.includes(q.querier) &&
      q.querier !== 'james') {
    errors.push(`querier_blocked:${q.querier}`);
  }
  if (q.type && !QUERY_TYPES.includes(q.type)) {
    errors.push(`query_type_illegal:${q.type}`);
  }
  if (q.type === 'by-state' && !QUERY_STATES.includes(q.state)) {
    errors.push(`query_state_illegal:${q.state}`);
  }
  if (q.type === 'by-step' && !ARC.has(q.step)) {
    errors.push(`query_unknown_step:${q.step}`);
  }
  if (q.querier === 'james' && q.type && q.type !== 'summary') {
    errors.push(`query_detail_blocked:${q.type}`);
  }
  const page = q.page ?? 1;
  const pageSize = q.pageSize ?? PAGE_CAP;
  if (!Number.isInteger(page) || page < 1) {
    errors.push('query_page_illegal');
  }
  if (!Number.isInteger(pageSize) || pageSize < 1 ||
      pageSize > PAGE_CAP) {
    errors.push('query_page_size_over_cap');
  }
  if (typeof q.queryCount === 'number' && q.queryCount > RATE_CAP) {
    errors.push('query_rate_over_cap');
  }
  const queryKey = JSON.stringify([q.querier, q.type, q.state ?? null,
    q.step ?? null, page, pageSize]);
  let duplicates = 0;
  if (q.queryRef && q.queryRef in seen) {
    if (seen[q.queryRef] === queryKey) duplicates = 1;
    else errors.push('query_ref_reused');
  }
  const g = receiptArchiveGate({
    dispatchedSteps: input.dispatchedSteps,
    receipts, acks, deliveries, returns, archives });
  errors.push(...g.errors);
  if (claims.closed === true) errors.push('closed_claim');
  if (claims.deleted === true) errors.push('deleted_claim');
  if (claims.appended === true) errors.push('appended_claim');
  if (claims.nextBatchUnlocked === true) {
    errors.push('next_batch_unlock_claim');
  }
  if (claims.charging === true) errors.push('charging_claim');
  if (claims.executable === true) errors.push('executable_claim');
  for (const k of Object.keys(claims)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    if (k === 'price' && claims.price !== null) errors.push('price_field');
  }
  const valid = errors.length === 0;
  let result = [];
  if (valid && q.type !== 'summary') {
    let pool = rows;
    if (q.type === 'by-state') pool = rows.filter((r) => r.state === q.state);
    if (q.type === 'by-step') pool = rows.filter((r) => r.step === q.step);
    result = pool.slice((page - 1) * pageSize, page * pageSize);
  }
  return { valid, errors, summary, result, resultRows: result.length,
    duplicates, archived: g.archived, returned: g.returned,
    delivered: g.delivered, confirmed: g.confirmed,
    waitingAck: g.waitingAck, counted: g.counted, held: g.held,
    pending: g.pending, expected: g.expected,
    completeOrders: g.completeOrders,
    closed: 0, deleted: false, nextBatchUnlocked: 0, appended: 0,
    ackCreated: false, stateChanged: false,
    executable: false, price: null };
}

let cached = null;
export function buildReceiptQuery() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-receipt-archive-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = querySpecs();
  const dispatched = RECEIPT_SPECS.map((s) => s.step);
  const receipts = conf0.map(receiptOf);
  const acks = conf0.map(ackOf);
  const deliveries = del0.map(deliveryOf);
  const pilot = ret0.slice(0, 3);
  const base = { dispatchedSteps: dispatched, receipts, acks,
    deliveries, returns: [], archives: chain(ret0) };
  const rejReceipts = receipts.map((r, i) => i < 3
    ? { ...r, decision: 'reject' } : r);
  const heldBase = { ...base, receipts: rejReceipts,
    returns: pilot.map((s) => returnOf(s, 'rejected')),
    archives: chain(ret0.slice(3)) };
  const countedBase = { ...base, archives: [] };
  const awaitingBase = { ...countedBase, acks: [] };
  const pendingBase = { ...countedBase, receipts: rejReceipts };
  const emptyBase = { dispatchedSteps: dispatched, receipts: [],
    acks: [], deliveries: [], returns: [], archives: [] };
  const q = (over = {}) => ({ querier: 'liudi-s6', type: 'summary',
    queryRef: 'SIM-QUERY-1', ...over });
  const sim = (id, input) => {
    const g = receiptQueryGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      summary: g.summary, resultRows: g.resultRows,
      result: g.result, duplicates: g.duplicates,
      archived: g.archived, returned: g.returned,
      delivered: g.delivered, confirmed: g.confirmed,
      waitingAck: g.waitingAck, counted: g.counted, held: g.held,
      pending: g.pending, expected: g.expected,
      completeOrders: g.completeOrders,
      closed: 0, deleted: false, nextBatchUnlocked: 0,
      ackCreated: false, stateChanged: false,
      executable: false, price: null };
  };
  const scenarios = [
    sim('empty-summary', { ...emptyBase, query: q() }),
    sim('full-summary', { ...base, query: q() }),
    sim('held-summary', { ...heldBase, query: q() }),
    sim('counted-summary', { ...countedBase, query: q() }),
    sim('awaiting-ack-summary', { ...awaitingBase, query: q() }),
    sim('pending-summary-upstream-pending', { ...pendingBase, query: q() }),
    sim('detail-page1', { ...base,
      query: q({ type: 'detail', page: 1, pageSize: 10 }) }),
    sim('detail-page4', { ...base,
      query: q({ type: 'detail', page: 4, pageSize: 10 }) }),
    sim('by-state-archived', { ...base,
      query: q({ type: 'by-state', state: 'archived', pageSize: 10 }) }),
    sim('by-state-returned', { ...heldBase,
      query: q({ type: 'by-state', state: 'returned' }) }),
    sim('by-step', { ...base,
      query: q({ type: 'by-step', step: specs[0].step }) }),
    sim('commander-detail', { ...base,
      query: q({ querier: 'commander', type: 'detail', pageSize: 10 }) }),
    sim('james-summary', { ...base, query: q({ querier: 'james' }) }),
    sim('james-detail-blocked', { ...base,
      query: q({ querier: 'james', type: 'detail' }) }),
    sim('public-blocked', { ...base, query: q({ querier: 'public' }) }),
    sim('unknown-seat-blocked', { ...base, query: q({ querier: 'x' }) }),
    sim('duplicate-query', { ...base, query: q(),
      seenQueries: { 'SIM-QUERY-1':
        JSON.stringify(['liudi-s6', 'summary', null, null, 1, 10]) } }),
    sim('query-ref-reused', { ...base, query: q({ type: 'detail' }),
      seenQueries: { 'SIM-QUERY-1':
        JSON.stringify(['liudi-s6', 'summary', null, null, 1, 10]) } }),
    sim('page-size-over-cap', { ...base,
      query: q({ type: 'detail', pageSize: 11 }) }),
    sim('page-illegal', { ...base, query: q({ page: 0 }) }),
    sim('rate-over-cap', { ...base, query: q({ queryCount: 61 }) }),
    sim('rate-boundary', { ...base, query: q({ queryCount: 60 }) }),
    sim('type-illegal', { ...base, query: q({ type: 'dump' }) }),
    sim('state-illegal', { ...base,
      query: q({ type: 'by-state', state: 'whatever' }) }),
    sim('unknown-step', { ...base,
      query: q({ type: 'by-step', step: 'no-such-step' }) }),
    sim('missing-field', { ...base,
      query: { type: 'summary', queryRef: 'SIM-QUERY-1' } }),
    sim('extra-field', { ...base, query: { ...q(), evidence: 'x' } }),
    sim('credential-key', { ...base, query: q(),
      claims: { token: 'x' } }),
    sim('price-field', { ...base, query: q(), claims: { price: 1 } }),
    sim('closed-claim', { ...base, query: q(),
      claims: { closed: true } }),
    sim('deleted-claim', { ...base, query: q(),
      claims: { deleted: true } }),
    sim('appended-claim', { ...base, query: q(),
      claims: { appended: true } }),
    sim('next-batch-unlock-claim', { ...base, query: q(),
      claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { ...base, query: q(),
      claims: { charging: true } }),
  ];
  const pkg = {
    item: 'package-panel-receipt-query-precondition',
    verdict: 'receipt-query-precondition-awaiting-queries',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      archiveFingerprint: up.fingerprint },
    specs, queryFields: QUERY_FIELDS, resultFields: RESULT_FIELDS,
    queryStates: QUERY_STATES, queryTypes: QUERY_TYPES,
    pageCap: PAGE_CAP, rateCap: RATE_CAP, gates: 11, scenarios,
    totals: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      zeroExpectedOrders: up.totals.zeroExpectedOrders,
      queryFields: QUERY_FIELDS.length,
      resultFields: RESULT_FIELDS.length,
      queryStates: QUERY_STATES.length,
      queryTypes: QUERY_TYPES.length, gates: 11,
      priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    delivered: 0, arrived: 0, confirmed: 0, returned: 0, archived: 0,
    queried: 0, counted: 0, queued: 0, waitingAck: 0, pending: 0,
    held: 0, closed: 0, deleted: false, nextBatchUnlocked: 0,
    readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'query-calibre', ruler: 'commander',
        detail: '查询席分级/结果白名单6字段/单页10/限速60口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真归档0、真查询0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptQuery(s) {
  const errors = [];
  const bad = (cond, msg) => { if (!cond) errors.push(msg); };
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  bad(s.price === null, 'price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered', 'deleted']) {
    bad(s[f] === false, `${f}_not_false`);
  }
  bad(s.operator === 'liudi-s6' && s.organ === 'membership+panel',
    'operator_organ');
  bad(s.totals?.orders === 78 && s.totals?.expectedReceipts === 36 &&
    s.totals?.zeroExpectedOrders === 42 &&
    s.totals?.queryFields === 8 && s.totals?.resultFields === 6 &&
    s.totals?.queryStates === 6 && s.totals?.queryTypes === 4,
    'totals');
  bad(s.specs?.length === 36 &&
    new Set(s.specs.map((x) => x.fingerprint)).size === 36, 'specs');
  bad(s.archived === 0 && s.queried === 0 && s.counted === 0 &&
    s.closed === 0 && s.trueDispatched === 0 &&
    s.receiptsOnFile === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (['--dispatch', '--register', '--append', '--close', '--query',
    '--delete'].includes(arg)) {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不查询不删除不销账');
    process.exit(2);
  }
  const pkg = buildReceiptQuery();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-query-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, queried: pkg.queried,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid, s.resultRows,
      s.counted, s.summary, s.errors]) }, null, 2));
}
