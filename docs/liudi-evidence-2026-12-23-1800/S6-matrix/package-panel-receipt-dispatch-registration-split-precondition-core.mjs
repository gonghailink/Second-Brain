// 套餐派单登记拆分前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记合并 mergeSpecs()/RESULT_FIELDS/TIERS/
//        tierChecks()、登记查询 deriveStates() 与登记 slips()
//        依赖边——13单 S6-ORD-R01..R13、预期回执363封（十层
//        各36+派发/总对账/关闭核各1，不与台账36封混计，价格
//        1封 James 全链外单独）、全登记ready只dispatch1单；
//        四档正本 PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对
//        19/19（CMD20261223061，旧三档作废，中档=个人开发
//        者）；价格与全部数值（容量/互联台数/群数量/入门数据
//        源数量等）会员系统自主设置不写死、改数值不重新发布
//        版本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；拆分仅SIM-ONLY（真登记0真拆分0）；
//        price=null；不复制合并/查询/登记判定不改上游本体，
//        只判13单登记拆分面，逐单状态由 deriveStates 真派生、
//        依赖边由 slips() 真取
//  输出：拆分规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/合并指纹/分片策略/载荷白名单/拆分
//        指纹），预期回执363封；拆分闸12闸提案（拆分席只认登记
//        席liudi-s6、批准只认指挥官approve非附条件+独立
//        letterRef不复用splitRef、自批挡、James只汇总明细挡、
//        公开未知挡；分片2-6片、分片席白名单六席liudi-s1..s6
//        含本席留存、同席两片挡、指挥官/James/公开作分片席挡；
//        单片不空、单片上限7单、逐单只入一片跨片重复挡、未知
//        单挡、缺单标partialSplit；已完成单不拆；依赖边跨片/
//        片内/悬空计数；原因+用途必填；载荷白名单7字段不带防
//        重码/letterRef/证据；限速10；夜里离线挂队不拆分；
//        重复幂等splitRef异参复用挡；拆分只读不改状态不产生
//        ack不删原件不覆盖）；判定 receipt-dispatch-
//        registration-split-precondition-awaiting-splits
//  字段：splitSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueSplit=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/splitDone/registered=false
//  错误态：split_missing_field:*/splitter_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        split_detail_blocked:james/viewer_blocked:*/
//        type_unknown:*/reason_missing/purpose_missing/
//        approval_not_approve/approval_conditional/
//        approval_letter_missing/approval_letter_reused/
//        shards_missing/shards_empty/shard_count_over/
//        shard_count_under/shard_empty:*/shard_seat_blocked:*/
//        shard_seat_duplicate:*/shard_cap_over:*/
//        step_unknown:*/step_duplicate:*/summary_with_shards/
//        completed_split_blocked:*/payload_extra_field:*/
//        rate_over_cap/ack_claim/overwrite_claim/delete_claim/
//        tier_unknown:*/tier_calibre_mismatch:*/
//        values_hardcoded_claim/price_hardcoded_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        split_claim/charging_claim/executable_claim/
//        credential_key:*/price_field/extra_field:*/
//        split_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        split-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真拆分不派发不预告不
//       弹卡不追加本体不点亮不部署不公开不收费不删除不自销账；
//       拆分齐≠已拆分≠已登记≠已派发≠已计入≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费；12闸/拆分批准席分级/分片席白
//       名单六席与本席留存/分片2-6与单片上限7/跨片依赖处置/
//       已完成不拆与partialSplit标记/限速10/登记落点待指挥官
//       裁；价格数值会员系统自主设置不写死，具体数按发达国家收
//       入+大厂对比+先收未来钱定（James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、登记审计只判13登记事件
// 覆盖、登记留存只判保留时钟、登记查询只判逐查返回、登记导出
// 只判整批出包、登记导入只判入包对版、登记通知只判一次性推送、
// 登记订阅只判常驻订事件、登记催办只判逾期催、登记升级/回滚
// 只判版本面、登记冻结只判冻/解、登记延期只判延/取消、登记
// 转让只判保管权转席、登记合并只判两源合一——13单登记拆分面
// （谁拆谁批准、分片席白名单、片数上下限、单片空/同席两片/
// 跨片重复、缺单部分拆分、单片上限、已完成挡、依赖边跨片计
// 数、原因必填、载荷白名单、限速、幂等、夜里离线、ack与宣
// 称）此前无一处实算；同名件施工前文件0、开关账「套餐派单登
// 记拆分」命中0。本包真调用上游 mergeSpecs()/deriveStates()/
// slips() 聚合，不复制合并/查询/登记判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { mergeSpecs, RESULT_FIELDS, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-merge-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const SPLIT_FIELDS = ['splitter', 'approver', 'viewer',
  'purpose', 'splitRef', 'reason', 'type', 'shards',
  'registrations', 'completed', 'approval', 'scanCount', 'night',
  'offline', 'payloadFields', 'tierClaim', 'calibreClaim', 'ack',
  'overwrite', 'deleteOriginal'];
