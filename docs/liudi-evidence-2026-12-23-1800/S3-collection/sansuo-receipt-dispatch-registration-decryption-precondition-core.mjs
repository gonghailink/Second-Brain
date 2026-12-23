// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记加密 encryptionSpecs/simulatedEnvelope（14单/预期782封）+ slipSpecs 钉版基底；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真解密不真落明文，不碰凭证值
// ③输出: 采集派单登记解密前置包——14单登记解密面（谁提谁批、提议算不算已解密、解密席钉版只认信封接收席本人、指挥官只批不解/James只汇总/公开挡、套件降级、keyRef只记名混钥匙值整拒、密钥版本与旧版宽限、AAD绑定信封篡改调包逐单具名、错误统一不区分标签/填充防解密预言机、明文不出包只回指纹、用途白名单、信封重放/重复解密、缺单部分解密、整批一错全拒、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；信封为本地模拟指纹非真密文，不持有不读取任何凭证值，不产明文
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真加密0、真解密0、真派发0、完整三锁0/17、登记0/83如实标，解密齐≠已解密≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encryptionSpecs, simulatedEnvelope, envelopeRecords, SUITES, RECIPIENTS, KEY_REF } from './sansuo-receipt-dispatch-registration-encryption-precondition-core.mjs';
import { slipSpecs } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export { SUITES, RECIPIENTS, KEY_REF };
export const PURPOSES = ['audit-readback', 'seat-handover', 'commander-order'];
export const RECORD_FIELDS = ['slipNo', 'nodeKey', 'recipient', 'suite', 'keyRef', 'keyVersion',
  'nonceRef', 'envelopeFingerprint'];
