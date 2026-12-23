// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记格式转换 registrationFormatConversionGate 取清单 + 水印 registrationWatermarkGate 取视图行/汇总内存重算目标文本（14单/预期782封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真传输不外发，不碰凭证值，不持有盐值/标记钥不外带行内容/分片本体
// ③输出: 采集派单登记分片传输前置包——14单登记分片传输面（谁提谁批、提议算不算已传输、受众分级承水印full只指挥官/masked只其余五席/James只summary、分片大小白名单64-4096与分片数上限、序号0..n-1钉版非末片须满片末片可短、逐片校验和与总校验和双钉、乱序到达按序号重组、缺片具名不冒充完整、重复片同内容去重异内容冲突挡、损坏/调包/截断/多余片逐名检出、断点续传只报缺片清单不重传全量、逐片ack位图只提案不产生真ack、清单呈递篡改逐名、缺单partialShardTransfer、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；内存切分重组只是前置测算，不证明真通道已传输
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真传输0、真派发0、完整三锁0/17、登记0/83如实标，分片齐≠已传输≠已重组落盘≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatConversionSpecs, registrationFormatConversionGate, convertRows, LEVEL_COLUMNS, FORMATS }
  from './sansuo-receipt-dispatch-registration-format-conversion-precondition-core.mjs';
import { registrationWatermarkGate, LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES, MARK_REF }
  from './sansuo-receipt-dispatch-registration-watermark-precondition-core.mjs';
