// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不自销账）
// ③输入: ERP回执到场ARRIVAL_SPECS/CHANNEL与回执确认confirmationGate真导入
//        （48封/到场13字段/确认8字段）；投递/到场/确认仅SIM-ONLY模拟
//        （真派发0、真投递0、真到场0、真确认0）
// ④输出: 48封逐封投递规格（10字段/投递席=裁席commander、登记席liudi-s4自投不算/
//        通道mesh-repo-events提案、聊天转述不算投递/重试上限3次提案超限挂人工/
//        投递指纹钉确认规格指纹/序号缺口检出）+投递闸10闸
//        （字段齐/投递席=裁席≠登记席/通道唯一/deliveryRef逐封唯一/指纹钉本体/
//        未派先投隔离/重复投递幂等重试上限/夜里离线挂队不连环重试/
//        pending封投递仍pending/投递齐≠到场≠确认≠已追加≠已销账；executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected=false、
//        ruling=null；投递齐≠已派发≠已追加≠已点亮≠已接真账≠已销账；
//        10字段/投递席/通道/重试上限口径待指挥官裁，真账P5/P11升James。
// 真缺口: 回执到场只判逐封格式/决定五种/pending/替代/超窗/通道、确认只判ack层
// ——回执投递（发送侧）无一处实算：谁能投递（裁席发信vs登记席自投自收）、投递
// 字段/指纹钉版、通道（信即门铃仓内信件vs聊天转述）、重复投递/重试上限幂等、
// 未派先投隔离、夜里不新投/离线挂队不连环重试、投递序号缺口、pending封投递了
// 计不计；同名件施工前文件0、开关账「ERP回执投递」命中0。
// 本包真调用上游confirmationGate聚合：只有有效投递封才喂确认闸计数，
// 不复制判定、不改上游本体。施工注：被挡景invalid含上游确认闸
// ack-before-arrival（确认封在、到场封被投递层滤除），如实保留不掩盖。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ARRIVAL_SPECS, CHANNEL }
  from './erp-receipt-arrival-precondition-core.mjs';
import { ACK_SPECS, CONFIRMER, ACK_TYPE, confirmationGate }
  from './erp-receipt-confirmation-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const DELIVERY_FIELDS = ['step', 'letterRef', 'deliveryRef',
  'sender', 'channel', 'attempt', 'deliverySeq', 'deliveryDayOffset',
  'receiptFingerprint', 'ackFingerprint'];
export const MAX_ATTEMPTS = 3; // 提案:重试上限3次,超限挂人工
const ACK_BY_STEP = new Map(ACK_SPECS.map(s => [s.step, s]));
const SPEC_BY_STEP = new Map(ARRIVAL_SPECS.map(s => [s.step, s]));
export const DELIVERY_SPECS = ARRIVAL_SPECS.map(s => ({
  step: s.step, layer: s.layer, ruler: 'commander', sender: 'commander',
  channel: CHANNEL, receiptFingerprint: s.fingerprint,
  ackFingerprint: ACK_BY_STEP.get(s.step).fingerprint,
  fingerprint: sha([s.step, s.fingerprint,
    ACK_BY_STEP.get(s.step).fingerprint, 'commander', CHANNEL]
    .join('|')).slice(0, 12) }));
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
  ackFingerprint: ACK_BY_STEP.get(s.step).fingerprint });
