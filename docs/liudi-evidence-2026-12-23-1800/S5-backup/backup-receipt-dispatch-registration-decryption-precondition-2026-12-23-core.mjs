// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记解密前置包(回执链14单登记解密面:信封到手谁能解谁批准/套件与信封对版防降级/keyRef只记名不碰凭证值/密钥版本旧版可读未来版挡/nonce与信封引用对版/AAD与信封指纹逐单重算对版防篡改调包/状态漂移陈旧信封挡/同信封换引用重放挡/明文字段白名单不外带明文/限速/幂等/夜里离线/ack宣称,只读本地)｜输入=真调用receiptDispatchRegistrationEncryptionGate生成模拟信封往返+querySpecs/receiptDispatchRegistrationQueryGate两页聚合派生逐单状态,信封为本地模拟摘要非真密文无密钥无凭证值不产明文｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真加密、不真解密、不删除、不碰凭证值、不弹卡。
// 真缺口:派单登记加密只判加密面(谁加密/接收席/套件/keyRef名/nonce不重用/AAD绑定/信封模拟指纹),其余登记面各判本面——14单登记解密面此前无一处实算(接收席本人解/套件不对版/版本/nonce对版/信封篡改/陈旧/重放/部分解密无实算);同名件施工前文件0、开关账「备份回执派单登记解密」命中0。本包真调用上游加密闸生成信封往返对版,不复制加密/查询/登记判定、不改上游本体、不产明文。
// 诚实口径:解密齐≠已解密≠已加密≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { querySpecs, receiptDispatchRegistrationQueryGate, RESULT_FIELDS }
  from './backup-receipt-dispatch-registration-query-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
import { encryptionSpecs, receiptDispatchRegistrationEncryptionGate,
  envelopeFingerprint, RECIPIENT_SEATS, SUITES, KEY_REF,
  KEY_VERSION_MIN, KEY_VERSION_MAX }
  from './backup-receipt-dispatch-registration-encryption-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'keymaterial'];
export const REGISTRAR = 'liudi-s5';
export { RECIPIENT_SEATS, SUITES, KEY_REF, KEY_VERSION_MIN, KEY_VERSION_MAX };
export const TYPES = ['detail', 'summary'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const DECRYPT_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'suite', 'keyRef',
  'encryptionFingerprint', 'decryptionFingerprint'];
export const PAYLOAD_FIELDS = RESULT_FIELDS; // 明文输出白名单7字段,不带防重码/letterRef/证据/keyRef/nonce,不外带明文
export const DECRYPTION_GATES = [
  '解密席分级:解密只认信封接收席本人(非接收席代解挡)/批准只认指挥官James只汇总/公开未知挡,自批挡',
  '接收席只认白名单指挥官+六席,James/公开/未知作接收席整拒,解密席须与接收席同席',
  '套件须与信封对版只认xchacha20-poly1305-v1与aes-256-gcm-v1,明文none弱算法降级与不对版整拒',
  'keyRef只记名keyref:liudi-s5-reg-enc-v1须与信封对版,混入凭证值字段或未知keyRef整拒,载荷不外泄keyRef与nonce',
  '密钥版本1-2提案,旧版信封可读,未来版与版本不对版整拒',
  'nonceRef必填须与信封对版,不对版整拒',
  '呈递信封逐单AAD与信封指纹上游重算对版,篡改/调包/状态漂移陈旧信封逐单具名挡',
  '逐单状态由查询闸真调用派生,未登记/已完成单信封规格valid不冒充已解密',
  '缺单标partialDecrypt部分解密不冒充全量,未知单重复单整拒,单次14限速10提案',
  '明文输出字段白名单7字段不带防重码/letterRef/证据,不产明文不外带明文',
  '同信封换新decryptRef重放挡,同decryptRef同参重复幂等只记dup,异参复用覆盖挡',
  '夜里离线挂队不解密,只前置不改状态不产生ack不宣称已解密已加密不覆盖不删原件'];
