// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不自销账）
// ③输入: ERP回执投递DELIVERY_SPECS/deliveryGate与到场ARRIVAL_SPECS/CHANNEL、
//        确认ACK_SPECS真导入（48封）；投递/到场/确认/回送仅SIM-ONLY模拟
//        （真派发0、真投递0、真到场0、真确认0、真回送0）
// ④输出: 48封逐封回送规格（11字段/回送席=登记席liudi-s4退回裁席commander、
//        裁席自退自收不算/通道mesh-repo-events提案、聊天转述不算回送/
//        回送因7种须与实况对版/回送环上限2次提案超限挂人工/
//        重发须新letterRef旧封作废须声明/回送指纹钉投递规格指纹）+回送闸10闸
//        （字段齐/回送席=登记席/回送至裁席/通道唯一/回送因对版/已计入不退/
//        未确认不抢先/returnRef逐封唯一重复幂等/环上限/夜里离线挂队；
//        executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected=false、
//        ruling=null；回送≠终裁≠已追加≠已点亮≠已接真账≠已销账；
//        11字段/回送席/通道/回送因/环上限口径待指挥官裁，真账P5/P11升James。
// 真缺口: 回执投递只判发送侧、到场只判逐封格式/决定五种/pending/替代/超窗/通道、
// 确认只判ack层——带条件/驳回/缓办/改批pending封、投递invalid隔离封、超窗封
// 怎样回送裁席重裁，谁回送/回送至谁/字段指纹/通道/已计入与未确认能不能回送/
// 回送环上限/重发新信旧封作废/重复幂等/夜里离线挂队，此前无一处实算；
// 同名件施工前文件0、开关账「ERP回执回送」命中0。
// 本包真调用上游deliveryGate聚合全链计入并逐封判可回送集
// （pending/expired/invalid-delivery），不复制上游计入判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ARRIVAL_SPECS, CHANNEL, EXPIRY_DAYS }
  from './erp-receipt-arrival-precondition-core.mjs';
import { ACK_SPECS, CONFIRMER, ACK_TYPE }
  from './erp-receipt-confirmation-precondition-core.mjs';
import { DELIVERY_SPECS, deliveryGate }
  from './erp-receipt-delivery-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const RETURN_FIELDS = ['step', 'letterRef', 'returnRef', 'returner',
  'returnTo', 'channel', 'reason', 'loopCount', 'resendNewLetterRef',
  'returnDayOffset', 'deliveryFingerprint'];
export const RETURN_REASONS = ['conditional', 'rejected', 'deferred',
  'amended', 'invalid-delivery', 'expired', 'attempt-over-max'];
export const MAX_LOOP = 2; // 提案:回送环上限2次,超限挂人工
const DEL_BY_STEP = new Map(DELIVERY_SPECS.map(s => [s.step, s]));
const SPEC_BY_STEP = new Map(ARRIVAL_SPECS.map(s => [s.step, s]));
export const RETURN_SPECS = ARRIVAL_SPECS.map(s => ({
  step: s.step, layer: s.layer, ruler: 'commander', returner: 'liudi-s4',
  returnTo: 'commander', channel: CHANNEL,
  deliveryFingerprint: DEL_BY_STEP.get(s.step).fingerprint,
  fingerprint: sha([s.step, DEL_BY_STEP.get(s.step).fingerprint,
    'liudi-s4', 'commander', CHANNEL].join('|')).slice(0, 12) }));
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
const goodReturn = (s, reason) => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  returnRef: `SIM-ONLY-RETURN-${s.step}`, returner: 'liudi-s4',
  returnTo: 'commander', channel: CHANNEL, reason, loopCount: 1,
  resendNewLetterRef: true, returnDayOffset: 0,
  deliveryFingerprint: DEL_BY_STEP.get(s.step).fingerprint });
