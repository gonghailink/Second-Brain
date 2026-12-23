// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记压缩前置包(回执链14单登记压缩面:算法白名单与级别范围/字典材料整拒只记dictRef名/原文与压缩体校验和绑定/压缩比与膨胀上限/解压炸弹比上限与原文绝对上限/分块大小与块数/清单载荷白名单防防重码letterRef证据明文混入/呈递清单篡改逐项检出/缺单部分压缩/限速/幂等/夜里离线/ack宣称,只读本地内存真算字节不落盘)｜输入=真调用receiptDispatchRegistrationWatermarkGate取视图行(full/masked/summary)+watermarkSpecs指纹基底,node:zlib内存压缩真算字节数与往返校验｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真压缩落盘、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:登记查询只判逐查返回、导出只判整批出包、脱敏只判谁看哪级、水印只判逐行标记溯源、加密解密只判信封面,其余登记面各判本面——14单登记压缩面此前无一处实算(算法级别/膨胀与炸弹比/分块/清单篡改检出无实算);同名件施工前文件0、开关账「备份回执派单登记压缩」命中0(backup-compression-planner判备份包规划不混)。本包真调用上游水印闸取视图行,zlib只在内存真算不落盘,不复制水印/脱敏/查询/登记判定、不改上游本体。
// 诚实口径:压缩齐≠已压缩落盘≠已省空间≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);内存字节数只是前置测算,落盘后大小与省空间未证;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync, brotliCompressSync, brotliDecompressSync,
  zstdCompressSync, zstdDecompressSync, constants as ZC } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { watermarkSpecs, receiptDispatchRegistrationWatermarkGate, SALT_REF, AUDIENCES, LEVELS }
  from './backup-receipt-dispatch-registration-watermark-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'dictionarymaterial', 'dictmaterial', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { SALT_REF, AUDIENCES, LEVELS };
export const MODES = ['plan', 'verify'];
export const ALGORITHMS = { gzip: [1, 9], brotli: [0, 11], zstd: [1, 19] };
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const MAX_ORIGINAL_BYTES = 1048576, MAX_EXPANSION_RATIO = 1.1, MAX_BOMB_RATIO = 100;
export const CHUNK_MIN = 1024, CHUNK_MAX = 262144;
export const COMPRESSION_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'watermarkFingerprint', 'compressionFingerprint'];
export const MANIFEST_FIELDS = ['algorithm', 'level', 'originalBytes', 'compressedBytes',
  'originalChecksum', 'compressedChecksum', 'chunkCount'];
export const COMPRESSION_GATES = [
  '压缩席分级:压缩只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承水印闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '算法白名单gzip/brotli/zstd与级别范围gzip1-9/brotli0-11/zstd1-19,明文none与未知算法整拒',
  '字典只记dictRef名,字典材料整拒,不持有字典材料',
  '原文与压缩体校验和绑定清单,呈递清单逐项重算对版篡改逐名挡',
  '膨胀上限压缩体不超原文1.1倍加64字节帧头容差,小载荷膨胀超限整拒不冒充省空间',
  '解压炸弹比上限原文/压缩体不超100且原文不超1MiB,超限整拒',
  '分块大小1024-262144字节,块数按原文向上取整对版',
  '清单载荷白名单7字段,不带防重码/letterRef/证据/明文',
  '缺单标partialCompression部分压缩不冒充全量,未知单重复单整拒,单次14限速10提案',
  '重复幂等compressionRef异参复用覆盖挡,同参重复只记dup',
  '夜里离线挂队不测算,只前置内存真算不落盘不改状态不产生ack不外发不覆盖不删原件'];
