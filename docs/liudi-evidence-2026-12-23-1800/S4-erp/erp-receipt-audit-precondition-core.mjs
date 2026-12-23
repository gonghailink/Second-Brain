// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不覆盖、不删除、不自销账）
// ③输入: ERP回执导入真导入（48封，裁席全commander）；
//        审计aud{auditor,type,state,step,purpose,auditRef,auditCount,events,summary}仅SIM-ONLY
// ④输出: 48封逐封审计规格+审计11字段+事件白名单6字段+动作8种+类型4种+审计闸11闸
//        （登记席全量/指挥官本席明细+全汇总/James只汇总计数明细挡/公开未知席挡/
//        序号连续+哈希链GENESIS串联/全量覆盖48封钉版/用途必填/单次上限384事件提案/
//        限速10次提案/只核验不改状态不覆盖不删原件/重复审计幂等；executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected/deleted=false、
//        ruling=null；审计核验≠已确认≠已计入≠已归档≠已追加≠已点亮≠已接真账≠已销账≠已删除；
//        审计席分级/事件白名单/哈希链/覆盖钉版/限额待指挥官裁，真账P5/P11升James。
// 真缺口: 回执投递/到场/确认/回送/归档/查询/导出/导入只判流转、终局留存、逐查、
// 整批导出与回程核验，各包审计留痕均只列待裁——审计面无一处实算：谁能审计、
// 事件种类与字段白名单防凭证与证据内容混入、哈希链串联防篡改、序号缺口检、
// 越席审他人封挡、重复审计幂等、限额、审计改不改状态覆盖删不删原件；
// 同名件施工前文件0、开关账「ERP回执审计」命中0。本包真调用上游queryGate派生
// 逐封当前状态与汇总核验事件覆盖，不复制流转判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ARRIVAL_SPECS, CHANNEL }
  from './erp-receipt-arrival-precondition-core.mjs';
import { ACK_SPECS, CONFIRMER, ACK_TYPE }
  from './erp-receipt-confirmation-precondition-core.mjs';
import { DELIVERY_SPECS }
  from './erp-receipt-delivery-precondition-core.mjs';
import { RETURN_SPECS }
  from './erp-receipt-return-precondition-core.mjs';
import { archiveHashOf, RETENTION_DAYS }
  from './erp-receipt-archive-precondition-core.mjs';
import { QUERY_SPECS, STATES, queryGate, PAGE_CAP }
  from './erp-receipt-query-precondition-core.mjs';
import { IMPORT_SPECS } from './erp-receipt-import-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const AUDIT_FIELDS = ['auditor', 'type', 'state', 'step', 'purpose',
  'auditRef', 'auditCount', 'events', 'summary', 'coveredSteps',
  'eventCount'];
export const EVENT_FIELDS = ['seq', 'actorSeat', 'action', 'step',
  'prevAuditHash', 'eventHash'];
export const ACTIONS = ['delivery', 'arrival', 'ack', 'return', 'archive',
  'query', 'export', 'import'];
export const AUDIT_TYPES = ['full', 'by-step', 'by-state', 'summary'];
export const EVENT_CAP = 384; // 提案:单次上限48封x8动作
export const AUDIT_RATE_CAP = 10; // 提案:同席限速10次
const CRED = ['token', 'secret', 'password', 'apiKey', 'credential'];
export const AUDIT_SPECS = IMPORT_SPECS.map(s => ({
  step: s.step, layer: s.layer, ruler: s.ruler, channel: s.channel,
  importFingerprint: s.fingerprint,
  fingerprint: sha([s.step, s.fingerprint, 'liudi-s4', 'audit']
    .join('|')).slice(0, 12) }));
