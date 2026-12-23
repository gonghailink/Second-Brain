// 接口卡五栏：归件=器官backup｜功能=备份全链总对账前置包(登记台→施工序→回执台→开卡三层→施工回读→四证翻牌→验收关闭七层总对账,只读本地)｜输入=真调用七层build/validate+closeGate链式判定｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:七层逐层交付后无全链总对账面——逐层五件套齐不齐、validate全过否、真数逐层对版否、链上前沿卡哪层、
// 跳层宣称(无回执先翻牌/无证据先关闭)全链挡不挡,无一处实算;任一层漂移都可能让下游误判ready。
// 诚实口径:全链总对账齐≠回执已到≠已施工≠四证齐(仍0/4)≠已验收关闭;真回执/真证据/真翻牌/真关闭全0,前沿=首波四裁回执。
import { writeFileSync, statSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import * as reg from './backup-four-evidence-registry-update-total-reconciliation-2026-12-23-core.mjs';
import * as con from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
import * as rec from './backup-receipt-registry-total-reconciliation-2026-12-23-core.mjs';
import * as card from './backup-card-precondition-total-reconciliation-2026-12-23-core.mjs';
import * as rb from './backup-construction-readback-acceptance-precondition-2026-12-23-core.mjs';
import * as flip from './backup-four-evidence-flip-precondition-2026-12-23-core.mjs';
import * as close from './backup-acceptance-close-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const piece = f => { try { const b = statSync(join(HERE, f)).size; return { file: f, present: b > 0, bytes: b }; }
  catch { return { file: f, present: false, bytes: 0 }; } };
// 七层登记(提案待指挥官裁):层序即依赖序,下层真数未动上层不得宣称ready
export const CHAIN_LAYERS = [
  { id: 'registry-desks', base: 'backup-four-evidence-registry-update-total-reconciliation' },
  { id: 'construction-order', base: 'backup-four-evidence-true-evidence-construction-precondition' },
  { id: 'receipt-registry', base: 'backup-receipt-registry-total-reconciliation' },
  { id: 'card-precondition', base: 'backup-card-precondition-total-reconciliation' },
  { id: 'construction-readback', base: 'backup-construction-readback-acceptance-precondition' },
  { id: 'four-evidence-flip', base: 'backup-four-evidence-flip-precondition' },
  { id: 'acceptance-close', base: 'backup-acceptance-close-precondition' },
];
const fiveSet = base => [`${base}-2026-12-23-core.mjs`, `verify-${base}-2026-12-23.mjs`,
  `${base}-status-2026-12-23.json`, `${base}-page-2026-12-23.md`, `${base}-evidence-2026-12-23.md`].map(piece);
