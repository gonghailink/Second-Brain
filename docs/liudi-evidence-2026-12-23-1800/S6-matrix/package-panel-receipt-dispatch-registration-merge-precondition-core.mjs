// 套餐派单登记合并前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记转让 transferSpecs()/RESULT_FIELDS/TIERS/
//        tierChecks() 与登记查询 deriveStates()——13单
//        S6-ORD-R01..R13、预期回执363封（十层各36+派发/总对账/
//        关闭核各1，不与台账36封混计，价格1封 James 全链外单独）、
//        全登记ready只dispatch1单；四档正本 PACKAGE_FOUR_TIERS.md
//        经 tierChecks 回读核对19/19（CMD20261223061，旧三档作废，
//        中档=个人开发者）；价格与全部数值（容量/互联台数/群数量/
//        入门数据源数量等）会员系统自主设置不写死、改数值不重新
//        发布版本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；合并仅SIM-ONLY（真登记0真合并0）；price=null；
//        不复制转让/查询/登记判定不改上游本体，只判13单登记
//        两源合并面，逐源状态由 deriveStates 真派生
//  输出：合并规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/转让指纹/冲突策略/载荷白名单/合并
//        指纹），预期回执363封；合并闸12闸提案（合并席只认登记席
//        liudi-s6、批准只认指挥官approve非附条件+独立letterRef不
//        复用mergeRef、自批挡、James只汇总明细挡、公开未知挡；
//        两源只认白名单六席liudi-s1..s6且须异席异引用、同源自合
//        挡；冲突策略只认block-on-conflict，后写覆盖/任一源优先
//        整拒；同单同态去重、同单异态逐单具名冲突整批invalid；
//        源缺单标partialMerge；载荷白名单7字段不带防重码/
//        letterRef/证据；单次上限13单/限速10；夜里离线挂队不
//        合并；重复幂等mergeRef异参复用挡；合并只读不改状态不
//        产生ack不删原件不覆盖）；判定 receipt-dispatch-
//        registration-merge-precondition-awaiting-merges
//  字段：mergeSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueMerged=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/merged/registered=false
//  错误态：merge_missing_field:*/merger_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        merge_detail_blocked:james/type_unknown:*/
//        source_missing:*/source_seat_blocked:*/
//        source_same_seat/source_same_ref/source_ref_missing:*/
//        conflict_policy_blocked:*/state_conflict:*/
//        approval_not_approve/approval_conditional/
//        approval_letter_missing/approval_letter_reused/
//        steps_missing/steps_empty/step_cap_over/step_unknown:*/
//        step_duplicate:*/summary_with_steps/
//        payload_extra_field:*/purpose_missing/rate_over_cap/
//        ack_claim/overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/merged_claim/charging_claim/
//        executable_claim/credential_key:*/price_field/
//        extra_field:*/merge_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        merge-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真合并不同步不派发不
//       预告不弹卡不追加本体不点亮不部署不公开不收费不删除不
//       自销账；合并齐≠已合并≠已登记≠已派发≠已计入≠已追加≠
//       已点亮≠已销账≠下批解锁≠可收费；12闸/合并批准席分级/源
//       席白名单六席与异席异引用/冲突整拒vs逐单裁决/partialMerge
//       标记/单次13限速10/登记落点待指挥官裁；价格数值会员系统
//       自主设置不写死，具体数按发达国家收入+大厂对比+先收未来
//       钱定（James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、登记审计只判13登记事件
// 覆盖、登记留存只判保留时钟、登记查询只判逐查返回、登记导出
// 只判整批出包、登记导入只判入包对版、登记通知只判一次性推送、
// 登记订阅只判常驻订事件、登记催办只判逾期催、登记升级/回滚
// 只判版本面、登记冻结只判冻/解、登记延期只判延/取消、登记
// 转让只判保管权转席——13单登记两源合并面（谁能合并谁批准、
// 两源须异席异引用同源自合怎样挡、同单同态去重几单、同单异态
// 冲突整拒还是后写覆盖、源缺单部分合并怎样标、冲突策略后写赢
// 怎样挡、载荷白名单、限额限速、幂等、夜里离线、ack与宣称）
// 此前无一处实算；同名件施工前文件0、开关账「套餐派单登记
// 合并」命中0。本包真调用上游 transferSpecs()/deriveStates()
// 聚合两源，不复制转让/查询/登记判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { transferSpecs, RESULT_FIELDS, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-transfer-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const MERGE_FIELDS = ['merger', 'approver', 'viewer',
  'purpose', 'mergeRef', 'type', 'steps', 'sourceA', 'sourceB',
  'conflictPolicy', 'approval', 'scanCount', 'night', 'offline',
  'payloadFields', 'tierClaim', 'calibreClaim', 'ack',
  'overwrite', 'deleteOriginal'];
