// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记签名校验前置包(回执链14单登记记录签名校验面:谁验签谁批准/签名者与算法白名单降级挡/规范串合成摘要逐单重算对版/状态与派生状态对版/keyRef只记名不记值/签署时刻窗/签名与sigRef防重放/载荷白名单/限速/幂等/夜里离线/ack宣称,只读本地)｜输入=真调用querySpecs/receiptDispatchRegistrationQueryGate两页聚合派生逐单状态+validationSpecs指纹基底,签名为本地合成摘要无密钥无凭证值｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真验签落库、不删除、不解密、不碰凭证值、不弹卡。
// 真缺口:派单登记/总序/审计/留存/查询/导出/导入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆分/克隆/归档/恢复/快照/对比/校验各判本面——14单登记记录签名校验面此前无一处实算(校验只判候选记录逐字段必填对版,查询只判活查;签名者/算法降级/规范串改字段失效/keyRef混值/时刻窗/重放无实算);同名件施工前文件0、开关账「备份回执派单登记签名校验」命中0。本包真调用上游查询闸聚合,不复制查询/登记/校验判定、不改上游本体。签名是合成摘要,不是真HMAC/真签名,不持有任何密钥。
// 诚实口径:签名校验齐≠已验签落库≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { querySpecs, receiptDispatchRegistrationQueryGate, RESULT_FIELDS, STATES }
  from './backup-receipt-dispatch-registration-query-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
import { validationSpecs }
  from './backup-receipt-dispatch-registration-validation-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue'];
export const REGISTRAR = 'liudi-s5';
export const SIGNER_SEAT = 'liudi-s5';
export const ALGORITHMS = ['digest-sha256-v1'];
export const KEY_REF = 'keyref:liudi-s5-reg-v1';
export const TYPES = ['detail', 'summary'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const SIG_MAX_AGE_SEC = 7 * 86400, SIG_FUTURE_SKEW_SEC = 300;
export const VERIFY_AT = 1798017200; // SIM基准时刻
export const SIG_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'signerSeat', 'algorithm',
  'validationFingerprint', 'signatureFingerprint'];
export const PAYLOAD_FIELDS = RESULT_FIELDS; // 白名单7字段,不带签名/keyRef/letterRef/证据
export const RECORD_REQUIRED = ['slipNo', 'nodeKey', 'state', 'fingerprint',
  'signer', 'algorithm', 'keyRef', 'signedAt', 'sigRef', 'signature'];
export const RECORD_FIELDS = RECORD_REQUIRED; // 白名单10字段
export const SIGNATURE_GATES = [
  '验签席分级:验签只认liudi-s5/批准只认指挥官James只汇总/公开未知挡,指挥官不代验明细,自签自验逐单标记待裁',
  '签名者只认登记席liudi-s5,指挥官/James/公开/未知签名整拒',
  '算法只认digest-sha256-v1,none/md5/sha1降级整拒',
  '规范串=单号+节点+查询指纹+状态+签名者+算法+keyRef+签署时刻,合成摘要逐单重算对版,改任一字段签名失效整拒',
  '状态四态须与查询闸派生状态对版,陈旧冒充ready/completed整拒',
  'keyRef只记名keyref:liudi-s5-reg-v1,混入凭证值字段或未知keyRef整拒,载荷不外泄签名与keyRef',
  '签署时刻整数秒,不早于验签时刻7天提案,不晚于验签时刻+300秒,过期未来整拒',
  '签名32位十六进制且逐单不重,sigRef逐单不重,同签名重放到另一单整拒',
  '记录必填10字段缺失逐单具名,白名单10字段多余字段混入整拒,整批一错全拒',
  '缺单标partialVerify部分验签不冒充全量,未知单重复单整拒,单次14限速10提案',
  '同verifyRef异参复用覆盖挡,同参重复幂等只记dup不重验,载荷白名单7字段',
  '夜里离线挂队不验签,只前置不改状态不产生ack不宣称验签通过即已登记不覆盖不删原件'];
