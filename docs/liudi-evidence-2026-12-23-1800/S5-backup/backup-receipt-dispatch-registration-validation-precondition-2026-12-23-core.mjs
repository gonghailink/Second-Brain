// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记校验前置包(回执链14单登记候选记录逐字段校验面:谁校验谁批准/必填缺失逐单具名/单号节点预期指纹对版/状态与派生状态对版陈旧冒充挡/letterRef必填不重/多余字段混入/整批一错全拒/部分校验标记/载荷白名单/限速/幂等/夜里离线/ack宣称,只读本地)｜输入=真调用querySpecs/receiptDispatchRegistrationQueryGate两页聚合派生逐单状态+compareSpecs指纹基底｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真校验落库、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:派单登记/总序/审计/留存/查询/导出/导入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆分/克隆/归档/恢复/快照/对比各判本面——14单登记候选记录逐字段校验面此前无一处实算(查询只判活查返回,导入只判入包对版,对比只判两快照跃迁;候选记录必填/对版/陈旧状态/letterRef不重/整批全拒无实算);同名件施工前文件0、开关账「备份回执派单登记校验」命中0。本包真调用上游查询闸聚合,不复制查询/登记判定、不改上游本体。
// 诚实口径:校验齐≠已校验落库≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { querySpecs, receiptDispatchRegistrationQueryGate, RESULT_FIELDS, STATES }
  from './backup-receipt-dispatch-registration-query-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
import { compareSpecs }
  from './backup-receipt-dispatch-registration-compare-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const REGISTRAR = 'liudi-s5';
export const TYPES = ['detail', 'summary'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const VALIDATION_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'registrarSeat', 'rulerSeat',
  'compareFingerprint', 'validationFingerprint'];
export const PAYLOAD_FIELDS = RESULT_FIELDS; // 白名单7字段
export const RECORD_REQUIRED = ['slipNo', 'nodeKey', 'expectedReceipts', 'state', 'fingerprint', 'letterRef'];
export const RECORD_FIELDS = ['seq', 'slipNo', 'nodeKey', 'frontier', 'expectedReceipts', 'state', 'fingerprint', 'letterRef']; // 白名单8字段
export const VALIDATION_GATES = [
  '校验席分级:校验只认liudi-s5/批准只认指挥官James只汇总/公开未知挡,指挥官不代校验明细',
  '候选记录必填6字段slipNo/nodeKey/expectedReceipts/state/fingerprint/letterRef,缺失逐单具名整批全拒',
  '单号/节点/预期回执/指纹逐单与上游查询派生行对版,不对版逐单具名整拒',
  '状态四态须与派生状态对版,陈旧冒充ready/completed整拒不猜',
  'letterRef必填且整批不重,复用同一信引用冒充多单整拒',
  '记录白名单8字段不带防重码与三钉与证据与价格,多余字段混入整拒',
  '缺单标partialValidate部分校验不冒充全量,未知单重复单整拒,整批一错全拒不部分放行',
  '呈递预期合计与实算对版,全量合计326不与台账27混计353整拒',
  '同validateRef异参复用覆盖挡,同参重复幂等只记dup不重校验',
  '校验不落库不登记不覆盖不删原件,落库/登记/删除宣称整拒',
  '载荷白名单7字段不带防重码与三钉与letterRef与证据',
  '夜里离线挂队不校验,单次14限速10提案,只前置不改状态不产生ack不宣称已校验销账'];
