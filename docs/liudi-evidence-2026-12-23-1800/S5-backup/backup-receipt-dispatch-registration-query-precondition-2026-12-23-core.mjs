// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记查询前置包(回执链14单登记查询面:谁查明细vs只汇总/汇总明细按单按状态各返回什么/结果白名单防防重码与三钉与证据外泄/逐单状态由登记闸真调用派生/分页限速/未知单状态整拒/查询不改状态不产生ack/重复幂等/夜里离线挂队,只读本地)｜输入=真调用registrationSpecs/receiptDispatchRegistrationGate｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真查询、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:派单登记只判14单规格与ready2、登记总序只判登记先后、登记审计只判14登记事件覆盖、
// 登记留存只判保留时钟——14单登记查询面此前无一处实算;同名件施工前文件0、
// 开关账「备份回执派单登记查询」命中0。本包真调用上游登记闸派生状态,不复制登记判定、不改上游本体。
// 诚实口径:查询齐≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);executable恒false;
// 席位不一致6封待指挥官裁不擅自合并;证据只记面名不记凭证值;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { registrationSpecs, receiptDispatchRegistrationGate }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const REGISTRAR = 'liudi-s5';
export const PAGE_CAP = 10, RATE_LIMIT = 60; // 提案:单页上限10/限速60次
export const QUERY_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'registrarSeat', 'rulerSeat',
  'registrationFingerprint', 'queryFingerprint'];
export const RESULT_FIELDS = ['seq', 'slipNo', 'nodeKey', 'frontier',
  'expectedReceipts', 'state', 'fingerprint']; // 白名单7字段,不带antiDupeCode/三钉/letterRef/证据
export const STATES = ['unregistered', 'ready', 'registered-waiting-deps', 'completed'];
export const QUERY_GATES = [
  '查询席分级:登记席liudi-s5全量明细/指挥官本席明细+汇总/James只汇总计数明细挡/公开未知挡',
  '类型summary/detail/by-step/by-state', '用途+queryRef必填',
  '结果白名单7字段不带防重码与三钉与letterRef与证据内容',
  '逐单状态由登记闸真调用派生不自算ready', '单页上限10提案', '限速60次提案',
  '查询只读不改状态不产生ack', '夜里离线挂队不返回明细',
  '重复幂等queryRef异参复用挡', '未知单/未知状态整拒不猜', '只查询不覆盖不删原件'];