// 投递闸:逐封投递分类后,只有有效投递封的到场+确认才喂上游confirmationGate计数;
// 夜里/离线投递挂队queued不计入,pending封投递了仍pending。
export function deliveryGate({ dispatchedSteps = null, arrivals = [],
    acks = [], deliveries = [], night = false, offline = false,
    claims = {} } = {}) {
  const errors = [];
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  const dispatched = dispatchedSteps === null ? null
    : new Set(dispatchedSteps);
  const delivered = new Set(), seenRef = new Map(), seqs = [];
  let duplicates = 0, queued = 0;
  for (const d of deliveries) {
    const spec = SPEC_BY_STEP.get(d.step);
    if (!spec) { errors.push('unknown-step:' + d.step); continue; }
    if (DELIVERY_FIELDS.some(f => !(f in d))) {
      errors.push('missing-field:' + d.step); continue; }
    if (d.sender !== 'commander' || d.sender === 'liudi-s4') {
      errors.push('sender:' + d.step); continue; }
    if (d.channel !== CHANNEL) {
      errors.push('channel:' + d.step); continue; }
    if (d.receiptFingerprint !== spec.fingerprint ||
        d.ackFingerprint !== ACK_BY_STEP.get(d.step).fingerprint) {
      errors.push('fingerprint:' + d.step); continue; }
    if (d.letterRef !== `SIM-ONLY-ARRIVE-${d.step}` &&
        !arrivals.some(a => a.step === d.step &&
          a.letterRef === d.letterRef)) {
      errors.push('letter-ref:' + d.step); continue; }
    if (dispatched && !dispatched.has(d.step)) {
      errors.push('deliver-before-dispatch:' + d.step); continue; }
    if (!Number.isInteger(d.attempt) || d.attempt < 1 ||
        d.attempt > MAX_ATTEMPTS) {
      errors.push('attempt-over-max:' + d.step); continue; }
    if (seenRef.has(d.deliveryRef) && seenRef.get(d.deliveryRef) !== d.step) {
      errors.push('delivery-ref-reused:' + d.deliveryRef); continue; }
    if (delivered.has(d.step)) { duplicates++; continue; }
    seenRef.set(d.deliveryRef, d.step);
    if (night || offline) { queued++; continue; }
    delivered.add(d.step); seqs.push(d.deliverySeq);
  }
  const seqGaps = [];
  if (seqs.length) {
    const set = new Set(seqs);
    for (let i = 1; i <= Math.max(...seqs); i++)
      if (!set.has(i)) seqGaps.push(i);
  }
  const feedArr = arrivals.filter(a => delivered.has(a.step));
  const feedAck = acks.filter(k => delivered.has(k.step));
  const g = confirmationGate({ arrivals: feedArr, acks: feedAck,
    claims: {} });
  return { valid: errors.length === 0 && g.valid,
    errors: [...errors, ...g.errors], counted: g.counted,
    held: g.held, completeOrders: g.completeOrders, full: g.full,
    pending: g.pending, quarantined: g.quarantined,
    confirmed: g.confirmed, waitingAck: g.waitingAck,
    delivered: delivered.size, duplicates, queued, seqGaps,
    closed: 0, nextBatchUnlocked: 0, appended: 0, executable: false };
}
let cached = null;
export function buildDelivery() {
  if (cached) return structuredClone(cached);
  const allArr = ARRIVAL_SPECS.map(goodArrival);
  const allAck = ARRIVAL_SPECS.map(goodAck);
  const allDel = ARRIVAL_SPECS.map(goodDelivery);
  const allSteps = ARRIVAL_SPECS.map(s => s.step);
  const sim = (id, input) => { const g = deliveryGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      counted: g.counted, held: g.held.length,
      completeOrders: g.completeOrders, full: g.full,
      pending: g.pending.length, confirmed: g.confirmed,
      waitingAck: g.waitingAck, delivered: g.delivered,
      duplicates: g.duplicates, queued: g.queued, seqGaps: g.seqGaps,
      closed: 0, nextBatchUnlocked: 0, executable: false }; };
  const base = { arrivals: allArr, acks: allAck, deliveries: allDel };
  const pendArr = d => allArr.map((r, i) => i < 3
    ? { ...r, decision: d, conditional: d === 'conditional' } : r);
  const mutDel = fn => allDel.map((d, i) => i ? d : fn({ ...d }));
  const scenarios = [
    sim('empty', { arrivals: [], acks: [], deliveries: [] }),
    sim('pilot-3', { arrivals: allArr.slice(0, 3),
      acks: allAck.slice(0, 3), deliveries: allDel.slice(0, 3) }),
    sim('full-48', base),
    sim('none-delivered', { arrivals: allArr, acks: allAck,
      deliveries: [] }),
    sim('partial-10', { arrivals: allArr, acks: allAck,
      deliveries: allDel.slice(0, 10) }),
    sim('duplicate-delivery', { arrivals: allArr.slice(0, 3),
      acks: allAck.slice(0, 3),
      deliveries: [...allDel.slice(0, 3), allDel[0]] }),
    sim('retry-attempt-2', { arrivals: allArr.slice(0, 3),
      acks: allAck.slice(0, 3),
      deliveries: allDel.slice(0, 3).map(d => ({ ...d, attempt: 2 })) }),
    sim('attempt-over-max', { ...base,
      deliveries: mutDel(d => ({ ...d, attempt: 4 })) }),
    sim('seq-gap', { arrivals: allArr.slice(0, 4),
      acks: allAck.slice(0, 4),
      deliveries: allDel.slice(0, 4).filter((_, i) => i !== 2) }),
    sim('night-queued', { arrivals: allArr.slice(0, 3),
      acks: allAck.slice(0, 3), deliveries: allDel.slice(0, 3),
      night: true }),
    sim('offline-queued', { arrivals: allArr.slice(0, 3),
      acks: allAck.slice(0, 3), deliveries: allDel.slice(0, 3),
      offline: true }),
    sim('pending-reject-delivered', { arrivals: pendArr('reject'),
      acks: allAck, deliveries: allDel }),
    sim('pending-conditional-delivered',
      { arrivals: pendArr('conditional'), acks: allAck,
        deliveries: allDel }),
    sim('registrar-self-deliver', { ...base,
      deliveries: mutDel(d => ({ ...d, sender: 'liudi-s4' })) }),
    sim('wrong-sender', { ...base,
      deliveries: mutDel(d => ({ ...d, sender: 'james' })) }),
    sim('chat-channel', { ...base,
      deliveries: mutDel(d => ({ ...d, channel: 'chat-relay' })) }),
    sim('deliver-before-dispatch', { ...base,
      dispatchedSteps: allSteps.slice(1) }),
    sim('delivery-ref-cross-step', { arrivals: allArr.slice(0, 3),
      acks: allAck.slice(0, 3),
      deliveries: allDel.slice(0, 3).map((d, i) =>
        i === 1 ? { ...d, deliveryRef: allDel[0].deliveryRef } : d) }),
    sim('fingerprint-not-pinned', { ...base,
      deliveries: mutDel(d => ({ ...d, ackFingerprint: 'deadbeef0000' })) }),
    sim('letter-ref-mismatch', { ...base,
      deliveries: mutDel(d => ({ ...d, letterRef: 'SIM-ONLY-OTHER' })) }),
    sim('unknown-step', { ...base,
      deliveries: [...allDel, { ...allDel[0], step: 'wave9',
        deliveryRef: 'SIM-ONLY-DELIVER-UNKNOWN' }] }),
    sim('missing-field', { ...base,
      deliveries: allDel.map((d, i) => {
        if (i) return d; const { deliveryRef, ...rest } = d; return rest; }) }),
    sim('credential-key', { ...base, claims: { token: 'x' } }),
    sim('closed-claim', { ...base, claims: { closed: true } }),
    sim('true-ledger-claim', { ...base,
      claims: { trueLedgerConnected: true } }),
  ];
  const pkg = { item: 'erp-receipt-delivery-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-delivery-precondition-awaiting-deliveries',
    fields: DELIVERY_FIELDS, channel: CHANNEL,
    maxAttempts: MAX_ATTEMPTS, gates: 10, specs: DELIVERY_SPECS,
    scenarios,
    totals: { orders: 100, expectedReceipts: 48, zeroExpectedOrders: 52,
      specErrors: DELIVERY_SPECS.filter(s =>
        s.sender !== 'commander' || s.channel !== CHANNEL).length },
    fingerprint: sha(DELIVERY_SPECS.map(s => s.fingerprint)
      .join('|')).slice(0, 12),
    trueDispatched: 0, trueDeliveries: 0, receiptsOnFile: 0,
    trueAcks: 0, counted: 0, queued: 0, closed: 0,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: 1, pendingLit: 29,
    appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateDelivery(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement ===
    'receipt-delivery-precondition-awaiting-deliveries', 'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.specErrors === 0, 'shape');
  bad(s.gates === 10 && s.fields.length === 10 &&
      s.channel === CHANNEL && s.maxAttempts === MAX_ATTEMPTS,
    'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.trueDeliveries === 0 &&
      s.receiptsOnFile === 0 && s.trueAcks === 0 && s.counted === 0 &&
      s.queued === 0 && s.closed === 0 && s.nextBatchUnlocked === 0 &&
      s.appendedDesks === 0 && s.lit === 1 && s.pendingLit === 29,
    'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty').counted === 0, 'scen-empty');
  bad(scen('pilot-3').valid === true && scen('pilot-3').counted === 3 &&
      scen('pilot-3').delivered === 3, 'scen-pilot');
  bad(scen('full-48').valid === true && scen('full-48').counted === 48 &&
      scen('full-48').completeOrders === 100 &&
      scen('full-48').full === true && scen('full-48').delivered === 48 &&
      scen('full-48').closed === 0, 'scen-full');
  bad(scen('none-delivered').counted === 0 &&
      scen('none-delivered').delivered === 0, 'scen-none-delivered');
  bad(scen('partial-10').delivered === 10, 'scen-partial');
  bad(scen('duplicate-delivery').duplicates === 1 &&
      scen('duplicate-delivery').counted === 3, 'scen-duplicate');
  bad(scen('retry-attempt-2').valid === true &&
      scen('retry-attempt-2').counted === 3, 'scen-retry');
  bad(JSON.stringify(scen('seq-gap').seqGaps) === '[3]', 'scen-seq-gap');
  for (const id of ['night-queued', 'offline-queued'])
    bad(scen(id).queued === 3 && scen(id).counted === 0 &&
        scen(id).delivered === 0, 'scen-' + id);
  for (const id of ['pending-reject-delivered',
      'pending-conditional-delivered'])
    bad(scen(id).pending === 3 && scen(id).counted < 48, 'scen-' + id);
  for (const id of ['attempt-over-max', 'registrar-self-deliver',
      'wrong-sender', 'chat-channel', 'deliver-before-dispatch',
      'delivery-ref-cross-step', 'fingerprint-not-pinned',
      'letter-ref-mismatch', 'unknown-step', 'missing-field',
      'credential-key', 'closed-claim', 'true-ledger-claim'])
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
  const fresh = buildDelivery();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--deliver', '--ack', '--register',
      '--dispatch', '--show-card', '--append', '--apply', '--deploy',
      '--light', '--connect-ledger', '--close'].includes(a))) {
    console.error('refused: receipt delivery precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildDelivery();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-delivery-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-delivery-precondition-page-2026-12-23.md', dir),
      `# ERP回执投递前置（一页，未发送）\n\n48封逐封投递规格10字段、投递席=裁席commander登记席自投不算、通道mesh-repo-events提案聊天转述不算、重试上限3次提案、夜里离线挂队；真派发0、真投递0、真到场0、已追加0/29、已点亮1/待点亮29。\n投递齐≠到场≠确认≠已追加≠已销账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.delivered,
      x.queued, x.valid]) }, null, 2));
}
