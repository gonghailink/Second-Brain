// 套餐派单登记恢复前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记归档 archiveSpecs()/manifestFor()/
//        RESULT_FIELDS/TIERS/tierChecks()、登记查询
//        deriveStates() 与登记 slips() 依赖边——13单
//        S6-ORD-R01..R13、预期回执363封（十层各36+派发/总
//        对账/关闭核各1，不与台账36封混计，价格1封 James
//        全链外单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；
//        价格与全部数值（容量/互联台数/群数量/入门数据源数
//        量等）会员系统自主设置不写死、改数值不重新发布版
//        本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；恢复仅SIM-ONLY（真登记0真归档0真恢复0）；
//        price=null；不复制归档/查询/登记判定不改上游本体，
//        只判13单登记恢复面，归档清单由 manifestFor 真算、
//        逐单状态由 deriveStates 真派生、依赖边 slips() 真取
//  输出：恢复规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/归档指纹/恢复策略/载荷白名单/恢
//        复指纹），预期回执363封；恢复闸12闸提案（恢复席只
//        认登记席liudi-s6、批准只认指挥官approve非附条件+
//        独立letterRef不复用recoveryRef/archiveRef、自批挡、
//        James只汇总明细挡、公开未知挡；只恢复已归档单，未
//        归档单逐单具名挡；源层只认warm/cold、源只认
//        local-evidence；源归档引用archiveRef+恢复路径
//        restoreRef必填且互异；清单行数+预期回执+校验和与
//        归档清单对版，漂移整拒；与在用登记冲突挡、已恢复
//        单再恢复挡；恢复态只认completed原样恢复，不恢复成
//        ready重派发、不解锁下批；全量13单、缺单标
//        partialRecovery不冒充全量；归档原件保留不删不覆盖；
//        原因+用途必填；载荷白名单7字段不带防重码/
//        letterRef/证据；单次上限13单、限速10；夜里离线挂
//        队不恢复；重复幂等recoveryRef异参复用挡；恢复只读
//        不改登记状态不产生ack不宣称已恢复已关闭）；判定
//        receipt-dispatch-registration-recovery-precondition-
//        awaiting-recoveries
//  字段：recoverySpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueArchived=0；
//        trueRecovered=0；trueDispatched=0；counted=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；
//        price=null；applied/appendedToBody/panelLit/deployed/
//        publicOpen/charging/accepted/archived/recovered/
//        registered/deleted=false
//  错误态：recovery_missing_field:*/recoverer_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        recovery_detail_blocked:james/viewer_blocked:*/
//        source_blocked:*/source_missing/source_tier_blocked:*/
//        archive_ref_missing/restore_ref_missing/
//        ref_not_distinct/step_not_archived:*/
//        step_active_conflict:*/step_already_recovered:*/
//        target_state_blocked:*/type_unknown:*/reason_missing/
//        purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        steps_missing/steps_empty/steps_over_cap/
//        step_unknown:*/step_duplicate:*/summary_with_steps/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/archive_claim/recovery_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/recovery_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        recovery-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真归档不真恢复不派发
//       不预告不弹卡不追加本体不点亮不部署不公开不收费不删除
//       不自销账；恢复齐≠已恢复≠已归档≠已登记≠已派发≠已计
//       入≠已追加≠已点亮≠已销账≠下批解锁≠可收费≠已删除；
//       12闸/恢复批准席分级/只恢复已归档/源层warm-cold/源
//       local-evidence/清单对版/冲突与已恢复挡/恢复态
//       completed/原件保留/partialRecovery标记/限速10/登记
//       落点待指挥官裁；价格数值会员系统自主设置不写死，具体
//       数按发达国家收入+大厂对比+先收未来钱定（James未
//       定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、登记审计/留存/查询/导
// 出/导入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆
// 分/克隆各判本面、登记归档只判已完成单入档（恢复路径只作必
// 填字段）——13单登记恢复面（谁恢复谁批准、只恢复已归档未归
// 档怎样挡、源层与源白名单、源归档引用与恢复路径、清单与归
// 档对版、与在用登记冲突、已恢复再恢复、恢复态原样completed
// 还是ready重派发、缺单部分恢复、原件保留、原因必填、载荷白
// 名单、限速、幂等、夜里离线、ack与宣称）此前无一处实算；
// 同名件施工前文件0、开关账「套餐派单登记恢复」命中0。本包
// 真调用上游 archiveSpecs()/manifestFor()/deriveStates()/
// slips() 聚合，不复制归档/查询/登记判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { archiveSpecs, manifestFor, RESULT_FIELDS, TIERS,
  tierChecks }
  from './package-panel-receipt-dispatch-registration-archive-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const RECOVERY_FIELDS = ['recoverer', 'approver', 'viewer',
  'purpose', 'recoveryRef', 'reason', 'type', 'steps',
  'sourceTier', 'source', 'archiveRef', 'restoreRef',
  'targetState', 'manifest', 'archivedSteps', 'activeSteps',
  'recoveredSteps', 'approval', 'scanCount', 'night', 'offline',
  'payloadFields', 'tierClaim', 'calibreClaim', 'ack',
  'overwrite', 'deleteArchive'];
