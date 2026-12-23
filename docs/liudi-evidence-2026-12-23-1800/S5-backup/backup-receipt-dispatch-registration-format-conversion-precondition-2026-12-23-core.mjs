// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记格式转换前置包(回执链14单登记格式转换面:转换席与批准分级/源目标格式白名单json-jsonl-csv-tsv同格式空转整拒/csv-tsv须声明列类型模式防类型丢失/列序钉版多余列防防重码letterRef证据混入/csv引号转义tsv不可表示字段整拒/编码utf-8无BOM行尾LF钉版/数字布尔类型往返保真空值与null不混/清单行数大小校验和绑定/呈递目标文本篡改逐名检出/输出载荷白名单/缺单部分转换/限速/幂等/夜里离线/ack宣称,只读本地内存真转换不落盘不外带行内容)｜输入=真调用receiptDispatchRegistrationWatermarkGate取视图行,内存序列化-解析-转换-再解析往返对版｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真转换落盘、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:登记导出只判整批出包,查询只判逐查,脱敏只判谁看哪级,水印只判逐行标记,压缩解压只判字节体积与炸弹——14单登记格式转换面此前无一处实算(json转csv数字布尔变字符串类型丢失/列序漂移/csv逗号引号换行转义/tsv制表符不可表示/BOM与CRLF混入/空字符串与null混同/重复列名/转换后行数校验和对版无实算);同名件施工前文件0、开关账「备份回执派单登记格式转换」命中0(ERP同名件判ERP单,不混)。本包真调用上游水印闸取视图行,内存真转换不落盘不外带行内容,不复制水印/脱敏/查询/登记判定、不改上游本体。
// 诚实口径:转换齐≠已转换落盘≠已导出≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);内存往返只是前置测算,真目标文件与外部系统兼容未证;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decompressionSpecs }
  from './backup-receipt-dispatch-registration-decompression-precondition-2026-12-23-core.mjs';
import { receiptDispatchRegistrationWatermarkGate, SALT_REF, AUDIENCES, LEVELS }
  from './backup-receipt-dispatch-registration-watermark-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { SALT_REF, AUDIENCES, LEVELS };
export const MODES = ['convert', 'verify'];
export const FORMATS = ['json', 'jsonl', 'csv', 'tsv'];
export const TEXT_VARIANTS = ['exact', 'truncated', 'extra-row', 'column-swapped', 'bom-prefixed', 'crlf'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const MAX_TARGET_BYTES = 1048576, MAX_EXPANSION_RATIO = 4;
export const FORMAT_CONVERSION_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'decompressionFingerprint', 'formatConversionFingerprint'];
export const MANIFEST_FIELDS = ['sourceFormat', 'targetFormat', 'rowCount',
  'sourceBytes', 'targetBytes', 'sourceChecksum', 'targetChecksum'];
export const OUTPUT_FIELDS = ['sourceFormat', 'targetFormat', 'rowCount', 'columnCount',
  'sourceBytes', 'targetBytes', 'roundtripOk'];
export const FORMAT_CONVERSION_GATES = [
  '转换席分级:转换只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承水印闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '源目标格式白名单json/jsonl/csv/tsv,未知格式整拒,同格式空转不算转换整拒',
  'csv/tsv为无类型格式须声明列类型模式schemaDeclared,否则数字布尔变字符串类型丢失整拒',
  '列序按行键序钉版,呈递列序漂移/多余列(防重码letterRef证据)整拒,重复列名整拒',
  'csv字段含逗号引号换行须引号包裹且引号双写,tsv字段含制表符换行不可表示整拒',
  '编码只认utf-8无BOM,行尾钉版LF,BOM/CRLF/utf-16整拒',
  '类型往返保真:数字布尔经模式还原,null与空字符串不混同,同列类型异构整拒',
  '清单绑定源目标格式行数大小校验和,目标不超1MiB且不超源4倍加1024B,呈递篡改逐名挡',
  '输出载荷白名单7字段,不带行内容/防重码/letterRef/证据,不外带行内容',
  '缺单标partialFormatConversion部分转换不冒充全量,未知单重复单整拒,单次14限速10提案',
  '重复幂等formatConversionRef异参复用覆盖挡,夜里离线挂队不测算,只前置内存真算不落盘不改状态不产生ack不外发不覆盖不删原件'];
