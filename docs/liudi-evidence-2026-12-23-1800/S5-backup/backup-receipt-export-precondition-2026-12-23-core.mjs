// 接口卡五栏：归件=器官backup｜功能=备份回执导出前置包(27封回执只读导出:导出席/范围/格式/清单校验,只读本地)｜输入=真调用querySpecs/receiptStates(回执查询前置)+REGISTRAR｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真导出生产、不真登记、不真写、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:投递/到场/确认/回送/归档/查询只判流转、留存与逐查——回执导出面无实算:谁能整批导出(登记席全量vs
// 裁席只导本席+汇总vs公开)、导出类型/格式白名单、导出行字段白名单怎样防凭证与证据内容外泄、越席导他人保留域封
// 怎样挡、席位不一致6封导出显什么状态、导出清单校验和怎样钉版防篡改、重复导出幂等、导出限额、目的地外发怎样挡、
// 导出会不会改状态/删原件,无一处实算;同名件施工前文件0、开关账「回执导出」命中0。
// 本包真调用上游receiptStates派生逐封状态、querySpecs钉查询规格指纹,不复制流转判定、不改上游本体。
// 诚实口径:导出≠已确认≠已计入≠已归档≠已关闭≠四证齐(仍0/4);executable恒false;导出只读不改状态不删原件;
// 公开/外部目的地一律挡;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { querySpecs, receiptStates, QUERY_STATES, RESULT_FIELDS } from './backup-receipt-query-precondition-2026-12-23-core.mjs';
import { deliverySpecs } from './backup-receipt-delivery-precondition-2026-12-23-core.mjs';
import { confirmationSpecs, ACK_TYPE } from './backup-receipt-confirmation-precondition-2026-12-23-core.mjs';
import { archiveSpecs } from './backup-receipt-archive-precondition-2026-12-23-core.mjs';
import { ARRIVAL_CHANNEL } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { receiptSpecs, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const EXPORT_SEATS = [REGISTRAR, 'commander', 'james']; // 提案:登记席全量,裁席只导本席明细+全汇总,公开不导
export const EXPORT_TYPES = ['full', 'by-batch', 'by-state', 'summary'];
export const EXPORT_FORMATS = ['json', 'csv', 'md']; // 提案格式白名单,二进制/压缩包不导
export const EXPORT_FIELDS = RESULT_FIELDS; // 与查询同一白名单,不带凭证与证据内容
export const EXPORT_DESTINATION = 'local-evidence'; // 提案:只落本地证据面,外部目的地挡
export const MAX_EXPORT_ROWS = 27; // 提案:单次导出上限27封(全台账),超限挡
export const RATE_LIMIT_PER_SEAT = 10; // 提案:同席单批导出上限10次,超限挡不连环重试
export function exportSpecs() {
  return querySpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, channel: ARRIVAL_CHANNEL,
      exportSeats: EXPORT_SEATS, exportTypes: EXPORT_TYPES, exportFormats: EXPORT_FORMATS,
      exportFields: EXPORT_FIELDS, destination: EXPORT_DESTINATION,
      maxExportRows: MAX_EXPORT_ROWS, rateLimitPerSeat: RATE_LIMIT_PER_SEAT,
      registrarFullExport: true, rulerOwnDetailOnly: true, publicExportDenied: true,
      externalDestinationDenied: true, purposeRequired: true,
      manifestChecksumRequired: true, exportReadOnlyNoStateChange: true,
      exportNeverDeletesOriginal: true, duplicateExportIdempotent: true,
      seatMismatchStateVisibleHeld: !s.seatConsistent,
      querySpecHash: s.specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateExportSpec(spec) {
  const errs = [], want = exportSpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (JSON.stringify(spec.exportSeats) !== JSON.stringify(EXPORT_SEATS)) errs.push(`${spec.id}:seats-drift`);
  if (JSON.stringify(spec.exportTypes) !== JSON.stringify(EXPORT_TYPES)) errs.push(`${spec.id}:types-drift`);
  if (JSON.stringify(spec.exportFormats) !== JSON.stringify(EXPORT_FORMATS)) errs.push(`${spec.id}:formats-drift`);
  if (JSON.stringify(spec.exportFields) !== JSON.stringify(EXPORT_FIELDS)) errs.push(`${spec.id}:fields-drift`);
  if (spec.destination !== EXPORT_DESTINATION) errs.push(`${spec.id}:destination-drift`);
  if (spec.maxExportRows !== MAX_EXPORT_ROWS || spec.rateLimitPerSeat !== RATE_LIMIT_PER_SEAT) errs.push(`${spec.id}:limit-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (!spec.registrarFullExport || !spec.rulerOwnDetailOnly || !spec.publicExportDenied || !spec.externalDestinationDenied || !spec.purposeRequired || !spec.manifestChecksumRequired || !spec.exportReadOnlyNoStateChange || !spec.exportNeverDeletesOriginal || !spec.duplicateExportIdempotent)
    errs.push(`${spec.id}:export-clause-missing`);
  if (spec.seatMismatchStateVisibleHeld !== want.seatMismatchStateVisibleHeld) errs.push(`${spec.id}:seat-held-drift`);
  if (spec.querySpecHash !== want.querySpecHash) errs.push(`${spec.id}:query-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.exported === true) errs.push('claim-forbidden');
  return errs;
}
// 导出闸(干跑投影):逐件过导出层(席位∩类型∩格式∩范围∩目的地∩用途∩限额∩exportRef唯一∩只读声明),
// 导出行只出白名单字段,清单带行数+校验和钉版;导出不改状态不删原件,前后counted/archived须一致。
export function exportGate({ exports = [], archives = [], returns = [], deliveries = [], acks = [], dispatchedIds = [], watermark = 0, seatRuled = false } = {}) {
  const specs = exportSpecs();
  const { states, gate } = receiptStates({ archives, returns, deliveries, acks, dispatchedIds, watermark, seatRuled });
  const row = s => ({ id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch, seatConsistent: s.seatConsistent, state: states[s.id] });
  const visible = (seat, s) => seat === REGISTRAR || seat === s.rulerSeat;
  const invalid = [], duplicates = [], results = [], seenRef = new Map(), perSeat = {};
  for (const e of exports) {
    const sig = JSON.stringify([e?.exporterSeat, e?.exportType, e?.batch ?? null, e?.state ?? null, e?.format, e?.destination]);
    if (e?.exportRef && seenRef.has(e.exportRef)) {
      if (seenRef.get(e.exportRef) === sig) { duplicates.push({ exportRef: e.exportRef, why: 'duplicate-export-idempotent' }); continue; }
      invalid.push({ exportRef: e.exportRef, why: 'export-ref-reused-different-export' }); continue;
    }
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    if (e?.mutate === true || e?.ack === true || e?.close === true || e?.delete === true || e?.deleteOriginal === true) errs.push('export-must-be-readonly');
    if (!EXPORT_SEATS.includes(e?.exporterSeat)) errs.push(e?.exporterSeat === 'public' ? 'public-export-denied' : 'exporter-seat-unknown');
    if (!EXPORT_TYPES.includes(e?.exportType)) errs.push('export-type-invalid');
    if (!EXPORT_FORMATS.includes(e?.format)) errs.push('export-format-invalid');
    if (e?.destination !== EXPORT_DESTINATION) errs.push('external-destination-denied');
    if (!e?.purpose || typeof e.purpose !== 'string' || e.purpose.length < 4) errs.push('purpose-required');
    if (!e?.exportRef) errs.push('export-ref-missing');
    let rows = null, summary = null;
    if (!errs.length) {
      perSeat[e.exporterSeat] = (perSeat[e.exporterSeat] ?? 0) + 1;
      if (perSeat[e.exporterSeat] > RATE_LIMIT_PER_SEAT) errs.push('rate-limit-exceeded');
    }
    if (!errs.length && e.exportType === 'full') {
      rows = specs.filter(s => visible(e.exporterSeat, s)).map(row);
    } else if (!errs.length && e.exportType === 'by-batch') {
      if (!specs.some(s => s.dispatchBatch === e.batch)) errs.push('unknown-batch');
      else rows = specs.filter(s => s.dispatchBatch === e.batch && visible(e.exporterSeat, s)).map(row);
    } else if (!errs.length && e.exportType === 'by-state') {
      if (!QUERY_STATES.includes(e.state)) errs.push('unknown-state');
      else rows = specs.filter(s => states[s.id] === e.state && visible(e.exporterSeat, s)).map(row);
    } else if (!errs.length && e.exportType === 'summary') {
      summary = Object.fromEntries(QUERY_STATES.map(st => [st, specs.filter(s => states[s.id] === st).length]));
      rows = [];
    }
    if (!errs.length && rows.length > MAX_EXPORT_ROWS) errs.push('export-rows-over-limit');
    if (!errs.length && e.manifestChecksum !== undefined) {
      const want = sha(JSON.stringify(rows)).slice(0, 12);
      if (e.manifestChecksum !== want) errs.push('manifest-checksum-mismatch');
    }
    if (errs.length) { invalid.push({ exportRef: e?.exportRef ?? null, why: errs.join('+') }); continue; }
    seenRef.set(e.exportRef, sig);
    results.push({ exportRef: e.exportRef, exporterSeat: e.exporterSeat, exportType: e.exportType,
      format: e.format, destination: e.destination, total: rows.length, rows, summary,
      manifest: { fields: EXPORT_FIELDS, rowCount: rows.length, checksum: sha(JSON.stringify(rows)).slice(0, 12) } });
  }
  return { exports: exports.length, results, invalid, duplicates, states,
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
export async function buildExport() {
  const specs = exportSpecs(), all = simDeliveries(), acks = simAcks(), allIds = specs.map(s => s.id);
  const full = { deliveries: all, acks, dispatchedIds: allIds, seatRuled: true, archives: chainArchives(specs) };
  const unruled = { deliveries: all, acks, dispatchedIds: allIds };
  const E = (over = {}) => ({ exportRef: 'SIM-ONLY-e1', exporterSeat: REGISTRAR, exportType: 'summary',
    format: 'json', destination: EXPORT_DESTINATION, purpose: 'SIM-ONLY-audit', simOnly: true, ...over });
  const A = (name, opts) => { const r = exportGate(opts);
    return { name, counted: r.counted, archived: r.archived,
      results: r.results.map(x => ({ exportType: x.exportType, format: x.format, total: x.total,
        checksum: x.manifest.checksum, summary: x.summary,
        states: [...new Set(x.rows.map(y => y.state))] })),
      invalid: r.invalid, duplicates: r.duplicates.length, full: r.fullChainCounted }; };
  const scenes = [
    A('no-export', {}),
    A('registrar-summary-empty', { exports: [E()] }),
    A('registrar-full-not-arrived', { exports: [E({ exportType: 'full' })] }),
    A('all-archived-full-json', { ...full, exports: [E({ exportType: 'full' })] }),
    A('all-archived-full-csv', { ...full, exports: [E({ exportType: 'full', format: 'csv' })] }),
    A('commander-full-own-only', { ...full, exports: [E({ exporterSeat: 'commander', exportType: 'full' })] }),
    A('james-full-own-only', { ...full, exports: [E({ exporterSeat: 'james', exportType: 'full' })] }),
    A('commander-summary-all-counts', { ...full, exports: [E({ exporterSeat: 'commander' })] }),
    A('commander-by-batch-filtered-own', { ...full, exports: [E({ exporterSeat: 'commander', exportType: 'by-batch', batch: 2 })] }),
    A('registrar-by-batch-all', { ...full, exports: [E({ exportType: 'by-batch', batch: 3 })] }),
    A('registrar-by-state-archived', { ...full, exports: [E({ exportType: 'by-state', state: 'archived' })] }),
    A('seat-mismatch-held-visible', { ...unruled, exports: [E({ exportType: 'by-state', state: 'held' })] }),
    A('duplicate-export-idempotent', { exports: [E(), E()] }),
    A('export-ref-reused-different', { exports: [E(), E({ exportType: 'full' })] }),
    A('public-denied', { exports: [E({ exporterSeat: 'public' })] }),
    A('unknown-seat-denied', { exports: [E({ exporterSeat: 'stranger' })] }),
    A('external-destination-denied', { exports: [E({ destination: 'external-mail' })] }),
    A('format-invalid', { exports: [E({ format: 'zip' })] }),
    A('purpose-missing', { exports: [E({ purpose: '' })] }),
    A('rate-limit-exceeded', { exports: Array.from({ length: RATE_LIMIT_PER_SEAT + 1 }, (_, i) => E({ exportRef: 'SIM-ONLY-e' + i })) }),
    A('unknown-state', { exports: [E({ exportType: 'by-state', state: 'lost' })] }),
    A('unknown-batch', { exports: [E({ exportType: 'by-batch', batch: 99 })] }),
    A('delete-original-denied', { exports: [E({ deleteOriginal: true })] }),
    A('credential-field-invalid', { exports: [E({ secret: 'SIM' })] }),
    A('manifest-checksum-mismatch', { ...full, exports: [E({ exportType: 'full', manifestChecksum: 'deadbeef0000' })] }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-export-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    channel: ARRIVAL_CHANNEL, exportSeats: EXPORT_SEATS, exportTypes: EXPORT_TYPES,
    exportFormats: EXPORT_FORMATS, exportFields: EXPORT_FIELDS, destination: EXPORT_DESTINATION,
    maxExportRows: MAX_EXPORT_ROWS, rateLimitPerSeat: RATE_LIMIT_PER_SEAT,
    totalReceipts: specs.length,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateExportSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: receiptStates({}).gate.counted,
    trueExports: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'receipt-export-precondition-awaiting-exports',
    boundary: '导出≠已确认≠已计入≠已归档≠已关闭≠四证齐(仍0/4);登记席全量导出,裁席只导本席明细加全汇总计数,公开与外部目的地一律挡,格式白名单json/csv/md,导出行只出白名单字段不带凭证与证据内容,清单校验和钉版,导出只读不改状态不删原件,重复导出幂等,单次上限27封与同席限速10次提案,席位不一致6封未裁导出显held待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
}
export function validateExport(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (JSON.stringify(d.exportSeats) !== JSON.stringify(EXPORT_SEATS)) errs.push('导出席漂移');
  if (JSON.stringify(d.exportFormats) !== JSON.stringify(EXPORT_FORMATS)) errs.push('格式白名单漂移');
  if (JSON.stringify(d.exportFields) !== JSON.stringify(EXPORT_FIELDS)) errs.push('字段白名单漂移');
  if (d.destination !== EXPORT_DESTINATION) errs.push('目的地漂移');
  if (d.maxExportRows !== MAX_EXPORT_ROWS || d.rateLimitPerSeat !== RATE_LIMIT_PER_SEAT) errs.push('限额漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-export']?.results.length !== 0 || sc['no-export']?.counted !== 0) errs.push('基础场景漂移');
  if (sc['registrar-summary-empty']?.results[0]?.summary?.['not-arrived'] !== 27) errs.push('空汇总漂移');
  if (sc['registrar-full-not-arrived']?.results[0]?.total !== 27 || sc['registrar-full-not-arrived']?.results[0]?.states[0] !== 'not-arrived') errs.push('全量未到场漂移');
  if (sc['all-archived-full-json']?.results[0]?.total !== 27 || sc['all-archived-full-json']?.counted !== 27) errs.push('全归档导出漂移');
  if (sc['all-archived-full-csv']?.results[0]?.checksum !== sc['all-archived-full-json']?.results[0]?.checksum) errs.push('格式校验和漂移');
  if (sc['commander-full-own-only']?.results[0]?.total !== 19) errs.push('指挥官本席导出漂移');
  if (sc['james-full-own-only']?.results[0]?.total !== 8) errs.push('James本席导出漂移');
  if (sc['commander-summary-all-counts']?.results[0]?.summary?.archived !== 27) errs.push('裁席汇总漂移');
  if (sc['commander-by-batch-filtered-own']?.results[0]?.total !== 0) errs.push('批2指挥官过滤漂移');
  if (sc['registrar-by-batch-all']?.results[0]?.total !== 9) errs.push('登记席按批漂移');
  if (sc['registrar-by-state-archived']?.results[0]?.total !== 27) errs.push('按状态导出漂移');
  if (sc['seat-mismatch-held-visible']?.results[0]?.total !== 15 || sc['seat-mismatch-held-visible']?.counted !== 12) errs.push('席位不一致held漂移');
  if (sc['duplicate-export-idempotent']?.results.length !== 1 || sc['duplicate-export-idempotent']?.duplicates !== 1) errs.push('重复导出双导');
  if (sc['rate-limit-exceeded']?.results.length !== RATE_LIMIT_PER_SEAT || !sc['rate-limit-exceeded']?.invalid.length) errs.push('限速漂移');
  for (const n of ['export-ref-reused-different', 'public-denied', 'unknown-seat-denied',
    'external-destination-denied', 'format-invalid', 'purpose-missing', 'unknown-state',
    'unknown-batch', 'delete-original-denied', 'credential-field-invalid', 'manifest-checksum-mismatch'])
    if (!sc[n]?.invalid?.length) errs.push(n + '未挡');
  if (d.trueExports || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执导出前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封导出规格(登记席全量/裁席本席明细+汇总/公开与外部目的地挡,格式${d.exportFormats.join('/')},字段白名单${d.exportFields.join('/')},单次≤${d.maxExportRows}封限速${d.rateLimitPerSeat}提案,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真导出0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})未裁显held、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query', '--export'].includes(x))) {
    console.error('拒绝:回执导出前置包只读本地不派发不真导出生产不登记不真写'); process.exit(2);
  }
  const d = await buildExport();
  const errs = validateExport(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-export-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-export-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:results${s.results.length}/counted${s.counted}/archived${s.archived}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
