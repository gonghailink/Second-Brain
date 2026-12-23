// 套餐派单登记压缩前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记水印 watermarkSpecs()/
//        receiptDispatchRegistrationWatermarkGate()/manifestFor()/
//        RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、登记查询
//        deriveStates() 与登记 slips() 依赖边——13单S6-ORD-R01
//        ..R13、预期回执363封（不与台账36封混计，价格1封链外
//        单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；压缩仅
//        SIM-ONLY 本地内存真算字节与往返校验不落盘（真登记0真
//        压缩0，不持有字典材料不外发，内存字节不证明已省空间）；
//        price=null；不复制水印/脱敏/查询/登记判定不改上游本体
//        （7,522,363B未动），只判13单登记压缩面，视图行真调用
//        上游水印闸取、清单 manifestFor 真算、依赖边 slips()真取
//  输出：压缩规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/水印指纹/压缩策略/清单白名单/压缩
//        指纹），预期回执363封；压缩闸12闸提案（压缩只认
//        liudi-s6、批准只认指挥官approve非附条件+独立letterRef
//        不复用compressionRef、自批挡；受众指挥官/James/其余五
//        席，公开未知本席自发挡；级别承水印闸full只指挥官、
//        masked只其余五席、James只summary，级别受众不对版整
//        拒；算法白名单gzip1-9/brotli0-11/zstd1-19，明文none
//        与未知算法/级别越界整拒；字典只记名pkg-reg-
//        compression-dict-ref-v1，字典材料整拒；原文与压缩体校
//        验和绑定清单、呈递清单逐项重算对版篡改逐名挡；膨胀
//        上限压缩体不超原文1.1倍加64字节帧头容差；解压炸弹
//        比原文/压缩体不超100且原文不超1MiB；分块1024-
//        262144字节块数向上取整；清单白名单7字段不带防重码/
//        letterRef/证据/明文；缺单标partialCompression；整批
//        一错全拒；原因+用途必填；载荷白名单7字段；单次上限
//        13单、限速10；夜里离线挂队不测算；重复幂等
//        compressionRef异参复用挡；只读不改状态不产生ack不宣
//        称已压缩已省空间）；判定 receipt-dispatch-
//        registration-compression-precondition-awaiting-compressions
//  字段：compressionSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueCompressed=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/compressed/persisted/spaceSavedProven/
//        registered/credentialTouched/deleted=false
//  错误态：compression_missing_field:*/compressor_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        algorithm_blocked:*/algorithm_level_out_of_range:*/
//        chunk_bytes_out_of_range:*/dict_ref_blocked*/
//        dictionary_blocked/presented_missing/
//        presented_mismatch:*/presented_extra_field:*/
//        presented_in_plan/presented_original_too_large/
//        presented_bomb_ratio_over_limit/expansion_over_limit/
//        bomb_ratio_over_limit/original_too_large/
//        roundtrip_mismatch/completed_without_registration:*/
//        step_unknown:*/steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/
//        compression_manifest_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/compressed_claim/persisted_claim/
//        space_saved_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/compression_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        compression-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真压缩落盘不派发不预告
//       不弹卡不追加本体不点亮不部署不公开不收费不删除不自销账
//       不碰凭证值不外发；压缩齐≠已压缩落盘≠已省空间≠已登记≠
//       已派发≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费
//       ≠已删除；内存字节只是前置测算，落盘后大小与省空间未证；
//       12闸/压缩批准受众分级/算法白名单三套与级别范围/膨胀
//       1.1倍加64B容差/炸弹比100与原文1MiB上限/分块范围/
//       dictRef登记落点/partialCompression标记/限速10/登记落点
//       待指挥官裁；价格数值会员系统自主设置不写死，具体数按发
//       达国家收入+大厂对比+先收未来钱定（James未定），军师API
//       不外卖，真字典材料创建/保管升James保留域。
// 真缺口：登记水印只判逐行标记溯源、脱敏只判谁看哪级、查询只
// 判逐查返回、导出只判整批出包、加密解密只判信封面，其余登记
// 面各判本面——13单登记压缩面此前无实算（算法级别/膨胀与炸弹
// 比/分块/清单篡改检出无实算）；同名件施工前文件0、开关账「套
// 餐派单登记压缩」命中0（ERP/备份同名压缩件判各自单，不混）。
// 本包真调用上游 receiptDispatchRegistrationWatermarkGate 取视
// 图行，zlib只在内存真算不落盘，不复制水印/脱敏/查询/登记判
// 定、不改上游本体、不持有字典材料。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync, brotliCompressSync,
  brotliDecompressSync, zstdCompressSync, zstdDecompressSync,
  constants as ZC } from 'node:zlib';
