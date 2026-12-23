// 套餐派单登记分片传输前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记格式转换 formatConversionSpecs()、登记水印
//        receiptDispatchRegistrationWatermarkGate()/manifestFor()/
//        RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、登记查询
//        deriveStates() 与登记 slips() 依赖边——13单S6-ORD-R01
//        ..R13、预期回执363封（不与台账36封混计，价格1封链外
//        单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；分片传输
//        仅 SIM-ONLY 本地内存真分片重组不落盘不外带分片内容
//        （真登记0真传输0，不持有盐值不外发，内存重组不证明已
//        送达或对端重组）；price=null；不复制格式转换/水印/脱
//        敏/查询/登记判定不改上游本体（7,522,363B未动），只判
//        13单登记分片传输面，视图行真调用上游水印闸取标记行、
//        依赖边 slips()真取
//  输出：分片传输规格13单逐单12字段（序/步/单号/依赖数/预期回
//        执/裁席/登记席/单指纹/格式转换指纹/分片策略/清单白名
//        单/分片传输指纹），预期回执363封；分片传输闸12闸提案
//        （分片只认liudi-s6、批准只认指挥官approve非附条件+独
//        立letterRef不复用shardTransferRef、自批挡；受众指挥
//        官/James/其余五席，公开未知本席自发挡；级别承水印闸
//        full只指挥官、masked只其余五席、James只summary，级别
//        受众不对版整拒；载荷json序列化无BOM不超1MiB；分片
//        128-262144字节整数、片数向上取整不超1024防放大、尾
//        片大小对版；逐片序号偏移大小校验和绑定清单，缺片重
//        片多片整拒；乱序按序号重组对版不算损坏，内容调包/损
//        坏片校验和逐名检出；尾片截断/片大小漂移整拒，重组整
//        包大小校验和对版；清单白名单8字段绑定载荷大小/片大小
//        /片数/尾片/整包校验和/逐片校验和总校验和/行数/抑制
//        数；输出白名单7字段不带分片内容/防重码/letterRef/证
//        据；缺单标partialShardTransfer；整批一错全拒；原因+用
//        途必填；载荷白名单7字段；单次上限13单、限速10；夜里
//        离线挂队不测算；重复幂等shardTransferRef异参复用挡；
//        只读不改状态不产生ack不宣称已传输已送达）；判定
//        receipt-dispatch-registration-shard-transfer-
//        precondition-awaiting-transfers
//  字段：shardTransferSpecs[]；tiers[]；tierChecks[]；
//        scenarios[]；totals；trueRegistered=0；
//        trueTransferred=0；trueDispatched=0；counted=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/transferred/delivered/persisted/
//        registered/credentialTouched/deleted=false
//  错误态：shard_transfer_missing_field:*/sharder_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        shard_size_blocked:*/shard_count_over_cap/
//        payload_too_large/bom_blocked/
//        presented_missing/presented_mismatch:*/
//        presented_extra_field:*/presented_in_plan/
//        presented_shard_mismatch:*/presented_variant_unknown:*/
//        presented_payload_too_large/
//        presented_shard_count_over_cap/
//        reassemble_failed:*/roundtrip_mismatch/
//        completed_without_registration:*/step_unknown:*/
//        steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/
//        shard_transfer_output_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/transferred_claim/delivered_claim/
//        persisted_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/shard_transfer_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        shard-transfer-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真传输不派发不预告不弹
//       卡不追加本体不点亮不部署不公开不收费不删除不自销账不碰
//       凭证值不外发不外带分片内容；分片齐≠已传输≠已送达≠已
//       登记≠已派发≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠
//       可收费≠已删除；内存分片重组只是前置测算，真通道送达与
//       对端重组未证；12闸/分片批准受众分级/片大小128-262144
//       与片数1024上限/逐片校验和绑定与乱序重组口径/缺重多截
//       断损坏整拒口径/partialShardTransfer标记/限速10/登记落
//       点待指挥官裁；价格数值会员系统自主设置不写死，具体数按
//       发达国家收入+大厂对比+先收未来钱定（James未定），军师
//       API不外卖，真盐值创建/保管升James保留域。
// 真缺口：登记格式转换只判格式往返，导出只判整批出包，查询只判
// 逐查，脱敏只判谁看哪级，水印只判逐行标记，压缩解压只判字节
// 体积与炸弹，其余登记面各判本面——13单登记分片传输面此前无实
// 算（切几片每片多大/逐片校验和偏移绑定/缺片重片乱序多片检出/
// 截断尾片损坏片挡/重组整包对版/片数放大上限无实算）；同名件施
// 工前文件0、开关账「套餐派单登记分片」命中0（ERP/备份同名件判
// 各自单，不混）。本包真调用上游水印闸取视图行，内存序列化-分
// 片-重组-校验和往返对版，不复制格式转换/水印/脱敏/查询/登记判
// 定、不改上游本体、不持有盐值、不外带分片内容。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { formatConversionSpecs }
  from './package-panel-receipt-dispatch-registration-format-conversion-precondition-core.mjs';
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
export const SHARD_TRANSFER_FIELDS = ['sharder', 'approver',
  'audience', 'level', 'purpose', 'shardTransferRef', 'reason',
  'type', 'mode', 'steps', 'registered', 'completed', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'shardTransferOutputFields', 'shardSize', 'encoding', 'bom',
  'saltRef', 'presentedManifest', 'presentedVariant',
  'tierClaim', 'replayCheck', 'calibreClaim',
  'ack', 'overwrite', 'deletePrior'];
