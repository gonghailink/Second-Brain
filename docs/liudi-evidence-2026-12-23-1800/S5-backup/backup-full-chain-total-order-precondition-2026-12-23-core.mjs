// 接口卡五栏：归件=器官backup｜功能=备份全链总序前置包(派发8批20单×批准卡4轮5卡×回执台账27封×施工回读34判据×翻牌5×关闭1合成一条总序,只读本地)｜输入=真调用DISPATCH_PLAN/ITEMS+validatePlan+unlockCurve/CARD_ORDER+cardRows/ledgerRows+reconcile+ledgerGate/stepRows+reconcile/上游status回读+validate｜输出=总序投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不弹卡、不真写、不解密、不碰凭证。
// 真缺口:派发序只排20单8批、批准卡序只排5卡4轮、回执台账只数27封、回读总对账只对8步34判据、全链总对账只对7层——
// 同一节点在五套序里的批/轮/回执封数/判据/依赖是否合成一条可执行总序,关键路径多长,前沿哪几单,
// S11/S13/S14无回执封靠什么推进,S09/S12席位不一致6封在总序哪段,跳段(未批先卡/未回读先翻牌/未翻牌先关闭)挡不挡,无一处实算;
// 同名件施工前文件0、开关账「全链总序」命中0。本包真调用上游判定聚合,不复制判定、不改上游本体。
// 诚实口径:总序齐≠已派发≠已弹卡≠已施工≠已回读≠已翻牌≠已关闭≠四证齐(仍0/4);executable恒false,ready只给推进资格。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, topoWaves } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { DISPATCH_ITEMS, DISPATCH_PLAN, validatePlan, unlockCurve }
  from './backup-dispatch-construction-order-precondition-2026-12-23-core.mjs';
import { CARD_ORDER, cardRows } from './backup-approval-card-construction-order-precondition-2026-12-23-core.mjs';
import { ledgerRows, reconcile as ledgerReconcile, ledgerGate }
  from './backup-receipt-ledger-total-reconciliation-precondition-2026-12-23-core.mjs';
import { stepRows as readbackRows, reconcile as readbackReconcile }
  from './backup-construction-readback-total-reconciliation-precondition-2026-12-23-core.mjs';
