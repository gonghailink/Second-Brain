// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记加密前置包(回执链14单登记加密面:谁加密谁批准/接收席白名单/套件白名单防明文弱算法降级/keyRef只记名不碰凭证值/密钥版本轮换/nonce不重用/AAD绑定逐单状态指纹接收席套件防信封调包/明文字段白名单/信封模拟指纹/限速/幂等/夜里离线/ack宣称,只读本地)｜输入=真调用querySpecs/receiptDispatchRegistrationQueryGate两页聚合派生逐单状态+signatureSpecs指纹基底,信封为本地模拟摘要非真密文无密钥无凭证值｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真加密、不真解密、不删除、不碰凭证值、不弹卡。
// 真缺口:派单登记/总序/审计/留存/查询/导出/导入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆分/克隆/归档/恢复/快照/对比/校验/签名校验各判本面——14单登记加密面此前无一处实算(签名校验只判合成摘要对版,查询只判活查;接收席/套件降级/keyRef混值/版本/nonce重用/AAD调包无实算);同名件施工前文件0、开关账「备份回执派单登记加密」命中0。本包真调用上游查询闸聚合,不复制查询/登记/签名判定、不改上游本体。信封指纹是模拟摘要,不是真密文,不持有任何密钥。
// 诚实口径:加密齐≠已加密≠已解密≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { querySpecs, receiptDispatchRegistrationQueryGate, RESULT_FIELDS }
  from './backup-receipt-dispatch-registration-query-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
import { signatureSpecs }
  from './backup-receipt-dispatch-registration-signature-verification-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'keymaterial'];
export const REGISTRAR = 'liudi-s5';
export const ENCRYPT_SEAT = 'liudi-s5';
export const RECIPIENT_SEATS = ['commander','liudi-s1','liudi-s2','liudi-s3','liudi-s4','liudi-s5','liudi-s6'];
export const SUITES = ['xchacha20-poly1305-v1', 'aes-256-gcm-v1'];
export const KEY_REF = 'keyref:liudi-s5-reg-enc-v1';
export const KEY_VERSION_MIN = 1, KEY_VERSION_MAX = 2;
export const TYPES = ['detail', 'summary'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const ENCRYPT_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'encryptSeat', 'suite',
  'signatureFingerprint', 'encryptionFingerprint'];
export const PAYLOAD_FIELDS = RESULT_FIELDS; // 明文白名单7字段,不带防重码/letterRef/证据/keyRef/nonce
export const ENCRYPTION_GATES = [
  '加密席分级:加密只认liudi-s5/批准只认指挥官James只汇总/公开未知挡,自批挡',
  '接收席只认白名单指挥官+六席,James/公开/未知作接收席整拒',
  '套件只认xchacha20-poly1305-v1与aes-256-gcm-v1,明文none与弱算法降级整拒',
  'keyRef只记名keyref:liudi-s5-reg-enc-v1,混入凭证值字段或未知keyRef整拒,载荷不外泄keyRef与nonce',
  '密钥版本1-2提案,旧版以下与未来版新加密整拒',
  'nonceRef必填且不重用,同nonce再用整拒(重用即灾难)',
  'AAD绑定逐单单号+节点+查询指纹+状态+接收席+套件+keyRef+版本+nonceRef,信封模拟指纹逐单派生防调包',
  '逐单状态由查询闸真调用派生,未登记/已完成单规格valid不冒充已加密',
  '缺单标partialEncrypt部分加密不冒充全量,未知单重复单整拒,单次14限速10提案',
  '明文字段白名单7字段不带防重码/letterRef/证据,信封只出模拟指纹不含明文密文',
  '同encryptRef异参复用覆盖挡,同参重复幂等只记dup不重加密',
  '夜里离线挂队不加密,只前置不改状态不产生ack不宣称已加密已解密不覆盖不删原件'];
