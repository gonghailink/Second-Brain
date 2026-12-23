// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不自销账）
// ③输入: ERP回执到场ARRIVAL_SPECS/arrivalGate真导入（48封/13字段/决定五种）；
//        到场与确认仅SIM-ONLY模拟（真派发0、真到场0、真确认0）
// ④输出: 48封逐封确认规格（8字段/确认席=登记席liudi-s4提案≠裁席commander/
//        确认指纹钉到场规格指纹/序号缺口检出）+确认闸10闸
//        （字段齐/确认席对版≠裁席/ackRef逐封唯一/指纹钉本体/已到场先于确认/
//        未确认不计入waitingAck/重复确认幂等/pending确认仍pending/
//        序号缺口检出/确认齐≠已追加≠已销账≠下批解锁；executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected=false、
//        ruling=null；确认齐≠已派发≠已追加≠已点亮≠已接真账≠已销账；
//        8字段/确认席/序号口径待指挥官裁，真账P5/P11升James。
// 真缺口: 回执到场只判逐封格式/决定五种/pending/替代/超窗/通道、全链回执只判
// 到场先后——回执到场后确认(ack)层无一处实算：谁确认（确认席≠裁席）、确认须带
// 什么字段、未确认计不计、重复确认幂不幂等、先确认后到场/确认引用不存在封怎样挡、
// ackRef跨封复用、确认指纹钉不钉回执本体、确认序号缺口怎样检、pending封确认了
// 计不计；同名件施工前文件0、开关账「ERP回执确认」命中0。
// 本包真调用上游arrivalGate聚合：只有已确认封才喂到场闸计数，不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ARRIVAL_SPECS, CHANNEL, arrivalGate }
  from './erp-receipt-arrival-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const ACK_FIELDS = ['step', 'letterRef', 'ackRef', 'confirmer',
  'ackType', 'ackSeq', 'ackDayOffset', 'receiptFingerprint'];
