// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记压缩 registrationCompressionGate 取清单 + 水印 registrationWatermarkGate 重建载荷 + compressionSpecs 指纹基底（14单/预期782封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真解压落盘不外发，不碰凭证值，不持有盐值/字典材料不外带明文
// ③输出: 采集派单登记解压前置包——14单登记解压面（谁提谁批、提议算不算已解压、受众分级承水印full只指挥官/masked只其余五席/James只summary、算法须与压缩清单对版且白名单、字典只记dictRef名、压缩体大小校验和先验清单后才解、尾随垃圾/调包/截断/损坏逐名挡、输出上限封顶防解压炸弹、解压后大小校验和与原文对版、缺单partialDecompression、呈递清单篡改逐名、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；内存解压只是前置测算，不证明真通道已解压落盘恢复
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真解压0、真派发0、完整三锁0/17、登记0/83如实标，解压齐≠已解压≠已恢复≠已落盘≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync, brotliCompressSync, brotliDecompressSync, zstdCompressSync, zstdDecompressSync, constants } from 'node:zlib';
import { registrationCompressionGate, compressionSpecs, ALGORITHMS, MAX_RATIO, MAX_OUTPUT }
  from './sansuo-receipt-dispatch-registration-compression-precondition-core.mjs';
import { registrationWatermarkGate, LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES, MARK_REF }
  from './sansuo-receipt-dispatch-registration-watermark-precondition-core.mjs';