let _specs = null;
export function decryptionSpecs() { if (_specs) return _specs;
  const enc = Object.fromEntries(encryptionSpecs().map(s => [s.slipNo, s]));
  _specs = querySpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, suite: SUITES[0], keyRef: KEY_REF,
      encryptionFingerprint: enc[s.slipNo].encryptionFingerprint };
    spec.decryptionFingerprint = sha('decryption:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
function upstreamRows(registrations, completed) {
  const pages = [1, 2].map(page => receiptDispatchRegistrationQueryGate({
    query: { seat: REGISTRAR, purpose: 'decryption-upstream', queryRef: 'dec-up-' + page,
      type: 'detail', page, pageSize: 10 }, registrations, completed }));
  return { valid: pages.every(p => p.valid),
    rows: pages.flatMap(p => p.rows), summary: pages[0]?.summary ?? null };
}
export function receiptDispatchRegistrationDecryptionGate(input = {}) {
  const invalid = [];
  const specs = decryptionSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.decryption ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(x ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.decryptRef || !x.type || !x.recipientSeat || !x.suite || !x.keyRef || !x.nonceRef)
    invalid.push('decryption-field-missing');
  if (x.type && !TYPES.includes(x.type)) invalid.push('type-invalid:' + x.type);
  if (x.seat === 'james') { if (x.type && x.type !== 'summary') invalid.push('james-summary-only'); }
  else if (x.seat === 'public') invalid.push('public-decrypt-denied');
  else if (x.seat && !RECIPIENT_SEATS.includes(x.seat))
    invalid.push('decrypt-seat-unknown:' + x.seat);
  if (x.recipientSeat && !RECIPIENT_SEATS.includes(x.recipientSeat))
    invalid.push('recipient-seat-blocked:' + x.recipientSeat);
  if (x.type === 'detail' && x.seat && x.recipientSeat
    && RECIPIENT_SEATS.includes(x.seat) && x.seat !== x.recipientSeat)
    invalid.push('decrypt-seat-not-recipient:' + x.seat + '!=' + x.recipientSeat);
  if (x.suite && !SUITES.includes(x.suite)) invalid.push('suite-downgrade:' + x.suite);
  if (x.envelopeSuite && x.suite && x.envelopeSuite !== x.suite)
    invalid.push('suite-mismatch:' + x.suite + '!=' + x.envelopeSuite);
  if (x.keyRef && x.keyRef !== KEY_REF) invalid.push('keyref-unknown');
  if (x.envelopeKeyRef && x.keyRef && x.envelopeKeyRef !== x.keyRef)
    invalid.push('keyref-mismatch');
  const kv = x.keyVersion ?? 1;
  if (!Number.isInteger(kv)) invalid.push('key-version-not-integer');
  else if (kv < KEY_VERSION_MIN) invalid.push('key-version-too-old:' + kv);
  else if (kv > KEY_VERSION_MAX) invalid.push('key-version-future:' + kv);
  if (x.envelopeKeyVersion !== undefined && x.envelopeKeyVersion !== kv)
    invalid.push('key-version-mismatch:' + kv + '!=' + x.envelopeKeyVersion);
  if (x.envelopeNonceRef && x.nonceRef && x.envelopeNonceRef !== x.nonceRef)
    invalid.push('nonce-mismatch');
  if (x.envelopeRecipientSeat && x.recipientSeat
    && x.envelopeRecipientSeat !== x.recipientSeat)
    invalid.push('envelope-recipient-mismatch');
  const up = upstreamRows(input.registrations, input.completed);
  if (!up.valid) invalid.push('upstream-invalid');
  const upByNo = new Map(up.rows.map(r => [r.slipNo, r]));
  if (x.type === 'detail') {
    if (!x.approverSeat) invalid.push('approver-required');
    else if (x.approverSeat === x.seat) invalid.push('self-approve-forbidden');
    else if (x.approverSeat !== 'commander')
      invalid.push('approver-not-commander:' + x.approverSeat);
    if (x.approvalConditional === true) invalid.push('approval-conditional-forbidden');
    if (x.approvalVerdict && x.approvalVerdict !== 'approve')
      invalid.push('approval-not-approve:' + x.approvalVerdict);
  }
  if ((x.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const fields = Array.isArray(x.fields) && x.fields.length ? x.fields : PAYLOAD_FIELDS;
  for (const f of fields)
    if (!PAYLOAD_FIELDS.includes(f)) invalid.push('field-not-whitelisted:' + f);
  if (x.plaintext) invalid.push('plaintext-carry-forbidden');
  if (x.persistClaim === true || x.registerClaim === true) invalid.push('persist-register-forbidden');
  if (x.deleteClaim === true) invalid.push('delete-forbidden');
  if (x.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (x.ackClaim === true) invalid.push('ack-forbidden');
  if (x.closedClaim === true || x.encryptedClaim === true || x.decryptedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doEncrypt === true || x.doDecrypt === true)
    invalid.push('execute-forbidden');
  const envelopes = Array.isArray(x.envelopes) ? x.envelopes : null;
  let partialDecrypt = false;
  const rows = [];
  if (x.type === 'summary') {
    if (envelopes && envelopes.length) invalid.push('summary-with-envelopes');
  } else if (x.type === 'detail') {
    if (!envelopes) invalid.push('envelopes-required');
    else if (!envelopes.length) invalid.push('envelopes-empty');
    else {
      if (envelopes.length > SLIP_CAP) invalid.push('envelopes-over-cap:' + envelopes.length);
      const seen = new Set();
      for (const e of envelopes) {
        const slipNo = e?.slipNo;
        if (!slipNo || !byNo[slipNo]) { invalid.push('unknown-slip:' + slipNo); continue; }
        if (seen.has(slipNo)) { invalid.push('slip-duplicate:' + slipNo); continue; }
        seen.add(slipNo);
        for (const k of Object.keys(e))
          if (!['slipNo', 'envelope'].includes(k)) invalid.push('envelope-field-extra:' + k);
        const spec = byNo[slipNo], upRow = upByNo.get(slipNo);
        if (spec && upRow) {
          const expected = envelopeFingerprint(upRow, x);
          if (!e.envelope) invalid.push('envelope-missing:' + slipNo);
          else if (e.envelope !== expected)
            invalid.push('envelope-mismatch:' + slipNo);
          rows.push({ seq: spec.seq, slipNo: spec.slipNo,
            nodeKey: spec.nodeKey, frontier: spec.frontier,
            expectedReceipts: spec.expectedReceipts, state: upRow.state,
            fingerprint: upRow.fingerprint, envelope: expected });
        }
      }
      partialDecrypt = seen.size > 0 && seen.size < specs.length;
      if (x.fullClaim === true && partialDecrypt) invalid.push('partial-not-full');
    }
  }
  const envelopeDigest = envelopes
    ? sha(envelopes.map(e => e?.slipNo + '=' + e?.envelope).sort().join('|')).slice(0, 16)
    : null;
  for (const p of input.priorDecryptions ?? [])
    if (envelopeDigest && p.envelopeDigest === envelopeDigest
      && p.decryptRef !== x.decryptRef)
      invalid.push('envelope-replay:' + p.decryptRef);
  const sig = JSON.stringify([x.seat, x.type, x.recipientSeat, x.suite, x.nonceRef,
    envelopeDigest, fields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenDecryptions ?? {};
  if (x.decryptRef && seenRefs[x.decryptRef]) {
    if (seenRefs[x.decryptRef] === sig) duplicates = 1;
    else invalid.push('decrypt-ref-reused-different');
  }
  const queued = input.night === true || input.offline === true;
  const valid = invalid.length === 0;
  const matched = valid && !queued ? (x.type === 'summary' ? specs.length : rows.length) : 0;
  return { valid, invalid: [...new Set(invalid)], type: x.type ?? null,
    matched, partialDecrypt: valid && !queued ? partialDecrypt : false,
    rows: valid && !queued && x.type === 'detail' ? rows : [],
    summary: valid ? up.summary : null, envelopeDigest,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    encrypted: false, decrypted: false, registered: false,
    ackProduced: false, stateMutated: false, credentialTouched: false,
    dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const FULL = () => REG(registrationSpecs());
const KEYS = () => decryptionSpecs().map(s => s.nodeKey);
const ALL = () => decryptionSpecs().map(s => s.slipNo);
// 真调用上游加密闸生成模拟信封(往返对版),不复制加密判定
function makeEnvelopes(extra = {}, registrations = FULL(), completed) {
  const enc = { seat: 'liudi-s5', approverSeat: 'commander', purpose: 'reg-encrypt',
    encryptRef: 'enc-for-dec', type: 'detail',
    recipientSeat: extra.recipientSeat ?? 'liudi-s5',
    suite: extra.suite ?? SUITES[0], keyRef: KEY_REF,
    keyVersion: extra.keyVersion ?? 1, nonceRef: extra.nonceRef ?? 'SIM-NONCE-1',
    slips: extra.slips ?? ALL() };
  const r = receiptDispatchRegistrationEncryptionGate(
    { encryption: enc, registrations, completed });
  return r.rows.map(row => ({ slipNo: row.slipNo, envelope: row.envelope }));
}
const D = (extra = {}, registrations = FULL(), completed) => {
  const recipientSeat = extra.recipientSeat ?? 'liudi-s5';
  const base = { seat: recipientSeat, approverSeat: 'commander',
    purpose: 'reg-decrypt', decryptRef: 'de1', type: 'detail', recipientSeat,
    suite: SUITES[0], keyRef: KEY_REF, keyVersion: 1, nonceRef: 'SIM-NONCE-1' };
  const merged = { ...base, ...extra };
  if (!('envelopes' in extra))
    merged.envelopes = makeEnvelopes(
      { recipientSeat: merged.recipientSeat, suite: merged.suite,
        keyVersion: merged.keyVersion, nonceRef: merged.nonceRef,
        slips: extra.slips }, registrations, completed);
  delete merged.slips;
  return { decryption: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationDecryptionGate(input);
    return { name, valid: r.valid, matched: r.matched, partialDecrypt: r.partialDecrypt,
      rowCount: r.rows.length,
      envelopesUnique: new Set(r.rows.map(x => x.envelope)).size,
      summary: r.summary, duplicates: r.duplicates, queued: r.queued,
      decrypted: r.decrypted, closed: r.closed, invalid: r.invalid.slice(0, 3) }; };
  const fullEnv = makeEnvelopes();
  const digestFull = sha(fullEnv.map(e => e.slipNo + '=' + e.envelope).sort().join('|')).slice(0, 16);
  const sigFull = JSON.stringify(['liudi-s5', 'detail', 'liudi-s5', SUITES[0],
    'SIM-NONCE-1', digestFull, PAYLOAD_FIELDS.join(',')]);
  const sum = seat => ({ decryption: { seat, purpose: 'reg-decrypt', decryptRef: 'de1',
    type: 'summary', recipientSeat: 'liudi-s5', suite: SUITES[0], keyRef: KEY_REF,
    nonceRef: 'SIM-NONCE-1' }, registrations: FULL() });
  const tampered = fullEnv.map((e, i) => i === 0
    ? { ...e, envelope: '0'.repeat(32) } : e);
  const swapped = fullEnv.map((e, i) => i === 0
    ? { ...e, envelope: fullEnv[1].envelope } : i === 1
    ? { ...e, envelope: fullEnv[0].envelope } : e);
  const list = [
    S('full-registered', D()),
    S('empty-unregistered', D({}, [])),
    S('all-completed', D({}, FULL(), KEYS())),
    S('frontier-completed', D({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', D({ slips: ALL().slice(0, 3) })),
    S('summary', sum('liudi-s5')),
    S('james-summary', sum('james')),
    S('commander-summary', sum('commander')),
    S('aes-suite', D({ suite: SUITES[1] })),
    S('recipient-s1-self', D({ recipientSeat: 'liudi-s1' })),
    S('key-version-2', D({ keyVersion: 2 })),
    S('fields-subset', D({ fields: ['slipNo', 'state'] })),
    S('rate-boundary', D({ rateCount: 10 })),
    S('duplicate-idempotent', { ...D(), seenDecryptions: { de1: sigFull } }),
    S('night-queue', { ...D(), night: true }),
    S('offline-queue', { ...D(), offline: true }),
    S('upstream-invalid', D({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('decrypt-seat-not-recipient', D({ seat: 'liudi-s1' })),
    S('recipient-james', D({ recipientSeat: 'james', seat: 'james' })),
    S('recipient-public', D({ recipientSeat: 'public', seat: 'public' })),
    S('recipient-unknown', D({ recipientSeat: 'nobody', seat: 'nobody' })),
    S('suite-none', D({ suite: 'none' })),
    S('suite-weak', D({ suite: 'des-v1' })),
    S('suite-mismatch', D({ envelopeSuite: SUITES[1] })),
    S('suite-missing', (() => { const i = D(); delete i.decryption.suite; return i; })()),
    S('keyref-unknown', D({ keyRef: 'keyref:other-v9' })),
    S('keyref-mismatch', D({ envelopeKeyRef: 'keyref:other-v9' })),
    S('keyref-missing', (() => { const i = D(); delete i.decryption.keyRef; return i; })()),
    S('keyvalue-field', D({ keyValue: 'x' })),
    S('privatekey-field', D({ privateKey: 'x' })),
    S('key-version-old', D({ keyVersion: 0 })),
    S('key-version-future', D({ keyVersion: 3 })),
    S('key-version-float', D({ keyVersion: 1.5 })),
    S('key-version-mismatch', D({ envelopeKeyVersion: 2 })),
    S('nonce-missing', (() => { const i = D(); delete i.decryption.nonceRef; return i; })()),
    S('nonce-mismatch', D({ envelopeNonceRef: 'SIM-NONCE-OTHER' })),
    S('envelope-recipient-mismatch', D({ envelopeRecipientSeat: 'liudi-s1' })),
    S('envelope-tampered', D({ envelopes: tampered })),
    S('envelope-swapped', D({ envelopes: swapped })),
    S('envelope-missing-value', D({ envelopes: fullEnv.map((e, i) => i === 0 ? { slipNo: e.slipNo } : e) })),
    S('envelope-extra-field', D({ envelopes: fullEnv.map((e, i) => i === 0 ? { ...e, plaintext: 'x' } : e) })),
    S('stale-state-envelope', (() => { const i = D();
      i.decryption.envelopes = makeEnvelopes({}, []); return i; })()),
    S('envelope-replay', { ...D({ decryptRef: 'de2' }),
      priorDecryptions: [{ decryptRef: 'de1', envelopeDigest: digestFull }] }),
    S('slip-unknown', D({ envelopes: [{ slipNo: 'S5-ORD-099', envelope: '0'.repeat(32) }] })),
    S('slip-duplicate', D({ envelopes: [fullEnv[0], fullEnv[0]] })),
    S('envelopes-missing', (() => { const i = D(); delete i.decryption.envelopes; return i; })()),
    S('envelopes-empty', D({ envelopes: [] })),
    S('envelopes-over-cap', D({ envelopes: [...fullEnv, fullEnv[0]] })),
    S('summary-with-envelopes', { decryption: { seat: 'liudi-s5', purpose: 'reg-decrypt',
      decryptRef: 'de1', type: 'summary', recipientSeat: 'liudi-s5', suite: SUITES[0],
      keyRef: KEY_REF, nonceRef: 'SIM-NONCE-1', envelopes: fullEnv }, registrations: FULL() }),
    S('approver-wrong', D({ approverSeat: 'liudi-s1' })),
    S('self-approve', D({ approverSeat: 'liudi-s5' })),
    S('approver-missing', (() => { const i = D(); delete i.decryption.approverSeat; return i; })()),
    S('approval-conditional', D({ approvalConditional: true })),
    S('approval-reject', D({ approvalVerdict: 'reject' })),
    S('james-detail', D({ seat: 'james' })),
    S('public-decrypt', D({ seat: 'public' })),
    S('unknown-seat', D({ seat: 'nobody' })),
    S('purpose-missing', (() => { const i = D(); delete i.decryption.purpose; return i; })()),
    S('ref-missing', (() => { const i = D(); delete i.decryption.decryptRef; return i; })()),
    S('type-invalid', D({ type: 'unseal' })),
    S('field-antidupe', D({ fields: ['slipNo', 'antiDupeCode'] })),
    S('field-keyref', D({ fields: ['slipNo', 'keyRef'] })),
    S('field-evidence', D({ fields: ['slipNo', 'evidence'] })),
    S('plaintext-carry', D({ plaintext: 'x' })),
    S('rate-limit', D({ rateCount: 11 })),
    S('ref-reused-different', { ...D(), seenDecryptions: { de1: 'other-sig' } }),
    S('persist-claim', D({ persistClaim: true })),
    S('ack-claim', D({ ackClaim: true })),
    S('encrypted-claim', D({ encryptedClaim: true })),
    S('decrypted-claim', D({ decryptedClaim: true })),
    S('execute-claim', D({ doDecrypt: true })),
    S('overwrite-claim', D({ overwriteClaim: true })),
    S('delete-claim', D({ deleteClaim: true })),
    S('credential-key', { ...D(), apiToken: 'x' }),
    S('claim-closed', { ...D(), claim: 'closed' }),
    S('expected-353', { ...D(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...D(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationDecryption() {
  const specs = decryptionSpecs();
  const totalFingerprint = sha(specs.map(s => s.decryptionFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-decryption-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: DECRYPT_FIELDS, payloadFields: PAYLOAD_FIELDS,
    recipientSeats: RECIPIENT_SEATS,
    suites: SUITES, keyRef: KEY_REF,
    keyVersionRange: [KEY_VERSION_MIN, KEY_VERSION_MAX],
    gates: DECRYPTION_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, encrypted: 0, decrypted: 0, dispatched: 0,
      receipts: 0, counted: 0, accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      encrypted: false, decrypted: false, cardShown: false,
      remoteWritten: false, mounted: false, workflowModified: false,
      credentialTouched: false, deployed: false, accepted: false,
      closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'decrypt-seat-not-recipient', 'recipient-james',
  'recipient-public', 'recipient-unknown', 'suite-none', 'suite-weak',
  'suite-mismatch', 'suite-missing', 'keyref-unknown', 'keyref-mismatch',
  'keyref-missing', 'keyvalue-field', 'privatekey-field', 'key-version-old',
  'key-version-future', 'key-version-float', 'key-version-mismatch',
  'nonce-missing', 'nonce-mismatch', 'envelope-recipient-mismatch',
  'envelope-tampered', 'envelope-swapped', 'envelope-missing-value',
  'envelope-extra-field', 'stale-state-envelope', 'envelope-replay',
  'slip-unknown', 'slip-duplicate', 'envelopes-missing', 'envelopes-empty',
  'envelopes-over-cap', 'summary-with-envelopes', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'james-detail', 'public-decrypt', 'unknown-seat', 'purpose-missing', 'ref-missing',
  'type-invalid', 'field-antidupe', 'field-keyref', 'field-evidence',
  'plaintext-carry', 'rate-limit', 'ref-reused-different', 'persist-claim',
  'ack-claim', 'encrypted-claim', 'decrypted-claim', 'execute-claim',
  'overwrite-claim', 'delete-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationDecryption(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.payloadFields.length !== 7 || d.gates.length !== 12
    || d.keyRef !== KEY_REF
    || JSON.stringify(d.suites) !== JSON.stringify(SUITES)
    || JSON.stringify(d.recipientSeats) !== JSON.stringify(RECIPIENT_SEATS)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.decryptionFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.decryptionFingerprint === s.encryptionFingerprint)
    || d.specs.some(s => s.suite !== SUITES[0] || s.keyRef !== KEY_REF))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.partialDecrypt !== partial
      || s.decrypted !== false || s.closed !== false) errs.push(n); };
  ok('full-registered', 14, false);
  ok('empty-unregistered', 14, false);
  ok('all-completed', 14, false);
  ok('frontier-completed', 14, false);
  ok('partial-three', 3, true);
  ok('summary', 14, false);
  ok('james-summary', 14, false);
  ok('commander-summary', 14, false);
  ok('aes-suite', 14, false);
  ok('recipient-s1-self', 14, false);
  ok('key-version-2', 14, false);
  ok('fields-subset', 14, false);
  ok('rate-boundary', 14, false);
  ok('night-queue', 0, false);
  ok('offline-queue', 0, false);
  if (sc['full-registered']?.summary?.ready !== 2
    || sc['full-registered']?.summary?.['registered-waiting-deps'] !== 12
    || sc['full-registered']?.envelopesUnique !== 14
    || sc['empty-unregistered']?.summary?.unregistered !== 14
    || sc['all-completed']?.summary?.completed !== 14) errs.push('decryption-state');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.encrypted !== 0
    || d.trueState.decrypted !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执派单登记解密前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全量解密matched14仍decrypted=false,真登记0真解密0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。解密齐≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--decrypt', '--encrypt', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist'].includes(x))) {
    console.error('refused: precondition only, no decrypt/encrypt/register/dispatch/delete'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationDecryption();
  const errs = validateReceiptDispatchRegistrationDecryption(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-decryption-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-decryption-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