export const CONFIRMER = 'liudi-s4'; // 提案:确认席=登记席≠裁席commander
export const ACK_TYPE = 'receipt-ack'; // 提案
const SPEC_BY_STEP = new Map(ARRIVAL_SPECS.map(s => [s.step, s]));
export const ACK_SPECS = ARRIVAL_SPECS.map(s => ({
  step: s.step, layer: s.layer, ruler: 'commander',
  receiptFingerprint: s.fingerprint,
  fingerprint: sha([s.step, s.fingerprint, CONFIRMER, ACK_TYPE]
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
// 确认闸:逐封确认分类后,只有有效确认封的到场才喂上游arrivalGate计数;
// 未确认封计waitingAck不计入,pending封确认了仍pending。
export function confirmationGate({ arrivals = [], acks = [], claims = {} } = {}) {
  const errors = [];
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  const arrivalByStep = new Map(arrivals.map(a => [a.step, a]));
  const confirmed = new Set(), seenAckRef = new Map(), seqs = [];
  let duplicates = 0;
  for (const k of acks) {
    const spec = SPEC_BY_STEP.get(k.step);
    if (!spec) { errors.push('unknown-step:' + k.step); continue; }
    if (ACK_FIELDS.some(f => !(f in k))) {
      errors.push('missing-field:' + k.step); continue; }
    if (k.confirmer !== CONFIRMER || k.confirmer === spec.ruler) {
      errors.push('confirmer:' + k.step); continue; }
    if (k.ackType !== ACK_TYPE) {
      errors.push('ack-type:' + k.step); continue; }
    if (k.receiptFingerprint !== spec.fingerprint) {
      errors.push('fingerprint:' + k.step); continue; }
    const arr = arrivalByStep.get(k.step);
    if (!arr) { errors.push('ack-before-arrival:' + k.step); continue; }
    if (k.letterRef !== arr.letterRef) {
      errors.push('letter-ref:' + k.step); continue; }
    if (seenAckRef.has(k.ackRef) && seenAckRef.get(k.ackRef) !== k.step) {
      errors.push('ack-ref-reused:' + k.ackRef); continue; }
    if (confirmed.has(k.step)) { duplicates++; continue; }
    seenAckRef.set(k.ackRef, k.step); confirmed.add(k.step);
    seqs.push(k.ackSeq);
  }
  const seqGaps = [];
  if (seqs.length) {
    const set = new Set(seqs);
    for (let i = 1; i <= Math.max(...seqs); i++)
      if (!set.has(i)) seqGaps.push(i);
  }
  const feed = arrivals.filter(a => confirmed.has(a.step));
  const g = arrivalGate({ arrivals: feed, claims: {} });
  return { valid: errors.length === 0 && g.valid,
    errors: [...errors, ...g.errors], counted: g.counted,
    held: g.held, completeOrders: g.completeOrders, full: g.full,
    pending: g.pending, quarantined: g.quarantined,
    confirmed: confirmed.size,
    waitingAck: arrivals.length - confirmed.size,
    duplicates, seqGaps, closed: 0, nextBatchUnlocked: 0, appended: 0,
    executable: false };
}
let cached = null;
export function buildConfirmation() {
  if (cached) return structuredClone(cached);
  const allArr = ARRIVAL_SPECS.map(goodArrival);
  const allAck = ARRIVAL_SPECS.map(goodAck);
  const sim = (id, input) => { const g = confirmationGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      counted: g.counted, held: g.held.length,
      completeOrders: g.completeOrders, full: g.full,
      pending: g.pending.length, confirmed: g.confirmed,
      waitingAck: g.waitingAck, duplicates: g.duplicates,
      seqGaps: g.seqGaps, closed: 0, nextBatchUnlocked: 0,
      executable: false }; };
  const pendArr = d => allArr.map((r, i) => i < 3
    ? { ...r, decision: d, conditional: d === 'conditional' } : r);
  const scenarios = [
    sim('empty', { arrivals: [], acks: [] }),
    sim('pilot-3', { arrivals: allArr.slice(0, 3), acks: allAck.slice(0, 3) }),
    sim('full-48', { arrivals: allArr, acks: allAck }),
    sim('none-acked', { arrivals: allArr, acks: [] }),
    sim('partial-10', { arrivals: allArr, acks: allAck.slice(0, 10) }),
    sim('duplicate-ack', { arrivals: allArr.slice(0, 3),
      acks: [...allAck.slice(0, 3), allAck[0]] }),
    sim('ack-ref-cross-step', { arrivals: allArr.slice(0, 3),
      acks: allAck.slice(0, 3).map((k, i) =>
        i === 1 ? { ...k, ackRef: allAck[0].ackRef } : k) }),
    sim('seq-gap', { arrivals: allArr.slice(0, 4),
      acks: allAck.slice(0, 4).filter((_, i) => i !== 2) }),
    sim('pending-reject-acked', { arrivals: pendArr('reject'),
      acks: allAck }),
    sim('pending-conditional-acked', { arrivals: pendArr('conditional'),
      acks: allAck }),
    sim('ack-before-arrival', { arrivals: [], acks: [allAck[0]] }),
    sim('ack-unknown-step', { arrivals: allArr,
      acks: [...allAck, { ...allAck[0], step: 'wave9',
        ackRef: 'SIM-ONLY-ACK-UNKNOWN' }] }),
    sim('ruler-self-ack', { arrivals: allArr,
      acks: allAck.map((k, i) => i ? k : { ...k, confirmer: 'commander' }) }),
    sim('wrong-confirmer', { arrivals: allArr,
      acks: allAck.map((k, i) => i ? k : { ...k, confirmer: 'james' }) }),
    sim('fingerprint-not-pinned', { arrivals: allArr,
      acks: allAck.map((k, i) =>
        i ? k : { ...k, receiptFingerprint: 'deadbeef0000' }) }),
    sim('letter-ref-mismatch', { arrivals: allArr,
      acks: allAck.map((k, i) =>
        i ? k : { ...k, letterRef: 'SIM-ONLY-OTHER' }) }),
    sim('ack-type-wrong', { arrivals: allArr,
      acks: allAck.map((k, i) => i ? k : { ...k, ackType: 'chat-ok' }) }),
    sim('missing-field', { arrivals: allArr,
      acks: allAck.map((k, i) => {
        if (i) return k; const { ackRef, ...rest } = k; return rest; }) }),
    sim('credential-key', { arrivals: allArr, acks: allAck,
      claims: { token: 'x' } }),
    sim('closed-claim', { arrivals: allArr, acks: allAck,
      claims: { closed: true } }),
    sim('true-ledger-claim', { arrivals: allArr, acks: allAck,
      claims: { trueLedgerConnected: true } }),
  ];
  const pkg = { item: 'erp-receipt-confirmation-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-confirmation-precondition-awaiting-acks',
    fields: ACK_FIELDS, confirmer: CONFIRMER, ackType: ACK_TYPE,
    gates: 10, specs: ACK_SPECS, scenarios,
    totals: { orders: 100, expectedReceipts: 48, zeroExpectedOrders: 52,
      specErrors: ACK_SPECS.filter(s => !s.receiptFingerprint).length },
    fingerprint: sha(ACK_SPECS.map(s => s.fingerprint).join('|')).slice(0, 12),
    trueDispatched: 0, receiptsOnFile: 0, trueAcks: 0, counted: 0,
    waitingAck: 0, closed: 0, nextBatchUnlocked: 0, readyCards: 0,
    blockedCards: 16, appendedDesks: 0, totalDesks: 29, lit: 1,
    pendingLit: 29, appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateConfirmation(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement ===
    'receipt-confirmation-precondition-awaiting-acks', 'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.specErrors === 0, 'shape');
  bad(s.gates === 10 && s.fields.length === 8 &&
      s.confirmer === CONFIRMER && s.ackType === ACK_TYPE, 'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 && s.trueAcks === 0 &&
      s.counted === 0 && s.waitingAck === 0 && s.closed === 0 &&
      s.nextBatchUnlocked === 0 && s.appendedDesks === 0 && s.lit === 1 &&
      s.pendingLit === 29, 'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty').counted === 0, 'scen-empty');
  bad(scen('full-48').valid === true && scen('full-48').counted === 48 &&
      scen('full-48').completeOrders === 100 &&
      scen('full-48').full === true && scen('full-48').confirmed === 48 &&
      scen('full-48').waitingAck === 0 && scen('full-48').closed === 0,
    'scen-full');
  bad(scen('none-acked').counted === 0 &&
      scen('none-acked').waitingAck === 48, 'scen-none-acked');
  bad(scen('partial-10').confirmed === 10 &&
      scen('partial-10').waitingAck === 38, 'scen-partial');
  bad(scen('duplicate-ack').duplicates === 1 &&
      scen('duplicate-ack').counted === 3, 'scen-duplicate');
  bad(JSON.stringify(scen('seq-gap').seqGaps) === '[3]', 'scen-seq-gap');
  for (const id of ['pending-reject-acked', 'pending-conditional-acked'])
    bad(scen(id).pending === 3 && scen(id).counted < 48, 'scen-' + id);
  for (const id of ['ack-before-arrival', 'ack-unknown-step',
      'ruler-self-ack', 'wrong-confirmer', 'fingerprint-not-pinned',
      'letter-ref-mismatch', 'ack-type-wrong', 'missing-field',
      'credential-key', 'closed-claim', 'true-ledger-claim',
      'ack-ref-cross-step'])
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
  const fresh = buildConfirmation();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--ack', '--register', '--dispatch',
      '--show-card', '--append', '--apply', '--deploy', '--light',
      '--connect-ledger', '--close'].includes(a))) {
    console.error('refused: receipt confirmation precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildConfirmation();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-confirmation-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-confirmation-precondition-page-2026-12-23.md', dir),
      `# ERP回执确认前置（一页，未发送）\n\n48封逐封确认规格8字段、确认席=登记席liudi-s4提案≠裁席、未确认不计入waitingAck、重复确认幂等、序号缺口检出；真派发0、真到场0、真确认0、已追加0/29、已点亮1/待点亮29。\n确认齐≠已追加≠已销账≠下批解锁；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.confirmed,
      x.waitingAck, x.valid]) }, null, 2));
}