// 逐封实况分类:pending决定/超窗/投递invalid为可回送集;正常approve封不可回送
// (已计入或held靠依赖推进,不退);未到场/未确认不可回送。
function classify(step, arrivals, acks, deliveries) {
  const arr = arrivals.find(a => a.step === step);
  if (!arr) return 'absent';
  const del = deliveries.find(d => d.step === step);
  if (del && (del.channel !== CHANNEL || del.sender !== 'commander'))
    return 'invalid-delivery';
  if (del && del.attempt > 3) return 'attempt-over-max';
  if (!acks.some(k => k.step === step)) return 'unconfirmed';
  if (arr.arrivedDayOffset > EXPIRY_DAYS) return 'expired';
  if (arr.decision === 'conditional' || arr.conditional === true)
    return 'conditional';
  if (arr.decision === 'reject') return 'rejected';
  if (arr.decision === 'deferred') return 'deferred';
  if (arr.decision === 'amended') return 'amended';
  return 'normal';
}
export function returnGate({ arrivals = [], acks = [], deliveries = [],
    returns = [], night = false, offline = false, claims = {} } = {}) {
  const errors = [];
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  const g = deliveryGate({ arrivals, acks, deliveries, claims: {} });
  const returned = new Set(), seenRef = new Map();
  let duplicates = 0, queued = 0;
  for (const r of returns) {
    const spec = SPEC_BY_STEP.get(r.step);
    if (!spec) { errors.push('unknown-step:' + r.step); continue; }
    if (RETURN_FIELDS.some(f => !(f in r))) {
      errors.push('missing-field:' + r.step); continue; }
    if (r.returner !== 'liudi-s4') {
      errors.push('returner:' + r.step); continue; }
    if (r.returnTo !== 'commander') {
      errors.push('return-to:' + r.step); continue; }
    if (r.channel !== CHANNEL) {
      errors.push('channel:' + r.step); continue; }
    if (!RETURN_REASONS.includes(r.reason)) {
      errors.push('reason-illegal:' + r.step); continue; }
    if (r.deliveryFingerprint !== DEL_BY_STEP.get(r.step).fingerprint) {
      errors.push('fingerprint:' + r.step); continue; }
    if (r.letterRef !== `SIM-ONLY-ARRIVE-${r.step}` &&
        !arrivals.some(a => a.step === r.step &&
          a.letterRef === r.letterRef)) {
      errors.push('letter-ref:' + r.step); continue; }
    if (!Number.isInteger(r.loopCount) || r.loopCount < 1 ||
        r.loopCount > MAX_LOOP) {
      errors.push('loop-over-max:' + r.step); continue; }
    if (r.resendNewLetterRef !== true) {
      errors.push('resend-not-declared:' + r.step); continue; }
    const state = classify(r.step, arrivals, acks, deliveries);
    if (state === 'absent') {
      errors.push('return-absent:' + r.step); continue; }
    if (state === 'unconfirmed') {
      errors.push('return-before-ack:' + r.step); continue; }
    if (state === 'normal') {
      errors.push('return-counted:' + r.step); continue; }
    if (state !== r.reason) {
      errors.push('reason-mismatch:' + r.step + ':' + state); continue; }
    if (seenRef.has(r.returnRef) && seenRef.get(r.returnRef) !== r.step) {
      errors.push('return-ref-reused:' + r.returnRef); continue; }
    if (returned.has(r.step)) { duplicates++; continue; }
    seenRef.set(r.returnRef, r.step);
    if (night || offline) { queued++; continue; }
    returned.add(r.step);
  }
  return { valid: errors.length === 0, errors, counted: g.counted,
    held: g.held, completeOrders: g.completeOrders, full: g.full,
    pending: g.pending, returned: returned.size, duplicates, queued,
    closed: 0, nextBatchUnlocked: 0, appended: 0, executable: false };
}
let cached = null;
export function buildReturn() {
  if (cached) return structuredClone(cached);
  const allArr = ARRIVAL_SPECS.map(goodArrival);
  const allAck = ARRIVAL_SPECS.map(goodAck);
  const allDel = ARRIVAL_SPECS.map(goodDelivery);
  const sim = (id, input) => { const g = returnGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      counted: g.counted, held: g.held.length,
      completeOrders: g.completeOrders, full: g.full,
      pending: g.pending.length, returned: g.returned,
      duplicates: g.duplicates, queued: g.queued,
      closed: 0, nextBatchUnlocked: 0, executable: false }; };
  const base = { arrivals: allArr, acks: allAck, deliveries: allDel,
    returns: [] };
  const pend = (decision, reason, extra = {}) => ({
    arrivals: allArr.map((r, i) => i < 3
      ? { ...r, decision, conditional: decision === 'conditional',
          ...extra } : r),
    acks: allAck, deliveries: allDel,
    returns: ARRIVAL_SPECS.slice(0, 3).map(s => goodReturn(s, reason)) });
  const mutRet = (input, fn) => ({ ...input,
    returns: input.returns.map((r, i) => i ? r : fn({ ...r })) });
  const rej = pend('reject', 'rejected');
  const scenarios = [
    sim('empty', { arrivals: [], acks: [], deliveries: [], returns: [] }),
    sim('full-no-return', base),
    sim('return-conditional', pend('conditional', 'conditional')),
    sim('return-rejected', rej),
    sim('return-deferred', pend('deferred', 'deferred')),
    sim('return-amended', pend('amended', 'amended')),
    sim('return-expired', pend('approve', 'expired',
      { arrivedDayOffset: EXPIRY_DAYS + 1 })),
    sim('return-invalid-delivery', { arrivals: allArr, acks: allAck,
      deliveries: allDel.map((d, i) => i < 3
        ? { ...d, channel: 'chat-relay' } : d),
      returns: ARRIVAL_SPECS.slice(0, 3)
        .map(s => goodReturn(s, 'invalid-delivery')) }),
    sim('return-attempt-over-max', { arrivals: allArr, acks: allAck,
      deliveries: allDel.map((d, i) => i < 3 ? { ...d, attempt: 4 } : d),
      returns: ARRIVAL_SPECS.slice(0, 3)
        .map(s => goodReturn(s, 'attempt-over-max')) }),
    sim('return-counted-blocked', { ...base,
      returns: ARRIVAL_SPECS.slice(0, 3)
        .map(s => goodReturn(s, 'rejected')) }),
    sim('return-before-ack', { arrivals: rej.arrivals, acks: [],
      deliveries: allDel, returns: rej.returns }),
    sim('return-absent', { arrivals: [], acks: [], deliveries: [],
      returns: [goodReturn(ARRIVAL_SPECS[0], 'rejected')] }),
    sim('duplicate-return', { ...rej,
      returns: [...rej.returns, rej.returns[0]] }),
    sim('return-ref-cross-step', { ...rej,
      returns: rej.returns.map((r, i) => i === 1
        ? { ...r, returnRef: rej.returns[0].returnRef } : r) }),
    sim('loop-2', mutRet(rej, r => ({ ...r, loopCount: 2 }))),
    sim('loop-over-max', { ...rej,
      returns: rej.returns.map(r => ({ ...r, loopCount: 3 })) }),
    sim('night-queued', { ...rej, night: true }),
    sim('offline-queued', { ...rej, offline: true }),
    sim('chat-channel', mutRet(rej, r => ({ ...r, channel: 'chat-relay' }))),
    sim('ruler-self-return', mutRet(rej, r => ({ ...r,
      returner: 'commander' }))),
    sim('return-to-wrong', mutRet(rej, r => ({ ...r, returnTo: 'james' }))),
    sim('reason-illegal', mutRet(rej, r => ({ ...r, reason: 'other' }))),
    sim('reason-mismatch', mutRet(rej, r => ({ ...r,
      reason: 'conditional' }))),
    sim('fingerprint-not-pinned', mutRet(rej, r => ({ ...r,
      deliveryFingerprint: 'deadbeef0000' }))),
    sim('resend-not-declared', mutRet(rej, r => ({ ...r,
      resendNewLetterRef: false }))),
    sim('missing-field', { ...rej, returns: rej.returns.map((r, i) => {
      if (i) return r; const { returnRef, ...rest } = r; return rest; }) }),
    sim('unknown-step', { ...rej, returns: [...rej.returns,
      { ...rej.returns[0], step: 'wave9',
        returnRef: 'SIM-ONLY-RETURN-UNKNOWN' }] }),
    sim('credential-key', { ...rej, claims: { token: 'x' } }),
    sim('closed-claim', { ...base, claims: { closed: true } }),
    sim('true-ledger-claim', { ...base,
      claims: { trueLedgerConnected: true } }),
  ];
  const pkg = { item: 'erp-receipt-return-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-return-precondition-awaiting-returns',
    fields: RETURN_FIELDS, reasons: RETURN_REASONS, channel: CHANNEL,
    maxLoop: MAX_LOOP, gates: 10, specs: RETURN_SPECS, scenarios,
    totals: { orders: 100, expectedReceipts: 48, zeroExpectedOrders: 52,
      specErrors: RETURN_SPECS.filter(s => s.returner !== 'liudi-s4' ||
        s.returnTo !== 'commander' || s.channel !== CHANNEL).length },
    fingerprint: sha(RETURN_SPECS.map(s => s.fingerprint)
      .join('|')).slice(0, 12),
    trueDispatched: 0, trueDeliveries: 0, receiptsOnFile: 0,
    trueAcks: 0, trueReturns: 0, counted: 0, queued: 0, closed: 0,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: 1, pendingLit: 29,
    appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateReturn(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'receipt-return-precondition-awaiting-returns',
    'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.specErrors === 0, 'shape');
  bad(s.gates === 10 && s.fields.length === 11 && s.reasons.length === 7 &&
      s.channel === CHANNEL && s.maxLoop === MAX_LOOP, 'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.trueDeliveries === 0 &&
      s.receiptsOnFile === 0 && s.trueAcks === 0 && s.trueReturns === 0 &&
      s.counted === 0 && s.queued === 0 && s.closed === 0 &&
      s.nextBatchUnlocked === 0 && s.appendedDesks === 0 &&
      s.lit === 1 && s.pendingLit === 29, 'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty').counted === 0 && scen('empty').returned === 0,
    'scen-empty');
  bad(scen('full-no-return').valid === true &&
      scen('full-no-return').counted === 48 &&
      scen('full-no-return').completeOrders === 100 &&
      scen('full-no-return').full === true &&
      scen('full-no-return').returned === 0 &&
      scen('full-no-return').closed === 0, 'scen-full');
  for (const id of ['return-conditional', 'return-rejected',
      'return-deferred', 'return-amended', 'return-expired',
      'return-invalid-delivery', 'return-attempt-over-max'])
    bad(scen(id).valid === true && scen(id).returned === 3 &&
        scen(id).counted < 48, 'scen-' + id);
  bad(scen('duplicate-return').duplicates === 1 &&
      scen('duplicate-return').returned === 3, 'scen-duplicate');
  bad(scen('loop-2').valid === true && scen('loop-2').returned === 3,
    'scen-loop-2');
  for (const id of ['night-queued', 'offline-queued'])
    bad(scen(id).queued === 3 && scen(id).returned === 0, 'scen-' + id);
  for (const id of ['return-counted-blocked', 'return-before-ack',
      'return-absent', 'return-ref-cross-step', 'loop-over-max',
      'chat-channel', 'ruler-self-return', 'return-to-wrong',
      'reason-illegal', 'reason-mismatch', 'fingerprint-not-pinned',
      'resend-not-declared', 'missing-field', 'unknown-step',
      'credential-key', 'closed-claim', 'true-ledger-claim'])
    bad(scen(id).valid === false && scen(id).errors.length > 0,
      'scen-' + id);
  bad((s.scenarios || []).every(x => x.executable === false &&
      x.closed === 0 && x.nextBatchUnlocked === 0),
    'scenarios-executable');
  bad(s.appendReady === false && s.applied === false &&
      s.appendedToBody === false && s.panelLit === false &&
      s.deployed === false && s.executed === false && s.accepted === false &&
      s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false &&
      s.trueLedgerConnected === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = buildReturn();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--return', '--deliver', '--ack', '--register',
      '--dispatch', '--show-card', '--append', '--apply', '--deploy',
      '--light', '--connect-ledger', '--close'].includes(a))) {
    console.error('refused: receipt return precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildReturn();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-return-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-return-precondition-page-2026-12-23.md', dir),
      `# ERP回执回送前置（一页，未发送）\n\n48封逐封回送规格11字段、回送席=登记席liudi-s4退回裁席commander、通道mesh-repo-events提案聊天转述不算、回送因7种、环上限2次提案、重发须新信旧封作废；真派发0、真回送0、已追加0/29、已点亮1/待点亮29。\n回送≠终裁≠已追加≠已销账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.returned,
      x.queued, x.valid]) }, null, 2));
}