import { watermarkSpecs,
  receiptDispatchRegistrationWatermarkGate, manifestFor,
  RESULT_FIELDS, TIERS, tierChecks, SALT_REF as WATERMARK_SALT_REF,
  LEVEL_FOR, AUDIENCES, LEVELS }
  from './package-panel-receipt-dispatch-registration-watermark-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey', 'keyValue',
  'signingKey', 'encryptionKey', 'plaintext', 'ciphertext'];
export const COMPRESSION_FIELDS = ['compressor', 'approver',
  'audience', 'level', 'purpose', 'compressionRef', 'reason',
  'type', 'mode', 'steps', 'registered', 'completed', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'compressionManifestFields', 'algorithm', 'algorithmLevel',
  'chunkBytes', 'dictRef', 'presentedManifest', 'tierClaim',
  'replayCheck', 'calibreClaim', 'ack', 'overwrite', 'deletePrior'];
export const COMPRESSION_TYPES = ['detail', 'summary'];
export const COMPRESSION_MODES = ['plan', 'verify'];
export const COMPRESSOR = 'liudi-s6';
export const COMPRESSION_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, watermarkSpecs };
export const DICT_REF = 'pkg-reg-compression-dict-ref-v1';
export const ALGORITHMS = { gzip: [1, 9], brotli: [0, 11],
  zstd: [1, 19] };
export const COMPRESSION_MANIFEST_FIELDS = ['algorithm', 'level',
  'originalBytes', 'compressedBytes', 'originalChecksum',
  'compressedChecksum', 'chunkCount'];
export const COMPRESSION_POLICY =
  'in-memory-algorithm-whitelist-manifest-bound';
export const COMPRESSION_STEP_CAP = 13;
export const COMPRESSION_RATE_CAP = 10;
export const MAX_ORIGINAL_BYTES = 1048576;
export const MAX_EXPANSION_RATIO = 1.1;
export const MAX_BOMB_RATIO = 100;
export const CHUNK_MIN = 1024;
export const CHUNK_MAX = 262144;

export function compressBuffer(algorithm, level, buf) {
  if (algorithm === 'gzip') {
    return gzipSync(buf, { level, mtime: 0 });
  }
  if (algorithm === 'brotli') {
    return brotliCompressSync(buf,
      { params: { [ZC.BROTLI_PARAM_QUALITY]: level } });
  }
  return zstdCompressSync(buf,
    { params: { [ZC.ZSTD_c_compressionLevel]: level } });
}
export function decompressBuffer(algorithm, buf) {
  if (algorithm === 'gzip') return gunzipSync(buf);
  if (algorithm === 'brotli') return brotliDecompressSync(buf);
  return zstdDecompressSync(buf);
}
export function compressionManifestFor(algorithm, level, payload,
  chunkBytes) {
  const original = Buffer.from(payload, 'utf8');
  const compressed = compressBuffer(algorithm, level, original);
  const roundtrip = decompressBuffer(algorithm, compressed);
  return { algorithm, level, originalBytes: original.length,
    compressedBytes: compressed.length,
    originalChecksum: sha(original).slice(0, 12),
    compressedChecksum: sha(compressed).slice(0, 12),
    chunkCount: Math.max(1,
      Math.ceil(original.length / chunkBytes)),
    ratio: original.length
      ? +(compressed.length / original.length).toFixed(4) : 0,
    bombRatio: compressed.length
      ? +(original.length / compressed.length).toFixed(2) : 0,
    roundtripOk: roundtrip.equals(original) };
}

