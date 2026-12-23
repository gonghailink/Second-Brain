// 套餐派单登记克隆前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记拆分 splitSpecs()/RESULT_FIELDS/TIERS/
//        tierChecks()、登记查询 deriveStates() 与登记 slips()
//        依赖边——13单 S6-ORD-R01..R13、预期回执363封（十层
//        各36+派发/总对账/关闭核各1，不与台账36封混计，价格
//        1封 James 全链外单独）、全登记ready只dispatch1单；
//        四档正本 PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对
//        19/19（CMD20261223061，旧三档作废，中档=个人开发
//        者）；价格与全部数值（容量/互联台数/群数量/入门数据
//        源数量等）会员系统自主设置不写死、改数值不重新发布
//        版本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；克隆仅SIM-ONLY（真登记0真克隆0）；
//        price=null；不复制拆分/查询/登记判定不改上游本体，
//        只判13单登记克隆面，逐单源状态由 deriveStates 真派
//        生、依赖边由 slips() 真取
//  输出：克隆规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/拆分指纹/克隆策略/载荷白名单/克隆
//        指纹），预期回执363封；克隆闸12闸提案（克隆席只认登
//        记席liudi-s6、批准只认指挥官approve非附条件+独立
//        letterRef不复用cloneRef、自批挡、James只汇总明细挡、
//        公开未知挡；目标席白名单六席liudi-s1..s6含本席、指挥
//        官/James/公开作目标挡；目标命名空间必填且异于源命名空
//        间、同名覆盖源挡；克隆单号与指纹全新派生不复用源单号
//        防重码letterRef；只克隆规格不克隆状态回执、克隆件一律
//        unregistered起步completed源不带完成态；全量13单、缺单
//        标partialClone；代数上限2代防无限增殖、单次上限13单；
//        依赖边克隆内/悬空计数；原因+用途必填；载荷白名单7字段
//        不带防重码/letterRef/证据；限速10；夜里离线挂队不克
//        隆；重复幂等cloneRef异参复用挡；克隆只读不改源状态不
//        产生ack不删原件不覆盖）；判定 receipt-dispatch-
//        registration-clone-precondition-awaiting-clones
//  字段：cloneSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueCloned=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/cloned/registered=false
//  错误态：clone_missing_field:*/cloner_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        clone_detail_blocked:james/viewer_blocked:*/
//        target_seat_blocked:*/target_namespace_missing/
//        target_namespace_same_as_source/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/generation_invalid/
//        generation_over_cap/carry_state_blocked/
//        carry_receipts_blocked/reuse_slip_id_blocked/
//        steps_missing/steps_empty/steps_over_cap/
//        step_unknown:*/step_duplicate:*/summary_with_steps/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/clone_claim/charging_claim/
//        executable_claim/credential_key:*/price_field/
//        extra_field:*/clone_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        clone-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真克隆不派发不预告不
//       弹卡不追加本体不点亮不部署不公开不收费不删除不自销账；
//       克隆齐≠已克隆≠已登记≠已派发≠已计入≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费；12闸/克隆批准席分级/目标席白
//       名单六席与本席目标/命名空间异源/代数上限2/只克隆规格
//       不带状态回执/partialClone标记/限速10/登记落点待指挥官
//       裁；价格数值会员系统自主设置不写死，具体数按发达国家收
//       入+大厂对比+先收未来钱定（James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、登记审计只判13登记事件
// 覆盖、登记留存只判保留时钟、登记查询只判逐查返回、登记导出
// 只判整批出包、登记导入只判入包对版、登记通知只判一次性推送、
// 登记订阅只判常驻订事件、登记催办只判逾期催、登记升级/回滚
// 只判版本面、登记冻结只判冻/解、登记延期只判延/取消、登记
// 转让只判保管权转席、登记合并只判两源合一、登记拆分只判分片
// 保管——13单登记克隆面（谁克隆谁批准、目标席白名单、目标命名
// 空间异源防覆盖、克隆单号指纹全新派生、只克隆规格不带状态回
// 执、代数上限防增殖、缺单部分克隆、依赖边克隆内计数、原因必
// 填、载荷白名单、限速、幂等、夜里离线、ack与宣称）此前无一
// 处实算；同名件施工前文件0、开关账「套餐派单登记克隆」命中
// 0。本包真调用上游 splitSpecs()/deriveStates()/slips() 聚合，
// 不复制拆分/查询/登记判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { splitSpecs, RESULT_FIELDS, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-split-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const CLONE_FIELDS = ['cloner', 'approver', 'viewer',
  'purpose', 'cloneRef', 'reason', 'type', 'steps', 'targetSeat',
  'targetNamespace', 'generation', 'carryState', 'carryReceipts',
  'reuseSlipId', 'registrations', 'completed', 'approval',
  'scanCount', 'night', 'offline', 'payloadFields', 'tierClaim',
  'calibreClaim', 'ack', 'overwrite', 'deleteOriginal'];
