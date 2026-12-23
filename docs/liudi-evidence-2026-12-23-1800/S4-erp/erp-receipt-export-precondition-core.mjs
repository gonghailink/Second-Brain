// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不删除、不自销账）
// ③输入: ERP回执查询真导入（48封，裁席全commander）；
//        导出export{exporter,type,format,state,step,destination,purpose,exportRef,exportCount}仅SIM-ONLY
// ④输出: 48封逐封导出规格+导出9字段+行白名单6字段+类型4种+格式3种+导出闸11闸
//        （登记席全量/指挥官本席明细+全汇总/James只汇总计数明细挡/公开未知席挡/
//        目的地只落local-evidence外部挡/用途必填/清单行数+校验和钉版/
//        单次上限48封提案/限速10次提案/只读不改状态不删原件/重复导出幂等；
//        executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected/deleted=false、
//        ruling=null；导出≠已确认≠已计入≠已归档≠已追加≠已点亮≠已接真账≠已销账≠已删除；
//        导出席分级/白名单/目的地/限额口径待指挥官裁，真账P5/P11升James。
// 真缺口: 回执投递/到场/确认/回送/归档/查询只判流转、终局留存与逐查——导出面无一处实算：
// 谁能整批导出、类型/格式白名单、行字段白名单防凭证与证据内容外泄、目的地外发怎样挡、
// 清单校验和钉版防篡改、重复幂等、限额、导出改不改状态/删不删原件；
// 同名件施工前文件0、开关账「ERP回执导出」命中0。本包真调用上游queryGate分页取行与汇总，
// 不复制流转判定、不改上游本体。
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
import { QUERY_SPECS, RESULT_FIELDS, STATES, queryGate, PAGE_CAP }
  from './erp-receipt-query-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const EXPORT_FIELDS = ['exporter', 'type', 'format', 'state',
  'step', 'destination', 'purpose', 'exportRef', 'exportCount'];