// 链式场景SIM-ONLY:真调用closeGate(内含flipGate→readbackGate),逐段加料看前沿推进,跳层必须挡
const R = s => ({ stepId: s.id, ruler: s.phase === 'retained-gate' ? 'james' : 'commander', decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
const EV = id => ({ stepId: id, letterRef: 'SIM-ONLY', executorSeat: 'liudi-s5', snapshotRef: 'SIM-SNAPSHOT',
  rollbackRef: 'SIM-ROLLBACK', criteria: Object.fromEntries(rb.READBACK_CRITERIA[id].map(c => [c, true])),
  deskEventRefs: [...con.STEP_DESKS[id]], simOnly: true });
const ACC = id => ({ stepId: id, decision: 'accept', letterRef: 'SIM-ONLY',
  acceptorSeat: STEPS.find(s => s.id === id).retained ? 'james' : 'commander', simOnly: true });
const FLIP = pid => ({ proofId: pid, decision: 'approved', letterRef: 'SIM-ONLY', ruler: 'commander', registrarSeat: 'liudi-s5', simOnly: true });
const CLOSE = () => ({ decision: 'approved', letterRef: 'SIM-ONLY', ruler: 'commander', registrarSeat: 'liudi-s5',
  evidencePackRef: 'SIM-EVIDENCE-PACK', ledgerRef: 'SIM-LEDGER', openBlockers: 0, simOnly: true });
export function chainScenarios() {
  const receipts = STEPS.map(R), evidences = rb.CONSTRUCTION_STEPS.map(EV), acceptances = rb.CONSTRUCTION_STEPS.map(ACC);
  const flips = [...flip.PROOF_IDS.map(FLIP), FLIP('all')];
  const sim = (name, r, e, a, f, c) => { const g = close.closeGate(r, e, a, f, c);
    return { name, satisfied: g.satisfiedCount, fourEvidence: g.fourEvidence, overall: g.overallFlipped,
      readyForClose: g.readyForClose, invalid: g.invalid.length, executable: g.executable }; };
  return [
    sim('true-empty', [], [], [], [], []),
    sim('receipts-only', receipts, [], [], [], []),
    sim('receipts-evidence-acceptance-no-flip', receipts, evidences, acceptances, [], []),
    sim('flips-no-close', receipts, evidences, acceptances, flips, []),
    sim('full-chain', receipts, evidences, acceptances, flips, [CLOSE()]),
    sim('skip-to-close', [], [], [], [], [CLOSE()]),
    sim('skip-to-flip-close', [], [], [], flips, [CLOSE()]),
    sim('evidence-without-receipts', [], evidences, acceptances, flips, [CLOSE()]),
  ];
}
export async function buildChain() {
  // 各层status为上游--write实跑落盘件,回读后真调用各层validate判对版;不递归重build防指数膨胀
  const read = base => JSON.parse(readFileSync(join(HERE, `${base}-status-2026-12-23.json`), 'utf8'));
  const [dReg, dCon, dRec, dCard, dRb, dFlip, dClose] = CHAIN_LAYERS.map(l => read(l.base));
  const layers = CHAIN_LAYERS.map((l, i) => { const pieces = fiveSet(l.base);
    return { ...l, pieces, fiveSet: pieces.filter(p => p.present).length,
      bytes: pieces.reduce((a, p) => a + p.bytes, 0),
      validateErrs: [reg.validateTotal(dReg), con.validatePrecondition(dCon), rec.validateTotal(dRec),
        card.validateTotal(dCard), rb.validateReadback(dRb), flip.validateFlipPackage(dFlip),
        close.validateClosePackage(dClose)][i] }; });
  const criteriaTotal = Object.values(rb.READBACK_CRITERIA).reduce((a, c) => a + c.length, 0);
  const trueNumbers = {
    desks: dReg.desks, desksFiveSet: dReg.fiveSetComplete, desksValidateOk: dReg.validateOk, trueEventsSum: dReg.trueEventsSum,
    steps: dCon.steps, waves: dCon.waves, constructionReceipts: dCon.receiptsOnFile, readySteps: dCon.readySteps,
    receiptSheets: dRec.sheets ?? dRec.layers?.reduce((a, l) => a + l.sheets, 0),
    receiptItems: dRec.totalItems ?? dRec.layers?.reduce((a, l) => a + l.totalItems, 0),
    cardSessions: card.stepRows().length, cardReceiptLedger: card.receiptLedger().length ?? card.receiptLedger().total ?? null,
    readbackCriteria: criteriaTotal, readbackReadyClose: dRb.readyClose ?? 0,
    proofs: flip.PROOF_IDS.length, satisfied: dFlip.satisfiedCount ?? 0,
    closeCriteria: close.CLOSE_CRITERIA.length, readyForClose: dClose.readyForClose,
    fourEvidence: dClose.fourEvidence, overallFlipped: dClose.overallFlipped };
  const scenarios = chainScenarios();
  const fingerprint = sha(layers.map(l => l.id + ':' + l.fiveSet + ':' + l.validateErrs.length).join('|')).slice(0, 12);
  return { kind: 'backup-full-chain-total-reconciliation-precondition', date: '2026-12-23', operator: 'liudi-s5',
    layers, layerCount: layers.length, fiveSetComplete: layers.filter(l => l.fiveSet === 5).length,
    validateOk: layers.filter(l => l.validateErrs.length === 0).length,
    totalBytes: layers.reduce((a, l) => a + l.bytes, 0), trueNumbers, scenarios,
    frontier: 'wave1-four-ruling-receipts-S01-S04', receiptsOnFile: 0, evidenceOnFile: 0,
    flipsOnFile: 0, closesOnFile: 0, fourEvidence: '0/4', overallFlipped: false, readyForClose: false,
    fingerprint, judgement: 'backup-full-chain-mapped-awaiting-wave1-receipts',
    boundary: '全链总对账齐≠回执已到≠已施工≠四证齐(仍0/4)≠已验收关闭;七层五件套+validate对版只证前置面齐,真推进从首波四裁回执起逐层走',
    executed: false, registered: false, remoteWritten: false, decrypted: false, mounted: false,
    workflowModified: false, credentialTouched: false, deployed: false, accepted: false, closed: false, sent: false, ruling: null };
}
export function validateChain(d) {
  const errs = [];
  if (d.layerCount !== 7 || d.layers.length !== 7) errs.push('全链层数非7');
  if (d.fiveSetComplete !== 7) errs.push('五件套未齐7层');
  if (d.validateOk !== 7) errs.push('validate未全过7层');
  const t = d.trueNumbers;
  if (t.desks !== 13 || t.desksFiveSet !== 13 || t.trueEventsSum !== 0) errs.push('登记台真数漂移');
  if (t.steps !== 14 || t.constructionReceipts !== 0 || t.readySteps !== 0) errs.push('施工序真数漂移');
  if (t.receiptSheets !== 6 || t.receiptItems !== 27) errs.push('回执台真数漂移');
  if (t.cardSessions !== 5) errs.push('开卡场次漂移');
  if (t.readbackCriteria !== 34 || t.readbackReadyClose !== 0) errs.push('回读真数漂移');
  if (t.proofs !== 4 || t.satisfied !== 0 || t.closeCriteria !== 6 || t.readyForClose) errs.push('翻牌/关闭真数漂移');
  if (d.receiptsOnFile || d.evidenceOnFile || d.flipsOnFile || d.closesOnFile) errs.push('真回执/证据/翻牌/关闭冒充');
  if (d.fourEvidence !== '0/4' || d.overallFlipped || d.readyForClose) errs.push('四证/关闭冒充');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['true-empty']?.readyForClose || sc['receipts-only']?.satisfied !== 0) errs.push('空链/只回执误判');
  if (sc['receipts-evidence-acceptance-no-flip']?.satisfied !== 0 || sc['receipts-evidence-acceptance-no-flip']?.readyForClose) errs.push('无翻牌误翻');
  if (!sc['flips-no-close']?.overall || sc['flips-no-close']?.readyForClose) errs.push('翻牌无关闭误判');
  if (!sc['full-chain']?.readyForClose || sc['full-chain']?.fourEvidence !== '4/4') errs.push('全链模拟非ready');
  for (const n of ['skip-to-close', 'skip-to-flip-close', 'evidence-without-receipts'])
    if (sc[n]?.readyForClose) errs.push(n + '跳层未挡');
  if (d.scenarios.some(s => s.executable)) errs.push('executable冒充');
  if (d.executed || d.accepted || d.closed || d.ruling !== null) errs.push('冒充已执行/验收/关闭/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份全链总对账一页 2026-12-23（未发送,待指挥官验收）\n\n七层五件套${d.fiveSetComplete}/7、validate全过${d.validateOk}/7、四证${d.fourEvidence}、前沿${d.frontier}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--execute') || process.argv.includes('--close')) { console.error('拒绝:只读前置包不真写不真关闭'); process.exit(2); }
  const d = await buildChain();
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-full-chain-total-reconciliation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-full-chain-total-reconciliation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, layers: d.layerCount, fiveSet: d.fiveSetComplete,
    validateOk: d.validateOk, fourEvidence: d.fourEvidence, frontier: d.frontier, fingerprint: d.fingerprint,
    errs: validateChain(d) }));
  process.exit(1); // 四证0/4报警态
}
