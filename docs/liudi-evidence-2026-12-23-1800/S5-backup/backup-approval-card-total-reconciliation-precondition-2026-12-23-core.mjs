// 接口卡五栏：归件=器官backup｜功能=备份批准卡总对账前置包(合并计划/脚本登记/句式登记/开卡总对账/施工序/回执台账六层批准卡总对账,只读本地)｜输入=真调用mergeable/sessionPlan+stepRows/combinedGate/receiptLedger+cardRows/CARD_ORDER/validateOrder/roundCurve+ledgerRows/reconcile/ledgerGate+SPECS/ANNOUNCES｜输出=总对账投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不弹卡、不真写、不解密、不碰凭证。
// 真缺口:批准卡六层逐层交付后无批准卡总面——同一张卡在合并计划/脚本/句式/开卡总对账/施工序轮次/派发批/回执台账七处
// 的面/保留/席位/场次/指纹/轮次/批/回执封数是否对版,10对合并判定与一场一卡是否一致,S09/S12卡席james与派发裁席commander
// 不一致6封在总面怎样登记,六层五件套齐不齐,无一处实算;同名件施工前文件0、开关账「批准卡总对账」命中0。
// 本包真调用六层判定聚合,不复制判定、不改上游本体。诚实口径:总对账齐≠回执已到≠已预告≠已弹卡≠已施工≠四证齐(仍0/4);
// 席位不一致只登记待指挥官裁,不擅自改席;executable恒false,ready只给开卡资格。
import { writeFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { CARD_STEPS, CARD_SURFACES, mergeable, sessionPlan, buildPlan, validatePlan }
  from './backup-approval-card-merge-plan-precondition-2026-12-23-core.mjs';
import { SPECS, buildRegistry, validateRegistry }
  from './backup-five-session-merged-script-registry-precondition-2026-12-23-core.mjs';
import { ANNOUNCES, buildAnnounceRegistry, validateAnnounceRegistry }
  from './backup-card-announce-phrasing-registry-precondition-2026-12-23-core.mjs';
import { stepRows, combinedGate, receiptLedger, buildTotal, validateTotal }
  from './backup-card-precondition-total-reconciliation-2026-12-23-core.mjs';
import { CARD_IDS, CARD_ORDER, cardRows, validateOrder, roundCurve, buildOrder, validateOrderPackage }
  from './backup-approval-card-construction-order-precondition-2026-12-23-core.mjs';
import { ledgerRows, reconcile, ledgerGate, buildLedger, validateLedger }
  from './backup-receipt-ledger-total-reconciliation-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
// 六层五件套(core/verify/status/page/evidence)
const layerFiles = base => [
  `${base}-2026-12-23-core.mjs`, `verify-${base}-2026-12-23.mjs`,
  `${base}-status-2026-12-23.json`, `${base}-page-2026-12-23.md`, `${base}-evidence-2026-12-23.md`];
export const LAYERS = [
  { layer: 'merge-plan', label: '批准卡合并计划', files: layerFiles('backup-approval-card-merge-plan-precondition') },
  { layer: 'script-registry', label: '五场合并脚本登记', files: layerFiles('backup-five-session-merged-script-registry-precondition') },
  { layer: 'announce-registry', label: '开卡预告句式登记', files: layerFiles('backup-card-announce-phrasing-registry-precondition') },
  { layer: 'card-precondition-total', label: '开卡前置总对账', files: layerFiles('backup-card-precondition-total-reconciliation') },
  { layer: 'construction-order', label: '批准卡施工序', files: layerFiles('backup-approval-card-construction-order-precondition') },
  { layer: 'receipt-ledger-total', label: '回执台账总对账', files: layerFiles('backup-receipt-ledger-total-reconciliation-precondition') },
];
export function layerPresence() {
  return LAYERS.map(L => {
    const present = L.files.filter(f => existsSync(join(HERE, f)));
    return { layer: L.layer, label: L.label, present: present.length, of: L.files.length,
      missing: L.files.filter(f => !existsSync(join(HERE, f))),
      bytes: present.reduce((a, f) => a + statSync(join(HERE, f)).size, 0) };
  });
}
// 逐卡跨层对版:面/保留/卡席/场次/指纹钉/轮次席/派发批/回执3封;席位不一致单列不掩盖
export function cardTotalRows() {
  const pre = stepRows(), ord = cardRows(), sessions = sessionPlan().sessions, ledger = ledgerRows();
  return CARD_IDS.map(id => {
    const p = pre.find(r => r.step === id), o = ord.find(c => c.id === id);
    const session = sessions.find(s => s.steps[0] === id);
    const round = CARD_ORDER.find(r => r.cards.includes(id));
    const cardReceipts = ledger.filter(r => r.layer === 'card' && r.item === id);
    const checks = {
      preconditionConsistent: p.consistent,
      surfaceMatch: CARD_SURFACES[id].surface === p.surface && SPECS[id].surface === p.surface && ANNOUNCES[id].surface === p.surface,
      retainedMatch: CARD_SURFACES[id].retained === p.retained && o.retained === p.retained,
      cardSeatMatch: p.rulerSeat === o.rulerSeat && p.rulerSeat === (p.retained ? 'james' : 'commander'),
      sessionOneCard: session.cards === 1 && session.steps.length === 1 && p.cards === 1,
      announcePinsSpec: ANNOUNCES[id].specHash === SPECS[id].specHash && p.specHash === SPECS[id].specHash && p.announceHash === ANNOUNCES[id].announceHash,
      roundSeatMatch: round.seat === p.rulerSeat,
      dispatchBatchMatch: cardReceipts.every(r => r.dispatchBatch === o.dispatchBatch),
      receiptsThree: cardReceipts.length === 3 && cardReceipts.every(r => r.rulerSeat === p.rulerSeat && r.onFile === 0),
    };
    return { id, surface: p.surface, retained: p.retained, cardSeat: p.rulerSeat,
      session: session.session, round: round.round, roundSeat: round.seat,
      dispatchBatch: o.dispatchBatch, dispatchRuler: cardReceipts[0]?.dispatchRuler ?? null,
      seatVsDispatchConsistent: cardReceipts.every(r => r.seatConsistent),
      receipts: cardReceipts.length, specHash: p.specHash, announceHash: p.announceHash,
      cardDeps: o.cardDeps, checks, consistent: Object.values(checks).every(Boolean) };
  });
}
// 10对合并判定:异面全不可合并,与一场一卡/逐轮串行口径一致
export function mergePairs() {
  const pairs = [];
  for (let i = 0; i < CARD_IDS.length; i++) for (let j = i + 1; j < CARD_IDS.length; j++) {
    const m = mergeable(CARD_IDS[i], CARD_IDS[j]);
    pairs.push({ a: CARD_IDS[i], b: CARD_IDS[j], mergeable: m.mergeable, reasons: m.reasons });
  }
  return pairs;
}
export async function buildCardTotal() {
  const [plan, registry, announce, total, order, ledgerPkg] =
    [await buildPlan(), await buildRegistry(), await buildAnnounceRegistry(),
     await buildTotal(), await buildOrder(), await buildLedger()];
  const rows = cardTotalRows(), pairs = mergePairs(), presence = layerPresence();
  const ledger = receiptLedger(), rec = reconcile();
  const R = (stepId, ruler = 'commander') => ({ stepId, ruler, decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
  const allR = STEPS.map(s => R(s.id, s.phase === 'retained-gate' ? 'james' : 'commander'));
  const regS = ids => ids.map(id => ({ step: id, specHash: SPECS[id].specHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }));
  const regA = ids => ids.map(id => ({ step: id, announceHash: ANNOUNCES[id].announceHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }));
  const cardLedgerEvents = ledgerRows().filter(r => r.layer === 'card')
    .map(r => ({ id: r.id, rulerSeat: r.rulerSeat, decision: 'approved', conditions: [], letterRef: 'SIM-ONLY-' + r.id, simOnly: true }));
  const sc = (name, receipts, sIds, aIds, ctx = {}) => {
    const g = combinedGate(receipts, regS(sIds), regA(aIds), ctx);
    return { name, ready: g.readyCards, hang: g.hangCards, blocked: g.blockedCards, invalid: g.invalid };
  };
  const scenarios = [
    sc('no-receipt-no-registration', [], [], []),
    sc('receipts-only', allR, [], []),
    sc('script-only', allR, CARD_IDS, []),
    sc('announce-only', allR, [], CARD_IDS),
    sc('all-layers-ready', allR, CARD_IDS, CARD_IDS),
    sc('all-ready-night', allR, CARD_IDS, CARD_IDS, { isNight: true }),
    sc('all-ready-offline', allR, CARD_IDS, CARD_IDS, { jamesOnline: false }),
    sc('all-ready-not-local-verified', allR, CARD_IDS, CARD_IDS, { localVerified: false }),
    sc('round1-only', allR, ['S07', 'S08'], ['S07', 'S08']),
    { name: 'card-ledger-15-counted', counted: ledgerGate(cardLedgerEvents).counted,
      invalid: ledgerGate(cardLedgerEvents).invalid.length },
    { name: 'card-ledger-same-letter-ref', counted: ledgerGate(
        cardLedgerEvents.map((e, i) => i === 14 ? { ...e, letterRef: cardLedgerEvents[0].letterRef } : e)).counted,
      invalid: ledgerGate(cardLedgerEvents.map((e, i) => i === 14 ? { ...e, letterRef: cardLedgerEvents[0].letterRef } : e)).invalid.length },
  ];
  const fingerprint = sha(rows.map(r => `${r.id}:${r.specHash}:${r.announceHash}:r${r.round}:b${r.dispatchBatch}`).join('|')
    + '#' + pairs.filter(p => p.mergeable).length + '#' + rec.seatMismatch.join(',')).slice(0, 12);
  return {
    kind: 'backup-approval-card-total-reconciliation-precondition', date: '2026-12-23',
    operator: 'liudi-s5', organ: 'backup',
    rows, consistentCards: rows.filter(r => r.consistent).length,
    totalCards: rows.length, retainedCards: rows.filter(r => r.retained).length,
    commanderCards: rows.filter(r => r.cardSeat === 'commander').length,
    jamesCards: rows.filter(r => r.cardSeat === 'james').length,
    surfaces: rows.map(r => r.surface), rounds: CARD_ORDER.length,
    curve: roundCurve().map(c => c.readyCards),
    pairs, mergeablePairs: pairs.filter(p => p.mergeable).length, totalPairs: pairs.length,
    presence, presenceComplete: presence.filter(p => p.present === p.of).length,
    presenceBytes: presence.reduce((a, p) => a + p.bytes, 0),
    cardReceipts: ledger.total, cardReceiptCommander: ledger.commander, cardReceiptJames: ledger.james,
    ledgerTotal: rec.total, ledgerCommander: rec.commander, ledgerJames: rec.james,
    seatMismatch: rec.seatMismatch, seatMismatchCards: rows.filter(r => !r.seatVsDispatchConsistent).map(r => r.id),
    orderPlanErrs: validateOrder(CARD_ORDER),
    upstreamErrs: { plan: validatePlan(plan), registry: validateRegistry(registry),
      announce: validateAnnounceRegistry(announce), total: validateTotal(total),
      order: validateOrderPackage(order), ledger: validateLedger(ledgerPkg) },
    upstreamFingerprints: { total: total.fingerprint, order: order.fingerprint, ledger: ledgerPkg.fingerprint },
    scenarios, fingerprint,
    trueReceipts: 0, trueRegistered: 0, readyCardsNow: 0, fourEvidence: '0/4',
    judgement: 'approval-card-layers-reconciled-awaiting-receipts-seat-mismatch-pending-ruling',
    boundary: '总对账齐≠回执已到≠已预告≠已弹卡≠已施工≠四证齐(仍0/4);一场一卡10对全不可合并,逐轮串行预告不合并execute,S09/S12卡席james与派发裁席commander不一致6封待指挥官裁,夜里不弹新卡,离线挂pending-james',
    executed: false, dispatched: false, announced: false, registered: false, cardShown: false,
    mounted: false, remoteWritten: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateCardTotal(d) {
  const errs = [];
  if (d.rows.map(r => r.id).join(',') !== 'S07,S08,S09,S10,S12') errs.push('五卡集漂移');
  if (d.consistentCards !== 5 || d.rows.some(r => !r.consistent)) errs.push('逐卡跨层对版漂移');
  if (d.totalCards !== 5 || d.retainedCards !== 2 || d.commanderCards !== 3 || d.jamesCards !== 2) errs.push('卡数/保留/裁席漂移');
  if (new Set(d.surfaces).size !== 5) errs.push('执行面不唯一');
  if (new Set(d.rows.map(r => r.specHash)).size !== 5 || new Set(d.rows.map(r => r.announceHash)).size !== 5) errs.push('指纹不唯一');
  if (d.rows.map(r => r.round).join(',') !== '1,1,2,3,4') errs.push('轮次漂移');
  if (d.rows.map(r => r.dispatchBatch).join(',') !== '3,3,3,4,5') errs.push('派发批漂移');
  if (d.curve.join(',') !== '2,3,4,5') errs.push('逐轮曲线漂移');
  if (d.totalPairs !== 10 || d.mergeablePairs !== 0) errs.push('合并对漂移');
  if (d.presenceComplete !== 6 || d.presence.some(p => p.missing.length)) errs.push('六层五件套不齐');
  if (d.cardReceipts !== 15 || d.cardReceiptCommander !== 9 || d.cardReceiptJames !== 6) errs.push('开卡回执漂移');
  if (d.ledgerTotal !== 27 || d.ledgerCommander !== 19 || d.ledgerJames !== 8) errs.push('回执台账漂移');
  if (d.seatMismatch.length !== 6 || d.seatMismatchCards.join(',') !== 'S09,S12') errs.push('席位不一致登记漂移');
  if (d.orderPlanErrs.length) errs.push('施工序计划闸未过');
  if (Object.values(d.upstreamErrs).some(e => e.length)) errs.push('上游validate未过');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['all-layers-ready']?.ready !== 5) errs.push('全层齐就绪非5');
  if (sc['receipts-only']?.ready !== 0 || sc['script-only']?.ready !== 0 || sc['announce-only']?.ready !== 0) errs.push('单层冒充全层齐');
  if (sc['all-ready-night']?.ready !== 0 || sc['all-ready-offline']?.hang !== 5 || sc['all-ready-not-local-verified']?.ready !== 0) errs.push('夜里/离线/本地验证处置漂移');
  if (sc['round1-only']?.ready !== 2) errs.push('逐轮喂闸非2');
  if (sc['card-ledger-15-counted']?.counted !== 15) errs.push('开卡台账15封未计满');
  if (sc['card-ledger-same-letter-ref']?.counted !== 13) errs.push('同信跨封整组作废漂移');
  if (d.trueReceipts !== 0 || d.trueRegistered !== 0 || d.readyCardsNow !== 0 || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'announced', 'registered', 'cardShown', 'accepted', 'closed'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份批准卡总对账前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};六层五件套齐${d.presenceComplete}/6、逐卡跨层对版${d.consistentCards}/5、5卡(保留域${d.retainedCards},指挥官${d.commanderCards}/James${d.jamesCards})、10对可合并${d.mergeablePairs}、开卡回执${d.cardReceipts}封在册0、席位不一致${d.seatMismatch.length}封(${d.seatMismatchCards.join('/')})待裁、ready卡0、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--show-card', '--register', '--announce', '--dispatch', '--send'].includes(x))) {
    console.error('拒绝:批准卡总对账前置包只读本地不弹卡不真写'); process.exit(2);
  }
  const d = await buildCardTotal();
  const errs = validateCardTotal(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-approval-card-total-reconciliation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-approval-card-total-reconciliation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, consistent: `${d.consistentCards}/5`,
    presence: `${d.presenceComplete}/6`, mergeablePairs: `${d.mergeablePairs}/${d.totalPairs}`,
    seatMismatch: d.seatMismatch.length, readyNow: d.readyCardsNow, fourEvidence: d.fourEvidence,
    fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