let _specs = null;
export function querySpecs() { if (_specs) return _specs;
  _specs = registrationSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, registrarSeat: s.registrarSeat,
      rulerSeat: s.rulerSeat, registrationFingerprint: s.fingerprint };
    spec.queryFingerprint = sha(JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
// 查询闸(提案12闸):状态四态由上游登记闸真调用派生(registered/readyKeys),
// completed优先于ready(上游ready含已完成单本身,查询面如实分开标)。
export function receiptDispatchRegistrationQueryGate(input = {}) {
  const invalid = [];
  const specs = querySpecs();
  const q = input.query ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(q ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  if (!q.seat || !q.purpose || typeof q.purpose !== 'string' || q.purpose.length < 4
    || !q.queryRef || !q.type) invalid.push('query-field-missing');
  const types = ['summary', 'detail', 'by-step', 'by-state'];
  if (q.type && !types.includes(q.type)) invalid.push('type-invalid:' + q.type);
  if (q.seat === 'james' && q.type && q.type !== 'summary')
    invalid.push('james-summary-only');
  else if (q.seat === 'public') invalid.push('public-query-denied');
  else if (q.seat && ![REGISTRAR, 'commander', 'james'].includes(q.seat))
    invalid.push('query-seat-unknown:' + q.seat);
  const page = q.page ?? 1, pageSize = q.pageSize ?? PAGE_CAP;
  if (!Number.isInteger(page) || page < 1) invalid.push('page-invalid:' + page);
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > PAGE_CAP)
    invalid.push('page-size-over:' + pageSize);
  if ((q.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const fields = Array.isArray(q.fields) && q.fields.length ? q.fields : RESULT_FIELDS;
  for (const f of fields)
    if (!RESULT_FIELDS.includes(f)) invalid.push('field-not-whitelisted:' + f);
  if (q.type === 'by-step') {
    if (!q.slipNo) invalid.push('step-required');
    else if (!specs.some(s => s.slipNo === q.slipNo)) invalid.push('unknown-slip:' + q.slipNo);
  }
  if (q.type === 'by-state') {
    if (!q.state) invalid.push('state-required');
    else if (!STATES.includes(q.state)) invalid.push('state-invalid:' + q.state);
  }
  if (q.ackClaim === true) invalid.push('ack-forbidden');
  if (q.overwriteClaim === true || q.deleteClaim === true) invalid.push('overwrite-forbidden');
  if (q.closedClaim === true || q.registeredClaim === true
    || q.fourEvidenceClaim === true) invalid.push('claim-forbidden');
  // 上游登记闸真调用派生状态;上游invalid则查询整拒不猜。
  const up = receiptDispatchRegistrationGate({
    registrations: input.registrations, completed: input.completed,
    night: input.night, offline: input.offline });
  if (!up.valid) invalid.push('upstream-registration-invalid');
  const sig = JSON.stringify([q.seat, q.type, q.slipNo ?? '', q.state ?? '',
    page, pageSize, fields.join(',')]);
  let duplicates = 0;
  const seen = input.seenQueries ?? {};
  if (q.queryRef && seen[q.queryRef]) {
    if (seen[q.queryRef] === sig) duplicates = 1;
    else invalid.push('query-ref-reused-different');
  }
  const queued = input.night === true || input.offline === true;
  const valid = invalid.length === 0;
  const registeredSet = new Set(up.registeredSlips);
  const readySet = new Set(up.readyKeys);
  const doneSet = new Set(Array.isArray(input.completed) ? input.completed : []);
  const stateOf = s => !registeredSet.has(s.slipNo) ? 'unregistered'
    : doneSet.has(s.nodeKey) ? 'completed'
    : readySet.has(s.nodeKey) ? 'ready' : 'registered-waiting-deps';
  const rowsAll = specs.map(s => ({ seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey,
    frontier: s.frontier, expectedReceipts: s.expectedReceipts,
    state: stateOf(s), fingerprint: s.queryFingerprint }));
  const summary = Object.fromEntries(STATES.map(st =>
    [st, rowsAll.filter(r => r.state === st).length]));
  let rows = [];
  if (valid && !queued && q.type !== 'summary') {
    let picked = q.type === 'detail' ? rowsAll
      : q.type === 'by-step' ? rowsAll.filter(r => r.slipNo === q.slipNo)
      : rowsAll.filter(r => r.state === q.state);
    picked = picked.slice((page - 1) * pageSize, page * pageSize);
    rows = picked.map(r => Object.fromEntries(fields.map(f => [f, r[f]])));
  }
  return { valid, invalid: [...new Set(invalid)], type: q.type ?? null,
    summary: valid ? summary : null, rows, rowCount: rows.length,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    ackProduced: false, stateMutated: false, dispatched: 0, counted: 0,
    closed: false, nextBatchUnlocked: 0, fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const ALLREG = () => registrationSpecs();
const Q = (extra = {}) => ({ query: { seat: REGISTRAR, purpose: 'reg-query',
  queryRef: 'q1', type: 'summary', ...extra } });
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationQueryGate(input);
    return { name, valid: r.valid, summary: r.summary, rowCount: r.rowCount,
      rows: r.rows.map(x => x.slipNo ?? x.nodeKey ?? '?'),
      duplicates: r.duplicates, queued: r.queued, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const keys = ALLREG().map(s => s.nodeKey);
  const full = { registrations: REG(ALLREG()) };
  return [
    S('empty-summary', Q()),
    S('full-summary', { ...Q(), ...full }),
    S('full-detail-page1', { ...Q({ type: 'detail' }), ...full }),
    S('full-detail-page2', { ...Q({ type: 'detail', page: 2 }), ...full }),
    S('by-state-ready', { ...Q({ type: 'by-state', state: 'ready' }), ...full }),
    S('by-state-waiting', { ...Q({ type: 'by-state', state: 'registered-waiting-deps' }), ...full }),
    S('by-step-ledger', { ...Q({ type: 'by-step', slipNo: 'S5-ORD-001' }), ...full }),
    S('frontier-done-summary', { ...Q(), ...full, completed: ['ledger', 'seat-ruling'] }),
    S('all-completed-summary', { ...Q(), ...full, completed: keys }),
    S('james-summary', { ...Q({ seat: 'james' }), ...full }),
    S('commander-detail', { ...Q({ seat: 'commander', type: 'detail' }), ...full }),
    S('fields-subset', { ...Q({ type: 'detail', fields: ['slipNo', 'state'] }), ...full }),
    S('duplicate-idempotent', { ...Q(), seenQueries:
      { q1: JSON.stringify([REGISTRAR, 'summary', '', '', 1, 10, RESULT_FIELDS.join(',')]) } }),
    S('night-queue', { ...Q({ type: 'detail' }), ...full, night: true }),
    S('offline-queue', { ...Q({ type: 'detail' }), ...full, offline: true }),
    S('rate-boundary', { ...Q(), rateCount: undefined,
      query: { seat: REGISTRAR, purpose: 'reg-query', queryRef: 'q1', type: 'summary', rateCount: 60 } }),
    S('james-detail', { ...Q({ seat: 'james', type: 'detail' }), ...full }),
    S('public-query', Q({ seat: 'public' })),
    S('unknown-seat', Q({ seat: 'nobody' })),
    S('purpose-missing', { query: { seat: REGISTRAR, queryRef: 'q1', type: 'summary' } }),
    S('ref-missing', { query: { seat: REGISTRAR, purpose: 'reg-query', type: 'summary' } }),
    S('type-invalid', Q({ type: 'dump' })),
    S('state-invalid', { ...Q({ type: 'by-state', state: 'done' }), ...full }),
    S('state-required', { ...Q({ type: 'by-state' }), ...full }),
    S('step-unknown', { ...Q({ type: 'by-step', slipNo: 'S5-ORD-099' }), ...full }),
    S('step-required', { ...Q({ type: 'by-step' }), ...full }),
    S('page-size-over', { ...Q({ type: 'detail', pageSize: 11 }), ...full }),
    S('page-zero', { ...Q({ type: 'detail', page: 0 }), ...full }),
    S('rate-limit', { query: { seat: REGISTRAR, purpose: 'reg-query', queryRef: 'q1',
      type: 'summary', rateCount: 61 } }),
    S('field-antidupe', { ...Q({ type: 'detail', fields: ['slipNo', 'antiDupeCode'] }), ...full }),
    S('field-evidence', { ...Q({ type: 'detail', fields: ['slipNo', 'evidence'] }), ...full }),
    S('ref-reused-different', { ...Q({ type: 'detail' }), ...full,
      seenQueries: { q1: 'other-sig' } }),
    S('upstream-invalid', { ...Q(), registrations:
      REG(ALLREG()).map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e) }),
    S('ack-claim', Q({ ackClaim: true })),
    S('overwrite-claim', Q({ overwriteClaim: true })),
    S('credential-key', { ...Q(), apiToken: 'x' }),
    S('claim-closed', { ...Q(), claim: 'closed' }),
    S('expected-353', { ...Q(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...Q(), claims: { ledgerAdditive: true } }),
  ];
}
export async function buildReceiptDispatchRegistrationQuery() {
  const specs = querySpecs();
  const totalFingerprint = sha(specs.map(s => s.queryFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-query-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: QUERY_FIELDS, resultFields: RESULT_FIELDS, states: STATES,
    gates: QUERY_GATES, specs, slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, queried: 0, dispatched: 0, receipts: 0, counted: 0,
      accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false, queried: false,
      cardShown: false, remoteWritten: false, decrypted: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
export function validateReceiptDispatchRegistrationQuery(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.resultFields.length !== 7 || d.gates.length !== 12
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.queryFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.registrarSeat !== 'liudi-s5' || s.rulerSeat !== 'commander'))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const sum = (n, u, r, w, c) => { const s = sc[n]?.summary;
    if (!sc[n]?.valid || !s || s.unregistered !== u || s.ready !== r
      || s['registered-waiting-deps'] !== w || s.completed !== c) errs.push(n); };
  sum('empty-summary', 14, 0, 0, 0);
  sum('full-summary', 0, 2, 12, 0);
  sum('frontier-done-summary', 0, 1, 11, 2);
  sum('all-completed-summary', 0, 0, 0, 14);
  sum('james-summary', 0, 2, 12, 0);
  const rows = (n, c) => { if (!sc[n]?.valid || sc[n]?.rowCount !== c
    || sc[n]?.closed !== false) errs.push(n); };
  rows('full-detail-page1', 10); rows('full-detail-page2', 4);
  rows('by-state-ready', 2); rows('by-state-waiting', 10);
  rows('by-step-ledger', 1); rows('commander-detail', 10);
  rows('fields-subset', 10); rows('night-queue', 0); rows('offline-queue', 0);
  if (JSON.stringify(sc['by-state-ready']?.rows)
    !== JSON.stringify(['S5-ORD-001', 'S5-ORD-002'])) errs.push('ready-rows');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1) errs.push('dup');
  if (!sc['rate-boundary']?.valid) errs.push('rate-boundary');
  for (const n of ['james-detail', 'public-query', 'unknown-seat', 'purpose-missing',
    'ref-missing', 'type-invalid', 'state-invalid', 'state-required', 'step-unknown',
    'step-required', 'page-size-over', 'page-zero', 'rate-limit', 'field-antidupe',
    'field-evidence', 'ref-reused-different', 'upstream-invalid', 'ack-claim',
    'overwrite-claim', 'credential-key', 'claim-closed', 'expected-353',
    'ledger-additive'])
    if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.queried !== 0
    || d.trueState.counted !== 0 || d.executable !== false || d.ruling !== null)
    errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执派单登记查询前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全登记查询ready只前沿2单(ledger+seat-ruling)、waiting12,真登记0真查询0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。查询齐≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--query', '--register', '--dispatch', '--execute', '--close'].includes(x))) {
    console.error('refused: precondition only, no query/register/dispatch'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationQuery();
  const errs = validateReceiptDispatchRegistrationQuery(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-query-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-query-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},rows=${s.rowCount}`) }));
  process.exit(1); // 四证0/4报警态
}
