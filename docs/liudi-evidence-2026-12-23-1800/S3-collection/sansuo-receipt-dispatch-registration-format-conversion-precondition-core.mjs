// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记水印 registrationWatermarkGate 取视图行/汇总 + decompressionSpecs 指纹基底（14单/预期782封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真转换落盘不外发，不碰凭证值，不持有盐值/标记钥不外带行内容
// ③输出: 采集派单登记格式转换前置包——14单登记格式转换面（谁提谁批、提议算不算已转换、受众分级承水印full只指挥官/masked只其余五席/James只summary、源目标格式白名单json/jsonl/csv/tsv同格式空转挡、csv/tsv无类型须声明列类型模式否则类型丢失挡、列序钉版漂移/多余列/丢列挡、csv逗号引号换行转义、tsv制表符换行不可表示挡、编码utf-8无BOM行尾LF钉版、数字布尔经模式还原null与空字符串不混同同列异构挡、清单绑定行数列数大小校验和呈递篡改逐名、缺单partialFormatConversion、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；内存往返只是前置测算，不证明真目标文件与外部系统兼容
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真转换0、真派发0、完整三锁0/17、登记0/83如实标，转换齐≠已转换≠已导出≠已落盘≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decompressionSpecs } from './sansuo-receipt-dispatch-registration-decompression-precondition-core.mjs';
import { registrationWatermarkGate, LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES, MARK_REF }
  from './sansuo-receipt-dispatch-registration-watermark-precondition-core.mjs';
