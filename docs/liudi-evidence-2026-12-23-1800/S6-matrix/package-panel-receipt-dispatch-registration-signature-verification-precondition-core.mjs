// 套餐派单登记签名校验前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记校验 validationSpecs()/candidateRecords()/
//        manifestFor()/RESULT_FIELDS/TIERS/tierChecks()、登记查询
//        deriveStates() 与登记 slips() 依赖边——13单
//        S6-ORD-R01..R13、预期回执363封（十层各36+派发/总对账/
//        关闭核各1，不与台账36封混计，价格1封 James 全链外单
//        独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；
//        价格与全部数值（容量/互联台数/群数量/入门数据源数量
//        等）会员系统自主设置不写死、改数值不重新发布版本，表
//        内为当前默认值（James 16:23/16:26/16:28/16:31）；签名
//        校验仅SIM-ONLY本地合成摘要（真登记0真签名0真验签0，不
//        持有不读取任何钥匙/凭证值，不宣称真HMAC/真签名）；
//        price=null；不复制校验/查询/登记判定不改上游本体，只
//        判13单登记签名校验面，逐单状态deriveStates真派生、清
//        单manifestFor真算、依赖边slips()真取
//  输出：签名规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/校验指纹/签名策略/签名白名单/签名
//        指纹），预期回执363封；签名校验闸12闸提案（验签席只
//        认liudi-s6、批准只认指挥官approve非附条件+独立
//        letterRef不复用verifyRef、自批挡、James只汇总明细挡、
//        公开未知挡；签名席只认指挥官+六席、James/公开/未知作
//        签名席挡；算法只认ed25519-v1/ecdsa-p256-v1，none/弱
//        算法/降级整拒；keyRef只记名pkg-reg-key-ref-v1，混钥
//        匙值字段整拒；呈递签名记录必填8字段step/slipId/
//        state/fingerprint/signer/algorithm/keyRef/signature
//        逐单具名缺失整批拒；签名白名单10字段多余混入逐名挡；
//        签名须与合成摘要重算对版，篡改步/单号/状态/指纹/签名
//        席/算法/keyRef逐单具名挡；状态与deriveStates对版陈旧
//        挡、已完成须先登记；签名不重、跨单重放挡；签名新鲜窗
//        0-60分钟、未来/陈旧挡；清单行数+预期+校验和对版；全
//        量13单、缺单标partialVerify；整批一错全拒不产部分行；
//        原因+用途必填；载荷白名单7字段不带防重码/letterRef/
//        证据；单次上限13单、限速10；夜里离线挂队不验签；重
//        复幂等verifyRef异参复用挡；只读不改状态不产生ack不宣
//        称已验签已登记已关闭）；判定
//        receipt-dispatch-registration-signature-verification-
//        precondition-awaiting-verifications
//  字段：signatureSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueSigned=0；trueVerified=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/signed/verified/registered/
//        credentialTouched/deleted=false
//  错误态：verify_missing_field:*/verifier_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        verify_detail_blocked:james/viewer_blocked:*/
//        signer_blocked:*/algorithm_blocked:*/
//        key_ref_blocked:*/completed_without_registration:*/
//        step_unknown:*/record_missing_field:*.*/
//        record_extra_field:*.*/slip_mismatch:*/
//        fingerprint_mismatch:*/state_unknown:*.*/
//        state_mismatch:*.*/signature_mismatch:*/
//        signature_duplicate:*/signature_age_blocked:*/
//        type_unknown:*/reason_missing/purpose_missing/
//        approval_not_approve/approval_conditional/
//        approval_letter_missing/approval_letter_reused/
//        manifest_rows_drift/manifest_expected_drift/
//        manifest_checksum_drift/records_missing/records_empty/
//        records_over_cap/record_duplicate:*/
//        summary_with_records/payload_extra_field:*/
//        rate_over_cap/ack_claim/overwrite_claim/delete_claim/
//        tier_unknown:*/tier_calibre_mismatch:*/
//        values_hardcoded_claim/price_hardcoded_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        signed_claim/verified_claim/charging_claim/
//        executable_claim/credential_key:*/price_field/
//        extra_field:*/verify_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        signature-verification-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真签名不真验签不派发不
//       预告不弹卡不追加本体不点亮不部署不公开不收费不删除不自
//       销账不碰凭证值；验签齐≠已验签≠已签名≠已登记≠已派发≠
//       已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费≠已删除；
//       12闸/验签批准签名席分级/算法白名单/keyRef命名/新鲜窗
//       60分/整批全拒/partialVerify标记/限速10/登记落点待指挥
//       官裁；价格数值会员系统自主设置不写死，具体数按发达国家
//       收入+大厂对比+先收未来钱定（James未定），军师API不外
//       卖，真钥匙创建/保管升James保留域。
// 真缺口：派单登记只判13单规格ready1、审计/留存/查询/导出/导
// 入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆分/克隆/
// 归档/恢复/快照/对比/校验各判本面——13单登记签名校验面（谁能
// 签谁验签谁批准、算法降级、keyRef混钥匙值、呈递签名篡改/重
// 放/陈旧、整批全拒、部分验签标记）此前无一处实算；同名件施工
// 前文件0、开关账「套餐派单登记签名」命中0（ERP同名签名校验件
// 判ERP13单，不混）。本包真调用上游 validationSpecs()/
// candidateRecords()/manifestFor()/deriveStates()/slips() 聚
// 合，签名为本地合成摘要非真密文真签名，不复制校验/查询/登记判
// 定、不改上游本体（7,522,363B未动）、不持有不读取任何凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { validationSpecs, candidateRecords, manifestFor,
  RESULT_FIELDS, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-validation-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey', 'keyValue',
  'signingKey'];
