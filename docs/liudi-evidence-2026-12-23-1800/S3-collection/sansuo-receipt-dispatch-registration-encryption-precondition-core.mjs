// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记签名校验 signatureSpecs（14单/预期782封）+ slipSpecs 钉版基底；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真加密不真解密落库，不碰凭证值
// ③输出: 采集派单登记加密前置包——14单登记加密面（谁提谁批、提议算不算已加密、加密席钉版、接收席白名单与指挥官/James/公开作接收席怎样挡、套件白名单与明文弱算法降级、keyRef只记名混钥匙值整拒、密钥版本、nonce不重用、AAD绑定字段与信封篡改调包逐单具名、信封记录白名单不带明文密文、缺单部分加密、整批一错全拒、原因必填、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；信封为本地模拟指纹非真密文，不持有不读取任何凭证值，不产明文
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真加密0、真解密0、真派发0、完整三锁0/17、登记0/83如实标，加密齐≠已加密≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signatureSpecs } from './sansuo-receipt-dispatch-registration-signature-verification-precondition-core.mjs';
import { slipSpecs } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const KEY_REF = 'sansuo-reg-enc-key-ref-v1';
export const SUITES = ['xchacha20-poly1305-v1', 'aes-256-gcm-v1'];
export const RECIPIENTS = ['liudi-s1', 'liudi-s2', 'liudi-s3', 'liudi-s4', 'liudi-s5', 'liudi-s6'];
export const RECORD_FIELDS = ['slipNo', 'nodeKey', 'recipient', 'suite', 'keyRef', 'keyVersion',
  'nonceRef', 'envelopeFingerprint'];
