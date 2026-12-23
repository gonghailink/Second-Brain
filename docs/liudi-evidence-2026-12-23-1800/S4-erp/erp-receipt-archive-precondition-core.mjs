// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不删除、不自销账）
// ③输入: ERP回执到场ARRIVAL_SPECS/CHANNEL/EXPIRY_DAYS、确认ACK_SPECS/CONFIRMER/ACK_TYPE、
//        投递DELIVERY_SPECS、回送RETURN_SPECS/returnGate真导入（48封）；
//        到场/确认/投递/回送/归档仅SIM-ONLY模拟（真派发0、真回执0、真归档0）
// ④输出: 48封逐封归档规格（11字段/可归档2类counted-final+returned-history/
//        归档席=登记席liudi-s4、裁席自归不算/通道mesh-repo-events提案、聊天转述不算归档/
//        保留期2555天提案、到期删除须指挥官+James双批、永不删原件/
//        哈希链prevArchiveHash GENESIS串联/指纹钉回送规格指纹）+归档闸10闸
//        （字段齐/归档席=登记席/通道唯一/类别与实况对版/pending未回送未确认缺席不抢归/
//        保留期钉版/双批声明/archiveRef逐封唯一重复幂等/哈希链/夜里离线挂队；
//        executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected/deleted=false、
//        ruling=null；归档≠已派发≠已追加≠已点亮≠已接真账≠已销账≠已删除；
//        11字段/归档席/通道/两类/保留期/双批/哈希链口径待指挥官裁，真账P5/P11升James。
// 真缺口: 回执投递只判发送侧、到场只判逐封格式/决定五种/pending/替代/超窗/通道、
// 确认只判ack层、回送只判pending/invalid/超窗封退回裁席——回执归档（终局留存）
// 无一处实算：哪类封可归档（已计入approved终局封/已回送作废历史封）、
// pending未回送/未确认/缺席封能不能抢先归档、谁归档、字段指纹、哈希链防篡改、
// 重复幂等、保留期、删除双批、夜里离线挂队；同名件施工前文件0、
// 开关账「ERP回执归档」命中0。本包真调用上游returnGate聚合计入/回送总数，
// 逐封只判归档类别资格，不复制上游计入判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ARRIVAL_SPECS, CHANNEL, EXPIRY_DAYS }
  from './erp-receipt-arrival-precondition-core.mjs';
import { ACK_SPECS, CONFIRMER, ACK_TYPE }
  from './erp-receipt-confirmation-precondition-core.mjs';
import { DELIVERY_SPECS }
  from './erp-receipt-delivery-precondition-core.mjs';
import { RETURN_SPECS, RETURN_REASONS, returnGate }
  from './erp-receipt-return-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const ARCHIVE_FIELDS = ['step', 'letterRef', 'archiveRef', 'archiver',
  'channel', 'category', 'retentionDays', 'dualApprovalForDelete',
  'prevArchiveHash', 'archiveDayOffset', 'returnFingerprint'];
export const ARCHIVE_CATEGORIES = ['counted-final', 'returned-history'];
export const RETENTION_DAYS = 2555; // 提案:7年,到期删除双批,永不删原件
const RET_BY_STEP = new Map(RETURN_SPECS.map(s => [s.step, s]));
const SPEC_BY_STEP = new Map(ARRIVAL_SPECS.map(s => [s.step, s]));
export const archiveHashOf = r => sha(JSON.stringify(
  [r.step, r.letterRef, r.archiveRef, r.returnFingerprint])).slice(0, 12);