export const SHARD_TRANSFER_TYPES = ['detail', 'summary'];
export const SHARD_TRANSFER_MODES = ['plan', 'verify'];
export const SHARDER = 'liudi-s6';
export const SHARD_TRANSFER_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, formatConversionSpecs };
export const SALT_REF = WATERMARK_SALT_REF;
export const SHARD_TRANSFER_MANIFEST_FIELDS = ['payloadBytes',
  'shardSize', 'shardCount', 'tailBytes', 'payloadChecksum',
  'shardsChecksum', 'rowCount', 'suppressed'];
export const SHARD_TRANSFER_OUTPUT_FIELDS =
  [...SHARD_TRANSFER_MANIFEST_FIELDS].slice(0, 7);
export const SHARD_TRANSFER_POLICY =
  'seq-offset-checksum-bound-reassemble';
export const SHARD_TRANSFER_STEP_CAP = 13;
export const SHARD_TRANSFER_RATE_CAP = 10;
export const SHARD_SIZE_MIN = 128;
export const SHARD_SIZE_MAX = 262144;
export const SHARD_COUNT_CAP = 1024;
export const MAX_PAYLOAD_BYTES = 1048576;
export const PRESENTED_VARIANTS = ['exact', 'shuffled',
  'missing-shard', 'duplicate-shard', 'corrupt-shard',
  'truncated-tail', 'extra-shard', 'swapped-content'];