export const SPLIT_TYPES = ['detail', 'summary'];
export const SPLITTER = 'liudi-s6';
export const SHARD_SEATS = ['liudi-s1', 'liudi-s2', 'liudi-s3',
  'liudi-s4', 'liudi-s5', 'liudi-s6'];
export const SPLIT_APPROVER = 'commander';
export const SPLIT_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const SHARD_POLICY = 'one-step-one-shard';
export const SHARD_MIN = 2;
export const SHARD_MAX = 6;
export const SHARD_STEP_CAP = 7;
export const SPLIT_RATE_CAP = 10;
export { RESULT_FIELDS, TIERS, tierChecks };

export function splitSpecs() {
  return mergeSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      mergeFingerprint: s.mergeFingerprint,
      shardPolicy: SHARD_POLICY,
      payloadFields: [...RESULT_FIELDS],
    };
    spec.splitFingerprint = sha(JSON.stringify(
      ['split', spec.slipId, spec.mergeFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationSplitGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', splitDone: 'split_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!SPLIT_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['splitter', 'purpose', 'splitRef', 'reason']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `split_missing_field:${f}`);
    }
  }
  if (input.splitter && input.splitter !== SPLITTER) {
    errors.push(`splitter_blocked:${input.splitter}`);
  }
  const type = input.type || 'summary';
  if (!SPLIT_TYPES.includes(type)) errors.push(`type_unknown:${type}`);
  const viewer = input.viewer || 'commander';
  if (!SPLIT_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('split_detail_blocked:james');
  }
  // 无指挥官批准只算提议,valid 但 splitNow=0
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver && approval.approver !== SPLIT_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.splitter) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.splitRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== SPLIT_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > SPLIT_RATE_CAP) {
    errors.push('rate_over_cap');
  }
  if (input.ack) errors.push('ack_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  if (input.deleteOriginal) errors.push('delete_claim');
  for (const f of input.payloadFields || []) {
    if (!RESULT_FIELDS.includes(f)) {
      errors.push(`payload_extra_field:${f}`);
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
  const specs = splitSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const depsOf = Object.fromEntries(
    slips().map((s) => [s.step, s.deps]));
  const states = deriveStates(input.registrations || specs.map(
    (s) => s.step), input.completed || []);
  const shards = input.shards || [];
  const shardOf = {};
  let matched = 0;
  if (type === 'detail') {
    if (!input.shards) errors.push('shards_missing');
    else if (!shards.length) errors.push('shards_empty');
    if (shards.length && shards.length < SHARD_MIN) {
      errors.push('shard_count_under');
    }
    if (shards.length > SHARD_MAX) errors.push('shard_count_over');
    const seenSeats = new Set();
    shards.forEach((sh, i) => {
      if (!SHARD_SEATS.includes(sh.seat)) {
        errors.push(`shard_seat_blocked:${i}:${sh.seat}`);
      } else if (seenSeats.has(sh.seat)) {
        errors.push(`shard_seat_duplicate:${sh.seat}`);
      }
      seenSeats.add(sh.seat);
      const steps = sh.steps || [];
      if (!steps.length) errors.push(`shard_empty:${i}`);
      if (steps.length > SHARD_STEP_CAP) {
        errors.push(`shard_cap_over:${i}`);
      }
      for (const st of steps) {
        if (!spec[st]) errors.push(`step_unknown:${st}`);
        else if (shardOf[st] !== undefined) {
          errors.push(`step_duplicate:${st}`);
        } else {
          shardOf[st] = i;
          matched += 1;
          if (states[st] === 'completed') {
            errors.push(`completed_split_blocked:${st}`);
          }
        }
      }
    });
  } else if (type === 'summary' && shards.length) {
    errors.push('summary_with_shards');
  }
  let crossShardEdges = 0; let withinShardEdges = 0;
  let danglingEdges = 0;
  for (const [st, i] of Object.entries(shardOf)) {
    for (const d of depsOf[st] || []) {
      if (shardOf[d] === undefined) danglingEdges += 1;
      else if (shardOf[d] === i) withinShardEdges += 1;
      else crossShardEdges += 1;
    }
  }
  const partialSplit = type === 'detail' && matched < specs.length
    ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.splitter, input.purpose,
    input.reason, type, shards.map((sh) => [sh.seat,
      [...(sh.steps || [])].sort()]), matched, approved]));
  if (input.splitRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.splitRef)) {
      if (seenRefs.get(input.splitRef) === sig) duplicate = 1;
      else errors.push('split_ref_reused');
    } else seenRefs.set(input.splitRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    splitDone: false, registered: false,
    rows: valid && !queued && type === 'detail'
      ? shards.map((sh) => ({ seat: sh.seat,
        steps: [...(sh.steps || [])] })) : [],
    shardCount: valid && type === 'detail' ? shards.length : 0,
    matched: valid ? matched : 0,
    partialSplit: valid ? partialSplit : 0,
    crossShardEdges: valid ? crossShardEdges : 0,
    withinShardEdges: valid ? withinShardEdges : 0,
    danglingEdges: valid ? danglingEdges : 0,
    splitNow: active ? matched : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = splitSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-SPLIT' };
  const two = [{ seat: 'liudi-s6', steps: S.slice(0, 7) },
    { seat: 'liudi-s3', steps: S.slice(7) }];
  const base = { splitter: 'liudi-s6', purpose: 'sim-split',
    reason: 'sim-shard-custody', type: 'detail', shards: two,
    registrations: S, approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationSplitGate({ ...base,
      splitRef: `SIM-SP-${id}`, ...input }) });
  const out = [];
  out.push(run('all-two-shards', {}));
  out.push(run('six-shards', { shards: [
    { seat: 'liudi-s1', steps: S.slice(0, 3) },
    { seat: 'liudi-s2', steps: S.slice(3, 5) },
    { seat: 'liudi-s3', steps: S.slice(5, 7) },
    { seat: 'liudi-s4', steps: S.slice(7, 9) },
    { seat: 'liudi-s5', steps: S.slice(9, 11) },
    { seat: 'liudi-s6', steps: S.slice(11) }] }));
  out.push(run('partial-three', { shards: [
    { seat: 'liudi-s6', steps: ['dispatch'] },
    { seat: 'liudi-s1', steps: ['delivery', 'arrival'] }] }));
  out.push(run('unregistered-split', { registrations: [] }));
  out.push(run('proposal-only', { approval: undefined }));
  out.push(run('summary-all', { type: 'summary',
    shards: undefined }));
  out.push(run('james-summary', { type: 'summary',
    shards: undefined, viewer: 'james' }));
  out.push(run('payload-subset', { payloadFields: ['slipId',
    'step'] }));
  out.push(run('rate-boundary', { scanCount: 10 }));
  out.push(run('night-queued', { night: true }));
  out.push(run('offline-queued', { offline: true }));
  out.push(run('tier-mid-ok', { tierClaim: { tier: 'mid',
    capacity: '1G', devices: 5, groups: 1,
    audience: '个人开发者' } }));
  out.push(run('configurable-ok', { calibreClaim:
    { valuesHardcoded: false, priceHardcoded: false } }));
  out.push(run('shard-cap-boundary', { shards: [
    { seat: 'liudi-s6', steps: S.slice(0, 7) },
    { seat: 'liudi-s2', steps: S.slice(7, 13) }] }));
  out.push(run('completed-blocked', { completed: ['dispatch'] }));
  out.push(run('completed-all-blocked', { completed: S }));
  out.push(run('shard-count-under', { shards: [
    { seat: 'liudi-s6', steps: S.slice(0, 7) }] }));
  out.push(run('shard-count-over', { shards: [
    ...SHARD_SEATS.map((seat, i) => ({ seat,
      steps: [S[i]] })),
    { seat: 'liudi-s1', steps: [S[6]] }] }));
  out.push(run('shard-empty', { shards: [
    { seat: 'liudi-s6', steps: S.slice(0, 7) },
    { seat: 'liudi-s3', steps: [] }] }));
  out.push(run('shard-seat-duplicate', { shards: [
    { seat: 'liudi-s6', steps: S.slice(0, 7) },
    { seat: 'liudi-s6', steps: S.slice(7) }] }));
  out.push(run('shard-commander', { shards: [
    { seat: 'commander', steps: S.slice(0, 7) },
    { seat: 'liudi-s3', steps: S.slice(7) }] }));
  out.push(run('shard-james', { shards: [
    { seat: 'james', steps: S.slice(0, 7) },
    { seat: 'liudi-s3', steps: S.slice(7) }] }));
  out.push(run('shard-public', { shards: [
    { seat: 'public', steps: S.slice(0, 7) },
    { seat: 'liudi-s3', steps: S.slice(7) }] }));
  out.push(run('shard-unknown-seat', { shards: [
    { seat: 'liudi-s9', steps: S.slice(0, 7) },
    { seat: 'liudi-s3', steps: S.slice(7) }] }));
  out.push(run('shard-cap-over', { shards: [
    { seat: 'liudi-s6', steps: S.slice(0, 8) },
    { seat: 'liudi-s3', steps: S.slice(8) }] }));
  out.push(run('step-duplicate', { shards: [
    { seat: 'liudi-s6', steps: S.slice(0, 7) },
    { seat: 'liudi-s3', steps: ['dispatch', ...S.slice(7)] }] }));
  out.push(run('step-unknown', { shards: [
    { seat: 'liudi-s6', steps: ['nope'] },
    { seat: 'liudi-s3', steps: S.slice(7) }] }));
  out.push(run('shards-missing', { shards: undefined }));
  out.push(run('shards-empty', { shards: [] }));
  out.push(run('summary-with-shards', { type: 'summary' }));
  out.push(run('splitter-wrong', { splitter: 'liudi-s1' }));
  out.push(run('james-detail', { viewer: 'james' }));
  out.push(run('viewer-public', { viewer: 'public',
    type: 'summary', shards: undefined }));
  out.push(run('purpose-missing', { purpose: '' }));
  out.push(run('reason-missing', { reason: '' }));
  out.push(run('type-unknown', { type: 'full' }));
  out.push(run('approval-reject', { approval: { ...appr,
    decision: 'reject' } }));
  out.push(run('approval-conditional', { approval: { ...appr,
    conditional: true } }));
  out.push(run('approval-wrong-seat', { approval: { ...appr,
    approver: 'liudi-s1' } }));
  out.push(run('approval-self', { approval: { ...appr,
    approver: 'liudi-s6' } }));
  out.push(run('approval-letter-missing', { approval:
    { approver: 'commander', decision: 'approve' } }));
  out.push(run('approval-letter-reused', {
    splitRef: 'SIM-SP-SAME',
    approval: { ...appr, letterRef: 'SIM-SP-SAME' } }));
  out.push(run('payload-dedupe', { payloadFields:
    ['dedupeCode'] }));
  out.push(run('payload-evidence', { payloadFields:
    ['evidence'] }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('ack-claim', { ack: true }));
  out.push(run('split-claim', { splitDone: true }));
  out.push(run('overwrite', { overwrite: true }));
  out.push(run('delete-original', { deleteOriginal: true }));
  out.push(run('tier-old-three', { tierClaim: { tier: 'mid',
    devices: 10 } }));
  out.push(run('tier-audience-wrong', { tierClaim:
    { tier: 'mid', audience: '入门开发者' } }));
  out.push(run('values-hardcoded', { calibreClaim:
    { valuesHardcoded: true } }));
  out.push(run('price-hardcoded', { calibreClaim:
    { priceHardcoded: true } }));
  out.push(run('closed-claim', { closed: true }));
  out.push(run('credential-key', { token: 'x' }));
  out.push(run('price-field', { price: 1 }));
  const dupInput = { ...base, splitRef: 'SIM-SP-DUP' };
  receiptDispatchRegistrationSplitGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationSplitGate(dupInput) });
  out.push({ id: 'split-ref-reused',
    ...receiptDispatchRegistrationSplitGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationSplit() {
  const specs = splitSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    splitFingerprintsUnique: new Set(
      specs.map((s) => s.splitFingerprint)).size,
    mergeFingerprintsUnique: new Set(
      specs.map((s) => s.mergeFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    shardSeatCount: SHARD_SEATS.length,
    shardMin: SHARD_MIN, shardMax: SHARD_MAX,
    shardStepCap: SHARD_STEP_CAP,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.splitFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-split-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-split-precondition-awaiting-splits',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    splitSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueSplit: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, splitDone: false,
      deleted: false },
  };
}

export function validateReceiptDispatchRegistrationSplit(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.splitFingerprintsUnique !== 13) {
    errors.push('split_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueSplit !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--split')) {
    console.error('refused: precondition only, no true split');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationSplit();
  const errors = validateReceiptDispatchRegistrationSplit(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-split-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.crossShardEdges, x.withinShardEdges, x.danglingEdges,
      x.partialSplit, x.splitNow, x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
