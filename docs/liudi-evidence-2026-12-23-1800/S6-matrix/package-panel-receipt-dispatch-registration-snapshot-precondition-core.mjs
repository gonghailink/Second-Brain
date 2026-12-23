// 套餐派单登记快照前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记恢复 recoverySpecs()/manifestFor()/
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
//        16:31）；快照仅SIM-ONLY（真登记0真快照0）；
//        price=null；不复制恢复/查询/登记判定不改上游本体，
//        只判13单登记快照面，清单 manifestFor 真算、逐单
//        状态 deriveStates 真派生、依赖边 slips() 真取
//  输出：快照规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/恢复指纹/快照策略/载荷白名单/快
//        照指纹），预期回执363封；快照闸12闸提案（快照席只
//        认登记席liudi-s6、批准只认指挥官approve非附条件+
//        独立letterRef不复用snapshotRef、自批挡、James只汇
//        总明细挡、公开未知挡；模式只认point-in-time，增量/
//        连续整拒；目的地只认local-evidence；一致性切面：
//        呈递claimedStates须与deriveStates(registeredSteps,
//        completedSteps)逐单对版、漂移逐单具名挡，已完成单
//        须先登记；新鲜窗ageMinutes 0-60、未来/陈旧挡；留
//        存retentionDays 30-365；清单行数+预期+校验和对版；
//        全量13单、缺单标partialSnapshot；不覆盖旧快照不删
//        不宣称不可变；原因+用途必填；载荷白名单7字段不带
//        防重码/letterRef/证据；单次上限13单、限速10；夜里
//        离线挂队不快照；重复幂等snapshotRef异参复用挡；只
//        读不改状态不产生ack不宣称已快照已关闭）；判定
//        receipt-dispatch-registration-snapshot-precondition-
//        awaiting-snapshots
//  字段：snapshotSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueSnapshotted=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；
//        price=null；applied/appendedToBody/panelLit/deployed/
//        publicOpen/charging/accepted/snapshotted/registered/
//        deleted=false
//  错误态：snapshot_missing_field:*/snapshooter_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        snapshot_detail_blocked:james/viewer_blocked:*/
//        destination_blocked:*/destination_missing/
//        mode_blocked:*/state_drift:*/
//        completed_without_registration:*/age_stale/age_future/
//        retention_out_of_range:*/type_unknown:*/reason_missing/
//        purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        steps_missing/steps_empty/steps_over_cap/
//        step_unknown:*/step_duplicate:*/summary_with_steps/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/immutable_claim/
//        tier_unknown:*/tier_calibre_mismatch:*/
//        values_hardcoded_claim/price_hardcoded_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        snapshot_claim/charging_claim/executable_claim/
//        credential_key:*/price_field/extra_field:*/
//        snapshot_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        snapshot-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真快照不派发不预告不
//       弹卡不追加本体不点亮不部署不公开不收费不删除不自销账；
//       快照齐≠已快照≠已登记≠已派发≠已计入≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费≠已删除≠不可变；12闸/快照批准席
//       分级/point-in-time/目的地local-evidence/一致性切面/
//       新鲜窗60分/留存30-365天/清单对版/partialSnapshot标记/
//       限速10/登记落点待指挥官裁；价格数值会员系统自主设置不
//       写死，具体数按发达国家收入+大厂对比+先收未来钱定
//       （James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、审计/留存/查询/导出/导
// 入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆分/克隆/
// 归档/恢复各判本面——13单登记快照面（谁快照谁批准、时点模式、
// 一致性切面状态对版、已完成须登记、新鲜窗与陈旧、留存期、目
// 的地、清单钉版、缺单部分快照、不覆盖不删不可变宣称、原因必
// 填、载荷白名单、限速、幂等、夜里离线、ack与宣称）此前无一
// 处实算；同名件施工前文件0、开关账「套餐派单登记快照」命中0
// （ERP同名快照件判ERP13单，不混）。本包真调用上游
// recoverySpecs()/manifestFor()/deriveStates()/slips() 聚合，
// 不复制恢复/查询/登记判定、不改上游本体（7,522,363B未动）。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { recoverySpecs, manifestFor, RESULT_FIELDS, TIERS,
  tierChecks }
  from './package-panel-receipt-dispatch-registration-recovery-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const SNAPSHOT_FIELDS = ['snapshooter', 'approver', 'viewer',
  'purpose', 'snapshotRef', 'reason', 'type', 'steps', 'mode',
  'destination', 'registeredSteps', 'completedSteps',
  'claimedStates', 'ageMinutes', 'retentionDays', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'tierClaim', 'calibreClaim', 'ack', 'overwrite', 'deletePrior',
  'immutableClaim'];