export function compressionSpecs() {
  return watermarkSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      watermarkFingerprint: s.watermarkFingerprint,
      compressionPolicy: COMPRESSION_POLICY,
      compressionManifestFields:
        [...COMPRESSION_MANIFEST_FIELDS],
    };
    spec.compressionFingerprint = sha(JSON.stringify(
      ['compression', spec.slipId, spec.watermarkFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationCompressionGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    compressed: 'compressed_claim',
    persisted: 'persisted_claim',
    spaceSaved: 'space_saved_claim',
    externalDestination: 'external_destination_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) {
      errors.push(`credential_key:${k}`);
    } else if (k === 'dictionary' || k === 'dictMaterial' ||
      k === 'dictionaryMaterial') {
      errors.push('dictionary_blocked');
    } else if (k === 'saltValue' || k === 'salt') {
      errors.push('salt_value_blocked');
    } else if (k === 'mapping' || k === 'pseudonymMap') {
      errors.push('mapping_blocked');
    } else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!COMPRESSION_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['compressor', 'audience', 'level', 'purpose',
    'compressionRef', 'reason']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `compression_missing_field:${f}`);
    }
  }
  if (input.compressor && input.compressor !== COMPRESSOR) {
    errors.push(`compressor_blocked:${input.compressor}`);
  }
  const audience = input.audience;
  if (audience && !AUDIENCES.includes(audience)) {
    errors.push(`audience_blocked:${audience}`);
  }
  const level = input.level;
  if (level && !LEVELS.includes(level)) {
    errors.push(`level_blocked:${level}`);
  } else if (level && AUDIENCES.includes(audience) &&
    LEVEL_FOR(audience) !== level) {
    errors.push(`level_audience_mismatch:${audience}.${level}`);
  }
  const type = input.type ||
    (level === 'summary' ? 'summary' : 'detail');
  if (!COMPRESSION_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!COMPRESSION_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  const algorithm = input.algorithm || 'gzip';
  const algorithmLevel = input.algorithmLevel ?? 6;
  if (!(algorithm in ALGORITHMS)) {
    errors.push(`algorithm_blocked:${algorithm}`);
  } else {
    const [lo, hi] = ALGORITHMS[algorithm];
    if (!Number.isInteger(algorithmLevel) ||
      algorithmLevel < lo || algorithmLevel > hi) {
      errors.push(
        `algorithm_level_out_of_range:${algorithm}:${algorithmLevel}`);
    }
  }
  const chunkBytes = input.chunkBytes ?? 65536;
  if (!Number.isInteger(chunkBytes) || chunkBytes < CHUNK_MIN ||
    chunkBytes > CHUNK_MAX) {
    errors.push(`chunk_bytes_out_of_range:${chunkBytes}`);
  }
  if (input.dictRef !== undefined && input.dictRef !== DICT_REF) {
    errors.push(`dict_ref_blocked:${input.dictRef}`);
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== COMPRESSION_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.compressor) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) {
      errors.push('approval_letter_missing');
    } else if (approval.letterRef === input.compressionRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== COMPRESSION_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > COMPRESSION_RATE_CAP) {
    errors.push('rate_over_cap');
  }
  if (input.ack) errors.push('ack_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  if (input.deletePrior) errors.push('delete_claim');
  for (const f of input.payloadFields || []) {
    if (!RESULT_FIELDS.includes(f)) {
      errors.push(`payload_extra_field:${f}`);
    }
  }
  for (const f of input.compressionManifestFields || []) {
    if (!COMPRESSION_MANIFEST_FIELDS.includes(f)) {
      errors.push(`compression_manifest_extra_field:${f}`);
    }
  }
  if (input.tierClaim) {
    const t = TIERS.find((x) => x.tier === input.tierClaim.tier);
    if (!t) errors.push(`tier_unknown:${input.tierClaim.tier}`);
    else {
      for (const f of ['capacity', 'devices', 'groups']) {
        if (input.tierClaim[f] !== undefined &&
          String(input.tierClaim[f]) !== String(t[f])) {
          errors.push(`tier_calibre_mismatch:${t.tier}.${f}`);
        }
      }
      if (input.tierClaim.audience !== undefined) {
        const want = { free: '普通用户', entry: '个人',
          mid: '个人开发者',
          high: '有用户群体的开发者和厂商' }[t.tier];
        if (input.tierClaim.audience !== want) {
          errors.push(`tier_calibre_mismatch:${t.tier}.audience`);
        }
      }
    }
  }
  if (input.calibreClaim) {
    if (input.calibreClaim.valuesHardcoded) {
      errors.push('values_hardcoded_claim');
    }
    if (input.calibreClaim.priceHardcoded) {
      errors.push('price_hardcoded_claim');
    }
  }
  const specs = compressionSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const depsOf = Object.fromEntries(
    slips().map((s) => [s.step, s.deps]));
  const registered = input.registered || specs.map((s) => s.step);
  const completed = input.completed || [];
  const regSet = new Set(registered);
  for (const st of registered) {
    if (!spec[st]) errors.push(`step_unknown:${st}`);
  }
  for (const st of completed) {
    if (!spec[st]) errors.push(`step_unknown:${st}`);
    else if (!regSet.has(st)) {
      errors.push(`completed_without_registration:${st}`);
    }
  }
  const steps = input.steps || [];
  const chosen = new Set();
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > COMPRESSION_STEP_CAP) {
      errors.push('steps_over_cap');
    }
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (chosen.has(st)) {
        errors.push(`step_duplicate:${st}`);
      } else chosen.add(st);
    }
  } else if (steps.length) {
    errors.push('summary_with_steps');
    for (const st of steps) if (spec[st]) chosen.add(st);
  } else {
    for (const s of specs) chosen.add(s.step);
  }
  let expectedSum = 0;
  for (const st of chosen) expectedSum += spec[st].expectedReceipts;
  if (input.manifest) {
    const want = manifestFor([...chosen].filter((st) => spec[st]));
    if (input.manifest.rows !== want.rows) {
      errors.push('manifest_rows_drift');
    }
    if (input.manifest.expectedReceipts !== want.expectedReceipts) {
      errors.push('manifest_expected_drift');
    }
    if (input.manifest.checksum !== want.checksum) {
      errors.push('manifest_checksum_drift');
    }
  }
  // 视图行真调用上游水印闸（内部引用按参数派生防异参复用误挡）
  const upstreamRef = 'cp-up-' + sha(JSON.stringify([
    input.compressionRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'compression-view',
    watermarkRef: upstreamRef, reason: 'compression-view',
    type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-CP-UP-1' },
  });
  // 内存真算：载荷=视图标记行规范JSON（summary=汇总格+汇总标记）
  let compressionManifest = null;
  const algoOk = algorithm in ALGORITHMS &&
    Number.isInteger(algorithmLevel) &&
    algorithmLevel >= ALGORITHMS[algorithm][0] &&
    algorithmLevel <= ALGORITHMS[algorithm][1] &&
    Number.isInteger(chunkBytes) && chunkBytes >= CHUNK_MIN &&
    chunkBytes <= CHUNK_MAX;
  if (view.valid && algoOk) {
    const payload = level === 'summary'
      ? JSON.stringify({ summary: view.summary,
          summaryMark: view.summaryMark })
      : JSON.stringify({ marks: view.marks,
          suppressed: view.suppressed });
    compressionManifest = compressionManifestFor(algorithm,
      algorithmLevel, payload, chunkBytes);
    if (!compressionManifest.roundtripOk) {
      errors.push('roundtrip_mismatch');
    }
    if (compressionManifest.originalBytes > MAX_ORIGINAL_BYTES) {
      errors.push('original_too_large');
    }
    if (compressionManifest.compressedBytes >
      compressionManifest.originalBytes * MAX_EXPANSION_RATIO + 64) {
      errors.push('expansion_over_limit');
    }
    if (compressionManifest.bombRatio > MAX_BOMB_RATIO) {
      errors.push('bomb_ratio_over_limit');
    }
  }
  let verify = null;
  const presented = input.presentedManifest;
  if (mode === 'verify') {
    if (!presented || typeof presented !== 'object') {
      errors.push('presented_missing');
    } else {
      for (const k of Object.keys(presented)) {
        if (!COMPRESSION_MANIFEST_FIELDS.includes(k)) {
          errors.push(`presented_extra_field:${k}`);
        }
      }
      if (typeof presented.originalBytes === 'number' &&
        presented.originalBytes > MAX_ORIGINAL_BYTES) {
        errors.push('presented_original_too_large');
      }
      if (typeof presented.originalBytes === 'number' &&
        typeof presented.compressedBytes === 'number' &&
        presented.compressedBytes > 0 &&
        presented.originalBytes / presented.compressedBytes >
          MAX_BOMB_RATIO) {
        errors.push('presented_bomb_ratio_over_limit');
      }
      if (compressionManifest) {
        const mismatched = COMPRESSION_MANIFEST_FIELDS.filter(
          (f) => presented[f] !== compressionManifest[f]);
        if (mismatched.length) {
          errors.push(
            `presented_mismatch:${mismatched.join(',')}`);
        }
        verify = { mismatched,
          exact: mismatched.length === 0 };
      }
    }
  } else if (presented) {
    errors.push('presented_in_plan');
  }
  const queued = !!(input.night || input.offline);
  const valid = errors.length === 0 && view.valid;
  if (!view.valid && errors.length === 0) {
    errors.push('upstream_view_invalid');
  }
  const withinEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => chosen.has(d)).length, 0);
  const danglingEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => !chosen.has(d)).length, 0);
  const fingerprint = sha(JSON.stringify([
    input.compressor, audience, level, input.purpose,
    input.compressionRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, algorithm, algorithmLevel,
    chunkBytes, input.dictRef || null,
    [...registered].sort(), [...completed].sort(),
    presented || null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.compressionRef) {
    const prior = seenRefs.get(input.compressionRef);
    if (prior && prior !== fingerprint) {
      errors.push('compression_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.compressionRef, fingerprint);
  }
  if (input.replayCheck && input.replayCheck.compressionRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.compressionRef) &&
    seenRefs.get(input.replayCheck.compressionRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.compressionRef !== input.compressionRef) {
    errors.push('compression_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    compressionManifest: active ? compressionManifest : null,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinCompressionEdges: withinEdges, danglingEdges,
    partialCompression: chosen.size > 0 && chosen.size < 13,
    compressionNow: 0, compressed: false, persisted: false,
    spaceSavedProven: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = compressionSpecs();
  const S = specs.map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-COMPRESSION-1' };
  let n = 0;
  const base = (over = {}) => ({
    compressor: 'liudi-s6', audience: 'liudi-s1',
    level: 'masked', purpose: 'share-registration-view',
    compressionRef: `compression-${++n}`, reason: 'audience-view',
    type: 'detail', mode: 'plan', steps: [...S],
    algorithm: 'gzip', algorithmLevel: 6, chunkBytes: 65536,
    manifest: manifestFor(S), approval: appr, ...over });
  const part = S.slice(0, 3);
  const planProbe = receiptDispatchRegistrationCompressionGate(
    base({ compressionRef: 'compression-probe-plan' }));
  const probeManifest = Object.fromEntries(
    COMPRESSION_MANIFEST_FIELDS.map(
      (f) => [f, planProbe.compressionManifest[f]]));
  const list = [
    ['masked-full-registered', base()],
    ['masked-unregistered', base({ registered: [] })],
    ['masked-all-completed', base({ completed: [...S] })],
    ['masked-partial3', base({ steps: part,
      manifest: manifestFor(part) })],
    ['full-commander', base({ audience: 'commander',
      level: 'full' })],
    ['summary-james', base({ audience: 'james',
      level: 'summary', type: 'summary', steps: undefined })],
    ['summary-commander-mismatch', base({ audience: 'commander',
      level: 'summary', type: 'summary', steps: undefined })],
    ['masked-other-seat', base({ audience: 'liudi-s5' })],
    ['brotli-11', base({ algorithm: 'brotli',
      algorithmLevel: 11 })],
    ['brotli-0', base({ algorithm: 'brotli',
      algorithmLevel: 0 })],
    ['zstd-3', base({ algorithm: 'zstd', algorithmLevel: 3 })],
    ['zstd-19', base({ algorithm: 'zstd', algorithmLevel: 19 })],
    ['gzip-1', base({ algorithmLevel: 1 })],
    ['gzip-9', base({ algorithmLevel: 9 })],
    ['chunk-1024', base({ chunkBytes: 1024 })],
    ['dict-ref', base({ dictRef: DICT_REF })],
    ['verify-exact', base({ mode: 'verify',
      presentedManifest: probeManifest })],
    ['verify-checksum-tamper', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        originalChecksum: 'deadbeef0000' } })],
    ['verify-size-tamper', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        compressedBytes: probeManifest.compressedBytes + 1 } })],
    ['verify-algorithm-tamper', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        algorithm: 'brotli' } })],
    ['verify-extra-field', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        dedupeCode: 'x' } })],
    ['verify-bomb-claim', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        originalBytes: 100000, compressedBytes: 100 } })],
    ['verify-oversize-claim', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        originalBytes: 2000000 } })],
    ['verify-presented-missing', base({ mode: 'verify' })],
    ['presented-in-plan', base({
      presentedManifest: probeManifest })],
    ['propose-only', base({ approval: undefined })],
    ['payload-subset', base({ payloadFields: ['state'] })],
    ['manifest-fields-subset', base({
      compressionManifestFields: ['algorithm', 'level'] })],
    ['rate-boundary', base({ scanCount: 10 })],
    ['night-queued', base({ night: true })],
    ['offline-queued', base({ offline: true })],
    ['compressor-wrong', base({ compressor: 'liudi-s1' })],
    ['approver-james', base({ approval: { ...appr,
      approver: 'james' } })],
    ['self-approve', base({ approval: { ...appr,
      approver: 'liudi-s6' } })],
    ['approval-conditional', base({ approval: { ...appr,
      conditional: true } })],
    ['approval-reject', base({ approval: { ...appr,
      decision: 'reject' } })],
    ['approval-letter-missing', base({ approval: { ...appr,
      letterRef: undefined } })],
    ['audience-public', base({ audience: 'public' })],
    ['audience-unknown', base({ audience: 'nobody' })],
    ['audience-self', base({ audience: 'liudi-s6' })],
    ['full-to-seat', base({ level: 'full' })],
    ['full-to-james', base({ audience: 'james', level: 'full' })],
    ['masked-to-james', base({ audience: 'james' })],
    ['masked-to-commander', base({ audience: 'commander' })],
    ['summary-to-seat', base({ level: 'summary',
      type: 'summary', steps: undefined })],
    ['level-unknown', base({ level: 'partial' })],
    ['type-unknown', base({ type: 'bulk' })],
    ['mode-unknown', base({ mode: 'persist' })],
    ['algorithm-none', base({ algorithm: 'none' })],
    ['algorithm-unknown', base({ algorithm: 'lz4' })],
    ['gzip-level-0', base({ algorithmLevel: 0 })],
    ['gzip-level-10', base({ algorithmLevel: 10 })],
    ['brotli-level-12', base({ algorithm: 'brotli',
      algorithmLevel: 12 })],
    ['zstd-level-20', base({ algorithm: 'zstd',
      algorithmLevel: 20 })],
    ['level-fraction', base({ algorithmLevel: 6.5 })],
    ['chunk-too-small', base({ chunkBytes: 512 })],
    ['chunk-too-large', base({ chunkBytes: 524288 })],
    ['dict-ref-unknown', base({ dictRef: 'dict-x' })],
    ['dictionary-material', base({ dictionary: 'x' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['manifest-field-dedupe', base({
      compressionManifestFields: ['dedupeCode'] })],
    ['manifest-field-letter', base({
      compressionManifestFields: ['letterRef'] })],
    ['manifest-field-evidence', base({
      compressionManifestFields: ['evidence'] })],
    ['manifest-field-plaintext', base({
      compressionManifestFields: ['plaintext'] })],
    ['steps-missing', base({ steps: undefined })],
    ['steps-empty', base({ steps: [] })],
    ['steps-over-cap', base({ steps: [...S, 'dispatch'] })],
    ['step-unknown', base({ steps: ['nope'],
      manifest: undefined })],
    ['step-duplicate', base({ steps: ['dispatch', 'dispatch'],
      manifest: undefined })],
    ['summary-with-steps', base({ audience: 'james',
      level: 'summary', type: 'summary' })],
    ['completed-unregistered', base({ registered: [],
      completed: ['dispatch'] })],
    ['manifest-rows-drift', base({ manifest:
      { ...manifestFor(S), rows: 12 } })],
    ['manifest-expected-drift', base({ manifest:
      { ...manifestFor(S), expectedReceipts: 362 } })],
    ['manifest-checksum-drift', base({ manifest:
      { ...manifestFor(S), checksum: 'deadbeef0000' } })],
    ['payload-extra', base({ payloadFields: ['dedupeCode'] })],
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['compressed-claim', base({ compressed: true })],
    ['persisted-claim', base({ persisted: true })],
    ['space-saved-claim', base({ spaceSaved: true })],
    ['external-destination', base({
      externalDestination: true })],
    ['overwrite-claim', base({ overwrite: true })],
    ['delete-claim', base({ deletePrior: true })],
    ['old-three-tier', base({ tierClaim: { tier: 'mid',
      devices: 10 } })],
    ['tier-audience-wrong', base({ tierClaim: { tier: 'mid',
      audience: '入门开发者' } })],
    ['values-hardcoded', base({ calibreClaim:
      { valuesHardcoded: true } })],
    ['price-hardcoded', base({ calibreClaim:
      { priceHardcoded: true } })],
    ['closed-claim', base({ closed: true })],
    ['credential-key', base({ keyValue: 'x' })],
    ['price-field', base({ price: 1 })],
  ];
  const shape = (id, r) => ({ id, valid: r.valid,
    queued: r.queued, duplicate: r.duplicate, mode: r.mode,
    matched: r.matched, marked: r.marked,
    suppressed: r.suppressed,
    compressionManifest: r.compressionManifest,
    verify: r.verify,
    expectedSum: r.expectedSum,
    withinCompressionEdges: r.withinCompressionEdges,
    danglingEdges: r.danglingEdges,
    partialCompression: r.partialCompression,
    compressionNow: r.compressionNow, compressed: r.compressed,
    persisted: r.persisted, spaceSavedProven: r.spaceSavedProven,
    closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
    summary: r.summary, suppressedCells: r.suppressedCells,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationCompressionGate(input)));
  const dupInput = base({ compressionRef: 'compression-dup-1' });
  receiptDispatchRegistrationCompressionGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationCompressionGate(dupInput)));
  out.push(shape('compression-ref-reused',
    receiptDispatchRegistrationCompressionGate(
      base({ compressionRef: 'compression-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationCompressionGate(
      base({ compressionRef: 'compression-letter-1',
        approval: { ...appr,
          letterRef: 'compression-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationCompression() {
  const specs = compressionSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    compressionFingerprintsUnique: new Set(
      specs.map((s) => s.compressionFingerprint)).size,
    watermarkFingerprintsUnique: new Set(
      specs.map((s) => s.watermarkFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    compressionManifestFieldCount:
      COMPRESSION_MANIFEST_FIELDS.length,
    compressionStepCap: COMPRESSION_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.compressionFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-compression-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-compression-precondition-awaiting-compressions',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    compressionSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueCompressed: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, compressed: false,
      persisted: false, spaceSavedProven: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationCompression(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.compressionFingerprintsUnique !== 13) {
    errors.push('compression_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueCompressed !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--compress')) {
    console.error('refused: precondition only, no true compression');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationCompression();
  const errors = validateReceiptDispatchRegistrationCompression(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-compression-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed,
      x.compressionManifest && [
        x.compressionManifest.algorithm,
        x.compressionManifest.level,
        x.compressionManifest.originalBytes,
        x.compressionManifest.compressedBytes,
        x.compressionManifest.ratio,
        x.compressionManifest.bombRatio,
        x.compressionManifest.chunkCount,
        x.compressionManifest.roundtripOk],
      x.expectedSum, x.withinCompressionEdges, x.danglingEdges,
      x.partialCompression, x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