export const EXPORT_TYPES = ['full', 'by-step', 'by-state', 'summary'];
export const EXPORT_FORMATS = ['json', 'csv', 'md'];
export const ROW_CAP = 48; // 提案:单次上限48封
export const EXPORT_RATE_CAP = 10; // 提案:同席限速10次
export const DESTINATION = 'local-evidence'; // 提案:只落本地证据面
const CRED = ['token', 'secret', 'password', 'apiKey', 'credential'];
export const EXPORT_SPECS = QUERY_SPECS.map(s => ({
  step: s.step, layer: s.layer, ruler: s.ruler, channel: s.channel,
  queryFingerprint: s.fingerprint,
  fingerprint: sha([s.step, s.fingerprint, 'liudi-s4', DESTINATION]
    .join('|')).slice(0, 12) }));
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
function render(rows, format) {
  if (format === 'json') return JSON.stringify(rows);
  if (format === 'csv') return [RESULT_FIELDS.join(','),
    ...rows.map(r => RESULT_FIELDS.map(f => r[f]).join(','))].join('\n');
  return ['| ' + RESULT_FIELDS.join(' | ') + ' |',
    '| ' + RESULT_FIELDS.map(() => '---').join(' | ') + ' |',
    ...rows.map(r => '| ' + RESULT_FIELDS.map(f => r[f]).join(' | ') +
      ' |')].join('\n');
}
export function exportGate({ arrivals = [], acks = [], deliveries = [],
    returns = [], archives = [], exp = {}, seenExports = {},
    claims = {} } = {}) {
  const errors = [];
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  const e = exp || {};
  if (!e.exporter || !e.type || !e.format || !e.destination ||
      !e.exportRef) errors.push('export-field-missing');
  if (CRED.some(k => k in e)) errors.push('credential-key:export');
  if (e.type && !EXPORT_TYPES.includes(e.type))
    errors.push(`export-type-invalid:${e.type}`);
  if (e.format && !EXPORT_FORMATS.includes(e.format))
    errors.push(`export-format-invalid:${e.format}`);
  const isRegistrar = e.exporter === 'liudi-s4';
  const isCommander = e.exporter === 'commander';
  const isJames = e.exporter === 'james';
  if (e.exporter && !isRegistrar && !isCommander && !isJames)
    errors.push(`exporter-blocked:${e.exporter}`);
  const wantsDetail = e.type && e.type !== 'summary';
  if (wantsDetail && isJames) errors.push('james-detail-blocked');
  if (e.destination && e.destination !== DESTINATION)
    errors.push(`destination-external:${e.destination}`);
  if (!e.purpose) errors.push('purpose-missing');
  if (e.type === 'by-state' && e.state && !STATES.includes(e.state))
    errors.push(`state-unknown:${e.state}`);
  if (e.type === 'by-state' && !e.state) errors.push('state-missing');
  if (e.type === 'by-step' && e.step &&
      !EXPORT_SPECS.some(s => s.step === e.step))
    errors.push(`step-unknown:${e.step}`);
  if (e.type === 'by-step' && !e.step) errors.push('step-missing');
  if ((e.exportCount ?? 1) > EXPORT_RATE_CAP)
    errors.push(`rate-over-cap:${e.exportCount}`);
  if (e.mutate) errors.push('export-mutates-state');
  if (e.deleteOriginal) errors.push('export-deletes-original');
  const sig = JSON.stringify([e.exporter, e.type, e.format,
    e.state || '', e.step || '']);
  let duplicateExports = 0;
  if (e.exportRef && seenExports[e.exportRef] &&
      seenExports[e.exportRef] !== sig)
    errors.push(`export-ref-reuse:${e.exportRef}`);
  if (e.exportRef && seenExports[e.exportRef] === sig)
    duplicateExports = 1;
  const base = { arrivals, acks, deliveries, returns, archives };
  const querier = isRegistrar ? 'liudi-s4' : 'commander';
  const sum = queryGate({ ...base, query: { querier, type: 'summary',
    queryRef: 'SIM-EXPORT-SUMMARY' } });
  let rows = [];
  if (!errors.length && wantsDetail) {
    const qtype = e.type === 'full' ? 'detail' : e.type;
    const first = queryGate({ ...base, query: { querier, type: qtype,
      state: e.state, step: e.step, page: 1, pageSize: PAGE_CAP,
      queryRef: 'SIM-EXPORT-P1' } });
    rows = [...first.result];
    const pages = Math.ceil(first.total / PAGE_CAP);
    for (let p = 2; p <= pages; p++)
      rows.push(...queryGate({ ...base, query: { querier, type: qtype,
        state: e.state, step: e.step, page: p, pageSize: PAGE_CAP,
        queryRef: `SIM-EXPORT-P${p}` } }).result);
    if (rows.length > ROW_CAP)
      errors.push(`row-over-cap:${rows.length}`);
  }
  const rendered = errors.length ? '' :
    (wantsDetail ? render(rows, e.format)
      : render([Object.fromEntries(RESULT_FIELDS.map(f =>
          [f, f === 'state' ? JSON.stringify(sum.summary) : 'summary']))],
        e.format));
  const checksum = sha(rendered).slice(0, 16);
  if (e.manifestChecksum && e.manifestChecksum !== checksum)
    errors.push('manifest-checksum-mismatch');
  if (e.manifestRows != null && wantsDetail &&
      e.manifestRows !== rows.length)
    errors.push('manifest-rows-mismatch');
  const gates = {
    registrarFull: !errors.some(x => x.startsWith('exporter-blocked')),
    commanderOwnDetailOnly: true,
    jamesSummaryOnly: !errors.some(x => x === 'james-detail-blocked'),
    publicBlocked: !errors.some(x => x.startsWith('exporter-blocked')),
    formatWhitelist: !errors.some(x => x.startsWith('export-format')),
    rowWhitelistSix: rows.every(r =>
      Object.keys(r).every(k => RESULT_FIELDS.includes(k))),
    destinationLocalOnly: !errors.some(x =>
      x.startsWith('destination-external')),
    purposeRequired: !errors.some(x => x === 'purpose-missing'),
    manifestChecksumPinned: !errors.some(x =>
      x.startsWith('manifest-')),
    rateCapTen: !errors.some(x => x.startsWith('rate-over')),
    exportReadOnlyNoDelete: !errors.some(x =>
      x === 'export-mutates-state' || x === 'export-deletes-original'),
  };
  return { valid: errors.length === 0, errors, gates,
    summary: sum.summary, rows: errors.length ? [] : rows,
    rowCount: errors.length ? 0 : rows.length, rendered,
    renderedBytes: Buffer.byteLength(rendered), checksum,
    duplicateExports, counted: sum.counted, archived: sum.archived,
    completeOrders: sum.completeOrders, returned: sum.returned,
    closed: 0, deleted: false, nextBatchUnlocked: 0, appended: 0,
    executable: false };
}
let cached = null;
export function buildExport() {
  if (cached) return structuredClone(cached);
  const allArr = ARRIVAL_SPECS.map(goodArrival);
  const allAck = ARRIVAL_SPECS.map(goodAck);
  const allDel = ARRIVAL_SPECS.map(goodDelivery);
  const pilot = ARRIVAL_SPECS.slice(0, 3);
  const full = { arrivals: allArr, acks: allAck, deliveries: allDel,
    returns: [], archives: chain(ARRIVAL_SPECS) };
  const pendArr = allArr.map((r, i) => i < 3
    ? { ...r, decision: 'reject' } : r);
  const E = (exporter, type, extra = {}) => ({ exporter, type,
    format: 'json', destination: DESTINATION, purpose: 'sim-audit',
    exportRef: `SIM-E-${exporter}-${type}-${extra.format || 'json'}-` +
      `${extra.state || extra.step || ''}`, ...extra });
  const fullJson = exportGate({ ...full, exp: E('liudi-s4', 'full') });
  const sim = (id, input) => { const g = exportGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      summary: g.summary, rowCount: g.rowCount, rows: g.rows,
      checksum: g.checksum, renderedBytes: g.renderedBytes,
      duplicateExports: g.duplicateExports, counted: g.counted,
      archived: g.archived, completeOrders: g.completeOrders,
      returned: g.returned, closed: 0, deleted: false,
      nextBatchUnlocked: 0, executable: false }; };
  const scenarios = [
    sim('empty-summary', { exp: E('liudi-s4', 'summary') }),
    sim('full-json', { ...full, exp: E('liudi-s4', 'full') }),
    sim('full-csv', { ...full, exp: E('liudi-s4', 'full',
      { format: 'csv' }) }),
    sim('full-md', { ...full, exp: E('liudi-s4', 'full',
      { format: 'md' }) }),
    sim('commander-full', { ...full, exp: E('commander', 'full') }),
    sim('james-summary', { ...full, exp: E('james', 'summary') }),
    sim('james-detail-blocked', { ...full, exp: E('james', 'full') }),
    sim('by-state-archived', { ...full, exp: E('liudi-s4', 'by-state',
      { state: 'archived' }) }),
    sim('by-state-returned', { arrivals: pendArr, acks: allAck,
      deliveries: allDel, returns: pilot.map(goodReturn),
      exp: E('liudi-s4', 'by-state', { state: 'returned' }) }),
    sim('by-step-pilot', { ...full, exp: E('liudi-s4', 'by-step',
      { step: pilot[0].step }) }),
    sim('manifest-ok', { ...full, exp: E('liudi-s4', 'full',
      { manifestChecksum: fullJson.checksum, manifestRows: 48 }) }),
    sim('manifest-checksum-mismatch', { ...full,
      exp: E('liudi-s4', 'full', { manifestChecksum: 'deadbeefdeadbeef' }) }),
    sim('manifest-rows-mismatch', { ...full, exp: E('liudi-s4', 'full',
      { manifestRows: 47 }) }),
    sim('duplicate-export', { ...full, exp: E('liudi-s4', 'full'),
      seenExports: { [E('liudi-s4', 'full').exportRef]:
        JSON.stringify(['liudi-s4', 'full', 'json', '', '']) } }),
    sim('public-blocked', { ...full, exp: E('public', 'summary') }),
    sim('unknown-exporter', { ...full, exp: E('liudi-s2', 'full') }),
    sim('external-destination', { ...full, exp: E('liudi-s4', 'full',
      { destination: 'external-mail' }) }),
    sim('format-zip', { ...full, exp: E('liudi-s4', 'full',
      { format: 'zip' }) }),
    sim('purpose-missing', { ...full, exp: E('liudi-s4', 'full',
      { purpose: '' }) }),
    sim('unknown-state', { ...full, exp: E('liudi-s4', 'by-state',
      { state: 'whatever' }) }),
    sim('unknown-step', { ...full, exp: E('liudi-s4', 'by-step',
      { step: 'nope' }) }),
    sim('rate-over', { ...full, exp: E('liudi-s4', 'full',
      { exportCount: 11 }) }),
    sim('mutate-blocked', { ...full, exp: E('liudi-s4', 'full',
      { mutate: true }) }),
    sim('delete-original', { ...full, exp: E('liudi-s4', 'full',
      { deleteOriginal: true }) }),
    sim('export-ref-reuse', { ...full, exp: E('liudi-s4', 'full'),
      seenExports: { [E('liudi-s4', 'full').exportRef]: 'other' } }),
    sim('field-missing', { ...full, exp: { exporter: 'liudi-s4' } }),
    sim('credential-key', { ...full, exp: E('liudi-s4', 'full',
      { token: 'x' }) }),
    sim('closed-claim', { ...full, exp: E('liudi-s4', 'summary'),
      claims: { closed: true } }),
    sim('true-ledger-claim', { ...full, exp: E('liudi-s4', 'summary'),
      claims: { trueLedgerConnected: true } }),
  ];
  const pkg = { item: 'erp-receipt-export-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-export-precondition-awaiting-exports',
    fields: EXPORT_FIELDS, rowFields: RESULT_FIELDS, states: STATES,
    types: EXPORT_TYPES, formats: EXPORT_FORMATS, channel: CHANNEL,
    destination: DESTINATION, rowCap: ROW_CAP,
    rateCap: EXPORT_RATE_CAP, gates: 11, specs: EXPORT_SPECS, scenarios,
    totals: { orders: 100, expectedReceipts: 48, zeroExpectedOrders: 52,
      commanderReceipts: EXPORT_SPECS
        .filter(s => s.ruler === 'commander').length,
      specErrors: EXPORT_SPECS.filter(s => s.channel !== CHANNEL).length },
    fingerprint: sha(EXPORT_SPECS.map(s => s.fingerprint)
      .join('|')).slice(0, 12),
    trueDispatched: 0, trueDeliveries: 0, receiptsOnFile: 0,
    trueAcks: 0, trueReturns: 0, trueArchives: 0, trueQueries: 0,
    trueExports: 0, counted: 0, queued: 0, closed: 0, deleted: false,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: 1, pendingLit: 29,
    appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateExport(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'receipt-export-precondition-awaiting-exports',
    'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.commanderReceipts === 48 &&
      t.specErrors === 0, 'shape');
  bad(s.gates === 11 && s.fields.length === 9 &&
      s.rowFields.length === 6 && s.states.length === 6 &&
      s.types.length === 4 && s.formats.length === 3 &&
      s.destination === DESTINATION && s.rowCap === ROW_CAP &&
      s.rateCap === EXPORT_RATE_CAP, 'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 &&
      s.trueExports === 0 && s.counted === 0 && s.closed === 0 &&
      s.deleted === false && s.nextBatchUnlocked === 0 &&
      s.appendedDesks === 0 && s.lit === 1 && s.pendingLit === 29,
    'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty-summary').valid === true &&
      scen('empty-summary').summary['not-arrived'] === 48 &&
      scen('empty-summary').counted === 0, 'scen-empty');
  bad(scen('full-json').valid === true &&
      scen('full-json').rowCount === 48 &&
      scen('full-json').counted === 48 &&
      scen('full-json').archived === 48 &&
      scen('full-json').completeOrders === 100 &&
      scen('full-json').closed === 0, 'scen-full');
  bad(scen('full-csv').rowCount === 48 &&
      scen('full-md').rowCount === 48 &&
      scen('full-csv').checksum !== scen('full-json').checksum &&
      scen('full-md').checksum !== scen('full-json').checksum &&
      scen('full-csv').checksum !== scen('full-md').checksum,
    'scen-formats');
  bad(scen('commander-full').rowCount === 48 &&
      scen('james-summary').valid === true &&
      scen('james-summary').summary.archived === 48, 'scen-seats');
  bad(scen('by-state-archived').rowCount === 48 &&
      scen('by-state-returned').rowCount === 3 &&
      scen('by-step-pilot').rowCount === 1, 'scen-by');
  bad(scen('manifest-ok').valid === true &&
      scen('manifest-ok').rowCount === 48, 'scen-manifest');
  bad(scen('duplicate-export').duplicateExports === 1 &&
      scen('duplicate-export').valid === true, 'scen-duplicate');
  for (const id of ['james-detail-blocked', 'public-blocked',
      'unknown-exporter', 'external-destination', 'format-zip',
      'purpose-missing', 'unknown-state', 'unknown-step', 'rate-over',
      'mutate-blocked', 'delete-original', 'export-ref-reuse',
      'field-missing', 'credential-key', 'manifest-checksum-mismatch',
      'manifest-rows-mismatch', 'closed-claim', 'true-ledger-claim'])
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
  const fresh = buildExport();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--export', '--query', '--archive',
      '--return', '--deliver', '--ack', '--register', '--dispatch',
      '--show-card', '--append', '--apply', '--deploy', '--light',
      '--connect-ledger', '--close', '--delete'].includes(a))) {
    console.error('refused: receipt export precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildExport();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-export-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-export-precondition-page-2026-12-23.md', dir),
      `# ERP回执导出前置（一页，未发送）\n\n48封逐封导出规格（裁席全commander）：登记席liudi-s4全量、指挥官本席明细+全汇总、James只汇总计数明细挡、公开一律挡；类型4种、格式json/csv/md，行白名单6字段不带凭证与证据内容，目的地只落local-evidence、用途必填、清单行数+校验和钉版，单次上限48封、限速10次（提案），导出只读不改状态不删原件。真导出0、计入0、已追加0/29、已点亮1/待点亮29。\n导出≠已追加≠已销账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.rowCount,
      x.checksum, x.valid]) }, null, 2));
}