export function envelopeFingerprint(row, x) {
  return sha(['backup-reg-enc-v1', row.slipNo, row.nodeKey, row.fingerprint,
    row.state, x.recipientSeat, x.suite, x.keyRef, x.keyVersion ?? 1, x.nonceRef].join(':')).slice(0, 32);
}
let _specs = null;
export function encryptionSpecs() { if (_specs) return _specs;
  const sig = Object.fromEntries(signatureSpecs().map(s => [s.slipNo, s]));
  _specs = querySpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, encryptSeat: ENCRYPT_SEAT,
      suite: SUITES[0], signatureFingerprint: sig[s.slipNo].signatureFingerprint };
    spec.encryptionFingerprint = sha('encryption:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
function upstreamRows(registrations, completed) {
  const pages = [1, 2].map(page => receiptDispatchRegistrationQueryGate({
    query: { seat: REGISTRAR, purpose: 'encryption-upstream', queryRef: 'enc-up-' + page,
      type: 'detail', page, pageSize: 10 }, registrations, completed }));
  return { valid: pages.every(p => p.valid),
    rows: pages.flatMap(p => p.rows), summary: pages[0]?.summary ?? null };
}
export function receiptDispatchRegistrationEncryptionGate(input = {}) {
  const invalid = [];
  const specs = encryptionSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.encryption ?? {};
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
    || !x.encryptRef || !x.type || !x.recipientSeat || !x.suite || !x.keyRef || !x.nonceRef)
    invalid.push('encryption-field-missing');
  if (x.type && !TYPES.includes(x.type)) invalid.push('type-invalid:' + x.type);
  if (x.seat === 'james') { if (x.type && x.type !== 'summary') invalid.push('james-summary-only'); }
  else if (x.seat === 'public') invalid.push('public-encrypt-denied');
  else if (x.seat && x.seat !== ENCRYPT_SEAT && x.seat !== 'commander')
    invalid.push('encrypt-seat-unknown:' + x.seat);
  else if (x.seat === 'commander' && x.type === 'detail')
    invalid.push('encrypt-seat-not-registrar:commander');
  if (x.recipientSeat && !RECIPIENT_SEATS.includes(x.recipientSeat))
    invalid.push('recipient-seat-blocked:' + x.recipientSeat);
  if (x.suite && !SUITES.includes(x.suite)) invalid.push('suite-downgrade:' + x.suite);
  if (x.keyRef && x.keyRef !== KEY_REF) invalid.push('keyref-unknown');
  const kv = x.keyVersion ?? 1;
  if (!Number.isInteger(kv)) invalid.push('key-version-not-integer');
  else if (kv < KEY_VERSION_MIN) invalid.push('key-version-too-old:' + kv);
  else if (kv > KEY_VERSION_MAX) invalid.push('key-version-future:' + kv);
  for (const n of input.priorNonces ?? [])
    if (x.nonceRef && n === x.nonceRef) invalid.push('nonce-reuse:' + x.nonceRef);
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
  const slips = Array.isArray(x.slips) ? x.slips : null;
  let partialEncrypt = false;
  const rows = [];
  if (x.type === 'summary') {
    if (slips && slips.length) invalid.push('summary-with-slips');
  } else if (x.type === 'detail') {
    if (!slips) invalid.push('slips-required');
    else if (!slips.length) invalid.push('slips-empty');
    else {
      if (slips.length > SLIP_CAP) invalid.push('slips-over-cap:' + slips.length);
      const seen = new Set();
      for (const slipNo of slips) {
        if (!byNo[slipNo]) { invalid.push('unknown-slip:' + slipNo); continue; }
        if (seen.has(slipNo)) { invalid.push('slip-duplicate:' + slipNo); continue; }
        seen.add(slipNo);
        const spec = byNo[slipNo], upRow = upByNo.get(slipNo);
        if (spec && upRow) rows.push({ seq: spec.seq, slipNo: spec.slipNo,
          nodeKey: spec.nodeKey, frontier: spec.frontier,
          expectedReceipts: spec.expectedReceipts, state: upRow.state,
          fingerprint: upRow.fingerprint,
          envelope: envelopeFingerprint(upRow, x) });
      }
      partialEncrypt = seen.size > 0 && seen.size < specs.length;
      if (x.fullClaim === true && partialEncrypt) invalid.push('partial-not-full');
    }
  }
  const sig = JSON.stringify([x.seat, x.type, x.recipientSeat, x.suite, x.nonceRef,
    JSON.stringify(slips ?? []), fields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenEncryptions ?? {};
  if (x.encryptRef && seenRefs[x.encryptRef]) {
    if (seenRefs[x.encryptRef] === sig) duplicates = 1;
    else invalid.push('encrypt-ref-reused-different');
  }
  const queued = input.night === true || input.offline === true;
  const valid = invalid.length === 0;
  const matched = valid && !queued ? (x.type === 'summary' ? specs.length : rows.length) : 0;
  return { valid, invalid: [...new Set(invalid)], type: x.type ?? null,
    matched, partialEncrypt: valid && !queued ? partialEncrypt : false,
    rows: valid && !queued && x.type === 'detail' ? rows : [],
    summary: valid ? up.summary : null,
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
const KEYS = () => encryptionSpecs().map(s => s.nodeKey);
const ALL = () => encryptionSpecs().map(s => s.slipNo);
const E = (extra = {}, registrations = FULL(), completed) => ({
  encryption: { seat: ENCRYPT_SEAT, approverSeat: 'commander', purpose: 'reg-encrypt',
    encryptRef: 'en1', type: 'detail', recipientSeat: 'commander',
    suite: SUITES[0], keyRef: KEY_REF, keyVersion: 1, nonceRef: 'SIM-NONCE-1',
    slips: ALL(), ...extra },
  registrations, completed });
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationEncryptionGate(input);
    return { name, valid: r.valid, matched: r.matched, partialEncrypt: r.partialEncrypt,
      rowCount: r.rows.length,
      envelopesUnique: new Set(r.rows.map(x => x.envelope)).size,
      summary: r.summary, duplicates: r.duplicates, queued: r.queued,
      encrypted: r.encrypted, closed: r.closed, invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([ENCRYPT_SEAT, 'detail', 'commander', SUITES[0],
    'SIM-NONCE-1', JSON.stringify(ALL()), PAYLOAD_FIELDS.join(',')]);
  const sum = seat => ({ encryption: { seat, purpose: 'reg-encrypt', encryptRef: 'en1',
    type: 'summary', recipientSeat: 'commander', suite: SUITES[0], keyRef: KEY_REF,
    nonceRef: 'SIM-NONCE-1' }, registrations: FULL() });
  const list = [
    S('full-registered', E()),
    S('empty-unregistered', E({}, [])),
    S('all-completed', E({}, FULL(), KEYS())),
    S('frontier-completed', E({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', E({ slips: ALL().slice(0, 3) })),
    S('summary', sum(ENCRYPT_SEAT)),
    S('james-summary', sum('james')),
    S('commander-summary', sum('commander')),
    S('aes-suite', E({ suite: SUITES[1] })),
    S('recipient-self', E({ recipientSeat: 'liudi-s5' })),
    S('key-version-2', E({ keyVersion: 2 })),
    S('fields-subset', E({ fields: ['slipNo', 'state'] })),
    S('rate-boundary', E({ rateCount: 10 })),
    S('duplicate-idempotent', { ...E(), seenEncryptions: { en1: sigFull } }),
    S('night-queue', { ...E(), night: true }),
    S('offline-queue', { ...E(), offline: true }),
    S('upstream-invalid', E({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('recipient-james', E({ recipientSeat: 'james' })),
    S('recipient-public', E({ recipientSeat: 'public' })),
    S('recipient-unknown', E({ recipientSeat: 'nobody' })),
    S('suite-none', E({ suite: 'none' })),
    S('suite-weak', E({ suite: 'des-v1' })),
    S('suite-missing', (() => { const i = E(); delete i.encryption.suite; return i; })()),
    S('keyref-unknown', E({ keyRef: 'keyref:other-v9' })),
    S('keyref-missing', (() => { const i = E(); delete i.encryption.keyRef; return i; })()),
    S('keyvalue-field', E({ keyValue: 'x' })),
    S('privatekey-field', E({ privateKey: 'x' })),
    S('key-version-old', E({ keyVersion: 0 })),
    S('key-version-future', E({ keyVersion: 3 })),
    S('key-version-float', E({ keyVersion: 1.5 })),
    S('nonce-missing', (() => { const i = E(); delete i.encryption.nonceRef; return i; })()),
    S('nonce-reuse', { ...E(), priorNonces: ['SIM-NONCE-1'] }),
    S('slip-unknown', E({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', E({ slips: [ALL()[0], ALL()[0]] })),
    S('slips-missing', (() => { const i = E(); delete i.encryption.slips; return i; })()),
    S('slips-empty', E({ slips: [] })),
    S('slips-over-cap', E({ slips: [...ALL(), ALL()[0]] })),
    S('summary-with-slips', { encryption: { seat: ENCRYPT_SEAT, purpose: 'reg-encrypt',
      encryptRef: 'en1', type: 'summary', recipientSeat: 'commander', suite: SUITES[0],
      keyRef: KEY_REF, nonceRef: 'SIM-NONCE-1', slips: ALL() }, registrations: FULL() }),
    S('encrypt-seat-commander', E({ seat: 'commander' })),
    S('approver-wrong', E({ approverSeat: 'liudi-s1' })),
    S('self-approve', E({ approverSeat: ENCRYPT_SEAT })),
    S('approver-missing', (() => { const i = E(); delete i.encryption.approverSeat; return i; })()),
    S('approval-conditional', E({ approvalConditional: true })),
    S('approval-reject', E({ approvalVerdict: 'reject' })),
    S('james-detail', E({ seat: 'james' })),
    S('public-encrypt', E({ seat: 'public' })),
    S('unknown-seat', E({ seat: 'nobody' })),
    S('purpose-missing', (() => { const i = E(); delete i.encryption.purpose; return i; })()),
    S('ref-missing', (() => { const i = E(); delete i.encryption.encryptRef; return i; })()),
    S('type-invalid', E({ type: 'seal' })),
    S('field-antidupe', E({ fields: ['slipNo', 'antiDupeCode'] })),
    S('field-keyref', E({ fields: ['slipNo', 'keyRef'] })),
    S('field-evidence', E({ fields: ['slipNo', 'evidence'] })),
    S('plaintext-carry', E({ plaintext: 'x' })),
    S('rate-limit', E({ rateCount: 11 })),
    S('ref-reused-different', { ...E(), seenEncryptions: { en1: 'other-sig' } }),
    S('persist-claim', E({ persistClaim: true })),
    S('ack-claim', E({ ackClaim: true })),
    S('encrypted-claim', E({ encryptedClaim: true })),
    S('decrypted-claim', E({ decryptedClaim: true })),
    S('execute-claim', E({ doEncrypt: true })),
    S('overwrite-claim', E({ overwriteClaim: true })),
    S('delete-claim', E({ deleteClaim: true })),
    S('credential-key', { ...E(), apiToken: 'x' }),
    S('claim-closed', { ...E(), claim: 'closed' }),
    S('expected-353', { ...E(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...E(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationEncryption() {
  const specs = encryptionSpecs();
  const totalFingerprint = sha(specs.map(s => s.encryptionFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-encryption-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: ENCRYPT_FIELDS, payloadFields: PAYLOAD_FIELDS,
    encryptSeat: ENCRYPT_SEAT, recipientSeats: RECIPIENT_SEATS,
    suites: SUITES, keyRef: KEY_REF,
    keyVersionRange: [KEY_VERSION_MIN, KEY_VERSION_MAX],
    gates: ENCRYPTION_GATES, specs,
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
const BLOCKED = ['upstream-invalid', 'recipient-james', 'recipient-public',
  'recipient-unknown', 'suite-none', 'suite-weak', 'suite-missing',
  'keyref-unknown', 'keyref-missing', 'keyvalue-field', 'privatekey-field',
  'key-version-old', 'key-version-future', 'key-version-float', 'nonce-missing',
  'nonce-reuse', 'slip-unknown', 'slip-duplicate', 'slips-missing', 'slips-empty',
  'slips-over-cap', 'summary-with-slips', 'encrypt-seat-commander', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'james-detail', 'public-encrypt', 'unknown-seat', 'purpose-missing', 'ref-missing',
  'type-invalid', 'field-antidupe', 'field-keyref', 'field-evidence',
  'plaintext-carry', 'rate-limit', 'ref-reused-different', 'persist-claim',
  'ack-claim', 'encrypted-claim', 'decrypted-claim', 'execute-claim',
  'overwrite-claim', 'delete-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationEncryption(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.payloadFields.length !== 7 || d.gates.length !== 12
    || d.encryptSeat !== 'liudi-s5' || d.keyRef !== KEY_REF
    || JSON.stringify(d.suites) !== JSON.stringify(SUITES)
    || JSON.stringify(d.recipientSeats) !== JSON.stringify(RECIPIENT_SEATS)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.encryptionFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.encryptionFingerprint === s.signatureFingerprint)
    || d.specs.some(s => s.encryptSeat !== 'liudi-s5' || s.suite !== SUITES[0]))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.partialEncrypt !== partial
      || s.encrypted !== false || s.closed !== false) errs.push(n); };
  ok('full-registered', 14, false);
  ok('empty-unregistered', 14, false);
  ok('all-completed', 14, false);
  ok('frontier-completed', 14, false);
  ok('partial-three', 3, true);
  ok('summary', 14, false);
  ok('james-summary', 14, false);
  ok('commander-summary', 14, false);
  ok('aes-suite', 14, false);
  ok('recipient-self', 14, false);
  ok('key-version-2', 14, false);
  ok('fields-subset', 14, false);
  ok('rate-boundary', 14, false);
  ok('night-queue', 0, false);
  ok('offline-queue', 0, false);
  if (sc['full-registered']?.summary?.ready !== 2
    || sc['full-registered']?.summary?.['registered-waiting-deps'] !== 12
    || sc['full-registered']?.envelopesUnique !== 14
    || sc['empty-unregistered']?.summary?.unregistered !== 14
    || sc['all-completed']?.summary?.completed !== 14) errs.push('encryption-state');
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
  return `# 备份回执派单登记加密前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全量加密matched14仍encrypted=false,真登记0真加密0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。加密齐≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--encrypt', '--decrypt', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist'].includes(x))) {
    console.error('refused: precondition only, no encrypt/decrypt/register/dispatch/delete'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationEncryption();
  const errs = validateReceiptDispatchRegistrationEncryption(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-encryption-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-encryption-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