import { slipSpecs } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export { LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES, FORMATS, LEVEL_COLUMNS };
export const SHARD_BYTES_MIN = 64;
export const SHARD_BYTES_MAX = 4096;
export const SHARD_BYTES_DEFAULT = 256;
export const MAX_SHARDS = 64;
export const MAX_TOTAL_BYTES = 1048576;
export const PAYLOAD_FIELDS = ['sourceFormat', 'targetFormat', 'level', 'audience', 'shardBytes', 'shardCount', 'totalBytes'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-transferred', 'audience-level-inherits-watermark',
  'shard-size-whitelist-count-cap-total-cap',
  'shard-index-pinned-nonlast-full-last-may-short',
  'per-shard-checksum-and-total-checksum-pinned',
  'out-of-order-reassemble-by-index',
  'missing-shard-named-no-partial-complete-claim',
  'duplicate-identical-dedup-conflicting-blocked',
  'corrupt-swap-truncated-extra-shard-detected-named',
  'resume-plan-missing-indices-only-ack-bitmap-proposal',
  'purpose-whitelist-payload-whitelist-batch-rate-idempotent-night-queue-ack-claims',
];
export function shardTransferSpecs() {
  const fc = Object.fromEntries(formatConversionSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      expectedBucket: fc[s.nodeKey].expectedBucket,
      formatConversionFingerprint: fc[s.nodeKey].fingerprint, specFingerprint: s.fingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-shard-transfer' }));
    return base;
  });
}
// ---- 分片直测面：切分/重组（内存，不落盘不外带分片本体） ----
export function splitShards(buf, shardBytes) {
  if (!Buffer.isBuffer(buf)) throw new Error('payload-not-buffer');
  if (!Number.isInteger(shardBytes) || shardBytes < SHARD_BYTES_MIN || shardBytes > SHARD_BYTES_MAX)
    throw new Error('shard-bytes-out-of-range:' + shardBytes);
  if (buf.length > MAX_TOTAL_BYTES) throw new Error('total-too-large:' + buf.length);
  const count = Math.max(1, Math.ceil(buf.length / shardBytes));
  if (count > MAX_SHARDS) throw new Error('too-many-shards:' + count);
  const shards = [];
  for (let i = 0; i < count; i++) {
    const body = buf.subarray(i * shardBytes, Math.min(buf.length, (i + 1) * shardBytes));
    shards.push({ index: i, count, bytes: body.length, checksum: sha(body), body: Buffer.from(body) });
  }
  return shards;
}
export function reassembleShards(shards, totalBytes, totalChecksum, shardBytes) {
  const errors = [];
  if (!Array.isArray(shards) || !shards.length) return { ok: false, errors: ['shards-empty'], missing: [], deduped: 0, buf: null };
  const count = shards[0].count;
  if (!Number.isInteger(count) || count < 1 || count > MAX_SHARDS) errors.push('shard-count-invalid:' + count);
  const byIndex = new Map(); let deduped = 0;
  for (const s of shards) {
    if (!Number.isInteger(s.index) || s.index < 0 || s.index >= count) { errors.push('shard-index-out-of-range:' + s.index); continue; }
    if (s.count !== count) errors.push('shard-count-mismatch:' + s.index);
    if (!Buffer.isBuffer(s.body)) { errors.push('shard-body-not-buffer:' + s.index); continue; }
    if (s.body.length !== s.bytes) errors.push('shard-size-mismatch:' + s.index);
    if (sha(s.body) !== s.checksum) errors.push('shard-checksum-mismatch:' + s.index);
    if (s.index < count - 1 && s.body.length !== shardBytes) errors.push('nonlast-shard-not-full:' + s.index);
    if (s.body.length > shardBytes) errors.push('shard-oversize:' + s.index);
    if (byIndex.has(s.index)) {
      const prev = byIndex.get(s.index);
      if (prev.checksum === s.checksum && prev.body.equals(s.body)) deduped++;
      else errors.push('duplicate-shard-conflict:' + s.index);
      continue;
    }
    byIndex.set(s.index, s);
  }
  const missing = [];
  for (let i = 0; i < count; i++) if (!byIndex.has(i)) missing.push(i);
  if (missing.length) errors.push('missing-shards:' + missing.join(','));
  if (errors.length) return { ok: false, errors, missing, deduped, buf: null };
  const buf = Buffer.concat(Array.from({ length: count }, (_, i) => byIndex.get(i).body));
  if (buf.length !== totalBytes) return { ok: false, errors: ['total-size-mismatch:' + buf.length + '!=' + totalBytes], missing, deduped, buf: null };
  if (sha(buf) !== totalChecksum) return { ok: false, errors: ['total-checksum-mismatch'], missing, deduped, buf: null };
  return { ok: true, errors: [], missing, deduped, buf };
}
export function resumePlan(receivedIndices, count) {
  const got = new Set(receivedIndices);
  const missing = [];
  for (let i = 0; i < count; i++) if (!got.has(i)) missing.push(i);
  return { received: [...got].filter(i => i >= 0 && i < count).length, missing,
    ackBitmap: Array.from({ length: count }, (_, i) => got.has(i) ? '1' : '0').join('') };
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging',
  'keyMaterial', 'privateKey', 'keyValue', 'saltValue', 'saltMaterial', 'mappingTable', 'pseudonymMap',
  'markKey', 'markMaterial', 'watermarkKey', 'plaintext', 'payloadBody', 'rowContent', 'shardBody', 'shardBodies', 'convertedBody'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
export function registrationShardTransferGate(req = {}) {
  const specs = shardTransferSpecs();
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimTransferred || req.claimTransferDone || req.claimReassembled ||
    req.claimPersisted || req.claimDispatched || req.claimSupplied || req.claimAck ||
    req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered || req.claimComplete)
    bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.shardTransferRef) bad.push('shard-transfer-ref-missing');
  const sourceFormat = req.sourceFormat || 'json';
  const targetFormat = req.targetFormat || 'csv';
  const shardBytes = req.shardBytes === undefined ? SHARD_BYTES_DEFAULT : req.shardBytes;
  if (!Number.isInteger(shardBytes) || shardBytes < SHARD_BYTES_MIN || shardBytes > SHARD_BYTES_MAX)
    bad.push('shard-bytes-out-of-range:' + shardBytes);
  if (req.externalSend || req.mutateRecord || req.deleteOriginal || req.persistShards || req.trueTransfer)
    bad.push('shard-transfer-mutation-blocked');
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const variant = req.shardVariant || 'exact';
  if (!['exact', 'reorder', 'missing', 'duplicate-identical', 'duplicate-conflict', 'corrupt',
    'swap', 'truncated-last', 'extra'].includes(variant))
    bad.push('shard-variant-unknown:' + variant);
  const level = req.level || 'masked', audience = req.audience;
  const proposalOnly = !!req.proposalOnly;
  const common = { purpose: req.purpose, seat: req.seat, audience, level, reason: req.reason,
    slips: req.slips, approver: req.approver, approval: req.approval,
    approvalConditional: req.approvalConditional, approvalLetterRef: req.approvalLetterRef,
    proposalOnly, registrations: req.registrations, completed: req.completed,
    ratePerMinute: req.ratePerMinute, k: req.k };
  const upF = registrationFormatConversionGate({ ...common, formatConversionRef: req.shardTransferRef,
    sourceFormat, targetFormat, markRef: req.markRef });
  if (!upF.valid) bad.push('upstream-format-conversion-invalid:' + upF.bad.join(','));
  const upW = registrationWatermarkGate({ ...common, watermarkRef: req.shardTransferRef, markRef: req.markRef || MARK_REF });
  if (!upW.valid) bad.push('upstream-watermark-invalid:' + upW.bad.join(','));
  const selCount = req.slips ? req.slips.length : specs.length;
  const paramHash = sha(JSON.stringify({ seat: req.seat, audience, level, k: upW.k,
    sourceFormat, targetFormat, shardBytes, slips: req.slips || null, reason: req.reason || null }));
  let dup = 0;
  if (req.seenShardTransferRef) {
    if (req.seenShardTransferRef.ref === req.shardTransferRef && req.seenShardTransferRef.paramHash !== paramHash)
      bad.push('shard-transfer-ref-reuse-diff-params');
    else if (req.seenShardTransferRef.ref === req.shardTransferRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  let manifest = null, transferNow = 0, shardTransferId = null, resume = null;
  let verifyErrors = [], errorCount = 0, deduped = 0;
  if (bad.length === 0 && !queued && !proposalOnly) {
    try {
      const columns = LEVEL_COLUMNS[level] || [];
      const rows = level === 'summary' ? [upW.summary] : upW.rows;
      const { targetText } = convertRows(rows, sourceFormat, targetFormat, columns);
      const buf = Buffer.from(targetText, 'utf8');
      if (upF.manifest && (upF.manifest.targetBytes !== buf.length || upF.manifest.targetChecksum !== sha(buf)))
        bad.push('upstream-manifest-mismatch');
      const shards = splitShards(buf, shardBytes);
      manifest = { sourceFormat, targetFormat, level, audience,
        rowCount: level === 'summary' ? 1 : upW.rowCount, suppressed: upW.suppressed,
        totalBytes: buf.length, shardBytes, shardCount: shards.length,
        totalChecksum: sha(buf), shardChecksums: shards.map(s => s.checksum) };
      let presented = shards.map(s => ({ ...s, body: Buffer.from(s.body) }));
      if (variant === 'reorder') presented = [...presented].reverse();
      else if (variant === 'missing') presented = presented.filter(s => s.index !== 1);
      else if (variant === 'duplicate-identical') presented = [...presented, { ...presented[0], body: Buffer.from(presented[0].body) }];
      else if (variant === 'duplicate-conflict') {
        const c = { ...presented[0], body: Buffer.from(presented[0].body) };
        c.body[0] = c.body[0] ^ 0xff; c.checksum = sha(c.body);
        presented = [...presented, c];
      } else if (variant === 'corrupt') presented[0].body[0] = presented[0].body[0] ^ 0xff;
      else if (variant === 'swap' && presented.length > 1) {
        const a = presented[0], b = presented[1];
        [a.body, b.body] = [b.body, a.body]; a.bytes = a.body.length; b.bytes = b.body.length;
      } else if (variant === 'truncated-last') {
        const last = presented[presented.length - 1];
        last.body = last.body.subarray(0, Math.max(1, last.body.length - 4)); last.bytes = last.body.length;
      } else if (variant === 'extra') presented = [...presented,
        { index: shards.length, count: shards.length, bytes: 3, checksum: sha(Buffer.from('xyz')), body: Buffer.from('xyz') }];
      const re = reassembleShards(presented, buf.length, manifest.totalChecksum, shardBytes);
      verifyErrors = re.errors; deduped = re.deduped;
      resume = resumePlan(presented.map(s => s.index), shards.length);
      if (req.presentedManifest !== undefined) {
        if (!req.presentedManifest || typeof req.presentedManifest !== 'object' || Array.isArray(req.presentedManifest))
          verifyErrors.push('presented-manifest-malformed');
        else {
          for (const f of ['sourceFormat', 'targetFormat', 'level', 'audience', 'rowCount', 'suppressed',
            'totalBytes', 'shardBytes', 'shardCount', 'totalChecksum'])
            if (req.presentedManifest[f] !== manifest[f]) verifyErrors.push('presented-manifest-mismatch:' + f);
          if (JSON.stringify(req.presentedManifest.shardChecksums) !== JSON.stringify(manifest.shardChecksums))
            verifyErrors.push('presented-manifest-mismatch:shardChecksums');
          for (const f of Object.keys(req.presentedManifest))
            if (!(f in manifest)) verifyErrors.push('presented-manifest-extra:' + f);
        }
      }
      errorCount = verifyErrors.length;
      transferNow = errorCount === 0 ? manifest.shardCount : 0;
      shardTransferId = 'SHARD-' + sha(req.shardTransferRef + '|' + paramHash);
      if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errorCount)
        bad.push('presented-error-count-mismatch:' + req.presentedErrorCount + '!=' + errorCount);
    } catch (e) {
      bad.push('shard-transfer-failed:' + String(e.message).slice(0, 60));
    }
  }
  const valid = bad.length === 0;
  if (!valid) { manifest = null; transferNow = 0; shardTransferId = null; resume = null; }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, level, audience, k: upW.k,
    sourceFormat, targetFormat, shardBytes, manifest, rowCount: upW.rowCount, suppressed: upW.suppressed,
    partialShardTransfer: level !== 'summary' && selCount > 0 && selCount < specs.length,
    transferNow, shardTransferId, proposalOnly, paramHash, verifyErrors, errorCount, deduped, resume,
    originalsRetained: true, dispatchUnlocked: 0, registeredByShardTransfer: 0,
    transferDone: false, transferred: false, reassembledPersisted: false, persisted: false,
    dispatched: 0, closed: false, nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function regAll(completed) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })),
    completed: completed || [] };
}
export function scenes() {
  const specs = shardTransferSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1', level: 'masked',
    shardTransferRef: 'SHARDREF-1', reason: 'audit-readback',
    sourceFormat: 'json', targetFormat: 'csv', shardBytes: 256,
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-SHARD-1' };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    level: r.level, shardBytes: r.shardBytes, rowCount: r.rowCount, suppressed: r.suppressed,
    manifest: r.manifest, partialShardTransfer: r.partialShardTransfer, transferNow: r.transferNow,
    shardTransferId: r.shardTransferId, verifyErrors: r.verifyErrors, errorCount: r.errorCount,
    deduped: r.deduped, resume: r.resume,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationShardTransferGate({ ...base });
  const exact = { ...first.manifest };
  const tampered = { ...exact, totalChecksum: '000000000000' };
  return [
    S('masked-exact-all-unregistered', first),
    S('masked-shard128', registrationShardTransferGate({ ...base, shardBytes: 128 })),
    S('masked-shard512', registrationShardTransferGate({ ...base, shardBytes: 512 })),
    S('masked-shard64-min', registrationShardTransferGate({ ...base, shardBytes: 64 })),
    S('masked-shard4096-max', registrationShardTransferGate({ ...base, shardBytes: 4096 })),
    S('masked-json-jsonl', registrationShardTransferGate({ ...base, targetFormat: 'jsonl' })),
    S('masked-csv-json', registrationShardTransferGate({ ...base, sourceFormat: 'csv', targetFormat: 'json' })),
    S('masked-all-registered', registrationShardTransferGate({ ...base, ...regAll() })),
    S('masked-all-completed', registrationShardTransferGate({ ...base, ...regAll(specs.map(s => s.nodeKey)) })),
    S('masked-frontier-partial', registrationShardTransferGate({ ...base, slips: frontier })),
    S('masked-partial-three', registrationShardTransferGate({ ...base, slips: specs.slice(0, 3).map(s => s.nodeKey) })),
    S('masked-k2', registrationShardTransferGate({ ...base, k: 2 })),
    S('masked-k5', registrationShardTransferGate({ ...base, k: 5 })),
    S('masked-audience-s6', registrationShardTransferGate({ ...base, audience: 'liudi-s6' })),
    S('masked-handover-purpose', registrationShardTransferGate({ ...base, reason: 'seat-handover' })),
    S('full-commander', registrationShardTransferGate({ ...base, audience: 'commander', level: 'full' })),
    S('full-commander-shard128', registrationShardTransferGate({ ...base, audience: 'commander', level: 'full', shardBytes: 128 })),
    S('summary-james', registrationShardTransferGate({ ...base, audience: 'james', level: 'summary' })),
    S('summary-james-registered', registrationShardTransferGate({ ...base, audience: 'james', level: 'summary', ...regAll() })),
    S('summary-commander', registrationShardTransferGate({ ...base, audience: 'commander', level: 'summary' })),
    S('field-subset', registrationShardTransferGate({ ...base, fields: ['shardBytes', 'shardCount'] })),
    S('proposal-only', registrationShardTransferGate({ purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1',
      level: 'masked', shardTransferRef: 'SHARDREF-1', reason: 'audit-readback', proposalOnly: true })),
    S('verify-exact', registrationShardTransferGate({ ...base, presentedManifest: exact, presentedErrorCount: 0 })),
    S('verify-tampered-total-checksum', registrationShardTransferGate({ ...base, presentedManifest: tampered, presentedErrorCount: 1 })),
    S('verify-tampered-shard-count', registrationShardTransferGate({ ...base, presentedManifest: { ...exact, shardCount: exact.shardCount + 1 }, presentedErrorCount: 1 })),
    S('verify-tampered-shard-checksums', registrationShardTransferGate({ ...base,
      presentedManifest: { ...exact, shardChecksums: exact.shardChecksums.map(() => '000000000000') }, presentedErrorCount: 1 })),
    S('verify-extra-field', registrationShardTransferGate({ ...base, presentedManifest: { ...exact, extra: 1 }, presentedErrorCount: 1 })),
    S('variant-reorder-ok', registrationShardTransferGate({ ...base, shardVariant: 'reorder', presentedErrorCount: 0 })),
    S('variant-missing-detected', registrationShardTransferGate({ ...base, shardVariant: 'missing', presentedErrorCount: 1 })),
    S('variant-duplicate-identical-dedup', registrationShardTransferGate({ ...base, shardVariant: 'duplicate-identical', presentedErrorCount: 0 })),
    S('variant-duplicate-conflict-detected', registrationShardTransferGate({ ...base, shardVariant: 'duplicate-conflict', presentedErrorCount: 1 })),
    S('variant-corrupt-detected', registrationShardTransferGate({ ...base, shardVariant: 'corrupt', presentedErrorCount: 1 })),
    S('variant-swap-detected', registrationShardTransferGate({ ...base, shardVariant: 'swap', presentedErrorCount: 2 })),
    S('variant-truncated-last-detected', registrationShardTransferGate({ ...base, shardVariant: 'truncated-last', presentedErrorCount: 1 })),
    S('variant-extra-detected', registrationShardTransferGate({ ...base, shardVariant: 'extra', presentedErrorCount: 1 })),
    S('repeat-idempotent', registrationShardTransferGate({ ...base,
      seenShardTransferRef: { ref: 'SHARDREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationShardTransferGate({ ...base, night: true })),
    S('offline-queue', registrationShardTransferGate({ ...base, offline: true })),
    S('shard-bytes-too-small', registrationShardTransferGate({ ...base, shardBytes: 63 })),
    S('shard-bytes-too-large', registrationShardTransferGate({ ...base, shardBytes: 4097 })),
    S('shard-bytes-zero', registrationShardTransferGate({ ...base, shardBytes: 0 })),
    S('shard-bytes-fraction', registrationShardTransferGate({ ...base, shardBytes: 128.5 })),
    S('shard-variant-unknown', registrationShardTransferGate({ ...base, shardVariant: 'magic' })),
    S('same-format-blocked', registrationShardTransferGate({ ...base, targetFormat: 'json' })),
    S('target-format-unknown', registrationShardTransferGate({ ...base, targetFormat: 'yaml' })),
    S('shard-body-field', registrationShardTransferGate({ ...base, shardBody: 'x' })),
    S('row-content-field', registrationShardTransferGate({ ...base, rowContent: 'x' })),
    S('full-to-masked-seat-blocked', registrationShardTransferGate({ ...base, level: 'full' })),
    S('full-to-james-blocked', registrationShardTransferGate({ ...base, audience: 'james', level: 'full' })),
    S('masked-to-commander-blocked', registrationShardTransferGate({ ...base, audience: 'commander' })),
    S('masked-to-james-blocked', registrationShardTransferGate({ ...base, audience: 'james' })),
    S('summary-to-seat-blocked', registrationShardTransferGate({ ...base, level: 'summary' })),
    S('audience-public-blocked', registrationShardTransferGate({ ...base, audience: 'public' })),
    S('registrar-self-share-blocked', registrationShardTransferGate({ ...base, audience: REGISTRAR })),
    S('transfer-seat-not-registrar', registrationShardTransferGate({ ...base, seat: 'liudi-s1' })),
    S('level-invalid', registrationShardTransferGate({ ...base, level: 'raw' })),
    S('salt-value-field', registrationShardTransferGate({ ...base, saltValue: 'x' })),
    S('mapping-table-field', registrationShardTransferGate({ ...base, mappingTable: {} })),
    S('k-too-small', registrationShardTransferGate({ ...base, k: 1 })),
    S('purpose-not-whitelisted', registrationShardTransferGate({ ...base, reason: 'curiosity' })),
    S('reason-missing', registrationShardTransferGate({ ...base, reason: undefined })),
    S('no-approval', registrationShardTransferGate({ ...base,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationShardTransferGate({ ...base, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationShardTransferGate({ ...base, approvalConditional: true })),
    S('approval-letter-reuse', registrationShardTransferGate({ ...base, approvalLetterRef: 'SHARDREF-1' })),
    S('persist-blocked', registrationShardTransferGate({ ...base, persistShards: true })),
    S('external-send-blocked', registrationShardTransferGate({ ...base, externalSend: true })),
    S('true-transfer-blocked', registrationShardTransferGate({ ...base, trueTransfer: true })),
    S('unknown-slip', registrationShardTransferGate({ ...base, slips: ['nope'] })),
    S('duplicate-slip', registrationShardTransferGate({ ...base, slips: [frontier[0], frontier[0]] })),
    S('slips-empty', registrationShardTransferGate({ ...base, slips: [] })),
    S('summary-with-slips', registrationShardTransferGate({ ...base, audience: 'james', level: 'summary', slips: frontier })),
    S('purpose-missing', registrationShardTransferGate({ seat: REGISTRAR, audience: 'james', level: 'summary', shardTransferRef: 'SHARDREF-1' })),
    S('shard-transfer-ref-missing', registrationShardTransferGate({ purpose: 'sim', seat: REGISTRAR, audience: 'james', level: 'summary' })),
    S('rate-11', registrationShardTransferGate({ ...base, ratePerMinute: 11 })),
    S('slipno-field-blocked', registrationShardTransferGate({ ...base, fields: ['slipNo'] })),
    S('antidup-field-blocked', registrationShardTransferGate({ ...base, fields: ['antiDupCode'] })),
    S('evidence-field-blocked', registrationShardTransferGate({ ...base, fields: ['evidence'] })),
    S('presented-error-count-mismatch', registrationShardTransferGate({ ...base, presentedManifest: tampered, presentedErrorCount: 0 })),
    S('ref-reuse-diff-params', registrationShardTransferGate({ ...base, shardBytes: 128,
      seenShardTransferRef: { ref: 'SHARDREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationShardTransferGate({ ...base, claimAck: true })),
    S('transferred-claim-blocked', registrationShardTransferGate({ ...base, claimTransferred: true })),
    S('complete-claim-blocked', registrationShardTransferGate({ ...base, claimComplete: true })),
    S('persisted-claim-blocked', registrationShardTransferGate({ ...base, claimPersisted: true })),
    S('registered-claim-blocked', registrationShardTransferGate({ ...base, claimRegistered: true })),
    S('deleted-claim-blocked', registrationShardTransferGate({ ...base, claimDeleted: true })),
    S('closed-claim-blocked', registrationShardTransferGate({ ...base, claimClosed: true })),
    S('credential-key-blocked', registrationShardTransferGate({ ...base, credential: 'x' })),
    S('private-key-blocked', registrationShardTransferGate({ ...base, privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = shardTransferSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-shard-transfer-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX,
    shardBytesMin: SHARD_BYTES_MIN, shardBytesMax: SHARD_BYTES_MAX, shardBytesDefault: SHARD_BYTES_DEFAULT,
    maxShards: MAX_SHARDS, maxTotalBytes: MAX_TOTAL_BYTES,
    levels: LEVELS, audiences: AUDIENCES, maskedSeats: MASKED_SEATS, purposes: PURPOSES,
    payloadFields: PAYLOAD_FIELDS,
    shardTransferNote: '内存切分-逐片校验-按序号重组-总校验对版，乱序可重组、缺片具名不冒充完整、重复同内容去重异内容冲突挡、续传只报缺片；不落盘不外发不外带分片本体，分片齐≠已传输',
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    bucketCounts: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, transferred: 0, dispatched: 0, counted: 0, closed: false,
      nextBatchUnlocked: 0, threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false,
      inLake: false, supplied: false, charging: false, price: null },
    boundary: { registered: false, transferred: false, reassembledPersisted: false, persisted: false, dispatched: false,
      accepted: false, closed: false, cardShown: false, deleted: false, executed: false, ruling: null,
      pending_unique_total: null },
    judgment: 'dispatch-registration-shard-transfer-precondition-awaiting-completions',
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
  if (p.specs.some(s => s.fingerprint === s.formatConversionFingerprint)) bad.push('shard-transfer-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const m = sc['masked-exact-all-unregistered'];
  if (!m.valid || m.rowCount !== 12 || m.suppressed !== 2) bad.push('masked-12-suppressed2');
  if (!m.manifest || m.manifest.shardBytes !== 256 || m.transferNow !== m.manifest.shardCount ||
    m.manifest.shardChecksums.length !== m.manifest.shardCount) bad.push('masked-manifest');
  if (m.errorCount !== 0) bad.push('masked-no-verify-errors');
  if (m.closed !== false || m.dispatched !== 0 || m.dispatchUnlocked !== 0) bad.push('masked-not-closed-not-unlocked');
  if (m.partialShardTransfer !== false || sc['masked-partial-three'].partialShardTransfer !== true) bad.push('partial-marked');
  if (!m.shardTransferId || !m.shardTransferId.startsWith('SHARD-')) bad.push('shard-transfer-id-derived');
  if (!m.resume || m.resume.missing.length !== 0 || !/^1+$/.test(m.resume.ackBitmap)) bad.push('resume-complete-bitmap');
  for (const n of ['masked-shard128', 'masked-shard512', 'masked-shard64-min', 'masked-shard4096-max',
    'masked-json-jsonl', 'masked-csv-json'])
    if (!sc[n].valid || sc[n].errorCount !== 0 || sc[n].transferNow !== sc[n].manifest.shardCount) bad.push(n + '-roundtrip');
  if (sc['masked-shard4096-max'].manifest.shardCount !== 1) bad.push('shard4096-single');
  if (!(sc['masked-shard64-min'].manifest.shardCount > sc['masked-shard128'].manifest.shardCount)) bad.push('smaller-shard-more-count');
  if (sc['masked-k2'].rowCount !== 14 || sc['masked-k2'].suppressed !== 0) bad.push('k2-all');
  if (sc['masked-k5'].rowCount !== 12 || sc['masked-k5'].suppressed !== 2) bad.push('k5-suppressed2');
  if (sc['masked-all-completed'].rowCount !== 12 || sc['masked-all-completed'].suppressed !== 2) bad.push('completed-12-2');
  if (!sc['masked-all-registered'].valid || sc['masked-all-registered'].rowCount + sc['masked-all-registered'].suppressed !== 14) bad.push('registered-rows-plus-suppressed-14');
  if (sc['masked-frontier-partial'].rowCount !== 0 || sc['masked-frontier-partial'].suppressed !== 2 ||
    !sc['masked-frontier-partial'].valid) bad.push('frontier-empty-rows');
  if (sc['full-commander'].rowCount !== 14 || sc['full-commander'].transferNow !== sc['full-commander'].manifest.shardCount) bad.push('full-commander-14');
  const sj = sc['summary-james'];
  if (!sj.valid || sj.rowCount !== 0 || !sj.manifest || sj.transferNow !== sj.manifest.shardCount) bad.push('james-summary');
  if (!sc['summary-james-registered'].valid) bad.push('james-summary-registered');
  if (!sc['verify-exact'].valid || sc['verify-exact'].errorCount !== 0) bad.push('verify-exact');
  for (const n of ['verify-tampered-total-checksum', 'verify-tampered-shard-count',
    'verify-tampered-shard-checksums', 'verify-extra-field'])
    if (sc[n].errorCount !== 1 || sc[n].transferNow !== 0) bad.push(n + '-1-zero');
  if (!sc['variant-reorder-ok'].valid || sc['variant-reorder-ok'].errorCount !== 0 ||
    sc['variant-reorder-ok'].transferNow !== sc['variant-reorder-ok'].manifest.shardCount) bad.push('reorder-ok');
  if (!sc['variant-duplicate-identical-dedup'].valid || sc['variant-duplicate-identical-dedup'].deduped !== 1 ||
    sc['variant-duplicate-identical-dedup'].errorCount !== 0) bad.push('duplicate-identical-dedup1');
  for (const n of ['variant-missing-detected', 'variant-duplicate-conflict-detected', 'variant-corrupt-detected',
    'variant-swap-detected', 'variant-truncated-last-detected', 'variant-extra-detected'])
    if (!sc[n].valid || sc[n].errorCount < 1 || sc[n].transferNow !== 0) bad.push(n + '-zero');
  if (JSON.stringify(sc['variant-missing-detected'].resume.missing) !== '[1]') bad.push('missing-resume-index1');
  if (!sc['proposal-only'].valid || sc['proposal-only'].transferNow !== 0 || sc['proposal-only'].shardTransferId !== null) bad.push('proposal-not-transferred');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].manifest !== null) bad.push('night-queue');
  for (const n of ['shard-bytes-too-small', 'shard-bytes-too-large', 'shard-bytes-zero', 'shard-bytes-fraction',
    'shard-variant-unknown', 'same-format-blocked', 'target-format-unknown', 'shard-body-field', 'row-content-field',
    'full-to-masked-seat-blocked', 'full-to-james-blocked', 'masked-to-commander-blocked',
    'masked-to-james-blocked', 'summary-to-seat-blocked', 'audience-public-blocked',
    'registrar-self-share-blocked', 'transfer-seat-not-registrar', 'level-invalid',
    'salt-value-field', 'mapping-table-field', 'k-too-small',
    'purpose-not-whitelisted', 'reason-missing', 'no-approval', 'self-approve-blocked',
    'conditional-approval-blocked', 'approval-letter-reuse', 'persist-blocked', 'external-send-blocked',
    'true-transfer-blocked', 'unknown-slip', 'duplicate-slip', 'slips-empty', 'summary-with-slips',
    'purpose-missing', 'shard-transfer-ref-missing', 'rate-11', 'slipno-field-blocked',
    'antidup-field-blocked', 'evidence-field-blocked', 'presented-error-count-mismatch',
    'ref-reuse-diff-params', 'ack-claim-blocked', 'transferred-claim-blocked', 'complete-claim-blocked',
    'persisted-claim-blocked', 'registered-claim-blocked', 'deleted-claim-blocked',
    'closed-claim-blocked', 'credential-key-blocked', 'private-key-blocked'])
    if (sc[n].valid || sc[n].transferNow !== 0) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记分片传输前置包（2026-12-23，未发送）\n\n14单登记分片传输、预期782封（不与台账65混计）、分级承水印full只指挥官/masked只其余五席/James只summary、分片大小64-4096默认256、逐片+总校验双钉、乱序按序号重组、缺片具名不冒充完整、重复同内容去重异内容冲突挡、续传只报缺片、不碰凭证值、限速${RATE_MAX}提案。真登记0、真传输0、真派发0、完整三锁0/17、登记0/83。分片齐≠已传输≠已重组落盘≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--transfer')) { console.error('拒绝：前置包不真传输'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-shard-transfer-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-shard-transfer-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
