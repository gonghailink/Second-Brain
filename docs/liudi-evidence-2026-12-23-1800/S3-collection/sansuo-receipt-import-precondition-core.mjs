// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执导出前置exportSpecs()65封+exportGate()真调用生成导出行/汇总/清单校验和核验；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不覆盖不真导入
// ③输出: 采集回执导入前置包——谁能导入（登记席全量/指挥官本席明细+汇总/James只汇总/公开挡）、来源白名单（只收local-evidence导出清单）、格式/行字段白名单防凭证与证据内容混入、清单校验和与行数钉版、行状态与当前派生状态对版（过期清单挡）、未知封/重复行/越席行挡、未钉held导入显什么状态、重复幂等、限额、导入改不改状态/覆盖/删原件
// ④唯一操作人: liudi-s3（登记席导入核验）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真导入0、真计入0、真归档0、完整三锁0/17、登记0/83如实标，导入核验≠已计入≠已销账≠下批解锁
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportSpecs, exportGate, renderRows, EXPORT_FORMATS, ROW_FIELDS, DESTINATION } from './sansuo-receipt-export-precondition-core.mjs';
import { archiveSpecs, RETENTION_DAYS } from './sansuo-receipt-archive-precondition-core.mjs';
import { deliverySpecs, REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs } from './sansuo-receipt-confirmation-precondition-core.mjs';
import { returnSpecs } from './sansuo-receipt-return-precondition-core.mjs';
import { CHANNEL } from './sansuo-receipt-arrival-precondition-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const IMPORT_TYPES = ['full', 'partial', 'summary'];
export const IMPORT_FORMATS = EXPORT_FORMATS;
export { ROW_FIELDS };
export const IMPORT_CAP = 65; // 提案单次上限，未裁
export const IMPORT_RATE_CAP = 10; // 提案同席限速，未裁
export const SOURCE = DESTINATION; // 提案唯一来源local-evidence，外部文件挡
let cache = null;
export function importSpecs() {
  if (cache) return cache;
  cache = exportSpecs().map(s => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      seq: s.seq, registrar: REGISTRAR, types: IMPORT_TYPES, formats: IMPORT_FORMATS, rowFields: ROW_FIELDS,
      importFields: ['importRef', 'importer', 'type', 'format', 'source', 'purpose', 'rows', 'summary', 'manifestChecksum', 'manifestRowCount', 'exportFingerprint'],
      exportFingerprint: s.fingerprint, onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
// 导入闸：真调用exportGate得当前派生行/汇总/清单，逐行核验；导入只核验不改状态不覆盖不删原件
export function importGate(deliveries = [], arrivals = [], acks = [], returns = [], archives = [], imp = {}, opts = {}) {
  const specs = importSpecs();
  const empty = { valid: false, counted: 0, held: 0, returned: 0, archived: 0, total: 0, rows: 0, summary: {},
    checksum: null, invalidImports: [], duplicateImports: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  if (![deliveries, arrivals, acks, returns, archives].every(Array.isArray) || !imp || typeof imp !== 'object')
    return { ...empty, invalidImports: [{ why: 'not-array-or-import' }] };
  const bad = why => ({ ...empty, invalidImports: [{ why }] });
  if (['token', 'password', 'secret', 'apiKey'].some(k => k in imp)) return bad('credential-key');
  if (imp.price != null || imp.chargingClaim || imp.closedClaim || imp.commercialClaim) return bad('price-closed-or-commercial-claim');
  if (!imp.importRef || !imp.importer || !imp.type || !imp.format || !imp.source || !imp.purpose) return bad('import-field-missing');
  if (!IMPORT_TYPES.includes(imp.type)) return bad('import-type-invalid');
  if (!IMPORT_FORMATS.includes(imp.format)) return bad('import-format-not-whitelisted');
  if (imp.source !== SOURCE) return bad('external-source-blocked');
  if (imp.mutate) return bad('import-must-not-mutate');
  if (imp.overwrite) return bad('import-must-not-overwrite');
  if (imp.deleteOriginal) return bad('import-must-not-delete-original');
  if ((imp.importCount ?? 1) > IMPORT_RATE_CAP) return bad('rate-cap-exceeded');
  const seen = opts.seenImportRefs || {};
  const sig = sha(JSON.stringify([imp.importer, imp.type, imp.format, (imp.rows || []).map(r => r?.id)]));
  if (seen[imp.importRef] && seen[imp.importRef] !== sig) return bad('import-ref-reused-for-different-import');
  const duplicateImports = seen[imp.importRef] ? 1 : 0;
  // 当前派生真相：登记席全量导出（真调用上游）
  const truth = exportGate(deliveries, arrivals, acks, returns, archives,
    { exportRef: 'IMP-TRUTH', exporter: REGISTRAR, type: 'full', format: imp.format, destination: DESTINATION, purpose: 'audit' }, opts);
  const sum = exportGate(deliveries, arrivals, acks, returns, archives,
    { exportRef: 'IMP-SUM', exporter: REGISTRAR, type: 'summary', format: imp.format, destination: DESTINATION, purpose: 'audit' }, opts);
  const out = { ...empty, counted: truth.counted, held: truth.held, returned: truth.returned, archived: truth.archived, summary: sum.summary, duplicateImports };
  const badOut = why => ({ ...out, invalidImports: [{ why }] });
  if (imp.type === 'summary') {
    if (![REGISTRAR, 'commander', 'james'].includes(imp.importer)) return badOut('importer-not-allowed');
    if (!imp.summary || typeof imp.summary !== 'object') return badOut('summary-missing');
    for (const [k, v] of Object.entries(sum.summary)) if (imp.summary[k] !== v) return badOut('summary-mismatch-stale');
    if (Object.keys(imp.summary).length !== Object.keys(sum.summary).length) return badOut('summary-mismatch-stale');
    return { ...out, valid: true, total: specs.length, rows: 0, checksum: sum.manifest.checksum };
  }
  if (![REGISTRAR, 'commander'].includes(imp.importer))
    return badOut(imp.importer === 'james' ? 'james-summary-only-detail-blocked' : 'importer-not-allowed');
  if (!Array.isArray(imp.rows)) return badOut('rows-missing');
  if (imp.rows.length > IMPORT_CAP) return badOut('import-cap-exceeded');
  const truthById = new Map(truth.rows.map(r => [r.id, r]));
  const ids = new Set();
  for (const row of imp.rows) {
    if (!row || typeof row !== 'object') return badOut('row-invalid');
    if (Object.keys(row).some(k => !ROW_FIELDS.includes(k))) return badOut('row-extra-field-blocked');
    if (ROW_FIELDS.some(f => !(f in row))) return badOut('row-field-missing');
    if (ids.has(row.id)) return badOut('duplicate-row');
    ids.add(row.id);
    const t = truthById.get(row.id);
    if (!t) return badOut('unknown-receipt');
    if (imp.importer === 'commander' && t.rulerSeat !== 'commander') return badOut('cross-seat-row-blocked');
    for (const f of ROW_FIELDS) if (row[f] !== t[f]) return badOut('row-state-stale-mismatch');
  }
  if (imp.type === 'full') {
    const expected = imp.importer === 'commander' ? truth.rows.filter(r => r.rulerSeat === 'commander') : truth.rows;
    if (imp.rows.length !== expected.length) return badOut('full-import-missing-receipts');
  }
  const rendered = renderRows(imp.rows, imp.format);
  const checksum = sha(rendered, 16);
  if (imp.manifestChecksum && imp.manifestChecksum !== checksum) return badOut('manifest-checksum-mismatch');
  if (imp.manifestRowCount != null && imp.manifestRowCount !== imp.rows.length) return badOut('manifest-rowcount-mismatch');
  return { ...out, valid: true, total: specs.length, rows: imp.rows.length, checksum };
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
const simArchives = (list) => { let prev = 'GENESIS'; return list.map(([spec, category]) => {
  const as = archiveSpecs().find(s => s.id === spec.id);
  const a = { id: spec.id, letterRef: `SIM-${spec.id}`, archiveRef: `ARC-${spec.id}`, archiver: REGISTRAR,
    category, channel: CHANNEL, retentionDays: RETENTION_DAYS, deleteApprovalDeclared: true,
    prevArchiveHash: prev, returnFingerprint: as.returnFingerprint, registrar: REGISTRAR };
  prev = sha(`${prev}|${a.id}|${a.archiveRef}|${a.category}`); return a; }); };
export function scenes() {
  const specs = importSpecs(), all = simArrivals(specs), acks = simAcks(specs, all), dlv = simDeliveries(specs);
  const fullArchived = simArchives(specs.map(s => [s, 'counted-final']));
  const exp = (format = 'json', opts = { unpinnedRuled: true }) => exportGate(dlv, all, acks, [], fullArchived,
    { exportRef: 'SC-EXP', exporter: REGISTRAR, type: 'full', format, destination: DESTINATION, purpose: 'audit' }, opts);
  const expJson = exp(), expCsv = exp('csv'), expMd = exp('md');
  const emptyExp = exportGate([], [], [], [], [], { exportRef: 'SC-E', exporter: REGISTRAR, type: 'full', format: 'json', destination: DESTINATION, purpose: 'audit' });
  const heldExp = exportGate(dlv, all, acks, [], [], { exportRef: 'SC-H', exporter: REGISTRAR, type: 'full', format: 'json', destination: DESTINATION, purpose: 'audit' });
  const cmdExp = exportGate(dlv, all, acks, [], [], { exportRef: 'SC-C', exporter: 'commander', type: 'full', format: 'json', destination: DESTINATION, purpose: 'audit' });
  const im = (importer, type, extra = {}) => ({ importRef: `I-${importer}-${type}`, importer, type, format: 'json',
    source: SOURCE, purpose: 'audit', ...extra });
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, returned: x.returned, archived: x.archived,
    total: x.total, rows: x.rows, summary: x.summary, checksum: x.checksum,
    invalidImports: x.invalidImports.length, why: x.invalidImports[0]?.why ?? null,
    duplicateImports: x.duplicateImports, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const emptySummary = { archived: 0, counted: 0, returned: 0, held: 0, pending: 0, 'awaiting-ack': 0, 'not-arrived': 65 };
  const full = rows => im(REGISTRAR, 'full', { rows });
  return [
    { id: 'empty-summary', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'summary', { summary: emptySummary }))) },
    { id: 'empty-full-import65', ...pick(importGate([], [], [], [], [], full(emptyExp.rows))) },
    { id: 'all-archived-json-import65-unpinned-ruled', ...pick(importGate(dlv, all, acks, [], fullArchived, full(expJson.rows), { unpinnedRuled: true })) },
    { id: 'all-archived-csv-import65', ...pick(importGate(dlv, all, acks, [], fullArchived, im(REGISTRAR, 'full', { format: 'csv', rows: expCsv.rows }), { unpinnedRuled: true })) },
    { id: 'all-archived-md-import65', ...pick(importGate(dlv, all, acks, [], fullArchived, im(REGISTRAR, 'full', { format: 'md', rows: expMd.rows }), { unpinnedRuled: true })) },
    { id: 'partial3', ...pick(importGate(dlv, all, acks, [], fullArchived, im(REGISTRAR, 'partial', { rows: expJson.rows.slice(0, 3) }), { unpinnedRuled: true })) },
    { id: 'unpinned-unruled-held45-counted20', ...pick(importGate(dlv, all, acks, [], [], full(heldExp.rows))) },
    { id: 'commander-full-own-seat60', ...pick(importGate(dlv, all, acks, [], [], im('commander', 'full', { rows: cmdExp.rows }))) },
    { id: 'commander-cross-seat-row-blocked', ...pick(importGate(dlv, all, acks, [], [], im('commander', 'partial', { rows: heldExp.rows.filter(r => r.rulerSeat === 'james').slice(0, 1) }))) },
    { id: 'james-summary-only', ...pick(importGate(dlv, all, acks, [], [], im('james', 'summary', { summary: heldExp.summary }))) },
    { id: 'james-detail-blocked', ...pick(importGate(dlv, all, acks, [], [], im('james', 'full', { rows: heldExp.rows }))) },
    { id: 'manifest-checksum-match', ...pick(importGate(dlv, all, acks, [], fullArchived,
      im(REGISTRAR, 'full', { rows: expJson.rows, manifestChecksum: expJson.manifest.checksum, manifestRowCount: 65 }), { unpinnedRuled: true })) },
    { id: 'manifest-checksum-mismatch', ...pick(importGate(dlv, all, acks, [], fullArchived,
      im(REGISTRAR, 'full', { rows: expJson.rows, manifestChecksum: 'deadbeefdeadbeef' }), { unpinnedRuled: true })) },
    { id: 'manifest-rowcount-mismatch', ...pick(importGate(dlv, all, acks, [], fullArchived,
      im(REGISTRAR, 'full', { rows: expJson.rows, manifestRowCount: 64 }), { unpinnedRuled: true })) },
    { id: 'stale-state-blocked', ...pick(importGate([], [], [], [], [], full(emptyExp.rows.map((r, i) => i === 0 ? { ...r, state: 'archived' } : r)))) },
    { id: 'unknown-receipt', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'partial', { rows: [{ ...emptyExp.rows[0], id: 'nope' }] }))) },
    { id: 'duplicate-row', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'partial', { rows: [emptyExp.rows[0], emptyExp.rows[0]] }))) },
    { id: 'extra-evidence-field-blocked', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'partial', { rows: [{ ...emptyExp.rows[0], evidencePath: 'x' }] }))) },
    { id: 'full-missing-receipts64', ...pick(importGate([], [], [], [], [], full(emptyExp.rows.slice(0, 64)))) },
    { id: 'summary-stale-blocked', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'summary', { summary: { ...emptySummary, 'not-arrived': 64 } }))) },
    { id: 'duplicate-import-idempotent', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'summary', { summary: emptySummary }),
      { seenImportRefs: { [`I-${REGISTRAR}-summary`]: sha(JSON.stringify([REGISTRAR, 'summary', 'json', []])) } })) },
    { id: 'public-import-blocked', ...pick(importGate([], [], [], [], [], im('public', 'summary', { summary: emptySummary }))) },
    { id: 'unknown-importer-blocked', ...pick(importGate([], [], [], [], [], im('nobody', 'full', { rows: [] }))) },
    { id: 'external-source-blocked', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'full', { source: 'external', rows: [] }))) },
    { id: 'format-zip-blocked', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'full', { format: 'zip', rows: [] }))) },
    { id: 'purpose-missing', ...pick(importGate([], [], [], [], [], { ...im(REGISTRAR, 'full', { rows: [] }), purpose: '' })) },
    { id: 'type-invalid', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'by-state', { rows: [] }))) },
    { id: 'rate-cap-exceeded', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'summary', { summary: { 'not-arrived': 65 }, importCount: 11 }))) },
    { id: 'overwrite-blocked', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'full', { rows: [], overwrite: true }))) },
    { id: 'delete-original-blocked', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'full', { rows: [], deleteOriginal: true }))) },
    { id: 'import-ref-reused-different', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'full', { rows: [] }),
      { seenImportRefs: { [`I-${REGISTRAR}-full`]: 'deadbeef0000' } })) },
    { id: 'import-field-missing', ...pick(importGate([], [], [], [], [], { importer: REGISTRAR, type: 'full' })) },
    { id: 'credential-key-import', ...pick(importGate([], [], [], [], [], { ...im(REGISTRAR, 'summary', { summary: {} }), token: 'x' })) },
    { id: 'closed-claim-import', ...pick(importGate([], [], [], [], [], im(REGISTRAR, 'summary', { summary: {}, closedClaim: true }))) },
  ];
}
export function buildPackage() {
  const specs = importSpecs();
  const p = { title: '采集回执导入前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, registrar: REGISTRAR, types: IMPORT_TYPES, formats: IMPORT_FORMATS,
    rowFields: ROW_FIELDS, importCap: IMPORT_CAP, rateCap: IMPORT_RATE_CAP, source: SOURCE,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['导入席分级：登记席liudi-s3全量/指挥官本席60封明细+全汇总/James只汇总计数明细挡/公开未知席挡（提案）', '类型3种full/partial/summary、格式白名单json/csv/md、来源只收local-evidence外部挡、用途必填（提案）', '行白名单6字段，多余证据字段/凭证混入挡', '行状态须与当前派生状态对版，过期清单/未知封/重复行/越席行挡', '全量缺封挡、汇总不符挡、清单行数+校验和钉版不符挡', '未钉held导入显held不冒充计入（未钉未裁held45、计入20）', '单次上限65封、同席限速10次（提案）', '导入只核验不改状态不覆盖不删原件、重复导入幂等、importRef异导复用无效', '导入核验≠已确认≠已计入≠已归档≠已销账≠下批自动解锁'],
    scenes: scenes(), trueImports: 0, trueCounted: 0, trueArchived: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-import-precondition-awaiting-imports', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, deleted: false, ruling: null,
    nextStep: '待指挥官裁：导入席分级与11字段/导入闸口径、类型格式与行白名单6字段、来源local-evidence与外部来源口径、行状态对版与过期清单口径、用途必填与清单校验和口径、单次65封与限速10次、导入审计留痕与登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 9 || p.types?.length !== 3 || p.formats?.length !== 3) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc['empty-summary']?.summary?.['not-arrived'] !== 65 || !sc['empty-summary']?.valid) errs.push('scene-empty');
  if (sc['all-archived-json-import65-unpinned-ruled']?.rows !== 65 || sc['all-archived-json-import65-unpinned-ruled']?.archived !== 65 || sc['all-archived-json-import65-unpinned-ruled']?.closed !== 0) errs.push('scene-all');
  if (sc['all-archived-csv-import65']?.rows !== 65 || sc['all-archived-md-import65']?.rows !== 65) errs.push('scene-formats');
  if (new Set(['all-archived-json-import65-unpinned-ruled', 'all-archived-csv-import65', 'all-archived-md-import65'].map(id => sc[id]?.checksum)).size !== 3) errs.push('scene-checksums-differ');
  if (sc['unpinned-unruled-held45-counted20']?.counted !== 20 || sc['unpinned-unruled-held45-counted20']?.held !== 45 || sc['unpinned-unruled-held45-counted20']?.rows !== 65) errs.push('scene-held');
  if (sc['commander-full-own-seat60']?.rows !== 60 || sc['partial3']?.rows !== 3) errs.push('scene-seats');
  if (!sc['manifest-checksum-match']?.valid || sc['manifest-checksum-match']?.checksum !== sc['all-archived-json-import65-unpinned-ruled']?.checksum) errs.push('scene-manifest');
  if (sc['duplicate-import-idempotent']?.duplicateImports !== 1 || !sc['duplicate-import-idempotent']?.valid) errs.push('scene-duplicate');
  for (const id of ['commander-cross-seat-row-blocked', 'james-detail-blocked', 'manifest-checksum-mismatch', 'manifest-rowcount-mismatch', 'stale-state-blocked', 'unknown-receipt', 'duplicate-row', 'extra-evidence-field-blocked', 'full-missing-receipts64', 'summary-stale-blocked', 'public-import-blocked', 'unknown-importer-blocked', 'external-source-blocked', 'format-zip-blocked', 'purpose-missing', 'type-invalid', 'rate-cap-exceeded', 'overwrite-blocked', 'delete-original-blocked', 'import-ref-reused-different', 'import-field-missing', 'credential-key-import', 'closed-claim-import'])
    if (!sc[id]?.invalidImports) errs.push(`scene-${id}`);
  if (p.trueImports !== 0 || p.trueCounted !== 0 || p.trueArchived !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown || p.deleted) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执导入前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封导入规格，导入席分级提案（登记席全量/指挥官本席明细+汇总/James只汇总/公开挡），类型3种、格式json/csv/md白名单，来源只收local-evidence、用途必填，行白名单6字段不带凭证与证据内容，行状态与当前派生状态对版、过期清单挡，清单行数+校验和钉版，未钉未裁导入显held45、计入20不冒充，单次65封、限速10次提案，导入只核验不改状态不覆盖不删原件、重复幂等。\n\n真导入0、真计入0、真归档0、三锁0/17、登记0/83、price=null。导入核验≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--archive', '--delete', '--query', '--export', '--import'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真导入'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-import-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-import-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