export const CLONE_TYPES = ['detail', 'summary'];
export const CLONER = 'liudi-s6';
export const TARGET_SEATS = ['liudi-s1', 'liudi-s2', 'liudi-s3',
  'liudi-s4', 'liudi-s5', 'liudi-s6'];
export const CLONE_APPROVER = 'commander';
export const CLONE_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const SOURCE_NAMESPACE =
  'package-panel-receipt-dispatch-registration';
export const CLONE_POLICY = 'spec-only-fresh-identity';
export const GENERATION_CAP = 2;
export const CLONE_STEP_CAP = 13;
export const CLONE_RATE_CAP = 10;
export { RESULT_FIELDS, TIERS, tierChecks };

export function cloneSpecs() {
  return splitSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      splitFingerprint: s.splitFingerprint,
      clonePolicy: CLONE_POLICY,
      payloadFields: [...RESULT_FIELDS],
    };
    spec.cloneFingerprint = sha(JSON.stringify(
      ['clone', spec.slipId, spec.splitFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationCloneGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', cloned: 'clone_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!CLONE_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['cloner', 'purpose', 'cloneRef', 'reason',
    'targetSeat', 'targetNamespace']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : f === 'targetNamespace' ? 'target_namespace_missing'
            : `clone_missing_field:${f}`);
    }
  }
  if (input.cloner && input.cloner !== CLONER) {
    errors.push(`cloner_blocked:${input.cloner}`);
  }
  if (input.targetSeat && !TARGET_SEATS.includes(input.targetSeat)) {
    errors.push(`target_seat_blocked:${input.targetSeat}`);
  }
  if (input.targetNamespace &&
    input.targetNamespace === SOURCE_NAMESPACE) {
    errors.push('target_namespace_same_as_source');
  }
  const generation = input.generation ?? 1;
  if (!Number.isInteger(generation) || generation < 1) {
    errors.push('generation_invalid');
  } else if (generation > GENERATION_CAP) {
    errors.push('generation_over_cap');
  }
  if (input.carryState) errors.push('carry_state_blocked');
  if (input.carryReceipts) errors.push('carry_receipts_blocked');
  if (input.reuseSlipId) errors.push('reuse_slip_id_blocked');
  const type = input.type || 'summary';
  if (!CLONE_TYPES.includes(type)) errors.push(`type_unknown:${type}`);
  const viewer = input.viewer || 'commander';
  if (!CLONE_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('clone_detail_blocked:james');
  }
  // 无指挥官批准只算提议,valid 但 cloneNow=0
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver && approval.approver !== CLONE_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.cloner) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.cloneRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== CLONE_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > CLONE_RATE_CAP) {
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
  const specs = cloneSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const depsOf = Object.fromEntries(
    slips().map((s) => [s.step, s.deps]));
  const states = deriveStates(input.registrations || specs.map(
    (s) => s.step), input.completed || []);
  const steps = input.steps || [];
  const clonedSteps = new Set();
  let matched = 0;
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > CLONE_STEP_CAP) {
      errors.push('steps_over_cap');
    }
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (clonedSteps.has(st)) {
        errors.push(`step_duplicate:${st}`);
      } else {
        clonedSteps.add(st);
        matched += 1;
      }
    }
  } else if (type === 'summary' && steps.length) {
    errors.push('summary_with_steps');
  }
  let withinCloneEdges = 0; let danglingEdges = 0;
  for (const st of clonedSteps) {
    for (const d of depsOf[st] || []) {
      if (clonedSteps.has(d)) withinCloneEdges += 1;
      else danglingEdges += 1;
    }
  }
  const partialClone = type === 'detail' && matched < specs.length
    ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.cloner, input.purpose,
    input.reason, type, input.targetSeat, input.targetNamespace,
    generation, [...steps].sort(), matched, approved]));
  if (input.cloneRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.cloneRef)) {
      if (seenRefs.get(input.cloneRef) === sig) duplicate = 1;
      else errors.push('clone_ref_reused');
    } else seenRefs.set(input.cloneRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  const rows = valid && !queued && type === 'detail'
    ? [...clonedSteps].map((st) => ({
      slipId: `CLONE-${spec[st].slipId}`, step: st,
      seq: spec[st].seq, depsCount: spec[st].depsCount,
      expectedReceipts: spec[st].expectedReceipts,
      state: 'unregistered',
      fingerprint: sha(JSON.stringify(['clone-row',
        input.targetNamespace, generation, st,
        spec[st].cloneFingerprint])).slice(0, 12),
      sourceState: states[st],
    })) : [];
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    cloned: false, registered: false,
    rows,
    matched: valid ? matched : 0,
    partialClone: valid ? partialClone : 0,
    withinCloneEdges: valid ? withinCloneEdges : 0,
    danglingEdges: valid ? danglingEdges : 0,
    cloneNow: active ? matched : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = cloneSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-CLONE' };
  const base = { cloner: 'liudi-s6', purpose: 'sim-clone',
    reason: 'sim-drill-template', type: 'detail', steps: S,
    targetSeat: 'liudi-s1',
    targetNamespace: 'package-registration-drill-1',
    generation: 1, registrations: S, approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationCloneGate({ ...base,
      cloneRef: `SIM-CL-${id}`, ...input }) });
  const out = [];
  out.push(run('all-clone', {}));
  out.push(run('generation-2', { generation: 2,
    targetNamespace: 'package-registration-drill-2' }));
  out.push(run('target-self-seat', { targetSeat: 'liudi-s6' }));
  out.push(run('partial-three', {
    steps: ['dispatch', 'delivery', 'arrival'] }));
  out.push(run('unregistered-source', { registrations: [] }));
  out.push(run('completed-source-spec-only', { completed: S }));
  out.push(run('proposal-only', { approval: undefined }));
  out.push(run('summary-all', { type: 'summary',
    steps: undefined }));
  out.push(run('james-summary', { type: 'summary',
    steps: undefined, viewer: 'james' }));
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
  out.push(run('target-commander', { targetSeat: 'commander' }));
  out.push(run('target-james', { targetSeat: 'james' }));
  out.push(run('target-public', { targetSeat: 'public' }));
  out.push(run('target-unknown', { targetSeat: 'liudi-s9' }));
  out.push(run('namespace-same', {
    targetNamespace: SOURCE_NAMESPACE }));
  out.push(run('namespace-missing', { targetNamespace: '' }));
  out.push(run('generation-over', { generation: 3 }));
  out.push(run('generation-invalid', { generation: 0 }));
  out.push(run('carry-state', { carryState: true }));
  out.push(run('carry-receipts', { carryReceipts: true }));
  out.push(run('reuse-slip-id', { reuseSlipId: true }));
  out.push(run('steps-missing', { steps: undefined }));
  out.push(run('steps-empty', { steps: [] }));
  out.push(run('steps-over-cap', { steps: [...S, 'dispatch'] }));
  out.push(run('step-unknown', { steps: ['nope'] }));
  out.push(run('step-duplicate', {
    steps: ['dispatch', 'dispatch'] }));
  out.push(run('summary-with-steps', { type: 'summary' }));
  out.push(run('cloner-wrong', { cloner: 'liudi-s1' }));
  out.push(run('james-detail', { viewer: 'james' }));
  out.push(run('viewer-public', { viewer: 'public',
    type: 'summary', steps: undefined }));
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
    cloneRef: 'SIM-CL-SAME',
    approval: { ...appr, letterRef: 'SIM-CL-SAME' } }));
  out.push(run('payload-dedupe', { payloadFields:
    ['dedupeCode'] }));
  out.push(run('payload-evidence', { payloadFields:
    ['evidence'] }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('ack-claim', { ack: true }));
  out.push(run('clone-claim', { cloned: true }));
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
  const dupInput = { ...base, cloneRef: 'SIM-CL-DUP' };
  receiptDispatchRegistrationCloneGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationCloneGate(dupInput) });
  out.push({ id: 'clone-ref-reused',
    ...receiptDispatchRegistrationCloneGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationClone() {
  const specs = cloneSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    cloneFingerprintsUnique: new Set(
      specs.map((s) => s.cloneFingerprint)).size,
    splitFingerprintsUnique: new Set(
      specs.map((s) => s.splitFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    targetSeatCount: TARGET_SEATS.length,
    generationCap: GENERATION_CAP,
    cloneStepCap: CLONE_STEP_CAP,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.cloneFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-clone-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-clone-precondition-awaiting-clones',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    cloneSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueCloned: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, cloned: false,
      deleted: false },
  };
}

export function validateReceiptDispatchRegistrationClone(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.cloneFingerprintsUnique !== 13) {
    errors.push('clone_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueCloned !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--clone')) {
    console.error('refused: precondition only, no true clone');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationClone();
  const errors = validateReceiptDispatchRegistrationClone(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-clone-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.withinCloneEdges, x.danglingEdges, x.partialClone,
      x.cloneNow, x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
