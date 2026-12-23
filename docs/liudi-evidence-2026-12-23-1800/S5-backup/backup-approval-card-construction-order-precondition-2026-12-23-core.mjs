// 接口卡五栏：归件=器官backup｜功能=备份批准卡施工序前置包(5卡嵌派发批的开卡轮次/串并行/夜里离线挂卡序,只读本地)｜输入=真调用combinedGate/stepRows/receiptLedger+DISPATCH_PLAN/STEPS｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不弹卡、不真写、不解密、不碰凭证。
// 真缺口:合并计划只定5场一卡、派发序只定20单8批——5张卡(S07/S08/S09/S10/S12)嵌进哪批哪轮开、
// 哪几张可同轮串行开、保留域卡S09/S12与指挥官卡混不混轮、S12依赖S10逼出几轮、夜里/离线/本地未验
// 逐轮挂哪几张,无一处实算;同名件施工前文件0、开关账「批准卡施工序」命中0。
// 本包真调用combinedGate判逐卡ready,不复制判定、不改上游本体。
// 诚实口径:施工序齐≠已派发≠已预告≠已弹卡≠已施工≠四证齐(仍0/4);模拟非真回执,executable恒false。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { combinedGate, stepRows, receiptLedger, buildTotal, validateTotal }
  from './backup-card-precondition-total-reconciliation-2026-12-23-core.mjs';
import { DISPATCH_PLAN, validatePlan as validateDispatchPlan, buildDispatch, validateDispatch }
  from './backup-dispatch-construction-order-precondition-2026-12-23-core.mjs';
