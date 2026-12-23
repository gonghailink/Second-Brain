// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记水印 registrationWatermarkGate 取分级视图行（full/masked/summary+抑制数+逐行标记）+ watermarkSpecs 指纹基底 + slipSpecs 钉版（14单/预期782封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真压缩落盘不外发，不碰凭证值，不持有盐值/标记钥不产映射表不外带明文
// ③输出: 采集派单登记压缩前置包——14单登记压缩面（谁提谁批、提议算不算已压缩、受众分级承水印full只指挥官/masked只其余五席/James只summary、算法白名单gzip/brotli/zstd与级别钉版明文none弱算法降级挡、字典只记dictRef名混字典材料整拒、清单绑定算法级别行数抑制数原文大小压缩大小校验和、膨胀/压缩炸弹比上限、整批一错全拒、缺单partialCompression、呈递清单篡改逐名检出、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；内存压缩只是前置测算，不证明真通道已压缩落盘
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真压缩0、真派发0、完整三锁0/17、登记0/83如实标，压缩齐≠已压缩≠已落盘≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, brotliCompressSync, zstdCompressSync, constants } from 'node:zlib';
import { registrationWatermarkGate, watermarkSpecs, LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES, MARK_REF }
  from './sansuo-receipt-dispatch-registration-watermark-precondition-core.mjs';
import { slipSpecs } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const ALGORITHMS = ['gzip-6', 'brotli-11', 'zstd-3'];
export const MAX_RATIO = 100;
export const MAX_OUTPUT = 1048576;
export { LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES };
export const PAYLOAD_FIELDS = ['algorithm', 'level', 'audience', 'rowCount', 'suppressed', 'originalBytes', 'compressedBytes'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-compressed', 'audience-level-inherits-watermark',
  'algorithm-whitelist-level-pinned-no-none-no-weak-downgrade',
  'dictref-name-only-no-dictionary-material',
  'manifest-binds-algorithm-level-rows-suppressed-sizes-checksum',
  'expansion-ratio-cap-bomb-guard', 'output-size-cap',
  'presented-manifest-verify-tamper-named', 'partial-compression-marked',
  'whole-batch-all-or-nothing',
  'purpose-whitelist-payload-whitelist-batch-rate-idempotent-night-queue-ack-claims',
];
export function compressionSpecs() {
  const wm = Object.fromEntries(watermarkSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      expectedBucket: wm[s.nodeKey].expectedBucket,
      watermarkFingerprint: wm[s.nodeKey].fingerprint, specFingerprint: s.fingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-compression' }));
    return base;
  });
}
export function compressPayload(text, algorithm) {
  const buf = Buffer.from(text, 'utf8');
  let out;
  if (algorithm === 'gzip-6') out = gzipSync(buf, { level: 6 });
  else if (algorithm === 'brotli-11') out = brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } });
  else if (algorithm === 'zstd-3') out = zstdCompressSync(buf, { params: { [constants.ZSTD_c_compressionLevel]: 3 } });
  else throw new Error('algorithm-not-whitelisted:' + algorithm);
  return { originalBytes: buf.length, compressedBytes: out.length,
    checksum: sha(buf), compressedChecksum: sha(out),
    ratio: buf.length ? +(out.length / buf.length).toFixed(4) : 0 };
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging',
  'keyMaterial', 'privateKey', 'keyValue', 'saltValue', 'saltMaterial', 'mappingTable', 'pseudonymMap',
  'markKey', 'markMaterial', 'watermarkKey', 'dictionary', 'dictionaryMaterial', 'dictMaterial', 'plaintext', 'payloadBody'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
