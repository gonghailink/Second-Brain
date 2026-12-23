// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不自销账）
// ③输入: ERP派单回执全链CHAIN_SPECS/chainGate真导入（100单/预期回执48封/零预期52单）；
//        到场仅SIM-ONLY模拟（真派发0、真到场0）
// ④输出: 48封逐封到场规格（13字段/通道mesh-repo-events提案/决定五种/证据种类3种按层钉版/
//        超窗30天提案/替代封旧封作废/重复投递幂等）+到场闸10闸
//        （字段齐/通道唯一/决定approve非附条件才计入/pending登记不计/证据种类对版/
//        超窗隔离/替代不双计/重复幂等/裁席指挥官登记席≠裁席/计满≠已追加≠已销账≠下批解锁；
//        executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected=false、
//        ruling=null；到场格式齐≠已派发≠已追加≠已点亮≠已接真账≠已销账；
//        13字段/通道/决定五种/超窗/替代口径待指挥官裁，真账P5/P11升James。
// 真缺口: 全链回执只判逐封到场先后（held/级联/曲线）、派单回执全链只判逐单计入、
// 台账只数毛64/去重48封——逐封回执真到场须带什么字段才准进台账计数、哪条通道到场
// 才算数、决定值哪几种、带条件/驳回/缓办/改批怎样登记不计、替代封旧封怎样作废不双计、
// 回执超窗怎样挡、证据引用按层钉什么、重复投递怎样幂等，此前无一处实算；
// 同名件施工前文件0、开关账「ERP回执到场」命中0。
// 本包真调用上游chainGate聚合到场分类，不复制计入判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CHAIN_SPECS, EXPECTED_TOTAL, chainGate }
  from './erp-dispatch-receipt-full-chain-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const ARRIVAL_FIELDS = ['step', 'letterRef', 'slipFingerprint',
  'ruler', 'decision', 'conditional', 'evidencePath', 'verify', 'registrar',
  'channel', 'evidenceKind', 'arrivedDayOffset', 'supersedes'];
export const DECISIONS = ['approve', 'conditional', 'reject', 'deferred',
  'amended'];
export const CHANNEL = 'mesh-repo-events'; // 提案:信即门铃仓内信件,聊天转述不算到场
export const EXPIRY_DAYS = 30; // 提案:超窗须重确认
const KIND_BY_LAYER = { 'script-registry': 'script-registry',
  'phrase-registry': 'announce-registry',
  construction: 'construction-readback' };
const receiptSpecs = CHAIN_SPECS.filter(s => s.expectedReceipts);
const BY_STEP = new Map(CHAIN_SPECS.map(s => [s.step, s]));
const allSteps = CHAIN_SPECS.map(s => s.step);
export const ARRIVAL_SPECS = receiptSpecs.map(s => ({
  step: s.step, layer: s.layer, slipFingerprint: s.slipFingerprint,
  ruler: 'commander', evidenceKind: KIND_BY_LAYER[s.layer],
  fingerprint: sha([s.step, s.layer, s.slipFingerprint,
    KIND_BY_LAYER[s.layer]].join('|')).slice(0, 12) }));
const SPEC_BY_STEP = new Map(ARRIVAL_SPECS.map(s => [s.step, s]));
const good = s => ({ step: s.step, letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  slipFingerprint: s.slipFingerprint, ruler: 'commander',
  decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s4', channel: CHANNEL,
  evidenceKind: KIND_BY_LAYER[s.layer], arrivedDayOffset: 0,
  supersedes: null });
