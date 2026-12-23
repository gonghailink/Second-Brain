// 套餐派单登记归档前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记克隆 cloneSpecs()/RESULT_FIELDS/TIERS/
//        tierChecks()、登记查询 deriveStates() 与登记 slips()
//        依赖边——13单 S6-ORD-R01..R13、预期回执363封（十层
//        各36+派发/总对账/关闭核各1，不与台账36封混计，价格
//        1封 James 全链外单独）、全登记ready只dispatch1单；
//        四档正本 PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对
//        19/19（CMD20261223061，旧三档作废，中档=个人开发
//        者）；价格与全部数值（容量/互联台数/群数量/入门数据
//        源数量等）会员系统自主设置不写死、改数值不重新发布
//        版本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；归档仅SIM-ONLY（真登记0真归档0）；
//        price=null；不复制克隆/查询/登记判定不改上游本体，
//        只判13单登记归档面，逐单状态由 deriveStates 真派生、
//        依赖边由 slips() 真取
//  输出：归档规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/克隆指纹/归档策略/载荷白名单/归档
//        指纹），预期回执363封；归档闸12闸提案（归档席只认登
//        记席liudi-s6、批准只认指挥官approve非附条件+独立
//        letterRef不复用archiveRef、自批挡、James只汇总明细
//        挡、公开未知挡；只归已完成completed单，未登记/ready/
//        waiting未完成单逐单具名挡不混入；归档层只认warm/
//        cold，hot在用层挡；目的地只落local-evidence，外部目
//        的地挡；清单行数+预期回执+校验和钉版，漂移整拒；全
//        量13单、缺单标partialArchive不冒充全量；原件保留不
//        删不覆盖、恢复路径restoreRef必填、留存天数不缩短
//        （>=30天提案）；原因+用途必填；载荷白名单7字段不带防
//        重码/letterRef/证据；单次上限13单、限速10；夜里离线
//        挂队不归档；重复幂等archiveRef异参复用挡；归档只读
//        不改登记状态不产生ack不宣称已归档已关闭）；判定
//        receipt-dispatch-registration-archive-precondition-
//        awaiting-archives
//  字段：archiveSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueArchived=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/archived/registered/deleted=false
//  错误态：archive_missing_field:*/archiver_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        archive_detail_blocked:james/viewer_blocked:*/
//        destination_blocked:*/destination_missing/
//        tier_blocked:*/restore_ref_missing/
//        retention_shortened/retention_invalid/
//        step_not_completed:*:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        steps_missing/steps_empty/steps_over_cap/
//        step_unknown:*/step_duplicate:*/summary_with_steps/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/archive_claim/charging_claim/
//        executable_claim/credential_key:*/price_field/
//        extra_field:*/archive_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        archive-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真归档不派发不预告不
//       弹卡不追加本体不点亮不部署不公开不收费不删除不自销账；
//       归档齐≠已归档≠已登记≠已派发≠已计入≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费≠已删除；12闸/归档批准席分级/
//       只归completed/归档层warm-cold/目的地local-evidence/
//       清单钉版/原件保留/恢复路径/留存>=30天/partialArchive
//       标记/限速10/登记落点待指挥官裁；价格数值会员系统自主
//       设置不写死，具体数按发达国家收入+大厂对比+先收未来钱
//       定（James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、登记审计只判13登记事件
// 覆盖、登记留存只判保留时钟、登记查询只判逐查返回、登记导出
// 只判整批出包、登记导入只判入包对版、登记通知只判一次性推送、
// 登记订阅只判常驻订事件、登记催办只判逾期催、登记升级/回滚
// 只判版本面、登记冻结只判冻/解、登记延期只判延/取消、登记
// 转让只判保管权转席、登记合并只判两源合一、登记拆分只判分片
// 保管、登记克隆只判规格复制——13单登记归档面（谁归档谁批准、
// 只归已完成未完成提前归档怎样挡、归档层与目的地白名单、清单
// 行数预期校验和钉版、原件保留不删、恢复路径、缺单部分归档、
// 不缩短留存、原因必填、载荷白名单、限速、幂等、夜里离线、
// ack与宣称）此前无一处实算；同名件施工前文件0、开关账「套
// 餐派单登记归档」命中0。本包真调用上游 cloneSpecs()/
// deriveStates()/slips() 聚合，不复制克隆/查询/登记判定、不改
// 上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cloneSpecs, RESULT_FIELDS, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-clone-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const ARCHIVE_FIELDS = ['archiver', 'approver', 'viewer',
  'purpose', 'archiveRef', 'reason', 'type', 'steps',
  'archiveTier', 'destination', 'restoreRef', 'retentionDays',
  'manifest', 'registrations', 'completed', 'approval',
  'scanCount', 'night', 'offline', 'payloadFields', 'tierClaim',
  'calibreClaim', 'ack', 'overwrite', 'deleteOriginal'];