let _specs = null;
export function validationSpecs() { if (_specs) return _specs;
  const cmp = Object.fromEntries(compareSpecs().map(s => [s.slipNo, s]));
  _specs = querySpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, registrarSeat: s.registrarSeat,
      rulerSeat: s.rulerSeat, compareFingerprint: cmp[s.slipNo].compareFingerprint };
    spec.validationFingerprint = sha('validation:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
function upstreamRows(registrations, completed) {
  const pages = [1, 2].map(page => receiptDispatchRegistrationQueryGate({
    query: { seat: REGISTRAR, purpose: 'validation-upstream', queryRef: 'val-up-' + page,
      type: 'detail', page, pageSize: 10 }, registrations, completed }));
  return { valid: pages.every(p => p.valid),
    rows: pages.flatMap(p => p.rows), summary: pages[0]?.summary ?? null };
}
export function receiptDispatchRegistrationValidationGate(input = {}) {
  const invalid = [];
  const specs = validationSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const v = input.validate ?? {};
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
    || !v.validateRef || !v.type) invalid.push('validate-field-missing');
  if (v.type && !TYPES.includes(v.type)) invalid.push('type-invalid:' + v.type);
  if (v.seat === 'james') { if (v.type && v.type !== 'summary') invalid.push('james-summary-only'); }
  else if (v.seat === 'public') invalid.push('public-validation-denied');
  else if (v.seat && v.seat !== REGISTRAR && v.seat !== 'commander')
    invalid.push('validation-seat-unknown:' + v.seat);
  else if (v.seat === 'commander' && v.type === 'detail')
    invalid.push('validation-seat-not-registrar:commander');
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
  if (v.closedClaim === true || v.validatedClaim === true || v.effectiveClaim === true
    || v.registeredClaim === true || v.fourEvidenceClaim === true || v.fullClaim === true)
    invalid.push('claim-forbidden');
  if (v.executeClaim === true) invalid.push('execute-forbidden');
  const records = Array.isArray(v.records) ? v.records : null;
  let partialValidate = false, expectedSum = 0;
  const rows = [];
  if (v.type === 'summary') {
    if (records && records.length) invalid.push('summary-with-records');
  } else if (v.type === 'detail') {
    if (!records) invalid.push('records-required');
    else if (!records.length) invalid.push('records-empty');
    else {
      if (records.length > SLIP_CAP) invalid.push('records-over-cap:' + records.length);
      const seenSlips = new Set(), seenLetters = new Set();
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
        if (rec.letterRef) {
          if (seenLetters.has(rec.letterRef)) invalid.push('letter-ref-duplicate:' + rec.letterRef);
          seenLetters.add(rec.letterRef);
        }
        const spec = byNo[rec.slipNo], upRow = upByNo.get(rec.slipNo);
        if (spec && rec.nodeKey && rec.nodeKey !== spec.nodeKey)
          invalid.push('nodekey-mismatch:' + tag);
        if (spec && rec.seq !== undefined && rec.seq !== spec.seq)
          invalid.push('seq-mismatch:' + tag);
        if (spec && rec.frontier !== undefined && rec.frontier !== spec.frontier)
          invalid.push('frontier-mismatch:' + tag);
        if (spec && rec.expectedReceipts !== undefined && rec.expectedReceipts !== spec.expectedReceipts)
          invalid.push('expected-mismatch:' + tag);
        if (rec.state && !STATES.includes(rec.state))
          invalid.push('state-invalid:' + tag + ':' + rec.state);
        else if (upRow && rec.state && rec.state !== upRow.state)
          invalid.push('state-stale:' + tag + ':' + rec.state + '!=' + upRow.state);
        if (upRow && rec.fingerprint && rec.fingerprint !== upRow.fingerprint)
          invalid.push('fingerprint-mismatch:' + tag);
        if (spec) { expectedSum += spec.expectedReceipts;
          rows.push({ seq: spec.seq, slipNo: spec.slipNo, nodeKey: spec.nodeKey,
            frontier: spec.frontier, expectedReceipts: spec.expectedReceipts,
            state: upRow?.state ?? null, fingerprint: upRow?.fingerprint ?? null }); }
      }
      partialValidate = seenSlips.size > 0 && seenSlips.size < specs.length;
      if (v.fullClaim === true && partialValidate) invalid.push('partial-not-full');
    }
  }
  if (v.presentedExpectedSum !== undefined && v.presentedExpectedSum !== expectedSum)
    invalid.push('presented-expected-sum-mismatch:' + v.presentedExpectedSum + '!=' + expectedSum);
  const sig = JSON.stringify([v.seat, v.type,
    JSON.stringify((records ?? []).map(r => r?.slipNo ?? '')), fields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenValidations ?? {};
  if (v.validateRef && seenRefs[v.validateRef]) {
    if (seenRefs[v.validateRef] === sig) duplicates = 1;
    else invalid.push('validate-ref-reused-different');
  }
  const queued = input.night === true || input.offline === true;
  const valid = invalid.length === 0;
  const matched = valid && !queued ? (v.type === 'summary' ? specs.length : rows.length) : 0;
  return { valid, invalid: [...new Set(invalid)], type: v.type ?? null,
    matched, expectedSum: valid && !queued && v.type === 'detail' ? expectedSum : 0,
    partialValidate: valid && !queued ? partialValidate : false,
    rows: valid && !queued && v.type === 'detail' ? rows : [],
    summary: valid ? up.summary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    validated: false, registered: false, ackProduced: false, stateMutated: false,
    dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const FULL = () => REG(registrationSpecs());
const KEYS = () => validationSpecs().map(s => s.nodeKey);
function recordsFor(registrations, completed, pick) {
  const up = upstreamRows(registrations, completed);
  const rows = pick ? up.rows.filter(r => pick.includes(r.slipNo)) : up.rows;
  return rows.map(r => ({ seq: r.seq, slipNo: r.slipNo, nodeKey: r.nodeKey,
    frontier: r.frontier, expectedReceipts: r.expectedReceipts, state: r.state,
    fingerprint: r.fingerprint, letterRef: 'SIM-VAL-' + r.slipNo }));
}
const V = (extra = {}, registrations = FULL(), completed) => ({
  validate: { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-validation',
    validateRef: 'v1', type: 'detail', records: recordsFor(registrations, completed), ...extra },
  registrations, completed });
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationValidationGate(input);
    return { name, valid: r.valid, matched: r.matched, expectedSum: r.expectedSum,
      partialValidate: r.partialValidate, rowCount: r.rows.length, summary: r.summary,
      duplicates: r.duplicates, queued: r.queued,
      validated: r.validated, closed: r.closed, invalid: r.invalid.slice(0, 3) }; };
  const all = validationSpecs().map(s => s.slipNo);
  const mut = (fn, registrations = FULL(), completed) => {
    const input = V({}, registrations, completed); fn(input.validate.records); return input; };
  const sigFull = JSON.stringify([REGISTRAR, 'detail', JSON.stringify(all), PAYLOAD_FIELDS.join(',')]);
  const list = [
    S('full-registered', V()),
    S('empty-unregistered', V({}, [])),
    S('all-completed', V({}, FULL(), KEYS())),
    S('frontier-completed', V({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', (() => { const i = V(); i.validate.records = i.validate.records.slice(0, 3); return i; })()),
    S('summary', { validate: { seat: REGISTRAR, purpose: 'reg-validation', validateRef: 'v1', type: 'summary' }, registrations: FULL() }),
    S('james-summary', { validate: { seat: 'james', purpose: 'reg-validation', validateRef: 'v1', type: 'summary' }, registrations: FULL() }),
    S('commander-summary', { validate: { seat: 'commander', purpose: 'reg-validation', validateRef: 'v1', type: 'summary' }, registrations: FULL() }),
    S('fields-subset', V({ fields: ['slipNo', 'state'] })),
    S('rate-boundary', V({ rateCount: 10 })),
    S('presented-sum-ok', V({ presentedExpectedSum: 326 })),
    S('duplicate-idempotent', { ...V(), seenValidations: { v1: sigFull } }),
    S('night-queue', { ...V(), night: true }),
    S('offline-queue', { ...V(), offline: true }),
    S('upstream-invalid', V({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
  ];
  for (const f of RECORD_REQUIRED)
    list.push(S('missing-' + f, mut(rs => { delete rs[0][f]; })));
  list.push(
    S('slip-unknown', mut(rs => { rs[0].slipNo = 'S5-ORD-099'; })),
    S('nodekey-mismatch', mut(rs => { rs[0].nodeKey = 'wrong-node'; })),
    S('seq-mismatch', mut(rs => { rs[0].seq = 99; })),
    S('frontier-mismatch', mut(rs => { rs[0].frontier = !rs[0].frontier; })),
    S('expected-mismatch', mut(rs => { rs[0].expectedReceipts += 1; })),
    S('state-stale-ready', mut(rs => { const r = rs.find(x => x.state === 'registered-waiting-deps'); r.state = 'ready'; })),
    S('state-stale-completed', mut(rs => { rs[0].state = 'completed'; })),
    S('state-invalid', mut(rs => { rs[0].state = 'done'; })),
    S('fingerprint-mismatch', mut(rs => { rs[0].fingerprint = 'deadbeef0000'; })),
    S('letter-ref-duplicate', mut(rs => { rs[1].letterRef = rs[0].letterRef; })),
    S('record-field-antidupe', mut(rs => { rs[0].antiDupeCode = 'x'; })),
    S('record-field-evidence', mut(rs => { rs[0].evidence = 'x'; })),
    S('record-field-price', mut(rs => { rs[0].price = 1; })),
    S('slip-duplicate', mut(rs => { rs[1] = { ...rs[0], letterRef: 'SIM-VAL-DUP' }; })),
    S('records-missing', { validate: { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-validation', validateRef: 'v1', type: 'detail' }, registrations: FULL() }),
    S('records-empty', V({ records: [] })),
    S('records-over-cap', mut(rs => { rs.push({ ...rs[0], letterRef: 'SIM-VAL-EXTRA' }); })),
    S('summary-with-records', { validate: { seat: REGISTRAR, purpose: 'reg-validation', validateRef: 'v1', type: 'summary', records: recordsFor(FULL()) }, registrations: FULL() }),
    S('presented-sum-mismatch', V({ presentedExpectedSum: 353 })),
    S('validation-seat-commander', V({ seat: 'commander' })),
    S('approver-wrong', V({ approverSeat: 'liudi-s1' })),
    S('self-approve', V({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = V(); delete i.validate.approverSeat; return i; })()),
    S('approval-conditional', V({ approvalConditional: true })),
    S('approval-reject', V({ approvalVerdict: 'reject' })),
    S('james-detail', V({ seat: 'james' })),
    S('public-validation', V({ seat: 'public' })),
    S('unknown-seat', V({ seat: 'nobody' })),
    S('purpose-missing', (() => { const i = V(); delete i.validate.purpose; return i; })()),
    S('ref-missing', (() => { const i = V(); delete i.validate.validateRef; return i; })()),
    S('type-invalid', V({ type: 'check' })),
    S('field-antidupe', V({ fields: ['slipNo', 'antiDupeCode'] })),
    S('field-evidence', V({ fields: ['slipNo', 'evidence'] })),
    S('rate-limit', V({ rateCount: 11 })),
    S('ref-reused-different', { ...V(), seenValidations: { v1: 'other-sig' } }),
    S('persist-claim', V({ persistClaim: true })),
    S('ack-claim', V({ ackClaim: true })),
    S('validated-claim', V({ validatedClaim: true })),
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
export async function buildReceiptDispatchRegistrationValidation() {
  const specs = validationSpecs();
  const totalFingerprint = sha(specs.map(s => s.validationFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-validation-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: VALIDATION_FIELDS, payloadFields: PAYLOAD_FIELDS,
    recordRequired: RECORD_REQUIRED, recordFields: RECORD_FIELDS, gates: VALIDATION_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, validated: 0, dispatched: 0, receipts: 0,
      counted: 0, accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false, validated: false,
      cardShown: false, remoteWritten: false, decrypted: false,
      mounted: false, workflowModified: false, credentialTouched: false,
      deployed: false, accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid',
  ...RECORD_REQUIRED.map(f => 'missing-' + f),
  'slip-unknown', 'nodekey-mismatch', 'seq-mismatch', 'frontier-mismatch',
  'expected-mismatch', 'state-stale-ready', 'state-stale-completed', 'state-invalid',
  'fingerprint-mismatch', 'letter-ref-duplicate', 'record-field-antidupe',
  'record-field-evidence', 'record-field-price', 'slip-duplicate', 'records-missing',
  'records-empty', 'records-over-cap', 'summary-with-records', 'presented-sum-mismatch',
  'validation-seat-commander', 'approver-wrong', 'self-approve', 'approver-missing',
  'approval-conditional', 'approval-reject', 'james-detail', 'public-validation',
  'unknown-seat', 'purpose-missing', 'ref-missing', 'type-invalid', 'field-antidupe',
  'field-evidence', 'rate-limit', 'ref-reused-different', 'persist-claim', 'ack-claim',
  'validated-claim', 'execute-claim', 'overwrite-claim', 'delete-claim',
  'credential-key', 'claim-closed', 'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationValidation(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.payloadFields.length !== 7 || d.recordRequired.length !== 6
    || d.recordFields.length !== 8 || d.gates.length !== 12
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.validationFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.validationFingerprint === s.compareFingerprint)
    || d.specs.some(s => s.registrarSeat !== 'liudi-s5' || s.rulerSeat !== 'commander'))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, sum, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.expectedSum !== sum
      || s.partialValidate !== partial || s.validated !== false || s.closed !== false)
      errs.push(n); };
  ok('full-registered', 14, 326, false);
  ok('empty-unregistered', 14, 326, false);
  ok('all-completed', 14, 326, false);
  ok('frontier-completed', 14, 326, false);
  ok('partial-three', 3, sc['partial-three']?.expectedSum, true);
  ok('summary', 14, 0, false);
  ok('james-summary', 14, 0, false);
  ok('commander-summary', 14, 0, false);
  ok('fields-subset', 14, 326, false);
  ok('rate-boundary', 14, 326, false);
  ok('presented-sum-ok', 14, 326, false);
  ok('night-queue', 0, 0, false);
  ok('offline-queue', 0, 0, false);
  if (sc['full-registered']?.summary?.ready !== 2
    || sc['full-registered']?.summary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered']?.summary?.unregistered !== 14
    || sc['all-completed']?.summary?.completed !== 14
    || !(sc['partial-three']?.expectedSum > 0 && sc['partial-three']?.expectedSum < 326))
    errs.push('validation-state');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.validated !== 0
    || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执派单登记校验前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全量候选记录校验matched14合计326仍validated=false,真登记0真校验0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。校验齐≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--validate', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist'].includes(x))) {
    console.error('refused: precondition only, no validate-persist/register/dispatch/delete'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationValidation();
  const errs = validateReceiptDispatchRegistrationValidation(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-validation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-validation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched},sum=${s.expectedSum}`) }));
  process.exit(1); // 四证0/4报警态
}
