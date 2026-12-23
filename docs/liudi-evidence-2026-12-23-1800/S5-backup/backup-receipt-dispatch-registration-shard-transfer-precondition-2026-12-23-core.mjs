// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记分片传输前置包(回执链14单登记分片传输面:传输席与批准分级/载荷序列化钉版/分片大小范围与片数上限/逐片序号偏移大小校验和绑定清单/重组缺片重片乱序多片截断损坏逐名检出/乱序按序号重组对版/整包校验和与总大小对版/单片与整包上限防放大/清单呈递篡改逐名挡/输出载荷白名单不带分片内容/缺单部分传输/限速/幂等/夜里离线/ack宣称,只读本地内存真分片重组不真传输不落盘不外带内容)｜输入=真调用receiptDispatchRegistrationWatermarkGate取视图行,内存序列化-分片-重组-校验和往返对版｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真传输、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:登记格式转换只判格式往返,压缩解压只判字节体积与炸弹,导出只判整批出包,查询只判逐查,脱敏只判谁看哪级,水印只判逐行标记——14单登记分片传输面此前无一处实算(大载荷切几片每片多大/逐片校验和与偏移怎样绑定/缺片重片乱序多片怎样检出/截断尾片与损坏片怎样挡/重组后整包校验和对版/片数放大与单片上限无实算);同名件施工前文件0、开关账「备份回执派单登记分片」命中0(ERP同名件判ERP单、truepack分片完整性判真包,不混)。本包真调用上游水印闸取视图行,内存真分片重组不真传输不落盘不外带内容,不复制水印/脱敏/查询/登记判定、不改上游本体。
// 诚实口径:分片齐≠已传输≠已送达≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);内存分片重组只是前置测算,真通道送达与对端重组未证;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatConversionSpecs }
  from './backup-receipt-dispatch-registration-format-conversion-precondition-2026-12-23-core.mjs';
import { receiptDispatchRegistrationWatermarkGate, SALT_REF, AUDIENCES, LEVELS }
  from './backup-receipt-dispatch-registration-watermark-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { SALT_REF, AUDIENCES, LEVELS };
export const MODES = ['plan', 'verify'];
export const SHARD_VARIANTS = ['exact', 'reordered', 'missing', 'duplicate', 'corrupt', 'extra', 'truncated-last', 'swapped-content'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const MIN_CHUNK_BYTES = 128, MAX_CHUNK_BYTES = 262144;
export const MAX_SHARDS = 1024, MAX_PAYLOAD_BYTES = 1048576;
export const SHARD_TRANSFER_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'formatConversionFingerprint', 'shardTransferFingerprint'];
export const MANIFEST_FIELDS = ['payloadBytes', 'chunkBytes', 'shardCount',
  'lastShardBytes', 'payloadChecksum', 'shardChecksumsChecksum'];
export const OUTPUT_FIELDS = ['payloadBytes', 'chunkBytes', 'shardCount',
  'lastShardBytes', 'maxShardBytes', 'reassemblyOk', 'rowCount'];
export const SHARD_TRANSFER_GATES = [
  '传输席分级:分片只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承水印闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '载荷序列化钉版json无BOM,整包大小与校验和绑定清单,载荷不超1MiB',
  '分片大小128-262144字节整数,片数向上取整且不超1024防分片放大,尾片大小对版',
  '逐片绑定序号偏移大小校验和,序号0..n-1齐全,缺片重片多片整拒逐名',
  '乱序到达按序号重组对版不算损坏,内容调包/损坏片校验和逐名检出整拒',
  '尾片截断与任一片大小漂移整拒,重组后整包大小校验和须与清单对版',
  '清单绑定载荷大小片大小片数尾片大小整包校验和逐片校验和总校验和,呈递篡改逐名挡',
  '输出载荷白名单7字段,不带分片内容/防重码/letterRef/证据,不外带内容',
  '缺单标partialShardTransfer部分传输不冒充全量,未知单重复单整拒,单次14限速10提案',
  '重复幂等shardTransferRef异参复用覆盖挡,夜里离线挂队不测算',
  '只前置内存真算不真传输不落盘不改状态不产生ack不外发不覆盖不删原件,送达宣称整拒'];
