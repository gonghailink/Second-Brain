// 接口卡五栏：归件=器官backup｜功能=备份回执导入前置包(27封回执导出清单只读导入核验:导入席/来源/格式/清单校验和/行状态对版,只读本地)｜输入=真调用exportSpecs/exportGate(回执导出前置)+receiptStates(回执查询前置)+REGISTRAR｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真导入生产、不真登记、不真写、不覆盖、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:投递/到场/确认/回送/归档/查询/导出只判流转、留存、逐查与整批导出——回执导入面(导出清单回程
// 核验)无实算:谁能导入(登记席全量vs裁席只导本席vs公开)、来源白名单(只收本地证据面导出清单vs外部文件)、
// 格式/行字段白名单怎样防凭证与证据内容混入、清单校验和与行数怎样钉版防篡改、行状态与当前派生状态
// 不符(过期清单)怎样挡、未知封/重复行/越席导他人保留域封怎样挡、席位不一致6封导入显什么状态、
// 重复导入幂等、导入限额、导入会不会改状态/覆盖/删原件,无一处实算;同名件施工前文件0、开关账「回执导入」命中0。
// 本包真调用上游exportGate生成导出行与清单、receiptStates派生逐封当前状态,不复制流转判定、不改上游本体。
// 诚实口径:导入核验≠已确认≠已计入≠已归档≠已关闭≠四证齐(仍0/4);executable恒false;导入只核验不改状态
// 不覆盖不删原件;公开/外部来源一律挡;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportSpecs, exportGate, EXPORT_FIELDS, EXPORT_FORMATS, EXPORT_DESTINATION, MAX_EXPORT_ROWS, RATE_LIMIT_PER_SEAT } from './backup-receipt-export-precondition-2026-12-23-core.mjs';
import { receiptStates, QUERY_STATES } from './backup-receipt-query-precondition-2026-12-23-core.mjs';
import { deliverySpecs } from './backup-receipt-delivery-precondition-2026-12-23-core.mjs';
import { confirmationSpecs, ACK_TYPE } from './backup-receipt-confirmation-precondition-2026-12-23-core.mjs';
import { archiveSpecs } from './backup-receipt-archive-precondition-2026-12-23-core.mjs';
import { ARRIVAL_CHANNEL } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { receiptSpecs, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const IMPORT_SEATS = [REGISTRAR, 'commander', 'james']; // 提案:登记席全量,裁席只导本席明细+全汇总,公开不导
export const IMPORT_TYPES = ['full', 'partial', 'summary'];
export const IMPORT_FORMATS = EXPORT_FORMATS; // 与导出同一格式白名单json/csv/md
export const IMPORT_FIELDS = EXPORT_FIELDS; // 与导出同一行字段白名单,不带凭证与证据内容
export const IMPORT_SOURCE = EXPORT_DESTINATION; // 提案:只收本地证据面导出清单,外部来源挡
export const MAX_IMPORT_ROWS = MAX_EXPORT_ROWS; // 提案:单次导入上限27封(全台账),超限挡
export const IMPORT_RATE_LIMIT_PER_SEAT = RATE_LIMIT_PER_SEAT; // 提案:同席单批导入上限10次,超限挡不连环重试
export function importSpecs() {
  return exportSpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, channel: ARRIVAL_CHANNEL,
      importSeats: IMPORT_SEATS, importTypes: IMPORT_TYPES, importFormats: IMPORT_FORMATS,
      importFields: IMPORT_FIELDS, source: IMPORT_SOURCE,
      maxImportRows: MAX_IMPORT_ROWS, rateLimitPerSeat: IMPORT_RATE_LIMIT_PER_SEAT,
      registrarFullImport: true, rulerOwnDetailOnly: true, publicImportDenied: true,
      externalSourceDenied: true, purposeRequired: true,
      manifestChecksumRequired: true, rowStateMustMatchCurrent: true,
      importReadOnlyNoStateChange: true, importNeverOverwrites: true,
      importNeverDeletesOriginal: true, duplicateImportIdempotent: true,
      seatMismatchStateVisibleHeld: !s.seatConsistent,
      exportSpecHash: s.specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateImportSpec(spec) {
  const errs = [], want = importSpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (JSON.stringify(spec.importSeats) !== JSON.stringify(IMPORT_SEATS)) errs.push(`${spec.id}:seats-drift`);
  if (JSON.stringify(spec.importTypes) !== JSON.stringify(IMPORT_TYPES)) errs.push(`${spec.id}:types-drift`);
  if (JSON.stringify(spec.importFormats) !== JSON.stringify(IMPORT_FORMATS)) errs.push(`${spec.id}:formats-drift`);
  if (JSON.stringify(spec.importFields) !== JSON.stringify(IMPORT_FIELDS)) errs.push(`${spec.id}:fields-drift`);
  if (spec.source !== IMPORT_SOURCE) errs.push(`${spec.id}:source-drift`);
  if (spec.maxImportRows !== MAX_IMPORT_ROWS || spec.rateLimitPerSeat !== IMPORT_RATE_LIMIT_PER_SEAT) errs.push(`${spec.id}:limit-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (!spec.registrarFullImport || !spec.rulerOwnDetailOnly || !spec.publicImportDenied || !spec.externalSourceDenied || !spec.purposeRequired || !spec.manifestChecksumRequired || !spec.rowStateMustMatchCurrent || !spec.importReadOnlyNoStateChange || !spec.importNeverOverwrites || !spec.importNeverDeletesOriginal || !spec.duplicateImportIdempotent)
    errs.push(`${spec.id}:import-clause-missing`);
  if (spec.seatMismatchStateVisibleHeld !== want.seatMismatchStateVisibleHeld) errs.push(`${spec.id}:seat-held-drift`);
  if (spec.exportSpecHash !== want.exportSpecHash) errs.push(`${spec.id}:export-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.imported === true) errs.push('claim-forbidden');
  return errs;
}
// 导入闸(干跑投影):逐件过导入层(席位∩类型∩格式∩来源∩用途∩限额∩importRef唯一∩只读声明),
// 行逐封对版(已知封/字段白名单/层裁席批席位一致性/当前状态/导入席可见),清单行数+校验和钉版;
// 导入只核验不改状态不覆盖不删原件,前后counted/archived须一致。
export function importGate({ imports = [], archives = [], returns = [], deliveries = [], acks = [], dispatchedIds = [], watermark = 0, seatRuled = false } = {}) {
  const specs = importSpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const { states, gate } = receiptStates({ archives, returns, deliveries, acks, dispatchedIds, watermark, seatRuled });
  const visible = (seat, s) => seat === REGISTRAR || seat === s.rulerSeat;
  const invalid = [], duplicates = [], results = [], seenRef = new Map(), perSeat = {};
  for (const e of imports) {
    const rows = Array.isArray(e?.rows) ? e.rows : null;
    const sig = JSON.stringify([e?.importerSeat, e?.importType, e?.format, e?.source,
      rows?.map(r => r?.id) ?? null, e?.manifest?.checksum ?? null]);
    if (e?.importRef && seenRef.has(e.importRef)) {
      if (seenRef.get(e.importRef) === sig) { duplicates.push({ importRef: e.importRef, why: 'duplicate-import-idempotent' }); continue; }
      invalid.push({ importRef: e.importRef, why: 'import-ref-reused-different-import' }); continue;
    }
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    if (e?.mutate === true || e?.ack === true || e?.close === true || e?.delete === true || e?.deleteOriginal === true || e?.overwrite === true) errs.push('import-must-be-readonly');
    if (!IMPORT_SEATS.includes(e?.importerSeat)) errs.push(e?.importerSeat === 'public' ? 'public-import-denied' : 'importer-seat-unknown');
    if (!IMPORT_TYPES.includes(e?.importType)) errs.push('import-type-invalid');
    if (!IMPORT_FORMATS.includes(e?.format)) errs.push('import-format-invalid');
    if (e?.source !== IMPORT_SOURCE) errs.push('external-source-denied');
    if (!e?.purpose || typeof e.purpose !== 'string' || e.purpose.length < 4) errs.push('purpose-required');
    if (!e?.importRef) errs.push('import-ref-missing');
    if (!rows) errs.push('rows-missing');
    if (!errs.length) {
      perSeat[e.importerSeat] = (perSeat[e.importerSeat] ?? 0) + 1;
      if (perSeat[e.importerSeat] > IMPORT_RATE_LIMIT_PER_SEAT) errs.push('rate-limit-exceeded');
    }
    if (!errs.length && rows.length > MAX_IMPORT_ROWS) errs.push('import-rows-over-limit');
    if (!errs.length) {
      const seenRow = new Set();
      for (const r of rows) {
        for (const k of Object.keys(r ?? {})) {
          if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('row-credential-field');
          else if (!IMPORT_FIELDS.includes(k)) errs.push('row-field-not-whitelisted:' + k);
        }
        const s = byId.get(r?.id);
        if (!s) { errs.push('unknown-receipt:' + r?.id); continue; }
        if (seenRow.has(r.id)) errs.push('duplicate-row:' + r.id);
        seenRow.add(r.id);
        if (!visible(e.importerSeat, s)) errs.push('cross-seat-row:' + r.id);
        if (r.layer !== s.layer || r.rulerSeat !== s.rulerSeat || r.dispatchBatch !== s.dispatchBatch || r.seatConsistent !== s.seatConsistent)
          errs.push('row-spec-mismatch:' + r.id);
        if (!QUERY_STATES.includes(r.state)) errs.push('row-state-invalid:' + r.id);
        else if (r.state !== states[r.id]) errs.push('row-state-stale:' + r.id);
      }
      if (e.importType === 'full') {
        const want = specs.filter(s => visible(e.importerSeat, s)).map(s => s.id);
        if (JSON.stringify([...seenRow].sort()) !== JSON.stringify(want.sort())) errs.push('full-import-incomplete');
      }
      if (e.importType === 'summary') {
        if (rows.length) errs.push('summary-rows-must-be-empty');
        const want = Object.fromEntries(QUERY_STATES.map(st => [st, specs.filter(s => states[s.id] === st).length]));
        if (JSON.stringify(e.summary ?? null) !== JSON.stringify(want)) errs.push('summary-mismatch');
      }
      if (!e.manifest || JSON.stringify(e.manifest.fields) !== JSON.stringify(IMPORT_FIELDS)) errs.push('manifest-fields-mismatch');
      else if (e.manifest.rowCount !== rows.length) errs.push('manifest-row-count-mismatch');
      else if (e.manifest.checksum !== sha(JSON.stringify(rows)).slice(0, 12)) errs.push('manifest-checksum-mismatch');
    }
    if (errs.length) { invalid.push({ importRef: e?.importRef ?? null, why: [...new Set(errs)].join('+') }); continue; }
    seenRef.set(e.importRef, sig);
    results.push({ importRef: e.importRef, importerSeat: e.importerSeat, importType: e.importType,
      format: e.format, source: e.source, total: rows.length, rows, summary: e.summary ?? null,
      manifest: { fields: IMPORT_FIELDS, rowCount: rows.length, checksum: sha(JSON.stringify(rows)).slice(0, 12) } });
  }
  return { imports: imports.length, results, invalid, duplicates, states,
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
export async function buildImport() {
  const specs = importSpecs(), all = simDeliveries(), acks = simAcks(), allIds = specs.map(s => s.id);
  const full = { deliveries: all, acks, dispatchedIds: allIds, seatRuled: true, archives: chainArchives(specs) };
  const unruled = { deliveries: all, acks, dispatchedIds: allIds };
  // 导入件由上游exportGate真生成导出行与清单,回程核验不自造行
  const exported = (ctx, seat, type = 'full', over = {}) => exportGate({ ...ctx, exports: [{
    exportRef: 'SIM-ONLY-src', exporterSeat: seat, exportType: type, format: 'json',
    destination: EXPORT_DESTINATION, purpose: 'SIM-ONLY-audit', simOnly: true, ...over }] }).results[0];
  const I = (ctx, seat, type = 'full', over = {}, expOver = {}) => {
    const src = exported(ctx, seat, type === 'summary' ? 'summary' : 'full', expOver);
    const rows = type === 'partial' ? src.rows.slice(0, 3) : src.rows;
    return { importRef: 'SIM-ONLY-i1', importerSeat: seat, importType: type, format: 'json',
      source: IMPORT_SOURCE, purpose: 'SIM-ONLY-audit', rows, summary: src.summary,
      manifest: { fields: IMPORT_FIELDS, rowCount: rows.length, checksum: sha(JSON.stringify(rows)).slice(0, 12) },
      simOnly: true, ...over };
  };
  const stale = I(full, REGISTRAR);
  stale.rows = stale.rows.map((r, i) => i === 0 ? { ...r, state: 'not-arrived' } : r);
  stale.manifest = { ...stale.manifest, checksum: sha(JSON.stringify(stale.rows)).slice(0, 12) };
  const unknown = I({}, REGISTRAR, 'partial');
  unknown.rows = [...unknown.rows, { ...unknown.rows[0], id: 'RULING-S99' }];
  unknown.manifest = { fields: IMPORT_FIELDS, rowCount: unknown.rows.length, checksum: sha(JSON.stringify(unknown.rows)).slice(0, 12) };
  const extraField = I({}, REGISTRAR, 'partial');
  extraField.rows = extraField.rows.map((r, i) => i === 0 ? { ...r, evidenceRef: 'SIM-ONLY-ref' } : r);
  extraField.manifest = { ...extraField.manifest, checksum: sha(JSON.stringify(extraField.rows)).slice(0, 12) };
  const dupRow = I({}, REGISTRAR, 'partial');
  dupRow.rows = [...dupRow.rows, dupRow.rows[0]];
  dupRow.manifest = { fields: IMPORT_FIELDS, rowCount: dupRow.rows.length, checksum: sha(JSON.stringify(dupRow.rows)).slice(0, 12) };
  const A = (name, opts) => { const r = importGate(opts);
    return { name, counted: r.counted, archived: r.archived,
      results: r.results.map(x => ({ importType: x.importType, format: x.format, total: x.total,
        checksum: x.manifest.checksum, summary: x.summary,
        states: [...new Set(x.rows.map(y => y.state))] })),
      invalid: r.invalid, duplicates: r.duplicates.length, full: r.fullChainCounted }; };
  const scenes = [
    A('no-import', {}),
    A('registrar-summary-empty', { imports: [I({}, REGISTRAR, 'summary')] }),
    A('registrar-full-not-arrived', { imports: [I({}, REGISTRAR)] }),
    A('registrar-partial-not-arrived', { imports: [I({}, REGISTRAR, 'partial')] }),
    A('all-archived-full-json', { ...full, imports: [I(full, REGISTRAR)] }),
    A('all-archived-full-csv', { ...full, imports: [I(full, REGISTRAR, 'full', { format: 'csv' })] }),
    A('commander-full-own-only', { ...full, imports: [I(full, 'commander')] }),
    A('james-full-own-only', { ...full, imports: [I(full, 'james')] }),
    A('commander-summary-all-counts', { ...full, imports: [I(full, 'commander', 'summary')] }),
    A('cross-seat-rows-denied', { ...full, imports: [I(full, REGISTRAR, 'full', { importerSeat: 'commander' })] }),
    A('seat-mismatch-held-visible', { ...unruled, imports: [I(unruled, REGISTRAR)] }),
    A('duplicate-import-idempotent', { imports: [I({}, REGISTRAR, 'summary'), I({}, REGISTRAR, 'summary')] }),
    A('import-ref-reused-different', { imports: [I({}, REGISTRAR, 'summary'), I({}, REGISTRAR)] }),
    A('public-denied', { imports: [I({}, REGISTRAR, 'summary', { importerSeat: 'public' })] }),
    A('unknown-seat-denied', { imports: [I({}, REGISTRAR, 'summary', { importerSeat: 'stranger' })] }),
    A('external-source-denied', { imports: [I({}, REGISTRAR, 'summary', { source: 'external-mail' })] }),
    A('format-invalid', { imports: [I({}, REGISTRAR, 'summary', { format: 'zip' })] }),
    A('purpose-missing', { imports: [I({}, REGISTRAR, 'summary', { purpose: '' })] }),
    A('rate-limit-exceeded', { imports: Array.from({ length: IMPORT_RATE_LIMIT_PER_SEAT + 1 }, (_, i) => I({}, REGISTRAR, 'summary', { importRef: 'SIM-ONLY-i' + i })) }),
    A('stale-state-denied', { ...full, imports: [stale] }),
    A('unknown-receipt-denied', { imports: [unknown] }),
    A('extra-field-denied', { imports: [extraField] }),
    A('duplicate-row-denied', { imports: [dupRow] }),
    A('full-incomplete-denied', { imports: [I({}, REGISTRAR, 'full', {}, {})].map(x => ({ ...x, rows: x.rows.slice(0, 26),
      manifest: { fields: IMPORT_FIELDS, rowCount: 26, checksum: sha(JSON.stringify(x.rows.slice(0, 26))).slice(0, 12) } })) }),
    A('overwrite-denied', { imports: [I({}, REGISTRAR, 'summary', { overwrite: true })] }),
    A('delete-original-denied', { imports: [I({}, REGISTRAR, 'summary', { deleteOriginal: true })] }),
    A('credential-field-invalid', { imports: [I({}, REGISTRAR, 'summary', { secret: 'SIM' })] }),
    A('manifest-checksum-mismatch', { ...full, imports: [I(full, REGISTRAR, 'full',
      { manifest: { fields: IMPORT_FIELDS, rowCount: 27, checksum: 'deadbeef0000' } })] }),
    A('manifest-row-count-mismatch', { ...full, imports: [I(full, REGISTRAR, 'full',
      { manifest: { fields: IMPORT_FIELDS, rowCount: 26, checksum: sha(JSON.stringify(I(full, REGISTRAR).rows)).slice(0, 12) } })] }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-import-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    channel: ARRIVAL_CHANNEL, importSeats: IMPORT_SEATS, importTypes: IMPORT_TYPES,
    importFormats: IMPORT_FORMATS, importFields: IMPORT_FIELDS, source: IMPORT_SOURCE,
    maxImportRows: MAX_IMPORT_ROWS, rateLimitPerSeat: IMPORT_RATE_LIMIT_PER_SEAT,
    totalReceipts: specs.length,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateImportSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: receiptStates({}).gate.counted,
    trueImports: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'receipt-import-precondition-awaiting-imports',
    boundary: '导入核验≠已确认≠已计入≠已归档≠已关闭≠四证齐(仍0/4);登记席全量导入,裁席只导本席明细加全汇总计数,公开与外部来源一律挡,格式白名单json/csv/md,导入行只收白名单字段不带凭证与证据内容,清单行数与校验和钉版,行状态须与当前派生状态对版过期清单挡,导入只核验不改状态不覆盖不删原件,重复导入幂等,单次上限27封与同席限速10次提案,席位不一致6封未裁导入显held待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
}
export function validateImport(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (JSON.stringify(d.importSeats) !== JSON.stringify(IMPORT_SEATS)) errs.push('导入席漂移');
  if (JSON.stringify(d.importFormats) !== JSON.stringify(IMPORT_FORMATS)) errs.push('格式白名单漂移');
  if (JSON.stringify(d.importFields) !== JSON.stringify(IMPORT_FIELDS)) errs.push('字段白名单漂移');
  if (d.source !== IMPORT_SOURCE) errs.push('来源漂移');
  if (d.maxImportRows !== MAX_IMPORT_ROWS || d.rateLimitPerSeat !== IMPORT_RATE_LIMIT_PER_SEAT) errs.push('限额漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-import']?.results.length !== 0 || sc['no-import']?.counted !== 0) errs.push('基础场景漂移');
  if (sc['registrar-summary-empty']?.results[0]?.summary?.['not-arrived'] !== 27) errs.push('空汇总漂移');
  if (sc['registrar-full-not-arrived']?.results[0]?.total !== 27 || sc['registrar-full-not-arrived']?.results[0]?.states[0] !== 'not-arrived') errs.push('全量未到场漂移');
  if (sc['registrar-partial-not-arrived']?.results[0]?.total !== 3) errs.push('部分导入漂移');
  if (sc['all-archived-full-json']?.results[0]?.total !== 27 || sc['all-archived-full-json']?.counted !== 27) errs.push('全归档导入漂移');
  if (sc['all-archived-full-csv']?.results[0]?.checksum !== sc['all-archived-full-json']?.results[0]?.checksum) errs.push('格式校验和漂移');
  if (sc['commander-full-own-only']?.results[0]?.total !== 19) errs.push('指挥官本席导入漂移');
  if (sc['james-full-own-only']?.results[0]?.total !== 8) errs.push('James本席导入漂移');
  if (sc['commander-summary-all-counts']?.results[0]?.summary?.archived !== 27) errs.push('裁席汇总漂移');
  if (sc['seat-mismatch-held-visible']?.counted !== 12 || !sc['seat-mismatch-held-visible']?.results[0]?.states.includes('held')) errs.push('席位不一致held漂移');
  if (sc['duplicate-import-idempotent']?.results.length !== 1 || sc['duplicate-import-idempotent']?.duplicates !== 1) errs.push('重复导入双导');
  if (sc['rate-limit-exceeded']?.results.length !== IMPORT_RATE_LIMIT_PER_SEAT || !sc['rate-limit-exceeded']?.invalid.length) errs.push('限速漂移');
  for (const n of ['cross-seat-rows-denied', 'import-ref-reused-different', 'public-denied', 'unknown-seat-denied',
    'external-source-denied', 'format-invalid', 'purpose-missing', 'stale-state-denied',
    'unknown-receipt-denied', 'extra-field-denied', 'duplicate-row-denied', 'full-incomplete-denied',
    'overwrite-denied', 'delete-original-denied', 'credential-field-invalid',
    'manifest-checksum-mismatch', 'manifest-row-count-mismatch'])
    if (!sc[n]?.invalid?.length) errs.push(n + '未挡');
  if (d.trueImports || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执导入前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封导入规格(登记席全量/裁席本席明细+汇总/公开与外部来源挡,格式${d.importFormats.join('/')},字段白名单${d.importFields.join('/')},单次≤${d.maxImportRows}封限速${d.rateLimitPerSeat}提案,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真导入0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})未裁显held、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query', '--export', '--import'].includes(x))) {
    console.error('拒绝:回执导入前置包只读本地不派发不真导入生产不登记不真写'); process.exit(2);
  }
  const d = await buildImport();
  const errs = validateImport(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-import-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-import-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:results${s.results.length}/counted${s.counted}/archived${s.archived}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