// 到场闸:逐封分类(计入候选/pending/隔离/invalid/重复/替代作废)后,
// 只有approve非附条件且格式通道种类对版封喂上游chainGate计数。
export function arrivalGate({ dispatchedSteps = allSteps, arrivals = [],
  claims = {} } = {}) {
  const errors = [], pending = [], quarantined = [], feed = [];
  const seenLetter = new Map(), byStep = new Map();
  let duplicates = 0, superseded = 0;
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  for (const a of arrivals) {
    const spec = SPEC_BY_STEP.get(a.step);
    if (!spec) { errors.push('unknown-step:' + a.step); continue; }
    if (ARRIVAL_FIELDS.some(f => !(f in a))) {
      errors.push('missing-field:' + a.step); continue; }
    if (a.channel !== CHANNEL) {
      quarantined.push(a.step); errors.push('channel:' + a.step); continue; }
    if (a.evidenceKind !== spec.evidenceKind) {
      errors.push('evidence-kind:' + a.step); continue; }
    if (a.ruler !== 'commander' || a.registrar === a.ruler ||
        a.slipFingerprint !== spec.slipFingerprint) {
      errors.push('seat-or-fingerprint:' + a.step); continue; }
    if (!DECISIONS.includes(a.decision)) {
      errors.push('decision:' + a.step); continue; }
    const prev = byStep.get(a.step);
    if (prev && prev.letterRef === a.letterRef) { duplicates++; continue; }
    if (seenLetter.has(a.letterRef) && seenLetter.get(a.letterRef) !== a.step) {
      errors.push('letter-ref-reused:' + a.letterRef); continue; }
    if (prev && a.supersedes === prev.letterRef) {
      superseded++;
      const i = feed.indexOf(prev); if (i >= 0) feed.splice(i, 1);
      const j = pending.indexOf(a.step); if (j >= 0) pending.splice(j, 1);
    } else if (prev) { errors.push('duplicate-step:' + a.step); continue; }
    seenLetter.set(a.letterRef, a.step); byStep.set(a.step, a);
    if (!dispatchedSteps.includes(a.step)) {
      quarantined.push(a.step); continue; }
    if (a.arrivedDayOffset > EXPIRY_DAYS) {
      pending.push(a.step); quarantined.push(a.step); continue; }
    if (a.decision !== 'approve' || a.conditional === true) {
      pending.push(a.step); continue; }
    feed.push(a);
  }
  const g = chainGate({ dispatchedSteps, receipts: feed, claims: {} });
  return { valid: errors.length === 0 && g.valid,
    errors: [...errors, ...g.errors], counted: g.counted,
    held: g.held, completeOrders: g.completeOrders, full: g.full,
    pending, quarantined, duplicates, superseded, closed: 0,
    nextBatchUnlocked: 0, appended: 0, executable: false };
}
let cached = null;
export function buildArrival() {
  if (cached) return structuredClone(cached);
  const all = receiptSpecs.map(good);
  const sim = (id, input) => { const g = arrivalGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      counted: g.counted, held: g.held.length,
      completeOrders: g.completeOrders, full: g.full,
      pending: g.pending.length, quarantined: g.quarantined.length,
      duplicates: g.duplicates, superseded: g.superseded, closed: 0,
      nextBatchUnlocked: 0, executable: false }; };
  const first3 = all.slice(0, 3);
  const pend = d => all.map((r, i) => i < 3
    ? { ...r, decision: d, conditional: d === 'conditional' } : r);
  const scenarios = [
    sim('empty-arrival', { arrivals: [] }),
    sim('pilot-3', { arrivals: first3 }),
    sim('full-48', { arrivals: all }),
    sim('chat-channel', { arrivals: first3.map(r =>
      ({ ...r, channel: 'chat-relay' })) }),
    sim('pending-conditional', { arrivals: pend('conditional') }),
    sim('pending-reject', { arrivals: pend('reject') }),
    sim('pending-deferred', { arrivals: pend('deferred') }),
    sim('pending-amended', { arrivals: pend('amended') }),
    sim('decision-illegal', { arrivals: all.map((r, i) =>
      i ? r : { ...r, decision: 'maybe' }) }),
    sim('expiry-31', { arrivals: all.map((r, i) =>
      i ? r : { ...r, arrivedDayOffset: 31 }) }),
    sim('expiry-boundary-30', { arrivals: all.map((r, i) =>
      i ? r : { ...r, arrivedDayOffset: 30 }) }),
    sim('supersede', { arrivals: [...all,
      { ...all[0], letterRef: 'SIM-ONLY-NEW-0',
        supersedes: all[0].letterRef }] }),
    sim('duplicate-delivery', { arrivals: [...all, all[0]] }),
    sim('letter-ref-cross-step', { arrivals: all.map((r, i) =>
      i === 1 ? { ...r, letterRef: all[0].letterRef } : r) }),
    sim('evidence-kind-wrong', { arrivals: all.map((r, i) =>
      i ? r : { ...r, evidenceKind: 'construction-readback' }) }),
    sim('wrong-ruler', { arrivals: all.map((r, i) =>
      i ? r : { ...r, ruler: 'james' }) }),
    sim('registrar-equals-ruler', { arrivals: all.map((r, i) =>
      i ? r : { ...r, registrar: 'commander' }) }),
    sim('arrival-before-dispatch', { dispatchedSteps: [],
      arrivals: [all[0]] }),
    sim('unknown-step', { arrivals: [...all,
      { ...good(receiptSpecs[0]), step: 'wave9',
        letterRef: 'SIM-ONLY-UNKNOWN' }] }),
    sim('missing-field', { arrivals: all.map((r, i) => {
      if (i) return r; const { channel, ...rest } = r; return rest; }) }),
    sim('credential-key', { arrivals: all, claims: { token: 'x' } }),
    sim('closed-claim', { arrivals: all, claims: { closed: true } }),
    sim('true-ledger-claim', { arrivals: all,
      claims: { trueLedgerConnected: true } }),
  ];
  const pkg = { item: 'erp-receipt-arrival-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-arrival-precondition-awaiting-arrivals',
    fields: ARRIVAL_FIELDS, decisions: DECISIONS, channel: CHANNEL,
    expiryDays: EXPIRY_DAYS, gates: 10, specs: ARRIVAL_SPECS, scenarios,
    totals: { orders: CHAIN_SPECS.length,
      expectedReceipts: EXPECTED_TOTAL,
      zeroExpectedOrders:
        CHAIN_SPECS.filter(s => !s.expectedReceipts).length,
      specErrors: ARRIVAL_SPECS.filter(s => !s.evidenceKind).length },
    fingerprint: sha(ARRIVAL_SPECS.map(s => s.fingerprint)
      .join('|')).slice(0, 12),
    trueDispatched: 0, receiptsOnFile: 0, counted: 0, pending: 0,
    closed: 0, nextBatchUnlocked: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: 1, pendingLit: 29,
    appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateArrival(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement ===
    'receipt-arrival-precondition-awaiting-arrivals', 'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.specErrors === 0, 'shape');
  bad(s.gates === 10 && s.fields.length === 13 &&
      s.decisions.length === 5 && s.channel === CHANNEL &&
      s.expiryDays === EXPIRY_DAYS, 'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 && s.counted === 0 &&
      s.pending === 0 && s.closed === 0 && s.nextBatchUnlocked === 0 &&
      s.appendedDesks === 0 && s.lit === 1 && s.pendingLit === 29,
    'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty-arrival').counted === 0, 'scen-empty');
  bad(scen('full-48').valid === true && scen('full-48').counted === 48 &&
      scen('full-48').completeOrders === 100 &&
      scen('full-48').full === true && scen('full-48').closed === 0,
    'scen-full');
  bad(scen('chat-channel').counted === 0 &&
      scen('chat-channel').quarantined === 3, 'scen-chat');
  for (const id of ['pending-conditional', 'pending-reject',
      'pending-deferred', 'pending-amended'])
    bad(scen(id).pending === 3 && scen(id).counted < 48, 'scen-' + id);
  bad(scen('expiry-boundary-30').counted === 48, 'scen-expiry-30');
  bad(scen('expiry-31').pending === 1 &&
      scen('expiry-31').quarantined === 1, 'scen-expiry-31');
  bad(scen('supersede').superseded === 1 &&
      scen('supersede').counted === 48, 'scen-supersede');
  bad(scen('duplicate-delivery').duplicates === 1 &&
      scen('duplicate-delivery').counted === 48, 'scen-duplicate');
  bad(scen('arrival-before-dispatch').counted === 0 &&
      scen('arrival-before-dispatch').quarantined === 1,
    'scen-before-dispatch');
  for (const id of ['decision-illegal', 'letter-ref-cross-step',
      'evidence-kind-wrong', 'wrong-ruler', 'registrar-equals-ruler',
      'unknown-step', 'missing-field', 'credential-key', 'closed-claim',
      'true-ledger-claim'])
    bad(scen(id).valid === false && scen(id).errors.length > 0,
      'scen-' + id);
  bad((s.scenarios || []).every(x => x.executable === false &&
      x.closed === 0 && x.nextBatchUnlocked === 0), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false &&
      s.appendedToBody === false && s.panelLit === false &&
      s.deployed === false && s.executed === false && s.accepted === false &&
      s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false &&
      s.trueLedgerConnected === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = buildArrival();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--register', '--dispatch', '--show-card',
      '--append', '--apply', '--deploy', '--light', '--connect-ledger',
      '--close'].includes(a))) {
    console.error('refused: receipt arrival precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildArrival();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-arrival-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-arrival-precondition-page-2026-12-23.md', dir),
      `# ERP回执到场前置（一页，未发送）\n\n48封逐封到场规格13字段、通道mesh-repo-events提案、决定五种只有approve非附条件计入、超窗30天提案、替代封旧封作废、重复投递幂等；真派发0、真到场0、已追加0/29、已点亮1/待点亮29。\n到场格式齐≠已追加≠已销账≠下批解锁；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.pending,
      x.quarantined, x.valid]) }, null, 2));
}
