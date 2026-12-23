// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记解压前置包(回执链14单登记解压面:解压席与批准分级/算法须与压缩清单对版明文none未知整拒/字典只记dictRef名材料整拒/压缩体校验和与大小先验后解防尾随垃圾与调包/输出上限流式封顶防解压炸弹/截断损坏错算法体逐名检出/解压后大小与校验和须与清单原文对版/分块重组序号齐全有序/输出载荷白名单防明文防重码letterRef证据混入/缺单部分解压/限速/幂等/夜里离线/ack宣称,只读本地内存真算不落盘不产明文外带)｜输入=真调用receiptDispatchRegistrationCompressionGate取压缩清单+receiptDispatchRegistrationWatermarkGate重建视图载荷,node:zlib内存压缩体真解压校验｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真解压落盘、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:登记压缩只判压缩计划与清单验版(算法级别/膨胀炸弹比/分块/清单篡改),查询只判逐查,脱敏只判谁看哪级,水印只判逐行标记,加密解密只判信封面——14单登记解压面此前无一处实算(压缩体到手谁能解/算法与清单不对版/尾随垃圾brotli与zstd解压器不报错靠校验和先验/输出无上限解压炸弹/截断损坏体/分块重组缺块乱序/解压后与原文校验和对版无实算);同名件施工前文件0、开关账「备份回执派单登记解压」命中0。本包真调用上游压缩闸取清单+水印闸重建载荷,zlib只在内存真解压不落盘不外带明文,不复制压缩/水印/脱敏/查询/登记判定、不改上游本体。
// 诚实口径:解压齐≠已解压落盘≠已恢复≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);内存往返只是前置测算,真压缩体来源与落盘恢复未证;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync, brotliDecompressSync, zstdDecompressSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compressionSpecs, receiptDispatchRegistrationCompressionGate,
  compressBuffer, ALGORITHMS, MANIFEST_FIELDS, SALT_REF, AUDIENCES, LEVELS }
  from './backup-receipt-dispatch-registration-compression-precondition-2026-12-23-core.mjs';
import { receiptDispatchRegistrationWatermarkGate }
  from './backup-receipt-dispatch-registration-watermark-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'dictionarymaterial', 'dictmaterial', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { SALT_REF, AUDIENCES, LEVELS, ALGORITHMS, MANIFEST_FIELDS };
export const MODES = ['expand', 'verify'];
export const BODY_VARIANTS = ['exact', 'truncated', 'corrupt', 'trailing-garbage', 'wrong-algorithm-body'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const MAX_OUTPUT_BYTES = 1048576, MIN_OUTPUT_BYTES = 256, MAX_BOMB_RATIO = 100;
export const DECOMPRESSION_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'compressionFingerprint', 'decompressionFingerprint'];
export const OUTPUT_FIELDS = ['algorithm', 'compressedBytes', 'decompressedBytes',
  'originalChecksum', 'decompressedChecksum', 'chunkCount', 'roundtripOk'];
export const DECOMPRESSION_GATES = [
  '解压席分级:解压只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承压缩闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '算法须与压缩清单对版且在白名单gzip/brotli/zstd,明文none未知与不对版整拒,级别只作清单重建对版',
  '字典只记dictRef名须与压缩侧一致,字典材料整拒,不持有字典材料',
  '压缩体大小与校验和先验清单后才解,尾随垃圾/调包/截断在解压前逐名挡(brotli/zstd解压器不报尾随垃圾)',
  '输出上限256-1MiB流式封顶maxOutputLength,超限整拒不产部分明文,炸弹比不超100',
  '截断/损坏/错算法体解压失败逐名挡,不冒充已恢复',
  '解压后大小与校验和须与清单原文对版,漂移整拒',
  '分块重组序号0..n-1齐全有序,缺块重块乱序多块整拒',
  '输出载荷白名单7字段,不带明文/防重码/letterRef/证据,不外带明文',
  '缺单标partialDecompression部分解压不冒充全量,未知单重复单整拒,单次14限速10提案',
  '重复幂等decompressionRef异参复用覆盖挡,夜里离线挂队不测算,只前置内存真算不落盘不改状态不产生ack不外发不覆盖不删原件'];