export const VERIFY_FIELDS = ['verifier', 'approver', 'viewer',
  'purpose', 'verifyRef', 'reason', 'type', 'records',
  'registered', 'completed', 'manifest', 'approval', 'scanCount',
  'night', 'offline', 'payloadFields', 'tierClaim',
  'calibreClaim', 'ack', 'overwrite', 'deletePrior'];
export const VERIFY_TYPES = ['detail', 'summary'];
export const VERIFIER = 'liudi-s6';
export const VERIFY_APPROVER = 'commander';
export const VERIFY_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const SIGNERS = ['commander', 'liudi-s1', 'liudi-s2',
  'liudi-s3', 'liudi-s4', 'liudi-s5', 'liudi-s6'];
export const ALGORITHMS = ['ed25519-v1', 'ecdsa-p256-v1'];
export const KEY_REF = 'pkg-reg-key-ref-v1';
export const SIGNATURE_POLICY = 'synthetic-digest-signature-check';
export const RECORD_REQUIRED = ['step', 'slipId', 'state',
  'fingerprint', 'signer', 'algorithm', 'keyRef', 'signature'];
export const RECORD_FIELDS = ['step', 'slipId', 'seq',
  'expectedReceipts', 'state', 'fingerprint', 'signer',
  'algorithm', 'keyRef', 'signature'];
export const VALID_STATES = ['unregistered',
  'registered-waiting-deps', 'ready', 'completed'];
export const VERIFY_STEP_CAP = 13;
export const VERIFY_RATE_CAP = 10;
export const SIGNATURE_AGE_MAX_MINUTES = 60;
export { RESULT_FIELDS, TIERS, tierChecks, manifestFor };