export const RECOVERY_TYPES = ['detail', 'summary'];
export const RECOVERER = 'liudi-s6';
export const SOURCE_TIERS = ['warm', 'cold'];
export const RECOVERY_SOURCE = 'local-evidence';
export const RECOVERY_APPROVER = 'commander';
export const RECOVERY_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const RECOVERY_POLICY = 'archived-only-manifest-matched';
export const RECOVERY_TARGET_STATE = 'completed';
export const RECOVERY_STEP_CAP = 13;
export const RECOVERY_RATE_CAP = 10;
export { RESULT_FIELDS, TIERS, tierChecks, manifestFor };

export function recoverySpecs() {
  return archiveSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      archiveFingerprint: s.archiveFingerprint,
      recoveryPolicy: RECOVERY_POLICY,
      payloadFields: [...RESULT_FIELDS],
    };
    spec.recoveryFingerprint = sha(JSON.stringify(
      ['recovery', spec.slipId, spec.archiveFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationRecoveryGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', archived: 'archive_claim',
    recovered: 'recovery_claim', charging: 'charging_claim',
    executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!RECOVERY_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['recoverer', 'purpose', 'recoveryRef', 'reason',
    'source', 'archiveRef', 'restoreRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : f === 'source' ? 'source_missing'
            : f === 'archiveRef' ? 'archive_ref_missing'
              : f === 'restoreRef' ? 'restore_ref_missing'
                : `recovery_missing_field:${f}`);
    }
  }
  if (input.archiveRef && input.restoreRef &&
    input.archiveRef === input.restoreRef) {
    errors.push('ref_not_distinct');
  }
  if (input.recoveryRef &&
    (input.recoveryRef === input.archiveRef ||
      input.recoveryRef === input.restoreRef)) {
    errors.push('ref_not_distinct');
  }
  if (input.recoverer && input.recoverer !== RECOVERER) {
    errors.push(`recoverer_blocked:${input.recoverer}`);
  }
  const sourceTier = input.sourceTier || 'cold';
  if (!SOURCE_TIERS.includes(sourceTier)) {
    errors.push(`source_tier_blocked:${sourceTier}`);
  }
  if (input.source && input.source !== RECOVERY_SOURCE) {
    errors.push(`source_blocked:${input.source}`);
  }
  const targetState = input.targetState || RECOVERY_TARGET_STATE;
  if (targetState !== RECOVERY_TARGET_STATE) {
    errors.push(`target_state_blocked:${targetState}`);
  }
  const type = input.type || 'summary';
  if (!RECOVERY_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  }
  const viewer = input.viewer || 'commander';
  if (!RECOVERY_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('recovery_detail_blocked:james');
  }
  // 无指挥官批准只算提议,valid 但 recoverNow=0
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver && approval.approver !== RECOVERY_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.recoverer) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.recoveryRef ||
      approval.letterRef === input.archiveRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== RECOVERY_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > RECOVERY_RATE_CAP) {
    errors.push('rate_over_cap');
  }
  if (input.ack) errors.push('ack_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  if (input.deleteArchive) errors.push('delete_claim');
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
  const specs = recoverySpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const depsOf = Object.fromEntries(
    slips().map((s) => [s.step, s.deps]));
  const archivedSet = new Set(input.archivedSteps ||
    specs.map((s) => s.step));
  const activeSet = new Set(input.activeSteps || []);
  const recoveredSet = new Set(input.recoveredSteps || []);
  const steps = input.steps || [];
  const recoveredSteps = new Set();
  let matched = 0;
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > RECOVERY_STEP_CAP) {
      errors.push('steps_over_cap');
    }
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (recoveredSteps.has(st)) {
        errors.push(`step_duplicate:${st}`);
      } else {
        recoveredSteps.add(st);
        if (!archivedSet.has(st)) {
          errors.push(`step_not_archived:${st}`);
        } else if (activeSet.has(st)) {
          errors.push(`step_active_conflict:${st}`);
        } else if (recoveredSet.has(st)) {
          errors.push(`step_already_recovered:${st}`);
        } else matched += 1;
      }
    }
    if (input.manifest !== undefined) {
      const want = manifestFor([...recoveredSteps].filter(
        (st) => spec[st]));
      if (input.manifest.rows !== want.rows) {
        errors.push('manifest_rows_drift');
      }
      if (input.manifest.expectedReceipts !==
        want.expectedReceipts) {
        errors.push('manifest_expected_drift');
      }
      if (input.manifest.checksum !== want.checksum) {
        errors.push('manifest_checksum_drift');
      }
    }
  } else if (type === 'summary' && steps.length) {
    errors.push('summary_with_steps');
  }
  let withinRecoveryEdges = 0; let danglingEdges = 0;
  for (const st of recoveredSteps) {
    for (const d of depsOf[st] || []) {
      if (recoveredSteps.has(d)) withinRecoveryEdges += 1;
      else danglingEdges += 1;
    }
  }
  const partialRecovery = type === 'detail' && matched < specs.length
    ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.recoverer, input.purpose,
    input.reason, type, sourceTier, input.source,
    input.archiveRef, input.restoreRef, targetState,
    [...steps].sort(), matched, approved]));
  if (input.recoveryRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.recoveryRef)) {
      if (seenRefs.get(input.recoveryRef) === sig) duplicate = 1;
      else errors.push('recovery_ref_reused');
    } else seenRefs.set(input.recoveryRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  const rows = valid && !queued && type === 'detail'
    ? [...recoveredSteps].map((st) => ({
      slipId: spec[st].slipId, step: st,
      seq: spec[st].seq, depsCount: spec[st].depsCount,
      expectedReceipts: spec[st].expectedReceipts,
      state: RECOVERY_TARGET_STATE, sourceTier,
      source: RECOVERY_SOURCE,
      fingerprint: spec[st].recoveryFingerprint,
    })) : [];
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    recovered: false, archived: false, registered: false,
    deleted: false, rows,
    manifest: valid && type === 'detail'
      ? manifestFor([...recoveredSteps]) : null,
    matched: valid ? matched : 0,
    partialRecovery: valid ? partialRecovery : 0,
    withinRecoveryEdges: valid ? withinRecoveryEdges : 0,
    danglingEdges: valid ? danglingEdges : 0,
    recoverNow: active ? matched : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = recoverySpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-RECOVERY' };
  const base = { recoverer: 'liudi-s6', purpose: 'sim-recovery',
    reason: 'archive-restore-check', type: 'detail', steps: S,
    sourceTier: 'cold', source: RECOVERY_SOURCE,
    archiveRef: 'SIM-ARCHIVE-SRC-1',
    restoreRef: 'restore-package-registration-1',
    targetState: 'completed', archivedSteps: S, activeSteps: [],
    recoveredSteps: [], manifest: manifestFor(S), approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationRecoveryGate({ ...base,
      recoveryRef: `SIM-RC-${id}`, ...input }) });
  const part = ['dispatch', 'delivery', 'arrival'];
  const out = [];
  out.push(run('all-recovery', {}));
  out.push(run('warm-source', { sourceTier: 'warm' }));
  out.push(run('partial-three', { steps: part,
    manifest: manifestFor(part) }));
  out.push(run('manifest-absent', { manifest: undefined }));
  out.push(run('proposal-only', { approval: undefined }));
  out.push(run('summary-all', { type: 'summary',
    steps: undefined, manifest: undefined }));
  out.push(run('james-summary', { type: 'summary',
    steps: undefined, manifest: undefined, viewer: 'james' }));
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
  out.push(run('none-archived', { archivedSteps: [] }));
  out.push(run('one-not-archived', {
    archivedSteps: S.filter((x) => x !== 'dispatch') }));
  out.push(run('active-conflict', { activeSteps: ['dispatch'] }));
  out.push(run('already-recovered', {
    recoveredSteps: ['dispatch'] }));
  out.push(run('source-tier-hot', { sourceTier: 'hot' }));
  out.push(run('source-external', { source: 'external-drive' }));
  out.push(run('source-missing', { source: '' }));
  out.push(run('archive-ref-missing', { archiveRef: '' }));
  out.push(run('restore-missing', { restoreRef: '' }));
  out.push(run('ref-not-distinct', {
    restoreRef: 'SIM-ARCHIVE-SRC-1' }));
  out.push(run('target-ready', { targetState: 'ready' }));
  out.push(run('target-unregistered', {
    targetState: 'unregistered' }));
  out.push(run('manifest-rows-drift', { manifest:
    { ...manifestFor(S), rows: 12 } }));
  out.push(run('manifest-expected-drift', { manifest:
    { ...manifestFor(S), expectedReceipts: 362 } }));
  out.push(run('manifest-checksum-drift', { manifest:
    { ...manifestFor(S), checksum: 'deadbeef0000' } }));
  out.push(run('steps-missing', { steps: undefined }));
  out.push(run('steps-empty', { steps: [] }));
  out.push(run('steps-over-cap', { steps: [...S, 'dispatch'] }));
  out.push(run('step-unknown', { steps: ['nope'],
    manifest: undefined }));
  out.push(run('step-duplicate', {
    steps: ['dispatch', 'dispatch'], manifest: undefined }));
  out.push(run('summary-with-steps', { type: 'summary' }));
  out.push(run('recoverer-wrong', { recoverer: 'liudi-s1' }));
  out.push(run('james-detail', { viewer: 'james' }));
  out.push(run('viewer-public', { viewer: 'public',
    type: 'summary', steps: undefined, manifest: undefined }));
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
    recoveryRef: 'SIM-RC-SAME',
    approval: { ...appr, letterRef: 'SIM-RC-SAME' } }));
  out.push(run('payload-dedupe', { payloadFields:
    ['dedupeCode'] }));
  out.push(run('payload-evidence', { payloadFields:
    ['evidence'] }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('ack-claim', { ack: true }));
  out.push(run('recovery-claim', { recovered: true }));
  out.push(run('overwrite', { overwrite: true }));
  out.push(run('delete-archive', { deleteArchive: true }));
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
  const dupInput = { ...base, recoveryRef: 'SIM-RC-DUP' };
  receiptDispatchRegistrationRecoveryGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationRecoveryGate(dupInput) });
  out.push({ id: 'recovery-ref-reused',
    ...receiptDispatchRegistrationRecoveryGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationRecovery() {
  const specs = recoverySpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    recoveryFingerprintsUnique: new Set(
      specs.map((s) => s.recoveryFingerprint)).size,
    archiveFingerprintsUnique: new Set(
      specs.map((s) => s.archiveFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    sourceTierCount: SOURCE_TIERS.length,
    recoveryStepCap: RECOVERY_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.recoveryFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-recovery-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-recovery-precondition-awaiting-recoveries',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    recoverySpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueArchived: 0, trueRecovered: 0,
    trueDispatched: 0, counted: 0, closed: 0,
    nextBatchUnlocked: 0, appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, archived: false,
      recovered: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationRecovery(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.recoveryFingerprintsUnique !== 13) {
    errors.push('recovery_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueArchived !== 0 ||
    s.trueRecovered !== 0 || s.trueDispatched !== 0 ||
    s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--recover')) {
    console.error('refused: precondition only, no true recovery');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationRecovery();
  const errors = validateReceiptDispatchRegistrationRecovery(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-recovery-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.withinRecoveryEdges, x.danglingEdges, x.partialRecovery,
      x.recoverNow, x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
