// 套餐派单登记校验前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记对比 compareSpecs()/manifestFor()/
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
//        16:31）；校验仅SIM-ONLY（真登记0真校验落库0）；
//        price=null；不复制对比/查询/登记判定不改上游本体，
//        只判13单登记候选记录逐字段校验面，逐单状态
//        deriveStates真派生、清单manifestFor真算、依赖边
//        slips()真取
//  输出：校验规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/对比指纹/校验策略/记录白名单/校
//        验指纹），预期回执363封；校验闸12闸提案（校验席只
//        认登记席liudi-s6、批准只认指挥官approve非附条件+
//        独立letterRef不复用validateRef、自批挡、James只汇
//        总明细挡、公开未知挡；候选记录必填6字段step/
//        slipId/expectedReceipts/state/fingerprint/
//        letterRef逐单具名缺失整批拒；记录白名单8字段多余
//        字段混入逐名挡；单号/预期/指纹逐单与规格对版漂移
//        具名挡；状态四态与deriveStates派生对版、陈旧冒充
//        ready/completed挡、未知状态挡；已完成须先登记；
//        letterRef必填不重、重复逐名挡；清单行数+预期+校
//        验和对版；全量13单、缺单标partialValidate；整批一
//        错全拒不产部分行；原因+用途必填；载荷白名单7字段
//        不带防重码/letterRef/证据；单次上限13单、限速10；
//        夜里离线挂队不校验；重复幂等validateRef异参复用
//        挡；只读不改状态不产生ack不宣称已校验已登记已关
//        闭）；判定
//        receipt-dispatch-registration-validation-
//        precondition-awaiting-validations
//  字段：validationSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueValidated=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；
//        price=null；applied/appendedToBody/panelLit/deployed/
//        publicOpen/charging/accepted/validated/registered/
//        deleted=false
//  错误态：validate_missing_field:*/validator_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        validate_detail_blocked:james/viewer_blocked:*/
//        completed_without_registration:*/step_unknown:*/
//        record_missing_field:*.*/record_extra_field:*.*/
//        slip_mismatch:*/expected_mismatch:*/
//        fingerprint_mismatch:*/state_unknown:*.*/
//        state_mismatch:*.*/letter_ref_duplicate:*/
//        type_unknown:*/reason_missing/purpose_missing/
//        approval_not_approve/approval_conditional/
//        approval_letter_missing/approval_letter_reused/
//        manifest_rows_drift/manifest_expected_drift/
//        manifest_checksum_drift/records_missing/
//        records_empty/records_over_cap/record_duplicate:*/
//        summary_with_records/payload_extra_field:*/
//        rate_over_cap/ack_claim/overwrite_claim/delete_claim/
//        tier_unknown:*/tier_calibre_mismatch:*/
//        values_hardcoded_claim/price_hardcoded_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        validate_claim/charging_claim/executable_claim/
//        credential_key:*/price_field/extra_field:*/
//        validate_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        validation-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真校验不派发不预告不
//       弹卡不追加本体不点亮不部署不公开不收费不删除不自销账；
//       校验齐≠已校验≠已登记≠已派发≠已计入≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费≠已删除；12闸/校验批准席分级/
//       必填6白名单8/整批全拒/letterRef不重/状态对版/
//       partialValidate标记/限速10/登记落点待指挥官裁；
//       价格数值会员系统自主设置不写死，具体数按发达国家收入+
//       大厂对比+先收未来钱定（James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、审计/留存/查询/导出/导
// 入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆分/克隆/
// 归档/恢复/快照/对比各判本面——13单登记候选记录逐字段校验面
// （谁校验谁批准、必填缺失逐单具名、单号/指纹/预期对版、状态
// 与派生对版陈旧冒充、letterRef不重、多余字段混入、整批一错全
// 拒、部分校验标记）此前无一处实算；同名件施工前文件0、开关账
// 「套餐派单登记校验」命中0（ERP同名校验件判ERP13单，不混）。
// 本包真调用上游 compareSpecs()/manifestFor()/deriveStates()/
// slips() 聚合，不复制对比/查询/登记判定、不改上游本体
// （7,522,363B未动）。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { compareSpecs, manifestFor, RESULT_FIELDS, TIERS,
  tierChecks }
  from './package-panel-receipt-dispatch-registration-compare-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const VALIDATE_FIELDS = ['validator', 'approver', 'viewer',
  'purpose', 'validateRef', 'reason', 'type', 'records',
  'registered', 'completed', 'manifest', 'approval', 'scanCount',
  'night', 'offline', 'payloadFields', 'tierClaim',
  'calibreClaim', 'ack', 'overwrite', 'deletePrior'];