export function signatureSpecs() {
  return validationSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      validationFingerprint: s.validationFingerprint,
      signaturePolicy: SIGNATURE_POLICY,
      recordFields: [...RECORD_FIELDS],
    };
    spec.signatureFingerprint = sha(JSON.stringify(
      ['signature', spec.slipId, spec.validationFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

export function syntheticSignature(r) {
  return sha(JSON.stringify(['sim-sig', r.algorithm, r.keyRef,
    r.signer, r.step, r.slipId, r.state,
    r.fingerprint])).slice(0, 16);
}

export function signedRecords(registered, completed, steps,
  signer = 'commander', algorithm = 'ed25519-v1') {
  const specs = Object.fromEntries(
    signatureSpecs().map((s) => [s.step, s]));
  return candidateRecords(registered, completed, steps)
    .map((c) => {
      const r = {
        step: c.step, slipId: c.slipId, seq: c.seq,
        expectedReceipts: c.expectedReceipts, state: c.state,
        fingerprint: specs[c.step].signatureFingerprint,
        signer, algorithm, keyRef: KEY_REF,
      };
      r.signature = syntheticSignature(r);
      return r;
    });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationSignatureGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', signed: 'signed_claim',
    verified: 'verified_claim', charging: 'charging_claim',
    executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k] &&
      !VERIFY_FIELDS.includes(k)) errors.push(CLAIM_KEYS[k]);
    else if (!VERIFY_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['verifier', 'purpose', 'verifyRef', 'reason']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `verify_missing_field:${f}`);
    }
  }
  if (input.verifier && input.verifier !== VERIFIER) {
    errors.push(`verifier_blocked:${input.verifier}`);
  }
  const type = input.type || 'summary';
  if (!VERIFY_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  }
  const viewer = input.viewer || 'commander';
  if (!VERIFY_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('verify_detail_blocked:james');
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== VERIFY_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.verifier) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.verifyRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== VERIFY_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > VERIFY_RATE_CAP) {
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
  const specs = signatureSpecs();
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
  const sigSeen = new Set();
  let matched = 0; let expectedSum = 0;
  if (type === 'detail') {
    if (!input.records) errors.push('records_missing');
    else if (!records.length) errors.push('records_empty');
    if (records.length > VERIFY_STEP_CAP) {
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
        if (FORBIDDEN_KEYS.includes(k)) {
          errors.push(`credential_key:${st || '?'}.${k}`);
        } else if (!RECORD_FIELDS.includes(k) &&
          k !== 'signedAgeMinutes') {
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
      if (r.fingerprint !== undefined &&
        r.fingerprint !== s.signatureFingerprint) {
        errors.push(`fingerprint_mismatch:${st}`);
      }
      if (r.state !== undefined) {
        if (!VALID_STATES.includes(r.state)) {
          errors.push(`state_unknown:${st}.${r.state}`);
        } else if (r.state !== states[st]) {
          errors.push(`state_mismatch:${st}.${r.state}`);
        }
      }
      if (r.signer !== undefined && !SIGNERS.includes(r.signer)) {
        errors.push(`signer_blocked:${st}.${r.signer}`);
      }
      if (r.algorithm !== undefined &&
        !ALGORITHMS.includes(r.algorithm)) {
        errors.push(`algorithm_blocked:${st}.${r.algorithm}`);
      }
      if (r.keyRef !== undefined && r.keyRef !== KEY_REF) {
        errors.push(`key_ref_blocked:${st}.${r.keyRef}`);
      }
      const age = r.signedAgeMinutes ?? 0;
      if (!Number.isInteger(age) || age < 0 ||
        age > SIGNATURE_AGE_MAX_MINUTES) {
        errors.push(`signature_age_blocked:${st}.${age}`);
      }
      if (r.signature) {
        if (sigSeen.has(r.signature)) {
          errors.push(`signature_duplicate:${st}`);
        } else sigSeen.add(r.signature);
        if (r.signature !== syntheticSignature(r)) {
          errors.push(`signature_mismatch:${st}`);
        }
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
  let withinVerifyEdges = 0; let danglingEdges = 0;
  for (const st of chosen) {
    for (const d of depsOf[st] || []) {
      if (chosen.has(d)) withinVerifyEdges += 1;
      else danglingEdges += 1;
    }
  }
  const partialVerify = type === 'detail' &&
    matched < specs.length ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.verifier, input.purpose,
    input.reason, type, [...chosen].sort(), expectedSum,
    approved]));
  if (input.verifyRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.verifyRef)) {
      if (seenRefs.get(input.verifyRef) === sig) duplicate = 1;
      else errors.push('verify_ref_reused');
    } else seenRefs.set(input.verifyRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  const rows = valid && !queued && type === 'detail'
    ? records.map((r) => ({
      slipId: r.slipId, step: r.step,
      seq: spec[r.step].seq, depsCount: spec[r.step].depsCount,
      expectedReceipts: spec[r.step].expectedReceipts,
      state: r.state, fingerprint: r.fingerprint,
      signer: r.signer, algorithm: r.algorithm,
    })) : [];
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    signed: false, verified: false, registered: false,
    deleted: false, rows,
    manifest: valid && type === 'detail'
      ? manifestFor([...chosen]) : null,
    matched: valid ? matched : 0,
    expectedSum: valid ? expectedSum : 0,
    partialVerify: valid ? partialVerify : 0,
    withinVerifyEdges: valid ? withinVerifyEdges : 0,
    danglingEdges: valid ? danglingEdges : 0,
    verifyNow: active ? matched : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = signatureSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-VERIFY' };
  const base = { verifier: 'liudi-s6', purpose: 'sim-verify',
    reason: 'signature-check', type: 'detail',
    records: signedRecords(S, []), registered: S, completed: [],
    manifest: manifestFor(S), approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationSignatureGate({ ...base,
      verifyRef: `SIM-SV-${id}`, ...input }) });
  const part = ['dispatch', 'delivery', 'arrival'];
  const mut = (fn) => {
    const recs = signedRecords(S, []);
    fn(recs); return recs;
  };
  const resign = (r) => { r.signature = syntheticSignature(r); };
  const out = [];
  out.push(run('all-verify', {}));
  out.push(run('ecdsa-algorithm', {
    records: signedRecords(S, [], null, 'commander',
      'ecdsa-p256-v1') }));
  out.push(run('seat-signer', {
    records: signedRecords(S, [], null, 'liudi-s1') }));
  out.push(run('unregistered-set', { registered: [],
    records: signedRecords([], []) }));
  out.push(run('completed-set', { completed: S,
    records: signedRecords(S, S) }));
  out.push(run('partial-three', {
    records: signedRecords(S, [], part),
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
  out.push(run('age-boundary', { records: mut((recs) => {
    recs[0].signedAgeMinutes = 60; }) }));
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
  out.push(run('record-key-value', { records: mut((recs) => {
    recs[0].keyValue = 'x'; }) }));
  out.push(run('record-private-key', { records: mut((recs) => {
    recs[0].privateKey = 'x'; }) }));
  out.push(run('slip-mismatch', { records: mut((recs) => {
    recs[0].slipId = 'S6-ORD-XXX'; resign(recs[0]); }) }));
  out.push(run('fingerprint-mismatch', { records: mut((recs) => {
    recs[0].fingerprint = 'deadbeef0000'; resign(recs[0]); }) }));
  out.push(run('state-stale-ready', { records: mut((recs) => {
    const r = recs.find((x) => x.state ===
      'registered-waiting-deps'); r.state = 'ready'; resign(r); }) }));
  out.push(run('state-unknown', { records: mut((recs) => {
    recs[0].state = 'done'; resign(recs[0]); }) }));
  out.push(run('signer-james', { records: mut((recs) => {
    recs[0].signer = 'james'; resign(recs[0]); }) }));
  out.push(run('signer-public', { records: mut((recs) => {
    recs[0].signer = 'public'; resign(recs[0]); }) }));
  out.push(run('algorithm-none', { records: mut((recs) => {
    recs[0].algorithm = 'none'; resign(recs[0]); }) }));
  out.push(run('algorithm-weak', { records: mut((recs) => {
    recs[0].algorithm = 'md5-v0'; resign(recs[0]); }) }));
  out.push(run('key-ref-wrong', { records: mut((recs) => {
    recs[0].keyRef = 'other-key'; resign(recs[0]); }) }));
  out.push(run('signature-tampered', { records: mut((recs) => {
    recs[0].signature = 'deadbeefdeadbeef'; }) }));
  out.push(run('signature-replay', { records: mut((recs) => {
    recs[1].signature = recs[0].signature; }) }));
  out.push(run('age-stale', { records: mut((recs) => {
    recs[0].signedAgeMinutes = 61; }) }));
  out.push(run('age-future', { records: mut((recs) => {
    recs[0].signedAgeMinutes = -1; }) }));
  out.push(run('completed-without-registration', {
    registered: S.filter((x) => x !== 'dispatch'),
    completed: ['dispatch'],
    records: signedRecords(S.filter((x) => x !== 'dispatch'),
      []) }));
  out.push(run('manifest-rows-drift', { manifest:
    { ...manifestFor(S), rows: 12 } }));
  out.push(run('manifest-expected-drift', { manifest:
    { ...manifestFor(S), expectedReceipts: 362 } }));
  out.push(run('manifest-checksum-drift', { manifest:
    { ...manifestFor(S), checksum: 'deadbeef0000' } }));
  out.push(run('records-missing', { records: undefined }));
  out.push(run('records-empty', { records: [] }));
  out.push(run('records-over-cap', {
    records: [...signedRecords(S, []), signedRecords(S, [])[0]] }));
  out.push(run('record-unknown', {
    records: [{ step: 'nope', slipId: 'x', state: 'ready',
      fingerprint: 'x', signer: 'commander',
      algorithm: 'ed25519-v1', keyRef: KEY_REF,
      signature: 'x' }], manifest: undefined }));
  out.push(run('record-duplicate', {
    records: [signedRecords(S, [])[0], signedRecords(S, [])[0]],
    manifest: undefined }));
  out.push(run('summary-with-records', { type: 'summary' }));
  out.push(run('verifier-wrong', { verifier: 'liudi-s1' }));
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
    verifyRef: 'SIM-SV-SAME',
    approval: { ...appr, letterRef: 'SIM-SV-SAME' } }));
  out.push(run('payload-dedupe', { payloadFields:
    ['dedupeCode'] }));
  out.push(run('payload-evidence', { payloadFields:
    ['evidence'] }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('ack-claim', { ack: true }));
  out.push(run('verified-claim', { verified: true }));
  out.push(run('signed-claim', { signed: true }));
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
  const dupInput = { ...base, verifyRef: 'SIM-SV-DUP' };
  receiptDispatchRegistrationSignatureGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationSignatureGate(dupInput) });
  out.push({ id: 'verify-ref-reused',
    ...receiptDispatchRegistrationSignatureGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationSignature() {
  const specs = signatureSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    signatureFingerprintsUnique: new Set(
      specs.map((s) => s.signatureFingerprint)).size,
    validationFingerprintsUnique: new Set(
      specs.map((s) => s.validationFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    recordRequiredCount: RECORD_REQUIRED.length,
    recordFieldCount: RECORD_FIELDS.length,
    verifyStepCap: VERIFY_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.signatureFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-signature-verification-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-signature-verification-precondition-awaiting-verifications',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    signatureSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueSigned: 0, trueVerified: 0,
    trueDispatched: 0, counted: 0, closed: 0,
    nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, signed: false,
      verified: false, credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationSignature(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.signatureFingerprintsUnique !== 13) {
    errors.push('signature_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueSigned !== 0 ||
    s.trueVerified !== 0 || s.trueDispatched !== 0 ||
    s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--verify-signature')) {
    console.error('refused: precondition only, no true verify');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationSignature();
  const errors = validateReceiptDispatchRegistrationSignature(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-signature-verification-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.expectedSum, x.withinVerifyEdges, x.danglingEdges,
      x.partialVerify, x.verifyNow, x.errors]), errors },
  null, 2));
  process.exit(errors.length ? 1 : 0);
}