import { slipSpecs } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export { LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES };
export const FORMATS = ['json', 'jsonl', 'csv', 'tsv'];
export const MAX_TARGET_BYTES = 1048576;
export const MAX_EXPANSION = 4;
export const LEVEL_COLUMNS = {
  masked: ['pseudonym', 'state', 'expectedBucket', 'watermark'],
  full: ['slipNo', 'nodeKey', 'kind', 'depth', 'expectedReceipts', 'state', 'fingerprint', 'watermark'],
  summary: ['unregistered', 'ready', 'registered-waiting-deps', 'completed', 'total', 'expectedReceipts', 'watermark'],
};
export const PAYLOAD_FIELDS = ['sourceFormat', 'targetFormat', 'level', 'audience', 'rowCount', 'suppressed', 'targetBytes'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-converted', 'audience-level-inherits-watermark',
  'source-target-format-whitelist-no-same-format-noop',
  'csv-tsv-schema-declared-or-type-loss-blocked',
  'column-order-pinned-drift-extra-drop-blocked',
  'csv-escaping-tsv-unrepresentable-blocked',
  'encoding-utf8-no-bom-line-ending-lf-pinned',
  'type-roundtrip-number-boolean-null-empty-string-distinct-heterogeneous-blocked',
  'presented-manifest-text-verify-tamper-named', 'partial-format-conversion-marked',
  'purpose-whitelist-payload-whitelist-batch-rate-idempotent-night-queue-ack-claims',
];
export function formatConversionSpecs() {
  const dp = Object.fromEntries(decompressionSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      expectedBucket: dp[s.nodeKey].expectedBucket,
      decompressionFingerprint: dp[s.nodeKey].fingerprint, specFingerprint: s.fingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-format-conversion' }));
    return base;
  });
}
// ---- 格式直测面：序列化/解析/转换往返（内存，不落盘不外带） ----
export function inferSchema(rows, columns) {
  const schema = {};
  for (const c of columns) {
    let type = null, nullable = false;
    for (const r of rows) {
      const v = r[c];
      if (v === null || v === undefined) { nullable = true; continue; }
      const t = typeof v;
      if (!['string', 'number', 'boolean'].includes(t)) throw new Error('cell-type-unsupported:' + c);
      if (type === null) type = t;
      else if (type !== t) throw new Error('column-heterogeneous:' + c);
    }
    schema[c] = { type: type || 'string', nullable };
  }
  return schema;
}
function cellText(v) {
  if (v === null || v === undefined) return '\\N';
  if (typeof v === 'string' && v === '\\N') throw new Error('cell-unrepresentable-null-literal');
  return String(v);
}
function csvCell(v) {
  const t = cellText(v);
  return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
export function serializeRows(rows, format, columns) {
  if (!FORMATS.includes(format)) throw new Error('format-not-whitelisted:' + format);
  if (new Set(columns).size !== columns.length) throw new Error('duplicate-column');
  if (format === 'json') return JSON.stringify(rows);
  if (format === 'jsonl') return rows.map(r => JSON.stringify(r)).join('\n');
  const delim = format === 'csv' ? ',' : '\t';
  const lines = [columns.join(delim)];
  for (const r of rows) {
    if (Object.keys(r).join('|') !== columns.join('|')) throw new Error('row-keys-drift');
    lines.push(columns.map(c => {
      if (format === 'csv') return csvCell(r[c]);
      const t = cellText(r[c]);
      if (/[\t\n\r]/.test(t)) throw new Error('tsv-unrepresentable:' + c);
      return t;
    }).join(delim));
  }
  return lines.join('\n');
}
function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch === '\r') throw new Error('crlf-not-allowed');
    else cell += ch;
  }
  if (quoted) throw new Error('csv-unterminated-quote');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function restoreCell(t, spec, col) {
  if (t === '\\N') {
    if (!spec.nullable && spec.type !== 'string') throw new Error('null-in-nonnullable:' + col);
    return null;
  }
  if (spec.type === 'number') {
    const n = Number(t);
    if (t === '' || !Number.isFinite(n) || String(n) !== t) throw new Error('number-restore-failed:' + col);
    return n;
  }
  if (spec.type === 'boolean') {
    if (t !== 'true' && t !== 'false') throw new Error('boolean-restore-failed:' + col);
    return t === 'true';
  }
  return t;
}
export function parseRows(text, format, columns, schema) {
  if (!FORMATS.includes(format)) throw new Error('format-not-whitelisted:' + format);
  if (typeof text !== 'string') throw new Error('text-not-string');
  if (text.charCodeAt(0) === 0xfeff) throw new Error('bom-not-allowed');
  if (format === 'json') {
    const v = JSON.parse(text);
    if (!Array.isArray(v)) throw new Error('json-not-array');
    return v;
  }
  if (format === 'jsonl') return text === '' ? [] : text.split('\n').map(l => JSON.parse(l));
  if (text.includes('\r')) throw new Error('crlf-not-allowed');
  const grid = format === 'csv' ? parseCsv(text)
    : text.split('\n').map(l => l.split('\t'));
  if (!grid.length || grid[0].join('|') !== columns.join('|')) throw new Error('header-drift');
  return grid.slice(1).map(cells => {
    if (cells.length !== columns.length) throw new Error('cell-count-mismatch');
    const r = {};
    columns.forEach((c, i) => { r[c] = restoreCell(cells[i], schema[c], c); });
    return r;
  });
}
export function convertRows(rows, sourceFormat, targetFormat, columns) {
  const schema = inferSchema(rows, columns);
  const sourceText = serializeRows(rows, sourceFormat, columns);
  const mid = parseRows(sourceText, sourceFormat, columns, schema);
  const targetText = serializeRows(mid, targetFormat, columns);
  const back = parseRows(targetText, targetFormat, columns, schema);
  if (JSON.stringify(back) !== JSON.stringify(rows)) throw new Error('roundtrip-mismatch');
  return { schema, sourceText, targetText, back };
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging',
  'keyMaterial', 'privateKey', 'keyValue', 'saltValue', 'saltMaterial', 'mappingTable', 'pseudonymMap',
  'markKey', 'markMaterial', 'watermarkKey', 'plaintext', 'payloadBody', 'rowContent', 'convertedBody', 'targetBody'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
export function registrationFormatConversionGate(req = {}) {
  const specs = formatConversionSpecs();
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimConverted || req.claimConversionDone || req.claimExported ||
    req.claimPersisted || req.claimDispatched || req.claimSupplied || req.claimAck ||
    req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered)
    bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.formatConversionRef) bad.push('format-conversion-ref-missing');
  const sourceFormat = req.sourceFormat || 'json';
  const targetFormat = req.targetFormat || 'csv';
  if (!FORMATS.includes(sourceFormat)) bad.push('source-format-not-whitelisted:' + sourceFormat);
  if (!FORMATS.includes(targetFormat)) bad.push('target-format-not-whitelisted:' + targetFormat);
  if (FORMATS.includes(sourceFormat) && sourceFormat === targetFormat) bad.push('same-format-noop:' + sourceFormat);
  const schemaDeclared = req.schemaDeclared !== false;
  if ((sourceFormat === 'csv' || sourceFormat === 'tsv' || targetFormat === 'csv' || targetFormat === 'tsv') && !schemaDeclared)
    bad.push('schema-not-declared-type-loss');
  if (req.encoding !== undefined && req.encoding !== 'utf-8') bad.push('encoding-not-allowed:' + req.encoding);
  if (req.lineEnding !== undefined && req.lineEnding !== 'LF') bad.push('line-ending-not-allowed:' + req.lineEnding);
  if (req.externalSend || req.mutateRecord || req.deleteOriginal || req.persistConverted)
    bad.push('format-conversion-mutation-blocked');
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const textVariant = req.textVariant || 'exact';
  if (!['exact', 'truncated', 'extra-row', 'bom', 'crlf', 'column-swap'].includes(textVariant))
    bad.push('text-variant-unknown:' + textVariant);
  const level = req.level || 'masked', audience = req.audience;
  const columns = LEVEL_COLUMNS[level] || [];
  if (req.presentedColumns !== undefined) {
    if (!Array.isArray(req.presentedColumns) || req.presentedColumns.join('|') !== columns.join('|'))
      bad.push('presented-columns-drift');
  }
  if (req.dropColumns) for (const c of req.dropColumns) bad.push('drop-column-lossy:' + c);
  const proposalOnly = !!req.proposalOnly;
  const common = { purpose: req.purpose, seat: req.seat, audience, level, reason: req.reason,
    slips: req.slips, approver: req.approver, approval: req.approval,
    approvalConditional: req.approvalConditional, approvalLetterRef: req.approvalLetterRef,
    proposalOnly, registrations: req.registrations, completed: req.completed,
    ratePerMinute: req.ratePerMinute, k: req.k };
  const upW = registrationWatermarkGate({ ...common, watermarkRef: req.formatConversionRef, markRef: req.markRef || MARK_REF });
  if (!upW.valid) bad.push('upstream-watermark-invalid:' + upW.bad.join(','));
  const selCount = req.slips ? req.slips.length : specs.length;
  const paramHash = sha(JSON.stringify({ seat: req.seat, audience, level, k: upW.k,
    sourceFormat, targetFormat, schemaDeclared, slips: req.slips || null, reason: req.reason || null }));
  let dup = 0;
  if (req.seenFormatConversionRef) {
    if (req.seenFormatConversionRef.ref === req.formatConversionRef && req.seenFormatConversionRef.paramHash !== paramHash)
      bad.push('format-conversion-ref-reuse-diff-params');
    else if (req.seenFormatConversionRef.ref === req.formatConversionRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  let manifest = null, convertNow = 0, formatConversionId = null;
  let verifyErrors = [], errorCount = 0;
  if (bad.length === 0 && !queued && !proposalOnly) {
    const rows = level === 'summary' ? [upW.summary] : upW.rows;
    try {
      const { sourceText, targetText } = convertRows(rows, sourceFormat, targetFormat, columns);
      const sourceBytes = Buffer.byteLength(sourceText, 'utf8');
      const targetBytes = Buffer.byteLength(targetText, 'utf8');
      if (targetBytes > MAX_TARGET_BYTES) bad.push('target-too-large:' + targetBytes);
      if (targetBytes > sourceBytes * MAX_EXPANSION + 1024) bad.push('target-expansion-exceeded');
      manifest = { sourceFormat, targetFormat, level, audience,
        rowCount: level === 'summary' ? 1 : upW.rowCount, suppressed: upW.suppressed,
        columnCount: columns.length, columns: [...columns], schemaDeclared,
        sourceBytes, targetBytes, sourceChecksum: sha(sourceText), targetChecksum: sha(targetText) };
      // 呈递文本变体：篡改逐名检出，不产部分转换
      let presented = targetText;
      if (textVariant === 'truncated') presented = targetText.slice(0, Math.max(1, targetText.length - 8));
      else if (textVariant === 'extra-row') presented = targetText + '\n' + (targetFormat === 'json' ? '[]' : targetText.split('\n').slice(-1)[0]);
      else if (textVariant === 'bom') presented = '\ufeff' + targetText;
      else if (textVariant === 'crlf') presented = targetText.replace(/\n/g, '\r\n');
      else if (textVariant === 'column-swap') {
        const lines = targetText.split('\n');
        if (targetFormat === 'csv' || targetFormat === 'tsv') {
          const d = targetFormat === 'csv' ? ',' : '\t';
          const h = lines[0].split(d); [h[0], h[1]] = [h[1], h[0]]; lines[0] = h.join(d);
        } else lines[0] = lines[0].replace(columns[0], columns[1]);
        presented = lines.join('\n');
      }
      if (textVariant !== 'exact') {
        if (Buffer.byteLength(presented, 'utf8') !== targetBytes) verifyErrors.push('presented-text-size-mismatch');
        if (sha(presented) !== manifest.targetChecksum) verifyErrors.push('presented-text-checksum-mismatch');
        try {
          const schema = inferSchema(rows, columns);
          const parsed = parseRows(presented, targetFormat, columns, schema);
          if (JSON.stringify(parsed) !== JSON.stringify(rows)) verifyErrors.push('presented-text-rows-mismatch');
        } catch (e) { verifyErrors.push('presented-text-parse-failed:' + String(e.message).slice(0, 40)); }
      }
      if (req.presentedManifest !== undefined) {
        if (!req.presentedManifest || typeof req.presentedManifest !== 'object' || Array.isArray(req.presentedManifest))
          verifyErrors.push('presented-manifest-malformed');
        else {
          for (const f of ['sourceFormat', 'targetFormat', 'level', 'audience', 'rowCount', 'suppressed',
            'columnCount', 'sourceBytes', 'targetBytes', 'sourceChecksum', 'targetChecksum'])
            if (req.presentedManifest[f] !== manifest[f]) verifyErrors.push('presented-manifest-mismatch:' + f);
          for (const f of Object.keys(req.presentedManifest))
            if (!(f in manifest)) verifyErrors.push('presented-manifest-extra:' + f);
        }
      }
      errorCount = verifyErrors.length;
      convertNow = errorCount === 0 ? manifest.rowCount : 0;
      formatConversionId = 'FMT-' + sha(req.formatConversionRef + '|' + paramHash);
      if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errorCount)
        bad.push('presented-error-count-mismatch:' + req.presentedErrorCount + '!=' + errorCount);
    } catch (e) {
      bad.push('conversion-failed:' + String(e.message).slice(0, 60));
    }
  }
  const valid = bad.length === 0;
  if (!valid) { manifest = null; convertNow = 0; formatConversionId = null; }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, level, audience, k: upW.k,
    sourceFormat, targetFormat, manifest, rowCount: upW.rowCount, suppressed: upW.suppressed,
    partialFormatConversion: level !== 'summary' && selCount > 0 && selCount < specs.length,
    convertNow, formatConversionId, proposalOnly, paramHash, verifyErrors, errorCount,
    originalsRetained: true, dispatchUnlocked: 0, registeredByFormatConversion: 0,
    conversionDone: false, converted: false, exported: false, persisted: false,
    dispatched: 0, closed: false, nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function regAll(completed) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })),
    completed: completed || [] };
}
export function scenes() {
  const specs = formatConversionSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1', level: 'masked',
    formatConversionRef: 'FMTREF-1', reason: 'audit-readback',
    sourceFormat: 'json', targetFormat: 'csv',
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-FMT-1' };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    level: r.level, sourceFormat: r.sourceFormat, targetFormat: r.targetFormat,
    rowCount: r.rowCount, suppressed: r.suppressed, manifest: r.manifest,
    partialFormatConversion: r.partialFormatConversion, convertNow: r.convertNow,
    formatConversionId: r.formatConversionId, verifyErrors: r.verifyErrors, errorCount: r.errorCount,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationFormatConversionGate({ ...base });
  const exact = { ...first.manifest };
  const tampered = { ...exact, targetChecksum: '000000000000' };
  return [
    S('masked-json-csv-all-unregistered', first),
    S('masked-json-jsonl', registrationFormatConversionGate({ ...base, targetFormat: 'jsonl' })),
    S('masked-json-tsv', registrationFormatConversionGate({ ...base, targetFormat: 'tsv' })),
    S('masked-jsonl-csv', registrationFormatConversionGate({ ...base, sourceFormat: 'jsonl' })),
    S('masked-csv-json', registrationFormatConversionGate({ ...base, sourceFormat: 'csv', targetFormat: 'json' })),
    S('masked-csv-tsv', registrationFormatConversionGate({ ...base, sourceFormat: 'csv', targetFormat: 'tsv' })),
    S('masked-tsv-json', registrationFormatConversionGate({ ...base, sourceFormat: 'tsv', targetFormat: 'json' })),
    S('masked-jsonl-tsv', registrationFormatConversionGate({ ...base, sourceFormat: 'jsonl', targetFormat: 'tsv' })),
    S('masked-all-registered', registrationFormatConversionGate({ ...base, ...regAll() })),
    S('masked-all-completed', registrationFormatConversionGate({ ...base, ...regAll(specs.map(s => s.nodeKey)) })),
    S('masked-frontier-partial', registrationFormatConversionGate({ ...base, slips: frontier })),
    S('masked-partial-three', registrationFormatConversionGate({ ...base, slips: specs.slice(0, 3).map(s => s.nodeKey) })),
    S('masked-k2', registrationFormatConversionGate({ ...base, k: 2 })),
    S('masked-k5', registrationFormatConversionGate({ ...base, k: 5 })),
    S('masked-audience-s6', registrationFormatConversionGate({ ...base, audience: 'liudi-s6' })),
    S('masked-handover-purpose', registrationFormatConversionGate({ ...base, reason: 'seat-handover' })),
    S('full-commander-json-csv', registrationFormatConversionGate({ ...base, audience: 'commander', level: 'full' })),
    S('full-commander-csv-json', registrationFormatConversionGate({ ...base, audience: 'commander', level: 'full', sourceFormat: 'csv', targetFormat: 'json' })),
    S('summary-james-json-csv', registrationFormatConversionGate({ ...base, audience: 'james', level: 'summary' })),
    S('summary-james-registered', registrationFormatConversionGate({ ...base, audience: 'james', level: 'summary', ...regAll() })),
    S('summary-commander', registrationFormatConversionGate({ ...base, audience: 'commander', level: 'summary' })),
    S('field-subset', registrationFormatConversionGate({ ...base, fields: ['targetFormat', 'targetBytes'] })),
    S('presented-columns-exact', registrationFormatConversionGate({ ...base, presentedColumns: [...LEVEL_COLUMNS.masked] })),
    S('proposal-only', registrationFormatConversionGate({ purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1',
      level: 'masked', formatConversionRef: 'FMTREF-1', reason: 'audit-readback', proposalOnly: true })),
    S('verify-exact', registrationFormatConversionGate({ ...base, presentedManifest: exact, presentedErrorCount: 0 })),
    S('verify-tampered-checksum', registrationFormatConversionGate({ ...base, presentedManifest: tampered, presentedErrorCount: 1 })),
    S('verify-tampered-rowcount', registrationFormatConversionGate({ ...base, presentedManifest: { ...exact, rowCount: exact.rowCount + 1 }, presentedErrorCount: 1 })),
    S('verify-tampered-format', registrationFormatConversionGate({ ...base, presentedManifest: { ...exact, targetFormat: 'tsv' }, presentedErrorCount: 1 })),
    S('verify-extra-field', registrationFormatConversionGate({ ...base, presentedManifest: { ...exact, extra: 1 }, presentedErrorCount: 1 })),
    S('text-truncated-detected', registrationFormatConversionGate({ ...base, textVariant: 'truncated', presentedErrorCount: 3 })),
    S('text-extra-row-detected', registrationFormatConversionGate({ ...base, textVariant: 'extra-row', presentedErrorCount: 3 })),
    S('text-bom-detected', registrationFormatConversionGate({ ...base, textVariant: 'bom', presentedErrorCount: 3 })),
    S('text-crlf-detected', registrationFormatConversionGate({ ...base, textVariant: 'crlf', presentedErrorCount: 3 })),
    S('text-column-swap-detected', registrationFormatConversionGate({ ...base, textVariant: 'column-swap', presentedErrorCount: 2 })),
    S('repeat-idempotent', registrationFormatConversionGate({ ...base,
      seenFormatConversionRef: { ref: 'FMTREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationFormatConversionGate({ ...base, night: true })),
    S('offline-queue', registrationFormatConversionGate({ ...base, offline: true })),
    S('same-format-json-blocked', registrationFormatConversionGate({ ...base, targetFormat: 'json' })),
    S('same-format-csv-blocked', registrationFormatConversionGate({ ...base, sourceFormat: 'csv', targetFormat: 'csv' })),
    S('source-format-unknown', registrationFormatConversionGate({ ...base, sourceFormat: 'xml' })),
    S('target-format-unknown', registrationFormatConversionGate({ ...base, targetFormat: 'yaml' })),
    S('csv-no-schema-blocked', registrationFormatConversionGate({ ...base, schemaDeclared: false })),
    S('tsv-no-schema-blocked', registrationFormatConversionGate({ ...base, targetFormat: 'tsv', schemaDeclared: false })),
    S('encoding-utf16-blocked', registrationFormatConversionGate({ ...base, encoding: 'utf-16' })),
    S('encoding-bom-blocked', registrationFormatConversionGate({ ...base, encoding: 'utf-8-bom' })),
    S('line-ending-crlf-blocked', registrationFormatConversionGate({ ...base, lineEnding: 'CRLF' })),
    S('drop-column-blocked', registrationFormatConversionGate({ ...base, dropColumns: ['watermark'] })),
    S('presented-columns-drift', registrationFormatConversionGate({ ...base,
      presentedColumns: ['state', 'pseudonym', 'expectedBucket', 'watermark'] })),
    S('presented-columns-extra-antidup', registrationFormatConversionGate({ ...base,
      presentedColumns: [...LEVEL_COLUMNS.masked, 'antiDupCode'] })),
    S('text-variant-unknown', registrationFormatConversionGate({ ...base, textVariant: 'magic' })),
    S('row-content-field', registrationFormatConversionGate({ ...base, rowContent: 'x' })),
    S('converted-body-field', registrationFormatConversionGate({ ...base, convertedBody: 'x' })),
    S('full-to-masked-seat-blocked', registrationFormatConversionGate({ ...base, level: 'full' })),
    S('full-to-james-blocked', registrationFormatConversionGate({ ...base, audience: 'james', level: 'full' })),
    S('masked-to-commander-blocked', registrationFormatConversionGate({ ...base, audience: 'commander' })),
    S('masked-to-james-blocked', registrationFormatConversionGate({ ...base, audience: 'james' })),
    S('summary-to-seat-blocked', registrationFormatConversionGate({ ...base, level: 'summary' })),
    S('audience-public-blocked', registrationFormatConversionGate({ ...base, audience: 'public' })),
    S('registrar-self-share-blocked', registrationFormatConversionGate({ ...base, audience: REGISTRAR })),
    S('converter-not-registrar', registrationFormatConversionGate({ ...base, seat: 'liudi-s1' })),
    S('level-invalid', registrationFormatConversionGate({ ...base, level: 'raw' })),
    S('salt-value-field', registrationFormatConversionGate({ ...base, saltValue: 'x' })),
    S('mapping-table-field', registrationFormatConversionGate({ ...base, mappingTable: {} })),
    S('k-too-small', registrationFormatConversionGate({ ...base, k: 1 })),
    S('purpose-not-whitelisted', registrationFormatConversionGate({ ...base, reason: 'curiosity' })),
    S('reason-missing', registrationFormatConversionGate({ ...base, reason: undefined })),
    S('no-approval', registrationFormatConversionGate({ ...base,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationFormatConversionGate({ ...base, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationFormatConversionGate({ ...base, approvalConditional: true })),
    S('approval-letter-reuse', registrationFormatConversionGate({ ...base, approvalLetterRef: 'FMTREF-1' })),
    S('persist-blocked', registrationFormatConversionGate({ ...base, persistConverted: true })),
    S('external-send-blocked', registrationFormatConversionGate({ ...base, externalSend: true })),
    S('unknown-slip', registrationFormatConversionGate({ ...base, slips: ['nope'] })),
    S('duplicate-slip', registrationFormatConversionGate({ ...base, slips: [frontier[0], frontier[0]] })),
    S('slips-empty', registrationFormatConversionGate({ ...base, slips: [] })),
    S('summary-with-slips', registrationFormatConversionGate({ ...base, audience: 'james', level: 'summary', slips: frontier })),
    S('purpose-missing', registrationFormatConversionGate({ seat: REGISTRAR, audience: 'james', level: 'summary', formatConversionRef: 'FMTREF-1' })),
    S('format-conversion-ref-missing', registrationFormatConversionGate({ purpose: 'sim', seat: REGISTRAR, audience: 'james', level: 'summary' })),
    S('rate-11', registrationFormatConversionGate({ ...base, ratePerMinute: 11 })),
    S('slipno-field-blocked', registrationFormatConversionGate({ ...base, fields: ['slipNo'] })),
    S('antidup-field-blocked', registrationFormatConversionGate({ ...base, fields: ['antiDupCode'] })),
    S('evidence-field-blocked', registrationFormatConversionGate({ ...base, fields: ['evidence'] })),
    S('presented-error-count-mismatch', registrationFormatConversionGate({ ...base, presentedManifest: tampered, presentedErrorCount: 0 })),
    S('ref-reuse-diff-params', registrationFormatConversionGate({ ...base, targetFormat: 'tsv',
      seenFormatConversionRef: { ref: 'FMTREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationFormatConversionGate({ ...base, claimAck: true })),
    S('converted-claim-blocked', registrationFormatConversionGate({ ...base, claimConverted: true })),
    S('exported-claim-blocked', registrationFormatConversionGate({ ...base, claimExported: true })),
    S('persisted-claim-blocked', registrationFormatConversionGate({ ...base, claimPersisted: true })),
    S('registered-claim-blocked', registrationFormatConversionGate({ ...base, claimRegistered: true })),
    S('deleted-claim-blocked', registrationFormatConversionGate({ ...base, claimDeleted: true })),
    S('closed-claim-blocked', registrationFormatConversionGate({ ...base, claimClosed: true })),
    S('credential-key-blocked', registrationFormatConversionGate({ ...base, credential: 'x' })),
    S('private-key-blocked', registrationFormatConversionGate({ ...base, privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = formatConversionSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-format-conversion-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, formats: FORMATS,
    maxTargetBytes: MAX_TARGET_BYTES, maxExpansion: MAX_EXPANSION,
    levels: LEVELS, audiences: AUDIENCES, maskedSeats: MASKED_SEATS, purposes: PURPOSES,
    levelColumns: LEVEL_COLUMNS, payloadFields: PAYLOAD_FIELDS,
    formatConversionNote: '内存序列化-解析-转换-再解析往返对版，csv/tsv须声明列类型模式，列序钉版，编码utf-8无BOM行尾LF；不落盘不外发不外带行内容，转换齐≠已转换落盘导出',
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    bucketCounts: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, converted: 0, dispatched: 0, counted: 0, closed: false,
      nextBatchUnlocked: 0, threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false,
      inLake: false, supplied: false, charging: false, price: null },
    boundary: { registered: false, converted: false, exported: false, persisted: false, dispatched: false,
      accepted: false, closed: false, cardShown: false, deleted: false, executed: false, ruling: null,
      pending_unique_total: null },
    judgment: 'dispatch-registration-format-conversion-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (p.bucketCounts.low !== 2 || p.bucketCounts.high !== 12) bad.push('bucket-2-12');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.decompressionFingerprint)) bad.push('format-conversion-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const m = sc['masked-json-csv-all-unregistered'];
  if (!m.valid || m.rowCount !== 12 || m.suppressed !== 2 || m.convertNow !== 12) bad.push('masked-12-suppressed2');
  if (!m.manifest || m.manifest.sourceFormat !== 'json' || m.manifest.targetFormat !== 'csv' ||
    m.manifest.columnCount !== 4 || m.manifest.rowCount !== 12) bad.push('masked-manifest');
  if (m.errorCount !== 0) bad.push('masked-no-verify-errors');
  if (m.closed !== false || m.dispatched !== 0 || m.dispatchUnlocked !== 0) bad.push('masked-not-closed-not-unlocked');
  if (m.partialFormatConversion !== false || sc['masked-partial-three'].partialFormatConversion !== true) bad.push('partial-marked');
  if (!m.formatConversionId || !m.formatConversionId.startsWith('FMT-')) bad.push('format-conversion-id-derived');
  for (const n of ['masked-json-jsonl', 'masked-json-tsv', 'masked-jsonl-csv', 'masked-csv-json',
    'masked-csv-tsv', 'masked-tsv-json', 'masked-jsonl-tsv'])
    if (!sc[n].valid || sc[n].convertNow !== 12 || sc[n].errorCount !== 0) bad.push(n + '-roundtrip');
  if (sc['masked-k2'].rowCount !== 14 || sc['masked-k2'].suppressed !== 0) bad.push('k2-all');
  if (sc['masked-k5'].rowCount !== 12 || sc['masked-k5'].suppressed !== 2) bad.push('k5-suppressed2');
  if (sc['masked-all-completed'].rowCount !== 12 || sc['masked-all-completed'].suppressed !== 2) bad.push('completed-12-2');
  if (!sc['masked-all-registered'].valid || sc['masked-all-registered'].rowCount + sc['masked-all-registered'].suppressed !== 14) bad.push('registered-rows-plus-suppressed-14');
  if (sc['masked-frontier-partial'].rowCount !== 0 || sc['masked-frontier-partial'].suppressed !== 2 ||
    !sc['masked-frontier-partial'].valid) bad.push('frontier-empty-rows');
  if (sc['full-commander-json-csv'].rowCount !== 14 || sc['full-commander-json-csv'].convertNow !== 14 ||
    sc['full-commander-json-csv'].manifest.columnCount !== 8) bad.push('full-commander-14');
  const sj = sc['summary-james-json-csv'];
  if (!sj.valid || sj.rowCount !== 0 || sj.convertNow !== 1 || !sj.manifest || sj.manifest.columnCount !== 7) bad.push('james-summary');
  if (!sc['summary-james-registered'].valid || sc['summary-james-registered'].convertNow !== 1) bad.push('james-summary-registered-lt3-string');
  if (!sc['verify-exact'].valid || sc['verify-exact'].errorCount !== 0) bad.push('verify-exact');
  if (sc['verify-tampered-checksum'].errorCount !== 1) bad.push('verify-tampered-1');
  if (sc['verify-tampered-rowcount'].errorCount !== 1) bad.push('verify-tampered-rowcount-1');
  if (sc['verify-tampered-format'].errorCount !== 1) bad.push('verify-tampered-format-1');
  if (sc['verify-extra-field'].errorCount !== 1) bad.push('verify-extra-1');
  for (const n of ['text-truncated-detected', 'text-extra-row-detected', 'text-bom-detected',
    'text-crlf-detected', 'text-column-swap-detected'])
    if (!sc[n].valid || sc[n].errorCount < 1 || sc[n].convertNow !== 0) bad.push(n + '-detected-zero');
  if (!sc['proposal-only'].valid || sc['proposal-only'].convertNow !== 0 || sc['proposal-only'].formatConversionId !== null) bad.push('proposal-not-converted');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].manifest !== null) bad.push('night-queue');
  for (const n of ['same-format-json-blocked', 'same-format-csv-blocked', 'source-format-unknown',
    'target-format-unknown', 'csv-no-schema-blocked', 'tsv-no-schema-blocked', 'encoding-utf16-blocked',
    'encoding-bom-blocked', 'line-ending-crlf-blocked', 'drop-column-blocked', 'presented-columns-drift',
    'presented-columns-extra-antidup', 'text-variant-unknown', 'row-content-field', 'converted-body-field',
    'full-to-masked-seat-blocked', 'full-to-james-blocked', 'masked-to-commander-blocked',
    'masked-to-james-blocked', 'summary-to-seat-blocked', 'audience-public-blocked',
    'registrar-self-share-blocked', 'converter-not-registrar', 'level-invalid',
    'salt-value-field', 'mapping-table-field', 'k-too-small',
    'purpose-not-whitelisted', 'reason-missing', 'no-approval', 'self-approve-blocked',
    'conditional-approval-blocked', 'approval-letter-reuse', 'persist-blocked', 'external-send-blocked',
    'unknown-slip', 'duplicate-slip', 'slips-empty', 'summary-with-slips', 'purpose-missing',
    'format-conversion-ref-missing', 'rate-11', 'slipno-field-blocked', 'antidup-field-blocked', 'evidence-field-blocked',
    'presented-error-count-mismatch', 'ref-reuse-diff-params', 'ack-claim-blocked', 'converted-claim-blocked',
    'exported-claim-blocked', 'persisted-claim-blocked', 'registered-claim-blocked', 'deleted-claim-blocked',
    'closed-claim-blocked', 'credential-key-blocked', 'private-key-blocked'])
    if (sc[n].valid || sc[n].convertNow !== 0) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记格式转换前置包（2026-12-23，未发送）\n\n14单登记格式转换、预期782封（不与台账65混计）、分级承水印full只指挥官/masked只其余五席/James只summary、格式白名单json/jsonl/csv/tsv同格式空转挡、csv/tsv须声明列类型模式、列序钉版、编码utf-8无BOM行尾LF、不碰凭证值、限速${RATE_MAX}提案。真登记0、真转换0、真派发0、完整三锁0/17、登记0/83。转换齐≠已转换≠已导出≠已落盘≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--convert')) { console.error('拒绝：前置包不真转换落盘'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-format-conversion-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-format-conversion-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