export const VALIDATE_TYPES = ['detail', 'summary'];
export const VALIDATOR = 'liudi-s6';
export const VALIDATE_APPROVER = 'commander';
export const VALIDATE_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const VALIDATE_POLICY = 'candidate-record-field-check';
export const RECORD_REQUIRED = ['step', 'slipId',
  'expectedReceipts', 'state', 'fingerprint', 'letterRef'];
export const RECORD_FIELDS = ['step', 'slipId', 'seq', 'depsCount',
  'expectedReceipts', 'state', 'fingerprint', 'letterRef'];
export const VALID_STATES = ['unregistered',
  'registered-waiting-deps', 'ready', 'completed'];
export const VALIDATE_STEP_CAP = 13;
export const VALIDATE_RATE_CAP = 10;
export { RESULT_FIELDS, TIERS, tierChecks, manifestFor };

export function validationSpecs() {
  return compareSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      compareFingerprint: s.compareFingerprint,
      validationPolicy: VALIDATE_POLICY,
      recordFields: [...RECORD_FIELDS],
    };
    spec.validationFingerprint = sha(JSON.stringify(
      ['validate', spec.slipId, spec.compareFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

export function candidateRecords(registered, completed, steps) {
  const specs = validationSpecs();
  const states = deriveStates(registered, completed);
  return specs.filter((s) => !steps || steps.includes(s.step))
    .map((s) => ({
      step: s.step, slipId: s.slipId, seq: s.seq,
      depsCount: s.depsCount,
      expectedReceipts: s.expectedReceipts,
      state: states[s.step],
      fingerprint: s.validationFingerprint,
      letterRef: `SIM-LETTER-${s.step}`,
    }));
}

const seenRefs = new Map();
export function receiptDispatchRegistrationValidationGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', validated: 'validate_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k] &&
      !VALIDATE_FIELDS.includes(k)) errors.push(CLAIM_KEYS[k]);
    else if (!VALIDATE_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['validator', 'purpose', 'validateRef',
    'reason']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `validate_missing_field:${f}`);
    }
  }
  if (input.validator && input.validator !== VALIDATOR) {
    errors.push(`validator_blocked:${input.validator}`);
  }
  const type = input.type || 'summary';
  if (!VALIDATE_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  }
  const viewer = input.viewer || 'commander';
  if (!VALIDATE_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('validate_detail_blocked:james');
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== VALIDATE_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.validator) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.validateRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== VALIDATE_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > VALIDATE_RATE_CAP) {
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
  const specs = validationSpecs();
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
  const states = deriveStates(
    registered.filter((st) => spec[st]),
    completed.filter((st) => spec[st]));
  const records = input.records || [];
  const chosen = new Set();
  const letterSeen = new Set();
  let matched = 0; let expectedSum = 0;
  if (type === 'detail') {
    if (!input.records) errors.push('records_missing');
    else if (!records.length) errors.push('records_empty');
    if (records.length > VALIDATE_STEP_CAP) {
      errors.push('records_over_cap');
    }
    for (const r of records) {
      const st = r && r.step;
      for (const f of RECORD_REQUIRED) {
        if (!r || r[f] === undefined || r[f] === '') {
          errors.push(`record_missing_field:${st || '?'}.${f}`);
        }
      }
      for (const k of Object.keys(r || {})) {
        if (!RECORD_FIELDS.includes(k)) {
          errors.push(`record_extra_field:${st || '?'}.${k}`);
        }
      }
      if (!st || !spec[st]) {
        if (st) errors.push(`step_unknown:${st}`);
        continue;
      }
      if (chosen.has(st)) {
        errors.push(`record_duplicate:${st}`);
        continue;
      }
      chosen.add(st);
      const s = spec[st];
      if (r.slipId !== undefined && r.slipId !== s.slipId) {
        errors.push(`slip_mismatch:${st}`);
      }
      if (r.expectedReceipts !== undefined &&
        r.expectedReceipts !== s.expectedReceipts) {
        errors.push(`expected_mismatch:${st}`);
      }
      if (r.fingerprint !== undefined &&
        r.fingerprint !== s.validationFingerprint) {
        errors.push(`fingerprint_mismatch:${st}`);
      }
      if (r.state !== undefined) {
        if (!VALID_STATES.includes(r.state)) {
          errors.push(`state_unknown:${st}.${r.state}`);
        } else if (r.state !== states[st]) {
          errors.push(`state_mismatch:${st}.${r.state}`);
        }
      }
      if (r.letterRef) {
        if (letterSeen.has(r.letterRef)) {
          errors.push(`letter_ref_duplicate:${r.letterRef}`);
        } else letterSeen.add(r.letterRef);
      }
      matched += 1;
      expectedSum += s.expectedReceipts;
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
  } else if (type === 'summary' && records.length) {
    errors.push('summary_with_records');
  }
  let withinValidateEdges = 0; let danglingEdges = 0;
  for (const st of chosen) {
    for (const d of depsOf[st] || []) {
      if (chosen.has(d)) withinValidateEdges += 1;
      else danglingEdges += 1;
    }
  }
  const partialValidate = type === 'detail' &&
    matched < specs.length ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.validator, input.purpose,
    input.reason, type, [...chosen].sort(), expectedSum,
    approved]));
  if (input.validateRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.validateRef)) {
      if (seenRefs.get(input.validateRef) === sig) duplicate = 1;
      else errors.push('validate_ref_reused');
    } else seenRefs.set(input.validateRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  const rows = valid && !queued && type === 'detail'
    ? records.map((r) => ({
      slipId: r.slipId, step: r.step,
      seq: spec[r.step].seq, depsCount: spec[r.step].depsCount,
      expectedReceipts: r.expectedReceipts, state: r.state,
      fingerprint: r.fingerprint, letterRef: r.letterRef,
    })) : [];
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    validated: false, registered: false, deleted: false, rows,
    manifest: valid && type === 'detail'
      ? manifestFor([...chosen]) : null,
    matched: valid ? matched : 0,
    expectedSum: valid ? expectedSum : 0,
    partialValidate: valid ? partialValidate : 0,
    withinValidateEdges: valid ? withinValidateEdges : 0,
    danglingEdges: valid ? danglingEdges : 0,
    validateNow: active ? matched : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = validationSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-VALIDATE' };
  const base = { validator: 'liudi-s6', purpose: 'sim-validate',
    reason: 'candidate-record-check', type: 'detail',
    records: candidateRecords(S, []), registered: S,
    completed: [], manifest: manifestFor(S), approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationValidationGate({ ...base,
      validateRef: `SIM-VL-${id}`, ...input }) });
  const part = ['dispatch', 'delivery', 'arrival'];
  const mut = (fn) => {
    const recs = candidateRecords(S, []);
    fn(recs); return recs;
  };
  const out = [];
  out.push(run('all-validate', {}));
  out.push(run('unregistered-set', { registered: [],
    records: candidateRecords([], []) }));
  out.push(run('completed-set', { completed: S,
    records: candidateRecords(S, S) }));
  out.push(run('partial-three', {
    records: candidateRecords(S, [], part),
    manifest: manifestFor(part) }));
  out.push(run('manifest-absent', { manifest: undefined }));
  out.push(run('proposal-only', { approval: undefined }));
  out.push(run('summary-all', { type: 'summary',
    records: undefined, manifest: undefined }));
  out.push(run('james-summary', { type: 'summary',
    records: undefined, manifest: undefined, viewer: 'james' }));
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
  for (const f of RECORD_REQUIRED) {
    out.push(run(`missing-${f}`, { records: mut((recs) => {
      delete recs[0][f]; }) }));
  }
  out.push(run('record-extra-dedupe', { records: mut((recs) => {
    recs[0].dedupeCode = 'x'; }) }));
  out.push(run('record-extra-evidence', { records: mut((recs) => {
    recs[0].evidence = 'x'; }) }));
  out.push(run('record-extra-price', { records: mut((recs) => {
    recs[0].price = 1; }) }));
  out.push(run('slip-mismatch', { records: mut((recs) => {
    recs[0].slipId = 'S6-ORD-XXX'; }) }));
  out.push(run('expected-mismatch', { records: mut((recs) => {
    recs[0].expectedReceipts += 1; }) }));
  out.push(run('fingerprint-mismatch', { records: mut((recs) => {
    recs[0].fingerprint = 'deadbeef0000'; }) }));
  out.push(run('state-stale-ready', { records: mut((recs) => {
    const r = recs.find((x) => x.state ===
      'registered-waiting-deps'); r.state = 'ready'; }) }));
  out.push(run('state-stale-completed', { records: mut((recs) => {
    recs[0].state = 'completed'; }) }));
  out.push(run('state-unknown', { records: mut((recs) => {
    recs[0].state = 'done'; }) }));
  out.push(run('letter-ref-duplicate', { records: mut((recs) => {
    recs[1].letterRef = recs[0].letterRef; }) }));
  out.push(run('completed-without-registration', {
    registered: S.filter((x) => x !== 'dispatch'),
    completed: ['dispatch'],
    records: candidateRecords(
      S.filter((x) => x !== 'dispatch'), []) }));
  out.push(run('manifest-rows-drift', { manifest:
    { ...manifestFor(S), rows: 12 } }));
  out.push(run('manifest-expected-drift', { manifest:
    { ...manifestFor(S), expectedReceipts: 362 } }));
  out.push(run('manifest-checksum-drift', { manifest:
    { ...manifestFor(S), checksum: 'deadbeef0000' } }));
  out.push(run('records-missing', { records: undefined }));
  out.push(run('records-empty', { records: [] }));
  out.push(run('records-over-cap', {
    records: [...candidateRecords(S, []),
      candidateRecords(S, [])[0]] }));
  out.push(run('record-unknown', {
    records: [{ step: 'nope', slipId: 'x', expectedReceipts: 1,
      state: 'ready', fingerprint: 'x', letterRef: 'L1' }],
    manifest: undefined }));
  out.push(run('record-duplicate', {
    records: [candidateRecords(S, [])[0],
      candidateRecords(S, [])[0]], manifest: undefined }));
  out.push(run('summary-with-records', { type: 'summary' }));
  out.push(run('validator-wrong', { validator: 'liudi-s1' }));
  out.push(run('james-detail', { viewer: 'james' }));
  out.push(run('viewer-public', { viewer: 'public',
    type: 'summary', records: undefined, manifest: undefined }));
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
    validateRef: 'SIM-VL-SAME',
    approval: { ...appr, letterRef: 'SIM-VL-SAME' } }));
  out.push(run('payload-dedupe', { payloadFields:
    ['dedupeCode'] }));
  out.push(run('payload-evidence', { payloadFields:
    ['evidence'] }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('ack-claim', { ack: true }));
  out.push(run('validate-claim', { validated: true }));
  out.push(run('overwrite', { overwrite: true }));
  out.push(run('delete-prior', { deletePrior: true }));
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
  const dupInput = { ...base, validateRef: 'SIM-VL-DUP' };
  receiptDispatchRegistrationValidationGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationValidationGate(dupInput) });
  out.push({ id: 'validate-ref-reused',
    ...receiptDispatchRegistrationValidationGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationValidation() {
  const specs = validationSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    validationFingerprintsUnique: new Set(
      specs.map((s) => s.validationFingerprint)).size,
    compareFingerprintsUnique: new Set(
      specs.map((s) => s.compareFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    recordRequiredCount: RECORD_REQUIRED.length,
    recordFieldCount: RECORD_FIELDS.length,
    validateStepCap: VALIDATE_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.validationFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-validation-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-validation-precondition-awaiting-validations',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    validationSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueValidated: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      validated: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationValidation(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.validationFingerprintsUnique !== 13) {
    errors.push('validation_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueValidated !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--validate')) {
    console.error('refused: precondition only, no true validate');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationValidation();
  const errors = validateReceiptDispatchRegistrationValidation(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-validation-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.expectedSum, x.withinValidateEdges, x.danglingEdges,
      x.partialValidate, x.validateNow, x.errors]), errors },
  null, 2));
  process.exit(errors.length ? 1 : 0);
}