export const SNAPSHOT_TYPES = ['detail', 'summary'];
export const SNAPSHOOTER = 'liudi-s6';
export const SNAPSHOT_MODE = 'point-in-time';
export const SNAPSHOT_DESTINATION = 'local-evidence';
export const SNAPSHOT_APPROVER = 'commander';
export const SNAPSHOT_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const SNAPSHOT_POLICY = 'point-in-time-consistent-cut';
export const SNAPSHOT_FRESH_MINUTES = 60;
export const SNAPSHOT_RETENTION_MIN = 30;
export const SNAPSHOT_RETENTION_MAX = 365;
export const SNAPSHOT_STEP_CAP = 13;
export const SNAPSHOT_RATE_CAP = 10;
export { RESULT_FIELDS, TIERS, tierChecks, manifestFor };

export function snapshotSpecs() {
  return recoverySpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      recoveryFingerprint: s.recoveryFingerprint,
      snapshotPolicy: SNAPSHOT_POLICY,
      payloadFields: [...RESULT_FIELDS],
    };
    spec.snapshotFingerprint = sha(JSON.stringify(
      ['snapshot', spec.slipId, spec.recoveryFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationSnapshotGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', snapshotted: 'snapshot_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!SNAPSHOT_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['snapshooter', 'purpose', 'snapshotRef', 'reason',
    'destination']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : f === 'destination' ? 'destination_missing'
            : `snapshot_missing_field:${f}`);
    }
  }
  if (input.snapshooter && input.snapshooter !== SNAPSHOOTER) {
    errors.push(`snapshooter_blocked:${input.snapshooter}`);
  }
  const mode = input.mode || SNAPSHOT_MODE;
  if (mode !== SNAPSHOT_MODE) errors.push(`mode_blocked:${mode}`);
  if (input.destination &&
    input.destination !== SNAPSHOT_DESTINATION) {
    errors.push(`destination_blocked:${input.destination}`);
  }
  const age = input.ageMinutes ?? 0;
  if (!Number.isInteger(age) || age < 0) errors.push('age_future');
  else if (age > SNAPSHOT_FRESH_MINUTES) errors.push('age_stale');
  const retention = input.retentionDays ?? 90;
  if (!Number.isInteger(retention) ||
    retention < SNAPSHOT_RETENTION_MIN ||
    retention > SNAPSHOT_RETENTION_MAX) {
    errors.push(`retention_out_of_range:${retention}`);
  }
  const type = input.type || 'summary';
  if (!SNAPSHOT_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  }
  const viewer = input.viewer || 'commander';
  if (!SNAPSHOT_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('snapshot_detail_blocked:james');
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver && approval.approver !== SNAPSHOT_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.snapshooter) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.snapshotRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== SNAPSHOT_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > SNAPSHOT_RATE_CAP) {
    errors.push('rate_over_cap');
  }
  if (input.ack) errors.push('ack_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  if (input.deletePrior) errors.push('delete_claim');
  if (input.immutableClaim) errors.push('immutable_claim');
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
  const specs = snapshotSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const depsOf = Object.fromEntries(
    slips().map((s) => [s.step, s.deps]));
  const registered = input.registeredSteps ||
    specs.map((s) => s.step);
  const completed = input.completedSteps || [];
  const regSet = new Set(registered);
  for (const st of completed) {
    if (!spec[st]) errors.push(`step_unknown:${st}`);
    else if (!regSet.has(st)) {
      errors.push(`completed_without_registration:${st}`);
    }
  }
  const states = deriveStates(registered, completed);
  if (input.claimedStates) {
    for (const [st, claimed] of Object.entries(input.claimedStates)) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (claimed !== states[st]) {
        errors.push(`state_drift:${st}`);
      }
    }
  }
  const steps = input.steps || [];
  const chosen = new Set();
  let matched = 0;
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > SNAPSHOT_STEP_CAP) {
      errors.push('steps_over_cap');
    }
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (chosen.has(st)) errors.push(`step_duplicate:${st}`);
      else { chosen.add(st); matched += 1; }
    }
    if (input.manifest !== undefined) {
      const want = manifestFor([...chosen].filter((st) => spec[st]));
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
  let withinSnapshotEdges = 0; let danglingEdges = 0;
  for (const st of chosen) {
    for (const d of depsOf[st] || []) {
      if (chosen.has(d)) withinSnapshotEdges += 1;
      else danglingEdges += 1;
    }
  }
  const stateCounts = { ready: 0, waiting: 0, completed: 0,
    unregistered: 0 };
  for (const st of chosen) {
    const v = states[st];
    if (v === 'ready') stateCounts.ready += 1;
    else if (v === 'completed') stateCounts.completed += 1;
    else if (v === 'unregistered') stateCounts.unregistered += 1;
    else stateCounts.waiting += 1;
  }
  const partialSnapshot = type === 'detail' && matched < specs.length
    ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.snapshooter, input.purpose,
    input.reason, type, mode, input.destination, age, retention,
    [...steps].sort(), [...registered].sort(),
    [...completed].sort(), matched, approved]));
  if (input.snapshotRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.snapshotRef)) {
      if (seenRefs.get(input.snapshotRef) === sig) duplicate = 1;
      else errors.push('snapshot_ref_reused');
    } else seenRefs.set(input.snapshotRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  const rows = valid && !queued && type === 'detail'
    ? [...chosen].map((st) => ({
      slipId: spec[st].slipId, step: st, seq: spec[st].seq,
      depsCount: spec[st].depsCount,
      expectedReceipts: spec[st].expectedReceipts,
      state: states[st], mode, destination: SNAPSHOT_DESTINATION,
      fingerprint: spec[st].snapshotFingerprint,
    })) : [];
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    snapshotted: false, registered: false, deleted: false, rows,
    manifest: valid && type === 'detail'
      ? manifestFor([...chosen]) : null,
    matched: valid ? matched : 0,
    partialSnapshot: valid ? partialSnapshot : 0,
    withinSnapshotEdges: valid ? withinSnapshotEdges : 0,
    danglingEdges: valid ? danglingEdges : 0,
    stateCounts: valid ? stateCounts
      : { ready: 0, waiting: 0, completed: 0, unregistered: 0 },
    snapshotNow: active ? matched : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = snapshotSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-SNAPSHOT' };
  const base = { snapshooter: 'liudi-s6', purpose: 'sim-snapshot',
    reason: 'consistent-cut-check', type: 'detail', steps: S,
    mode: SNAPSHOT_MODE, destination: SNAPSHOT_DESTINATION,
    registeredSteps: S, completedSteps: [],
    claimedStates: deriveStates(S, []), ageMinutes: 5,
    retentionDays: 90, manifest: manifestFor(S), approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationSnapshotGate({ ...base,
      snapshotRef: `SIM-SN-${id}`, ...input }) });
  const part = ['dispatch', 'delivery', 'arrival'];
  const out = [];
  out.push(run('all-snapshot', {}));
  out.push(run('completed-dispatch', { completedSteps: ['dispatch'],
    claimedStates: deriveStates(S, ['dispatch']) }));
  out.push(run('unregistered-cut', { registeredSteps: [],
    claimedStates: deriveStates([], []) }));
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
  out.push(run('fresh-boundary', { ageMinutes: 60 }));
  out.push(run('retention-boundary', { retentionDays: 365 }));
  out.push(run('night-queued', { night: true }));
  out.push(run('offline-queued', { offline: true }));
  out.push(run('tier-mid-ok', { tierClaim: { tier: 'mid',
    capacity: '1G', devices: 5, groups: 1,
    audience: '个人开发者' } }));
  out.push(run('configurable-ok', { calibreClaim:
    { valuesHardcoded: false, priceHardcoded: false } }));
  out.push(run('mode-incremental', { mode: 'incremental' }));
  out.push(run('mode-continuous', { mode: 'continuous' }));
  out.push(run('destination-external', {
    destination: 'external-drive' }));
  out.push(run('destination-missing', { destination: '' }));
  out.push(run('state-drift', { claimedStates:
    { ...deriveStates(S, []), dispatch: 'completed' } }));
  out.push(run('completed-without-registration', {
    registeredSteps: S.filter((x) => x !== 'dispatch'),
    completedSteps: ['dispatch'], claimedStates: undefined }));
  out.push(run('age-stale', { ageMinutes: 61 }));
  out.push(run('age-future', { ageMinutes: -1 }));
  out.push(run('retention-short', { retentionDays: 29 }));
  out.push(run('retention-long', { retentionDays: 366 }));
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
  out.push(run('snapshooter-wrong', { snapshooter: 'liudi-s1' }));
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
    snapshotRef: 'SIM-SN-SAME',
    approval: { ...appr, letterRef: 'SIM-SN-SAME' } }));
  out.push(run('payload-dedupe', { payloadFields:
    ['dedupeCode'] }));
  out.push(run('payload-evidence', { payloadFields:
    ['evidence'] }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('ack-claim', { ack: true }));
  out.push(run('snapshot-claim', { snapshotted: true }));
  out.push(run('overwrite', { overwrite: true }));
  out.push(run('delete-prior', { deletePrior: true }));
  out.push(run('immutable-claim', { immutableClaim: true }));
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
  const dupInput = { ...base, snapshotRef: 'SIM-SN-DUP' };
  receiptDispatchRegistrationSnapshotGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationSnapshotGate(dupInput) });
  out.push({ id: 'snapshot-ref-reused',
    ...receiptDispatchRegistrationSnapshotGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationSnapshot() {
  const specs = snapshotSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    snapshotFingerprintsUnique: new Set(
      specs.map((s) => s.snapshotFingerprint)).size,
    recoveryFingerprintsUnique: new Set(
      specs.map((s) => s.recoveryFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    freshMinutes: SNAPSHOT_FRESH_MINUTES,
    snapshotStepCap: SNAPSHOT_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.snapshotFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-snapshot-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-snapshot-precondition-awaiting-snapshots',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    snapshotSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueSnapshotted: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      snapshotted: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationSnapshot(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.snapshotFingerprintsUnique !== 13) {
    errors.push('snapshot_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueSnapshotted !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--snapshot')) {
    console.error('refused: precondition only, no true snapshot');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationSnapshot();
  const errors = validateReceiptDispatchRegistrationSnapshot(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-snapshot-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.withinSnapshotEdges, x.danglingEdges, x.partialSnapshot,
      x.snapshotNow, x.stateCounts, x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