export const MERGE_TYPES = ['detail', 'summary'];
export const MERGER = 'liudi-s6';
export const SOURCE_SEATS = ['liudi-s1', 'liudi-s2', 'liudi-s3',
  'liudi-s4', 'liudi-s5', 'liudi-s6'];
export const MERGE_APPROVER = 'commander';
export const MERGE_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const CONFLICT_POLICY = 'block-on-conflict';
export const MERGE_STEP_CAP = 13;
export const MERGE_RATE_CAP = 10;
export { RESULT_FIELDS, TIERS, tierChecks };

export function mergeSpecs() {
  return transferSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      transferFingerprint: s.transferFingerprint,
      conflictPolicy: CONFLICT_POLICY,
      payloadFields: [...RESULT_FIELDS],
    };
    spec.mergeFingerprint = sha(JSON.stringify(
      ['merge', spec.slipId, spec.transferFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationMergeGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', merged: 'merged_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!MERGE_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['merger', 'purpose', 'mergeRef']) {
    if (!input[f]) errors.push(f === 'purpose' ? 'purpose_missing'
      : `merge_missing_field:${f}`);
  }
  if (input.merger && input.merger !== MERGER) {
    errors.push(`merger_blocked:${input.merger}`);
  }
  const type = input.type || 'summary';
  if (!MERGE_TYPES.includes(type)) errors.push(`type_unknown:${type}`);
  const viewer = input.viewer || 'commander';
  if (!MERGE_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('merge_detail_blocked:james');
  }
  const policy = input.conflictPolicy || CONFLICT_POLICY;
  if (policy !== CONFLICT_POLICY) {
    errors.push(`conflict_policy_blocked:${policy}`);
  }
  // 无指挥官批准只算提议,valid 但 mergedNow=0
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver && approval.approver !== MERGE_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.merger) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.mergeRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== MERGE_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > MERGE_RATE_CAP) {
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
  const specs = mergeSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const steps = input.steps || [];
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > MERGE_STEP_CAP) errors.push('step_cap_over');
    const seen = new Set();
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (seen.has(st)) errors.push(`step_duplicate:${st}`);
      seen.add(st);
    }
  } else if (type === 'summary' && steps.length) {
    errors.push('summary_with_steps');
  }
  const scope = type === 'detail'
    ? steps.filter((st) => spec[st]) : specs.map((s) => s.step);
  // 两源校验与逐单状态真派生
  const src = {};
  for (const [name, s] of [['A', input.sourceA],
    ['B', input.sourceB]]) {
    if (!s) { errors.push(`source_missing:${name}`); continue; }
    if (!SOURCE_SEATS.includes(s.seat)) {
      errors.push(`source_seat_blocked:${name}:${s.seat}`);
    }
    if (!s.ref) errors.push(`source_ref_missing:${name}`);
    const covered = (s.steps || specs.map((x) => x.step))
      .filter((st) => spec[st]);
    const regs = (s.registrations || []).filter((r) => spec[r]);
    const done = (s.completed || []).filter((r) => spec[r]);
    src[name] = { seat: s.seat, ref: s.ref,
      covered: new Set(covered), states: deriveStates(regs, done) };
  }
  if (src.A && src.B) {
    if (src.A.seat && src.A.seat === src.B.seat) {
      errors.push('source_same_seat');
    }
    if (src.A.ref && src.A.ref === src.B.ref) {
      errors.push('source_same_ref');
    }
  }
  let deduped = 0; let onlyA = 0; let onlyB = 0;
  const conflicts = [];
  if (src.A && src.B) {
    for (const st of scope) {
      const inA = src.A.covered.has(st);
      const inB = src.B.covered.has(st);
      if (inA && inB) {
        if (src.A.states[st] === src.B.states[st]) deduped += 1;
        else conflicts.push(st);
      } else if (inA) onlyA += 1;
      else if (inB) onlyB += 1;
    }
    for (const st of conflicts) errors.push(`state_conflict:${st}`);
  }
  const coveredUnion = deduped + onlyA + onlyB + conflicts.length;
  const partialMerge = coveredUnion < scope.length ||
    onlyA > 0 || onlyB > 0 ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.merger, input.purpose,
    type, [...scope].sort(), src.A?.seat, src.A?.ref, src.B?.seat,
    src.B?.ref, deduped, onlyA, onlyB, approved]));
  if (input.mergeRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.mergeRef)) {
      if (seenRefs.get(input.mergeRef) === sig) duplicate = 1;
      else errors.push('merge_ref_reused');
    } else seenRefs.set(input.mergeRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    merged: false, registered: false,
    rows: valid && !queued ? scope : [],
    rowCount: valid && !queued ? scope.length : 0,
    deduped: valid ? deduped : 0,
    onlyA: valid ? onlyA : 0, onlyB: valid ? onlyB : 0,
    conflictCount: conflicts.length, conflicts,
    partialMerge: valid ? partialMerge : 0,
    mergedNow: active ? coveredUnion : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = mergeSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-MERGE' };
  const srcA = { seat: 'liudi-s6', ref: 'SRC-A-SIM',
    registrations: S };
  const srcB = { seat: 'liudi-s3', ref: 'SRC-B-SIM',
    registrations: S };
  const base = { merger: 'liudi-s6', purpose: 'sim-merge',
    type: 'detail', steps: S, sourceA: srcA, sourceB: srcB,
    conflictPolicy: 'block-on-conflict', approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationMergeGate({ ...base,
      mergeRef: `SIM-MG-${id}`, ...input }) });
  const out = [];
  out.push(run('all-merge', {}));
  out.push(run('partial-only-a', { sourceB: { ...srcB,
    steps: S.slice(1) } }));
  out.push(run('partial-scope', { steps: ['dispatch'] }));
  out.push(run('unregistered-merge', {
    sourceA: { ...srcA, registrations: [] },
    sourceB: { ...srcB, registrations: [] } }));
  out.push(run('completed-merge', {
    sourceA: { ...srcA, completed: S },
    sourceB: { ...srcB, completed: S } }));
  out.push(run('proposal-only', { approval: undefined }));
  out.push(run('summary-all', { type: 'summary', steps: undefined }));
  out.push(run('james-summary', { type: 'summary',
    steps: undefined, viewer: 'james' }));
  out.push(run('source-seats-s1-s5', {
    sourceA: { ...srcA, seat: 'liudi-s1' },
    sourceB: { ...srcB, seat: 'liudi-s5' } }));
  out.push(run('payload-subset', { steps: ['dispatch'],
    payloadFields: ['slipId', 'step'] }));
  out.push(run('rate-boundary', { steps: ['dispatch'],
    scanCount: 10 }));
  out.push(run('night-queued', { steps: ['dispatch'], night: true }));
  out.push(run('offline-queued', { steps: ['dispatch'],
    offline: true }));
  out.push(run('tier-mid-ok', { steps: ['dispatch'], tierClaim:
    { tier: 'mid', capacity: '1G', devices: 5, groups: 1,
      audience: '个人开发者' } }));
  out.push(run('configurable-ok', { steps: ['dispatch'],
    calibreClaim: { valuesHardcoded: false,
      priceHardcoded: false } }));
  out.push(run('conflict-one', {
    sourceB: { ...srcB, completed: ['dispatch'] } }));
  out.push(run('conflict-all-completed', {
    sourceB: { ...srcB, completed: S } }));
  out.push(run('conflict-unregistered', {
    sourceB: { ...srcB, registrations: [] } }));
  out.push(run('same-seat', { sourceB: { ...srcB,
    seat: 'liudi-s6' } }));
  out.push(run('same-ref', { sourceB: { ...srcB,
    ref: 'SRC-A-SIM' } }));
  out.push(run('source-commander', { sourceB: { ...srcB,
    seat: 'commander' } }));
  out.push(run('source-james', { sourceB: { ...srcB,
    seat: 'james' } }));
  out.push(run('source-public', { sourceB: { ...srcB,
    seat: 'public' } }));
  out.push(run('source-unknown', { sourceB: { ...srcB,
    seat: 'liudi-s9' } }));
  out.push(run('source-a-missing', { sourceA: undefined }));
  out.push(run('source-b-missing', { sourceB: undefined }));
  out.push(run('source-ref-missing', { sourceB: { ...srcB,
    ref: '' } }));
  out.push(run('policy-last-write-wins', {
    conflictPolicy: 'last-write-wins' }));
  out.push(run('policy-source-a-wins', {
    conflictPolicy: 'source-a-wins' }));
  out.push(run('merger-wrong', { merger: 'liudi-s1' }));
  out.push(run('james-detail', { viewer: 'james',
    steps: ['dispatch'] }));
  out.push(run('purpose-missing', { purpose: '',
    steps: ['dispatch'] }));
  out.push(run('type-unknown', { type: 'full',
    steps: ['dispatch'] }));
  out.push(run('approval-reject', { steps: ['dispatch'],
    approval: { ...appr, decision: 'reject' } }));
  out.push(run('approval-conditional', { steps: ['dispatch'],
    approval: { ...appr, conditional: true } }));
  out.push(run('approval-wrong-seat', { steps: ['dispatch'],
    approval: { ...appr, approver: 'liudi-s1' } }));
  out.push(run('approval-self', { steps: ['dispatch'],
    approval: { ...appr, approver: 'liudi-s6' } }));
  out.push(run('approval-letter-missing', { steps: ['dispatch'],
    approval: { approver: 'commander', decision: 'approve' } }));
  out.push(run('approval-letter-reused', { steps: ['dispatch'],
    mergeRef: 'SIM-MG-SAME',
    approval: { ...appr, letterRef: 'SIM-MG-SAME' } }));
  out.push(run('steps-missing', { steps: undefined }));
  out.push(run('steps-empty', { steps: [] }));
  out.push(run('step-unknown', { steps: ['nope'] }));
  out.push(run('step-duplicate', {
    steps: ['dispatch', 'dispatch'] }));
  out.push(run('summary-with-steps', { type: 'summary',
    steps: ['dispatch'] }));
  out.push(run('payload-dedupe', { steps: ['dispatch'],
    payloadFields: ['dedupeCode'] }));
  out.push(run('payload-evidence', { steps: ['dispatch'],
    payloadFields: ['evidence'] }));
  out.push(run('rate-over', { steps: ['dispatch'], scanCount: 11 }));
  out.push(run('ack-claim', { steps: ['dispatch'], ack: true }));
  out.push(run('merged-claim', { steps: ['dispatch'],
    merged: true }));
  out.push(run('overwrite', { steps: ['dispatch'],
    overwrite: true }));
  out.push(run('delete-original', { steps: ['dispatch'],
    deleteOriginal: true }));
  out.push(run('tier-old-three', { steps: ['dispatch'], tierClaim:
    { tier: 'mid', devices: 10 } }));
  out.push(run('tier-audience-wrong', { steps: ['dispatch'],
    tierClaim: { tier: 'mid', audience: '入门开发者' } }));
  out.push(run('values-hardcoded', { steps: ['dispatch'],
    calibreClaim: { valuesHardcoded: true } }));
  out.push(run('price-hardcoded', { steps: ['dispatch'],
    calibreClaim: { priceHardcoded: true } }));
  out.push(run('closed-claim', { steps: ['dispatch'],
    closed: true }));
  out.push(run('credential-key', { steps: ['dispatch'],
    token: 'x' }));
  out.push(run('price-field', { steps: ['dispatch'], price: 1 }));
  const dupInput = { ...base, mergeRef: 'SIM-MG-DUP',
    steps: ['dispatch'] };
  receiptDispatchRegistrationMergeGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationMergeGate(dupInput) });
  out.push({ id: 'merge-ref-reused',
    ...receiptDispatchRegistrationMergeGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationMerge() {
  const specs = mergeSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    mergeFingerprintsUnique: new Set(
      specs.map((s) => s.mergeFingerprint)).size,
    transferFingerprintsUnique: new Set(
      specs.map((s) => s.transferFingerprint)).size,
    payloadFieldCount: RESULT_FIELDS.length,
    sourceSeatCount: SOURCE_SEATS.length,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.mergeFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-merge-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-merge-precondition-awaiting-merges',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    mergeSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueMerged: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, merged: false,
      deleted: false },
  };
}

export function validateReceiptDispatchRegistrationMerge(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.mergeFingerprintsUnique !== 13) {
    errors.push('merge_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueMerged !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--merge')) {
    console.error('refused: precondition only, no true merge');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationMerge();
  const errors = validateReceiptDispatchRegistrationMerge(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-merge-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.length, errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