export const eventHashOf = e => sha([e.seq, e.actorSeat, e.action, e.step,
  e.prevAuditHash].join('|')).slice(0, 16);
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
function currentRows(base) {
  const first = queryGate({ ...base, query: { querier: 'liudi-s4',
    type: 'detail', page: 1, pageSize: PAGE_CAP,
    queryRef: 'SIM-AUDIT-CUR-P1' } });
  const rows = [...first.result];
  const pages = Math.ceil(first.total / PAGE_CAP);
  for (let p = 2; p <= pages; p++)
    rows.push(...queryGate({ ...base, query: { querier: 'liudi-s4',
      type: 'detail', page: p, pageSize: PAGE_CAP,
      queryRef: `SIM-AUDIT-CUR-P${p}` } }).result);
  return { rows, summary: first.summary, counted: first.counted,
    archived: first.archived, completeOrders: first.completeOrders,
    returned: first.returned };
}
export function auditGate({ arrivals = [], acks = [], deliveries = [],
    returns = [], archives = [], aud = {}, seenAudits = {},
    claims = {} } = {}) {
  const errors = [];
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  const e = aud || {};
  if (!e.auditor || !e.type || !e.auditRef)
    errors.push('audit-field-missing');
  if (CRED.some(k => k in e)) errors.push('credential-key:audit');
  if (e.type && !AUDIT_TYPES.includes(e.type))
    errors.push(`audit-type-invalid:${e.type}`);
  const isRegistrar = e.auditor === 'liudi-s4';
  const isCommander = e.auditor === 'commander';
  const isJames = e.auditor === 'james';
  if (e.auditor && !isRegistrar && !isCommander && !isJames)
    errors.push(`auditor-blocked:${e.auditor}`);
  const wantsDetail = e.type && e.type !== 'summary';
  if (wantsDetail && isJames) errors.push('james-detail-blocked');
  if (!e.purpose) errors.push('purpose-missing');
  if ((e.auditCount ?? 1) > AUDIT_RATE_CAP)
    errors.push(`rate-over-cap:${e.auditCount}`);
  if (e.mutate) errors.push('audit-mutates-state');
  if (e.overwrite) errors.push('audit-overwrites');
  if (e.deleteOriginal) errors.push('audit-deletes-original');
  const events = Array.isArray(e.events) ? e.events : [];
  if (wantsDetail && !Array.isArray(e.events)) errors.push('events-missing');
  if (events.length > EVENT_CAP)
    errors.push(`event-over-cap:${events.length}`);
  if (e.eventCount != null && e.eventCount !== events.length)
    errors.push('event-count-mismatch');
  const base = { arrivals, acks, deliveries, returns, archives };
  const cur = currentRows(base);
  const curByStep = new Map(cur.rows.map(r => [r.step, r]));
  let prev = 'GENESIS';
  const covered = new Set();
  events.forEach((ev, i) => {
    if (!ev || typeof ev !== 'object') { errors.push('event-invalid'); return; }
    if (CRED.some(k => k in ev)) errors.push('credential-key:event');
    const extra = Object.keys(ev).filter(k => !EVENT_FIELDS.includes(k));
    if (extra.length) errors.push('event-extra-field:' + extra.join(','));
    if (ev.seq !== i + 1) errors.push(`seq-gap:${ev.seq}`);
    if (!ACTIONS.includes(ev.action))
      errors.push(`action-invalid:${ev.action}`);
    if (!['liudi-s4', 'commander', 'james'].includes(ev.actorSeat))
      errors.push(`actor-blocked:${ev.actorSeat}`);
    if (!curByStep.has(ev.step)) {
      errors.push(`step-unknown:${ev.step}`); return;
    }
    if (curByStep.get(ev.step).ruler !== 'commander')
      errors.push(`event-cross-seat:${ev.step}`);
    if (ev.prevAuditHash !== prev) errors.push(`hash-chain-broken:${ev.seq}`);
    if (ev.eventHash !== eventHashOf(ev))
      errors.push(`event-hash-mismatch:${ev.seq}`);
    prev = ev.eventHash;
    covered.add(ev.step);
  });
  if (e.type === 'full' && covered.size !== 48)
    errors.push(`full-coverage-not-48:${covered.size}`);
  if (e.type === 'by-step') {
    if (!e.step || !curByStep.has(e.step))
      errors.push(`step-unknown:${e.step}`);
    else if (!covered.size || [...covered].some(s => s !== e.step))
      errors.push('by-step-coverage-mismatch');
  }
  if (e.type === 'by-state') {
    if (!STATES.includes(e.state)) errors.push(`state-unknown:${e.state}`);
    else {
      const want = cur.rows.filter(r => r.state === e.state)
        .map(r => r.step);
      if (covered.size !== want.length ||
          want.some(s => !covered.has(s)))
        errors.push('by-state-coverage-mismatch');
    }
  }
  if (e.type === 'summary') {
    if (!e.summary || typeof e.summary !== 'object')
      errors.push('summary-missing');
    else if (JSON.stringify(e.summary) !== JSON.stringify(cur.summary))
      errors.push('summary-mismatch');
    if (events.length) errors.push('summary-with-detail-events');
  }
  if (e.coveredSteps != null && e.coveredSteps !== covered.size)
    errors.push('covered-steps-mismatch');
  const sig = JSON.stringify([e.auditor, e.type, e.state || '', e.step || '',
    events.length]);
  let duplicateAudits = 0;
  if (e.auditRef && seenAudits[e.auditRef] &&
      seenAudits[e.auditRef] !== sig)
    errors.push(`audit-ref-reuse:${e.auditRef}`);
  if (e.auditRef && seenAudits[e.auditRef] === sig) duplicateAudits = 1;
  const gates = {
    registrarFull: !errors.some(x => x.startsWith('auditor-blocked')),
    commanderOwnDetailOnly: !errors.some(x =>
      x.startsWith('event-cross-seat')),
    jamesSummaryOnly: !errors.some(x => x === 'james-detail-blocked'),
    publicBlocked: !errors.some(x => x.startsWith('auditor-blocked')),
    eventWhitelistSix: !errors.some(x =>
      x.startsWith('event-extra-field')),
    actionWhitelistEight: !errors.some(x =>
      x.startsWith('action-invalid')),
    purposeRequired: !errors.some(x => x === 'purpose-missing'),
    seqContinuous: !errors.some(x => x.startsWith('seq-gap')),
    hashChainPinned: !errors.some(x =>
      x.startsWith('hash-chain') || x.startsWith('event-hash')),
    coveragePinned: !errors.some(x => x.includes('coverage')),
    auditReadOnlyNoOverwriteNoDelete: !errors.some(x =>
      x === 'audit-mutates-state' || x === 'audit-overwrites' ||
      x === 'audit-deletes-original'),
  };
  return { valid: errors.length === 0, errors, gates,
    summary: cur.summary, eventCount: errors.length ? 0 : events.length,
    coveredSteps: errors.length ? 0 : covered.size,
    duplicateAudits, counted: cur.counted, archived: cur.archived,
    completeOrders: cur.completeOrders, returned: cur.returned,
    closed: 0, deleted: false, nextBatchUnlocked: 0, appended: 0,
    executable: false };
}
let cached = null;
export function buildAudit() {
  if (cached) return structuredClone(cached);
  const allArr = ARRIVAL_SPECS.map(goodArrival);
  const allAck = ARRIVAL_SPECS.map(goodAck);
  const allDel = ARRIVAL_SPECS.map(goodDelivery);
  const full = { arrivals: allArr, acks: allAck, deliveries: allDel,
    returns: [], archives: chain(ARRIVAL_SPECS) };
  const emptySummary = queryGate({ query: { querier: 'liudi-s4',
    type: 'summary', queryRef: 'SIM-AUDIT-EMPTY' } }).summary;
  const fullSummary = queryGate({ ...full, query: { querier: 'liudi-s4',
    type: 'summary', queryRef: 'SIM-AUDIT-FULL' } }).summary;
  const mkEvents = (steps, action = 'archive') => {
    let prev = 'GENESIS';
    return steps.map((step, i) => {
      const ev = { seq: i + 1,
        actorSeat: action === 'delivery' ? 'commander' : 'liudi-s4',
        action, step, prevAuditHash: prev };
      ev.eventHash = eventHashOf(ev); prev = ev.eventHash; return ev;
    });
  };
  const allSteps = AUDIT_SPECS.map(s => s.step);
  const fullEvents = mkEvents(allSteps);
  const A = (auditor, type, extra = {}) => ({ auditor, type,
    purpose: 'sim-audit', auditRef: `SIM-A-${auditor}-${type}`,
    events: fullEvents, eventCount: fullEvents.length, coveredSteps: 48,
    ...extra });
  const sim = (id, input) => { const g = auditGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      summary: g.summary, eventCount: g.eventCount,
      coveredSteps: g.coveredSteps, duplicateAudits: g.duplicateAudits,
      counted: g.counted, archived: g.archived,
      completeOrders: g.completeOrders, returned: g.returned, closed: 0,
      deleted: false, nextBatchUnlocked: 0, executable: false }; };
  const pilot = allSteps[0];
  const pilotEvents = (() => { let prev = 'GENESIS';
    return ACTIONS.map((action, i) => { const ev = { seq: i + 1,
      actorSeat: action === 'delivery' ? 'commander' : 'liudi-s4',
      action, step: pilot, prevAuditHash: prev };
      ev.eventHash = eventHashOf(ev); prev = ev.eventHash; return ev; });
  })();
  const gapEvents = fullEvents.map((ev, i) =>
    i === 2 ? { ...ev, seq: 99 } : ev);
  const brokenEvents = fullEvents.map((ev, i) =>
    i === 2 ? { ...ev, prevAuditHash: 'deadbeef' } : ev);
  const scenarios = [
    sim('empty-summary', { aud: A('liudi-s4', 'summary',
      { events: undefined, eventCount: undefined,
        coveredSteps: undefined, summary: emptySummary }) }),
    sim('full', { ...full, aud: A('liudi-s4', 'full') }),
    sim('commander-full', { ...full, aud: A('commander', 'full') }),
    sim('james-summary', { ...full, aud: A('james', 'summary',
      { events: undefined, eventCount: undefined,
        coveredSteps: undefined, summary: fullSummary }) }),
    sim('james-detail-blocked', { ...full, aud: A('james', 'full') }),
    sim('by-state-archived', { ...full, aud: A('liudi-s4', 'by-state',
      { state: 'archived' }) }),
    sim('by-step-pilot', { ...full, aud: A('liudi-s4', 'by-step',
      { step: pilot, events: pilotEvents, eventCount: 8,
        coveredSteps: 1 }) }),
    sim('duplicate-audit', { ...full, aud: A('liudi-s4', 'full'),
      seenAudits: { [A('liudi-s4', 'full').auditRef]:
        JSON.stringify(['liudi-s4', 'full', '', '', 48]) } }),
    sim('public-blocked', { ...full, aud: A('public', 'summary',
      { events: undefined, summary: fullSummary }) }),
    sim('unknown-auditor', { ...full, aud: A('liudi-s2', 'full') }),
    sim('purpose-missing', { ...full, aud: A('liudi-s4', 'full',
      { purpose: '' }) }),
    sim('seq-gap', { ...full, aud: A('liudi-s4', 'full',
      { events: gapEvents }) }),
    sim('hash-chain-broken', { ...full, aud: A('liudi-s4', 'full',
      { events: brokenEvents }) }),
    sim('event-hash-mismatch', { ...full, aud: A('liudi-s4', 'full',
      { events: fullEvents.map((ev, i) => i === 0
        ? { ...ev, eventHash: 'deadbeefdeadbeef' } : ev) }) }),
    sim('unknown-step', { ...full, aud: A('liudi-s4', 'by-step',
      { step: 'nope', events: mkEvents(['nope']), eventCount: 1,
        coveredSteps: 1 }) }),
    sim('action-invalid', { ...full, aud: A('liudi-s4', 'by-step',
      { step: pilot, events: mkEvents([pilot], 'delete'),
        eventCount: 1, coveredSteps: 1 }) }),
    sim('extra-field', { ...full, aud: A('liudi-s4', 'by-step',
      { step: pilot, eventCount: 1, coveredSteps: 1,
        events: mkEvents([pilot]).map(ev =>
          ({ ...ev, evidencePath: 'x' })) }) }),
    sim('full-coverage-missing', { ...full, aud: A('liudi-s4', 'full',
      { events: mkEvents(allSteps.slice(0, 47)), eventCount: 47,
        coveredSteps: 47 }) }),
    sim('by-state-mismatch', { ...full, aud: A('liudi-s4', 'by-state',
      { state: 'pending' }) }),
    sim('summary-mismatch', { ...full, aud: A('liudi-s4', 'summary',
      { events: undefined, eventCount: undefined,
        coveredSteps: undefined, summary: emptySummary }) }),
    sim('rate-over', { ...full, aud: A('liudi-s4', 'full',
      { auditCount: 11 }) }),
    sim('overwrite-blocked', { ...full, aud: A('liudi-s4', 'full',
      { overwrite: true }) }),
    sim('delete-original', { ...full, aud: A('liudi-s4', 'full',
      { deleteOriginal: true }) }),
    sim('audit-ref-reuse', { ...full, aud: A('liudi-s4', 'full'),
      seenAudits: { [A('liudi-s4', 'full').auditRef]: 'other' } }),
    sim('field-missing', { ...full, aud: { auditor: 'liudi-s4' } }),
    sim('credential-key', { ...full, aud: A('liudi-s4', 'full',
      { token: 'x' }) }),
    sim('closed-claim', { ...full, aud: A('liudi-s4', 'summary',
      { events: undefined, summary: fullSummary }),
      claims: { closed: true } }),
    sim('true-ledger-claim', { ...full, aud: A('liudi-s4', 'summary',
      { events: undefined, summary: fullSummary }),
      claims: { trueLedgerConnected: true } }),
  ];
  const pkg = { item: 'erp-receipt-audit-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-audit-precondition-awaiting-audits',
    fields: AUDIT_FIELDS, eventFields: EVENT_FIELDS, states: STATES,
    types: AUDIT_TYPES, actions: ACTIONS, channel: CHANNEL,
    eventCap: EVENT_CAP, rateCap: AUDIT_RATE_CAP,
    gates: 11, specs: AUDIT_SPECS, scenarios,
    totals: { orders: 100, expectedReceipts: 48, zeroExpectedOrders: 52,
      commanderReceipts: AUDIT_SPECS
        .filter(s => s.ruler === 'commander').length,
      specErrors: AUDIT_SPECS.filter(s => s.channel !== CHANNEL).length },
    fingerprint: sha(AUDIT_SPECS.map(s => s.fingerprint)
      .join('|')).slice(0, 12),
    trueDispatched: 0, trueDeliveries: 0, receiptsOnFile: 0,
    trueAcks: 0, trueReturns: 0, trueArchives: 0, trueQueries: 0,
    trueExports: 0, trueImports: 0, trueAudits: 0, counted: 0, queued: 0,
    closed: 0, deleted: false, nextBatchUnlocked: 0, readyCards: 0,
    blockedCards: 16, appendedDesks: 0, totalDesks: 29, lit: 1,
    pendingLit: 29, appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateAudit(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'receipt-audit-precondition-awaiting-audits',
    'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.commanderReceipts === 48 &&
      t.specErrors === 0, 'shape');
  bad(s.gates === 11 && s.fields.length === 11 &&
      s.eventFields.length === 6 && s.states.length === 6 &&
      s.types.length === 4 && s.actions.length === 8 &&
      s.eventCap === EVENT_CAP && s.rateCap === AUDIT_RATE_CAP,
    'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 &&
      s.trueImports === 0 && s.trueAudits === 0 && s.counted === 0 &&
      s.closed === 0 && s.deleted === false &&
      s.nextBatchUnlocked === 0 && s.appendedDesks === 0 &&
      s.lit === 1 && s.pendingLit === 29, 'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty-summary').valid === true &&
      scen('empty-summary').summary['not-arrived'] === 48 &&
      scen('empty-summary').counted === 0, 'scen-empty');
  bad(scen('full').valid === true && scen('full').eventCount === 48 &&
      scen('full').coveredSteps === 48 && scen('full').counted === 48 &&
      scen('full').archived === 48 &&
      scen('full').completeOrders === 100 && scen('full').closed === 0,
    'scen-full');
  bad(scen('commander-full').coveredSteps === 48 &&
      scen('james-summary').valid === true &&
      scen('james-summary').summary.archived === 48 &&
      scen('by-state-archived').coveredSteps === 48 &&
      scen('by-step-pilot').eventCount === 8 &&
      scen('by-step-pilot').coveredSteps === 1, 'scen-seats');
  bad(scen('duplicate-audit').duplicateAudits === 1 &&
      scen('duplicate-audit').valid === true, 'scen-duplicate');
  for (const id of ['james-detail-blocked', 'public-blocked',
      'unknown-auditor', 'purpose-missing', 'seq-gap',
      'hash-chain-broken', 'event-hash-mismatch', 'unknown-step',
      'action-invalid', 'extra-field', 'full-coverage-missing',
      'by-state-mismatch', 'summary-mismatch', 'rate-over',
      'overwrite-blocked', 'delete-original', 'audit-ref-reuse',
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
  const fresh = buildAudit();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--audit', '--import', '--export', '--query',
      '--archive', '--return', '--deliver', '--ack', '--register',
      '--dispatch', '--show-card', '--append', '--apply', '--deploy',
      '--light', '--connect-ledger', '--close', '--delete'].includes(a))) {
    console.error('refused: receipt audit precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildAudit();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-audit-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-audit-precondition-page-2026-12-23.md', dir),
      `# ERP回执审计前置（一页，未发送）\n\n48封逐封审计规格（裁席全commander）：登记席liudi-s4全量、指挥官本席明细+全汇总、James只汇总计数明细挡、公开一律挡；类型full/by-step/by-state/summary，事件白名单6字段不带凭证与证据内容、动作8种，序号连续+哈希链GENESIS串联、全量覆盖48封钉版、用途必填，单次上限384事件、限速10次（提案），审计只核验不改状态不覆盖不删原件。真审计0、计入0、已追加0/29、已点亮1/待点亮29。\n审计核验≠已追加≠已销账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.eventCount,
      x.coveredSteps, x.valid]) }, null, 2));
}