export function registrationCompressionGate(req = {}) {
  const specs = compressionSpecs();
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimCompressed || req.claimCompressionDone || req.claimPersisted ||
    req.claimExported || req.claimDispatched || req.claimSupplied || req.claimAck ||
    req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered || req.claimWatermarked)
    bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.compressionRef) bad.push('compression-ref-missing');
  const algorithm = req.algorithm || 'gzip-6';
  if (!ALGORITHMS.includes(algorithm)) bad.push('algorithm-not-whitelisted:' + algorithm);
  if (req.dictRef !== undefined && req.dictRef !== 'dictref:liudi-s3-reg-compress-v1')
    bad.push('dictref-mismatch:' + req.dictRef);
  if (req.externalSend || req.mutateRecord || req.deleteOriginal || req.persistCompressed)
    bad.push('compression-mutation-blocked');
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const level = req.level || 'masked', audience = req.audience;
  const proposalOnly = !!req.proposalOnly;
  const up = registrationWatermarkGate({ purpose: req.purpose, seat: req.seat, audience, level,
    watermarkRef: req.compressionRef, reason: req.reason, markRef: req.markRef || MARK_REF, k: req.k,
    slips: req.slips, approver: req.approver, approval: req.approval,
    approvalConditional: req.approvalConditional, approvalLetterRef: req.approvalLetterRef,
    proposalOnly, registrations: req.registrations, completed: req.completed,
    ratePerMinute: req.ratePerMinute });
  if (!up.valid) bad.push('upstream-watermark-invalid:' + up.bad.join(','));
  const selCount = req.slips ? req.slips.length : specs.length;
  const paramHash = sha(JSON.stringify({ seat: req.seat, audience, level, k: up.k, algorithm,
    slips: req.slips || null, reason: req.reason || null }));
  let dup = 0;
  if (req.seenCompressionRef) {
    if (req.seenCompressionRef.ref === req.compressionRef && req.seenCompressionRef.paramHash !== paramHash)
      bad.push('compression-ref-reuse-diff-params');
    else if (req.seenCompressionRef.ref === req.compressionRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  let manifest = null, compressNow = 0, compressionId = null;
  let verifyErrors = [], errorCount = 0;
  if (bad.length === 0 && !queued && !proposalOnly) {
    const payload = level === 'summary' ? JSON.stringify(up.summary) : JSON.stringify(up.rows);
    const c = compressPayload(payload, algorithm);
    if (c.compressedBytes > MAX_OUTPUT) bad.push('output-cap-exceeded');
    if (c.originalBytes > 0 && c.compressedBytes / c.originalBytes > MAX_RATIO) bad.push('expansion-ratio-exceeded');
    manifest = { algorithm, level, audience, rowCount: up.rowCount, suppressed: up.suppressed,
      originalBytes: c.originalBytes, compressedBytes: c.compressedBytes, ratio: c.ratio,
      checksum: c.checksum, compressedChecksum: c.compressedChecksum,
      dictRef: req.dictRef || null };
    compressNow = level === 'summary' ? 1 : up.rowCount;
    compressionId = 'CMP-' + sha(req.compressionRef + '|' + paramHash);
    if (req.presentedManifest !== undefined) {
      if (!req.presentedManifest || typeof req.presentedManifest !== 'object' || Array.isArray(req.presentedManifest))
        verifyErrors.push('presented-manifest-malformed');
      else {
        for (const f of ['algorithm','level','audience','rowCount','suppressed','originalBytes','compressedBytes','checksum','compressedChecksum'])
          if (req.presentedManifest[f] !== manifest[f]) verifyErrors.push('presented-manifest-mismatch:' + f);
        for (const f of Object.keys(req.presentedManifest))
          if (!(f in manifest)) verifyErrors.push('presented-manifest-extra:' + f);
      }
      errorCount = verifyErrors.length;
      if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errorCount)
        bad.push('presented-error-count-mismatch:' + req.presentedErrorCount + '!=' + errorCount);
    }
  }
  const valid = bad.length === 0;
  if (!valid) { manifest = null; compressNow = 0; compressionId = null; }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, level, audience, k: up.k, algorithm,
    manifest, rowCount: up.rowCount, suppressed: up.suppressed,
    partialCompression: level !== 'summary' && selCount > 0 && selCount < specs.length,
    compressNow, compressionId, proposalOnly, paramHash, verifyErrors, errorCount,
    originalsRetained: true, dispatchUnlocked: 0, registeredByCompression: 0,
    compressionDone: false, compressed: false, persisted: false, dispatched: 0, closed: false,
    nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function regAll(completed) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })),
    completed: completed || [] };
}
export function scenes() {
  const specs = compressionSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1', level: 'masked',
    compressionRef: 'CMPREF-1', reason: 'audit-readback', algorithm: 'gzip-6',
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-CMP-1' };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    level: r.level, algorithm: r.algorithm, rowCount: r.rowCount, suppressed: r.suppressed,
    manifest: r.manifest, partialCompression: r.partialCompression,
    compressNow: r.compressNow, compressionId: r.compressionId,
    verifyErrors: r.verifyErrors, errorCount: r.errorCount,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationCompressionGate({ ...base });
  const exact = { ...first.manifest };
  const tampered = { ...exact, checksum: '000000000000' };
  return [
    S('masked-gzip-all-unregistered', first),
    S('masked-brotli', registrationCompressionGate({ ...base, algorithm: 'brotli-11' })),
    S('masked-zstd', registrationCompressionGate({ ...base, algorithm: 'zstd-3' })),
    S('masked-all-registered', registrationCompressionGate({ ...base, ...regAll() })),
    S('masked-all-completed', registrationCompressionGate({ ...base, ...regAll(specs.map(s => s.nodeKey)) })),
    S('masked-frontier-partial', registrationCompressionGate({ ...base, slips: frontier })),
    S('masked-partial-three', registrationCompressionGate({ ...base, slips: specs.slice(0, 3).map(s => s.nodeKey) })),
    S('masked-k2', registrationCompressionGate({ ...base, k: 2 })),
    S('masked-k5', registrationCompressionGate({ ...base, k: 5 })),
    S('masked-audience-s6', registrationCompressionGate({ ...base, audience: 'liudi-s6' })),
    S('masked-handover-purpose', registrationCompressionGate({ ...base, reason: 'seat-handover' })),
    S('full-commander', registrationCompressionGate({ ...base, audience: 'commander', level: 'full' })),
    S('summary-james', registrationCompressionGate({ ...base, audience: 'james', level: 'summary' })),
    S('summary-james-registered', registrationCompressionGate({ ...base, audience: 'james', level: 'summary', ...regAll() })),
    S('summary-commander', registrationCompressionGate({ ...base, audience: 'commander', level: 'summary' })),
    S('field-subset', registrationCompressionGate({ ...base, fields: ['algorithm', 'compressedBytes'] })),
    S('dictref-named', registrationCompressionGate({ ...base, dictRef: 'dictref:liudi-s3-reg-compress-v1' })),
    S('proposal-only', registrationCompressionGate({ purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1',
      level: 'masked', compressionRef: 'CMPREF-1', reason: 'audit-readback', proposalOnly: true })),
    S('verify-exact', registrationCompressionGate({ ...base, presentedManifest: exact, presentedErrorCount: 0 })),
    S('verify-tampered-checksum', registrationCompressionGate({ ...base, presentedManifest: tampered, presentedErrorCount: 1 })),
    S('verify-tampered-size', registrationCompressionGate({ ...base, presentedManifest: { ...exact, compressedBytes: exact.compressedBytes + 1 }, presentedErrorCount: 1 })),
    S('verify-extra-field', registrationCompressionGate({ ...base, presentedManifest: { ...exact, extra: 1 }, presentedErrorCount: 1 })),
    S('repeat-idempotent', registrationCompressionGate({ ...base,
      seenCompressionRef: { ref: 'CMPREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationCompressionGate({ ...base, night: true })),
    S('offline-queue', registrationCompressionGate({ ...base, offline: true })),
    S('algorithm-none-blocked', registrationCompressionGate({ ...base, algorithm: 'none' })),
    S('algorithm-weak-blocked', registrationCompressionGate({ ...base, algorithm: 'gzip-1' })),
    S('algorithm-unknown-blocked', registrationCompressionGate({ ...base, algorithm: 'zip' })),
    S('dictref-mismatch', registrationCompressionGate({ ...base, dictRef: 'dictref:other-v1' })),
    S('dictionary-material-field', registrationCompressionGate({ ...base, dictionaryMaterial: 'x' })),
    S('plaintext-field', registrationCompressionGate({ ...base, plaintext: 'x' })),
    S('full-to-masked-seat-blocked', registrationCompressionGate({ ...base, level: 'full' })),
    S('full-to-james-blocked', registrationCompressionGate({ ...base, audience: 'james', level: 'full' })),
    S('masked-to-commander-blocked', registrationCompressionGate({ ...base, audience: 'commander', level: 'masked' })),
    S('masked-to-james-blocked', registrationCompressionGate({ ...base, audience: 'james', level: 'masked' })),
    S('summary-to-seat-blocked', registrationCompressionGate({ ...base, level: 'summary' })),
    S('audience-public-blocked', registrationCompressionGate({ ...base, audience: 'public' })),
    S('registrar-self-share-blocked', registrationCompressionGate({ ...base, audience: REGISTRAR })),
    S('compressor-not-registrar', registrationCompressionGate({ ...base, seat: 'liudi-s1' })),
    S('level-invalid', registrationCompressionGate({ ...base, level: 'raw' })),
    S('salt-value-field', registrationCompressionGate({ ...base, saltValue: 'x' })),
    S('mapping-table-field', registrationCompressionGate({ ...base, mappingTable: {} })),
    S('k-too-small', registrationCompressionGate({ ...base, k: 1 })),
    S('purpose-not-whitelisted', registrationCompressionGate({ ...base, reason: 'curiosity' })),
    S('reason-missing', registrationCompressionGate({ ...base, reason: undefined })),
    S('no-approval', registrationCompressionGate({ ...base,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationCompressionGate({ ...base, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationCompressionGate({ ...base, approvalConditional: true })),
    S('approval-letter-reuse', registrationCompressionGate({ ...base, approvalLetterRef: 'CMPREF-1' })),
    S('persist-blocked', registrationCompressionGate({ ...base, persistCompressed: true })),
    S('external-send-blocked', registrationCompressionGate({ ...base, externalSend: true })),
    S('unknown-slip', registrationCompressionGate({ ...base, slips: ['nope'] })),
    S('duplicate-slip', registrationCompressionGate({ ...base, slips: [frontier[0], frontier[0]] })),
    S('slips-empty', registrationCompressionGate({ ...base, slips: [] })),
    S('summary-with-slips', registrationCompressionGate({ ...base, audience: 'james', level: 'summary', slips: frontier })),
    S('purpose-missing', registrationCompressionGate({ seat: REGISTRAR, audience: 'james', level: 'summary', compressionRef: 'CMPREF-1' })),
    S('compression-ref-missing', registrationCompressionGate({ purpose: 'sim', seat: REGISTRAR, audience: 'james', level: 'summary' })),
    S('rate-11', registrationCompressionGate({ ...base, ratePerMinute: 11 })),
    S('slipno-field-blocked', registrationCompressionGate({ ...base, fields: ['slipNo'] })),
    S('antidup-field-blocked', registrationCompressionGate({ ...base, fields: ['antiDupCode'] })),
    S('evidence-field-blocked', registrationCompressionGate({ ...base, fields: ['evidence'] })),
    S('presented-error-count-mismatch', registrationCompressionGate({ ...base, presentedManifest: tampered, presentedErrorCount: 0 })),
    S('ref-reuse-diff-params', registrationCompressionGate({ ...base, algorithm: 'brotli-11',
      seenCompressionRef: { ref: 'CMPREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationCompressionGate({ ...base, claimAck: true })),
    S('compressed-claim-blocked', registrationCompressionGate({ ...base, claimCompressed: true })),
    S('persisted-claim-blocked', registrationCompressionGate({ ...base, claimPersisted: true })),
    S('registered-claim-blocked', registrationCompressionGate({ ...base, claimRegistered: true })),
    S('deleted-claim-blocked', registrationCompressionGate({ ...base, claimDeleted: true })),
    S('closed-claim-blocked', registrationCompressionGate({ ...base, claimClosed: true })),
    S('credential-key-blocked', registrationCompressionGate({ ...base, credential: 'x' })),
    S('private-key-blocked', registrationCompressionGate({ ...base, privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = compressionSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-compression-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, algorithms: ALGORITHMS,
    maxRatio: MAX_RATIO, maxOutput: MAX_OUTPUT,
    levels: LEVELS, audiences: AUDIENCES, maskedSeats: MASKED_SEATS, purposes: PURPOSES,
    payloadFields: PAYLOAD_FIELDS,
    compressionNote: '内存真压缩测算清单绑定算法级别行数抑制数大小校验和；不落盘不外发不外带明文，字典只记dictRef名，压缩齐≠已压缩落盘',
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    bucketCounts: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, compressed: 0, dispatched: 0, counted: 0, closed: false,
      nextBatchUnlocked: 0, threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false,
      inLake: false, supplied: false, charging: false, price: null },
    boundary: { registered: false, compressed: false, persisted: false, dispatched: false, accepted: false,
      closed: false, cardShown: false, deleted: false, executed: false, ruling: null,
      pending_unique_total: null },
    judgment: 'dispatch-registration-compression-precondition-awaiting-completions',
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
  if (p.specs.some(s => s.fingerprint === s.watermarkFingerprint)) bad.push('compression-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const m = sc['masked-gzip-all-unregistered'];
  if (!m.valid || m.rowCount !== 12 || m.suppressed !== 2 || m.compressNow !== 12) bad.push('masked-12-suppressed2');
  if (!m.manifest || m.manifest.algorithm !== 'gzip-6' || m.manifest.rowCount !== 12 || m.manifest.suppressed !== 2) bad.push('manifest-binds');
  if (!(m.manifest.originalBytes > 0 && m.manifest.compressedBytes > 0 && m.manifest.compressedBytes < m.manifest.originalBytes)) bad.push('gzip-shrinks');
  if (m.closed !== false || m.dispatched !== 0 || m.dispatchUnlocked !== 0) bad.push('masked-not-closed-not-unlocked');
  if (m.partialCompression !== false || sc['masked-partial-three'].partialCompression !== true) bad.push('partial-marked');
  if (!m.compressionId || !m.compressionId.startsWith('CMP-')) bad.push('compression-id-derived');
  for (const n of ['masked-brotli','masked-zstd'])
    if (!sc[n].valid || !(sc[n].manifest.compressedBytes < sc[n].manifest.originalBytes)) bad.push(n + '-shrinks');
  if (sc['masked-k2'].rowCount !== 14 || sc['masked-k2'].suppressed !== 0) bad.push('k2-all');
  if (sc['masked-k5'].rowCount !== 12 || sc['masked-k5'].suppressed !== 2) bad.push('k5-suppressed2');
  if (sc['masked-all-completed'].rowCount !== 12 || sc['masked-all-completed'].suppressed !== 2) bad.push('completed-12-2');
  if (!sc['masked-all-registered'].valid || sc['masked-all-registered'].rowCount + sc['masked-all-registered'].suppressed !== 14) bad.push('registered-rows-plus-suppressed-14');
  if (sc['full-commander'].rowCount !== 14 || sc['full-commander'].compressNow !== 14) bad.push('full-commander-14');
  const sj = sc['summary-james'];
  if (!sj.valid || sj.rowCount !== 0 || sj.compressNow !== 1 || !sj.manifest) bad.push('james-summary');
  if (!sc['verify-exact'].valid || sc['verify-exact'].errorCount !== 0) bad.push('verify-exact');
  if (sc['verify-tampered-checksum'].errorCount !== 1) bad.push('verify-tampered-1');
  if (sc['verify-tampered-size'].errorCount !== 1) bad.push('verify-tampered-size-1');
  if (sc['verify-extra-field'].errorCount !== 1) bad.push('verify-extra-1');
  if (!sc['proposal-only'].valid || sc['proposal-only'].compressNow !== 0 || sc['proposal-only'].compressionId !== null) bad.push('proposal-not-compressed');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].manifest !== null) bad.push('night-queue');
  for (const n of ['algorithm-none-blocked','algorithm-weak-blocked','algorithm-unknown-blocked',
    'dictref-mismatch','dictionary-material-field','plaintext-field',
    'full-to-masked-seat-blocked','full-to-james-blocked','masked-to-commander-blocked',
    'masked-to-james-blocked','summary-to-seat-blocked','audience-public-blocked',
    'registrar-self-share-blocked','compressor-not-registrar','level-invalid',
    'salt-value-field','mapping-table-field','k-too-small',
    'purpose-not-whitelisted','reason-missing','no-approval','self-approve-blocked',
    'conditional-approval-blocked','approval-letter-reuse','persist-blocked','external-send-blocked',
    'unknown-slip','duplicate-slip','slips-empty','summary-with-slips','purpose-missing',
    'compression-ref-missing','rate-11','slipno-field-blocked','antidup-field-blocked','evidence-field-blocked',
    'presented-error-count-mismatch','ref-reuse-diff-params','ack-claim-blocked','compressed-claim-blocked',
    'persisted-claim-blocked','registered-claim-blocked','deleted-claim-blocked','closed-claim-blocked',
    'credential-key-blocked','private-key-blocked'])
    if (sc[n].valid || sc[n].compressNow !== 0) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记压缩前置包（2026-12-23，未发送）\n\n14单登记压缩、预期782封（不与台账65混计）、分级承水印full只指挥官/masked只其余五席/James只summary、算法白名单gzip-6/brotli-11/zstd-3、清单绑定大小校验和、字典只记名不碰凭证值、限速${RATE_MAX}提案。真登记0、真压缩0、真派发0、完整三锁0/17、登记0/83。压缩齐≠已压缩≠已落盘≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--compress')) { console.error('拒绝：前置包不真压缩落盘'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-compression-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-compression-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
