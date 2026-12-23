// 套餐派单登记解压前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记压缩 compressionSpecs()/
//        receiptDispatchRegistrationCompressionGate()/
//        compressionManifestFor()/compressBuffer()/
//        COMPRESSION_MANIFEST_FIELDS/ALGORITHMS/DICT_REF/
//        MAX_ORIGINAL_BYTES/MAX_BOMB_RATIO、登记水印
//        receiptDispatchRegistrationWatermarkGate()/manifestFor()/
//        RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、登记查询
//        deriveStates() 与登记 slips() 依赖边——13单S6-ORD-R01
//        ..R13、预期回执363封（不与台账36封混计，价格1封链外
//        单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；解压仅
//        SIM-ONLY 本地内存真解压校验不落盘不外带明文（真登记0
//        真解压0，不持有字典材料不外发，内存往返不证明已恢复）；
//        price=null；不复制压缩/水印/脱敏/查询/登记判定不改上
//        游本体（7,522,363B未动），只判13单登记解压面，压缩清
//        单真调用上游压缩闸取、载荷真调用上游水印闸重建、依赖
//        边 slips()真取
//  输出：解压规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/压缩指纹/解压策略/清单白名单/解压
//        指纹），预期回执363封；解压闸12闸提案（解压只认
//        liudi-s6、批准只认指挥官approve非附条件+独立letterRef
//        不复用decompressionRef、自批挡；受众指挥官/James/其余
//        五席，公开未知本席自发挡；级别承水印闸full只指挥官、
//        masked只其余五席、James只summary，级别受众不对版整
//        拒；算法须与压缩清单对版且在白名单gzip/brotli/zstd，
//        明文none未知不对版整拒；字典只记名pkg-reg-
//        compression-dict-ref-v1，字典材料整拒；压缩体大小与校
//        验和先验清单后才解，尾随垃圾/调包/截断/损坏解压前逐
//        名挡——直测实证brotli/zstd尾随垃圾解压器静默放行，故
//        先验为硬闸；输出上限256-1MiB流式封顶maxOutputLength，
//        超限整拒不产部分明文，炸弹比不超100；解压后大小与校
//        验和须与清单原文对版；分块重组序号0..n-1齐全有序，缺
//        块重块乱序多块整拒；输出白名单7字段不带明文/防重码/
//        letterRef/证据；缺单标partialDecompression；整批一错
//        全拒；原因+用途必填；载荷白名单7字段；单次上限13单、
//        限速10；夜里离线挂队不测算；重复幂等
//        decompressionRef异参复用挡；只读不改状态不产生ack不
//        宣称已解压已恢复）；判定 receipt-dispatch-
//        registration-decompression-precondition-awaiting-
//        decompressions
//  字段：decompressionSpecs[]；tiers[]；tierChecks[]；
//        scenarios[]；totals；trueRegistered=0；
//        trueDecompressed=0；trueDispatched=0；counted=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/decompressed/recovered/persisted/
//        registered/credentialTouched/deleted=false
//  错误态：decompression_missing_field:*/decompressor_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        algorithm_blocked:*/algorithm_mismatch:*/
//        algorithm_level_out_of_range:*/
//        chunk_bytes_out_of_range:*/dict_ref_blocked*/
//        dictionary_blocked/output_cap_out_of_range:*/
//        output_cap_exceeded/presented_missing/
//        presented_mismatch:*/presented_extra_field:*/
//        presented_in_plan/presented_body_mismatch:*/
//        presented_variant_unknown:*/
//        presented_original_too_large/
//        presented_bomb_ratio_over_limit/bomb_ratio_over_limit/
//        original_too_large/decompress_failed:*/
//        roundtrip_mismatch/chunk_reassembly_blocked:*/
//        completed_without_registration:*/step_unknown:*/
//        steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/
//        decompression_output_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/decompressed_claim/recovered_claim/
//        persisted_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/decompression_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        decompression-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真解压落盘不派发不预告
//       不弹卡不追加本体不点亮不部署不公开不收费不删除不自销账
//       不碰凭证值不外发不外带明文；解压齐≠已解压落盘≠已恢复
//       ≠已登记≠已派发≠已计入≠已追加≠已点亮≠已销账≠下批解
//       锁≠可收费≠已删除；内存往返只是前置测算，真压缩体来源
//       与落盘恢复未证；12闸/解压批准受众分级/算法对版口径/校
//       验和先验硬闸/输出上限256-1MiB与炸弹比100/分块重组口
//       径/dictRef登记落点/partialDecompression标记/限速10/登
//       记落点待指挥官裁；价格数值会员系统自主设置不写死，具体
//       数按发达国家收入+大厂对比+先收未来钱定（James未定），
//       军师API不外卖，真字典材料创建/保管升James保留域。
// 真缺口：登记压缩只判压缩计划与清单验版（算法级别/膨胀炸弹比/
// 分块/清单篡改），查询只判逐查，脱敏只判谁看哪级，水印只判逐
// 行标记，加密解密只判信封面，其余登记面各判本面——13单登记解
// 压面此前无实算（压缩体到手谁能解/算法与清单不对版/尾随垃圾/
// 输出无上限解压炸弹/截断损坏体/分块重组缺块乱序/解压后与原文
// 校验和对版无实算）；同名件施工前文件0、开关账「套餐派单登记
// 解压」命中0（ERP/备份同名解压件判各自单，不混）。本包真调用上
// 游压缩闸取清单+水印闸重建载荷，zlib只在内存真解压校验不落
// 盘，不复制压缩/水印/脱敏/查询/登记判定、不改上游本体、不持有
// 字典材料、不外带明文。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync, brotliDecompressSync, zstdDecompressSync }
  from 'node:zlib';
