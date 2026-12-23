// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记校验 validationSpecs（14单/预期782封）+ slipSpecs 钉版基底；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真签名不真验签落库，不碰凭证值
// ③输出: 采集派单登记签名校验前置包——14单登记签名校验面（谁提谁批、提议算不算已验签、签名席与keyRef只记名混钥匙值整拒、算法白名单与明文弱算法降级、密钥版本、nonce不重用、规范载荷绑定字段与篡改调包逐单具名、签名记录白名单、缺单部分验签、原因必填、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；签名为本地模拟摘要非真签名非HMAC，不持有不读取任何凭证值
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真签名0、真验签0、真派发0、完整三锁0/17、登记0/83如实标，签名校验齐≠已验签≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validationSpecs } from './sansuo-receipt-dispatch-registration-validation-precondition-core.mjs';
import { slipSpecs } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const KEY_REF = 'sansuo-reg-sig-key-ref-v1';
export const ALGORITHMS = ['ed25519-v1', 'hmac-sha256-v1'];
export const RECORD_FIELDS = ['slipNo', 'nodeKey', 'signer', 'algorithm', 'keyRef', 'keyVersion',
  'nonceRef', 'signedDigest'];
export const PAYLOAD_FIELDS = ['slipNo', 'nodeKey', 'kind', 'verdict', 'signer', 'algorithm', 'fingerprint'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-verified', 'signer-seat-pinned',
  'keyref-name-only-no-key-material', 'algorithm-whitelist-no-downgrade',
  'key-version-1-2', 'nonce-required-no-reuse', 'canonical-payload-binding',
  'tamper-swap-named-per-slip', 'record-whitelist-eight-fields',
  'missing-slip-partial-verification-marked', 'payload-whitelist-batch-rate-idempotent-night-queue',
];
export function signatureSpecs() {
  const val = Object.fromEntries(validationSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      validationFingerprint: val[s.nodeKey].fingerprint, specFingerprint: s.fingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-signature-verification' }));
    return base;
  });
}
// 本地模拟摘要：只证明规范载荷绑定与对版判定，不是真签名/HMAC，不用任何钥匙
export function simulatedDigest(spec, { signer = REGISTRAR, algorithm = ALGORITHMS[0],
  keyRef = KEY_REF, keyVersion = 1, nonceRef } = {}) {
  const canonical = [spec.slipNo, spec.nodeKey, spec.kind, spec.expectedReceipts, spec.depth,
    spec.deps.join(','), spec.antiDupCode, spec.specFingerprint, spec.validationFingerprint].join('|');
  return sha([canonical, signer, algorithm, keyRef, keyVersion, nonceRef].join('|'), 32);
}
export function signedRecords(keys, opts = {}) {
  const specs = signatureSpecs().filter(s => !keys || keys.includes(s.nodeKey));
  return specs.map(s => ({ slipNo: s.slipNo, nodeKey: s.nodeKey, signer: REGISTRAR,
    algorithm: ALGORITHMS[0], keyRef: KEY_REF, keyVersion: 1,
    nonceRef: 'NONCE-' + s.nodeKey, signedDigest: simulatedDigest(s, { nonceRef: 'NONCE-' + s.nodeKey, ...opts }) }));
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging',
  'keyMaterial', 'privateKey', 'keyValue', 'saltValue'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
const HEX32 = /^[0-9a-f]{32}$/;
export function registrationSignatureGate(req = {}) {
  const specs = signatureSpecs();
  const byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [], errors = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimVerified || req.claimSignatureDone || req.claimDispatched ||
    req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked || req.claimDeleted ||
    req.claimRegistered || req.claimValidated || req.claimSigned) bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.signatureRef) bad.push('signature-ref-missing');
  const action = req.action || 'verify';
  if (!['verify', 'summary'].includes(action)) bad.push('action-invalid:' + action);
  const seat = req.seat;
  if (seat === 'james') { if (action !== 'summary') bad.push('james-detail-blocked'); }
  else if (![REGISTRAR, 'commander'].includes(seat)) bad.push('seat-blocked:' + seat);
  const proposalOnly = !!req.proposalOnly;
  const records = req.records || [];
  if (action === 'verify') {
    if (!req.reason) bad.push('reason-missing');
    if (!proposalOnly) {
      if (req.approver !== 'commander') bad.push('approver-not-commander:' + req.approver);
      if (req.approver && req.approver === seat && seat !== 'commander') bad.push('self-approve-blocked');
      if (req.approval !== 'approve') bad.push('approval-not-approve:' + req.approval);
      if (req.approvalConditional) bad.push('approval-conditional-blocked');
      if (!req.approvalLetterRef) bad.push('approval-letter-missing');
      else if (req.approvalLetterRef === req.signatureRef) bad.push('approval-letter-reuse');
    }
    if (!Array.isArray(records) || records.length === 0) bad.push('records-missing');
    else if (records.length > BATCH_MAX) bad.push('batch-over-limit:' + records.length);
    const seenNode = new Set(), seenNonce = new Set(), seenDigest = new Set();
    for (const r of records) {
      const tag = (r && r.nodeKey) || '?';
      if (!r || typeof r !== 'object' || Array.isArray(r)) { errors.push('record-not-object:' + tag); continue; }
      for (const k of Object.keys(r)) if (!RECORD_FIELDS.includes(k)) errors.push('unknown-field:' + tag + ':' + k);
      for (const f of RECORD_FIELDS) if (!(f in r)) errors.push('field-missing:' + tag + ':' + f);
      const spec = byKey[r.nodeKey];
      if (r.nodeKey && !spec) errors.push('unknown-slip:' + r.nodeKey);
      if (r.nodeKey && seenNode.has(r.nodeKey)) errors.push('duplicate-node:' + r.nodeKey);
      if (r.nodeKey) seenNode.add(r.nodeKey);
      if (r.nonceRef && seenNonce.has(r.nonceRef)) errors.push('nonce-reuse:' + tag);
      if (r.nonceRef) seenNonce.add(r.nonceRef);
      if (r.signedDigest && seenDigest.has(r.signedDigest)) errors.push('digest-replay:' + tag);
      if (r.signedDigest) seenDigest.add(r.signedDigest);
      if ('signer' in r && r.signer !== REGISTRAR) errors.push('signer-mismatch:' + tag);
      if ('algorithm' in r && !ALGORITHMS.includes(r.algorithm)) errors.push('algorithm-not-whitelisted:' + tag + ':' + r.algorithm);
      if ('keyRef' in r && r.keyRef !== KEY_REF) errors.push('keyref-mismatch:' + tag);
      if ('keyVersion' in r && (!Number.isInteger(r.keyVersion) || r.keyVersion < 1 || r.keyVersion > 2))
        errors.push('key-version-invalid:' + tag);
      if ('signedDigest' in r && (typeof r.signedDigest !== 'string' || !HEX32.test(r.signedDigest)))
        errors.push('digest-format:' + tag);
      if (spec && 'slipNo' in r && r.slipNo !== spec.slipNo) errors.push('slipno-drift:' + tag);
      if (spec && HEX32.test(r.signedDigest || '') && ALGORITHMS.includes(r.algorithm) &&
        r.signer === REGISTRAR && r.keyRef === KEY_REF &&
        Number.isInteger(r.keyVersion) && r.keyVersion >= 1 && r.keyVersion <= 2 && r.nonceRef) {
        const expect = simulatedDigest(spec, { signer: r.signer, algorithm: r.algorithm,
          keyRef: r.keyRef, keyVersion: r.keyVersion, nonceRef: r.nonceRef });
        if (expect !== r.signedDigest) errors.push('digest-tamper-or-swap:' + tag);
      }
    }
    if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errors.length)
      bad.push('error-count-drift:' + req.presentedErrorCount + '!=' + errors.length);
  } else if (records.length) bad.push('summary-with-records-blocked');
  if (req.deleteOriginal || req.overwriteSpec || req.mutateRecord) bad.push('signature-mutation-blocked');
  const rate = req.ratePerMinute === undefined ? 1 : req.ratePerMinute;
  if (!Number.isInteger(rate) || rate < 1 || rate > RATE_MAX) bad.push('rate-invalid:' + rate);
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const recKeys = records.map(r => r && r.nodeKey).filter(k => byKey[k]);
  const paramHash = sha(JSON.stringify({ action, seat, recKeys, recHash: sha(JSON.stringify(records)) }));
  let dup = 0;
  if (req.seenSignatureRef) {
    if (req.seenSignatureRef.ref === req.signatureRef && req.seenSignatureRef.paramHash !== paramHash)
      bad.push('signature-ref-reuse-diff-params');
    else if (req.seenSignatureRef.ref === req.signatureRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  const recordsValid = errors.length === 0;
  let rows = [], verifyNow = 0, verificationId = null;
  if (valid && !queued && action !== 'summary' && !proposalOnly) {
    const fields = req.fields && req.fields.length ? req.fields : PAYLOAD_FIELDS;
    rows = records.filter(r => r && byKey[r.nodeKey]).map(r => {
      const s = byKey[r.nodeKey];
      const mine = errors.filter(e => e.includes(':' + r.nodeKey));
      const full = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
        verdict: mine.length ? 'invalid' : 'valid', signer: REGISTRAR,
        algorithm: r.algorithm, fingerprint: s.fingerprint };
      return { originalsRetained: true, ...Object.fromEntries(fields.map(f => [f, full[f]])) };
    });
    verifyNow = rows.length;
    verificationId = 'SIG-' + sha(req.signatureRef + '|' + paramHash);
  }
  return { valid, bad, errors, errorCount: errors.length, recordsValid, dup,
    queued: valid && queued ? 1 : 0, action, rows, rowCount: rows.length,
    partialVerification: action === 'verify' && recKeys.length > 0 && recKeys.length < specs.length,
    verifyNow, verificationId, proposalOnly, paramHash, originalsRetained: true,
    dispatchUnlocked: 0, registeredBySignature: 0, signatureDone: false, verified: false,
    signed: false, dispatched: 0, closed: false, nextBatchUnlocked: 0, ackProduced: false,
    deleted: false, executable: false };
}
export function scenes() {
  const specs = signatureSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, signatureRef: 'SIGREF-1', reason: 'pre-registration-signature-check',
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-SIG-1', records: signedRecords() };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, errors: r.errors, errorCount: r.errorCount,
    recordsValid: r.recordsValid, dup: r.dup, queued: r.queued, rowCount: r.rowCount, rows: r.rows,
    partialVerification: r.partialVerification, verifyNow: r.verifyNow, verificationId: r.verificationId,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationSignatureGate({ ...base, action: 'verify' });
  const mut = fn => { const rs = signedRecords(); fn(rs); return rs; };
  const hmac = signedRecords().map(r => ({ ...r, algorithm: 'hmac-sha256-v1',
    signedDigest: simulatedDigest(specs.find(s => s.nodeKey === r.nodeKey),
      { algorithm: 'hmac-sha256-v1', nonceRef: r.nonceRef }) }));
  const v2 = signedRecords().map(r => ({ ...r, keyVersion: 2,
    signedDigest: simulatedDigest(specs.find(s => s.nodeKey === r.nodeKey),
      { keyVersion: 2, nonceRef: r.nonceRef }) }));
  return [
    S('verify-all-valid', first),
    S('verify-hmac-algorithm', registrationSignatureGate({ ...base, action: 'verify', records: hmac })),
    S('verify-key-version-2', registrationSignatureGate({ ...base, action: 'verify', records: v2 })),
    S('verify-frontier', registrationSignatureGate({ ...base, action: 'verify', records: signedRecords(frontier) })),
    S('verify-partial-three', registrationSignatureGate({ ...base, action: 'verify', records: signedRecords().slice(0, 3) })),
    S('error-count-pinned', registrationSignatureGate({ ...base, action: 'verify', presentedErrorCount: 0 })),
    S('proposal-only', registrationSignatureGate({ ...base, action: 'verify', proposalOnly: true,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('summary-james', registrationSignatureGate({ purpose: 'sim', seat: 'james', signatureRef: 'SIGREF-1', action: 'summary' })),
    S('summary-commander', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1', action: 'summary' })),
    S('field-subset', registrationSignatureGate({ ...base, action: 'verify',
      records: signedRecords().slice(0, 2), fields: ['slipNo', 'verdict'] })),
    S('repeat-idempotent', registrationSignatureGate({ ...base, action: 'verify',
      seenSignatureRef: { ref: 'SIGREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationSignatureGate({ ...base, action: 'verify', night: true })),
    S('offline-queue', registrationSignatureGate({ ...base, action: 'verify', offline: true })),
    S('digest-tampered', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].signedDigest = '0'.repeat(32)) })),
    S('digest-swapped-between-slips', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => { const t = rs[0].signedDigest; rs[0].signedDigest = rs[1].signedDigest; rs[1].signedDigest = t; }) })),
    S('signer-mismatch', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].signer = 'liudi-s1') })),
    S('algorithm-none-downgrade', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].algorithm = 'none') })),
    S('algorithm-weak', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].algorithm = 'md5-v0') })),
    S('keyref-mismatch', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].keyRef = 'other-key-ref') })),
    S('key-version-future', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].keyVersion = 3) })),
    S('key-version-zero', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].keyVersion = 0) })),
    S('nonce-reuse', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[1].nonceRef = rs[0].nonceRef) })),
    S('nonce-missing', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => delete rs[0].nonceRef) })),
    S('digest-format-invalid', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].signedDigest = 'ZZZ') })),
    S('record-field-missing', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => delete rs[0].signer) })),
    S('record-unknown-field', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].letterRef = 'REG-x') })),
    S('key-material-field', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].keyMaterial = 'x') })),
    S('slipno-drift', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].slipNo = 'S3-ORD-999') })),
    S('duplicate-node', registrationSignatureGate({ ...base, action: 'verify',
      records: [...signedRecords().slice(0, 2), signedRecords()[0]] })),
    S('unknown-slip', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => rs[0].nodeKey = 'nope') })),
    S('multi-error-aggregated', registrationSignatureGate({ ...base, action: 'verify',
      records: mut(rs => { rs[0].algorithm = 'none'; rs[1].signer = 'liudi-s1'; delete rs[2].nonceRef; }) })),
    S('error-count-drift', registrationSignatureGate({ ...base, action: 'verify', presentedErrorCount: 5 })),
    S('mutate-record-blocked', registrationSignatureGate({ ...base, action: 'verify', mutateRecord: true })),
    S('registrar-true-verify-no-approval', registrationSignatureGate({ ...base, action: 'verify',
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationSignatureGate({ ...base, action: 'verify', approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationSignatureGate({ ...base, action: 'verify', approvalConditional: true })),
    S('approval-rejected-blocked', registrationSignatureGate({ ...base, action: 'verify', approval: 'reject' })),
    S('approval-letter-reuse', registrationSignatureGate({ ...base, action: 'verify', approvalLetterRef: 'SIGREF-1' })),
    S('approval-letter-missing', registrationSignatureGate({ ...base, action: 'verify', approvalLetterRef: undefined })),
    S('reason-missing', registrationSignatureGate({ ...base, action: 'verify', reason: undefined })),
    S('james-detail-blocked', registrationSignatureGate({ ...base, seat: 'james', action: 'verify' })),
    S('public-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'public', signatureRef: 'SIGREF-1', action: 'summary' })),
    S('unknown-seat-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'nobody', signatureRef: 'SIGREF-1', action: 'summary' })),
    S('purpose-missing', registrationSignatureGate({ seat: REGISTRAR, signatureRef: 'SIGREF-1', action: 'summary' })),
    S('signature-ref-missing', registrationSignatureGate({ purpose: 'sim', seat: REGISTRAR, action: 'summary' })),
    S('action-invalid', registrationSignatureGate({ ...base, action: 'sign-now' })),
    S('records-missing', registrationSignatureGate({ ...base, action: 'verify', records: [] })),
    S('records-over-limit', registrationSignatureGate({ ...base, action: 'verify',
      records: [...signedRecords(), signedRecords()[0]] })),
    S('summary-with-records', registrationSignatureGate({ purpose: 'sim', seat: 'commander',
      signatureRef: 'SIGREF-1', action: 'summary', records: signedRecords().slice(0, 1) })),
    S('rate-11', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1',
      action: 'summary', ratePerMinute: 11 })),
    S('antidup-field-blocked', registrationSignatureGate({ ...base, action: 'verify',
      records: signedRecords().slice(0, 2), fields: ['slipNo', 'antiDupCode'] })),
    S('evidence-field-blocked', registrationSignatureGate({ ...base, action: 'verify',
      records: signedRecords().slice(0, 2), fields: ['evidence'] })),
    S('digest-field-blocked', registrationSignatureGate({ ...base, action: 'verify',
      records: signedRecords().slice(0, 2), fields: ['signedDigest'] })),
    S('ref-reuse-diff-params', registrationSignatureGate({ ...base, action: 'verify',
      records: signedRecords().slice(0, 2),
      seenSignatureRef: { ref: 'SIGREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1',
      action: 'summary', claimAck: true })),
    S('verified-claim-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1',
      action: 'summary', claimVerified: true })),
    S('signed-claim-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1',
      action: 'summary', claimSigned: true })),
    S('registered-claim-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1',
      action: 'summary', claimRegistered: true })),
    S('deleted-claim-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1',
      action: 'summary', claimDeleted: true })),
    S('closed-claim-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1',
      action: 'summary', claimClosed: true })),
    S('credential-key-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1',
      action: 'summary', credential: 'x' })),
    S('private-key-blocked', registrationSignatureGate({ purpose: 'sim', seat: 'commander', signatureRef: 'SIGREF-1',
      action: 'summary', privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = signatureSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-signature-verification-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, keyRef: KEY_REF,
    algorithms: ALGORITHMS, recordFields: RECORD_FIELDS, payloadFields: PAYLOAD_FIELDS,
    digestNote: '本地模拟摘要只证明规范载荷绑定与对版判定，不是真签名/HMAC，不持有不读取任何凭证值',
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, signed: 0, verified: 0, dispatched: 0, counted: 0, closed: false,
      nextBatchUnlocked: 0, threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false,
      inLake: false, supplied: false, charging: false, price: null },
    boundary: { registered: false, signed: false, verified: false, dispatched: false, accepted: false,
      closed: false, cardShown: false, deleted: false, executed: false, ruling: null,
      pending_unique_total: null },
    judgment: 'dispatch-registration-signature-verification-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.validationFingerprint)) bad.push('signature-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const allV = sc['verify-all-valid'];
  if (!allV.valid || allV.verifyNow !== 14 || allV.errorCount !== 0 || !allV.recordsValid) bad.push('verify-all14');
  if (allV.closed !== false || allV.dispatched !== 0 || allV.dispatchUnlocked !== 0) bad.push('verify-not-closed-not-unlocked');
  if (allV.partialVerification !== false || sc['verify-partial-three'].partialVerification !== true) bad.push('partial-marked');
  if (allV.rows.some(r => r.verdict !== 'valid' || r.signer !== REGISTRAR || r.originalsRetained !== true)) bad.push('rows-valid');
  if (Object.keys(allV.rows[0]).length !== 8 || 'antiDupCode' in allV.rows[0] || 'signedDigest' in allV.rows[0]) bad.push('whitelist-7-plus-meta');
  if (!allV.verificationId || !allV.verificationId.startsWith('SIG-')) bad.push('verification-id-derived');
  if (sc['verify-frontier'].verifyNow !== 2) bad.push('frontier-2');
  if (!sc['verify-hmac-algorithm'].recordsValid || !sc['verify-key-version-2'].recordsValid) bad.push('alg-version-variants-valid');
  const multi = sc['multi-error-aggregated'];
  if (multi.recordsValid || multi.errorCount < 3) bad.push('multi-error-aggregated');
  if (!sc['digest-swapped-between-slips'].errors.some(e => e.startsWith('digest-tamper-or-swap:'))) bad.push('swap-named');
  for (const n of ['digest-tampered','digest-swapped-between-slips','signer-mismatch','algorithm-none-downgrade',
    'algorithm-weak','keyref-mismatch','key-version-future','key-version-zero','nonce-reuse','nonce-missing',
    'digest-format-invalid','record-field-missing','record-unknown-field','key-material-field','slipno-drift',
    'duplicate-node','unknown-slip'])
    if (sc[n].recordsValid || sc[n].errorCount === 0) bad.push('should-error:' + n);
  if (!sc['proposal-only'].valid || sc['proposal-only'].verifyNow !== 0 || sc['proposal-only'].verificationId !== null) bad.push('proposal-not-verified');
  if (sc['summary-james'].valid !== true || sc['summary-james'].rowCount !== 0) bad.push('james-summary-only');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['error-count-drift','mutate-record-blocked','registrar-true-verify-no-approval',
    'self-approve-blocked','conditional-approval-blocked','approval-rejected-blocked','approval-letter-reuse',
    'approval-letter-missing','reason-missing','james-detail-blocked','public-blocked','unknown-seat-blocked',
    'purpose-missing','signature-ref-missing','action-invalid','records-missing','records-over-limit',
    'summary-with-records','rate-11','antidup-field-blocked','evidence-field-blocked','digest-field-blocked',
    'ref-reuse-diff-params','ack-claim-blocked','verified-claim-blocked','signed-claim-blocked',
    'registered-claim-blocked','deleted-claim-blocked','closed-claim-blocked','credential-key-blocked',
    'private-key-blocked','key-material-field'])
    if (sc[n].valid) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记签名校验前置包（2026-12-23，未发送）\n\n14单登记签名校验、预期782封（不与台账65混计）、签名席钉版、keyRef只记名不碰凭证值、算法白名单两套降级整拒、nonce不重用、模拟摘要绑定篡改调包逐单具名、限速${RATE_MAX}提案。真登记0、真签名0、真验签0、真派发0、完整三锁0/17、登记0/83。签名校验齐≠已验签≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--verify-signature')) { console.error('拒绝：前置包不真验签'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-signature-verification-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-signature-verification-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