let _specs = null;
export function shardTransferSpecs() { if (_specs) return _specs;
  _specs = formatConversionSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      formatConversionFingerprint: s.formatConversionFingerprint };
    spec.shardTransferFingerprint = sha('shard-transfer:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function splitPayload(buf, chunkBytes) {
  if (!Number.isInteger(chunkBytes) || chunkBytes < MIN_CHUNK_BYTES
    || chunkBytes > MAX_CHUNK_BYTES) throw new Error('chunk-bytes-out-of-range');
  const shards = [];
  for (let off = 0, i = 0; off < buf.length || (buf.length === 0 && i === 0); off += chunkBytes, i++) {
    const data = buf.subarray(off, Math.min(buf.length, off + chunkBytes));
    shards.push({ index: i, offset: off, bytes: data.length,
      checksum: sha(data).slice(0, 12), data });
    if (buf.length === 0) break;
  }
  if (shards.length > MAX_SHARDS) throw new Error('shard-count-over-limit');
  return shards;
}
export function reassembleShards(shards, manifest) {
  const seen = new Map();
  for (const s of shards) {
    if (seen.has(s.index)) throw new Error('duplicate-shard:' + s.index);
    seen.set(s.index, s);
  }
  for (let i = 0; i < manifest.shardCount; i++)
    if (!seen.has(i)) throw new Error('missing-shard:' + i);
  if (seen.size > manifest.shardCount) throw new Error('extra-shard');
  const parts = [];
  for (let i = 0; i < manifest.shardCount; i++) {
    const s = seen.get(i);
    const expectBytes = i < manifest.shardCount - 1 ? manifest.chunkBytes : manifest.lastShardBytes;
    if (s.data.length !== expectBytes) throw new Error('shard-size-mismatch:' + i);
    if (sha(s.data).slice(0, 12) !== s.checksum) throw new Error('shard-checksum-mismatch:' + i);
    parts.push(s.data);
  }
  const buf = Buffer.concat(parts);
  if (buf.length !== manifest.payloadBytes) throw new Error('payload-size-mismatch');
  if (sha(buf).slice(0, 12) !== manifest.payloadChecksum) throw new Error('payload-checksum-mismatch');
  return buf;
}
export function shardVariantOf(shards, variant) {
  const copy = shards.map(s => ({ ...s, data: Buffer.from(s.data) }));
  if (variant === 'exact') return copy;
  if (variant === 'reordered') return copy.reverse();
  if (variant === 'missing') return copy.slice(1);
  if (variant === 'duplicate') return [...copy, { ...copy[0], data: Buffer.from(copy[0].data) }];
  if (variant === 'corrupt') { if (copy[0].data.length) copy[0].data[0] ^= 0xff; return copy; }
  if (variant === 'extra') return [...copy, { index: copy.length, offset: 0, bytes: 1,
    checksum: sha(Buffer.from([0])).slice(0, 12), data: Buffer.from([0]) }];
  if (variant === 'truncated-last') { const last = copy[copy.length - 1];
    last.data = last.data.subarray(0, Math.max(0, last.data.length - 1)); return copy; }
  // swapped-content:两片内容互换但保留各自校验和,逐片校验和检出
  if (copy.length > 1) { const t = copy[0].data; copy[0].data = copy[1].data; copy[1].data = t; }
  return copy;
}
export function receiptDispatchRegistrationShardTransferGate(input = {}) {
  const invalid = [];
  const specs = shardTransferSpecs();
  const x = input.shardTransfer ?? {};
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
  const chunkBytes = x.chunkBytes ?? 512;
  const variant = x.presentedShardVariant ?? 'exact';
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.shardTransferRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('shard-transfer-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (!SHARD_VARIANTS.includes(variant)) invalid.push('shard-variant-unknown:' + variant);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('shard-transfer-seat-not-registrar:' + x.seat);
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
  if (!Number.isInteger(chunkBytes) || chunkBytes < MIN_CHUNK_BYTES || chunkBytes > MAX_CHUNK_BYTES)
    invalid.push('chunk-bytes-out-of-range:' + chunkBytes);
  if (x.encoding !== undefined && x.encoding !== 'utf-8')
    invalid.push('encoding-not-utf8:' + x.encoding);
  if (x.bom === true) invalid.push('bom-forbidden');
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
  if (x.closedClaim === true || x.transferredClaim === true || x.deliveredClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doTransfer === true) invalid.push('execute-forbidden');
  const watermark = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, watermarkRef: 'st-wm-' + (x.shardTransferRef ?? 'x'),
    level: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') watermark.slips = x.slips;
  const up = receiptDispatchRegistrationWatermarkGate(
    { watermark, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialShardTransfer = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialShardTransfer = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialShardTransfer) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  const queued = input.night === true || input.offline === true;
  let transfer = null, manifest = null, verify = null;
  if (up.valid && Number.isInteger(chunkBytes) && chunkBytes >= MIN_CHUNK_BYTES
    && chunkBytes <= MAX_CHUNK_BYTES && SHARD_VARIANTS.includes(variant)) {
    const rows = x.viewLevel === 'summary'
      ? [{ ...up.summary, summaryMark: up.summaryMark }] : up.rows;
    try {
      const payload = Buffer.from(JSON.stringify(rows), 'utf8');
      if (payload.length > MAX_PAYLOAD_BYTES) invalid.push('payload-too-large');
      const shards = splitPayload(payload, chunkBytes);
      manifest = { payloadBytes: payload.length, chunkBytes,
        shardCount: shards.length,
        lastShardBytes: shards[shards.length - 1].bytes,
        payloadChecksum: sha(payload).slice(0, 12),
        shardChecksumsChecksum: sha(shards.map(s => s.checksum).join('|')).slice(0, 12) };
      const presented = shardVariantOf(shards, variant);
      let reassemblyOk = false;
      try {
        const back = reassembleShards(presented, manifest);
        reassemblyOk = back.equals(payload);
        if (!reassemblyOk) invalid.push('reassembly-mismatch');
      } catch (e) { invalid.push('presented-shards-mismatch:' + variant + ':' + e.message); }
      transfer = { payloadBytes: payload.length, chunkBytes,
        shardCount: shards.length, lastShardBytes: manifest.lastShardBytes,
        maxShardBytes: Math.max(...shards.map(s => s.bytes)),
        reassemblyOk, rowCount: rows.length };
    } catch (e) { invalid.push('shard-plan-failed:' + e.message); }
  }
  if (mode === 'verify' && !x.presentedManifest) invalid.push('presented-manifest-required');
  if (x.presentedManifest && manifest) {
    const p = x.presentedManifest, mismatched = [];
    for (const f of MANIFEST_FIELDS) if (p[f] !== manifest[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!MANIFEST_FIELDS.includes(k)) invalid.push('presented-field-not-whitelisted:' + k);
    if (typeof p.payloadBytes === 'number' && p.payloadBytes > MAX_PAYLOAD_BYTES)
      invalid.push('presented-payload-too-large');
    if (typeof p.shardCount === 'number' && p.shardCount > MAX_SHARDS)
      invalid.push('presented-shard-count-over-limit');
    if (typeof p.chunkBytes === 'number'
      && (p.chunkBytes < MIN_CHUNK_BYTES || p.chunkBytes > MAX_CHUNK_BYTES))
      invalid.push('presented-chunk-out-of-range');
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    chunkBytes, variant,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '', outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenShardTransfers ?? {};
  if (x.shardTransferRef && seenRefs[x.shardTransferRef]) {
    if (seenRefs[x.shardTransferRef] === sig) duplicates = 1;
    else invalid.push('shard-transfer-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialShardTransfer: active ? partialShardTransfer : false,
    manifest: active ? manifest : null,
    transfer: active ? transfer : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    transferred: false, delivered: false, persisted: false,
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
const KEYS = () => shardTransferSpecs().map(s => s.nodeKey);
const ALL = () => shardTransferSpecs().map(s => s.slipNo);
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-shard-transfer',
    shardTransferRef: 'st1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    chunkBytes: 512, slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { shardTransfer: merged, registrations, completed };
};
const planManifest = (extra = {}, registrations = FULL(), completed) =>
  receiptDispatchRegistrationShardTransferGate(C(extra, registrations, completed)).manifest;
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationShardTransferGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialShardTransfer: r.partialShardTransfer,
      manifest: r.manifest, transfer: r.transfer, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      transferred: r.transferred, delivered: r.delivered, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'plan', 'masked', 'liudi-s1',
    'reg-shard-transfer', SALT_REF, 512, 'exact',
    [...ALL()].sort().join(','), OUTPUT_FIELDS.join(',')]);
  const baseManifest = planManifest();
  const presentedOf = m => Object.fromEntries(MANIFEST_FIELDS.map(f => [f, m[f]]));
  const list = [
    S('full-registered-masked-512', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: ALL().slice(0, 3) })),
    S('full-commander-512', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james-512', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander-128', C({ viewLevel: 'summary', audience: 'commander', chunkBytes: 128 })),
    S('chunk-128', C({ chunkBytes: 128 })),
    S('chunk-256', C({ chunkBytes: 256 })),
    S('chunk-1024', C({ chunkBytes: 1024 })),
    S('chunk-262144-single', C({ chunkBytes: 262144 })),
    S('reordered-reassembly', C({ presentedShardVariant: 'reordered' })),
    S('full-reordered', C({ viewLevel: 'full', audience: 'commander',
      presentedShardVariant: 'reordered', chunkBytes: 256 })),
    S('output-fields-subset', C({ outputFields: ['payloadBytes', 'shardCount'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedManifest: presentedOf(baseManifest) })),
    S('duplicate-idempotent', { ...C(), seenShardTransfers: { st1: sigFull } }),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
    S('upstream-invalid', C({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('shard-transfer-seat-wrong', C({ seat: 'liudi-s1' })),
    S('approver-wrong', C({ approverSeat: 'liudi-s1' })),
    S('self-approve', C({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = C(); delete i.shardTransfer.approverSeat; return i; })()),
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
    S('mode-invalid', C({ mode: 'stream' })),
    S('purpose-missing', (() => { const i = C(); delete i.shardTransfer.purpose; return i; })()),
    S('ref-missing', (() => { const i = C(); delete i.shardTransfer.shardTransferRef; return i; })()),
    S('saltref-missing', (() => { const i = C(); delete i.shardTransfer.saltRef; return i; })()),
    S('saltref-unknown', C({ saltRef: 'saltref:other-v9' })),
    S('chunk-too-small', C({ chunkBytes: 64 })),
    S('chunk-too-large', C({ chunkBytes: 524288 })),
    S('chunk-fractional', C({ chunkBytes: 512.5 })),
    S('chunk-zero', C({ chunkBytes: 0 })),
    S('encoding-utf16', C({ encoding: 'utf-16' })),
    S('bom-claim', C({ bom: true })),
    S('variant-missing-shard', C({ presentedShardVariant: 'missing' })),
    S('variant-duplicate-shard', C({ presentedShardVariant: 'duplicate' })),
    S('variant-corrupt-shard', C({ presentedShardVariant: 'corrupt' })),
    S('variant-extra-shard', C({ presentedShardVariant: 'extra' })),
    S('variant-truncated-last', C({ presentedShardVariant: 'truncated-last' })),
    S('variant-swapped-content', C({ presentedShardVariant: 'swapped-content' })),
    S('variant-unknown', C({ presentedShardVariant: 'shuffled' })),
    S('output-field-antidupe', C({ outputFields: ['payloadBytes', 'antiDupeCode'] })),
    S('output-field-letterref', C({ outputFields: ['payloadBytes', 'letterRef'] })),
    S('output-field-evidence', C({ outputFields: ['payloadBytes', 'evidence'] })),
    S('output-field-shards', C({ outputFields: ['payloadBytes', 'shards'] })),
    S('summary-with-slips', C({ viewLevel: 'summary', audience: 'james', slips: ALL() })),
    S('slips-missing', (() => { const i = C(); delete i.shardTransfer.slips; return i; })()),
    S('slips-empty', C({ slips: [] })),
    S('slips-over-cap', C({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', C({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', C({ slips: [ALL()[0], ALL()[0]] })),
    S('verify-presented-missing', C({ mode: 'verify' })),
    S('verify-checksum-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), payloadChecksum: 'deadbeef0000' } })),
    S('verify-shardcount-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), shardCount: baseManifest.shardCount + 1 } })),
    S('verify-chunk-tampered', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), chunkBytes: 256 } })),
    S('verify-extra-field', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), antiDupeCode: 'x' } })),
    S('verify-oversize-claim', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), payloadBytes: 2097152 } })),
    S('verify-shard-amplification-claim', C({ mode: 'verify',
      presentedManifest: { ...presentedOf(baseManifest), shardCount: 2048 } })),
    S('external-destination', C({ destination: 'public-web' })),
    S('rate-limit', C({ rateCount: 11 })),
    S('ref-reused-different', { ...C(), seenShardTransfers: { st1: 'other-sig' } }),
    S('persist-claim', C({ persistClaim: true })),
    S('ack-claim', C({ ackClaim: true })),
    S('transferred-claim', C({ transferredClaim: true })),
    S('delivered-claim', C({ deliveredClaim: true })),
    S('execute-claim', C({ doTransfer: true })),
    S('overwrite-claim', C({ overwriteClaim: true })),
    S('delete-claim', C({ deleteClaim: true })),
    S('credential-key', { ...C(), apiToken: 'x' }),
    S('claim-closed', { ...C(), claim: 'closed' }),
    S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationShardTransfer() {
  const specs = shardTransferSpecs();
  const totalFingerprint = sha(specs.map(s => s.shardTransferFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-shard-transfer-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: SHARD_TRANSFER_FIELDS, outputFields: OUTPUT_FIELDS,
    manifestFields: MANIFEST_FIELDS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES, saltRef: SALT_REF,
    shardVariants: SHARD_VARIANTS,
    limits: { minChunkBytes: MIN_CHUNK_BYTES, maxChunkBytes: MAX_CHUNK_BYTES,
      maxShards: MAX_SHARDS, maxPayloadBytes: MAX_PAYLOAD_BYTES },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: SHARD_TRANSFER_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, transferred: 0, delivered: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      transferred: false, delivered: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'shard-transfer-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'chunk-too-small', 'chunk-too-large',
  'chunk-fractional', 'chunk-zero', 'encoding-utf16', 'bom-claim',
  'variant-missing-shard', 'variant-duplicate-shard', 'variant-corrupt-shard',
  'variant-extra-shard', 'variant-truncated-last', 'variant-swapped-content',
  'variant-unknown', 'output-field-antidupe', 'output-field-letterref',
  'output-field-evidence', 'output-field-shards', 'summary-with-slips', 'slips-missing',
  'slips-empty', 'slips-over-cap', 'slip-unknown', 'slip-duplicate',
  'verify-presented-missing', 'verify-checksum-tampered', 'verify-shardcount-tampered',
  'verify-chunk-tampered', 'verify-extra-field', 'verify-oversize-claim',
  'verify-shard-amplification-claim', 'external-destination', 'rate-limit',
  'ref-reused-different', 'persist-claim', 'ack-claim', 'transferred-claim',
  'delivered-claim', 'execute-claim', 'overwrite-claim', 'delete-claim',
  'credential-key', 'claim-closed', 'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationShardTransfer(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 7 || d.manifestFields.length !== 6
    || d.gates.length !== 12 || d.shardVariants.length !== 8
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.shardTransferFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.shardTransferFingerprint === s.formatConversionFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialShardTransfer !== partial
      || s.transferred !== false || s.delivered !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked-512', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander-512', 14, 14, 0, false);
  ok('summary-james-512', 0, 0, 0, false);
  ok('summary-commander-128', 0, 0, 0, false);
  ok('chunk-128', 11, 11, 3, false);
  ok('chunk-256', 11, 11, 3, false);
  ok('chunk-1024', 11, 11, 3, false);
  ok('chunk-262144-single', 11, 11, 3, false);
  ok('reordered-reassembly', 11, 11, 3, false);
  ok('full-reordered', 14, 14, 0, false);
  ok('output-fields-subset', 11, 11, 3, false);
  ok('rate-boundary', 11, 11, 3, false);
  ok('verify-exact', 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const t = sc['full-registered-masked-512']?.transfer;
  const m = sc['full-registered-masked-512']?.manifest;
  if (!t || !m || !t.reassemblyOk || t.rowCount !== 11
    || t.payloadBytes !== m.payloadBytes || t.shardCount !== m.shardCount
    || t.chunkBytes !== 512 || t.maxShardBytes !== 512
    || m.shardCount !== Math.ceil(m.payloadBytes / 512)
    || m.lastShardBytes !== m.payloadBytes - 512 * (m.shardCount - 1)
    || sc['full-registered-masked-512']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked-512']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('transfer-state');
  for (const n of ['chunk-128', 'chunk-256', 'chunk-1024', 'chunk-262144-single',
    'reordered-reassembly', 'full-commander-512', 'summary-james-512', 'full-reordered']) {
    const tt = sc[n]?.transfer;
    if (!tt || !tt.reassemblyOk) errs.push('transfer:' + n);
  }
  if (sc['chunk-262144-single']?.transfer?.shardCount !== 1) errs.push('single-shard');
  if (!(sc['chunk-128']?.transfer?.shardCount > sc['chunk-1024']?.transfer?.shardCount))
    errs.push('shard-count-order');
  if (sc['full-commander-512']?.transfer?.rowCount !== 14) errs.push('full-shape');
  if (sc['summary-james-512']?.transfer?.rowCount !== 1
    || sc['summary-james-512']?.transfer?.shardCount !== 1) errs.push('summary-shape');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james-512']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.transferred !== 0
    || d.trueState.delivered !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const t = d.scenarios.find(s => s.name === 'full-registered-masked-512')?.transfer;
  return `# 备份回执派单登记分片传输前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全登记masked内存测算载荷${t?.payloadBytes}B切${t?.shardCount}片(每片${t?.chunkBytes}B)重组对版仍transferred=false未真传输,真登记0真传输0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。分片齐≠已传输≠已送达≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--transfer', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no transfer/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationShardTransfer();
  const errs = validateReceiptDispatchRegistrationShardTransfer(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-shard-transfer-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-shard-transfer-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const t = d.scenarios.find(s => s.name === 'full-registered-masked-512')?.transfer;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, transfer: t, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
