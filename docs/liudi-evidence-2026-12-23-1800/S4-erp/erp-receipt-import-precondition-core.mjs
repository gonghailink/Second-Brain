// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不覆盖、不删除、不自销账）
// ③输入: ERP回执导出真导入（48封，裁席全commander）；
//        导入imp{importer,type,format,source,purpose,importRef,importCount,rows,summary,manifestChecksum,manifestRows}仅SIM-ONLY
// ④输出: 48封逐封导入规格+导入11字段+行白名单6字段+类型3种+格式3种+导入闸11闸
//        （登记席全量/指挥官本席明细+全汇总/James只汇总计数明细挡/公开未知席挡/
//        来源只收local-evidence外部挡/用途必填/清单行数+校验和钉版/行状态须与当前派生状态对版过期清单挡/
//        单次上限48封提案/限速10次提案/只核验不改状态不覆盖不删原件/重复导入幂等；
//        executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected/deleted=false、
//        ruling=null；导入核验≠已确认≠已计入≠已归档≠已追加≠已点亮≠已接真账≠已销账≠已删除；
//        导入席分级/来源/白名单/过期口径/限额待指挥官裁，真账P5/P11升James。
// 真缺口: 回执投递/到场/确认/回送/归档/查询/导出只判流转、终局留存、逐查与整批导出——
// 导入面（导出清单回程核验）无一处实算：谁能导入、来源白名单、格式/行字段白名单防凭证与
// 证据内容混入、清单校验和与行数钉版防篡改、行状态与当前派生状态不符（过期清单）怎样挡、
// 未知封/重复行/越席行怎样挡、重复幂等、限额、导入改不改状态/覆盖/删原件；
// 同名件施工前文件0、开关账「ERP回执导入」命中0。本包真调用上游exportGate生成导出行/清单、
// queryGate派生逐封当前状态核验，不复制流转判定、不改上游本体。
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
import { EXPORT_SPECS, EXPORT_FORMATS, DESTINATION, exportGate }
  from './erp-receipt-export-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const IMPORT_FIELDS = ['importer', 'type', 'format', 'source',
  'purpose', 'importRef', 'importCount', 'rows', 'summary',
  'manifestChecksum', 'manifestRows'];