import { compressionSpecs,
  receiptDispatchRegistrationCompressionGate, compressBuffer,
  COMPRESSION_MANIFEST_FIELDS, ALGORITHMS, DICT_REF,
  MAX_ORIGINAL_BYTES, MAX_BOMB_RATIO, CHUNK_MIN, CHUNK_MAX }
  from './package-panel-receipt-dispatch-registration-compression-precondition-core.mjs';
import { receiptDispatchRegistrationWatermarkGate, manifestFor,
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
export const DECOMPRESSION_FIELDS = ['decompressor', 'approver',
  'audience', 'level', 'purpose', 'decompressionRef', 'reason',
  'type', 'mode', 'steps', 'registered', 'completed', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'decompressionOutputFields', 'algorithm', 'algorithmLevel',
  'chunkBytes', 'dictRef', 'maxOutputBytes', 'presentedManifest',
  'presentedVariant', 'chunkOrder', 'tierClaim', 'replayCheck',
  'calibreClaim', 'ack', 'overwrite', 'deletePrior'];
export const DECOMPRESSION_TYPES = ['detail', 'summary'];
export const DECOMPRESSION_MODES = ['plan', 'verify'];
export const DECOMPRESSOR = 'liudi-s6';
export const DECOMPRESSION_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, compressionSpecs, ALGORITHMS, DICT_REF };
export const DECOMPRESSION_OUTPUT_FIELDS =
  [...COMPRESSION_MANIFEST_FIELDS];
export const DECOMPRESSION_POLICY =
  'checksum-first-capped-output-manifest-bound';
export const DECOMPRESSION_STEP_CAP = 13;
export const DECOMPRESSION_RATE_CAP = 10;
export const OUTPUT_CAP_MIN = 256;
export const OUTPUT_CAP_MAX = MAX_ORIGINAL_BYTES;
export const PRESENTED_VARIANTS = ['exact', 'truncated',
  'corrupted', 'trailing-garbage', 'wrong-algorithm', 'swapped'];

export function decompressBufferCapped(algorithm, buf,
  maxOutputLength) {
  const opts = { maxOutputLength };
  if (algorithm === 'gzip') return gunzipSync(buf, opts);
  if (algorithm === 'brotli') {
    return brotliDecompressSync(buf, opts);
  }
  return zstdDecompressSync(buf, opts);
}