export function shardPayload(payload, shardSize) {
  if (!Number.isInteger(shardSize) ||
    shardSize < SHARD_SIZE_MIN || shardSize > SHARD_SIZE_MAX) {
    throw new Error('shard-size-out-of-range:' + shardSize);
  }
  const buf = Buffer.isBuffer(payload) ? payload
    : Buffer.from(String(payload), 'utf8');
  if (buf.length > MAX_PAYLOAD_BYTES) {
    throw new Error('payload-too-large:' + buf.length);
  }
  const count = Math.max(1, Math.ceil(buf.length / shardSize));
  if (count > SHARD_COUNT_CAP) {
    throw new Error('shard-count-over-cap:' + count);
  }
  const shards = [];
  for (let seq = 0; seq < count; seq++) {
    const offset = seq * shardSize;
    const data = buf.subarray(offset,
      Math.min(buf.length, offset + shardSize));
    shards.push({ seq, offset, size: data.length,
      checksum: sha(data).slice(0, 12), data: Buffer.from(data) });
  }
  return shards;
}
export function reassembleShards(shards, shardSize,
  payloadBytes) {
  const count = Math.max(1,
    Math.ceil(payloadBytes / shardSize));
  const bySeq = new Map();
  for (const s of shards) {
    if (bySeq.has(s.seq)) {
      throw new Error('duplicate-shard:' + s.seq);
    }
    if (!Number.isInteger(s.seq) || s.seq < 0 ||
      s.seq >= count) {
      throw new Error('extra-shard:' + s.seq);
    }
    bySeq.set(s.seq, s);
  }
  for (let seq = 0; seq < count; seq++) {
    if (!bySeq.has(seq)) {
      throw new Error('missing-shard:' + seq);
    }
  }
  const parts = [];
  for (let seq = 0; seq < count; seq++) {
    const s = bySeq.get(seq);
    const wantOffset = seq * shardSize;
    const wantSize = Math.min(shardSize,
      payloadBytes - wantOffset);
    if (s.offset !== wantOffset) {
      throw new Error('shard-offset-drift:' + seq);
    }
    if (s.size !== wantSize || s.data.length !== wantSize) {
      throw new Error(seq === count - 1
        ? 'truncated-tail:' + seq
        : 'shard-size-drift:' + seq);
    }
    if (sha(s.data).slice(0, 12) !== s.checksum) {
      throw new Error('corrupt-shard:' + seq);
    }
    parts.push(s.data);
  }
  return Buffer.concat(parts);
}
export function shardManifestFor(rows, shardSize, suppressed = 0) {
  const payload = Buffer.from(JSON.stringify(rows), 'utf8');
  const shards = shardPayload(payload, shardSize);
  const back = reassembleShards(shards, shardSize,
    payload.length);
  return { payloadBytes: payload.length, shardSize,
    shardCount: shards.length,
    tailBytes: shards[shards.length - 1].size,
    payloadChecksum: sha(payload).slice(0, 12),
    shardsChecksum: sha(shards.map(
      (s) => s.checksum).join(',')).slice(0, 12),
    rowCount: rows.length, suppressed,
    shardChecksums: shards.map((s) => s.checksum),
    roundtripOk: back.equals(payload), shards };
}
export function shardVariantOf(shards, variant) {
  const copy = shards.map((s) => ({ ...s,
    data: Buffer.from(s.data) }));
  if (variant === 'exact') return copy;
  if (variant === 'shuffled') return [...copy].reverse();
  if (variant === 'missing-shard') {
    return copy.filter((s) => s.seq !==
      Math.min(1, copy.length - 1));
  }
  if (variant === 'duplicate-shard') {
    return [...copy, { ...copy[0],
      data: Buffer.from(copy[0].data) }];
  }
  if (variant === 'corrupt-shard') {
    const t = copy[Math.min(1, copy.length - 1)];
    if (t.data.length) t.data[0] ^= 0xff;
    return copy;
  }
  if (variant === 'truncated-tail') {
    const t = copy[copy.length - 1];
    t.data = t.data.subarray(0,
      Math.max(0, t.data.length - 3));
    t.size = t.data.length;
    return copy;
  }
  if (variant === 'extra-shard') {
    return [...copy, { seq: copy.length,
      offset: copy.length * (copy[0]?.size || 0),
      size: 1, checksum: sha('x').slice(0, 12),
      data: Buffer.from('x') }];
  }
  // swapped-content: 两片内容互换（校验和随原片走，逐名检出）
  if (copy.length >= 2) {
    const d0 = copy[0].data; const d1 = copy[1].data;
    copy[0] = { ...copy[0], data: d1, size: d1.length };
    copy[1] = { ...copy[1], data: d0, size: d0.length };
  } else if (copy[0]?.data.length) {
    copy[0].data[0] ^= 0xff;
  }
  return copy;
}