let _specs = null;
export function decompressionSpecs() { if (_specs) return _specs;
  _specs = compressionSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      compressionFingerprint: s.compressionFingerprint };
    spec.decompressionFingerprint = sha('decompression:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function decompressCapped(algorithm, body, maxOutputBytes) {
  const opts = { maxOutputLength: maxOutputBytes };
  if (algorithm === 'gzip') return gunzipSync(body, opts);
  if (algorithm === 'brotli') return brotliDecompressSync(body, opts);
  return zstdDecompressSync(body, opts);
}
export function bodyVariantOf(algorithm, level, payload) {
  const body = compressBuffer(algorithm, level, Buffer.from(payload, 'utf8'));
  return { exact: body,
    truncated: body.subarray(0, Math.max(1, body.length - 5)),
    corrupt: (() => { const b = Buffer.from(body); b[Math.min(20, b.length - 1)] ^= 0xff; return b; })(),
    'trailing-garbage': Buffer.concat([body, Buffer.from('GARBAGE')]),
    'wrong-algorithm-body': compressBuffer(algorithm === 'gzip' ? 'brotli' : 'gzip',
      algorithm === 'gzip' ? 5 : 6, Buffer.from(payload, 'utf8')) };
}
export function receiptDispatchRegistrationDecompressionGate(input = {}) {
  const invalid = [];
  const specs = decompressionSpecs();
  const x = input.decompression ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(x ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  const mode = x.mode ?? 'expand';
  const algorithm = x.algorithm ?? 'gzip';
  const level = x.level ?? 6;
  const chunkBytes = x.chunkBytes ?? 65536;
  const maxOutputBytes = x.maxOutputBytes ?? MAX_OUTPUT_BYTES;
  const bodyVariant = x.presentedBodyVariant ?? 'exact';
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.decompressionRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('decompression-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (!BODY_VARIANTS.includes(bodyVariant)) invalid.push('body-variant-unknown:' + bodyVariant);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('decompression-seat-not-registrar:' + x.seat);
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
  if (!Number.isInteger(maxOutputBytes) || maxOutputBytes < MIN_OUTPUT_BYTES
    || maxOutputBytes > MAX_OUTPUT_BYTES)
    invalid.push('max-output-out-of-range:' + maxOutputBytes);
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
  if (x.closedClaim === true || x.decompressedClaim === true || x.recoveredClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doDecompress === true) invalid.push('execute-forbidden');
  // 上游压缩闸真调用取清单
  const compression = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, compressionRef: 'dc-up-' + (x.decompressionRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef,
    algorithm, level, chunkBytes, dictRef: x.dictRef };
  if (x.viewLevel !== 'summary') compression.slips = x.slips;
  const up = receiptDispatchRegistrationCompressionGate(
    { compression, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  const manifest = up.valid ? up.manifest : null;
  let partialDecompression = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialDecompression = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialDecompression) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  // 呈递清单对版(verify必填,expand可选)
  let verify = null;
  if (mode === 'verify' && !x.presentedManifest) invalid.push('presented-manifest-required');
  if (x.presentedManifest && manifest) {
    const p = x.presentedManifest, mismatched = [];
    for (const f of MANIFEST_FIELDS) if (p[f] !== manifest[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!MANIFEST_FIELDS.includes(k)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.algorithm && p.algorithm !== algorithm)
      invalid.push('algorithm-manifest-mismatch:' + p.algorithm + '!=' + algorithm);
    if (typeof p.originalBytes === 'number' && p.originalBytes > MAX_OUTPUT_BYTES)
      invalid.push('presented-original-too-large');
    if (typeof p.originalBytes === 'number' && typeof p.compressedBytes === 'number'
      && p.compressedBytes > 0 && p.originalBytes / p.compressedBytes > MAX_BOMB_RATIO)
      invalid.push('presented-bomb-ratio-over-limit');
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  // 分块重组序号对版
  if (manifest && x.presentedChunks !== undefined) {
    const want = Array.from({ length: manifest.chunkCount }, (_, i) => i);
    if (!Array.isArray(x.presentedChunks)
      || JSON.stringify(x.presentedChunks) !== JSON.stringify(want))
      invalid.push('chunk-reassembly-mismatch');
  }
  const queued = input.night === true || input.offline === true;
  // 内存真解压:水印闸重建载荷->压缩体->校验和先验->封顶解压->原文对版,不落盘不外带明文
  let expansion = null;
  if (up.valid && manifest && BODY_VARIANTS.includes(bodyVariant)
    && Number.isInteger(maxOutputBytes) && maxOutputBytes >= MIN_OUTPUT_BYTES
    && maxOutputBytes <= MAX_OUTPUT_BYTES) {
    const watermark = { seat: REGISTRAR, approverSeat: 'commander',
      purpose: x.purpose, watermarkRef: 'dc-wm-' + (x.decompressionRef ?? 'x'),
      level: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
    if (x.viewLevel !== 'summary') watermark.slips = x.slips;
    const wm = receiptDispatchRegistrationWatermarkGate(
      { watermark, registrations: input.registrations, completed: input.completed });
    if (!wm.valid) invalid.push('watermark-upstream-invalid');
    else {
      const payload = x.viewLevel === 'summary'
        ? JSON.stringify({ summary: wm.summary, summaryMark: wm.summaryMark })
        : JSON.stringify(wm.rows);
      const body = bodyVariantOf(algorithm, level, payload)[bodyVariant];
      if (body.length !== manifest.compressedBytes
        || sha(body).slice(0, 12) !== manifest.compressedChecksum)
        invalid.push('presented-body-checksum-mismatch:' + bodyVariant);
      else {
        try {
          const out = decompressCapped(algorithm, body, maxOutputBytes);
          const decompressedChecksum = sha(out).slice(0, 12);
          if (out.length !== manifest.originalBytes)
            invalid.push('decompressed-size-mismatch');
          if (decompressedChecksum !== manifest.originalChecksum)
            invalid.push('decompressed-checksum-mismatch');
          expansion = { algorithm, compressedBytes: body.length,
            decompressedBytes: out.length,
            originalChecksum: manifest.originalChecksum, decompressedChecksum,
            chunkCount: manifest.chunkCount,
            roundtripOk: out.equals(Buffer.from(payload, 'utf8')) };
          if (!expansion.roundtripOk) invalid.push('roundtrip-mismatch');
        } catch (e) {
          invalid.push(e.code === 'ERR_BUFFER_TOO_LARGE'
            ? 'output-cap-exceeded' : 'decompress-failed:' + (e.code ?? 'error'));
        }
      }
    }
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    algorithm, level, chunkBytes, maxOutputBytes, bodyVariant,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '', outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenDecompressions ?? {};
  if (x.decompressionRef && seenRefs[x.decompressionRef]) {
    if (seenRefs[x.decompressionRef] === sig) duplicates = 1;
    else invalid.push('decompression-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialDecompression: active ? partialDecompression : false,
    manifest: active ? manifest : null,
    expansion: active ? expansion : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    decompressed: false, recovered: false, persisted: false,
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
const KEYS = () => decompressionSpecs().map(s => s.nodeKey);
const ALL = () => decompressionSpecs().map(s => s.slipNo);
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-decompression',
    decompressionRef: 'dc1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    algorithm: 'gzip', level: 6, chunkBytes: 65536, slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { decompression: merged, registrations, completed };
};
const planManifest = (extra = {}, registrations = FULL(), completed) =>
  receiptDispatchRegistrationDecompressionGate(C(extra, registrations, completed)).manifest;
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationDecompressionGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialDecompression: r.partialDecompression,
      manifest: r.manifest, expansion: r.expansion, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      decompressed: r.decompressed, recovered: r.recovered, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'expand', 'masked', 'liudi-s1',
    'reg-decompression', SALT_REF, 'gzip', 6, 65536, MAX_OUTPUT_BYTES, 'exact',
    [...ALL()].sort().join(','), OUTPUT_FIELDS.join(',')]);
  const baseManifest = planManifest();
  const presentedOf = m => Object.fromEntries(MANIFEST_FIELDS.map(f => [f, m[f]]));
  const chunkManifest = planManifest({ chunkBytes: 1024 });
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
    S('chunk-min-reassembly', C({ chunkBytes: 1024,
      presentedChunks: Array.from({ length: chunkManifest.chunkCount }, (_, i) => i) })),
    S('chunk-max', C({ chunkBytes: 262144, presentedChunks: [0] })),
    S('dictref-named', C({ dictRef: 'dictref:liudi-s5-reg-v1' })),
    S('output-fields-subset', C({ outputFields: ['algorithm', 'decompressedBytes'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('cap-exact', C({ maxOutputBytes: baseManifest.originalBytes })),
    S('verify-exact', C({ mode: 'verify', presentedManifest: presentedOf(baseManifest) })),
    S('duplicate-idempotent', { ...C(), seenDecompressions: { dc1: sigFull } }),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
    S('upstream-invalid', C({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('decompression-seat-wrong', C({ seat: 'liudi-s1' })),
    S('approver-wrong', C({ approverSeat: 'liudi-s1' })),
    S('self-approve', C({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = C(); delete i.decompression.approverSeat; return i; })()),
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
    S('mode-invalid', C({ mode: 'inflate' })),
    S('purpose-missing', (() => { const i = C(); delete i.decompression.purpose; return i; })()),
    S('ref-missing', (() => { const i = C(); delete i.decompression.decompressionRef; return i; })()),
    S('saltref-missing', (() => { const i = C(); delete i.decompression.saltRef; return i; })()),
    S('saltref-unknown', C({ saltRef: 'saltref:other-v9' })),
    S('algorithm-none', C({ algorithm: 'none' })),
    S('algorithm-unknown', C({ algorithm: 'lz4' })),
    S('gzip-level-0', C({ level: 0 })),
    S('gzip-level-10', C({ level: 10 })),
    S('brotli-level-12', C({ algorithm: 'brotli', level: 12 })),
    S('zstd-level-20', C({ algorithm: 'zstd', level: 20 })),
    S('level-fraction', C({ level: 6.5 })),
    S('cap-too-small-range', C({ maxOutputBytes: 128 })),
    S('cap-over-max', C({ maxOutputBytes: 2097152 })),
    S('cap-below-payload', C({ maxOutputBytes: 1024 })),
    S('cap-fraction', C({ maxOutputBytes: 4096.5 })),
    S('body-truncated', C({ presentedBodyVariant: 'truncated' })),
    S('body-corrupt', C({ presentedBodyVariant: 'corrupt' })),
    S('body-trailing-garbage', C({ presentedBodyVariant: 'trailing-garbage' })),
    S('body-trailing-brotli', C({ algorithm: 'brotli', level: 5,
      presentedBodyVariant: 'trailing-garbage' })),
    S('body-trailing-zstd', C({ algorithm: 'zstd', level: 3,
      presentedBodyVariant: 'trailing-garbage' })),
    S('body-wrong-algorithm', C({ presentedBodyVariant: 'wrong-algorithm-body' })),
    S('body-variant-unknown', C({ presentedBodyVariant: 'swapped' })),
    S('chunk-missing', C({ chunkBytes: 1024, presentedChunks: [0, 1] })),
    S('chunk-duplicate', C({ chunkBytes: 1024, presentedChunks: [0, 0, 2] })),
    S('chunk-out-of-order', C({ chunkBytes: 1024, presentedChunks: [1, 0, 2] })),
    S('chunk-extra', C({ chunkBytes: 1024, presentedChunks: [0, 1, 2, 3] })),
    S('dictref-not-name', C({ dictRef: 'raw-dictionary' })),
    S('dictionary-material-field', C({ dictionaryMaterial: 'x' })),
    S('plaintext-field', C({ plaintext: 'x' })),
    S('output-field-antidupe', C({ outputFields: ['algorithm', 'antiDupeCode'] })),
    S('output-field-letterref', C({ outputFields: ['algorithm', 'letterRef'] })),
    S('output-field-evidence', C({ outputFields: ['algorithm', 'evidence'] })),
    S('output-field-plaintext', C({ outputFields: ['algorithm', 'plaintext'] })),
    S('summary-with-slips', C({ viewLevel: 'summary', audience: 'james', slips: ALL() })),
    S('slips-missing', (() => { const i = C(); delete i.decompression.slips; return i; })()),
    S('slips-empty', C({ slips: [] })),
    S('slips-over-cap', C({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', C({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', C({ slips: [ALL()[0], ALL()[0]] })),
    S('verify-presented-missing', C({ mode: 'verify' })),
    S('verify-checksum-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), originalChecksum: 'deadbeef0000' } })),
    S('verify-size-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest),
        originalBytes: baseManifest.originalBytes + 1 } })),
    S('verify-algorithm-mismatch', C({ mode: 'verify',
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
    S('ref-reused-different', { ...C(), seenDecompressions: { dc1: 'other-sig' } }),
    S('persist-claim', C({ persistClaim: true })),
    S('ack-claim', C({ ackClaim: true })),
    S('decompressed-claim', C({ decompressedClaim: true })),
    S('recovered-claim', C({ recoveredClaim: true })),
    S('execute-claim', C({ doDecompress: true })),
    S('overwrite-claim', C({ overwriteClaim: true })),
    S('delete-claim', C({ deleteClaim: true })),
    S('credential-key', { ...C(), apiToken: 'x' }),
    S('claim-closed', { ...C(), claim: 'closed' }),
    S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationDecompression() {
  const specs = decompressionSpecs();
  const totalFingerprint = sha(specs.map(s => s.decompressionFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-decompression-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: DECOMPRESSION_FIELDS, outputFields: OUTPUT_FIELDS,
    manifestFields: MANIFEST_FIELDS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES, saltRef: SALT_REF,
    algorithms: ALGORITHMS, bodyVariants: BODY_VARIANTS,
    limits: { maxOutputBytes: MAX_OUTPUT_BYTES, minOutputBytes: MIN_OUTPUT_BYTES,
      maxBombRatio: MAX_BOMB_RATIO },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: DECOMPRESSION_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, decompressed: 0, recovered: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      decompressed: false, recovered: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'decompression-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'algorithm-none', 'algorithm-unknown',
  'gzip-level-0', 'gzip-level-10', 'brotli-level-12', 'zstd-level-20',
  'level-fraction', 'cap-too-small-range', 'cap-over-max', 'cap-below-payload',
  'cap-fraction', 'body-truncated', 'body-corrupt', 'body-trailing-garbage',
  'body-trailing-brotli', 'body-trailing-zstd', 'body-wrong-algorithm',
  'body-variant-unknown', 'chunk-missing', 'chunk-duplicate', 'chunk-out-of-order',
  'chunk-extra', 'dictref-not-name', 'dictionary-material-field', 'plaintext-field',
  'output-field-antidupe', 'output-field-letterref', 'output-field-evidence',
  'output-field-plaintext', 'summary-with-slips', 'slips-missing', 'slips-empty',
  'slips-over-cap', 'slip-unknown', 'slip-duplicate', 'verify-presented-missing',
  'verify-checksum-tampered', 'verify-size-tampered', 'verify-algorithm-mismatch',
  'verify-extra-field', 'verify-bomb-claim', 'verify-oversize-claim',
  'external-destination', 'rate-limit', 'ref-reused-different', 'persist-claim',
  'ack-claim', 'decompressed-claim', 'recovered-claim', 'execute-claim',
  'overwrite-claim', 'delete-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationDecompression(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 7 || d.manifestFields.length !== 7
    || d.gates.length !== 12
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.decompressionFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.decompressionFingerprint === s.compressionFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialDecompression !== partial
      || s.decompressed !== false || s.recovered !== false || s.closed !== false) errs.push(n); };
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
  ok('chunk-min-reassembly', 11, 11, 3, false);
  ok('chunk-max', 11, 11, 3, false);
  ok('dictref-named', 11, 11, 3, false);
  ok('output-fields-subset', 11, 11, 3, false);
  ok('rate-boundary', 11, 11, 3, false);
  ok('cap-exact', 11, 11, 3, false);
  ok('verify-exact', 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const e = sc['full-registered-masked-gzip']?.expansion;
  const m = sc['full-registered-masked-gzip']?.manifest;
  if (!e || !m || e.algorithm !== 'gzip' || !e.roundtripOk
    || e.decompressedBytes !== m.originalBytes
    || e.compressedBytes !== m.compressedBytes
    || e.decompressedChecksum !== m.originalChecksum
    || e.originalChecksum !== m.originalChecksum
    || sc['full-registered-masked-gzip']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked-gzip']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('expansion-state');
  for (const n of ['brotli-11', 'zstd-3', 'gzip-9', 'summary-james', 'cap-exact']) {
    const ee = sc[n]?.expansion;
    if (!ee || !ee.roundtripOk || ee.decompressedChecksum !== ee.originalChecksum)
      errs.push('expansion:' + n);
  }
  if (sc['chunk-min-reassembly']?.expansion?.chunkCount
      !== Math.ceil(sc['chunk-min-reassembly'].manifest.originalBytes / 1024))
    errs.push('chunk-count');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.decompressed !== 0
    || d.trueState.recovered !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const e = d.scenarios.find(s => s.name === 'full-registered-masked-gzip')?.expansion;
  return `# 备份回执派单登记解压前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全登记masked内存测算压缩体${e?.compressedBytes}B解压${e?.decompressedBytes}B校验和对版仍decompressed=false未落盘,真登记0真解压0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。解压齐≠已解压落盘≠已恢复≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--decompress', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send', '--recover'].includes(x))) {
    console.error('refused: precondition only, no decompress-persist/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationDecompression();
  const errs = validateReceiptDispatchRegistrationDecompression(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-decompression-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-decompression-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const e = d.scenarios.find(s => s.name === 'full-registered-masked-gzip')?.expansion;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, expansion: e, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