let _specs = null;
export function formatConversionSpecs() { if (_specs) return _specs;
  _specs = decompressionSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      decompressionFingerprint: s.decompressionFingerprint };
    spec.formatConversionFingerprint = sha('format-conversion:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function schemaOf(rows) {
  if (!rows.length) return [];
  const names = Object.keys(rows[0]);
  return names.map(name => {
    const type = typeof rows[0][name];
    for (const r of rows) {
      if (JSON.stringify(Object.keys(r)) !== JSON.stringify(names))
        throw new Error('row-keys-drift');
      if (r[name] === null || typeof r[name] !== type)
        throw new Error('column-type-heterogeneous:' + name);
    }
    return { name, type };
  });
}
const csvCell = v => { const s = String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s; };
export function serializeFormat(rows, format, schema = schemaOf(rows)) {
  if (format === 'json') return JSON.stringify(rows);
  if (format === 'jsonl') return rows.map(r => JSON.stringify(r)).join('\n')
    + (rows.length ? '\n' : '');
  const names = schema.map(c => c.name);
  if (!names.length) return '';
  if (format === 'csv')
    return [names.map(csvCell).join(','),
      ...rows.map(r => names.map(n => csvCell(r[n])).join(','))].join('\n') + '\n';
  // tsv:无转义机制,字段含制表符/换行不可表示
  for (const r of rows) for (const n of names)
    if (/[\t\n\r]/.test(String(r[n]))) throw new Error('tsv-unrepresentable-field:' + n);
  return [names.join('\t'),
    ...rows.map(r => names.map(n => String(r[n])).join('\t'))].join('\n') + '\n';
}
function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (quoted) throw new Error('csv-unterminated-quote');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const typed = (s, type) => type === 'number' ? Number(s)
  : type === 'boolean' ? (s === 'true' ? true : s === 'false' ? false
    : (() => { throw new Error('boolean-cell-invalid:' + s); })()) : s;