export function shardTransferSpecs() {
  return formatConversionSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      formatConversionFingerprint: s.formatConversionFingerprint,
      shardTransferPolicy: SHARD_TRANSFER_POLICY,
      manifestFields: [...SHARD_TRANSFER_MANIFEST_FIELDS],
    };
    spec.shardTransferFingerprint = sha(JSON.stringify(
      ['shard-transfer', spec.slipId,
        spec.formatConversionFingerprint, spec.registrar]))
      .slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationShardTransferGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    transferred: 'transferred_claim',
    delivered: 'delivered_claim',
    persisted: 'persisted_claim',
    externalDestination: 'external_destination_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) {
      errors.push(`credential_key:${k}`);
    } else if (k === 'saltValue' || k === 'salt') {
      errors.push('salt_value_blocked');
    } else if (k === 'mapping' || k === 'pseudonymMap') {
      errors.push('mapping_blocked');
    } else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!SHARD_TRANSFER_FIELDS.includes(k) &&
      !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['sharder', 'audience', 'level', 'purpose',
    'shardTransferRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `shard_transfer_missing_field:${f}`);
    }
  }
  if (input.sharder && input.sharder !== SHARDER) {
    errors.push(`sharder_blocked:${input.sharder}`);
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
  if (!SHARD_TRANSFER_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!SHARD_TRANSFER_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const shardSize = input.shardSize ?? 512;
  if (!Number.isInteger(shardSize) ||
    shardSize < SHARD_SIZE_MIN || shardSize > SHARD_SIZE_MAX) {
    errors.push(`shard_size_blocked:${shardSize}`);
  }
  if (input.encoding !== undefined &&
    input.encoding !== 'utf-8') {
    errors.push(`encoding_blocked:${input.encoding}`);
  }
  if (input.bom === true) errors.push('bom_blocked');
  const variant = input.presentedVariant || 'exact';
  if (!PRESENTED_VARIANTS.includes(variant)) {
    errors.push(`presented_variant_unknown:${variant}`);
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== SHARD_TRANSFER_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.sharder) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) {
      errors.push('approval_letter_missing');
    } else if (approval.letterRef ===
      input.shardTransferRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver &&
    input.approver !== SHARD_TRANSFER_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > SHARD_TRANSFER_RATE_CAP) {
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
  for (const f of input.shardTransferOutputFields || []) {
    if (!SHARD_TRANSFER_OUTPUT_FIELDS.includes(f)) {
      errors.push(`shard_transfer_output_extra_field:${f}`);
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
  const specs = shardTransferSpecs();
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
    if (steps.length > SHARD_TRANSFER_STEP_CAP) {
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
  const upstreamRef = 'st-up-' + sha(JSON.stringify([
    input.shardTransferRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'shard-transfer-view',
    watermarkRef: upstreamRef, reason: 'shard-transfer-view',
    type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-ST-UP-1' },
  });
  let stManifest = null;
  let verify = null;
  const sizeOk = Number.isInteger(shardSize) &&
    shardSize >= SHARD_SIZE_MIN && shardSize <= SHARD_SIZE_MAX;
  if (view.valid && sizeOk) {
    const rows = level === 'summary'
      ? [{ ready: view.summary.ready,
          waiting: view.summary['registered-waiting-deps'],
          mark: view.summaryMark.mark,
          recipient: view.summaryMark.recipient,
          purpose: view.summaryMark.purpose,
          level: view.summaryMark.level }]
      : view.marks;
    try {
      const m = shardManifestFor(rows, shardSize,
        view.suppressed);
      if (!m.roundtripOk) errors.push('roundtrip_mismatch');
      if (m.payloadBytes > MAX_PAYLOAD_BYTES) {
        errors.push('payload_too_large');
      }
      if (m.shardCount > SHARD_COUNT_CAP) {
        errors.push('shard_count_over_cap');
      }
      const presentedShards = PRESENTED_VARIANTS.includes(variant)
        ? shardVariantOf(m.shards, variant) : m.shards;
      let shardError = null;
      try {
        const back = reassembleShards(presentedShards, shardSize,
          m.payloadBytes);
        if (sha(back).slice(0, 12) !== m.payloadChecksum) {
          shardError = 'payload-checksum-mismatch';
        }
      } catch (e) { shardError = e.message; }
      const presented = input.presentedManifest;
      if (mode === 'verify') {
        if (!presented || typeof presented !== 'object') {
          errors.push('presented_missing');
        } else {
          for (const k of Object.keys(presented)) {
            if (!SHARD_TRANSFER_MANIFEST_FIELDS.includes(k)) {
              errors.push(`presented_extra_field:${k}`);
            }
          }
          if (typeof presented.payloadBytes === 'number' &&
            presented.payloadBytes > MAX_PAYLOAD_BYTES) {
            errors.push('presented_payload_too_large');
          }
          if (typeof presented.shardCount === 'number' &&
            presented.shardCount > SHARD_COUNT_CAP) {
            errors.push('presented_shard_count_over_cap');
          }
          const mismatched =
            SHARD_TRANSFER_MANIFEST_FIELDS.filter(
              (f) => presented[f] !== m[f]);
          if (mismatched.length) {
            errors.push(
              `presented_mismatch:${mismatched.join(',')}`);
          }
          verify = { mismatched,
            exact: mismatched.length === 0 && !shardError,
            variant, shardError };
        }
        if (shardError) {
          errors.push(
            `presented_shard_mismatch:${variant}:${shardError}`);
        }
      } else if (presented) {
        errors.push('presented_in_plan');
      }
      stManifest = { payloadBytes: m.payloadBytes,
        shardSize: m.shardSize, shardCount: m.shardCount,
        tailBytes: m.tailBytes,
        payloadChecksum: m.payloadChecksum,
        shardsChecksum: m.shardsChecksum,
        rowCount: m.rowCount, suppressed: m.suppressed,
        shardChecksums: m.shardChecksums,
        roundtripOk: m.roundtripOk, shardError };
    } catch (e) {
      errors.push(`reassemble_failed:${e && e.message || 'error'}`);
    }
  }
  const queued = !!(input.night || input.offline);
  if (!view.valid && errors.length === 0) {
    errors.push('upstream_view_invalid');
  }
  const withinEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => chosen.has(d)).length, 0);
  const danglingEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => !chosen.has(d)).length, 0);
  const fingerprint = sha(JSON.stringify([
    input.sharder, audience, level, input.purpose,
    input.shardTransferRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, shardSize,
    [...registered].sort(), [...completed].sort(),
    input.presentedManifest || null,
    mode === 'verify' ? variant : null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.shardTransferRef) {
    const prior = seenRefs.get(input.shardTransferRef);
    if (prior && prior !== fingerprint) {
      errors.push('shard_transfer_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.shardTransferRef, fingerprint);
  }
  if (input.replayCheck &&
    input.replayCheck.shardTransferRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.shardTransferRef) &&
    seenRefs.get(input.replayCheck.shardTransferRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.shardTransferRef !==
      input.shardTransferRef) {
    errors.push('shard_transfer_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    shardTransferManifest: active ? stManifest : null,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinShardTransferEdges: withinEdges, danglingEdges,
    partialShardTransfer: chosen.size > 0 && chosen.size < 13,
    transferred: false, delivered: false, persisted: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = shardTransferSpecs();
  const S = specs.map((s) => s.step);
  const part = S.slice(0, 3);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-ST-1' };
  let n = 0;
  const base = (over = {}) => ({
    sharder: 'liudi-s6', audience: 'liudi-s1', level: 'masked',
    purpose: 'share-registration-view',
    shardTransferRef: `shard-transfer-${++n}`,
    reason: 'audience-view', type: 'detail', mode: 'plan',
    steps: S, saltRef: SALT_REF, manifest: manifestFor(S),
    shardSize: 512, approval: appr, ...over });
  const probe = receiptDispatchRegistrationShardTransferGate(
    base({ shardTransferRef: 'shard-transfer-probe' }));
  const probeManifest = Object.fromEntries(
    SHARD_TRANSFER_MANIFEST_FIELDS.map(
      (f) => [f, probe.shardTransferManifest[f]]));
  const list = [
    ['all-registered-masked-512', base()],
    ['unregistered', base({ registered: [] })],
    ['all-completed', base({ completed: S })],
    ['frontier-completed', base({ completed: S.slice(0, 2) })],
    ['full-commander', base({ audience: 'commander',
      level: 'full' })],
    ['summary-james', base({ audience: 'james',
      level: 'summary', type: 'summary', steps: undefined })],
    ['summary-commander-mismatch', base({
      audience: 'commander', level: 'summary', type: 'summary',
      steps: undefined })],
    ['partial-3', base({ steps: part,
      manifest: manifestFor(part) })],
    ['propose-only', base({ approval: undefined })],
    ['shard-128', base({ shardSize: 128 })],
    ['shard-1024', base({ shardSize: 1024 })],
    ['shard-max-single', base({ shardSize: 262144 })],
    ['full-shard-128', base({ audience: 'commander',
      level: 'full', shardSize: 128 })],
    ['verify-exact', base({ mode: 'verify',
      presentedManifest: probeManifest })],
    ['verify-shuffled', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'shuffled' })],
    ['field-subset', base({
      payloadFields: ['state'],
      shardTransferOutputFields: ['payloadBytes',
        'shardSize', 'shardCount'] })],
    ['rate-boundary', base({ scanCount: 10 })],
    ['night-queued', base({ night: true })],
    ['offline-queued', base({ offline: true })],
    // 挡景逐名
    ['sharder-wrong', base({ sharder: 'liudi-s1' })],
    ['approver-wrong', base({ approval: { ...appr,
      approver: 'liudi-s2' } })],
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
    ['masked-to-commander', base({ audience: 'commander' })],
    ['masked-to-james', base({ audience: 'james' })],
    ['summary-to-seat', base({ level: 'summary',
      type: 'summary', steps: undefined })],
    ['level-unknown', base({ level: 'raw' })],
    ['type-unknown', base({ type: 'dump' })],
    ['mode-unknown', base({ mode: 'transfer' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'saltref:other' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['shard-size-too-small', base({ shardSize: 127 })],
    ['shard-size-too-large', base({ shardSize: 262145 })],
    ['shard-size-fraction', base({ shardSize: 512.5 })],
    ['shard-size-zero', base({ shardSize: 0 })],
    ['encoding-utf16', base({ encoding: 'utf-16' })],
    ['bom', base({ bom: true })],
    ['verify-missing', base({ mode: 'verify' })],
    ['verify-checksum-tamper', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        payloadChecksum: 'deadbeef0000' } })],
    ['verify-shardcount-tamper', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        shardCount: probeManifest.shardCount + 1 } })],
    ['verify-shardsize-tamper', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        shardSize: 256 } })],
    ['verify-extra-field', base({ mode: 'verify',
      presentedManifest: { ...probeManifest, dedupeCode: 'x' } })],
    ['verify-payload-too-large', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        payloadBytes: MAX_PAYLOAD_BYTES + 1 } })],
    ['verify-shard-count-over', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        shardCount: SHARD_COUNT_CAP + 1 } })],
    ['verify-missing-shard', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'missing-shard' })],
    ['verify-duplicate-shard', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'duplicate-shard' })],
    ['verify-corrupt-shard', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'corrupt-shard' })],
    ['verify-truncated-tail', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'truncated-tail' })],
    ['verify-extra-shard', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'extra-shard' })],
    ['verify-swapped-content', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'swapped-content' })],
    ['presented-in-plan', base({
      presentedManifest: probeManifest })],
    ['variant-unknown', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'mutated' })],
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
    ['output-extra-shard-content', base({
      shardTransferOutputFields: ['shardContent'] })],
    ['output-extra-dedupe', base({
      shardTransferOutputFields: ['dedupeCode'] })],
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['transferred-claim', base({ transferred: true })],
    ['delivered-claim', base({ delivered: true })],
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
    shardTransferManifest: r.shardTransferManifest,
    summary: r.summary, suppressedCells: r.suppressedCells,
    verify: r.verify, expectedSum: r.expectedSum,
    withinShardTransferEdges: r.withinShardTransferEdges,
    danglingEdges: r.danglingEdges,
    partialShardTransfer: r.partialShardTransfer,
    transferred: r.transferred, delivered: r.delivered,
    closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationShardTransferGate(input)));
  const dupInput = base({
    shardTransferRef: 'shard-transfer-dup-1' });
  receiptDispatchRegistrationShardTransferGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationShardTransferGate(dupInput)));
  out.push(shape('shard-transfer-ref-reused',
    receiptDispatchRegistrationShardTransferGate(
      base({ shardTransferRef: 'shard-transfer-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationShardTransferGate(
      base({ shardTransferRef: 'shard-transfer-letter-1',
        approval: { ...appr,
          letterRef: 'shard-transfer-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationShardTransfer() {
  const specs = shardTransferSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    shardTransferFingerprintsUnique: new Set(
      specs.map((s) => s.shardTransferFingerprint)).size,
    formatConversionFingerprintsUnique: new Set(
      specs.map((s) => s.formatConversionFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    shardTransferOutputFieldCount:
      SHARD_TRANSFER_OUTPUT_FIELDS.length,
    shardTransferStepCap: SHARD_TRANSFER_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.shardTransferFingerprint)))
      .slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-shard-transfer-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-shard-transfer-precondition-awaiting-transfers',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    shardTransferSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueTransferred: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      transferred: false, delivered: false, persisted: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationShardTransfer(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.shardTransferFingerprintsUnique !== 13) {
    errors.push('shard_transfer_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueTransferred !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--transfer')) {
    console.error('refused: precondition only, no true transfer');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationShardTransfer();
  const errors =
    validateReceiptDispatchRegistrationShardTransfer(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-shard-transfer-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed,
      x.shardTransferManifest && [
        x.shardTransferManifest.payloadBytes,
        x.shardTransferManifest.shardSize,
        x.shardTransferManifest.shardCount,
        x.shardTransferManifest.tailBytes,
        x.shardTransferManifest.rowCount,
        x.shardTransferManifest.roundtripOk],
      x.expectedSum, x.withinShardTransferEdges,
      x.danglingEdges, x.partialShardTransfer, x.errors]),
    errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