export function canonicalSignature(rec) {
  return sha(['backup-reg-sig-v1', rec.slipNo, rec.nodeKey, rec.fingerprint,
    rec.state, rec.signer, rec.algorithm, rec.keyRef, rec.signedAt].join(':')).slice(0, 32);
}
let _specs = null;
export function signatureSpecs() { if (_specs) return _specs;
  const val = Object.fromEntries(validationSpecs().map(s => [s.slipNo, s]));
  _specs = querySpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, signerSeat: SIGNER_SEAT,
      algorithm: ALGORITHMS[0], validationFingerprint: val[s.slipNo].validationFingerprint };
    spec.signatureFingerprint = sha('signature:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
function upstreamRows(registrations, completed) {
  const pages = [1, 2].map(page => receiptDispatchRegistrationQueryGate({
    query: { seat: REGISTRAR, purpose: 'signature-upstream', queryRef: 'sig-up-' + page,
      type: 'detail', page, pageSize: 10 }, registrations, completed }));
  return { valid: pages.every(p => p.valid),
    rows: pages.flatMap(p => p.rows), summary: pages[0]?.summary ?? null };
}
export function receiptDispatchRegistrationSignatureVerificationGate(input = {}) {
  const invalid = [];
  const specs = signatureSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const v = input.verify ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(v ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  if (!v.seat || !v.purpose || typeof v.purpose !== 'string' || v.purpose.length < 4
    || !v.verifyRef || !v.type || !Number.isInteger(v.verifyAt))
    invalid.push('verify-field-missing');
  if (v.type && !TYPES.includes(v.type)) invalid.push('type-invalid:' + v.type);
  if (v.seat === 'james') { if (v.type && v.type !== 'summary') invalid.push('james-summary-only'); }
  else if (v.seat === 'public') invalid.push('public-verify-denied');
  else if (v.seat && v.seat !== REGISTRAR && v.seat !== 'commander')
    invalid.push('verify-seat-unknown:' + v.seat);
  else if (v.seat === 'commander' && v.type === 'detail')
    invalid.push('verify-seat-not-registrar:commander');
  const up = upstreamRows(input.registrations, input.completed);
  if (!up.valid) invalid.push('upstream-invalid');
  const upByNo = new Map(up.rows.map(r => [r.slipNo, r]));
  if (v.type === 'detail') {
    if (!v.approverSeat) invalid.push('approver-required');
    else if (v.approverSeat === v.seat) invalid.push('self-approve-forbidden');
    else if (v.approverSeat !== 'commander')
      invalid.push('approver-not-commander:' + v.approverSeat);
    if (v.approvalConditional === true) invalid.push('approval-conditional-forbidden');
    if (v.approvalVerdict && v.approvalVerdict !== 'approve')
      invalid.push('approval-not-approve:' + v.approvalVerdict);
  }
  if ((v.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const fields = Array.isArray(v.fields) && v.fields.length ? v.fields : PAYLOAD_FIELDS;
  for (const f of fields)
    if (!PAYLOAD_FIELDS.includes(f)) invalid.push('field-not-whitelisted:' + f);
  if (v.persistClaim === true || v.registerClaim === true) invalid.push('persist-register-forbidden');
  if (v.deleteClaim === true) invalid.push('delete-forbidden');
  if (v.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (v.ackClaim === true) invalid.push('ack-forbidden');
  if (v.closedClaim === true || v.verifiedClaim === true || v.effectiveClaim === true
    || v.registeredClaim === true || v.fourEvidenceClaim === true || v.fullClaim === true)
    invalid.push('claim-forbidden');
  if (v.executeClaim === true) invalid.push('execute-forbidden');
  const records = Array.isArray(v.records) ? v.records : null;
  let partialVerify = false, selfVerified = 0;
  const rows = [];
  if (v.type === 'summary') {
    if (records && records.length) invalid.push('summary-with-records');
  } else if (v.type === 'detail') {
    if (!records) invalid.push('records-required');
    else if (!records.length) invalid.push('records-empty');
    else {
      if (records.length > SLIP_CAP) invalid.push('records-over-cap:' + records.length);
      const seenSlips = new Set(), seenSigs = new Set(), seenSigRefs = new Set();
      for (const rec of records) {
        const tag = rec?.slipNo ?? '?';
        if (!rec || typeof rec !== 'object') { invalid.push('record-not-object'); continue; }
        for (const k of Object.keys(rec)) {
          if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-record-field:' + tag + ':' + k);
          else if (!RECORD_FIELDS.includes(k)) invalid.push('record-field-not-whitelisted:' + tag + ':' + k);
        }
        for (const f of RECORD_REQUIRED)
          if (rec[f] === undefined || rec[f] === null || rec[f] === '')
            invalid.push('record-field-missing:' + tag + ':' + f);
        if (rec.slipNo && !byNo[rec.slipNo]) { invalid.push('unknown-slip:' + rec.slipNo); continue; }
        if (rec.slipNo && seenSlips.has(rec.slipNo)) { invalid.push('slip-duplicate:' + rec.slipNo); continue; }
        if (rec.slipNo) seenSlips.add(rec.slipNo);
        const spec = byNo[rec.slipNo], upRow = upByNo.get(rec.slipNo);
        if (spec && rec.nodeKey && rec.nodeKey !== spec.nodeKey)
          invalid.push('nodekey-mismatch:' + tag);
        if (rec.signer && rec.signer !== SIGNER_SEAT)
          invalid.push('signer-not-registrar:' + tag + ':' + rec.signer);
        if (rec.signer === v.seat) selfVerified++;
        if (rec.algorithm && !ALGORITHMS.includes(rec.algorithm))
          invalid.push('algorithm-downgrade:' + tag + ':' + rec.algorithm);
        if (rec.keyRef && rec.keyRef !== KEY_REF)
          invalid.push('keyref-unknown:' + tag);
        if (rec.state && !STATES.includes(rec.state))
          invalid.push('state-invalid:' + tag + ':' + rec.state);
        else if (upRow && rec.state && rec.state !== upRow.state)
          invalid.push('state-stale:' + tag + ':' + rec.state + '!=' + upRow.state);
        if (upRow && rec.fingerprint && rec.fingerprint !== upRow.fingerprint)
          invalid.push('fingerprint-mismatch:' + tag);
        if (rec.signedAt !== undefined) {
          if (!Number.isInteger(rec.signedAt)) invalid.push('signedat-not-integer:' + tag);
          else if (Number.isInteger(v.verifyAt)) {
            if (rec.signedAt < v.verifyAt - SIG_MAX_AGE_SEC) invalid.push('signature-expired:' + tag);
            if (rec.signedAt > v.verifyAt + SIG_FUTURE_SKEW_SEC) invalid.push('signature-future:' + tag);
          }
        }
        if (rec.signature) {
          if (!/^[0-9a-f]{32}$/.test(rec.signature)) invalid.push('signature-format:' + tag);
          else if (rec.signature !== canonicalSignature(rec))
            invalid.push('signature-mismatch:' + tag);
          if (seenSigs.has(rec.signature)) invalid.push('signature-replay:' + tag);
          seenSigs.add(rec.signature);
        }
        if (rec.sigRef) {
          if (seenSigRefs.has(rec.sigRef)) invalid.push('sigref-duplicate:' + rec.sigRef);
          seenSigRefs.add(rec.sigRef);
        }
        if (spec) rows.push({ seq: spec.seq, slipNo: spec.slipNo, nodeKey: spec.nodeKey,
          frontier: spec.frontier, expectedReceipts: spec.expectedReceipts,
          state: upRow?.state ?? null, fingerprint: upRow?.fingerprint ?? null });
      }
      partialVerify = seenSlips.size > 0 && seenSlips.size < specs.length;
      if (v.fullClaim === true && partialVerify) invalid.push('partial-not-full');
    }
  }
  const sig = JSON.stringify([v.seat, v.type,
    JSON.stringify((records ?? []).map(r => r?.slipNo ?? '')), fields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenVerifications ?? {};
  if (v.verifyRef && seenRefs[v.verifyRef]) {
    if (seenRefs[v.verifyRef] === sig) duplicates = 1;
    else invalid.push('verify-ref-reused-different');
  }
  const queued = input.night === true || input.offline === true;
  const valid = invalid.length === 0;
  const matched = valid && !queued ? (v.type === 'summary' ? specs.length : rows.length) : 0;
  return { valid, invalid: [...new Set(invalid)], type: v.type ?? null,
    matched, partialVerify: valid && !queued ? partialVerify : false,
    selfVerified: valid && !queued ? selfVerified : 0,
    rows: valid && !queued && v.type === 'detail' ? rows : [],
    summary: valid ? up.summary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    verified: false, registered: false, ackProduced: false, stateMutated: false,
    credentialTouched: false,
    dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const FULL = () => REG(registrationSpecs());
const KEYS = () => signatureSpecs().map(s => s.nodeKey);
function recordsFor(registrations, completed, pick) {
  const up = upstreamRows(registrations, completed);
  const rows = pick ? up.rows.filter(r => pick.includes(r.slipNo)) : up.rows;
  return rows.map(r => { const rec = { slipNo: r.slipNo, nodeKey: r.nodeKey,
    state: r.state, fingerprint: r.fingerprint, signer: SIGNER_SEAT,
    algorithm: ALGORITHMS[0], keyRef: KEY_REF, signedAt: VERIFY_AT - 3600,
    sigRef: 'SIM-SIG-' + r.slipNo };
    rec.signature = canonicalSignature(rec); return rec; });
}
const V = (extra = {}, registrations = FULL(), completed) => ({
  verify: { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-sigverify',
    verifyRef: 'sv1', type: 'detail', verifyAt: VERIFY_AT,
    records: recordsFor(registrations, completed), ...extra },
  registrations, completed });
const resign = rec => { rec.signature = canonicalSignature(rec); return rec; };
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationSignatureVerificationGate(input);
    return { name, valid: r.valid, matched: r.matched, partialVerify: r.partialVerify,
      selfVerified: r.selfVerified, rowCount: r.rows.length, summary: r.summary,
      duplicates: r.duplicates, queued: r.queued,
      verified: r.verified, closed: r.closed, invalid: r.invalid.slice(0, 3) }; };
  const all = signatureSpecs().map(s => s.slipNo);
  const mut = (fn, registrations = FULL(), completed) => {
    const input = V({}, registrations, completed); fn(input.verify.records); return input; };
  const sigFull = JSON.stringify([REGISTRAR, 'detail', JSON.stringify(all), PAYLOAD_FIELDS.join(',')]);
  const list = [
    S('full-registered', V()),
    S('empty-unregistered', V({}, [])),
    S('all-completed', V({}, FULL(), KEYS())),
    S('frontier-completed', V({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', (() => { const i = V(); i.verify.records = i.verify.records.slice(0, 3); return i; })()),
    S('summary', { verify: { seat: REGISTRAR, purpose: 'reg-sigverify', verifyRef: 'sv1', type: 'summary', verifyAt: VERIFY_AT }, registrations: FULL() }),
    S('james-summary', { verify: { seat: 'james', purpose: 'reg-sigverify', verifyRef: 'sv1', type: 'summary', verifyAt: VERIFY_AT }, registrations: FULL() }),
    S('commander-summary', { verify: { seat: 'commander', purpose: 'reg-sigverify', verifyRef: 'sv1', type: 'summary', verifyAt: VERIFY_AT }, registrations: FULL() }),
    S('fields-subset', V({ fields: ['slipNo', 'state'] })),
    S('rate-boundary', V({ rateCount: 10 })),
    S('signedat-boundary', mut(rs => rs.forEach(r => { r.signedAt = VERIFY_AT - SIG_MAX_AGE_SEC; resign(r); }))),
    S('duplicate-idempotent', { ...V(), seenVerifications: { sv1: sigFull } }),
    S('night-queue', { ...V(), night: true }),
    S('offline-queue', { ...V(), offline: true }),
    S('upstream-invalid', V({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
  ];
  for (const f of RECORD_REQUIRED)
    list.push(S('missing-' + f, mut(rs => { delete rs[0][f]; })));
  list.push(
    S('slip-unknown', mut(rs => { rs[0].slipNo = 'S5-ORD-099'; })),
    S('nodekey-mismatch', mut(rs => { rs[0].nodeKey = 'wrong-node'; resign(rs[0]); })),
    S('signer-commander', mut(rs => { rs[0].signer = 'commander'; resign(rs[0]); })),
    S('signer-james', mut(rs => { rs[0].signer = 'james'; resign(rs[0]); })),
    S('signer-public', mut(rs => { rs[0].signer = 'public'; resign(rs[0]); })),
    S('algorithm-none', mut(rs => { rs[0].algorithm = 'none'; resign(rs[0]); })),
    S('algorithm-md5', mut(rs => { rs[0].algorithm = 'md5'; resign(rs[0]); })),
    S('algorithm-sha1', mut(rs => { rs[0].algorithm = 'sha1'; resign(rs[0]); })),
    S('keyref-unknown', mut(rs => { rs[0].keyRef = 'keyref:other-v9'; resign(rs[0]); })),
    S('keyvalue-field', mut(rs => { rs[0].keyValue = 'x'; })),
    S('privatekey-field', mut(rs => { rs[0].privateKey = 'x'; })),
    S('state-stale-ready', mut(rs => { const r = rs.find(x => x.state === 'registered-waiting-deps'); r.state = 'ready'; resign(r); })),
    S('state-stale-completed', mut(rs => { rs[0].state = 'completed'; resign(rs[0]); })),
    S('state-invalid', mut(rs => { rs[0].state = 'done'; resign(rs[0]); })),
    S('fingerprint-mismatch', mut(rs => { rs[0].fingerprint = 'deadbeef0000'; resign(rs[0]); })),
    S('signature-tampered', mut(rs => { rs[0].signature = '0'.repeat(32); })),
    S('signature-format', mut(rs => { rs[0].signature = 'xyz'; })),
    S('signature-replay', mut(rs => { rs[1].signature = rs[0].signature; })),
    S('sigref-duplicate', mut(rs => { rs[1].sigRef = rs[0].sigRef; })),
    S('signedat-expired', mut(rs => { rs[0].signedAt = VERIFY_AT - SIG_MAX_AGE_SEC - 1; resign(rs[0]); })),
    S('signedat-future', mut(rs => { rs[0].signedAt = VERIFY_AT + SIG_FUTURE_SKEW_SEC + 1; resign(rs[0]); })),
    S('signedat-float', mut(rs => { rs[0].signedAt = VERIFY_AT - 0.5; resign(rs[0]); })),
    S('record-field-antidupe', mut(rs => { rs[0].antiDupeCode = 'x'; })),
    S('record-field-evidence', mut(rs => { rs[0].evidence = 'x'; })),
    S('record-field-letterref', mut(rs => { rs[0].letterRef = 'x'; })),
    S('slip-duplicate', mut(rs => { rs[1] = { ...rs[0], sigRef: 'SIM-SIG-DUP' }; })),
    S('records-missing', { verify: { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-sigverify', verifyRef: 'sv1', type: 'detail', verifyAt: VERIFY_AT }, registrations: FULL() }),
    S('records-empty', V({ records: [] })),
    S('records-over-cap', mut(rs => { rs.push({ ...rs[0], sigRef: 'SIM-SIG-EXTRA' }); })),
    S('summary-with-records', { verify: { seat: REGISTRAR, purpose: 'reg-sigverify', verifyRef: 'sv1', type: 'summary', verifyAt: VERIFY_AT, records: recordsFor(FULL()) }, registrations: FULL() }),
    S('verify-seat-commander', V({ seat: 'commander' })),
    S('approver-wrong', V({ approverSeat: 'liudi-s1' })),
    S('self-approve', V({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = V(); delete i.verify.approverSeat; return i; })()),
    S('approval-conditional', V({ approvalConditional: true })),
    S('approval-reject', V({ approvalVerdict: 'reject' })),
    S('james-detail', V({ seat: 'james' })),
    S('public-verify', V({ seat: 'public' })),
    S('unknown-seat', V({ seat: 'nobody' })),
    S('purpose-missing', (() => { const i = V(); delete i.verify.purpose; return i; })()),
    S('ref-missing', (() => { const i = V(); delete i.verify.verifyRef; return i; })()),
    S('verifyat-missing', (() => { const i = V(); delete i.verify.verifyAt; return i; })()),
    S('type-invalid', V({ type: 'check' })),
    S('field-signature', V({ fields: ['slipNo', 'signature'] })),
    S('field-keyref', V({ fields: ['slipNo', 'keyRef'] })),
    S('rate-limit', V({ rateCount: 11 })),
    S('ref-reused-different', { ...V(), seenVerifications: { sv1: 'other-sig' } }),
    S('persist-claim', V({ persistClaim: true })),
    S('ack-claim', V({ ackClaim: true })),
    S('verified-claim', V({ verifiedClaim: true })),
    S('execute-claim', V({ executeClaim: true })),
    S('overwrite-claim', V({ overwriteClaim: true })),
    S('delete-claim', V({ deleteClaim: true })),
    S('credential-key', { ...V(), apiToken: 'x' }),
    S('claim-closed', { ...V(), claim: 'closed' }),
    S('expected-353', { ...V(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...V(), claims: { ledgerAdditive: true } }),
  );
  return list;
}
export async function buildReceiptDispatchRegistrationSignatureVerification() {
  const specs = signatureSpecs();
  const totalFingerprint = sha(specs.map(s => s.signatureFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-signature-verification-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: SIG_FIELDS, payloadFields: PAYLOAD_FIELDS,
    recordRequired: RECORD_REQUIRED, recordFields: RECORD_FIELDS,
    signerSeat: SIGNER_SEAT, algorithms: ALGORITHMS, keyRef: KEY_REF,
    gates: SIGNATURE_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, verified: 0, dispatched: 0, receipts: 0,
      counted: 0, accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false, verified: false,
      cardShown: false, remoteWritten: false, decrypted: false,
      mounted: false, workflowModified: false, credentialTouched: false,
      deployed: false, accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid',
  ...RECORD_REQUIRED.map(f => 'missing-' + f),
  'slip-unknown', 'nodekey-mismatch', 'signer-commander', 'signer-james', 'signer-public',
  'algorithm-none', 'algorithm-md5', 'algorithm-sha1', 'keyref-unknown',
  'keyvalue-field', 'privatekey-field', 'state-stale-ready', 'state-stale-completed',
  'state-invalid', 'fingerprint-mismatch', 'signature-tampered', 'signature-format',
  'signature-replay', 'sigref-duplicate', 'signedat-expired', 'signedat-future',
  'signedat-float', 'record-field-antidupe', 'record-field-evidence',
  'record-field-letterref', 'slip-duplicate', 'records-missing', 'records-empty',
  'records-over-cap', 'summary-with-records', 'verify-seat-commander', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'james-detail', 'public-verify', 'unknown-seat', 'purpose-missing', 'ref-missing',
  'verifyat-missing', 'type-invalid', 'field-signature', 'field-keyref', 'rate-limit',
  'ref-reused-different', 'persist-claim', 'ack-claim', 'verified-claim',
  'execute-claim', 'overwrite-claim', 'delete-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationSignatureVerification(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.payloadFields.length !== 7 || d.recordRequired.length !== 10
    || d.recordFields.length !== 10 || d.gates.length !== 12
    || d.signerSeat !== 'liudi-s5' || d.keyRef !== KEY_REF
    || JSON.stringify(d.algorithms) !== JSON.stringify(ALGORITHMS)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.signatureFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.signatureFingerprint === s.validationFingerprint)
    || d.specs.some(s => s.signerSeat !== 'liudi-s5' || s.algorithm !== 'digest-sha256-v1'))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.partialVerify !== partial
      || s.verified !== false || s.closed !== false) errs.push(n); };
  ok('full-registered', 14, false);
  ok('empty-unregistered', 14, false);
  ok('all-completed', 14, false);
  ok('frontier-completed', 14, false);
  ok('partial-three', 3, true);
  ok('summary', 14, false);
  ok('james-summary', 14, false);
  ok('commander-summary', 14, false);
  ok('fields-subset', 14, false);
  ok('rate-boundary', 14, false);
  ok('signedat-boundary', 14, false);
  ok('night-queue', 0, false);
  ok('offline-queue', 0, false);
  if (sc['full-registered']?.summary?.ready !== 2
    || sc['full-registered']?.summary?.['registered-waiting-deps'] !== 12
    || sc['full-registered']?.selfVerified !== 14
    || sc['empty-unregistered']?.summary?.unregistered !== 14
    || sc['all-completed']?.summary?.completed !== 14) errs.push('signature-state');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.verified !== 0
    || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执派单登记签名校验前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全量签名校验matched14仍verified=false,真登记0真验签0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。签名校验齐≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--verify', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--sign'].includes(x))) {
    console.error('refused: precondition only, no verify-persist/sign/register/dispatch/delete'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationSignatureVerification();
  const errs = validateReceiptDispatchRegistrationSignatureVerification(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-signature-verification-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-signature-verification-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