export function parseFormat(text, format, schema = []) {
  if (text.charCodeAt(0) === 0xfeff) throw new Error('bom-forbidden');
  if (format === 'json') {
    const v = JSON.parse(text);
    if (!Array.isArray(v)) throw new Error('json-not-array');
    return v;
  }
  if (format === 'jsonl')
    return text.split('\n').filter(l => l.length).map(l => JSON.parse(l));
  if (!text.length) return [];
  const grid = format === 'csv' ? parseCsv(text)
    : text.replace(/\n$/, '').split('\n').map(l => l.split('\t'));
  const header = grid[0];
  if (new Set(header).size !== header.length) throw new Error('duplicate-column');
  if (JSON.stringify(header) !== JSON.stringify(schema.map(c => c.name)))
    throw new Error('header-schema-mismatch');
  return grid.slice(1).map(cells => {
    if (cells.length !== header.length) throw new Error('cell-count-mismatch');
    return Object.fromEntries(schema.map((c, i) => [c.name, typed(cells[i], c.type)]));
  });
}
export function convertRows(rows, sourceFormat, targetFormat) {
  const schema = schemaOf(rows);
  const sourceText = serializeFormat(rows, sourceFormat, schema);
  const parsed = parseFormat(sourceText, sourceFormat, schema);
  const targetText = serializeFormat(parsed, targetFormat, schema);
  const roundtrip = parseFormat(targetText, targetFormat, schema);
  return { schema, sourceText, targetText,
    roundtripOk: JSON.stringify(roundtrip) === JSON.stringify(rows) };
}
export function textVariantOf(targetText, variant) {
  if (variant === 'exact') return targetText;
  if (variant === 'truncated') return targetText.slice(0, Math.max(1, targetText.length - 5));
  if (variant === 'extra-row') return targetText + targetText.split('\n')[1] + '\n';
  if (variant === 'column-swapped') {
    const lines = targetText.split('\n');
    lines[0] = lines[0].split(',').reverse().join(',');
    return lines.join('\n');
  }
  if (variant === 'bom-prefixed') return '\ufeff' + targetText;
  return targetText.replaceAll('\n', '\r\n'); // crlf
}
export function receiptDispatchRegistrationFormatConversionGate(input = {}) {
  const invalid = [];
  const specs = formatConversionSpecs();
  const x = input.formatConversion ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(x ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  const mode = x.mode ?? 'convert';
  const sourceFormat = x.sourceFormat ?? 'json';
  const targetFormat = x.targetFormat ?? 'csv';
  const variant = x.presentedTextVariant ?? 'exact';
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.formatConversionRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('format-conversion-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (!TEXT_VARIANTS.includes(variant)) invalid.push('text-variant-unknown:' + variant);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('format-conversion-seat-not-registrar:' + x.seat);
  if (x.viewLevel && !LEVELS.includes(x.viewLevel)) invalid.push('view-level-invalid:' + x.viewLevel);
  if (x.audience === 'public') invalid.push('public-audience-denied');
  else if (x.audience === REGISTRAR) invalid.push('self-share-denied');
  else if (x.audience && !AUDIENCES.includes(x.audience))
    invalid.push('audience-unknown:' + x.audience);
  if (x.viewLevel === 'full' && x.audience && x.audience !== 'commander')
    invalid.push('full-commander-only:' + x.audience);
  if (x.viewLevel === 'masked' && x.audience
    && (x.audience === 'commander' || x.audience === 'james'))
    invalid.push('masked-peer-seats-only:' + x.audience);
  if (x.viewLevel === 'summary' && x.audience
    && x.audience !== 'james' && x.audience !== 'commander')
    invalid.push('summary-james-commander-only:' + x.audience);
  if (x.saltRef && x.saltRef !== SALT_REF) invalid.push('saltref-unknown');
  if (!FORMATS.includes(sourceFormat)) invalid.push('source-format-not-whitelisted:' + sourceFormat);
  if (!FORMATS.includes(targetFormat)) invalid.push('target-format-not-whitelisted:' + targetFormat);
  if (FORMATS.includes(sourceFormat) && sourceFormat === targetFormat)
    invalid.push('same-format-noop:' + sourceFormat);
  if (['csv', 'tsv'].includes(targetFormat) && x.schemaDeclared !== true)
    invalid.push('schema-required-for-untyped-format:' + targetFormat);
  if (['csv', 'tsv'].includes(sourceFormat) && x.schemaDeclared !== true)
    invalid.push('schema-required-for-untyped-source:' + sourceFormat);
  if (x.encoding !== undefined && x.encoding !== 'utf-8')
    invalid.push('encoding-not-utf8:' + x.encoding);
  if (x.bom === true) invalid.push('bom-forbidden');
  if (x.lineEnding !== undefined && x.lineEnding !== 'lf')
    invalid.push('line-ending-not-lf:' + x.lineEnding);
  if (Array.isArray(x.dropColumns) && x.dropColumns.length)
    invalid.push('lossy-drop-columns-forbidden');
  if (x.lossyClaim === true) invalid.push('lossy-conversion-forbidden');
  if (x.viewLevel && x.viewLevel !== 'summary') {
    if (!x.approverSeat) invalid.push('approver-required');
    else if (x.approverSeat === x.seat) invalid.push('self-approve-forbidden');
    else if (x.approverSeat !== 'commander')
      invalid.push('approver-not-commander:' + x.approverSeat);
    if (x.approvalConditional === true) invalid.push('approval-conditional-forbidden');
    if (x.approvalVerdict && x.approvalVerdict !== 'approve')
      invalid.push('approval-not-approve:' + x.approvalVerdict);
  }
  if ((x.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const outputFields = Array.isArray(x.outputFields) && x.outputFields.length
    ? x.outputFields : OUTPUT_FIELDS;
  for (const f of outputFields)
    if (!OUTPUT_FIELDS.includes(f)) invalid.push('output-field-not-whitelisted:' + f);
  if (x.destination && x.destination !== 'local-evidence')
    invalid.push('external-destination:' + x.destination);
  if (x.persistClaim === true || x.registerClaim === true) invalid.push('persist-register-forbidden');
  if (x.deleteClaim === true) invalid.push('delete-forbidden');
  if (x.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (x.ackClaim === true) invalid.push('ack-forbidden');
  if (x.closedClaim === true || x.convertedClaim === true || x.exportedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doConvert === true) invalid.push('execute-forbidden');
  // 上游水印闸真调用取视图行
  const watermark = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, watermarkRef: 'fc-wm-' + (x.formatConversionRef ?? 'x'),
    level: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') watermark.slips = x.slips;
  const up = receiptDispatchRegistrationWatermarkGate(
    { watermark, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialFormatConversion = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialFormatConversion = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialFormatConversion) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  const queued = input.night === true || input.offline === true;
  // 内存真转换:视图行->源格式文本->解析->目标格式文本->再解析往返对版,不落盘不外带行内容
  let conversion = null, manifest = null, verify = null;
  if (up.valid && FORMATS.includes(sourceFormat) && FORMATS.includes(targetFormat)
    && sourceFormat !== targetFormat && TEXT_VARIANTS.includes(variant)) {
    const rows = x.viewLevel === 'summary'
      ? [{ ...up.summary, summaryMark: up.summaryMark }] : up.rows;
    try {
      const schema = schemaOf(rows);
      if (x.presentedColumns !== undefined
        && JSON.stringify(x.presentedColumns) !== JSON.stringify(schema.map(c => c.name)))
        invalid.push('presented-columns-mismatch');
      if (x.presentedSchema !== undefined
        && JSON.stringify(x.presentedSchema) !== JSON.stringify(schema))
        invalid.push('presented-schema-mismatch');
      const c = convertRows(rows, sourceFormat, targetFormat);
      const sourceBytes = Buffer.byteLength(c.sourceText);
      const targetBytes = Buffer.byteLength(c.targetText);
      manifest = { sourceFormat, targetFormat, rowCount: rows.length,
        sourceBytes, targetBytes,
        sourceChecksum: sha(c.sourceText).slice(0, 12),
        targetChecksum: sha(c.targetText).slice(0, 12) };
      if (targetBytes > MAX_TARGET_BYTES) invalid.push('target-too-large');
      if (targetBytes > sourceBytes * MAX_EXPANSION_RATIO + 1024)
        invalid.push('expansion-ratio-over-limit');
      if (!c.roundtripOk) invalid.push('roundtrip-mismatch');
      const presented = textVariantOf(c.targetText, variant);
      if (Buffer.byteLength(presented) !== targetBytes
        || sha(presented).slice(0, 12) !== manifest.targetChecksum)
        invalid.push('presented-target-mismatch:' + variant);
      conversion = { sourceFormat, targetFormat, rowCount: rows.length,
        columnCount: schema.length, sourceBytes, targetBytes,
        roundtripOk: c.roundtripOk };
    } catch (e) { invalid.push('conversion-failed:' + e.message); }
  }
  // 呈递清单对版(verify必填,convert可选)
  if (mode === 'verify' && !x.presentedManifest) invalid.push('presented-manifest-required');
  if (x.presentedManifest && manifest) {
    const p = x.presentedManifest, mismatched = [];
    for (const f of MANIFEST_FIELDS) if (p[f] !== manifest[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!MANIFEST_FIELDS.includes(k)) invalid.push('presented-field-not-whitelisted:' + k);
    if (typeof p.targetBytes === 'number' && p.targetBytes > MAX_TARGET_BYTES)
      invalid.push('presented-target-too-large');
    if (typeof p.targetBytes === 'number' && typeof p.sourceBytes === 'number'
      && p.targetBytes > p.sourceBytes * MAX_EXPANSION_RATIO + 1024)
      invalid.push('presented-expansion-over-limit');
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    sourceFormat, targetFormat, x.schemaDeclared === true, variant,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '', outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenFormatConversions ?? {};
  if (x.formatConversionRef && seenRefs[x.formatConversionRef]) {
    if (seenRefs[x.formatConversionRef] === sig) duplicates = 1;
    else invalid.push('format-conversion-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialFormatConversion: active ? partialFormatConversion : false,
    manifest: active ? manifest : null,
    conversion: active ? conversion : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    converted: false, exported: false, persisted: false,
    registered: false, ackProduced: false, stateMutated: false,
    credentialTouched: false, dispatched: 0, counted: 0, closed: false,
    nextBatchUnlocked: 0, fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const FULL = () => REG(registrationSpecs());
const KEYS = () => formatConversionSpecs().map(s => s.nodeKey);
const ALL = () => formatConversionSpecs().map(s => s.slipNo);
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-format-conversion',
    formatConversionRef: 'fc1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    sourceFormat: 'json', targetFormat: 'csv', schemaDeclared: true, slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { formatConversion: merged, registrations, completed };
};
const planManifest = (extra = {}, registrations = FULL(), completed) =>
  receiptDispatchRegistrationFormatConversionGate(C(extra, registrations, completed)).manifest;
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationFormatConversionGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialFormatConversion: r.partialFormatConversion,
      manifest: r.manifest, conversion: r.conversion, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      converted: r.converted, exported: r.exported, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'convert', 'masked', 'liudi-s1',
    'reg-format-conversion', SALT_REF, 'json', 'csv', true, 'exact',
    [...ALL()].sort().join(','), OUTPUT_FIELDS.join(',')]);
  const baseManifest = planManifest();
  const presentedOf = m => Object.fromEntries(MANIFEST_FIELDS.map(f => [f, m[f]]));
  const list = [
    S('full-registered-masked-json-csv', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: ALL().slice(0, 3) })),
    S('full-commander-json-csv', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james-json-csv', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander-csv-json', C({ viewLevel: 'summary', audience: 'commander',
      sourceFormat: 'csv', targetFormat: 'json' })),
    S('json-jsonl', C({ targetFormat: 'jsonl', schemaDeclared: false })),
    S('json-tsv', C({ targetFormat: 'tsv' })),
    S('csv-json', C({ sourceFormat: 'csv', targetFormat: 'json' })),
    S('jsonl-csv', C({ sourceFormat: 'jsonl', targetFormat: 'csv' })),
    S('tsv-json', C({ sourceFormat: 'tsv', targetFormat: 'json' })),
    S('csv-tsv', C({ sourceFormat: 'csv', targetFormat: 'tsv' })),
    S('jsonl-json', C({ sourceFormat: 'jsonl', targetFormat: 'json', schemaDeclared: false })),
    S('full-jsonl-tsv', C({ viewLevel: 'full', audience: 'commander',
      sourceFormat: 'jsonl', targetFormat: 'tsv' })),
    S('output-fields-subset', C({ outputFields: ['sourceFormat', 'rowCount'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedManifest: presentedOf(baseManifest) })),
    S('duplicate-idempotent', { ...C(), seenFormatConversions: { fc1: sigFull } }),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
    S('upstream-invalid', C({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('format-conversion-seat-wrong', C({ seat: 'liudi-s1' })),
    S('approver-wrong', C({ approverSeat: 'liudi-s1' })),
    S('self-approve', C({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = C(); delete i.formatConversion.approverSeat; return i; })()),
    S('approval-conditional', C({ approvalConditional: true })),
    S('approval-reject', C({ approvalVerdict: 'reject' })),
    S('audience-public', C({ audience: 'public' })),
    S('audience-unknown', C({ audience: 'nobody' })),
    S('audience-self', C({ audience: REGISTRAR })),
    S('full-to-peer', C({ viewLevel: 'full', audience: 'liudi-s1' })),
    S('full-to-james', C({ viewLevel: 'full', audience: 'james' })),
    S('masked-to-james', C({ audience: 'james' })),
    S('masked-to-commander', C({ audience: 'commander' })),
    S('summary-to-peer', C({ viewLevel: 'summary', audience: 'liudi-s1' })),
    S('view-level-invalid', C({ viewLevel: 'blurred' })),
    S('mode-invalid', C({ mode: 'transcode' })),
    S('purpose-missing', (() => { const i = C(); delete i.formatConversion.purpose; return i; })()),
    S('ref-missing', (() => { const i = C(); delete i.formatConversion.formatConversionRef; return i; })()),
    S('saltref-missing', (() => { const i = C(); delete i.formatConversion.saltRef; return i; })()),
    S('saltref-unknown', C({ saltRef: 'saltref:other-v9' })),
    S('source-format-xml', C({ sourceFormat: 'xml' })),
    S('target-format-yaml', C({ targetFormat: 'yaml' })),
    S('target-format-none', C({ targetFormat: 'none' })),
    S('same-format-json', C({ targetFormat: 'json' })),
    S('same-format-csv', C({ sourceFormat: 'csv', targetFormat: 'csv' })),
    S('csv-without-schema', C({ schemaDeclared: false })),
    S('tsv-without-schema', C({ targetFormat: 'tsv', schemaDeclared: false })),
    S('csv-source-without-schema', C({ sourceFormat: 'csv', targetFormat: 'json',
      schemaDeclared: false })),
    S('presented-columns-swapped', C({ presentedColumns:
      ['state', 'pseudonym', 'expectedBucket', 'identity', 'mark', 'recipient', 'purpose', 'level'] })),
    S('presented-columns-extra-antidupe', C({ presentedColumns:
      ['pseudonym', 'state', 'expectedBucket', 'identity', 'mark', 'recipient', 'purpose', 'level', 'antiDupeCode'] })),
    S('presented-schema-wrong-type', C({ presentedSchema:
      [{ name: 'pseudonym', type: 'number' }] })),
    S('encoding-utf16', C({ encoding: 'utf-16' })),
    S('bom-claim', C({ bom: true })),
    S('line-ending-crlf', C({ lineEnding: 'crlf' })),
    S('drop-columns-lossy', C({ dropColumns: ['mark'] })),
    S('lossy-claim', C({ lossyClaim: true })),
    S('variant-truncated', C({ presentedTextVariant: 'truncated' })),
    S('variant-extra-row', C({ presentedTextVariant: 'extra-row' })),
    S('variant-column-swapped', C({ presentedTextVariant: 'column-swapped' })),
    S('variant-bom', C({ presentedTextVariant: 'bom-prefixed' })),
    S('variant-crlf', C({ presentedTextVariant: 'crlf' })),
    S('variant-unknown', C({ presentedTextVariant: 'swapped' })),
    S('output-field-antidupe', C({ outputFields: ['sourceFormat', 'antiDupeCode'] })),
    S('output-field-letterref', C({ outputFields: ['sourceFormat', 'letterRef'] })),
    S('output-field-evidence', C({ outputFields: ['sourceFormat', 'evidence'] })),
    S('output-field-rows', C({ outputFields: ['sourceFormat', 'rows'] })),
    S('summary-with-slips', C({ viewLevel: 'summary', audience: 'james', slips: ALL() })),
    S('slips-missing', (() => { const i = C(); delete i.formatConversion.slips; return i; })()),
    S('slips-empty', C({ slips: [] })),
    S('slips-over-cap', C({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', C({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', C({ slips: [ALL()[0], ALL()[0]] })),
    S('verify-presented-missing', C({ mode: 'verify' })),
    S('verify-checksum-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), targetChecksum: 'deadbeef0000' } })),
    S('verify-rowcount-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), rowCount: baseManifest.rowCount + 1 } })),
    S('verify-format-mismatch', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), targetFormat: 'tsv' } })),
    S('verify-extra-field', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), antiDupeCode: 'x' } })),
    S('verify-oversize-claim', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), targetBytes: 2097152 } })),
    S('verify-expansion-claim', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest),
        sourceBytes: 100, targetBytes: 100000 } })),
    S('external-destination', C({ destination: 'public-web' })),
    S('rate-limit', C({ rateCount: 11 })),
    S('ref-reused-different', { ...C(), seenFormatConversions: { fc1: 'other-sig' } }),
    S('persist-claim', C({ persistClaim: true })),
    S('ack-claim', C({ ackClaim: true })),
    S('converted-claim', C({ convertedClaim: true })),
    S('exported-claim', C({ exportedClaim: true })),
    S('execute-claim', C({ doConvert: true })),
    S('overwrite-claim', C({ overwriteClaim: true })),
    S('delete-claim', C({ deleteClaim: true })),
    S('credential-key', { ...C(), apiToken: 'x' }),
    S('claim-closed', { ...C(), claim: 'closed' }),
    S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationFormatConversion() {
  const specs = formatConversionSpecs();
  const totalFingerprint = sha(specs.map(s => s.formatConversionFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-format-conversion-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: FORMAT_CONVERSION_FIELDS, outputFields: OUTPUT_FIELDS,
    manifestFields: MANIFEST_FIELDS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES, saltRef: SALT_REF,
    formats: FORMATS, textVariants: TEXT_VARIANTS,
    limits: { maxTargetBytes: MAX_TARGET_BYTES, maxExpansionRatio: MAX_EXPANSION_RATIO },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: FORMAT_CONVERSION_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, converted: 0, exported: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      converted: false, exported: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'format-conversion-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'source-format-xml', 'target-format-yaml',
  'target-format-none', 'same-format-json', 'same-format-csv', 'csv-without-schema',
  'tsv-without-schema', 'csv-source-without-schema', 'presented-columns-swapped',
  'presented-columns-extra-antidupe', 'presented-schema-wrong-type', 'encoding-utf16',
  'bom-claim', 'line-ending-crlf', 'drop-columns-lossy', 'lossy-claim',
  'variant-truncated', 'variant-extra-row', 'variant-column-swapped', 'variant-bom',
  'variant-crlf', 'variant-unknown', 'output-field-antidupe', 'output-field-letterref',
  'output-field-evidence', 'output-field-rows', 'summary-with-slips', 'slips-missing',
  'slips-empty', 'slips-over-cap', 'slip-unknown', 'slip-duplicate',
  'verify-presented-missing', 'verify-checksum-tampered', 'verify-rowcount-tampered',
  'verify-format-mismatch', 'verify-extra-field', 'verify-oversize-claim',
  'verify-expansion-claim', 'external-destination', 'rate-limit', 'ref-reused-different',
  'persist-claim', 'ack-claim', 'converted-claim', 'exported-claim', 'execute-claim',
  'overwrite-claim', 'delete-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationFormatConversion(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 7 || d.manifestFields.length !== 7
    || d.gates.length !== 12 || d.formats.length !== 4
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.formatConversionFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.formatConversionFingerprint === s.decompressionFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialFormatConversion !== partial
      || s.converted !== false || s.exported !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked-json-csv', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander-json-csv', 14, 14, 0, false);
  ok('summary-james-json-csv', 0, 0, 0, false);
  ok('summary-commander-csv-json', 0, 0, 0, false);
  ok('json-jsonl', 11, 11, 3, false);
  ok('json-tsv', 11, 11, 3, false);
  ok('csv-json', 11, 11, 3, false);
  ok('jsonl-csv', 11, 11, 3, false);
  ok('tsv-json', 11, 11, 3, false);
  ok('csv-tsv', 11, 11, 3, false);
  ok('jsonl-json', 11, 11, 3, false);
  ok('full-jsonl-tsv', 14, 14, 0, false);
  ok('output-fields-subset', 11, 11, 3, false);
  ok('rate-boundary', 11, 11, 3, false);
  ok('verify-exact', 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked-json-csv']?.conversion;
  const m = sc['full-registered-masked-json-csv']?.manifest;
  if (!c || !m || c.sourceFormat !== 'json' || c.targetFormat !== 'csv'
    || !c.roundtripOk || c.rowCount !== 11 || c.columnCount !== 8
    || c.sourceBytes !== m.sourceBytes || c.targetBytes !== m.targetBytes
    || m.rowCount !== 11
    || sc['full-registered-masked-json-csv']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked-json-csv']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('conversion-state');
  for (const n of ['json-jsonl', 'json-tsv', 'csv-json', 'full-commander-json-csv',
    'summary-james-json-csv', 'full-jsonl-tsv']) {
    const cc = sc[n]?.conversion;
    if (!cc || !cc.roundtripOk) errs.push('conversion:' + n);
  }
  if (sc['full-commander-json-csv']?.conversion?.columnCount !== 12
    || sc['full-commander-json-csv']?.conversion?.rowCount !== 14) errs.push('full-shape');
  if (sc['summary-james-json-csv']?.conversion?.rowCount !== 1
    || sc['summary-james-json-csv']?.conversion?.columnCount !== 5) errs.push('summary-shape');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james-json-csv']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.converted !== 0
    || d.trueState.exported !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked-json-csv')?.conversion;
  return `# 备份回执派单登记格式转换前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全登记masked内存测算json${c?.sourceBytes}B转csv${c?.targetBytes}B往返对版仍converted=false未落盘,真登记0真转换0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。转换齐≠已转换落盘≠已导出≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--convert', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send', '--export'].includes(x))) {
    console.error('refused: precondition only, no convert-persist/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationFormatConversion();
  const errs = validateReceiptDispatchRegistrationFormatConversion(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-format-conversion-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-format-conversion-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked-json-csv')?.conversion;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, conversion: c, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