let _specs = null;
export function compressionSpecs() { if (_specs) return _specs;
  _specs = watermarkSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      watermarkFingerprint: s.watermarkFingerprint };
    spec.compressionFingerprint = sha('compression:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function compressBuffer(algorithm, level, buf) {
  if (algorithm === 'gzip') return gzipSync(buf, { level, mtime: 0 });
  if (algorithm === 'brotli') return brotliCompressSync(buf,
    { params: { [ZC.BROTLI_PARAM_QUALITY]: level } });
  return zstdCompressSync(buf, { params: { [ZC.ZSTD_c_compressionLevel]: level } });
}
export function decompressBuffer(algorithm, buf) {
  if (algorithm === 'gzip') return gunzipSync(buf);
  if (algorithm === 'brotli') return brotliDecompressSync(buf);
  return zstdDecompressSync(buf);
}
export function manifestFor(algorithm, level, payload, chunkBytes) {
  const original = Buffer.from(payload, 'utf8');
  const compressed = compressBuffer(algorithm, level, original);
  const roundtrip = decompressBuffer(algorithm, compressed);
  return { algorithm, level, originalBytes: original.length,
    compressedBytes: compressed.length,
    originalChecksum: sha(original).slice(0, 12),
    compressedChecksum: sha(compressed).slice(0, 12),
    chunkCount: Math.max(1, Math.ceil(original.length / chunkBytes)),
    ratio: original.length ? +(compressed.length / original.length).toFixed(4) : 0,
    bombRatio: compressed.length ? +(original.length / compressed.length).toFixed(2) : 0,
    roundtripOk: roundtrip.equals(original) };
}
export function receiptDispatchRegistrationCompressionGate(input = {}) {
  const invalid = [];
  const specs = compressionSpecs();
  const x = input.compression ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(x ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  const mode = x.mode ?? 'plan';
  const algorithm = x.algorithm ?? 'gzip';
  const level = x.level ?? 6;
  const chunkBytes = x.chunkBytes ?? 65536;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.compressionRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('compression-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('compression-seat-not-registrar:' + x.seat);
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
  if (!(algorithm in ALGORITHMS)) invalid.push('algorithm-not-whitelisted:' + algorithm);
  else { const [lo, hi] = ALGORITHMS[algorithm];
    if (!Number.isInteger(level) || level < lo || level > hi)
      invalid.push('level-out-of-range:' + algorithm + ':' + level); }
  if (!Number.isInteger(chunkBytes) || chunkBytes < CHUNK_MIN || chunkBytes > CHUNK_MAX)
    invalid.push('chunk-bytes-out-of-range:' + chunkBytes);
  if (x.dictRef !== undefined && (typeof x.dictRef !== 'string' || !x.dictRef.startsWith('dictref:')))
    invalid.push('dictref-name-only');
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
  const manifestFields = Array.isArray(x.manifestFields) && x.manifestFields.length
    ? x.manifestFields : MANIFEST_FIELDS;
  for (const f of manifestFields)
    if (!MANIFEST_FIELDS.includes(f)) invalid.push('manifest-field-not-whitelisted:' + f);
  if (x.destination && x.destination !== 'local-evidence')
    invalid.push('external-destination:' + x.destination);
  if (x.persistClaim === true || x.registerClaim === true) invalid.push('persist-register-forbidden');
  if (x.deleteClaim === true) invalid.push('delete-forbidden');
  if (x.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (x.ackClaim === true) invalid.push('ack-forbidden');
  if (x.closedClaim === true || x.compressedClaim === true || x.spaceSavedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doCompress === true) invalid.push('execute-forbidden');
  // 上游水印视图真调用
  const watermark = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, watermarkRef: 'cp-up-' + (x.compressionRef ?? 'x'),
    level: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') watermark.slips = x.slips;
  const up = receiptDispatchRegistrationWatermarkGate(
    { watermark, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialCompression = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialCompression = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialCompression) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  const queued = input.night === true || input.offline === true;
  // 内存真算:载荷=视图行规范JSON(summary=汇总格JSON),只算字节不落盘
  let manifest = null;
  if (up.valid && algorithm in ALGORITHMS && Number.isInteger(level)
    && level >= ALGORITHMS[algorithm][0] && level <= ALGORITHMS[algorithm][1]
    && Number.isInteger(chunkBytes) && chunkBytes >= CHUNK_MIN && chunkBytes <= CHUNK_MAX) {
    const payload = x.viewLevel === 'summary'
      ? JSON.stringify({ summary: up.summary, summaryMark: up.summaryMark })
      : JSON.stringify(up.rows);
    manifest = manifestFor(algorithm, level, payload, chunkBytes);
    if (!manifest.roundtripOk) invalid.push('roundtrip-mismatch');
    if (manifest.originalBytes > MAX_ORIGINAL_BYTES) invalid.push('original-too-large');
    if (manifest.compressedBytes > manifest.originalBytes * MAX_EXPANSION_RATIO + 64)
      invalid.push('expansion-over-limit');
    if (manifest.bombRatio > MAX_BOMB_RATIO) invalid.push('bomb-ratio-over-limit');
  }
  // 验清单:呈递逐项与重算对版
  let verify = null;
  if (mode === 'verify') {
    const p = x.presentedManifest;
    if (!p || typeof p !== 'object') invalid.push('presented-manifest-required');
    else if (manifest) {
      const mismatched = [];
      for (const f of MANIFEST_FIELDS)
        if (p[f] !== manifest[f]) mismatched.push(f);
      for (const k of Object.keys(p))
        if (!MANIFEST_FIELDS.includes(k)) invalid.push('presented-field-not-whitelisted:' + k);
      if (typeof p.originalBytes === 'number' && p.originalBytes > MAX_ORIGINAL_BYTES)
        invalid.push('presented-original-too-large');
      if (typeof p.originalBytes === 'number' && typeof p.compressedBytes === 'number'
        && p.compressedBytes > 0 && p.originalBytes / p.compressedBytes > MAX_BOMB_RATIO)
        invalid.push('presented-bomb-ratio-over-limit');
      if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
      verify = { mismatched, exact: mismatched.length === 0 };
    }
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    algorithm, level, chunkBytes,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '', manifestFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenCompressions ?? {};
  if (x.compressionRef && seenRefs[x.compressionRef]) {
    if (seenRefs[x.compressionRef] === sig) duplicates = 1;
    else invalid.push('compression-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialCompression: active ? partialCompression : false,
    manifest: active ? manifest : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    compressed: false, persisted: false, spaceSavedProven: false,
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
const KEYS = () => compressionSpecs().map(s => s.nodeKey);
const ALL = () => compressionSpecs().map(s => s.slipNo);
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-compression',
    compressionRef: 'cp1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    algorithm: 'gzip', level: 6, chunkBytes: 65536, slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { compression: merged, registrations, completed };
};
const planManifest = (extra = {}, registrations = FULL(), completed) =>
  receiptDispatchRegistrationCompressionGate(C(extra, registrations, completed)).manifest;
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationCompressionGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialCompression: r.partialCompression,
      manifest: r.manifest, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      compressed: r.compressed, persisted: r.persisted, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'plan', 'masked', 'liudi-s1',
    'reg-compression', SALT_REF, 'gzip', 6, 65536,
    [...ALL()].sort().join(','), MANIFEST_FIELDS.join(',')]);
  const baseManifest = planManifest();
  const presentedOf = m => Object.fromEntries(MANIFEST_FIELDS.map(f => [f, m[f]]));
  const list = [
    S('full-registered-masked-gzip', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: ALL().slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('brotli-11', C({ algorithm: 'brotli', level: 11 })),
    S('brotli-0', C({ algorithm: 'brotli', level: 0 })),
    S('zstd-3', C({ algorithm: 'zstd', level: 3 })),
    S('zstd-19', C({ algorithm: 'zstd', level: 19 })),
    S('gzip-1', C({ level: 1 })),
    S('gzip-9', C({ level: 9 })),
    S('chunk-min', C({ chunkBytes: 1024 })),
    S('chunk-max', C({ chunkBytes: 262144 })),
    S('dictref-named', C({ dictRef: 'dictref:liudi-s5-reg-v1' })),
    S('manifest-fields-subset', C({ manifestFields: ['algorithm', 'level'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedManifest: presentedOf(baseManifest) })),
    S('duplicate-idempotent', { ...C(), seenCompressions: { cp1: sigFull } }),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
    S('upstream-invalid', C({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('compression-seat-wrong', C({ seat: 'liudi-s1' })),
    S('approver-wrong', C({ approverSeat: 'liudi-s1' })),
    S('self-approve', C({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = C(); delete i.compression.approverSeat; return i; })()),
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
    S('mode-invalid', C({ mode: 'shrink' })),
    S('purpose-missing', (() => { const i = C(); delete i.compression.purpose; return i; })()),
    S('ref-missing', (() => { const i = C(); delete i.compression.compressionRef; return i; })()),
    S('saltref-missing', (() => { const i = C(); delete i.compression.saltRef; return i; })()),
    S('saltref-unknown', C({ saltRef: 'saltref:other-v9' })),
    S('algorithm-none', C({ algorithm: 'none' })),
    S('algorithm-unknown', C({ algorithm: 'lz4' })),
    S('gzip-level-0', C({ level: 0 })),
    S('gzip-level-10', C({ level: 10 })),
    S('brotli-level-12', C({ algorithm: 'brotli', level: 12 })),
    S('zstd-level-20', C({ algorithm: 'zstd', level: 20 })),
    S('level-fraction', C({ level: 6.5 })),
    S('chunk-too-small', C({ chunkBytes: 512 })),
    S('chunk-too-large', C({ chunkBytes: 1048576 })),
    S('dictref-not-name', C({ dictRef: 'raw-dictionary' })),
    S('dictionary-material-field', C({ dictionaryMaterial: 'x' })),
    S('plaintext-field', C({ plaintext: 'x' })),
    S('manifest-field-antidupe', C({ manifestFields: ['algorithm', 'antiDupeCode'] })),
    S('manifest-field-letterref', C({ manifestFields: ['algorithm', 'letterRef'] })),
    S('manifest-field-evidence', C({ manifestFields: ['algorithm', 'evidence'] })),
    S('manifest-field-empty', C({ manifestFields: ['algorithm', ''] })),
    S('summary-with-slips', C({ viewLevel: 'summary', audience: 'james', slips: ALL() })),
    S('slips-missing', (() => { const i = C(); delete i.compression.slips; return i; })()),
    S('slips-empty', C({ slips: [] })),
    S('slips-over-cap', C({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', C({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', C({ slips: [ALL()[0], ALL()[0]] })),
    S('verify-presented-missing', C({ mode: 'verify' })),
    S('verify-checksum-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), compressedChecksum: 'deadbeef0000' } })),
    S('verify-size-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest),
        compressedBytes: baseManifest.compressedBytes + 1 } })),
    S('verify-algorithm-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), algorithm: 'zstd' } })),
    S('verify-extra-field', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), antiDupeCode: 'x' } })),
    S('verify-bomb-claim', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest),
        originalBytes: 1048576, compressedBytes: 100 } })),
    S('verify-oversize-claim', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), originalBytes: 2097152 } })),
    S('external-destination', C({ destination: 'public-web' })),
    S('rate-limit', C({ rateCount: 11 })),
    S('ref-reused-different', { ...C(), seenCompressions: { cp1: 'other-sig' } }),
    S('persist-claim', C({ persistClaim: true })),
    S('ack-claim', C({ ackClaim: true })),
    S('compressed-claim', C({ compressedClaim: true })),
    S('space-saved-claim', C({ spaceSavedClaim: true })),
    S('execute-claim', C({ doCompress: true })),
    S('overwrite-claim', C({ overwriteClaim: true })),
    S('delete-claim', C({ deleteClaim: true })),
    S('credential-key', { ...C(), apiToken: 'x' }),
    S('claim-closed', { ...C(), claim: 'closed' }),
    S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationCompression() {
  const specs = compressionSpecs();
  const totalFingerprint = sha(specs.map(s => s.compressionFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-compression-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: COMPRESSION_FIELDS, manifestFields: MANIFEST_FIELDS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES, saltRef: SALT_REF,
    algorithms: ALGORITHMS,
    limits: { maxOriginalBytes: MAX_ORIGINAL_BYTES,
      maxExpansionRatio: MAX_EXPANSION_RATIO, maxBombRatio: MAX_BOMB_RATIO,
      chunkMin: CHUNK_MIN, chunkMax: CHUNK_MAX },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: COMPRESSION_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, compressed: 0, persisted: 0, dispatched: 0,
      receipts: 0, counted: 0, accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      compressed: false, persisted: false, spaceSavedProven: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'compression-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'algorithm-none', 'algorithm-unknown',
  'gzip-level-0', 'gzip-level-10', 'brotli-level-12', 'zstd-level-20',
  'level-fraction', 'chunk-too-small', 'chunk-too-large', 'dictref-not-name',
  'dictionary-material-field', 'plaintext-field', 'manifest-field-antidupe',
  'manifest-field-letterref', 'manifest-field-evidence', 'manifest-field-empty',
  'summary-with-slips', 'slips-missing', 'slips-empty', 'slips-over-cap',
  'slip-unknown', 'slip-duplicate', 'verify-presented-missing',
  'verify-checksum-tampered', 'verify-size-tampered', 'verify-algorithm-tampered',
  'verify-extra-field', 'verify-bomb-claim', 'verify-oversize-claim',
  'external-destination', 'rate-limit', 'ref-reused-different', 'persist-claim',
  'ack-claim', 'compressed-claim', 'space-saved-claim', 'execute-claim',
  'overwrite-claim', 'delete-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationCompression(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.manifestFields.length !== 7 || d.gates.length !== 12
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.compressionFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.compressionFingerprint === s.watermarkFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialCompression !== partial
      || s.compressed !== false || s.persisted !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked-gzip', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  ok('brotli-11', 11, 11, 3, false);
  ok('brotli-0', 11, 11, 3, false);
  ok('zstd-3', 11, 11, 3, false);
  ok('zstd-19', 11, 11, 3, false);
  ok('gzip-1', 11, 11, 3, false);
  ok('gzip-9', 11, 11, 3, false);
  ok('chunk-min', 11, 11, 3, false);
  ok('chunk-max', 11, 11, 3, false);
  ok('dictref-named', 11, 11, 3, false);
  ok('manifest-fields-subset', 11, 11, 3, false);
  ok('rate-boundary', 11, 11, 3, false);
  ok('verify-exact', 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const m = sc['full-registered-masked-gzip']?.manifest;
  if (!m || m.algorithm !== 'gzip' || m.level !== 6 || !m.roundtripOk
    || !(m.compressedBytes < m.originalBytes) || m.ratio >= 1
    || m.bombRatio > MAX_BOMB_RATIO || m.chunkCount !== 1
    || sc['full-registered-masked-gzip']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked-gzip']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('manifest-state');
  for (const n of ['brotli-11', 'zstd-3', 'gzip-9', 'summary-james']) {
    const mm = sc[n]?.manifest;
    if (!mm || !mm.roundtripOk || mm.compressedBytes > mm.originalBytes * MAX_EXPANSION_RATIO + 64)
      errs.push('manifest:' + n);
  }
  if (sc['chunk-min']?.manifest?.chunkCount
      !== Math.ceil(sc['chunk-min'].manifest.originalBytes / 1024)) errs.push('chunk-count');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.compressed !== 0
    || d.trueState.persisted !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const m = d.scenarios.find(s => s.name === 'full-registered-masked-gzip')?.manifest;
  return `# 备份回执派单登记压缩前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全登记masked内存测算原文${m?.originalBytes}B压缩体${m?.compressedBytes}B仍compressed=false未落盘,真登记0真压缩0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。压缩齐≠已压缩落盘≠已省空间≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--compress', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no compress-persist/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationCompression();
  const errs = validateReceiptDispatchRegistrationCompression(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-compression-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-compression-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const m = d.scenarios.find(s => s.name === 'full-registered-masked-gzip')?.manifest;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, manifest: m, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