export const PAYLOAD_FIELDS = ['slipNo', 'nodeKey', 'kind', 'verdict', 'recipient', 'suite', 'fingerprint'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-decrypted', 'decryptor-seat-is-recipient-only',
  'commander-approves-not-decrypts-james-summary', 'suite-whitelist-no-downgrade',
  'keyref-name-only-no-key-material', 'key-version-1-2-old-version-grace',
  'aad-binding-envelope-recompute', 'tamper-swap-named-per-slip',
  'uniform-error-no-decryption-oracle', 'plaintext-never-leaves-fingerprint-only',
  'purpose-whitelist-replay-partial-whole-batch-reject-payload-whitelist-batch-rate-idempotent-night-queue',
];
export function decryptionSpecs() {
  const enc = Object.fromEntries(encryptionSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      encryptionFingerprint: enc[s.nodeKey].fingerprint, specFingerprint: s.fingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-decryption' }));
    return base;
  });
}
// 呈递信封：复用上游模拟信封（接收席liudi-s1），解密面只重算对版，不真解密、不产明文
export function presentedEnvelopes(keys, opts = {}) {
  const recs = envelopeRecords(keys, opts);
  return opts.recipient ? recs.map(r => ({ ...r, recipient: opts.recipient })) : recs;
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
export function registrationDecryptionGate(req = {}) {
  const specs = decryptionSpecs();
  const encSpecs = Object.fromEntries(encryptionSpecs().map(s => [s.nodeKey, s]));
  const byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [], errors = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimEncrypted || req.claimDecrypted || req.claimDecryptionDone ||
    req.claimDispatched || req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked ||
    req.claimDeleted || req.claimRegistered || req.claimSigned || req.claimVerified)
    bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.decryptionRef) bad.push('decryption-ref-missing');
  const action = req.action || 'decrypt';
  if (!['decrypt', 'summary'].includes(action)) bad.push('action-invalid:' + action);
  const seat = req.seat;
  const proposalOnly = !!req.proposalOnly;
  if (seat === 'james') { if (action !== 'summary') bad.push('james-detail-blocked'); }
  else if (action === 'summary') { if (![REGISTRAR, 'commander', ...RECIPIENTS].includes(seat)) bad.push('seat-blocked:' + seat); }
  else if (proposalOnly) { if (seat !== REGISTRAR) bad.push('proposer-not-registrar:' + seat); }
  else if (!RECIPIENTS.includes(seat)) bad.push('decryptor-not-recipient-seat:' + seat);
  // 错误统一：区分标签失败/填充失败即解密预言机，整拒
  if (req.errorDetailMode && req.errorDetailMode !== 'uniform') bad.push('oracle-error-detail-blocked:' + req.errorDetailMode);
  if (req.oracleProbe) bad.push('oracle-probe-blocked');
  // 明文不出包：只回指纹
  if (req.outputMode && req.outputMode !== 'fingerprint-only') bad.push('plaintext-output-blocked:' + req.outputMode);
  const records = req.records || [];
  if (action === 'decrypt') {
    if (!req.reason) bad.push('reason-missing');
    else if (!PURPOSES.includes(req.reason)) bad.push('purpose-not-whitelisted:' + req.reason);
    if (!proposalOnly) {
      if (req.approver !== 'commander') bad.push('approver-not-commander:' + req.approver);
      if (req.approver && req.approver === seat) bad.push('self-approve-blocked');
      if (req.approval !== 'approve') bad.push('approval-not-approve:' + req.approval);
      if (req.approvalConditional) bad.push('approval-conditional-blocked');
      if (!req.approvalLetterRef) bad.push('approval-letter-missing');
      else if (req.approvalLetterRef === req.decryptionRef) bad.push('approval-letter-reuse');
    }
    if (!Array.isArray(records) || records.length === 0) bad.push('records-missing');
    else if (records.length > BATCH_MAX) bad.push('batch-over-limit:' + records.length);
    const seenNode = new Set(), seenEnv = new Set();
    for (const r of records) {
      const tag = (r && r.nodeKey) || '?';
      if (!r || typeof r !== 'object' || Array.isArray(r)) { errors.push('record-not-object:' + tag); continue; }
      for (const k of Object.keys(r)) if (!RECORD_FIELDS.includes(k)) errors.push('unknown-field:' + tag + ':' + k);
      for (const f of RECORD_FIELDS) if (!(f in r)) errors.push('field-missing:' + tag + ':' + f);
      const spec = byKey[r.nodeKey];
      if (r.nodeKey && !spec) errors.push('unknown-slip:' + r.nodeKey);
      if (r.nodeKey && seenNode.has(r.nodeKey)) errors.push('duplicate-decrypt:' + r.nodeKey);
      if (r.nodeKey) seenNode.add(r.nodeKey);
      if (r.envelopeFingerprint && seenEnv.has(r.envelopeFingerprint)) errors.push('envelope-replay:' + tag);
      if (r.envelopeFingerprint) seenEnv.add(r.envelopeFingerprint);
      if ('recipient' in r && !RECIPIENTS.includes(r.recipient)) errors.push('recipient-not-whitelisted:' + tag + ':' + r.recipient);
      // 解密席只认信封接收席本人：跨席解密逐单具名挡
      if (!proposalOnly && RECIPIENTS.includes(seat) && 'recipient' in r && r.recipient !== seat)
        errors.push('cross-seat-decrypt:' + tag + ':' + r.recipient + '!=' + seat);
      if ('suite' in r && !SUITES.includes(r.suite)) errors.push('suite-not-whitelisted:' + tag + ':' + r.suite);
      if ('keyRef' in r && r.keyRef !== KEY_REF) errors.push('keyref-mismatch:' + tag);
      if ('keyVersion' in r && (!Number.isInteger(r.keyVersion) || r.keyVersion < 1 || r.keyVersion > 2))
        errors.push('key-version-invalid:' + tag);
      if ('envelopeFingerprint' in r && (typeof r.envelopeFingerprint !== 'string' || !HEX32.test(r.envelopeFingerprint)))
        errors.push('envelope-format:' + tag);
      if (spec && 'slipNo' in r && r.slipNo !== spec.slipNo) errors.push('slipno-drift:' + tag);
      const enc = encSpecs[r.nodeKey];
      if (enc && HEX32.test(r.envelopeFingerprint || '') && SUITES.includes(r.suite) &&
        RECIPIENTS.includes(r.recipient) && r.keyRef === KEY_REF &&
        Number.isInteger(r.keyVersion) && r.keyVersion >= 1 && r.keyVersion <= 2 && r.nonceRef) {
        const expect = simulatedEnvelope(enc, { recipient: r.recipient, suite: r.suite,
          keyRef: r.keyRef, keyVersion: r.keyVersion, nonceRef: r.nonceRef });
        // 统一错误：篡改/调包/AAD不对版同名，不区分失败原因防预言机
        if (expect !== r.envelopeFingerprint) errors.push('decrypt-failed-uniform:' + tag);
      }
    }
    if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errors.length)
      bad.push('error-count-drift:' + req.presentedErrorCount + '!=' + errors.length);
    if (errors.length) bad.push('whole-batch-reject:' + errors.length);
  } else if (records.length) bad.push('summary-with-records-blocked');
  if (req.deleteOriginal || req.overwriteSpec || req.mutateRecord || req.persistPlaintext) bad.push('decryption-mutation-blocked');
  const rate = req.ratePerMinute === undefined ? 1 : req.ratePerMinute;
  if (!Number.isInteger(rate) || rate < 1 || rate > RATE_MAX) bad.push('rate-invalid:' + rate);
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const recKeys = records.map(r => r && r.nodeKey).filter(k => byKey[k]);
  const paramHash = sha(JSON.stringify({ action, seat, recKeys, recHash: sha(JSON.stringify(records)) }));
  let dup = 0;
  if (req.seenDecryptionRef) {
    if (req.seenDecryptionRef.ref === req.decryptionRef && req.seenDecryptionRef.paramHash !== paramHash)
      bad.push('decryption-ref-reuse-diff-params');
    else if (req.seenDecryptionRef.ref === req.decryptionRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  const recordsValid = errors.length === 0;
  let rows = [], decryptNow = 0, decryptionId = null;
  if (valid && !queued && action !== 'summary' && !proposalOnly) {
    const fields = req.fields && req.fields.length ? req.fields : PAYLOAD_FIELDS;
    rows = records.filter(r => r && byKey[r.nodeKey]).map(r => {
      const s = byKey[r.nodeKey];
      const full = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
        verdict: 'valid', recipient: r.recipient, suite: r.suite, fingerprint: s.fingerprint };
      return { originalsRetained: true, ...Object.fromEntries(fields.map(f => [f, full[f]])) };
    });
    decryptNow = rows.length;
    decryptionId = 'DEC-' + sha(req.decryptionRef + '|' + paramHash);
  }
  return { valid, bad, errors, errorCount: errors.length, recordsValid, dup,
    queued: valid && queued ? 1 : 0, action, rows, rowCount: rows.length,
    partialDecryption: action === 'decrypt' && recKeys.length > 0 && recKeys.length < specs.length,
    decryptNow, decryptionId, proposalOnly, paramHash, originalsRetained: true,
    dispatchUnlocked: 0, registeredByDecryption: 0, decryptionDone: false, encrypted: false,
    decrypted: false, plaintextProduced: false, dispatched: 0, closed: false, nextBatchUnlocked: 0,
    ackProduced: false, deleted: false, executable: false };
}
export function scenes() {
  const specs = decryptionSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: 'liudi-s1', decryptionRef: 'DECREF-1', reason: 'audit-readback',
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-DEC-1', records: presentedEnvelopes() };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, errors: r.errors, errorCount: r.errorCount,
    recordsValid: r.recordsValid, dup: r.dup, queued: r.queued, rowCount: r.rowCount, rows: r.rows,
    partialDecryption: r.partialDecryption, decryptNow: r.decryptNow, decryptionId: r.decryptionId,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationDecryptionGate({ ...base, action: 'decrypt' });
  const mut = fn => { const rs = presentedEnvelopes(); fn(rs); return rs; };
  const rebuild = patch => presentedEnvelopes().map(r => {
    const nr = { ...r, ...patch };
    const enc = encryptionSpecs().find(s => s.nodeKey === r.nodeKey);
    nr.envelopeFingerprint = simulatedEnvelope(enc,
      { recipient: nr.recipient, suite: nr.suite, keyVersion: nr.keyVersion, nonceRef: nr.nonceRef });
    return nr;
  });
  return [
    S('decrypt-all-valid', first),
    S('decrypt-aes-suite', registrationDecryptionGate({ ...base, action: 'decrypt', records: rebuild({ suite: 'aes-256-gcm-v1' }) })),
    S('decrypt-key-version-2', registrationDecryptionGate({ ...base, action: 'decrypt', records: rebuild({ keyVersion: 2 }) })),
    S('decrypt-by-recipient-s6', registrationDecryptionGate({ ...base, seat: 'liudi-s6', action: 'decrypt', records: rebuild({ recipient: 'liudi-s6' }) })),
    S('decrypt-handover-purpose', registrationDecryptionGate({ ...base, action: 'decrypt', reason: 'seat-handover' })),
    S('decrypt-frontier', registrationDecryptionGate({ ...base, action: 'decrypt', records: presentedEnvelopes(frontier) })),
    S('decrypt-partial-three', registrationDecryptionGate({ ...base, action: 'decrypt', records: presentedEnvelopes().slice(0, 3) })),
    S('error-count-pinned', registrationDecryptionGate({ ...base, action: 'decrypt', presentedErrorCount: 0 })),
    S('uniform-error-mode', registrationDecryptionGate({ ...base, action: 'decrypt', errorDetailMode: 'uniform', outputMode: 'fingerprint-only' })),
    S('proposal-only', registrationDecryptionGate({ purpose: 'sim', seat: REGISTRAR, decryptionRef: 'DECREF-1',
      action: 'decrypt', reason: 'audit-readback', proposalOnly: true, records: presentedEnvelopes() })),
    S('summary-james', registrationDecryptionGate({ purpose: 'sim', seat: 'james', decryptionRef: 'DECREF-1', action: 'summary' })),
    S('summary-commander', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1', action: 'summary' })),
    S('field-subset', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: presentedEnvelopes().slice(0, 2), fields: ['slipNo', 'verdict'] })),
    S('repeat-idempotent', registrationDecryptionGate({ ...base, action: 'decrypt',
      seenDecryptionRef: { ref: 'DECREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationDecryptionGate({ ...base, action: 'decrypt', night: true })),
    S('offline-queue', registrationDecryptionGate({ ...base, action: 'decrypt', offline: true })),
    S('envelope-tampered-uniform', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].envelopeFingerprint = '0'.repeat(32)) })),
    S('envelope-swapped-between-slips', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => { const t = rs[0].envelopeFingerprint; rs[0].envelopeFingerprint = rs[1].envelopeFingerprint; rs[1].envelopeFingerprint = t; }) })),
    S('cross-seat-decrypt', registrationDecryptionGate({ ...base, seat: 'liudi-s2', action: 'decrypt' })),
    S('commander-decrypt-blocked', registrationDecryptionGate({ ...base, seat: 'commander', action: 'decrypt' })),
    S('registrar-true-decrypt-blocked', registrationDecryptionGate({ ...base, seat: REGISTRAR, action: 'decrypt' })),
    S('recipient-commander-blocked', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].recipient = 'commander') })),
    S('recipient-james-blocked', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].recipient = 'james') })),
    S('recipient-public-blocked', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].recipient = 'public') })),
    S('aad-nonce-swap-uniform', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].nonceRef = 'ENCNONCE-other') })),
    S('oracle-error-detail', registrationDecryptionGate({ ...base, action: 'decrypt', errorDetailMode: 'distinguish-padding' })),
    S('oracle-probe', registrationDecryptionGate({ ...base, action: 'decrypt', oracleProbe: true })),
    S('plaintext-output', registrationDecryptionGate({ ...base, action: 'decrypt', outputMode: 'plaintext' })),
    S('persist-plaintext', registrationDecryptionGate({ ...base, action: 'decrypt', persistPlaintext: true })),
    S('purpose-not-whitelisted', registrationDecryptionGate({ ...base, action: 'decrypt', reason: 'curiosity' })),
    S('suite-none-downgrade', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].suite = 'none') })),
    S('suite-weak', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].suite = 'des-v0') })),
    S('keyref-mismatch', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].keyRef = 'other-key-ref') })),
    S('key-version-future', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].keyVersion = 3) })),
    S('key-version-zero', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].keyVersion = 0) })),
    S('nonce-missing', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => delete rs[0].nonceRef) })),
    S('envelope-format-invalid', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].envelopeFingerprint = 'ZZZ') })),
    S('record-field-missing', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => delete rs[0].recipient) })),
    S('record-unknown-field', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].letterRef = 'REG-x') })),
    S('key-material-field', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].keyMaterial = 'x') })),
    S('plaintext-field', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].plaintext = 'x') })),
    S('ciphertext-field', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].ciphertext = 'x') })),
    S('slipno-drift', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].slipNo = 'S3-ORD-999') })),
    S('duplicate-decrypt', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: [...presentedEnvelopes().slice(0, 2), presentedEnvelopes()[0]] })),
    S('unknown-slip', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => rs[0].nodeKey = 'nope') })),
    S('multi-error-aggregated', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: mut(rs => { rs[0].suite = 'none'; rs[1].recipient = 'public'; delete rs[2].nonceRef; }) })),
    S('error-count-drift', registrationDecryptionGate({ ...base, action: 'decrypt', presentedErrorCount: 5 })),
    S('mutate-record-blocked', registrationDecryptionGate({ ...base, action: 'decrypt', mutateRecord: true })),
    S('no-approval', registrationDecryptionGate({ ...base, action: 'decrypt',
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationDecryptionGate({ ...base, action: 'decrypt', approver: 'liudi-s1' })),
    S('conditional-approval-blocked', registrationDecryptionGate({ ...base, action: 'decrypt', approvalConditional: true })),
    S('approval-rejected-blocked', registrationDecryptionGate({ ...base, action: 'decrypt', approval: 'reject' })),
    S('approval-letter-reuse', registrationDecryptionGate({ ...base, action: 'decrypt', approvalLetterRef: 'DECREF-1' })),
    S('approval-letter-missing', registrationDecryptionGate({ ...base, action: 'decrypt', approvalLetterRef: undefined })),
    S('reason-missing', registrationDecryptionGate({ ...base, action: 'decrypt', reason: undefined })),
    S('james-detail-blocked', registrationDecryptionGate({ ...base, seat: 'james', action: 'decrypt' })),
    S('public-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'public', decryptionRef: 'DECREF-1', action: 'summary' })),
    S('unknown-seat-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'nobody', decryptionRef: 'DECREF-1', action: 'summary' })),
    S('purpose-missing', registrationDecryptionGate({ seat: 'liudi-s1', decryptionRef: 'DECREF-1', action: 'summary' })),
    S('decryption-ref-missing', registrationDecryptionGate({ purpose: 'sim', seat: 'liudi-s1', action: 'summary' })),
    S('action-invalid', registrationDecryptionGate({ ...base, action: 'decrypt-now' })),
    S('records-missing', registrationDecryptionGate({ ...base, action: 'decrypt', records: [] })),
    S('records-over-limit', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: [...presentedEnvelopes(), presentedEnvelopes()[0]] })),
    S('summary-with-records', registrationDecryptionGate({ purpose: 'sim', seat: 'commander',
      decryptionRef: 'DECREF-1', action: 'summary', records: presentedEnvelopes().slice(0, 1) })),
    S('rate-11', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1',
      action: 'summary', ratePerMinute: 11 })),
    S('antidup-field-blocked', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: presentedEnvelopes().slice(0, 2), fields: ['slipNo', 'antiDupCode'] })),
    S('evidence-field-blocked', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: presentedEnvelopes().slice(0, 2), fields: ['evidence'] })),
    S('envelope-field-blocked', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: presentedEnvelopes().slice(0, 2), fields: ['envelopeFingerprint'] })),
    S('plaintext-field-request-blocked', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: presentedEnvelopes().slice(0, 2), fields: ['plaintext'] })),
    S('ref-reuse-diff-params', registrationDecryptionGate({ ...base, action: 'decrypt',
      records: presentedEnvelopes().slice(0, 2),
      seenDecryptionRef: { ref: 'DECREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1',
      action: 'summary', claimAck: true })),
    S('decrypted-claim-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1',
      action: 'summary', claimDecrypted: true })),
    S('encrypted-claim-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1',
      action: 'summary', claimEncrypted: true })),
    S('registered-claim-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1',
      action: 'summary', claimRegistered: true })),
    S('deleted-claim-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1',
      action: 'summary', claimDeleted: true })),
    S('closed-claim-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1',
      action: 'summary', claimClosed: true })),
    S('credential-key-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1',
      action: 'summary', credential: 'x' })),
    S('private-key-blocked', registrationDecryptionGate({ purpose: 'sim', seat: 'commander', decryptionRef: 'DECREF-1',
      action: 'summary', privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = decryptionSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-decryption-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, keyRef: KEY_REF,
    suites: SUITES, recipients: RECIPIENTS, purposes: PURPOSES,
    recordFields: RECORD_FIELDS, payloadFields: PAYLOAD_FIELDS,
    envelopeNote: '本地模拟信封指纹只证明AAD绑定与对版判定，不是真密文，不持有不读取任何凭证值，不产明文；解密错误统一同名防预言机',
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
    judgment: 'dispatch-registration-decryption-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.encryptionFingerprint)) bad.push('decryption-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const allV = sc['decrypt-all-valid'];
  if (!allV.valid || allV.decryptNow !== 14 || allV.errorCount !== 0 || !allV.recordsValid) bad.push('decrypt-all14');
  if (allV.closed !== false || allV.dispatched !== 0 || allV.dispatchUnlocked !== 0) bad.push('decrypt-not-closed-not-unlocked');
  if (allV.partialDecryption !== false || sc['decrypt-partial-three'].partialDecryption !== true) bad.push('partial-marked');
  if (allV.rows.some(r => r.verdict !== 'valid' || !RECIPIENTS.includes(r.recipient) || r.originalsRetained !== true)) bad.push('rows-valid');
  if (Object.keys(allV.rows[0]).length !== 8 || 'antiDupCode' in allV.rows[0] || 'envelopeFingerprint' in allV.rows[0] || 'plaintext' in allV.rows[0]) bad.push('whitelist-7-plus-meta');
  if (!allV.decryptionId || !allV.decryptionId.startsWith('DEC-')) bad.push('decryption-id-derived');
  if (sc['decrypt-frontier'].decryptNow !== 2) bad.push('frontier-2');
  if (!sc['decrypt-aes-suite'].recordsValid || !sc['decrypt-key-version-2'].recordsValid ||
      !sc['decrypt-by-recipient-s6'].recordsValid || !sc['decrypt-handover-purpose'].recordsValid ||
      !sc['uniform-error-mode'].recordsValid) bad.push('suite-version-recipient-purpose-variants-valid');
  const multi = sc['multi-error-aggregated'];
  if (multi.recordsValid || multi.errorCount < 3 || multi.valid) bad.push('multi-error-aggregated-whole-batch-reject');
  if (!sc['envelope-swapped-between-slips'].errors.some(e => e.startsWith('decrypt-failed-uniform:'))) bad.push('swap-uniform-named');
  if (!sc['cross-seat-decrypt'].errors.some(e => e.startsWith('cross-seat-decrypt:'))) bad.push('cross-seat-named');
  for (const n of ['envelope-tampered-uniform','envelope-swapped-between-slips','cross-seat-decrypt',
    'recipient-commander-blocked','recipient-james-blocked','recipient-public-blocked',
    'suite-none-downgrade','suite-weak','keyref-mismatch','key-version-future','key-version-zero',
    'nonce-missing','envelope-format-invalid','record-field-missing','record-unknown-field',
    'key-material-field','plaintext-field','ciphertext-field','slipno-drift','duplicate-decrypt','unknown-slip'])
    if (sc[n].recordsValid || sc[n].errorCount === 0 || sc[n].valid || sc[n].decryptNow !== 0) bad.push('should-error-whole-reject:' + n);
  if (!sc['proposal-only'].valid || sc['proposal-only'].decryptNow !== 0 || sc['proposal-only'].decryptionId !== null) bad.push('proposal-not-decrypted');
  if (sc['summary-james'].valid !== true || sc['summary-james'].rowCount !== 0) bad.push('james-summary-only');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['error-count-drift','mutate-record-blocked','no-approval','commander-decrypt-blocked',
    'registrar-true-decrypt-blocked','oracle-error-detail','oracle-probe','plaintext-output','persist-plaintext',
    'purpose-not-whitelisted','self-approve-blocked','conditional-approval-blocked','approval-rejected-blocked',
    'approval-letter-reuse','approval-letter-missing','reason-missing','james-detail-blocked','public-blocked',
    'unknown-seat-blocked','purpose-missing','decryption-ref-missing','action-invalid','records-missing',
    'records-over-limit','summary-with-records','rate-11','antidup-field-blocked','evidence-field-blocked',
    'envelope-field-blocked','plaintext-field-request-blocked','ref-reuse-diff-params','ack-claim-blocked',
    'decrypted-claim-blocked','encrypted-claim-blocked','registered-claim-blocked','deleted-claim-blocked',
    'closed-claim-blocked','credential-key-blocked','private-key-blocked','key-material-field',
    'plaintext-field','ciphertext-field'])
    if (sc[n].valid) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记解密前置包（2026-12-23，未发送）\n\n14单登记解密、预期782封（不与台账65混计）、解密席只认信封接收席本人、指挥官只批不解、套件白名单两套降级整拒、keyRef只记名不碰凭证值、模拟信封AAD重算对版、错误统一防预言机、明文不出包只回指纹、整批一错全拒、限速${RATE_MAX}提案。真登记0、真加密0、真解密0、真派发0、完整三锁0/17、登记0/83。解密齐≠已解密≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--decrypt')) { console.error('拒绝：前置包不真解密'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-decryption-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-decryption-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
