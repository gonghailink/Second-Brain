// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执查询前置querySpecs()65封+queryGate()真调用分页取行与汇总；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真导出
// ③输出: 采集回执导出前置包——谁能整批导出（登记席全量/指挥官本席明细+汇总/James只汇总/公开挡）、类型/格式白名单、行字段白名单防凭证与证据内容外泄、目的地外发怎样挡、未钉held封导出显什么状态、清单校验和钉版防篡改、重复幂等、限额、导出改不改状态/删不删原件
// ④唯一操作人: liudi-s3（登记席导出）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真导出0、真计入0、真归档0、完整三锁0/17、登记0/83如实标，导出≠已计入≠已销账≠下批解锁
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { querySpecs, queryGate, QUERY_STATES, RESULT_FIELDS, PAGE_CAP } from './sansuo-receipt-query-precondition-core.mjs';
import { archiveSpecs, RETENTION_DAYS } from './sansuo-receipt-archive-precondition-core.mjs';
import { deliverySpecs, REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs } from './sansuo-receipt-confirmation-precondition-core.mjs';
import { returnSpecs } from './sansuo-receipt-return-precondition-core.mjs';
import { CHANNEL } from './sansuo-receipt-arrival-precondition-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const EXPORT_TYPES = ['full', 'by-state', 'by-layer', 'summary'];
export const EXPORT_FORMATS = ['json', 'csv', 'md'];
export const ROW_FIELDS = RESULT_FIELDS; // 提案白名单6字段：不带凭证与证据内容
export const EXPORT_CAP = 65; // 提案单次上限，未裁
export const EXPORT_RATE_CAP = 10; // 提案同席限速，未裁
export const DESTINATION = 'local-evidence'; // 提案唯一目的地，外部外发挡
let cache = null;
export function exportSpecs() {
  if (cache) return cache;
  cache = querySpecs().map(s => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      seq: s.seq, registrar: REGISTRAR, types: EXPORT_TYPES, formats: EXPORT_FORMATS, rowFields: ROW_FIELDS,
      exportFields: ['exportRef', 'exporter', 'type', 'format', 'destination', 'purpose', 'state', 'layer', 'queryFingerprint'],
      queryFingerprint: s.fingerprint, onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
export function renderRows(rows, format) {
  if (format === 'json') return JSON.stringify(rows);
  const head = ROW_FIELDS.join(format === 'csv' ? ',' : ' | ');
  const lines = rows.map(r => ROW_FIELDS.map(f => String(r[f])).join(format === 'csv' ? ',' : ' | '));
  return format === 'csv' ? [head, ...lines].join('\n')
    : [`| ${head} |`, `| ${ROW_FIELDS.map(() => '---').join(' | ')} |`, ...lines.map(l => `| ${l} |`)].join('\n');
}
// 导出闸：真调用queryGate分页取行/汇总，不复制流转判定；导出只读不改状态不删原件
export function exportGate(deliveries = [], arrivals = [], acks = [], returns = [], archives = [], exp = {}, opts = {}) {
  const specs = exportSpecs();
  const empty = { valid: false, counted: 0, held: 0, returned: 0, archived: 0, total: 0, rows: [], summary: {},
    renderedBytes: 0, manifest: null, invalidExports: [], duplicateExports: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  if (![deliveries, arrivals, acks, returns, archives].every(Array.isArray) || !exp || typeof exp !== 'object')
    return { ...empty, invalidExports: [{ why: 'not-array-or-export' }] };
  const sumQ = queryGate(deliveries, arrivals, acks, returns, archives,
    { queryRef: 'EXP-SUM', querier: REGISTRAR, type: 'summary' }, opts);
  const out = { ...empty, counted: sumQ.counted, held: sumQ.held, returned: sumQ.returned, archived: sumQ.archived, summary: sumQ.summary };
  const bad = why => ({ ...out, invalidExports: [{ why }] });
  if (['token', 'password', 'secret', 'apiKey'].some(k => k in exp)) return bad('credential-key');
  if (exp.price != null || exp.chargingClaim || exp.closedClaim || exp.commercialClaim) return bad('price-closed-or-commercial-claim');
  if (!exp.exportRef || !exp.exporter || !exp.type || !exp.format || !exp.destination || !exp.purpose) return bad('export-field-missing');
  if (!EXPORT_TYPES.includes(exp.type)) return bad('export-type-invalid');
  if (!EXPORT_FORMATS.includes(exp.format)) return bad('export-format-not-whitelisted');
  if (exp.destination !== DESTINATION) return bad('external-destination-blocked');
  if (exp.mutate) return bad('export-must-not-mutate');
  if (exp.deleteOriginal) return bad('export-must-not-delete-original');
  if ((exp.exportCount ?? 1) > EXPORT_RATE_CAP) return bad('rate-cap-exceeded');
  const seen = opts.seenExportRefs || {};
  const sig = sha(JSON.stringify([exp.exporter, exp.type, exp.format, exp.state ?? null, exp.layer ?? null]));
  if (seen[exp.exportRef] && seen[exp.exportRef] !== sig) return bad('export-ref-reused-for-different-export');
  const duplicateExports = seen[exp.exportRef] ? 1 : 0;
  if (exp.type === 'summary') {
    if (![REGISTRAR, 'commander', 'james'].includes(exp.exporter)) return bad('exporter-not-allowed');
    const rendered = renderRows([], exp.format);
    const manifest = { rowCount: 0, checksum: sha(rendered, 16), format: exp.format, type: exp.type };
    if (exp.manifestChecksum && exp.manifestChecksum !== manifest.checksum) return bad('manifest-checksum-mismatch');
    if (exp.manifestRowCount != null && exp.manifestRowCount !== 0) return bad('manifest-rowcount-mismatch');
    return { ...out, valid: true, total: specs.length, rows: [], renderedBytes: Buffer.byteLength(rendered), manifest, duplicateExports };
  }
  if (![REGISTRAR, 'commander'].includes(exp.exporter))
    return bad(exp.exporter === 'james' ? 'james-summary-only-detail-blocked' : 'exporter-not-allowed');
  if (exp.type === 'by-state' && !QUERY_STATES.includes(exp.state)) return bad('unknown-state');
  if (exp.type === 'by-layer' && !specs.some(s => s.layer === exp.layer)) return bad('unknown-layer');
  const qType = exp.type === 'full' ? 'detail' : exp.type;
  let rows = [], total = null;
  for (let page = 1; ; page++) {
    const r = queryGate(deliveries, arrivals, acks, returns, archives,
      { queryRef: `EXP-${exp.exportRef}-${page}`, querier: exp.exporter, type: qType, state: exp.state, layer: exp.layer, page, pageSize: PAGE_CAP }, opts);
    if (!r.valid) { if (page === 1 && r.total === 0) { total = 0; break; } return bad(r.invalidQueries[0]?.why || 'query-blocked'); }
    total = r.total; rows.push(...r.rows);
    if (rows.length >= total) break;
  }
  if (rows.length > EXPORT_CAP) return bad('export-cap-exceeded');
  const rendered = renderRows(rows, exp.format);
  const manifest = { rowCount: rows.length, checksum: sha(rendered, 16), format: exp.format, type: exp.type };
  if (exp.manifestChecksum && exp.manifestChecksum !== manifest.checksum) return bad('manifest-checksum-mismatch');
  if (exp.manifestRowCount != null && exp.manifestRowCount !== rows.length) return bad('manifest-rowcount-mismatch');
  return { ...out, valid: true, total, rows, renderedBytes: Buffer.byteLength(rendered), manifest, duplicateExports };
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
  const specs = exportSpecs(), all = simArrivals(specs), acks = simAcks(specs, all), dlv = simDeliveries(specs);
  const first = all[0], firstAck = acks[0], firstDlv = dlv[0], firstSpec = specs[0];
  const e = (exporter, type, extra = {}) => ({ exportRef: `E-${exporter}-${type}`, exporter, type, format: 'json',
    destination: DESTINATION, purpose: 'audit', ...extra });
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, returned: x.returned, archived: x.archived,
    total: x.total, rows: x.rows.length, summary: x.summary, renderedBytes: x.renderedBytes,
    checksum: x.manifest?.checksum ?? null, invalidExports: x.invalidExports.length,
    duplicateExports: x.duplicateExports, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const fullArchived = simArchives(specs.map(s => [s, 'counted-final']));
  const fullJson = exportGate(dlv, all, acks, [], fullArchived, e(REGISTRAR, 'full'), { unpinnedRuled: true });
  return [
    { id: 'empty-summary', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'summary'))) },
    { id: 'all-archived-json-export65-unpinned-ruled', ...pick(fullJson) },
    { id: 'all-archived-csv-export65', ...pick(exportGate(dlv, all, acks, [], fullArchived, e(REGISTRAR, 'full', { format: 'csv' }), { unpinnedRuled: true })) },
    { id: 'all-archived-md-export65', ...pick(exportGate(dlv, all, acks, [], fullArchived, e(REGISTRAR, 'full', { format: 'md' }), { unpinnedRuled: true })) },
    { id: 'unpinned-unruled-held45-counted20', ...pick(exportGate(dlv, all, acks, [], [], e(REGISTRAR, 'full'))) },
    { id: 'commander-full-own-seat60', ...pick(exportGate(dlv, all, acks, [], [], e('commander', 'full'))) },
    { id: 'james-summary-only', ...pick(exportGate(dlv, all, acks, [], [], e('james', 'summary'))) },
    { id: 'james-detail-blocked', ...pick(exportGate(dlv, all, acks, [], [], e('james', 'full'))) },
    { id: 'by-state-held45', ...pick(exportGate(dlv, all, acks, [], [], e(REGISTRAR, 'by-state', { state: 'held' }))) },
    { id: 'by-state-returned1', ...pick(exportGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [simReturn(firstSpec, 'conditional')], [], e(REGISTRAR, 'by-state', { state: 'returned' }))) },
    { id: 'by-layer-registration20', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'by-layer', { layer: 'registration' }))) },
    { id: 'manifest-checksum-match', ...pick(exportGate(dlv, all, acks, [], fullArchived,
      e(REGISTRAR, 'full', { manifestChecksum: fullJson.manifest.checksum, manifestRowCount: 65 }), { unpinnedRuled: true })) },
    { id: 'manifest-checksum-mismatch', ...pick(exportGate(dlv, all, acks, [], fullArchived,
      e(REGISTRAR, 'full', { manifestChecksum: 'deadbeefdeadbeef' }), { unpinnedRuled: true })) },
    { id: 'manifest-rowcount-mismatch', ...pick(exportGate(dlv, all, acks, [], fullArchived,
      e(REGISTRAR, 'full', { manifestRowCount: 64 }), { unpinnedRuled: true })) },
    { id: 'duplicate-export-idempotent', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'summary'),
      { seenExportRefs: { [`E-${REGISTRAR}-summary`]: sha(JSON.stringify([REGISTRAR, 'summary', 'json', null, null])) } })) },
    { id: 'public-export-blocked', ...pick(exportGate([], [], [], [], [], e('public', 'summary'))) },
    { id: 'unknown-exporter-blocked', ...pick(exportGate([], [], [], [], [], e('nobody', 'full'))) },
    { id: 'external-destination-blocked', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'full', { destination: 'external' }))) },
    { id: 'format-zip-blocked', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'full', { format: 'zip' }))) },
    { id: 'purpose-missing', ...pick(exportGate([], [], [], [], [], { ...e(REGISTRAR, 'full'), purpose: '' })) },
    { id: 'unknown-state', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'by-state', { state: 'everything' }))) },
    { id: 'unknown-layer', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'by-layer', { layer: 'nope' }))) },
    { id: 'rate-cap-exceeded', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'summary', { exportCount: 11 }))) },
    { id: 'export-mutate-blocked', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'full', { mutate: true }))) },
    { id: 'delete-original-blocked', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'full', { deleteOriginal: true }))) },
    { id: 'export-ref-reused-different', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'full'),
      { seenExportRefs: { [`E-${REGISTRAR}-full`]: 'deadbeef0000' } })) },
    { id: 'export-field-missing', ...pick(exportGate([], [], [], [], [], { exporter: REGISTRAR, type: 'full' })) },
    { id: 'credential-key-export', ...pick(exportGate([], [], [], [], [], { ...e(REGISTRAR, 'summary'), token: 'x' })) },
    { id: 'closed-claim-export', ...pick(exportGate([], [], [], [], [], e(REGISTRAR, 'summary', { closedClaim: true }))) },
  ];
}
export function buildPackage() {
  const specs = exportSpecs();
  const p = { title: '采集回执导出前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, registrar: REGISTRAR, types: EXPORT_TYPES, formats: EXPORT_FORMATS,
    rowFields: ROW_FIELDS, exportCap: EXPORT_CAP, rateCap: EXPORT_RATE_CAP, destination: DESTINATION,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['导出席分级：登记席liudi-s3全量/指挥官本席60封明细+全汇总/James只汇总计数明细挡/公开未知席挡（提案）', '类型4种full/by-state/by-layer/summary、格式白名单json/csv/md（提案）', '行白名单6字段，不带凭证与证据内容（提案）', '目的地只落local-evidence、外部外发挡、用途必填（提案）', '清单带行数+校验和钉版，校验和/行数不符挡', '未钉held封导出显held不冒充计入（未钉未裁held45、计入20）', '单次上限65封、同席限速10次（提案）', '导出只读不改状态不删原件、重复导出幂等、exportRef异导复用无效', '导出≠已确认≠已计入≠已归档≠已销账≠下批自动解锁'],
    scenes: scenes(), trueExports: 0, trueCounted: 0, trueArchived: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-export-precondition-awaiting-exports', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, deleted: false, ruling: null,
    nextStep: '待指挥官裁：导出席分级与9字段/导出闸口径、类型格式与行白名单6字段、目的地local-evidence与外部外发口径、用途必填与清单校验和口径、单次65封与限速10次、导出审计留痕与登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 9 || p.types?.length !== 4 || p.formats?.length !== 3) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc['empty-summary']?.summary?.['not-arrived'] !== 65) errs.push('scene-empty');
  if (sc['all-archived-json-export65-unpinned-ruled']?.rows !== 65 || sc['all-archived-json-export65-unpinned-ruled']?.archived !== 65 || sc['all-archived-json-export65-unpinned-ruled']?.closed !== 0) errs.push('scene-all');
  if (sc['all-archived-csv-export65']?.rows !== 65 || sc['all-archived-md-export65']?.rows !== 65) errs.push('scene-formats');
  if (new Set(['all-archived-json-export65-unpinned-ruled', 'all-archived-csv-export65', 'all-archived-md-export65'].map(id => sc[id]?.checksum)).size !== 3) errs.push('scene-checksums-differ');
  if (sc['unpinned-unruled-held45-counted20']?.counted !== 20 || sc['unpinned-unruled-held45-counted20']?.held !== 45 || sc['unpinned-unruled-held45-counted20']?.rows !== 65) errs.push('scene-held');
  if (sc['commander-full-own-seat60']?.rows !== 60) errs.push('scene-commander');
  if (sc['by-state-held45']?.rows !== 45 || sc['by-layer-registration20']?.rows !== 20) errs.push('scene-by');
  if (!sc['manifest-checksum-match']?.valid || sc['manifest-checksum-match']?.checksum !== sc['all-archived-json-export65-unpinned-ruled']?.checksum) errs.push('scene-manifest');
  if (sc['duplicate-export-idempotent']?.duplicateExports !== 1 || !sc['duplicate-export-idempotent']?.valid) errs.push('scene-duplicate');
  for (const id of ['james-detail-blocked', 'manifest-checksum-mismatch', 'manifest-rowcount-mismatch', 'public-export-blocked', 'unknown-exporter-blocked', 'external-destination-blocked', 'format-zip-blocked', 'purpose-missing', 'unknown-state', 'unknown-layer', 'rate-cap-exceeded', 'export-mutate-blocked', 'delete-original-blocked', 'export-ref-reused-different', 'export-field-missing', 'credential-key-export', 'closed-claim-export'])
    if (!sc[id]?.invalidExports) errs.push(`scene-${id}`);
  if (p.trueExports !== 0 || p.trueCounted !== 0 || p.trueArchived !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown || p.deleted) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执导出前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封导出规格，导出席分级提案（登记席全量/指挥官本席明细+汇总/James只汇总/公开挡），类型4种、格式json/csv/md白名单，行白名单6字段不带凭证与证据内容，目的地只落local-evidence、用途必填，清单行数+校验和钉版，未钉未裁导出显held45、计入20不冒充，单次65封、限速10次提案，导出只读不改状态不删原件、重复幂等。\n\n真导出0、真计入0、真归档0、三锁0/17、登记0/83、price=null。导出≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--archive', '--delete', '--query', '--export'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真导出'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-export-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-export-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