import { SPECS } from './backup-five-session-merged-script-registry-precondition-2026-12-23-core.mjs';
import { ANNOUNCES } from './backup-card-announce-phrasing-registry-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
export const CARD_IDS = ['S07', 'S08', 'S09', 'S10', 'S12'];
// 卡台账:派发批/依赖/保留/裁席/面,真源STEPS+DISPATCH_PLAN+stepRows
export function cardRows() {
  const rows = stepRows();
  return CARD_IDS.map(id => {
    const step = STEPS.find(s => s.id === id), row = rows.find(r => r.step === id);
    const batch = DISPATCH_PLAN.find(b => b.items.includes(id));
    return { id, dispatchBatch: batch.batch, deps: [...step.deps], retained: row.retained,
      rulerSeat: row.rulerSeat, surface: row.surface, session: row.session, cards: 1,
      cardDeps: step.deps.filter(d => CARD_IDS.includes(d)) };
  });
}
// 开卡轮次(提案待指挥官裁):轮1指挥官双卡串行开(S07报警挂载→S08排期,异面无互依,逐场预告逐张点)
// →轮2保留域S09单列(James在场)→轮3 S10网盘→轮4保留域S12单列(依赖S10施工回读后才开);
// 一场一卡不变,同轮≠合并execute;单轮上限2卡,保留域卡不与指挥官卡同轮。
export const MAX_CARDS_PER_ROUND = 2;
export const CARD_ORDER = [
  { round: 1, seat: 'commander', cards: ['S07', 'S08'], note: '异面无互依,逐场预告串行点卡' },
  { round: 2, seat: 'james', cards: ['S09'], note: '保留域workflow/secret单列,James在场才开' },
  { round: 3, seat: 'commander', cards: ['S10'], note: '网盘真写,依赖S03+S05回执' },
  { round: 4, seat: 'james', cards: ['S12'], note: '保留域单列,依赖S10施工回读' },
];
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
// 施工序计划闸:逐名拒违规序,executable恒false,ready只给开卡资格
export function validateOrder(plan, opts = {}) {
  const errs = [];
  if (!Array.isArray(plan) || !plan.length) return ['plan-empty'];
  const byId = new Map(cardRows().map(c => [c.id, c]));
  const seen = new Map();
  for (const r of plan) {
    if (!r.cards?.length) errs.push(`round${r.round}:empty-round`);
    if ((r.cards?.length ?? 0) > MAX_CARDS_PER_ROUND) errs.push(`round${r.round}:round-over-limit-${MAX_CARDS_PER_ROUND}`);
    if (opts.isNight && r.cards?.length) errs.push(`round${r.round}:night-no-new-card`);
    for (const id of r.cards ?? []) {
      const c = byId.get(id);
      if (!c) { errs.push(`round${r.round}:unknown-card-${id}`); continue; }
      if (seen.has(id)) errs.push(`duplicate-card-${id}`);
      seen.set(id, r.round);
      if (c.rulerSeat !== r.seat) errs.push(`round${r.round}:seat-mixed-${id}-want-${c.rulerSeat}`);
      if (r.seat === 'commander' && c.retained) errs.push(`round${r.round}:retained-in-commander-round-${id}`);
      if (opts.jamesOnline === false && c.retained) errs.push(`round${r.round}:retained-offline-hang-${id}`);
    }
  }
  for (const id of CARD_IDS) if (!seen.has(id)) errs.push(`missing-card-${id}`);
  for (const c of cardRows()) for (const d of c.cardDeps)
    if (seen.has(c.id) && seen.has(d) && seen.get(d) >= seen.get(c.id))
      errs.push(`card-dep-order-violation-${c.id}-not-after-${d}`);
  const refs = opts.letterRefs ?? {};
  const refSeen = new Map();
  for (const [id, ref] of Object.entries(refs)) {
    if (refSeen.has(ref)) errs.push(`same-letter-ref-${id}-${refSeen.get(ref)}`);
    refSeen.set(ref, id);
  }
  const raw = JSON.stringify(plan).toLowerCase();
  for (const f of FORBIDDEN) if (raw.includes(`"${f}"`)) errs.push(`credential-key-${f}`);
  if (opts.executable === true) errs.push('executable-claim-rejected');
  return errs;
}
// 逐轮解锁曲线(SIM-ONLY:假设逐轮回执+双登记齐,真调用combinedGate;非真回执)
export function roundCurve() {
  const R = (stepId, ruler = 'commander') => ({ stepId, ruler, decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
  const allR = STEPS.map(s => R(s.id, s.phase === 'retained-gate' ? 'james' : 'commander'));
  const regS = ids => ids.map(id => ({ step: id, specHash: SPECS[id].specHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }));
  const regA = ids => ids.map(id => ({ step: id, announceHash: ANNOUNCES[id].announceHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }));
  const opened = [];
  return CARD_ORDER.map(r => {
    opened.push(...r.cards);
    const g = combinedGate(allR, regS(opened), regA(opened), {});
    return { round: r.round, seat: r.seat, cards: [...r.cards], cumulativeOpened: [...opened],
      readyCards: g.readyCards, hangCards: g.hangCards, blockedCards: g.blockedCards };
  });
}
export async function buildOrder() {
  const [total, dispatch] = [await buildTotal(), await buildDispatch()];
  const cards = cardRows(), ledger = receiptLedger(), curve = roundCurve();
  const R = (stepId, ruler = 'commander') => ({ stepId, ruler, decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
  const allR = STEPS.map(s => R(s.id, s.phase === 'retained-gate' ? 'james' : 'commander'));
  const regS = ids => ids.map(id => ({ step: id, specHash: SPECS[id].specHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }));
  const regA = ids => ids.map(id => ({ step: id, announceHash: ANNOUNCES[id].announceHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }));
  const sc = (name, receipts, sIds, aIds, ctx = {}) => {
    const g = combinedGate(receipts, regS(sIds), regA(aIds), ctx);
    return { name, ready: g.readyCards, hang: g.hangCards, blocked: g.blockedCards, invalid: g.invalid };
  };
  const scenarios = [
    sc('no-receipt-no-registration', [], [], []),
    sc('round1-only-ready', allR, ['S07', 'S08'], ['S07', 'S08']),
    sc('all-rounds-ready', allR, CARD_IDS, CARD_IDS),
    sc('all-ready-night', allR, CARD_IDS, CARD_IDS, { isNight: true }),
    sc('all-ready-offline', allR, CARD_IDS, CARD_IDS, { jamesOnline: false }),
    sc('all-ready-not-local-verified', allR, CARD_IDS, CARD_IDS, { localVerified: false }),
    sc('s12-before-s10-registration', allR, ['S12'], ['S12']),
    sc('receipts-only-no-registration', allR, [], []),
  ];
  const fingerprint = sha(cards.map(c => `${c.id}:b${c.dispatchBatch}:${c.rulerSeat}`).join('|')
    + '#' + CARD_ORDER.map(r => r.cards.join('+')).join('>')).slice(0, 12);
  return {
    kind: 'backup-approval-card-construction-order-precondition', date: '2026-12-23',
    operator: 'liudi-s5', organ: 'backup',
    cards, totalCards: cards.length, retainedCards: cards.filter(c => c.retained).length,
    commanderCards: cards.filter(c => c.rulerSeat === 'commander').length,
    jamesCards: cards.filter(c => c.rulerSeat === 'james').length,
    order: CARD_ORDER, rounds: CARD_ORDER.length, maxCardsPerRound: MAX_CARDS_PER_ROUND,
    sessions: 5, cardsPerSession: 1,
    receiptLedgerTotal: ledger.total, receiptCommander: ledger.commander, receiptJames: ledger.james,
    curve, scenarios,
    planErrs: validateOrder(CARD_ORDER),
    upstreamErrs: { total: validateTotal(total), dispatch: validateDispatch(dispatch),
      dispatchPlan: validateDispatchPlan(DISPATCH_PLAN) },
    trueReceipts: 0, trueRegistered: 0, readyCardsNow: 0, dispatched: 0,
    fourEvidence: '0/4', fingerprint,
    judgement: 'approval-card-construction-order-precondition-awaiting-receipts',
    boundary: '施工序齐≠已派发≠已预告≠已弹卡≠已施工≠四证齐(仍0/4);一场一卡,同轮串行预告不合并execute,保留域单列James在场,夜里不弹新卡,离线挂pending-james',
    executed: false, dispatchedFlag: false, announced: false, registered: false, cardShown: false,
    mounted: false, remoteWritten: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateOrderPackage(d) {
  const errs = [];
  if (d.cards.map(c => c.id).join(',') !== 'S07,S08,S09,S10,S12') errs.push('五卡集漂移');
  if (d.totalCards !== 5 || d.retainedCards !== 2) errs.push('卡数/保留域漂移');
  if (d.commanderCards !== 3 || d.jamesCards !== 2) errs.push('裁席漂移');
  if (d.rounds !== 4 || d.maxCardsPerRound !== 2) errs.push('轮次漂移');
  if (d.planErrs.length) errs.push('施工序计划闸未过:' + d.planErrs.join(','));
  if (d.curve.map(c => c.readyCards).join(',') !== '2,3,4,5') errs.push('逐轮解锁曲线漂移');
  if (d.receiptLedgerTotal !== 15 || d.receiptCommander !== 9 || d.receiptJames !== 6) errs.push('回执台账漂移');
  if (d.trueReceipts !== 0 || d.readyCardsNow !== 0 || d.fourEvidence !== '0/4') errs.push('真数漂移');
  if (Object.values(d.upstreamErrs).some(e => e.length)) errs.push('上游validate未过');
  for (const k of ['executed', 'announced', 'registered', 'cardShown', 'accepted', 'closed'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份批准卡施工序前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};5卡4轮(轮1 S07+S08串行/轮2 S09保留域/轮3 S10/轮4 S12保留域依赖S10),一场一卡,回执台账${d.receiptLedgerTotal}封(指挥官${d.receiptCommander}/James${d.receiptJames}),真回执0、ready卡0、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--show-card') || process.argv.includes('--execute')) {
    console.error('拒绝:只读前置包,不弹卡不真写'); process.exit(2);
  }
  const d = await buildOrder();
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-approval-card-construction-order-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-approval-card-construction-order-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, cards: d.totalCards, rounds: d.rounds,
    curve: d.curve.map(c => c.readyCards), readyNow: d.readyCardsNow, fourEvidence: d.fourEvidence,
    fingerprint: d.fingerprint }, null, 2));
  process.exit(1); // 四证0/4报警态
}