export const IMPORT_TYPES = ['full', 'partial', 'summary'];
export const IMPORT_FORMATS = EXPORT_FORMATS;
export const ROW_CAP = 48; // 提案:单次上限48封
export const IMPORT_RATE_CAP = 10; // 提案:同席限速10次
export const SOURCE = DESTINATION; // 提案:只收本地证据面导出清单
const CRED = ['token', 'secret', 'password', 'apiKey', 'credential'];
export const IMPORT_SPECS = EXPORT_SPECS.map(s => ({
  step: s.step, layer: s.layer, ruler: s.ruler, channel: s.channel,
  exportFingerprint: s.fingerprint,
  fingerprint: sha([s.step, s.fingerprint, 'liudi-s4', SOURCE]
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
function currentRows(base) {
  const first = queryGate({ ...base, query: { querier: 'liudi-s4',
    type: 'detail', page: 1, pageSize: PAGE_CAP,
    queryRef: 'SIM-IMPORT-CUR-P1' } });
  const rows = [...first.result];
  const pages = Math.ceil(first.total / PAGE_CAP);
  for (let p = 2; p <= pages; p++)
    rows.push(...queryGate({ ...base, query: { querier: 'liudi-s4',
      type: 'detail', page: p, pageSize: PAGE_CAP,
      queryRef: `SIM-IMPORT-CUR-P${p}` } }).result);
  return { rows, summary: first.summary, counted: first.counted,
    archived: first.archived, completeOrders: first.completeOrders,
    returned: first.returned };
}
export function importGate({ arrivals = [], acks = [], deliveries = [],
    returns = [], archives = [], imp = {}, seenImports = {},
    claims = {} } = {}) {
  const errors = [];
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  const e = imp || {};
  if (!e.importer || !e.type || !e.format || !e.source || !e.importRef)
    errors.push('import-field-missing');
  if (CRED.some(k => k in e)) errors.push('credential-key:import');
  if (e.type && !IMPORT_TYPES.includes(e.type))
    errors.push(`import-type-invalid:${e.type}`);
  if (e.format && !IMPORT_FORMATS.includes(e.format))
    errors.push(`import-format-invalid:${e.format}`);
  const isRegistrar = e.importer === 'liudi-s4';
  const isCommander = e.importer === 'commander';
  const isJames = e.importer === 'james';
  if (e.importer && !isRegistrar && !isCommander && !isJames)
    errors.push(`importer-blocked:${e.importer}`);
  const wantsDetail = e.type && e.type !== 'summary';
  if (wantsDetail && isJames) errors.push('james-detail-blocked');
  if (e.source && e.source !== SOURCE)
    errors.push(`source-external:${e.source}`);
  if (!e.purpose) errors.push('purpose-missing');
  if ((e.importCount ?? 1) > IMPORT_RATE_CAP)
    errors.push(`rate-over-cap:${e.importCount}`);
  if (e.mutate) errors.push('import-mutates-state');
  if (e.overwrite) errors.push('import-overwrites');
  if (e.deleteOriginal) errors.push('import-deletes-original');
  const rows = Array.isArray(e.rows) ? e.rows : [];
  if (wantsDetail && !Array.isArray(e.rows)) errors.push('rows-missing');
  if (rows.length > ROW_CAP) errors.push(`row-over-cap:${rows.length}`);
  if (e.type === 'full' && Array.isArray(e.rows) && rows.length !== 48)
    errors.push(`full-rows-not-48:${rows.length}`);
  if (e.type === 'partial' && Array.isArray(e.rows) && rows.length === 0)
    errors.push('partial-rows-empty');
  const base = { arrivals, acks, deliveries, returns, archives };
  const cur = currentRows(base);
  const curByStep = new Map(cur.rows.map(r => [r.step, r]));
  const seenSteps = new Set();
  for (const r of rows) {
    if (!r || typeof r !== 'object') { errors.push('row-invalid'); continue; }
    if (CRED.some(k => k in r)) errors.push('credential-key:row');
    const extra = Object.keys(r).filter(k => !RESULT_FIELDS.includes(k));
    if (extra.length) errors.push('row-extra-field:' + extra.join(','));
    if (!curByStep.has(r.step)) { errors.push(`step-unknown:${r.step}`); continue; }
    if (seenSteps.has(r.step)) errors.push(`row-duplicate:${r.step}`);
    seenSteps.add(r.step);
    if (r.ruler !== 'commander') errors.push(`row-cross-seat:${r.step}`);
    if (!STATES.includes(r.state)) errors.push(`state-unknown:${r.state}`);
    else if (r.state !== curByStep.get(r.step).state)
      errors.push(`row-stale-state:${r.step}`);
    if (r.fingerprint !== curByStep.get(r.step).fingerprint)
      errors.push(`row-fingerprint-drift:${r.step}`);
  }
  if (e.type === 'summary') {
    if (!e.summary || typeof e.summary !== 'object')
      errors.push('summary-missing');
    else if (JSON.stringify(e.summary) !== JSON.stringify(cur.summary))
      errors.push('summary-mismatch');
    if (rows.length) errors.push('summary-with-detail-rows');
  }
  const rendered = wantsDetail && IMPORT_FORMATS.includes(e.format)
    ? render(rows, e.format) : '';
  const checksum = sha(rendered).slice(0, 16);
  if (e.manifestChecksum && wantsDetail &&
      e.manifestChecksum !== checksum)
    errors.push('manifest-checksum-mismatch');
  if (e.manifestRows != null && wantsDetail &&
      e.manifestRows !== rows.length)
    errors.push('manifest-rows-mismatch');
  const sig = JSON.stringify([e.importer, e.type, e.format,
    rows.map(r => r && r.step).join(',')]);
  let duplicateImports = 0;
  if (e.importRef && seenImports[e.importRef] &&
      seenImports[e.importRef] !== sig)
    errors.push(`import-ref-reuse:${e.importRef}`);
  if (e.importRef && seenImports[e.importRef] === sig)
    duplicateImports = 1;
  const gates = {
    registrarFull: !errors.some(x => x.startsWith('importer-blocked')),
    commanderOwnDetailOnly: !errors.some(x =>
      x.startsWith('row-cross-seat')),
    jamesSummaryOnly: !errors.some(x => x === 'james-detail-blocked'),
    publicBlocked: !errors.some(x => x.startsWith('importer-blocked')),
    formatWhitelist: !errors.some(x => x.startsWith('import-format')),
    rowWhitelistSix: !errors.some(x => x.startsWith('row-extra-field')),
    sourceLocalOnly: !errors.some(x => x.startsWith('source-external')),
    purposeRequired: !errors.some(x => x === 'purpose-missing'),
    manifestChecksumPinned: !errors.some(x =>
      x.startsWith('manifest-')),
    staleStateBlocked: !errors.some(x =>
      x.startsWith('row-stale-state')),
    importReadOnlyNoOverwriteNoDelete: !errors.some(x =>
      x === 'import-mutates-state' || x === 'import-overwrites' ||
      x === 'import-deletes-original'),
  };
  return { valid: errors.length === 0, errors, gates,
    summary: cur.summary, rows: errors.length ? [] : rows,
    rowCount: errors.length ? 0 : rows.length, checksum,
    duplicateImports, counted: cur.counted, archived: cur.archived,
    completeOrders: cur.completeOrders, returned: cur.returned,
    closed: 0, deleted: false, nextBatchUnlocked: 0, appended: 0,
    executable: false };
}
let cached = null;
export function buildImport() {
  if (cached) return structuredClone(cached);
  const allArr = ARRIVAL_SPECS.map(goodArrival);
  const allAck = ARRIVAL_SPECS.map(goodAck);
  const allDel = ARRIVAL_SPECS.map(goodDelivery);
  const full = { arrivals: allArr, acks: allAck, deliveries: allDel,
    returns: [], archives: chain(ARRIVAL_SPECS) };
  const expOf = (base, format = 'json') => exportGate({ ...base,
    exp: { exporter: 'liudi-s4', type: 'full', format,
      destination: DESTINATION, purpose: 'sim-audit',
      exportRef: `SIM-EXP-FOR-IMPORT-${format}` } });
  const fullJson = expOf(full);
  const fullCsv = expOf(full, 'csv');
  const fullMd = expOf(full, 'md');
  const emptyJson = expOf({});
  const I = (importer, type, extra = {}) => ({ importer, type,
    format: 'json', source: SOURCE, purpose: 'sim-audit',
    importRef: `SIM-I-${importer}-${type}-${extra.format || 'json'}`,
    rows: fullJson.rows, manifestChecksum: fullJson.checksum,
    manifestRows: 48, ...extra });
  const sim = (id, input) => { const g = importGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      summary: g.summary, rowCount: g.rowCount, rows: g.rows,
      checksum: g.checksum, duplicateImports: g.duplicateImports,
      counted: g.counted, archived: g.archived,
      completeOrders: g.completeOrders, returned: g.returned, closed: 0,
      deleted: false, nextBatchUnlocked: 0, executable: false }; };
  const staleRows = fullJson.rows.map((r, i) => i === 0
    ? { ...r, state: 'counted' } : r);
  const scenarios = [
    sim('empty-summary', { imp: I('liudi-s4', 'summary',
      { rows: undefined, summary: emptyJson.summary,
        manifestChecksum: undefined, manifestRows: undefined }) }),
    sim('empty-full', { imp: I('liudi-s4', 'full',
      { rows: emptyJson.rows, manifestChecksum: emptyJson.checksum }) }),
    sim('full-json', { ...full, imp: I('liudi-s4', 'full') }),
    sim('full-csv', { ...full, imp: I('liudi-s4', 'full',
      { format: 'csv', manifestChecksum: fullCsv.checksum }) }),
    sim('full-md', { ...full, imp: I('liudi-s4', 'full',
      { format: 'md', manifestChecksum: fullMd.checksum }) }),
    sim('partial-3', { ...full, imp: I('liudi-s4', 'partial',
      { rows: fullJson.rows.slice(0, 3),
        manifestChecksum: undefined, manifestRows: 3 }) }),
    sim('commander-full', { ...full, imp: I('commander', 'full') }),
    sim('james-summary', { ...full, imp: I('james', 'summary',
      { rows: undefined, summary: fullJson.summary,
        manifestChecksum: undefined, manifestRows: undefined }) }),
    sim('james-detail-blocked', { ...full, imp: I('james', 'full') }),
    sim('duplicate-import', { ...full, imp: I('liudi-s4', 'full'),
      seenImports: { [I('liudi-s4', 'full').importRef]:
        JSON.stringify(['liudi-s4', 'full', 'json',
          fullJson.rows.map(r => r.step).join(',')]) } }),
    sim('public-blocked', { ...full, imp: I('public', 'summary',
      { rows: undefined, summary: fullJson.summary }) }),
    sim('unknown-importer', { ...full, imp: I('liudi-s2', 'full') }),
    sim('external-source', { ...full, imp: I('liudi-s4', 'full',
      { source: 'external-file' }) }),
    sim('format-zip', { ...full, imp: I('liudi-s4', 'full',
      { format: 'zip' }) }),
    sim('purpose-missing', { ...full, imp: I('liudi-s4', 'full',
      { purpose: '' }) }),
    sim('stale-state', { ...full, imp: I('liudi-s4', 'full',
      { rows: staleRows, manifestChecksum: undefined }) }),
    sim('unknown-step', { ...full, imp: I('liudi-s4', 'partial',
      { rows: [{ ...fullJson.rows[0], step: 'nope' }],
        manifestChecksum: undefined, manifestRows: 1 }) }),
    sim('extra-field', { ...full, imp: I('liudi-s4', 'partial',
      { rows: [{ ...fullJson.rows[0], evidencePath: 'x' }],
        manifestChecksum: undefined, manifestRows: 1 }) }),
    sim('duplicate-row', { ...full, imp: I('liudi-s4', 'partial',
      { rows: [fullJson.rows[0], fullJson.rows[0]],
        manifestChecksum: undefined, manifestRows: 2 }) }),
    sim('full-missing-row', { ...full, imp: I('liudi-s4', 'full',
      { rows: fullJson.rows.slice(0, 47),
        manifestChecksum: undefined, manifestRows: 47 }) }),
    sim('cross-seat-row', { ...full, imp: I('commander', 'partial',
      { rows: [{ ...fullJson.rows[0], ruler: 'james' }],
        manifestChecksum: undefined, manifestRows: 1 }) }),
    sim('manifest-checksum-mismatch', { ...full,
      imp: I('liudi-s4', 'full',
        { manifestChecksum: 'deadbeefdeadbeef' }) }),
    sim('manifest-rows-mismatch', { ...full, imp: I('liudi-s4', 'full',
      { manifestRows: 47 }) }),
    sim('summary-mismatch', { ...full, imp: I('liudi-s4', 'summary',
      { rows: undefined, summary: emptyJson.summary,
        manifestChecksum: undefined, manifestRows: undefined }) }),
    sim('rate-over', { ...full, imp: I('liudi-s4', 'full',
      { importCount: 11 }) }),
    sim('overwrite-blocked', { ...full, imp: I('liudi-s4', 'full',
      { overwrite: true }) }),
    sim('delete-original', { ...full, imp: I('liudi-s4', 'full',
      { deleteOriginal: true }) }),
    sim('import-ref-reuse', { ...full, imp: I('liudi-s4', 'full'),
      seenImports: { [I('liudi-s4', 'full').importRef]: 'other' } }),
    sim('field-missing', { ...full, imp: { importer: 'liudi-s4' } }),
    sim('credential-key', { ...full, imp: I('liudi-s4', 'full',
      { token: 'x' }) }),
    sim('closed-claim', { ...full, imp: I('liudi-s4', 'summary',
      { rows: undefined, summary: fullJson.summary }),
      claims: { closed: true } }),
    sim('true-ledger-claim', { ...full, imp: I('liudi-s4', 'summary',
      { rows: undefined, summary: fullJson.summary }),
      claims: { trueLedgerConnected: true } }),
  ];
  const pkg = { item: 'erp-receipt-import-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-import-precondition-awaiting-imports',
    fields: IMPORT_FIELDS, rowFields: RESULT_FIELDS, states: STATES,
    types: IMPORT_TYPES, formats: IMPORT_FORMATS, channel: CHANNEL,
    source: SOURCE, rowCap: ROW_CAP, rateCap: IMPORT_RATE_CAP,
    gates: 11, specs: IMPORT_SPECS, scenarios,
    totals: { orders: 100, expectedReceipts: 48, zeroExpectedOrders: 52,
      commanderReceipts: IMPORT_SPECS
        .filter(s => s.ruler === 'commander').length,
      specErrors: IMPORT_SPECS.filter(s => s.channel !== CHANNEL).length },
    fingerprint: sha(IMPORT_SPECS.map(s => s.fingerprint)
      .join('|')).slice(0, 12),
    trueDispatched: 0, trueDeliveries: 0, receiptsOnFile: 0,
    trueAcks: 0, trueReturns: 0, trueArchives: 0, trueQueries: 0,
    trueExports: 0, trueImports: 0, counted: 0, queued: 0, closed: 0,
    deleted: false, nextBatchUnlocked: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: 1, pendingLit: 29,
    appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateImport(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'receipt-import-precondition-awaiting-imports',
    'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.commanderReceipts === 48 &&
      t.specErrors === 0, 'shape');
  bad(s.gates === 11 && s.fields.length === 11 &&
      s.rowFields.length === 6 && s.states.length === 6 &&
      s.types.length === 3 && s.formats.length === 3 &&
      s.source === SOURCE && s.rowCap === ROW_CAP &&
      s.rateCap === IMPORT_RATE_CAP, 'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 &&
      s.trueExports === 0 && s.trueImports === 0 && s.counted === 0 &&
      s.closed === 0 && s.deleted === false &&
      s.nextBatchUnlocked === 0 && s.appendedDesks === 0 &&
      s.lit === 1 && s.pendingLit === 29, 'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty-summary').valid === true &&
      scen('empty-summary').summary['not-arrived'] === 48 &&
      scen('empty-summary').counted === 0, 'scen-empty');
  bad(scen('empty-full').valid === true &&
      scen('empty-full').rowCount === 48 &&
      scen('empty-full').counted === 0, 'scen-empty-full');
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
  bad(scen('partial-3').rowCount === 3 &&
      scen('commander-full').rowCount === 48 &&
      scen('james-summary').valid === true &&
      scen('james-summary').summary.archived === 48, 'scen-seats');
  bad(scen('duplicate-import').duplicateImports === 1 &&
      scen('duplicate-import').valid === true, 'scen-duplicate');
  for (const id of ['james-detail-blocked', 'public-blocked',
      'unknown-importer', 'external-source', 'format-zip',
      'purpose-missing', 'stale-state', 'unknown-step', 'extra-field',
      'duplicate-row', 'full-missing-row', 'cross-seat-row',
      'manifest-checksum-mismatch', 'manifest-rows-mismatch',
      'summary-mismatch', 'rate-over', 'overwrite-blocked',
      'delete-original', 'import-ref-reuse', 'field-missing',
      'credential-key', 'closed-claim', 'true-ledger-claim'])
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
  const fresh = buildImport();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--import', '--export', '--query',
      '--archive', '--return', '--deliver', '--ack', '--register',
      '--dispatch', '--show-card', '--append', '--apply', '--deploy',
      '--light', '--connect-ledger', '--close', '--delete'].includes(a))) {
    console.error('refused: receipt import precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildImport();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-import-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-import-precondition-page-2026-12-23.md', dir),
      `# ERP回执导入前置（一页，未发送）\n\n48封逐封导入规格（裁席全commander）：登记席liudi-s4全量、指挥官本席明细+全汇总、James只汇总计数明细挡、公开一律挡；类型full/partial/summary、格式json/csv/md，行白名单6字段不带凭证与证据内容，来源只收local-evidence、用途必填、清单行数+校验和钉版、行状态须与当前派生状态对版（过期清单挡），单次上限48封、限速10次（提案），导入只核验不改状态不覆盖不删原件。真导入0、计入0、已追加0/29、已点亮1/待点亮29。\n导入核验≠已追加≠已销账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.rowCount,
      x.checksum, x.valid]) }, null, 2));
}