import { validateChain } from './backup-full-chain-total-reconciliation-precondition-2026-12-23-core.mjs';
import { validateCardTotal } from './backup-approval-card-total-reconciliation-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
// 总序节点:20单逐单合成批/卡轮/回执封/回读判据/依赖深度;无回执封节点单列不掩盖
export function totalOrderNodes() {
  const batchOf = {}, seatOf = {};
  for (const b of DISPATCH_PLAN) for (const id of b.items) { batchOf[id] = b.batch; seatOf[id] = b.seat; }
  const roundOf = {}, cardSeatOf = {};
  for (const r of CARD_ORDER) for (const id of r.cards) { roundOf[id] = r.round; cardSeatOf[id] = r.seat; }
  const ledger = ledgerRows(), rb = readbackRows();
  const depth = {};
  const depthOf = id => depth[id] ??= 1 + Math.max(0, ...(DISPATCH_ITEMS.find(i => i.id === id)?.deps ?? []).map(depthOf));
  return DISPATCH_ITEMS.map(i => {
    const receipts = ledger.filter(r => r.item === i.id);
    const criteria = rb.find(r => r.step === i.id)?.criteriaCount ?? 0;
    return { id: i.id, kind: i.kind, phase: i.phase, ruler: i.ruler, retained: i.retained,
      deps: i.deps, batch: batchOf[i.id], batchSeat: seatOf[i.id],
      cardRound: roundOf[i.id] ?? null, cardSeat: cardSeatOf[i.id] ?? null, cards: i.cards,
      receipts: receipts.length, receiptIds: receipts.map(r => r.id),
      receiptBatchMatch: receipts.every(r => r.dispatchBatch === batchOf[i.id]),
      seatMismatchReceipts: receipts.filter(r => !r.seatConsistent).length,
      criteria, depth: depthOf(i.id) };
  });
}
// 总序计划闸:逐名拒跳段/倒序/混席/共享信/凭证键/可执行宣称,executable恒false
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export function validateTotalOrder(order, opts = {}) {
  const errs = [];
  if (!Array.isArray(order) || !order.length) return ['order-empty'];
  const nodes = totalOrderNodes(), byId = new Map(nodes.map(n => [n.id, n]));
  const pos = new Map();
  order.forEach((id, idx) => {
    if (!byId.has(id)) errs.push(`unknown-node-${id}`);
    if (pos.has(id)) errs.push(`duplicate-node-${id}`);
    pos.set(id, idx);
  });
  for (const n of nodes) if (!pos.has(n.id)) errs.push(`missing-node-${n.id}`);
  for (const n of nodes) for (const d of n.deps)
    if (pos.has(n.id) && pos.has(d) && pos.get(d) > pos.get(n.id)) errs.push(`dep-after-${n.id}-before-${d}`);
  // 批序单调:总序不得把后批节点排到前批之前(同批内可并行任意)
  for (let i = 1; i < order.length; i++) {
    const a = byId.get(order[i - 1]), b = byId.get(order[i]);
    if (a && b && b.batch < a.batch) errs.push(`batch-regression-${b.id}-after-${a.id}`);
  }
  // 卡轮单调:有卡节点按轮次先后,未批先卡由批序+依赖双挡
  const cardSeq = order.filter(id => byId.get(id)?.cardRound != null);
  for (let i = 1; i < cardSeq.length; i++)
    if (byId.get(cardSeq[i]).cardRound < byId.get(cardSeq[i - 1]).cardRound)
      errs.push(`card-round-regression-${cardSeq[i]}`);
  if (order[order.length - 1] !== 'CLOSE') errs.push('close-not-last');
  const flipAllPos = pos.get('FLIP-all');
  for (const n of nodes) if (n.kind === 'flip' && n.id !== 'FLIP-all' && pos.get(n.id) > flipAllPos)
    errs.push(`flip-after-flip-all-${n.id}`);
  if (pos.get('S14') > Math.min(...nodes.filter(n => n.kind === 'flip').map(n => pos.get(n.id))))
    errs.push('flip-before-readback-S14');
  const refs = Object.entries(opts.letterRefs ?? {});
  const cnt = {}; for (const [, r] of refs) cnt[r] = (cnt[r] ?? 0) + 1;
  for (const [id, r] of refs) if (cnt[r] > 1) errs.push(`shared-letter-ref-${id}`);
  for (const k of Object.keys(opts)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (opts.executable === true) errs.push('executable-claim-forbidden');
  if (opts.dispatched === true) errs.push('dispatched-claim-forbidden');
  return errs;
}
export const PROPOSED_ORDER = DISPATCH_PLAN.flatMap(b => b.items);
export async function buildTotalOrder() {
  const nodes = totalOrderNodes(), ledger = ledgerReconcile(), rb = readbackReconcile();
  const readStatus = b => JSON.parse(readFileSync(join(HERE, `${b}-status-2026-12-23.json`), 'utf8'));
  const chain = readStatus('backup-full-chain-total-reconciliation-precondition'), cardTotal = readStatus('backup-approval-card-total-reconciliation-precondition');
  const curve = unlockCurve();
  // 逐批累计回执计入(SIM-ONLY真调用ledgerGate):批完该批节点回执封逐封独立letterRef计入
  const ledgerAll = ledgerRows();
  const receiptCurve = []; const events = [];
  for (const b of DISPATCH_PLAN) {
    for (const r of ledgerAll.filter(x => x.dispatchBatch === b.batch))
      events.push({ id: r.id, rulerSeat: r.rulerSeat, decision: 'approved', conditions: [], letterRef: 'SIM-ONLY-' + r.id, simOnly: true });
    receiptCurve.push({ batch: b.batch, counted: ledgerGate(events).counted, invalid: ledgerGate(events).invalid.length });
  }
  const crit = Math.max(...nodes.map(n => n.depth));
  const scenarios = [
    { name: 'proposed-order-valid', errs: validateTotalOrder(PROPOSED_ORDER) },
    { name: 'close-first-skip', errs: validateTotalOrder(['CLOSE', ...PROPOSED_ORDER.filter(x => x !== 'CLOSE')]) },
    { name: 'flip-before-S14', errs: validateTotalOrder(PROPOSED_ORDER.filter(x => x !== 'FLIP-all').concat([]).map(x => x).reduce((a, x) => x === 'S14' ? [...a, 'FLIP-all', x] : [...a, x], [])) },
    { name: 'card-S12-before-S10', errs: validateTotalOrder(PROPOSED_ORDER.map(x => x === 'S10' ? 'S12' : x === 'S12' ? 'S10' : x)) },
    { name: 'retained-batch2-early', errs: validateTotalOrder([...DISPATCH_PLAN[1].items, ...PROPOSED_ORDER.filter(x => !DISPATCH_PLAN[1].items.includes(x))]) },
    { name: 'missing-S14', errs: validateTotalOrder(PROPOSED_ORDER.filter(x => x !== 'S14')) },
    { name: 'duplicate-S01', errs: validateTotalOrder([...PROPOSED_ORDER, 'S01']) },
    { name: 'unknown-node', errs: validateTotalOrder([...PROPOSED_ORDER.slice(0, -1), 'S99']) },
    { name: 'shared-letter-ref', errs: validateTotalOrder(PROPOSED_ORDER, { letterRefs: { S01: 'L1', S02: 'L1' } }) },
    { name: 'executable-claim', errs: validateTotalOrder(PROPOSED_ORDER, { executable: true }) },
  ].map(s => ({ name: s.name, valid: s.errs.length === 0, errs: s.errs }));
  const fingerprint = sha(nodes.map(n => `${n.id}:b${n.batch}:r${n.cardRound ?? '-'}:rc${n.receipts}:c${n.criteria}:d${n.depth}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-full-chain-total-order-precondition', date: '2026-12-23',
    operator: 'liudi-s5', organ: 'backup', nodes, order: PROPOSED_ORDER,
    totalNodes: nodes.length, stepNodes: nodes.filter(n => n.kind === 'step').length,
    flipNodes: nodes.filter(n => n.kind === 'flip').length, closeNodes: nodes.filter(n => n.kind === 'close').length,
    batches: DISPATCH_PLAN.length, commanderBatches: DISPATCH_PLAN.filter(b => b.seat === 'commander').length,
    jamesBatches: DISPATCH_PLAN.filter(b => b.seat === 'james').length,
    cardRounds: CARD_ORDER.length, totalCards: nodes.reduce((a, n) => a + n.cards, 0),
    totalReceipts: nodes.reduce((a, n) => a + n.receipts, 0),
    ledgerTotal: ledger.total, ledgerCommander: ledger.commander, ledgerJames: ledger.james,
    seatMismatch: ledger.seatMismatch,
    seatMismatchNodes: nodes.filter(n => n.seatMismatchReceipts > 0).map(n => n.id),
    noReceiptNodes: nodes.filter(n => n.receipts === 0).map(n => n.id),
    totalCriteria: nodes.reduce((a, n) => a + n.criteria, 0), readbackCriteria: rb.critTotal,
    criticalPath: crit, criticalNodes: nodes.filter(n => n.depth === crit).map(n => n.id),
    frontier: nodes.filter(n => n.deps.length === 0).map(n => n.id),
    waves: topoWaves(STEPS).waves.map(w => w.length),
    curve: curve.map(c => c.readySteps), receiptCurve,
    planErrs: validatePlan(DISPATCH_PLAN), orderErrs: validateTotalOrder(PROPOSED_ORDER),
    chainErrs: validateChain(chain), cardTotalErrs: validateCardTotal(cardTotal),
    scenarios, fingerprint,
    trueDispatched: 0, trueReceipts: 0, trueCardsShown: 0, readyNow: 0, fourEvidence: '0/4',
    judgement: 'full-chain-total-order-mapped-awaiting-commander-ruling',
    boundary: '总序齐≠已派发≠已弹卡≠已施工≠已回读≠已翻牌≠已关闭≠四证齐(仍0/4);S11/S13/S14无回执封靠施工回读判据推进,S09/S12席位不一致6封待指挥官裁,逐单独立letterRef,裁前不派发不弹卡不真写',
    executed: false, dispatched: false, cardShown: false, registered: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateTotalOrderPackage(d) {
  const errs = [];
  if (d.totalNodes !== 20 || d.stepNodes !== 14 || d.flipNodes !== 5 || d.closeNodes !== 1) errs.push('节点台账漂移');
  if (d.batches !== 8 || d.commanderBatches !== 7 || d.jamesBatches !== 1) errs.push('批数/裁席漂移');
  if (d.cardRounds !== 4 || d.totalCards !== 5) errs.push('卡轮/卡数漂移');
  if (d.totalReceipts !== 27 || d.ledgerTotal !== 27 || d.ledgerCommander !== 19 || d.ledgerJames !== 8) errs.push('回执台账漂移');
  if (d.nodes.some(n => !n.receiptBatchMatch)) errs.push('回执批与节点批不一致');
  if (d.seatMismatch.length !== 6 || d.seatMismatchNodes.join(',') !== 'S09,S12') errs.push('席位不一致登记漂移');
  if (d.noReceiptNodes.join(',') !== 'S11,S13,S14') errs.push('无回执封节点漂移');
  if (d.totalCriteria !== 34 || d.readbackCriteria !== 34) errs.push('回读判据漂移');
  if (d.criticalPath !== 8 || d.criticalNodes.join(',') !== 'CLOSE') errs.push('关键路径漂移');
  if (d.frontier.join(',') !== 'S01,S02,S03,S04') errs.push('前沿漂移');
  if (d.curve.join(',') !== '4,6,9,11,13,14,14,14') errs.push('解锁曲线漂移');
  if (d.receiptCurve.map(c => c.counted).join(',') !== '4,6,15,18,21,21,26,27') errs.push('回执计入曲线漂移');
  if (d.planErrs.length || d.orderErrs.length) errs.push('派发/总序计划闸未过');
  if (d.chainErrs.length || d.cardTotalErrs.length) errs.push('上游validate未过');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (!sc['proposed-order-valid']?.valid) errs.push('提案总序未过闸');
  for (const n of ['close-first-skip', 'flip-before-S14', 'card-S12-before-S10', 'retained-batch2-early',
    'missing-S14', 'duplicate-S01', 'unknown-node', 'shared-letter-ref', 'executable-claim'])
    if (sc[n]?.valid) errs.push(n + '跳段未挡');
  if (d.trueDispatched || d.trueReceipts || d.trueCardsShown || d.readyNow || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'cardShown', 'accepted', 'closed'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份全链总序前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalNodes}节点${d.batches}批(指挥官${d.commanderBatches}/James${d.jamesBatches})、卡${d.totalCards}张${d.cardRounds}轮、回执${d.totalReceipts}封在册0、判据${d.totalCriteria}项、关键路径${d.criticalPath}、前沿${d.frontier.join('/')}、无回执封${d.noReceiptNodes.join('/')}、席位不一致${d.seatMismatch.length}封待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--show-card', '--close', '--send'].includes(x))) {
    console.error('拒绝:全链总序前置包只读本地不派发不弹卡不真写'); process.exit(2);
  }
  const d = await buildTotalOrder();
  const errs = validateTotalOrderPackage(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-full-chain-total-order-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-full-chain-total-order-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, nodes: d.totalNodes, batches: d.batches,
    criticalPath: d.criticalPath, frontier: d.frontier, curve: d.curve,
    receiptCurve: d.receiptCurve.map(c => c.counted), fourEvidence: d.fourEvidence,
    fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
