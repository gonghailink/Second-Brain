// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记前置包(回执链14单逐单登记规格钉四包指纹:派单单/回执全链/链审计/链留存+总对账恒等式,只读本地)｜输入=真调用slipSpecs/chainSpecs/auditSpecs/chainRetentionSpecs/chainFacts｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:派单登记只判14单规格与ready2(只钉单指纹/防重码)、派单总闸只判逐单派发资格、
// 回执全链只判326计入级联、链总对账只判跨包数对版——14单登记本身逐单登记什么
// (单号/防重码/指纹钉派单+审计+留存三指纹/逐单预期回执与事件/真前沿/全登记几单ready/
// 跳前沿登记与同信复用与任一钉漂移怎样挡)此前无实算;同名件施工前文件0、
// 开关账「备份回执派单登记」命中0(旧backup-dispatch-slip-registration为派单登记规格包,不混)。
// 本包真调用上游聚合,不复制派单/计入判定、不改上游本体。
// 诚实口径:登记齐≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);executable恒false;
// 席位不一致6封待指挥官裁不擅自合并;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
import { chainSpecs } from './backup-receipt-dispatch-receipt-full-chain-precondition-2026-12-23-core.mjs';
import { auditSpecs } from './backup-receipt-chain-audit-precondition-2026-12-23-core.mjs';
import { chainRetentionSpecs } from './backup-receipt-chain-retention-precondition-2026-12-23-core.mjs';
import { chainFacts } from './backup-receipt-chain-total-reconciliation-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const RATE_LIMIT = 10;
let _facts=null; // 提案同席单批登记批数上限
// 逐单登记规格提案:16字段,指纹钉派单/审计/留存三指纹+预期回执326分布+预期事件342分布。
let _specs=null;
export function registrationSpecs() { if(_specs) return _specs;
  const slips = slipSpecs(), chain = chainSpecs();
  const audit = Object.fromEntries(auditSpecs().map(a => [a.slipNo, a]));
  const retention = Object.fromEntries(chainRetentionSpecs().map(r => [r.slipNo, r]));
  _specs = slips.map((s, i) => {
    const spec = {
      seq: i + 1, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      chainReceipts: chain.filter(r => r.slipNo === s.slipNo).length,
      expectedEvents: audit[s.slipNo].expectedEvents,
      slipFingerprint: s.fingerprint,
      auditFingerprint: audit[s.slipNo].fingerprint,
      retentionFingerprint: retention[s.slipNo].fingerprint,
      antiDupeCode: s.antiDupeCode,
      registrarSeat: REGISTRAR, rulerSeat: s.rulerSeat,
      channel: 'mesh-repo-events',
    };
    spec.fingerprint = sha(JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export const REG_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'chainReceipts', 'expectedEvents', 'slipFingerprint',
  'auditFingerprint', 'retentionFingerprint', 'antiDupeCode', 'registrarSeat',
  'rulerSeat', 'channel', 'fingerprint'];
// 登记闸(提案):登记席liudi-s5≠裁席commander/James只汇总/公开挡;逐单钉登记指纹+三钉+防重码;
// ready=已登记∩依赖完成;夜里/离线挂队ready0;重复幂等、同信异单复用挡;总对账恒等式须成立。
export function receiptDispatchRegistrationGate(input = {}) {
  const invalid = [];
  const specs = registrationSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if ((input.batchCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const facts = _facts ??= chainFacts();
  if (!(facts.expectedReceipts === 326 && facts.chainReceipts === 326
    && facts.expectedEvents === 342 && facts.chainPinsSlip && facts.auditPinsSlip
    && facts.retentionPinsAudit)) invalid.push('identity-broken');
  if (input.claims?.expectedReceipts !== undefined
    && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  const registrations = Array.isArray(input.registrations) ? input.registrations : [];
  const registered = new Map(), seenRef = new Map();
  let duplicates = 0;
  for (const e of registrations) {
    const errs = [];
    for (const k of Object.keys(e ?? {}))
      if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field:' + k);
    if (e?.registrarSeat === 'commander') errs.push('registrar-equals-ruler');
    else if (e?.registrarSeat === 'james') errs.push('james-summary-only');
    else if (e?.registrarSeat === 'public') errs.push('public-registration-denied');
    else if (e?.registrarSeat !== REGISTRAR) errs.push('registrar-seat-unknown:' + e?.registrarSeat);
    if (!e?.purpose || typeof e.purpose !== 'string' || e.purpose.length < 4)
      errs.push('purpose-required');
    if (!e?.registerRef) errs.push('register-ref-missing');
    const spec = byNo[e?.slipNo];
    if (!spec) errs.push('unknown-slip:' + e?.slipNo);
    else {
      if (e?.fingerprint !== spec.fingerprint) errs.push('registration-fingerprint-drift');
      if (e?.slipFingerprint !== spec.slipFingerprint) errs.push('slip-fingerprint-drift');
      if (e?.auditFingerprint !== spec.auditFingerprint) errs.push('audit-fingerprint-drift');
      if (e?.retentionFingerprint !== spec.retentionFingerprint) errs.push('retention-fingerprint-drift');
      if (e?.antiDupeCode !== spec.antiDupeCode) errs.push('anti-dupe-drift');
      if (e?.rulerSeat !== spec.rulerSeat) errs.push('ruler-seat-mismatch');
      if (e?.channel !== spec.channel) errs.push('channel-mismatch:' + e?.channel);
    }
    if (e?.dispatchedClaim === true || e?.closedClaim === true
      || e?.fourEvidenceClaim === true || e?.registeredClaim === true)
      errs.push('claim-forbidden');
    if (!errs.length && seenRef.has(e.registerRef)) {
      if (seenRef.get(e.registerRef) === e.slipNo) { duplicates++; continue; }
      errs.push('register-ref-reused-different');
    }
    if (!errs.length && registered.has(e.slipNo)) { duplicates++; continue; }
    if (errs.length) { invalid.push(...errs.map(x => x + '@' + (e?.slipNo ?? 'null'))); continue; }
    seenRef.set(e.registerRef, e.slipNo);
    registered.set(e.slipNo, spec);
  }
  const done = new Set((Array.isArray(input.completed) ? input.completed : [])
    .filter(k => specs.some(s => s.nodeKey === k)));
  for (const k of (input.completed ?? []))
    if (!specs.some(s => s.nodeKey === k)) invalid.push('unknown-completed:' + k);
  const queued = input.night === true || input.offline === true;
  const valid = invalid.length === 0;
  const readySpecs = valid && !queued
    ? [...registered.values()].filter(s => s.deps.every(d => done.has(d))) : [];
  return { valid, invalid: [...new Set(invalid)],
    registered: registered.size, registeredSlips: [...registered.keys()],
    ready: readySpecs.length, readySlips: readySpecs.map(s => s.slipNo),
    readyKeys: readySpecs.map(s => s.nodeKey),
    expectedReceiptsReady: readySpecs.reduce((a, s) => a + s.expectedReceipts, 0),
    duplicates, queued, dispatched: 0, counted: 0, closed: false,
    nextBatchUnlocked: 0, fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const ALL = () => registrationSpecs();
const mut = (no, patch) => REG(ALL()).map(e => e.slipNo === no ? { ...e, ...patch } : e);
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationGate(input);
    return { name, valid: r.valid, registered: r.registered, ready: r.ready,
      readyKeys: r.readyKeys, expectedReceiptsReady: r.expectedReceiptsReady,
      duplicates: r.duplicates, queued: r.queued, dispatched: r.dispatched,
      closed: r.closed, invalid: r.invalid.slice(0, 3) }; };
  const keys = ALL().map(s => s.nodeKey);
  return [
    S('none-registered', {}),
    S('full-registered', { registrations: REG(ALL()) }),
    S('frontier-only', { registrations: REG(ALL().filter(s => s.frontier)) }),
    S('skip-frontier-archive', { registrations: REG(ALL().filter(s => s.nodeKey === 'archive')) }),
    S('ledger-done', { registrations: REG(ALL()), completed: ['ledger'] }),
    S('frontier-done', { registrations: REG(ALL()), completed: ['ledger', 'seat-ruling'] }),
    S('through-confirmation', { registrations: REG(ALL()),
      completed: ['ledger', 'seat-ruling', 'fullchain', 'delivery', 'arrival', 'confirmation'] }),
    S('all-completed', { registrations: REG(ALL()), completed: keys }),
    S('duplicate-idempotent', { registrations: [...REG(ALL()), REG(ALL())[0]] }),
    S('night-queue', { registrations: REG(ALL()), night: true }),
    S('offline-queue', { registrations: REG(ALL()), offline: true }),
    S('rate-boundary', { registrations: REG(ALL()), batchCount: 10 }),
    S('ref-reused-different', { registrations: REG(ALL()).map((e, i) =>
      i === 1 ? { ...e, registerRef: REG(ALL())[0].registerRef } : e) }),
    S('fingerprint-drift', { registrations: mut('S5-ORD-001', { fingerprint: 'deadbeef0000' }) }),
    S('slip-pin-drift', { registrations: mut('S5-ORD-001', { slipFingerprint: 'deadbeef0000' }) }),
    S('audit-pin-drift', { registrations: mut('S5-ORD-001', { auditFingerprint: 'deadbeef0000' }) }),
    S('retention-pin-drift', { registrations: mut('S5-ORD-001', { retentionFingerprint: 'deadbeef0000' }) }),
    S('anti-dupe-drift', { registrations: mut('S5-ORD-001', { antiDupeCode: 'deadbeef0000' }) }),
    S('ruler-drift', { registrations: mut('S5-ORD-001', { rulerSeat: 'james' }) }),
    S('channel-chat', { registrations: mut('S5-ORD-001', { channel: 'chat' }) }),
    S('registrar-commander', { registrations: mut('S5-ORD-001', { registrarSeat: 'commander' }) }),
    S('registrar-james', { registrations: mut('S5-ORD-001', { registrarSeat: 'james' }) }),
    S('registrar-public', { registrations: mut('S5-ORD-001', { registrarSeat: 'public' }) }),
    S('registrar-unknown', { registrations: mut('S5-ORD-001', { registrarSeat: 'nobody' }) }),
    S('purpose-missing', { registrations: mut('S5-ORD-001', { purpose: '' }) }),
    S('ref-missing', { registrations: mut('S5-ORD-001', { registerRef: '' }) }),
    S('unknown-slip', { registrations: mut('S5-ORD-001', { slipNo: 'S5-ORD-099' }) }),
    S('unknown-completed', { registrations: REG(ALL()), completed: ['nope'] }),
    S('rate-limit', { registrations: REG(ALL()), batchCount: 11 }),
    S('expected-353', { registrations: REG(ALL()), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { registrations: REG(ALL()), claims: { ledgerAdditive: true } }),
    S('credential-key', { registrations: REG(ALL()), apiToken: 'x' }),
    S('claim-closed', { registrations: REG(ALL()), claim: 'closed' }),
    S('claim-dispatched', { registrations: mut('S5-ORD-001', { dispatchedClaim: true }) }),
  ];
}
export async function buildReceiptDispatchRegistration() {
  const specs = registrationSpecs(), facts = chainFacts();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: REG_FIELDS, specs, slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    chainReceipts: specs.reduce((a, s) => a + s.chainReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    identity326: facts.expectedReceipts === 326 && facts.chainPinsSlip
      && facts.auditPinsSlip && facts.retentionPinsAudit,
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, dispatched: 0, receipts: 0, counted: 0,
      accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false, cardShown: false,
      remoteWritten: false, decrypted: false, mounted: false, workflowModified: false,
      credentialTouched: false, deployed: false, accepted: false, closed: false,
      sent: false, deleted: false },
    executable: false, ruling: null };
}
export function validateReceiptDispatchRegistration(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.chainReceipts !== 326
    || d.expectedEvents !== 342 || !d.identity326 || d.seatInconsistent !== 6
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || d.fields.length !== 16
    || new Set(d.specs.map(s => s.fingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || new Set(d.specs.map(s => s.antiDupeCode)).size !== 14
    || d.specs.some(s => s.chainReceipts !== s.expectedReceipts
      || s.registrarSeat !== 'liudi-s5' || s.rulerSeat !== 'commander'))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const expect = { 'none-registered': [0, 0], 'full-registered': [14, 2],
    'frontier-only': [2, 2], 'skip-frontier-archive': [1, 0],
    'ledger-done': [14, 3], 'frontier-done': [14, 3],
    'through-confirmation': [14, 7], 'all-completed': [14, 14],
    'duplicate-idempotent': [14, 2], 'night-queue': [14, 0],
    'offline-queue': [14, 0], 'rate-boundary': [14, 2] };
  for (const [n, [reg, ready]] of Object.entries(expect))
    if (!sc[n]?.valid || sc[n]?.registered !== reg || sc[n]?.ready !== ready
      || sc[n]?.dispatched !== 0 || sc[n]?.closed !== false) errs.push(n);
  if (JSON.stringify(sc['full-registered']?.readyKeys)
    !== JSON.stringify(['ledger', 'seat-ruling'])) errs.push('frontier-keys');
  if (sc['full-registered']?.expectedReceiptsReady !== 28) errs.push('ready-receipts');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1) errs.push('dup');
  for (const n of ['ref-reused-different', 'fingerprint-drift', 'slip-pin-drift',
    'audit-pin-drift', 'retention-pin-drift', 'anti-dupe-drift', 'ruler-drift',
    'channel-chat', 'registrar-commander', 'registrar-james', 'registrar-public',
    'registrar-unknown', 'purpose-missing', 'ref-missing', 'unknown-slip',
    'unknown-completed', 'rate-limit', 'expected-353', 'ledger-additive',
    'credential-key', 'claim-closed', 'claim-dispatched'])
    if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执派单登记前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全登记ready只前沿2单(ledger+seat-ruling),真登记0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。登记齐≠已派发≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--register', '--dispatch', '--execute', '--close'].includes(x))) {
    console.error('refused: precondition only, no register/dispatch'); process.exit(2); }
  const d = await buildReceiptDispatchRegistration();
  const errs = validateReceiptDispatchRegistration(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},reg=${s.registered},ready=${s.ready}`) }));
  process.exit(1); // 四证0/4报警态
}