export function decompressionSpecs() {
  return compressionSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      compressionFingerprint: s.compressionFingerprint,
      decompressionPolicy: DECOMPRESSION_POLICY,
      decompressionOutputFields: [...DECOMPRESSION_OUTPUT_FIELDS],
    };
    spec.decompressionFingerprint = sha(JSON.stringify(
      ['decompression', spec.slipId, spec.compressionFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationDecompressionGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    decompressed: 'decompressed_claim',
    recovered: 'recovered_claim',
    persisted: 'persisted_claim',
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
    else if (!DECOMPRESSION_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['decompressor', 'audience', 'level', 'purpose',
    'decompressionRef', 'reason']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `decompression_missing_field:${f}`);
    }
  }
  if (input.decompressor && input.decompressor !== DECOMPRESSOR) {
    errors.push(`decompressor_blocked:${input.decompressor}`);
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
  if (!DECOMPRESSION_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!DECOMPRESSION_MODES.includes(mode)) {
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
  const maxOutputBytes = input.maxOutputBytes ?? OUTPUT_CAP_MAX;
  if (!Number.isInteger(maxOutputBytes) ||
    maxOutputBytes < OUTPUT_CAP_MIN ||
    maxOutputBytes > OUTPUT_CAP_MAX) {
    errors.push(`output_cap_out_of_range:${maxOutputBytes}`);
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== DECOMPRESSION_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.decompressor) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) {
      errors.push('approval_letter_missing');
    } else if (approval.letterRef === input.decompressionRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver &&
    input.approver !== DECOMPRESSION_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > DECOMPRESSION_RATE_CAP) {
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
  for (const f of input.decompressionOutputFields || []) {
    if (!DECOMPRESSION_OUTPUT_FIELDS.includes(f)) {
      errors.push(`decompression_output_extra_field:${f}`);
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
  const specs = decompressionSpecs();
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
    if (steps.length > DECOMPRESSION_STEP_CAP) {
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
  const algoOk = algorithm in ALGORITHMS &&
    Number.isInteger(algorithmLevel) &&
    algorithmLevel >= ALGORITHMS[algorithm][0] &&
    algorithmLevel <= ALGORITHMS[algorithm][1] &&
    Number.isInteger(chunkBytes) && chunkBytes >= CHUNK_MIN &&
    chunkBytes <= CHUNK_MAX &&
    Number.isInteger(maxOutputBytes) &&
    maxOutputBytes >= OUTPUT_CAP_MIN &&
    maxOutputBytes <= OUTPUT_CAP_MAX;
  // 压缩清单真调用上游压缩闸；载荷真调用上游水印闸重建
  const upstreamKey = sha(JSON.stringify([
    input.decompressionRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort(), algorithm, algorithmLevel,
    chunkBytes])).slice(0, 12);
  const upstream = algoOk
    ? receiptDispatchRegistrationCompressionGate({
        compressor: 'liudi-s6', audience, level,
        purpose: input.purpose || 'decompression-view',
        compressionRef: 'dc-up-' + upstreamKey,
        reason: 'decompression-view', type, mode: 'plan',
        steps: type === 'detail' ? [...chosen] : undefined,
        registered, completed, algorithm, algorithmLevel,
        chunkBytes,
        manifest: manifestFor(
          [...chosen].filter((st) => spec[st])),
        approval: { approver: 'commander', decision: 'approve',
          conditional: false, letterRef: 'CMD-DC-UP-1' },
      })
    : null;
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'decompression-view',
    watermarkRef: 'dc-wm-' + upstreamKey,
    reason: 'decompression-view', type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-DC-UP-1' },
  });
  let decompressionManifest = null;
  let verify = null;
  const presented = input.presentedManifest;
  const variant = input.presentedVariant || 'exact';
  if (mode === 'verify' && !PRESENTED_VARIANTS.includes(variant)) {
    errors.push(`presented_variant_unknown:${variant}`);
  }
  if (upstream && upstream.valid && view.valid && algoOk) {
    const cm = upstream.compressionManifest;
    const payload = level === 'summary'
      ? JSON.stringify({ summary: view.summary,
          summaryMark: view.summaryMark })
      : JSON.stringify({ marks: view.marks,
          suppressed: view.suppressed });
    const original = Buffer.from(payload, 'utf8');
    let body = compressBuffer(algorithm, algorithmLevel, original);
    // 呈递变体在内存构造（verify 模式）：先验大小+校验和再解
    if (mode === 'verify' && variant !== 'exact') {
      if (variant === 'truncated') {
        body = body.subarray(0, Math.floor(body.length / 2));
      } else if (variant === 'corrupted') {
        body = Buffer.from(body);
        body[Math.floor(body.length / 2)] ^= 0xff;
      } else if (variant === 'trailing-garbage') {
        body = Buffer.concat([body, Buffer.from('GARBAGE-TAIL')]);
      } else if (variant === 'wrong-algorithm') {
        const other = algorithm === 'gzip' ? 'brotli' : 'gzip';
        const lvl = other === 'gzip' ? 6 : 5;
        body = compressBuffer(other, lvl, original);
      } else if (variant === 'swapped') {
        body = compressBuffer(algorithm, algorithmLevel,
          Buffer.from(JSON.stringify({ marks: [],
            suppressed: 99 }), 'utf8'));
      }
    }
    const bodySizeOk = body.length === cm.compressedBytes;
    const bodyChecksumOk =
      sha(body).slice(0, 12) === cm.compressedChecksum;
    if (mode === 'verify') {
      if (!presented || typeof presented !== 'object') {
        errors.push('presented_missing');
      } else {
        for (const k of Object.keys(presented)) {
          if (!COMPRESSION_MANIFEST_FIELDS.includes(k)) {
            errors.push(`presented_extra_field:${k}`);
          }
        }
        if (presented.algorithm !== undefined &&
          presented.algorithm !== algorithm) {
          errors.push(
            `algorithm_mismatch:${presented.algorithm}!=${algorithm}`);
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
        const mismatched = COMPRESSION_MANIFEST_FIELDS.filter(
          (f) => presented[f] !== cm[f]);
        if (mismatched.length) {
          errors.push(
            `presented_mismatch:${mismatched.join(',')}`);
        }
        verify = { mismatched, exact: mismatched.length === 0,
          variant, bodySizeOk, bodyChecksumOk };
      }
      if (!bodySizeOk || !bodyChecksumOk) {
        const bad = [!bodySizeOk && 'size',
          !bodyChecksumOk && 'checksum'].filter(Boolean);
        errors.push(
          `presented_body_mismatch:${variant}:${bad.join(',')}`);
      }
    } else if (presented) {
      errors.push('presented_in_plan');
    }
    // 分块重组：序号须 0..chunkCount-1 齐全有序
    if (input.chunkOrder !== undefined) {
      const want = Array.from({ length: cm.chunkCount },
        (_, i) => i);
      const got = input.chunkOrder;
      if (!Array.isArray(got) ||
        got.some((x) => !Number.isInteger(x))) {
        errors.push('chunk_reassembly_blocked:non-integer');
      } else if (new Set(got).size !== got.length) {
        errors.push('chunk_reassembly_blocked:duplicate');
      } else if (got.length < want.length) {
        errors.push('chunk_reassembly_blocked:missing');
      } else if (got.length > want.length) {
        errors.push('chunk_reassembly_blocked:extra');
      } else if (got.some((x, i) => x !== want[i])) {
        errors.push('chunk_reassembly_blocked:out-of-order');
      }
    }
    // 先验通过才解；封顶解压，超限整拒不产部分明文
    let roundtripOk = false;
    let outputBytes = null;
    if (bodySizeOk && bodyChecksumOk) {
      try {
        const out = decompressBufferCapped(algorithm, body,
          maxOutputBytes);
        outputBytes = out.length;
        roundtripOk = out.equals(original) &&
          sha(out).slice(0, 12) === cm.originalChecksum &&
          out.length === cm.originalBytes;
        if (!roundtripOk) errors.push('roundtrip_mismatch');
      } catch (e) {
        if (e && e.code === 'ERR_BUFFER_TOO_LARGE') {
          errors.push('output_cap_exceeded');
        } else {
          errors.push(`decompress_failed:${e && e.code || 'error'}`);
        }
      }
    }
    if (cm.originalBytes > MAX_ORIGINAL_BYTES) {
      errors.push('original_too_large');
    }
    if (cm.bombRatio > MAX_BOMB_RATIO) {
      errors.push('bomb_ratio_over_limit');
    }
    decompressionManifest = { algorithm, level: algorithmLevel,
      compressedBytes: cm.compressedBytes,
      originalBytes: cm.originalBytes,
      compressedChecksum: cm.compressedChecksum,
      originalChecksum: cm.originalChecksum,
      chunkCount: cm.chunkCount,
      expansionRatio: cm.compressedBytes
        ? +(cm.originalBytes / cm.compressedBytes).toFixed(2) : 0,
      bombRatio: cm.bombRatio, maxOutputBytes,
      bodySizeOk, bodyChecksumOk, outputBytes, roundtripOk };
  }
  const queued = !!(input.night || input.offline);
  if ((!upstream || !upstream.valid || !view.valid) &&
    errors.length === 0) {
    errors.push('upstream_view_invalid');
  }
  const withinEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => chosen.has(d)).length, 0);
  const danglingEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => !chosen.has(d)).length, 0);
  const fingerprint = sha(JSON.stringify([
    input.decompressor, audience, level, input.purpose,
    input.decompressionRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, algorithm, algorithmLevel,
    chunkBytes, input.dictRef || null, maxOutputBytes,
    [...registered].sort(), [...completed].sort(),
    presented || null, mode === 'verify' ? variant : null,
    input.chunkOrder || null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.decompressionRef) {
    const prior = seenRefs.get(input.decompressionRef);
    if (prior && prior !== fingerprint) {
      errors.push('decompression_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.decompressionRef, fingerprint);
  }
  if (input.replayCheck && input.replayCheck.decompressionRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.decompressionRef) &&
    seenRefs.get(input.replayCheck.decompressionRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.decompressionRef !==
      input.decompressionRef) {
    errors.push('decompression_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    decompressionManifest: active ? decompressionManifest : null,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinDecompressionEdges: withinEdges, danglingEdges,
    partialDecompression: chosen.size > 0 && chosen.size < 13,
    decompressionNow: 0, decompressed: false, recovered: false,
    persisted: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = decompressionSpecs();
  const S = specs.map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-DECOMPRESSION-1' };
  let n = 0;
  const base = (over = {}) => ({
    decompressor: 'liudi-s6', audience: 'liudi-s1',
    level: 'masked', purpose: 'share-registration-view',
    decompressionRef: `decompression-${++n}`,
    reason: 'audience-view',
    type: 'detail', mode: 'plan', steps: [...S],
    algorithm: 'gzip', algorithmLevel: 6, chunkBytes: 65536,
    manifest: manifestFor(S), approval: appr, ...over });
  const part = S.slice(0, 3);
  const planProbe = receiptDispatchRegistrationDecompressionGate(
    base({ decompressionRef: 'decompression-probe-plan' }));
  const pm = planProbe.decompressionManifest;
  const probeManifest = Object.fromEntries(
    COMPRESSION_MANIFEST_FIELDS.map((f) => [f, pm[f]]));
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
    ['zstd-3', base({ algorithm: 'zstd', algorithmLevel: 3 })],
    ['gzip-1', base({ algorithmLevel: 1 })],
    ['chunk-1024', base({ chunkBytes: 1024 })],
    ['chunk-order-exact', base({ chunkBytes: 1024,
      chunkOrder: [0, 1] })],
    ['chunk-order-missing', base({ chunkBytes: 1024,
      chunkOrder: [0] })],
    ['chunk-order-duplicate', base({ chunkBytes: 1024,
      chunkOrder: [0, 0] })],
    ['chunk-order-out-of-order', base({ chunkBytes: 1024,
      chunkOrder: [1, 0] })],
    ['chunk-order-extra', base({ chunkBytes: 1024,
      chunkOrder: [0, 1, 2] })],
    ['dict-ref', base({ dictRef: DICT_REF })],
    ['output-cap-exact', base({ maxOutputBytes: 1346 })],
    ['output-cap-below', base({ maxOutputBytes: 1024 })],
    ['output-cap-too-small', base({ maxOutputBytes: 128 })],
    ['output-cap-too-large', base({ maxOutputBytes: 2097152 })],
    ['output-cap-fraction', base({ maxOutputBytes: 1024.5 })],
    ['verify-exact', base({ mode: 'verify',
      presentedManifest: probeManifest })],
    ['verify-brotli-exact', (() => {
      const p = receiptDispatchRegistrationDecompressionGate(
        base({ decompressionRef: 'decompression-probe-brotli',
          algorithm: 'brotli', algorithmLevel: 11 }));
      const m = Object.fromEntries(COMPRESSION_MANIFEST_FIELDS
        .map((f) => [f, p.decompressionManifest[f]]));
      return base({ mode: 'verify', algorithm: 'brotli',
        algorithmLevel: 11, presentedManifest: m });
    })()],
    ['verify-truncated', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'truncated' })],
    ['verify-corrupted', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'corrupted' })],
    ['verify-trailing-garbage', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'trailing-garbage' })],
    ['verify-trailing-brotli', (() => {
      const p = receiptDispatchRegistrationDecompressionGate(
        base({ decompressionRef: 'decompression-probe-brotli2',
          algorithm: 'brotli', algorithmLevel: 11 }));
      const m = Object.fromEntries(COMPRESSION_MANIFEST_FIELDS
        .map((f) => [f, p.decompressionManifest[f]]));
      return base({ mode: 'verify', algorithm: 'brotli',
        algorithmLevel: 11, presentedManifest: m,
        presentedVariant: 'trailing-garbage' });
    })()],
    ['verify-wrong-algorithm-body', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'wrong-algorithm' })],
    ['verify-swapped', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'swapped' })],
    ['verify-variant-unknown', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'mystery' })],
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
    ['output-fields-subset', base({
      decompressionOutputFields: ['algorithm', 'level'] })],
    ['rate-boundary', base({ scanCount: 10 })],
    ['night-queued', base({ night: true })],
    ['offline-queued', base({ offline: true })],
    ['decompressor-wrong', base({ decompressor: 'liudi-s1' })],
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
    ['output-field-dedupe', base({
      decompressionOutputFields: ['dedupeCode'] })],
    ['output-field-letter', base({
      decompressionOutputFields: ['letterRef'] })],
    ['output-field-evidence', base({
      decompressionOutputFields: ['evidence'] })],
    ['output-field-plaintext', base({
      decompressionOutputFields: ['plaintext'] })],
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
    ['decompressed-claim', base({ decompressed: true })],
    ['recovered-claim', base({ recovered: true })],
    ['persisted-claim', base({ persisted: true })],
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
    decompressionManifest: r.decompressionManifest,
    verify: r.verify,
    expectedSum: r.expectedSum,
    withinDecompressionEdges: r.withinDecompressionEdges,
    danglingEdges: r.danglingEdges,
    partialDecompression: r.partialDecompression,
    decompressionNow: r.decompressionNow,
    decompressed: r.decompressed, recovered: r.recovered,
    persisted: r.persisted,
    closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
    summary: r.summary, suppressedCells: r.suppressedCells,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationDecompressionGate(input)));
  const dupInput = base({ decompressionRef: 'decompression-dup-1' });
  receiptDispatchRegistrationDecompressionGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationDecompressionGate(dupInput)));
  out.push(shape('decompression-ref-reused',
    receiptDispatchRegistrationDecompressionGate(
      base({ decompressionRef: 'decompression-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationDecompressionGate(
      base({ decompressionRef: 'decompression-letter-1',
        approval: { ...appr,
          letterRef: 'decompression-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationDecompression() {
  const specs = decompressionSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    decompressionFingerprintsUnique: new Set(
      specs.map((s) => s.decompressionFingerprint)).size,
    compressionFingerprintsUnique: new Set(
      specs.map((s) => s.compressionFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    decompressionOutputFieldCount:
      DECOMPRESSION_OUTPUT_FIELDS.length,
    decompressionStepCap: DECOMPRESSION_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.decompressionFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-decompression-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-decompression-precondition-awaiting-decompressions',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    decompressionSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueDecompressed: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      decompressed: false, recovered: false, persisted: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationDecompression(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.decompressionFingerprintsUnique !== 13) {
    errors.push('decompression_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueDecompressed !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--decompress')) {
    console.error('refused: precondition only, no true decompression');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationDecompression();
  const errors = validateReceiptDispatchRegistrationDecompression(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-decompression-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed,
      x.decompressionManifest && [
        x.decompressionManifest.algorithm,
        x.decompressionManifest.level,
        x.decompressionManifest.compressedBytes,
        x.decompressionManifest.originalBytes,
        x.decompressionManifest.expansionRatio,
        x.decompressionManifest.bombRatio,
        x.decompressionManifest.chunkCount,
        x.decompressionManifest.bodyChecksumOk,
        x.decompressionManifest.roundtripOk],
      x.expectedSum, x.withinDecompressionEdges, x.danglingEdges,
      x.partialDecompression, x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