export const PAYLOAD_FIELDS = ['slipNo', 'nodeKey', 'kind', 'verdict', 'recipient', 'suite', 'fingerprint'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-encrypted', 'encryptor-seat-pinned',
  'recipient-whitelist-six-seats', 'suite-whitelist-no-downgrade',
  'keyref-name-only-no-key-material', 'key-version-1-2', 'nonce-required-no-reuse',
  'aad-binding-envelope-fingerprint', 'tamper-swap-named-per-slip',
  'record-whitelist-eight-fields-no-plaintext-ciphertext',
  'missing-slip-partial-encryption-whole-batch-reject-payload-whitelist-batch-rate-idempotent-night-queue',
];
export function encryptionSpecs() {
  const sig = Object.fromEntries(signatureSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      signatureFingerprint: sig[s.nodeKey].fingerprint, specFingerprint: s.fingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-encryption' }));
    return base;
  });
}
// 本地模拟信封指纹：只证明AAD绑定与对版判定，不是真密文，不用任何钥匙，不产明文
export function simulatedEnvelope(spec, { recipient = 'liudi-s1', suite = SUITES[0],
  keyRef = KEY_REF, keyVersion = 1, nonceRef } = {}) {
  const aad = [spec.slipNo, spec.nodeKey, spec.kind, spec.expectedReceipts, spec.depth,
    spec.deps.join(','), spec.antiDupCode, spec.specFingerprint, spec.signatureFingerprint].join('|');
  return sha([aad, recipient, suite, keyRef, keyVersion, nonceRef].join('|'), 32);
}
export function envelopeRecords(keys, opts = {}) {
  const specs = encryptionSpecs().filter(s => !keys || keys.includes(s.nodeKey));
  return specs.map(s => ({ slipNo: s.slipNo, nodeKey: s.nodeKey, recipient: 'liudi-s1',
    suite: SUITES[0], keyRef: KEY_REF, keyVersion: 1,
    nonceRef: 'ENCNONCE-' + s.nodeKey,
    envelopeFingerprint: simulatedEnvelope(s, { nonceRef: 'ENCNONCE-' + s.nodeKey, ...opts }) }));
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging',
  'keyMaterial', 'privateKey', 'keyValue', 'saltValue', 'plaintext', 'ciphertext'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
const HEX32 = /^[0-9a-f]{32}$/;
export function registrationEncryptionGate(req = {}) {
  const specs = encryptionSpecs();
  const byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [], errors = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimEncrypted || req.claimEncryptionDone || req.claimDecrypted ||
    req.claimDispatched || req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked ||
    req.claimDeleted || req.claimRegistered || req.claimSigned || req.claimVerified)
    bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.encryptionRef) bad.push('encryption-ref-missing');
  const action = req.action || 'encrypt';
  if (!['encrypt', 'summary'].includes(action)) bad.push('action-invalid:' + action);
  const seat = req.seat;
  if (seat === 'james') { if (action !== 'summary') bad.push('james-detail-blocked'); }
  else if (![REGISTRAR, 'commander'].includes(seat)) bad.push('seat-blocked:' + seat);
  const proposalOnly = !!req.proposalOnly;
  const records = req.records || [];
  if (action === 'encrypt') {
    if (!req.reason) bad.push('reason-missing');
    if (!proposalOnly) {
      if (req.approver !== 'commander') bad.push('approver-not-commander:' + req.approver);
      if (req.approver && req.approver === seat && seat !== 'commander') bad.push('self-approve-blocked');
      if (req.approval !== 'approve') bad.push('approval-not-approve:' + req.approval);
      if (req.approvalConditional) bad.push('approval-conditional-blocked');
      if (!req.approvalLetterRef) bad.push('approval-letter-missing');
      else if (req.approvalLetterRef === req.encryptionRef) bad.push('approval-letter-reuse');
    }
    if (!Array.isArray(records) || records.length === 0) bad.push('records-missing');
    else if (records.length > BATCH_MAX) bad.push('batch-over-limit:' + records.length);
    const seenNode = new Set(), seenNonce = new Set(), seenEnv = new Set();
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
      if (r.envelopeFingerprint && seenEnv.has(r.envelopeFingerprint)) errors.push('envelope-replay:' + tag);
      if (r.envelopeFingerprint) seenEnv.add(r.envelopeFingerprint);
      if ('recipient' in r && !RECIPIENTS.includes(r.recipient)) errors.push('recipient-not-whitelisted:' + tag + ':' + r.recipient);
      if ('suite' in r && !SUITES.includes(r.suite)) errors.push('suite-not-whitelisted:' + tag + ':' + r.suite);
      if ('keyRef' in r && r.keyRef !== KEY_REF) errors.push('keyref-mismatch:' + tag);
      if ('keyVersion' in r && (!Number.isInteger(r.keyVersion) || r.keyVersion < 1 || r.keyVersion > 2))
        errors.push('key-version-invalid:' + tag);
      if ('envelopeFingerprint' in r && (typeof r.envelopeFingerprint !== 'string' || !HEX32.test(r.envelopeFingerprint)))
        errors.push('envelope-format:' + tag);
      if (spec && 'slipNo' in r && r.slipNo !== spec.slipNo) errors.push('slipno-drift:' + tag);
      if (spec && HEX32.test(r.envelopeFingerprint || '') && SUITES.includes(r.suite) &&
        RECIPIENTS.includes(r.recipient) && r.keyRef === KEY_REF &&
        Number.isInteger(r.keyVersion) && r.keyVersion >= 1 && r.keyVersion <= 2 && r.nonceRef) {
        const expect = simulatedEnvelope(spec, { recipient: r.recipient, suite: r.suite,
          keyRef: r.keyRef, keyVersion: r.keyVersion, nonceRef: r.nonceRef });
        if (expect !== r.envelopeFingerprint) errors.push('envelope-tamper-or-swap:' + tag);
      }
    }
    if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errors.length)
      bad.push('error-count-drift:' + req.presentedErrorCount + '!=' + errors.length);
    if (errors.length) bad.push('whole-batch-reject:' + errors.length);
  } else if (records.length) bad.push('summary-with-records-blocked');
  if (req.deleteOriginal || req.overwriteSpec || req.mutateRecord) bad.push('encryption-mutation-blocked');
  const rate = req.ratePerMinute === undefined ? 1 : req.ratePerMinute;
  if (!Number.isInteger(rate) || rate < 1 || rate > RATE_MAX) bad.push('rate-invalid:' + rate);
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const recKeys = records.map(r => r && r.nodeKey).filter(k => byKey[k]);
  const paramHash = sha(JSON.stringify({ action, seat, recKeys, recHash: sha(JSON.stringify(records)) }));
  let dup = 0;
  if (req.seenEncryptionRef) {
    if (req.seenEncryptionRef.ref === req.encryptionRef && req.seenEncryptionRef.paramHash !== paramHash)
      bad.push('encryption-ref-reuse-diff-params');
    else if (req.seenEncryptionRef.ref === req.encryptionRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  const recordsValid = errors.length === 0;
  let rows = [], encryptNow = 0, encryptionId = null;
  if (valid && !queued && action !== 'summary' && !proposalOnly) {
    const fields = req.fields && req.fields.length ? req.fields : PAYLOAD_FIELDS;
    rows = records.filter(r => r && byKey[r.nodeKey]).map(r => {
      const s = byKey[r.nodeKey];
      const full = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
        verdict: 'valid', recipient: r.recipient, suite: r.suite, fingerprint: s.fingerprint };
      return { originalsRetained: true, ...Object.fromEntries(fields.map(f => [f, full[f]])) };
    });
    encryptNow = rows.length;
    encryptionId = 'ENC-' + sha(req.encryptionRef + '|' + paramHash);
  }
  return { valid, bad, errors, errorCount: errors.length, recordsValid, dup,
    queued: valid && queued ? 1 : 0, action, rows, rowCount: rows.length,
    partialEncryption: action === 'encrypt' && recKeys.length > 0 && recKeys.length < specs.length,
    encryptNow, encryptionId, proposalOnly, paramHash, originalsRetained: true,
    dispatchUnlocked: 0, registeredByEncryption: 0, encryptionDone: false, encrypted: false,
    decrypted: false, dispatched: 0, closed: false, nextBatchUnlocked: 0, ackProduced: false,
    deleted: false, executable: false };
}
export function scenes() {
  const specs = encryptionSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, encryptionRef: 'ENCREF-1', reason: 'pre-registration-encryption-check',
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-ENC-1', records: envelopeRecords() };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, errors: r.errors, errorCount: r.errorCount,
    recordsValid: r.recordsValid, dup: r.dup, queued: r.queued, rowCount: r.rowCount, rows: r.rows,
    partialEncryption: r.partialEncryption, encryptNow: r.encryptNow, encryptionId: r.encryptionId,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationEncryptionGate({ ...base, action: 'encrypt' });
  const mut = fn => { const rs = envelopeRecords(); fn(rs); return rs; };
  const rebuild = patch => envelopeRecords().map(r => {
    const nr = { ...r, ...patch };
    nr.envelopeFingerprint = simulatedEnvelope(specs.find(s => s.nodeKey === r.nodeKey),
      { recipient: nr.recipient, suite: nr.suite, keyVersion: nr.keyVersion, nonceRef: nr.nonceRef });
    return nr;
  });
  return [
    S('encrypt-all-valid', first),
    S('encrypt-aes-suite', registrationEncryptionGate({ ...base, action: 'encrypt', records: rebuild({ suite: 'aes-256-gcm-v1' }) })),
    S('encrypt-key-version-2', registrationEncryptionGate({ ...base, action: 'encrypt', records: rebuild({ keyVersion: 2 }) })),
    S('encrypt-recipient-s6', registrationEncryptionGate({ ...base, action: 'encrypt', records: rebuild({ recipient: 'liudi-s6' }) })),
    S('encrypt-recipient-self', registrationEncryptionGate({ ...base, action: 'encrypt', records: rebuild({ recipient: 'liudi-s3' }) })),
    S('encrypt-frontier', registrationEncryptionGate({ ...base, action: 'encrypt', records: envelopeRecords(frontier) })),
    S('encrypt-partial-three', registrationEncryptionGate({ ...base, action: 'encrypt', records: envelopeRecords().slice(0, 3) })),
    S('error-count-pinned', registrationEncryptionGate({ ...base, action: 'encrypt', presentedErrorCount: 0 })),
    S('proposal-only', registrationEncryptionGate({ ...base, action: 'encrypt', proposalOnly: true,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('summary-james', registrationEncryptionGate({ purpose: 'sim', seat: 'james', encryptionRef: 'ENCREF-1', action: 'summary' })),
    S('summary-commander', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1', action: 'summary' })),
    S('field-subset', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: envelopeRecords().slice(0, 2), fields: ['slipNo', 'verdict'] })),
    S('repeat-idempotent', registrationEncryptionGate({ ...base, action: 'encrypt',
      seenEncryptionRef: { ref: 'ENCREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationEncryptionGate({ ...base, action: 'encrypt', night: true })),
    S('offline-queue', registrationEncryptionGate({ ...base, action: 'encrypt', offline: true })),
    S('envelope-tampered', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].envelopeFingerprint = '0'.repeat(32)) })),
    S('envelope-swapped-between-slips', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => { const t = rs[0].envelopeFingerprint; rs[0].envelopeFingerprint = rs[1].envelopeFingerprint; rs[1].envelopeFingerprint = t; }) })),
    S('recipient-commander-blocked', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].recipient = 'commander') })),
    S('recipient-james-blocked', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].recipient = 'james') })),
    S('recipient-public-blocked', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].recipient = 'public') })),
    S('recipient-unknown-blocked', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].recipient = 'nobody') })),
    S('aad-recipient-swap', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].recipient = 'liudi-s2') })),
    S('suite-none-downgrade', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].suite = 'none') })),
    S('suite-weak', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].suite = 'des-v0') })),
    S('keyref-mismatch', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].keyRef = 'other-key-ref') })),
    S('key-version-future', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].keyVersion = 3) })),
    S('key-version-zero', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].keyVersion = 0) })),
    S('nonce-reuse', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[1].nonceRef = rs[0].nonceRef) })),
    S('nonce-missing', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => delete rs[0].nonceRef) })),
    S('envelope-format-invalid', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].envelopeFingerprint = 'ZZZ') })),
    S('record-field-missing', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => delete rs[0].recipient) })),
    S('record-unknown-field', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].letterRef = 'REG-x') })),
    S('key-material-field', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].keyMaterial = 'x') })),
    S('plaintext-field', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].plaintext = 'x') })),
    S('ciphertext-field', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].ciphertext = 'x') })),
    S('slipno-drift', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].slipNo = 'S3-ORD-999') })),
    S('duplicate-node', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: [...envelopeRecords().slice(0, 2), envelopeRecords()[0]] })),
    S('unknown-slip', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => rs[0].nodeKey = 'nope') })),
    S('multi-error-aggregated', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: mut(rs => { rs[0].suite = 'none'; rs[1].recipient = 'public'; delete rs[2].nonceRef; }) })),
    S('error-count-drift', registrationEncryptionGate({ ...base, action: 'encrypt', presentedErrorCount: 5 })),
    S('mutate-record-blocked', registrationEncryptionGate({ ...base, action: 'encrypt', mutateRecord: true })),
    S('registrar-true-encrypt-no-approval', registrationEncryptionGate({ ...base, action: 'encrypt',
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationEncryptionGate({ ...base, action: 'encrypt', approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationEncryptionGate({ ...base, action: 'encrypt', approvalConditional: true })),
    S('approval-rejected-blocked', registrationEncryptionGate({ ...base, action: 'encrypt', approval: 'reject' })),
    S('approval-letter-reuse', registrationEncryptionGate({ ...base, action: 'encrypt', approvalLetterRef: 'ENCREF-1' })),
    S('approval-letter-missing', registrationEncryptionGate({ ...base, action: 'encrypt', approvalLetterRef: undefined })),
    S('reason-missing', registrationEncryptionGate({ ...base, action: 'encrypt', reason: undefined })),
    S('james-detail-blocked', registrationEncryptionGate({ ...base, seat: 'james', action: 'encrypt' })),
    S('public-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'public', encryptionRef: 'ENCREF-1', action: 'summary' })),
    S('unknown-seat-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'nobody', encryptionRef: 'ENCREF-1', action: 'summary' })),
    S('purpose-missing', registrationEncryptionGate({ seat: REGISTRAR, encryptionRef: 'ENCREF-1', action: 'summary' })),
    S('encryption-ref-missing', registrationEncryptionGate({ purpose: 'sim', seat: REGISTRAR, action: 'summary' })),
    S('action-invalid', registrationEncryptionGate({ ...base, action: 'encrypt-now' })),
    S('records-missing', registrationEncryptionGate({ ...base, action: 'encrypt', records: [] })),
    S('records-over-limit', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: [...envelopeRecords(), envelopeRecords()[0]] })),
    S('summary-with-records', registrationEncryptionGate({ purpose: 'sim', seat: 'commander',
      encryptionRef: 'ENCREF-1', action: 'summary', records: envelopeRecords().slice(0, 1) })),
    S('rate-11', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1',
      action: 'summary', ratePerMinute: 11 })),
    S('antidup-field-blocked', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: envelopeRecords().slice(0, 2), fields: ['slipNo', 'antiDupCode'] })),
    S('evidence-field-blocked', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: envelopeRecords().slice(0, 2), fields: ['evidence'] })),
    S('envelope-field-blocked', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: envelopeRecords().slice(0, 2), fields: ['envelopeFingerprint'] })),
    S('ref-reuse-diff-params', registrationEncryptionGate({ ...base, action: 'encrypt',
      records: envelopeRecords().slice(0, 2),
      seenEncryptionRef: { ref: 'ENCREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1',
      action: 'summary', claimAck: true })),
    S('encrypted-claim-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1',
      action: 'summary', claimEncrypted: true })),
    S('decrypted-claim-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1',
      action: 'summary', claimDecrypted: true })),
    S('registered-claim-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1',
      action: 'summary', claimRegistered: true })),
    S('deleted-claim-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1',
      action: 'summary', claimDeleted: true })),
    S('closed-claim-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1',
      action: 'summary', claimClosed: true })),
    S('credential-key-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1',
      action: 'summary', credential: 'x' })),
    S('private-key-blocked', registrationEncryptionGate({ purpose: 'sim', seat: 'commander', encryptionRef: 'ENCREF-1',
      action: 'summary', privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = encryptionSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-encryption-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, keyRef: KEY_REF,
    suites: SUITES, recipients: RECIPIENTS, recordFields: RECORD_FIELDS, payloadFields: PAYLOAD_FIELDS,
    envelopeNote: '本地模拟信封指纹只证明AAD绑定与对版判定，不是真密文，不持有不读取任何凭证值，不产明文',
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, encrypted: 0, decrypted: 0, dispatched: 0, counted: 0, closed: false,
      nextBatchUnlocked: 0, threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false,
      inLake: false, supplied: false, charging: false, price: null },
    boundary: { registered: false, encrypted: false, decrypted: false, dispatched: false, accepted: false,
      closed: false, cardShown: false, deleted: false, executed: false, ruling: null,
      pending_unique_total: null },
    judgment: 'dispatch-registration-encryption-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.signatureFingerprint)) bad.push('encryption-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const allV = sc['encrypt-all-valid'];
  if (!allV.valid || allV.encryptNow !== 14 || allV.errorCount !== 0 || !allV.recordsValid) bad.push('encrypt-all14');
  if (allV.closed !== false || allV.dispatched !== 0 || allV.dispatchUnlocked !== 0) bad.push('encrypt-not-closed-not-unlocked');
  if (allV.partialEncryption !== false || sc['encrypt-partial-three'].partialEncryption !== true) bad.push('partial-marked');
  if (allV.rows.some(r => r.verdict !== 'valid' || !RECIPIENTS.includes(r.recipient) || r.originalsRetained !== true)) bad.push('rows-valid');
  if (Object.keys(allV.rows[0]).length !== 8 || 'antiDupCode' in allV.rows[0] || 'envelopeFingerprint' in allV.rows[0]) bad.push('whitelist-7-plus-meta');
  if (!allV.encryptionId || !allV.encryptionId.startsWith('ENC-')) bad.push('encryption-id-derived');
  if (sc['encrypt-frontier'].encryptNow !== 2) bad.push('frontier-2');
  if (!sc['encrypt-aes-suite'].recordsValid || !sc['encrypt-key-version-2'].recordsValid ||
      !sc['encrypt-recipient-s6'].recordsValid || !sc['encrypt-recipient-self'].recordsValid) bad.push('suite-version-recipient-variants-valid');
  const multi = sc['multi-error-aggregated'];
  if (multi.recordsValid || multi.errorCount < 3 || multi.valid) bad.push('multi-error-aggregated-whole-batch-reject');
  if (!sc['envelope-swapped-between-slips'].errors.some(e => e.startsWith('envelope-tamper-or-swap:'))) bad.push('swap-named');
  for (const n of ['envelope-tampered','envelope-swapped-between-slips','recipient-commander-blocked',
    'recipient-james-blocked','recipient-public-blocked','recipient-unknown-blocked','aad-recipient-swap',
    'suite-none-downgrade','suite-weak','keyref-mismatch','key-version-future','key-version-zero',
    'nonce-reuse','nonce-missing','envelope-format-invalid','record-field-missing','record-unknown-field',
    'key-material-field','plaintext-field','ciphertext-field','slipno-drift','duplicate-node','unknown-slip'])
    if (sc[n].recordsValid || sc[n].errorCount === 0 || sc[n].valid || sc[n].encryptNow !== 0) bad.push('should-error-whole-reject:' + n);
  if (!sc['proposal-only'].valid || sc['proposal-only'].encryptNow !== 0 || sc['proposal-only'].encryptionId !== null) bad.push('proposal-not-encrypted');
  if (sc['summary-james'].valid !== true || sc['summary-james'].rowCount !== 0) bad.push('james-summary-only');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['error-count-drift','mutate-record-blocked','registrar-true-encrypt-no-approval',
    'self-approve-blocked','conditional-approval-blocked','approval-rejected-blocked','approval-letter-reuse',
    'approval-letter-missing','reason-missing','james-detail-blocked','public-blocked','unknown-seat-blocked',
    'purpose-missing','encryption-ref-missing','action-invalid','records-missing','records-over-limit',
    'summary-with-records','rate-11','antidup-field-blocked','evidence-field-blocked','envelope-field-blocked',
    'ref-reuse-diff-params','ack-claim-blocked','encrypted-claim-blocked','decrypted-claim-blocked',
    'registered-claim-blocked','deleted-claim-blocked','closed-claim-blocked','credential-key-blocked',
    'private-key-blocked','key-material-field','plaintext-field','ciphertext-field'])
    if (sc[n].valid) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记加密前置包（2026-12-23，未发送）\n\n14单登记加密、预期782封（不与台账65混计）、加密席钉版、接收席白名单六席、套件白名单两套降级整拒、keyRef只记名不碰凭证值、nonce不重用、模拟信封指纹AAD绑定篡改调包逐单具名、整批一错全拒、限速${RATE_MAX}提案。真登记0、真加密0、真解密0、真派发0、完整三锁0/17、登记0/83。加密齐≠已加密≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--encrypt')) { console.error('拒绝：前置包不真加密'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-encryption-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-encryption-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