export const ARCHIVE_SPECS = (() => {
  let prev = 'GENESIS';
  return ARRIVAL_SPECS.map((s, i) => {
    const spec = { step: s.step, layer: s.layer, ruler: 'commander',
      archiver: 'liudi-s4', channel: CHANNEL,
      archiveRef: `SIM-ONLY-ARCHIVE-${String(i + 1).padStart(3, '0')}`,
      category: 'counted-final', retentionDays: RETENTION_DAYS,
      dualApprovalForDelete: true, prevArchiveHash: prev,
      returnFingerprint: RET_BY_STEP.get(s.step).fingerprint,
      fingerprint: sha([s.step, RET_BY_STEP.get(s.step).fingerprint,
        'liudi-s4', CHANNEL, RETENTION_DAYS].join('|')).slice(0, 12) };
    prev = archiveHashOf({ step: s.step,
      letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
      archiveRef: spec.archiveRef,
      returnFingerprint: spec.returnFingerprint });
    return spec;
  });
})();
const goodArrival = s => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  slipFingerprint: s.slipFingerprint, ruler: 'commander',
  decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s4', channel: CHANNEL, evidenceKind: s.evidenceKind,
  arrivedDayOffset: 0, supersedes: null });
const goodAck = (s, i) => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`, ackRef: `SIM-ONLY-ACK-${s.step}`,
  confirmer: CONFIRMER, ackType: ACK_TYPE, ackSeq: i + 1, ackDayOffset: 0,
  receiptFingerprint: s.fingerprint });
const goodDelivery = (s, i) => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  deliveryRef: `SIM-ONLY-DELIVER-${s.step}`, sender: 'commander',
  channel: CHANNEL, attempt: 1, deliverySeq: i + 1, deliveryDayOffset: 0,
  receiptFingerprint: s.fingerprint,
  ackFingerprint: ACK_SPECS.find(a => a.step === s.step).fingerprint });
const goodReturn = s => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  returnRef: `SIM-ONLY-RETURN-${s.step}`, returner: 'liudi-s4',
  returnTo: 'commander', channel: CHANNEL, reason: 'rejected',
  loopCount: 1, resendNewLetterRef: true, returnDayOffset: 0,
  deliveryFingerprint: DELIVERY_SPECS.find(d => d.step === s.step)
    .fingerprint });
// 逐封归档类别资格:已回送历史封/已计入终局封可归;其余抢归挡。
// 计入/回送总数仍由上游returnGate聚合,不在此复制判定。
function classify(step, arrivals, acks, deliveries, returns) {
  const arr = arrivals.find(a => a.step === step);
  if (!arr) return { archivable: false, why: 'archive-absent' };
  const ret = returns.find(r => r.step === step);
  if (ret && RETURN_REASONS.includes(ret.reason) &&
      ret.returner === 'liudi-s4' && ret.channel === CHANNEL)
    return { archivable: true, category: 'returned-history' };
  if (!acks.some(k => k.step === step))
    return { archivable: false, why: 'archive-unacked' };
  if (arr.decision !== 'approve' || arr.conditional === true)
    return { archivable: false, why: 'archive-pending' };
  if ((arr.arrivedDayOffset ?? 0) > EXPIRY_DAYS)
    return { archivable: false, why: 'archive-expired' };
  const del = deliveries.find(d => d.step === step);
  if (!del || del.sender !== 'commander' || del.channel !== CHANNEL ||
      arr.channel !== CHANNEL)
    return { archivable: false, why: 'archive-invalid-delivery' };
  return { archivable: true, category: 'counted-final' };
}
export function archiveGate({ arrivals = [], acks = [], deliveries = [],
    returns = [], archives = [], night = false, offline = false,
    claims = {} } = {}) {
  const errors = [];
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  const g = returnGate({ arrivals, acks, deliveries, returns, claims: {} });
  const archived = new Set(), seenRef = new Map();
  let duplicates = 0, queued = 0, prevHash = 'GENESIS';
  for (const r of archives) {
    const spec = SPEC_BY_STEP.get(r.step);
    if (!spec) { errors.push('unknown-step:' + r.step); continue; }
    if (ARCHIVE_FIELDS.some(f => !(f in r))) {
      errors.push('missing-field:' + r.step); continue; }
    if (r.archiver !== 'liudi-s4') {
      errors.push((r.archiver === 'commander' ? 'ruler-self-archive:'
        : 'wrong-archiver:') + r.step); continue; }
    if (r.channel !== CHANNEL) {
      errors.push('channel:' + r.step); continue; }
    if (!ARCHIVE_CATEGORIES.includes(r.category)) {
      errors.push('category-invalid:' + r.step); continue; }
    if (r.retentionDays !== RETENTION_DAYS) {
      errors.push('retention-drift:' + r.step); continue; }
    if (r.dualApprovalForDelete !== true) {
      errors.push('dual-approval-undeclared:' + r.step); continue; }
    if (r.returnFingerprint !== RET_BY_STEP.get(r.step).fingerprint) {
      errors.push('fingerprint:' + r.step); continue; }
    if (r.letterRef !== `SIM-ONLY-ARRIVE-${r.step}` &&
        !arrivals.some(a => a.step === r.step &&
          a.letterRef === r.letterRef)) {
      errors.push('letter-ref:' + r.step); continue; }
    const cls = classify(r.step, arrivals, acks, deliveries, returns);
    if (!cls.archivable) { errors.push(cls.why + ':' + r.step); continue; }
    if (cls.category !== r.category) {
      errors.push('category-mismatch:' + r.step); continue; }
    if (night || offline) { queued++; continue; }
    if (seenRef.has(r.archiveRef) && seenRef.get(r.archiveRef) !== r.step) {
      errors.push('archive-ref-reused:' + r.archiveRef); continue; }
    if (archived.has(r.step)) { duplicates++; continue; }
    if (r.prevArchiveHash !== prevHash) {
      errors.push('hash-chain-broken:' + r.step); continue; }
    seenRef.set(r.archiveRef, r.step);
    archived.add(r.step);
    prevHash = archiveHashOf(r);
  }
  return { valid: errors.length === 0 && g.valid, errors,
    upstreamErrors: g.errors, counted: g.counted, held: g.held,
    completeOrders: g.completeOrders, full: g.full, pending: g.pending,
    returned: g.returned, archived: archived.size, duplicates, queued,
    closed: 0, deleted: false, nextBatchUnlocked: 0, appended: 0,
    executable: false };
}
let cached = null;
export function buildArchive() {
  if (cached) return structuredClone(cached);
  const allArr = ARRIVAL_SPECS.map(goodArrival);
  const allAck = ARRIVAL_SPECS.map(goodAck);
  const allDel = ARRIVAL_SPECS.map(goodDelivery);
  const chain = (specs, category = 'counted-final') => {
    let prev = 'GENESIS';
    return specs.map(s => {
      const r = { step: s.step, letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
        archiveRef: `SIM-ONLY-ARCHIVE-${s.step}`, archiver: 'liudi-s4',
        channel: CHANNEL, category, retentionDays: RETENTION_DAYS,
        dualApprovalForDelete: true, prevArchiveHash: prev,
        archiveDayOffset: 0,
        returnFingerprint: RET_BY_STEP.get(s.step).fingerprint };
      prev = archiveHashOf(r); return r;
    });
  };
  const pilot = ARRIVAL_SPECS.slice(0, 3);
  const pilotBase = { arrivals: pilot.map(goodArrival),
    acks: pilot.map(goodAck), deliveries: pilot.map(goodDelivery),
    returns: [] };
  const pilotChain = chain(pilot);
  const rejArr = allArr.map((r, i) => i < 3
    ? { ...r, decision: 'reject' } : r);
  const rejBase = { arrivals: rejArr, acks: allAck, deliveries: allDel,
    returns: pilot.map(goodReturn) };
  const base = { arrivals: allArr, acks: allAck, deliveries: allDel,
    returns: [] };
  const mutArc = (input, fn) => ({ ...input,
    archives: input.archives.map((r, i) => i ? r : fn({ ...r })) });
  const sim = (id, input) => { const g = archiveGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      counted: g.counted, held: g.held.length,
      completeOrders: g.completeOrders, full: g.full,
      pending: g.pending.length, returned: g.returned,
      archived: g.archived, duplicates: g.duplicates, queued: g.queued,
      closed: 0, deleted: false, nextBatchUnlocked: 0,
      executable: false }; };
  const scenarios = [
    sim('empty', {}),
    sim('pilot-counted-archive', { ...pilotBase, archives: pilotChain }),
    sim('full-archive', { ...base, archives: chain(ARRIVAL_SPECS) }),
    sim('returned-history-archive', { ...rejBase,
      archives: chain(pilot, 'returned-history') }),
    sim('pending-archive-blocked', { arrivals: rejArr, acks: allAck,
      deliveries: allDel, returns: [], archives: pilotChain }),
    sim('unacked-archive-blocked', { ...pilotBase, acks: [],
      archives: pilotChain }),
    sim('absent-archive-blocked', { archives: pilotChain }),
    sim('category-mismatch', { ...pilotBase,
      archives: chain(pilot, 'returned-history') }),
    sim('category-invalid', { ...pilotBase,
      archives: chain(pilot, 'whatever') }),
    sim('duplicate-archive', { ...pilotBase,
      archives: [...pilotChain, pilotChain[0]] }),
    sim('archive-ref-cross-step', { ...pilotBase,
      archives: pilotChain.map((r, i) => i === 1
        ? { ...r, archiveRef: pilotChain[0].archiveRef } : r) }),
    sim('hash-chain-broken', { ...pilotBase,
      archives: pilotChain.map(r => ({ ...r,
        prevArchiveHash: 'deadbeef0000' })) }),
    sim('night-queued', { ...pilotBase, archives: pilotChain,
      night: true }),
    sim('offline-queued', { ...pilotBase, archives: pilotChain,
      offline: true }),
    sim('chat-channel', mutArc({ ...pilotBase, archives: pilotChain },
      r => ({ ...r, channel: 'chat-relay' }))),
    sim('ruler-self-archive', mutArc({ ...pilotBase,
      archives: pilotChain }, r => ({ ...r, archiver: 'commander' }))),
    sim('wrong-archiver', mutArc({ ...pilotBase, archives: pilotChain },
      r => ({ ...r, archiver: 'liudi-s2' }))),
    sim('retention-drift', mutArc({ ...pilotBase, archives: pilotChain },
      r => ({ ...r, retentionDays: 365 }))),
    sim('dual-approval-undeclared', mutArc({ ...pilotBase,
      archives: pilotChain },
      r => ({ ...r, dualApprovalForDelete: false }))),
    sim('fingerprint-not-pinned', mutArc({ ...pilotBase,
      archives: pilotChain },
      r => ({ ...r, returnFingerprint: 'deadbeef0000' }))),
    sim('missing-field', { ...pilotBase,
      archives: pilotChain.map((r, i) => {
        if (i) return r; const { archiveRef, ...rest } = r; return rest; }) }),
    sim('unknown-step', { ...pilotBase, archives: [...pilotChain,
      { ...pilotChain[0], step: 'wave9',
        archiveRef: 'SIM-ONLY-ARCHIVE-UNKNOWN' }] }),
    sim('credential-key', { ...pilotBase, archives: pilotChain,
      claims: { token: 'x' } }),
    sim('closed-claim', { ...base, archives: chain(ARRIVAL_SPECS),
      claims: { closed: true } }),
    sim('deleted-claim', { ...base, archives: chain(ARRIVAL_SPECS),
      claims: { deleted: true } }),
    sim('true-ledger-claim', { ...base, archives: chain(ARRIVAL_SPECS),
      claims: { trueLedgerConnected: true } }),
  ];
  const pkg = { item: 'erp-receipt-archive-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-archive-precondition-awaiting-archives',
    fields: ARCHIVE_FIELDS, categories: ARCHIVE_CATEGORIES,
    channel: CHANNEL, retentionDays: RETENTION_DAYS, gates: 10,
    specs: ARCHIVE_SPECS, scenarios,
    totals: { orders: 100, expectedReceipts: 48, zeroExpectedOrders: 52,
      specErrors: ARCHIVE_SPECS.filter(s => s.archiver !== 'liudi-s4' ||
        s.channel !== CHANNEL || s.retentionDays !== RETENTION_DAYS ||
        s.dualApprovalForDelete !== true).length },
    fingerprint: sha(ARCHIVE_SPECS.map(s => s.fingerprint)
      .join('|')).slice(0, 12),
    trueDispatched: 0, trueDeliveries: 0, receiptsOnFile: 0,
    trueAcks: 0, trueReturns: 0, trueArchives: 0, counted: 0, queued: 0,
    closed: 0, deleted: false, nextBatchUnlocked: 0, readyCards: 0,
    blockedCards: 16, appendedDesks: 0, totalDesks: 29, lit: 1,
    pendingLit: 29, appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateArchive(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'receipt-archive-precondition-awaiting-archives',
    'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.specErrors === 0, 'shape');
  bad(s.gates === 10 && s.fields.length === 11 &&
      s.categories.length === 2 && s.channel === CHANNEL &&
      s.retentionDays === RETENTION_DAYS, 'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.trueDeliveries === 0 &&
      s.receiptsOnFile === 0 && s.trueAcks === 0 && s.trueReturns === 0 &&
      s.trueArchives === 0 && s.counted === 0 && s.queued === 0 &&
      s.closed === 0 && s.deleted === false &&
      s.nextBatchUnlocked === 0 && s.appendedDesks === 0 &&
      s.lit === 1 && s.pendingLit === 29, 'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty').counted === 0 && scen('empty').archived === 0,
    'scen-empty');
  bad(scen('pilot-counted-archive').valid === true &&
      scen('pilot-counted-archive').archived === 3 &&
      scen('pilot-counted-archive').counted === 3, 'scen-pilot');
  bad(scen('full-archive').valid === true &&
      scen('full-archive').archived === 48 &&
      scen('full-archive').counted === 48 &&
      scen('full-archive').completeOrders === 100 &&
      scen('full-archive').full === true &&
      scen('full-archive').closed === 0 &&
      scen('full-archive').deleted === false, 'scen-full');
  bad(scen('returned-history-archive').valid === true &&
      scen('returned-history-archive').archived === 3 &&
      scen('returned-history-archive').returned === 3 &&
      scen('returned-history-archive').counted === 37, 'scen-returned');
  bad(scen('duplicate-archive').duplicates === 1 &&
      scen('duplicate-archive').archived === 3, 'scen-duplicate');
  for (const id of ['night-queued', 'offline-queued'])
    bad(scen(id).queued === 3 && scen(id).archived === 0, 'scen-' + id);
  for (const id of ['pending-archive-blocked', 'unacked-archive-blocked',
      'absent-archive-blocked', 'category-mismatch', 'category-invalid',
      'archive-ref-cross-step', 'hash-chain-broken', 'chat-channel',
      'ruler-self-archive', 'wrong-archiver', 'retention-drift',
      'dual-approval-undeclared', 'fingerprint-not-pinned', 'missing-field',
      'unknown-step', 'credential-key', 'closed-claim', 'deleted-claim',
      'true-ledger-claim'])
    bad(scen(id).valid === false && scen(id).errors.length > 0,
      'scen-' + id);
  bad((s.scenarios || []).every(x => x.executable === false &&
      x.closed === 0 && x.deleted === false &&
      x.nextBatchUnlocked === 0), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false &&
      s.appendedToBody === false && s.panelLit === false &&
      s.deployed === false && s.executed === false && s.accepted === false &&
      s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false &&
      s.trueLedgerConnected === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = buildArchive();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--archive', '--return', '--deliver', '--ack',
      '--register', '--dispatch', '--show-card', '--append', '--apply',
      '--deploy', '--light', '--connect-ledger', '--close', '--delete']
      .includes(a))) {
    console.error('refused: receipt archive precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildArchive();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-archive-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-archive-precondition-page-2026-12-23.md', dir),
      `# ERP回执归档前置（一页，未发送）\n\n48封逐封归档规格11字段、可归档2类（已计入终局/已回送历史）、归档席=登记席liudi-s4裁席自归不算、通道mesh-repo-events提案聊天转述不算、保留期2555天提案到期删除双批永不删原件、哈希链串联；真派发0、真归档0、已追加0/29、已点亮1/待点亮29。\n归档≠已追加≠已销账≠已删除；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.archived,
      x.queued, x.valid]) }, null, 2));
}