export const ARCHIVE_TYPES = ['detail', 'summary'];
export const ARCHIVER = 'liudi-s6';
export const ARCHIVE_TIERS = ['warm', 'cold'];
export const ARCHIVE_DESTINATION = 'local-evidence';
export const ARCHIVE_APPROVER = 'commander';
export const ARCHIVE_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const ARCHIVE_POLICY = 'completed-only-manifest-pinned';
export const RETENTION_MIN_DAYS = 30;
export const ARCHIVE_STEP_CAP = 13;
export const ARCHIVE_RATE_CAP = 10;
export { RESULT_FIELDS, TIERS, tierChecks };

export function archiveSpecs() {
  return cloneSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      cloneFingerprint: s.cloneFingerprint,
      archivePolicy: ARCHIVE_POLICY,
      payloadFields: [...RESULT_FIELDS],
    };
    spec.archiveFingerprint = sha(JSON.stringify(
      ['archive', spec.slipId, spec.cloneFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

export function manifestFor(steps) {
  const byStep = Object.fromEntries(
    archiveSpecs().map((s) => [s.step, s]));
  const rows = [...steps].sort();
  return {
    rows: rows.length,
    expectedReceipts: rows.reduce(
      (a, st) => a + (byStep[st]?.expectedReceipts || 0), 0),
    checksum: sha(JSON.stringify(['archive-manifest',
      rows.map((st) => [st, byStep[st]?.archiveFingerprint,
        byStep[st]?.expectedReceipts])])).slice(0, 12),
  };
}

const seenRefs = new Map();
export function receiptDispatchRegistrationArchiveGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', archived: 'archive_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!ARCHIVE_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['archiver', 'purpose', 'archiveRef', 'reason',
    'destination', 'restoreRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : f === 'destination' ? 'destination_missing'
            : f === 'restoreRef' ? 'restore_ref_missing'
              : `archive_missing_field:${f}`);
    }
  }
  if (input.archiver && input.archiver !== ARCHIVER) {
    errors.push(`archiver_blocked:${input.archiver}`);
  }
  const archiveTier = input.archiveTier || 'cold';
  if (!ARCHIVE_TIERS.includes(archiveTier)) {
    errors.push(`tier_blocked:${archiveTier}`);
  }
  if (input.destination &&
    input.destination !== ARCHIVE_DESTINATION) {
    errors.push(`destination_blocked:${input.destination}`);
  }
  const retentionDays = input.retentionDays ?? RETENTION_MIN_DAYS;
  if (!Number.isInteger(retentionDays) || retentionDays < 0) {
    errors.push('retention_invalid');
  } else if (retentionDays < RETENTION_MIN_DAYS) {
    errors.push('retention_shortened');
  }
  const type = input.type || 'summary';
  if (!ARCHIVE_TYPES.includes(type)) errors.push(`type_unknown:${type}`);
  const viewer = input.viewer || 'commander';
  if (!ARCHIVE_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('archive_detail_blocked:james');
  }
  // 无指挥官批准只算提议,valid 但 archiveNow=0
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver && approval.approver !== ARCHIVE_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.archiver) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.archiveRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== ARCHIVE_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > ARCHIVE_RATE_CAP) {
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
  const specs = archiveSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const depsOf = Object.fromEntries(
    slips().map((s) => [s.step, s.deps]));
  const states = deriveStates(input.registrations || specs.map(
    (s) => s.step), input.completed || []);
  const steps = input.steps || [];
  const archivedSteps = new Set();
  let matched = 0;
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > ARCHIVE_STEP_CAP) {
      errors.push('steps_over_cap');
    }
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (archivedSteps.has(st)) {
        errors.push(`step_duplicate:${st}`);
      } else {
        archivedSteps.add(st);
        if (states[st] !== 'completed') {
          errors.push(`step_not_completed:${st}:${states[st]}`);
        } else matched += 1;
      }
    }
    if (input.manifest !== undefined) {
      const want = manifestFor([...archivedSteps].filter(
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
  let withinArchiveEdges = 0; let danglingEdges = 0;
  for (const st of archivedSteps) {
    for (const d of depsOf[st] || []) {
      if (archivedSteps.has(d)) withinArchiveEdges += 1;
      else danglingEdges += 1;
    }
  }
  const partialArchive = type === 'detail' && matched < specs.length
    ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.archiver, input.purpose,
    input.reason, type, archiveTier, input.destination,
    input.restoreRef, retentionDays, [...steps].sort(), matched,
    approved]));
  if (input.archiveRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.archiveRef)) {
      if (seenRefs.get(input.archiveRef) === sig) duplicate = 1;
      else errors.push('archive_ref_reused');
    } else seenRefs.set(input.archiveRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  const rows = valid && !queued && type === 'detail'
    ? [...archivedSteps].map((st) => ({
      slipId: spec[st].slipId, step: st,
      seq: spec[st].seq, depsCount: spec[st].depsCount,
      expectedReceipts: spec[st].expectedReceipts,
      state: states[st], archiveTier,
      destination: ARCHIVE_DESTINATION,
      fingerprint: spec[st].archiveFingerprint,
    })) : [];
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    archived: false, registered: false, deleted: false,
    rows,
    manifest: valid && type === 'detail'
      ? manifestFor([...archivedSteps]) : null,
    matched: valid ? matched : 0,
    partialArchive: valid ? partialArchive : 0,
    withinArchiveEdges: valid ? withinArchiveEdges : 0,
    danglingEdges: valid ? danglingEdges : 0,
    archiveNow: active ? matched : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = archiveSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-ARCHIVE' };
  const base = { archiver: 'liudi-s6', purpose: 'sim-archive',
    reason: 'batch-completed-archive', type: 'detail', steps: S,
    archiveTier: 'cold', destination: ARCHIVE_DESTINATION,
    restoreRef: 'restore-package-registration-1',
    retentionDays: 30, registrations: S, completed: S,
    manifest: manifestFor(S), approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationArchiveGate({ ...base,
      archiveRef: `SIM-AR-${id}`, ...input }) });
  const part = ['dispatch', 'delivery', 'arrival'];
  const out = [];
  out.push(run('all-archive', {}));
  out.push(run('warm-tier', { archiveTier: 'warm' }));
  out.push(run('partial-three', { steps: part,
    manifest: manifestFor(part) }));
  out.push(run('manifest-absent', { manifest: undefined }));
  out.push(run('retention-90', { retentionDays: 90 }));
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
  out.push(run('none-completed', { completed: [] }));
  out.push(run('one-uncompleted', {
    completed: S.filter((x) => x !== 'dispatch') }));
  out.push(run('unregistered', { registrations: [],
    completed: [] }));
  out.push(run('tier-hot', { archiveTier: 'hot' }));
  out.push(run('destination-external', {
    destination: 'external-drive' }));
  out.push(run('destination-missing', { destination: '' }));
  out.push(run('restore-missing', { restoreRef: '' }));
  out.push(run('retention-shortened', { retentionDays: 7 }));
  out.push(run('retention-invalid', { retentionDays: -1 }));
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
  out.push(run('archiver-wrong', { archiver: 'liudi-s1' }));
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
    archiveRef: 'SIM-AR-SAME',
    approval: { ...appr, letterRef: 'SIM-AR-SAME' } }));
  out.push(run('payload-dedupe', { payloadFields:
    ['dedupeCode'] }));
  out.push(run('payload-evidence', { payloadFields:
    ['evidence'] }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('ack-claim', { ack: true }));
  out.push(run('archive-claim', { archived: true }));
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
  const dupInput = { ...base, archiveRef: 'SIM-AR-DUP' };
  receiptDispatchRegistrationArchiveGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationArchiveGate(dupInput) });
  out.push({ id: 'archive-ref-reused',
    ...receiptDispatchRegistrationArchiveGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationArchive() {
  const specs = archiveSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    archiveFingerprintsUnique: new Set(
      specs.map((s) => s.archiveFingerprint)).size,
    cloneFingerprintsUnique: new Set(
      specs.map((s) => s.cloneFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    archiveTierCount: ARCHIVE_TIERS.length,
    retentionMinDays: RETENTION_MIN_DAYS,
    archiveStepCap: ARCHIVE_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.archiveFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-archive-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-archive-precondition-awaiting-archives',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    archiveSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueArchived: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, archived: false,
      deleted: false },
  };
}

export function validateReceiptDispatchRegistrationArchive(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.archiveFingerprintsUnique !== 13) {
    errors.push('archive_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueArchived !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--archive')) {
    console.error('refused: precondition only, no true archive');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationArchive();
  const errors = validateReceiptDispatchRegistrationArchive(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-archive-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.withinArchiveEdges, x.danglingEdges, x.partialArchive,
      x.archiveNow, x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