import { slipSpecs } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export { ALGORITHMS, MAX_RATIO, MAX_OUTPUT, LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES };
export const MIN_OUTPUT_CAP = 256;
export const PAYLOAD_FIELDS = ['algorithm', 'level', 'audience', 'rowCount', 'suppressed', 'compressedBytes', 'decompressedBytes'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-decompressed', 'audience-level-inherits-watermark',
  'algorithm-matches-manifest-whitelist-no-none-no-weak',
  'dictref-name-only-no-dictionary-material',
  'body-size-checksum-verified-against-manifest-before-decompress',
  'trailing-garbage-swap-truncated-corrupt-named-blocked',
  'output-cap-streaming-bomb-guard-expansion-ratio-cap',
  'decompressed-size-checksum-matches-original',
  'presented-manifest-verify-tamper-named', 'partial-decompression-marked',
  'purpose-whitelist-payload-whitelist-batch-rate-idempotent-night-queue-ack-claims',
];
export function decompressionSpecs() {
  const cp = Object.fromEntries(compressionSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      expectedBucket: cp[s.nodeKey].expectedBucket,
      compressionFingerprint: cp[s.nodeKey].fingerprint, specFingerprint: s.fingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-decompression' }));
    return base;
  });
}
function compressBuf(buf, algorithm) {
  if (algorithm === 'gzip-6') return gzipSync(buf, { level: 6 });
  if (algorithm === 'brotli-11') return brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } });
  if (algorithm === 'zstd-3') return zstdCompressSync(buf, { params: { [constants.ZSTD_c_compressionLevel]: 3 } });
  throw new Error('algorithm-not-whitelisted:' + algorithm);
}
export function decompressBody(body, algorithm, maxOutputLength) {
  const opts = { maxOutputLength };
  if (algorithm === 'gzip-6') return gunzipSync(body, opts);
  if (algorithm === 'brotli-11') return brotliDecompressSync(body, opts);
  if (algorithm === 'zstd-3') return zstdDecompressSync(body, opts);
  throw new Error('algorithm-not-whitelisted:' + algorithm);
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging',
  'keyMaterial', 'privateKey', 'keyValue', 'saltValue', 'saltMaterial', 'mappingTable', 'pseudonymMap',
  'markKey', 'markMaterial', 'watermarkKey', 'dictionary', 'dictionaryMaterial', 'dictMaterial', 'plaintext', 'payloadBody', 'compressedBody'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
export function registrationDecompressionGate(req = {}) {
  const specs = decompressionSpecs();
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimDecompressed || req.claimDecompressionDone || req.claimRecovered ||
    req.claimPersisted || req.claimExported || req.claimDispatched || req.claimSupplied || req.claimAck ||
    req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered || req.claimCompressed)
    bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.decompressionRef) bad.push('decompression-ref-missing');
  const algorithm = req.algorithm || 'gzip-6';
  if (!ALGORITHMS.includes(algorithm)) bad.push('algorithm-not-whitelisted:' + algorithm);
  if (req.dictRef !== undefined && req.dictRef !== 'dictref:liudi-s3-reg-compress-v1')
    bad.push('dictref-mismatch:' + req.dictRef);
  if (req.externalSend || req.mutateRecord || req.deleteOriginal || req.persistDecompressed)
    bad.push('decompression-mutation-blocked');
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const maxOutput = req.maxOutputBytes === undefined ? MAX_OUTPUT : req.maxOutputBytes;
  if (!Number.isInteger(maxOutput) || maxOutput < MIN_OUTPUT_CAP || maxOutput > MAX_OUTPUT)
    bad.push('output-cap-out-of-range:' + maxOutput);
  const bodyVariant = req.bodyVariant || 'exact';
  if (!['exact','truncated','corrupt','trailing','swapped'].includes(bodyVariant))
    bad.push('body-variant-unknown:' + bodyVariant);
  const level = req.level || 'masked', audience = req.audience;
  const proposalOnly = !!req.proposalOnly;
  const common = { purpose: req.purpose, seat: req.seat, audience, level, reason: req.reason,
    slips: req.slips, approver: req.approver, approval: req.approval,
    approvalConditional: req.approvalConditional, approvalLetterRef: req.approvalLetterRef,
    proposalOnly, registrations: req.registrations, completed: req.completed,
    ratePerMinute: req.ratePerMinute, k: req.k };
  const upC = registrationCompressionGate({ ...common, compressionRef: req.decompressionRef, algorithm, dictRef: req.dictRef });
  if (!upC.valid) bad.push('upstream-compression-invalid:' + upC.bad.join(','));
  const upW = registrationWatermarkGate({ ...common, watermarkRef: req.decompressionRef, markRef: req.markRef || MARK_REF });
  if (!upW.valid) bad.push('upstream-watermark-invalid:' + upW.bad.join(','));
  const selCount = req.slips ? req.slips.length : specs.length;
  const paramHash = sha(JSON.stringify({ seat: req.seat, audience, level, k: upW.k, algorithm,
    slips: req.slips || null, reason: req.reason || null, maxOutput }));
  let dup = 0;
  if (req.seenDecompressionRef) {
    if (req.seenDecompressionRef.ref === req.decompressionRef && req.seenDecompressionRef.paramHash !== paramHash)
      bad.push('decompression-ref-reuse-diff-params');
    else if (req.seenDecompressionRef.ref === req.decompressionRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  let manifest = null, decompressNow = 0, decompressionId = null;
  let verifyErrors = [], errorCount = 0;
  if (bad.length === 0 && !queued && !proposalOnly) {
    const src = upC.manifest;
    if (algorithm !== src.algorithm) bad.push('algorithm-manifest-mismatch');
    if (src.originalBytes > maxOutput) bad.push('output-cap-below-payload:' + maxOutput + '<' + src.originalBytes);
    if (src.compressedBytes > 0 && src.originalBytes / src.compressedBytes > MAX_RATIO) bad.push('expansion-ratio-exceeded');
    if (bad.length === 0) {
      const payload = level === 'summary' ? JSON.stringify(upW.summary) : JSON.stringify(upW.rows);
      const buf = Buffer.from(payload, 'utf8');
      let body = compressBuf(buf, algorithm);
      // 先验清单：压缩体大小+校验和对版才解（尾随垃圾解压器可能静默放行，故先验为硬闸）
      if (bodyVariant === 'truncated') body = body.subarray(0, Math.max(1, body.length - 8));
      else if (bodyVariant === 'corrupt') { body = Buffer.from(body); body[Math.floor(body.length / 2)] ^= 0xff; }
      else if (bodyVariant === 'trailing') body = Buffer.concat([body, Buffer.from('GARBAGE')]);
      else if (bodyVariant === 'swapped') body = compressBuf(Buffer.from('{"swapped":true}'), algorithm);
      if (body.length !== src.compressedBytes) verifyErrors.push('body-size-mismatch:' + body.length + '!=' + src.compressedBytes);
      if (sha(body) !== src.compressedChecksum) verifyErrors.push('body-checksum-mismatch');
      let out = null;
      if (verifyErrors.length === 0) {
        try { out = decompressBody(body, algorithm, maxOutput); }
        catch (e) { verifyErrors.push('decompress-failed:' + String(e.code || e.message).slice(0, 40)); }
      }
      if (out) {
        if (out.length !== src.originalBytes) verifyErrors.push('decompressed-size-mismatch');
        if (sha(out) !== src.checksum) verifyErrors.push('decompressed-checksum-mismatch');
      }
      errorCount = verifyErrors.length;
      manifest = { algorithm, level, audience, rowCount: src.rowCount, suppressed: src.suppressed,
        compressedBytes: src.compressedBytes, decompressedBytes: out ? out.length : 0,
        originalBytes: src.originalBytes, checksum: src.checksum,
        compressedChecksum: src.compressedChecksum, dictRef: req.dictRef || null, maxOutputBytes: maxOutput };
      decompressNow = errorCount === 0 ? (level === 'summary' ? 1 : src.rowCount) : 0;
      decompressionId = 'DCMP-' + sha(req.decompressionRef + '|' + paramHash);
      if (req.presentedManifest !== undefined) {
        const before = verifyErrors.length;
        if (!req.presentedManifest || typeof req.presentedManifest !== 'object' || Array.isArray(req.presentedManifest))
          verifyErrors.push('presented-manifest-malformed');
        else {
          for (const f of ['algorithm','level','audience','rowCount','suppressed','compressedBytes','originalBytes','checksum','compressedChecksum'])
            if (req.presentedManifest[f] !== manifest[f]) verifyErrors.push('presented-manifest-mismatch:' + f);
          for (const f of Object.keys(req.presentedManifest))
            if (!(f in manifest)) verifyErrors.push('presented-manifest-extra:' + f);
        }
        errorCount = verifyErrors.length;
        if (verifyErrors.length > before) decompressNow = 0;
        if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errorCount)
          bad.push('presented-error-count-mismatch:' + req.presentedErrorCount + '!=' + errorCount);
      } else if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errorCount) {
        bad.push('presented-error-count-mismatch:' + req.presentedErrorCount + '!=' + errorCount);
      }
    }
  }
  const valid = bad.length === 0;
  if (!valid) { manifest = null; decompressNow = 0; decompressionId = null; }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, level, audience, k: upW.k, algorithm,
    manifest, rowCount: upW.rowCount, suppressed: upW.suppressed,
    partialDecompression: level !== 'summary' && selCount > 0 && selCount < specs.length,
    decompressNow, decompressionId, proposalOnly, paramHash, verifyErrors, errorCount,
    originalsRetained: true, dispatchUnlocked: 0, registeredByDecompression: 0,
    decompressionDone: false, decompressed: false, recovered: false, persisted: false,
    dispatched: 0, closed: false, nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function regAll(completed) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })),
    completed: completed || [] };
}
export function scenes() {
  const specs = decompressionSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1', level: 'masked',
    decompressionRef: 'DCMPREF-1', reason: 'audit-readback', algorithm: 'gzip-6',
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-DCMP-1' };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    level: r.level, algorithm: r.algorithm, rowCount: r.rowCount, suppressed: r.suppressed,
    manifest: r.manifest, partialDecompression: r.partialDecompression,
    decompressNow: r.decompressNow, decompressionId: r.decompressionId,
    verifyErrors: r.verifyErrors, errorCount: r.errorCount,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationDecompressionGate({ ...base });
  const exact = { ...first.manifest };
  const tampered = { ...exact, checksum: '000000000000' };
  return [
    S('masked-gzip-all-unregistered', first),
    S('masked-brotli', registrationDecompressionGate({ ...base, algorithm: 'brotli-11' })),
    S('masked-zstd', registrationDecompressionGate({ ...base, algorithm: 'zstd-3' })),
    S('masked-all-registered', registrationDecompressionGate({ ...base, ...regAll() })),
    S('masked-all-completed', registrationDecompressionGate({ ...base, ...regAll(specs.map(s => s.nodeKey)) })),
    S('masked-frontier-partial', registrationDecompressionGate({ ...base, slips: frontier })),
    S('masked-partial-three', registrationDecompressionGate({ ...base, slips: specs.slice(0, 3).map(s => s.nodeKey) })),
    S('masked-k2', registrationDecompressionGate({ ...base, k: 2 })),
    S('masked-k5', registrationDecompressionGate({ ...base, k: 5 })),
    S('masked-audience-s6', registrationDecompressionGate({ ...base, audience: 'liudi-s6' })),
    S('masked-handover-purpose', registrationDecompressionGate({ ...base, reason: 'seat-handover' })),
    S('full-commander', registrationDecompressionGate({ ...base, audience: 'commander', level: 'full' })),
    S('summary-james', registrationDecompressionGate({ ...base, audience: 'james', level: 'summary' })),
    S('summary-james-registered', registrationDecompressionGate({ ...base, audience: 'james', level: 'summary', ...regAll() })),
    S('summary-commander', registrationDecompressionGate({ ...base, audience: 'commander', level: 'summary' })),
    S('field-subset', registrationDecompressionGate({ ...base, fields: ['algorithm', 'decompressedBytes'] })),
    S('dictref-named', registrationDecompressionGate({ ...base, dictRef: 'dictref:liudi-s3-reg-compress-v1' })),
    S('output-cap-exact', registrationDecompressionGate({ ...base, maxOutputBytes: exact.originalBytes })),
    S('proposal-only', registrationDecompressionGate({ purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1',
      level: 'masked', decompressionRef: 'DCMPREF-1', reason: 'audit-readback', proposalOnly: true })),
    S('verify-exact', registrationDecompressionGate({ ...base, presentedManifest: exact, presentedErrorCount: 0 })),
    S('verify-tampered-checksum', registrationDecompressionGate({ ...base, presentedManifest: tampered, presentedErrorCount: 1 })),
    S('verify-tampered-size', registrationDecompressionGate({ ...base, presentedManifest: { ...exact, compressedBytes: exact.compressedBytes + 1 }, presentedErrorCount: 1 })),
    S('verify-extra-field', registrationDecompressionGate({ ...base, presentedManifest: { ...exact, extra: 1 }, presentedErrorCount: 1 })),
    S('body-truncated-detected', registrationDecompressionGate({ ...base, bodyVariant: 'truncated', presentedErrorCount: 2 })),
    S('body-corrupt-detected', registrationDecompressionGate({ ...base, bodyVariant: 'corrupt', presentedErrorCount: 1 })),
    S('body-trailing-detected', registrationDecompressionGate({ ...base, bodyVariant: 'trailing', presentedErrorCount: 2 })),
    S('body-trailing-brotli-detected', registrationDecompressionGate({ ...base, algorithm: 'brotli-11', bodyVariant: 'trailing', presentedErrorCount: 2 })),
    S('body-trailing-zstd-detected', registrationDecompressionGate({ ...base, algorithm: 'zstd-3', bodyVariant: 'trailing', presentedErrorCount: 2 })),
    S('body-swapped-detected', registrationDecompressionGate({ ...base, bodyVariant: 'swapped', presentedErrorCount: 2 })),
    S('repeat-idempotent', registrationDecompressionGate({ ...base,
      seenDecompressionRef: { ref: 'DCMPREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationDecompressionGate({ ...base, night: true })),
    S('offline-queue', registrationDecompressionGate({ ...base, offline: true })),
    S('algorithm-none-blocked', registrationDecompressionGate({ ...base, algorithm: 'none' })),
    S('algorithm-weak-blocked', registrationDecompressionGate({ ...base, algorithm: 'gzip-1' })),
    S('algorithm-unknown-blocked', registrationDecompressionGate({ ...base, algorithm: 'zip' })),
    S('dictref-mismatch', registrationDecompressionGate({ ...base, dictRef: 'dictref:other-v1' })),
    S('dictionary-material-field', registrationDecompressionGate({ ...base, dictionaryMaterial: 'x' })),
    S('plaintext-field', registrationDecompressionGate({ ...base, plaintext: 'x' })),
    S('compressed-body-field', registrationDecompressionGate({ ...base, compressedBody: 'x' })),
    S('output-cap-below-payload-blocked', registrationDecompressionGate({ ...base, maxOutputBytes: 256 })),
    S('output-cap-too-small-blocked', registrationDecompressionGate({ ...base, maxOutputBytes: 100 })),
    S('output-cap-too-large-blocked', registrationDecompressionGate({ ...base, maxOutputBytes: 2097152 })),
    S('body-variant-unknown', registrationDecompressionGate({ ...base, bodyVariant: 'magic' })),
    S('full-to-masked-seat-blocked', registrationDecompressionGate({ ...base, level: 'full' })),
    S('full-to-james-blocked', registrationDecompressionGate({ ...base, audience: 'james', level: 'full' })),
    S('masked-to-commander-blocked', registrationDecompressionGate({ ...base, audience: 'commander', level: 'masked' })),
    S('masked-to-james-blocked', registrationDecompressionGate({ ...base, audience: 'james', level: 'masked' })),
    S('summary-to-seat-blocked', registrationDecompressionGate({ ...base, level: 'summary' })),
    S('audience-public-blocked', registrationDecompressionGate({ ...base, audience: 'public' })),
    S('registrar-self-share-blocked', registrationDecompressionGate({ ...base, audience: REGISTRAR })),
    S('decompressor-not-registrar', registrationDecompressionGate({ ...base, seat: 'liudi-s1' })),
    S('level-invalid', registrationDecompressionGate({ ...base, level: 'raw' })),
    S('salt-value-field', registrationDecompressionGate({ ...base, saltValue: 'x' })),
    S('mapping-table-field', registrationDecompressionGate({ ...base, mappingTable: {} })),
    S('k-too-small', registrationDecompressionGate({ ...base, k: 1 })),
    S('purpose-not-whitelisted', registrationDecompressionGate({ ...base, reason: 'curiosity' })),
    S('reason-missing', registrationDecompressionGate({ ...base, reason: undefined })),
    S('no-approval', registrationDecompressionGate({ ...base,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationDecompressionGate({ ...base, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationDecompressionGate({ ...base, approvalConditional: true })),
    S('approval-letter-reuse', registrationDecompressionGate({ ...base, approvalLetterRef: 'DCMPREF-1' })),
    S('persist-blocked', registrationDecompressionGate({ ...base, persistDecompressed: true })),
    S('external-send-blocked', registrationDecompressionGate({ ...base, externalSend: true })),
    S('unknown-slip', registrationDecompressionGate({ ...base, slips: ['nope'] })),
    S('duplicate-slip', registrationDecompressionGate({ ...base, slips: [frontier[0], frontier[0]] })),
    S('slips-empty', registrationDecompressionGate({ ...base, slips: [] })),
    S('summary-with-slips', registrationDecompressionGate({ ...base, audience: 'james', level: 'summary', slips: frontier })),
    S('purpose-missing', registrationDecompressionGate({ seat: REGISTRAR, audience: 'james', level: 'summary', decompressionRef: 'DCMPREF-1' })),
    S('decompression-ref-missing', registrationDecompressionGate({ purpose: 'sim', seat: REGISTRAR, audience: 'james', level: 'summary' })),
    S('rate-11', registrationDecompressionGate({ ...base, ratePerMinute: 11 })),
    S('slipno-field-blocked', registrationDecompressionGate({ ...base, fields: ['slipNo'] })),
    S('antidup-field-blocked', registrationDecompressionGate({ ...base, fields: ['antiDupCode'] })),
    S('evidence-field-blocked', registrationDecompressionGate({ ...base, fields: ['evidence'] })),
    S('presented-error-count-mismatch', registrationDecompressionGate({ ...base, presentedManifest: tampered, presentedErrorCount: 0 })),
    S('ref-reuse-diff-params', registrationDecompressionGate({ ...base, algorithm: 'brotli-11',
      seenDecompressionRef: { ref: 'DCMPREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationDecompressionGate({ ...base, claimAck: true })),
    S('decompressed-claim-blocked', registrationDecompressionGate({ ...base, claimDecompressed: true })),
    S('recovered-claim-blocked', registrationDecompressionGate({ ...base, claimRecovered: true })),
    S('persisted-claim-blocked', registrationDecompressionGate({ ...base, claimPersisted: true })),
    S('registered-claim-blocked', registrationDecompressionGate({ ...base, claimRegistered: true })),
    S('deleted-claim-blocked', registrationDecompressionGate({ ...base, claimDeleted: true })),
    S('closed-claim-blocked', registrationDecompressionGate({ ...base, claimClosed: true })),
    S('credential-key-blocked', registrationDecompressionGate({ ...base, credential: 'x' })),
    S('private-key-blocked', registrationDecompressionGate({ ...base, privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = decompressionSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-decompression-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, algorithms: ALGORITHMS,
    maxRatio: MAX_RATIO, maxOutput: MAX_OUTPUT, minOutputCap: MIN_OUTPUT_CAP,
    levels: LEVELS, audiences: AUDIENCES, maskedSeats: MASKED_SEATS, purposes: PURPOSES,
    payloadFields: PAYLOAD_FIELDS,
    decompressionNote: '压缩体大小校验和先验清单后才内存解压，输出封顶防炸弹，解压后大小校验和与原文对版；不落盘不外发不外带明文，字典只记dictRef名，解压齐≠已解压落盘恢复',
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    bucketCounts: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, decompressed: 0, dispatched: 0, counted: 0, closed: false,
      nextBatchUnlocked: 0, threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false,
      inLake: false, supplied: false, charging: false, price: null },
    boundary: { registered: false, decompressed: false, recovered: false, persisted: false, dispatched: false,
      accepted: false, closed: false, cardShown: false, deleted: false, executed: false, ruling: null,
      pending_unique_total: null },
    judgment: 'dispatch-registration-decompression-precondition-awaiting-completions',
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
  if (p.specs.some(s => s.fingerprint === s.compressionFingerprint)) bad.push('decompression-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const m = sc['masked-gzip-all-unregistered'];
  if (!m.valid || m.rowCount !== 12 || m.suppressed !== 2 || m.decompressNow !== 12) bad.push('masked-12-suppressed2');
  if (!m.manifest || m.manifest.algorithm !== 'gzip-6' || m.manifest.decompressedBytes !== m.manifest.originalBytes) bad.push('roundtrip-size');
  if (m.errorCount !== 0) bad.push('masked-no-verify-errors');
  if (m.closed !== false || m.dispatched !== 0 || m.dispatchUnlocked !== 0) bad.push('masked-not-closed-not-unlocked');
  if (m.partialDecompression !== false || sc['masked-partial-three'].partialDecompression !== true) bad.push('partial-marked');
  if (!m.decompressionId || !m.decompressionId.startsWith('DCMP-')) bad.push('decompression-id-derived');
  for (const n of ['masked-brotli','masked-zstd'])
    if (!sc[n].valid || sc[n].manifest.decompressedBytes !== sc[n].manifest.originalBytes || sc[n].errorCount !== 0) bad.push(n + '-roundtrip');
  if (sc['masked-k2'].rowCount !== 14 || sc['masked-k2'].suppressed !== 0) bad.push('k2-all');
  if (sc['masked-k5'].rowCount !== 12 || sc['masked-k5'].suppressed !== 2) bad.push('k5-suppressed2');
  if (sc['masked-all-completed'].rowCount !== 12 || sc['masked-all-completed'].suppressed !== 2) bad.push('completed-12-2');
  if (!sc['masked-all-registered'].valid || sc['masked-all-registered'].rowCount + sc['masked-all-registered'].suppressed !== 14) bad.push('registered-rows-plus-suppressed-14');
  if (sc['full-commander'].rowCount !== 14 || sc['full-commander'].decompressNow !== 14) bad.push('full-commander-14');
  const sj = sc['summary-james'];
  if (!sj.valid || sj.rowCount !== 0 || sj.decompressNow !== 1 || !sj.manifest) bad.push('james-summary');
  if (!sc['output-cap-exact'].valid || sc['output-cap-exact'].decompressNow !== 12) bad.push('output-cap-exact');
  if (!sc['verify-exact'].valid || sc['verify-exact'].errorCount !== 0) bad.push('verify-exact');
  if (sc['verify-tampered-checksum'].errorCount !== 1) bad.push('verify-tampered-1');
  if (sc['verify-tampered-size'].errorCount !== 1) bad.push('verify-tampered-size-1');
  if (sc['verify-extra-field'].errorCount !== 1) bad.push('verify-extra-1');
  for (const n of ['body-truncated-detected','body-corrupt-detected','body-trailing-detected',
    'body-trailing-brotli-detected','body-trailing-zstd-detected','body-swapped-detected'])
    if (!sc[n].valid || sc[n].errorCount < 1 || sc[n].decompressNow !== 0) bad.push(n + '-detected-zero');
  if (!sc['proposal-only'].valid || sc['proposal-only'].decompressNow !== 0 || sc['proposal-only'].decompressionId !== null) bad.push('proposal-not-decompressed');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].manifest !== null) bad.push('night-queue');
  for (const n of ['algorithm-none-blocked','algorithm-weak-blocked','algorithm-unknown-blocked',
    'dictref-mismatch','dictionary-material-field','plaintext-field','compressed-body-field',
    'output-cap-below-payload-blocked','output-cap-too-small-blocked','output-cap-too-large-blocked',
    'body-variant-unknown',
    'full-to-masked-seat-blocked','full-to-james-blocked','masked-to-commander-blocked',
    'masked-to-james-blocked','summary-to-seat-blocked','audience-public-blocked',
    'registrar-self-share-blocked','decompressor-not-registrar','level-invalid',
    'salt-value-field','mapping-table-field','k-too-small',
    'purpose-not-whitelisted','reason-missing','no-approval','self-approve-blocked',
    'conditional-approval-blocked','approval-letter-reuse','persist-blocked','external-send-blocked',
    'unknown-slip','duplicate-slip','slips-empty','summary-with-slips','purpose-missing',
    'decompression-ref-missing','rate-11','slipno-field-blocked','antidup-field-blocked','evidence-field-blocked',
    'presented-error-count-mismatch','ref-reuse-diff-params','ack-claim-blocked','decompressed-claim-blocked',
    'recovered-claim-blocked','persisted-claim-blocked','registered-claim-blocked','deleted-claim-blocked',
    'closed-claim-blocked','credential-key-blocked','private-key-blocked'])
    if (sc[n].valid || sc[n].decompressNow !== 0) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记解压前置包（2026-12-23，未发送）\n\n14单登记解压、预期782封（不与台账65混计）、分级承水印full只指挥官/masked只其余五席/James只summary、算法与压缩清单对版、压缩体先验清单后解、输出封顶防炸弹、字典只记名不碰凭证值、限速${RATE_MAX}提案。真登记0、真解压0、真派发0、完整三锁0/17、登记0/83。解压齐≠已解压≠已恢复≠已落盘≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--decompress')) { console.error('拒绝：前置包不真解压落盘'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-decompression-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-decompression-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
