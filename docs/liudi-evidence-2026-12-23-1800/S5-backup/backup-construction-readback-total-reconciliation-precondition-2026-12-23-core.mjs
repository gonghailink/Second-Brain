// 接口卡五栏：归件=器官backup｜功能=备份施工回读总对账前置包(8施工步逐歩跨回读/翻牌/开卡/派发四层对版,只读本地)｜输入=真调用readbackGate/flipGate+四层常量READBACK_CRITERIA/PROOF_FLIP/CARD_ORDER/DISPATCH_PLAN/STEP_DESKS/STEP_CARDS｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:回读验收只判逐歩关闭、翻牌只判逐证、开卡序只判5卡轮次、派发序只判20单批次——同一施工步在四层里的判据数/证据台/验收席/所属证/有无卡/卡轮次/派发批是否对版,
// 无卡步S11/S13/S14回读靠什么进施工、保留域步验收席与卡席是否一致、34判据与四证映射是否覆满8步,无一处实算;任一层漂移都可能让回读关闭误判。
// 诚实口径:总对账齐≠已施工≠已回读≠已验收≠四证齐(仍0/4);真回执/真证据/真验收/真翻牌全0;S09/S12保留域James席,证据只记面名不记凭证值。
import { writeFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { STEP_DESKS, STEP_CARDS } from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
import { READBACK_CRITERIA, CONSTRUCTION_STEPS, readbackGate } from './backup-construction-readback-acceptance-precondition-2026-12-23-core.mjs';
import { PROOF_FLIP, PROOF_IDS, flipGate } from './backup-four-evidence-flip-precondition-2026-12-23-core.mjs';
import { CARD_IDS, CARD_ORDER } from './backup-approval-card-construction-order-precondition-2026-12-23-core.mjs';
import { DISPATCH_PLAN } from './backup-dispatch-construction-order-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const LAYERS = [
  ['readback', 'backup-construction-readback-acceptance-precondition-2026-12-23', 'verify-backup-construction-readback-acceptance-precondition-2026-12-23.mjs'],
  ['flip', 'backup-four-evidence-flip-precondition-2026-12-23', 'verify-backup-four-evidence-flip-precondition-2026-12-23.mjs'],
  ['card-order', 'backup-approval-card-construction-order-precondition-2026-12-23', 'verify-backup-approval-card-construction-order-precondition-2026-12-23.mjs'],
  ['dispatch', 'backup-dispatch-construction-order-precondition-2026-12-23', 'verify-backup-dispatch-construction-order-precondition-2026-12-23.mjs'],
];
export function stepRows() {
  return CONSTRUCTION_STEPS.map(id => {
    const s = STEPS.find(x => x.id === id);
    const proofId = PROOF_IDS.find(p => PROOF_FLIP[p].steps.includes(id)) ?? null;
    const round = CARD_ORDER.find(r => r.cards.includes(id)) ?? null;
    const batch = DISPATCH_PLAN.find(b => b.items.includes(id)) ?? null;
    return { step: id, retained: Boolean(s?.retained), deps: s?.deps ?? [],
      criteria: READBACK_CRITERIA[id], criteriaCount: READBACK_CRITERIA[id].length,
      desks: STEP_DESKS[id] ?? [], acceptanceSeat: s?.retained ? 'james' : 'commander',
      proofId, proofLabel: proofId ? PROOF_FLIP[proofId].label : (id === 'S14' ? '总翻步' : null),
      cards: STEP_CARDS[id] ?? 0, inCardIds: CARD_IDS.includes(id),
      cardRound: round?.round ?? null, cardSeat: round?.seat ?? null,
      dispatchBatch: batch?.batch ?? null, dispatchSeat: batch?.seat ?? null,
      evidenceOnFile: false, acceptanceOnFile: false };
  });
}
// 逐歩跨层对版检:判据非空/证据台非空/验收席与保留域一致/证映射覆7步+S14总翻/卡数与CARD_IDS一致/有卡必有轮次且卡席=验收席/无卡无轮次/派发批在册
export function reconcile(rows = stepRows()) {
  const errs = [];
  const mapped = rows.filter(r => r.proofId).map(r => r.step).sort();
  if (mapped.join(',') !== CONSTRUCTION_STEPS.filter(s => s !== 'S14').slice().sort().join(','))
    errs.push('proof-mapping-not-cover-7-steps');
  for (const r of rows) {
    if (!r.criteriaCount) errs.push(r.step + ':criteria-empty');
    if (!r.desks.length) errs.push(r.step + ':desks-empty');
    if (r.acceptanceSeat !== (r.retained ? 'james' : 'commander')) errs.push(r.step + ':acceptance-seat-mismatch');
    if (r.step !== 'S14' && !r.proofId) errs.push(r.step + ':proof-missing');
    if (r.step === 'S14' && r.proofId) errs.push('S14:must-be-overall-flip-step');
    if ((r.cards > 0) !== r.inCardIds) errs.push(r.step + ':card-count-vs-card-ids-mismatch');
    if (r.cards > 0 && !r.cardRound) errs.push(r.step + ':card-without-round');
    if (r.cards === 0 && r.cardRound) errs.push(r.step + ':round-without-card');
    if (r.cardSeat && r.cardSeat !== r.acceptanceSeat) errs.push(r.step + ':card-seat-vs-acceptance-seat-mismatch');
    if (!r.dispatchBatch) errs.push(r.step + ':dispatch-batch-missing');
    if (r.evidenceOnFile || r.acceptanceOnFile) errs.push(r.step + ':true-evidence-claim');
  }
  const critTotal = rows.reduce((a, r) => a + r.criteriaCount, 0);
  const deskRefs = rows.reduce((a, r) => a + r.desks.length, 0);
  const cardTotal = rows.reduce((a, r) => a + r.cards, 0);
  return { errs, critTotal, deskRefs, cardTotal,
    retainedSteps: rows.filter(r => r.retained).map(r => r.step),
    noCardSteps: rows.filter(r => r.cards === 0).map(r => r.step) };
}
const R = (stepId, ruler = 'commander') => ({ stepId, ruler, decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
const allReceipts = () => STEPS.map(s => R(s.id, s.phase === 'retained-gate' ? 'james' : 'commander'));
const EV = id => ({ stepId: id, letterRef: 'SIM-ONLY', executorSeat: 'liudi-s5', snapshotRef: 'SIM-SNAPSHOT',
  rollbackRef: 'SIM-ROLLBACK', criteria: Object.fromEntries(READBACK_CRITERIA[id].map(c => [c, true])),
  deskEventRefs: [...STEP_DESKS[id]], simOnly: true });
const ACC = id => ({ stepId: id, decision: 'accept', letterRef: 'SIM-ONLY',
  acceptorSeat: STEPS.find(s => s.id === id).retained ? 'james' : 'commander', simOnly: true });
const FLIP = pid => ({ proofId: pid, decision: 'approved', letterRef: 'SIM-ONLY', ruler: 'commander', registrarSeat: 'liudi-s5', simOnly: true });
export async function buildTotal() {
  const rows = stepRows(), rec = reconcile(rows);
  const layers = LAYERS.map(([name, base, verify]) => {
    const stem = base.replace(/-2026-12-23$/, '');
    const files = [`${base}-core.mjs`, verify, `${stem}-status-2026-12-23.json`, `${stem}-page-2026-12-23.md`, `${stem}-evidence-2026-12-23.md`];
    const present = files.filter(f => existsSync(join(HERE, f)));
    return { name, present: present.length, of: 5,
      bytes: present.reduce((a, f) => a + statSync(join(HERE, f)).size, 0) };
  });
  const sim = (name, receipts, evidences, acceptances, flips) => {
    const rg = readbackGate(receipts, evidences, acceptances);
    const fg = flipGate(receipts, evidences, acceptances, flips);
    return { name, closed: rg.readyCount, satisfied: fg.satisfiedCount,
      fourEvidence: fg.fourEvidence, overall: fg.overallFlipped, invalid: fg.invalid.length };
  };
  const scenarios = [
    sim('empty', [], [], [], []),
    sim('receipts-only', allReceipts(), [], [], []),
    sim('s07-closed-no-flip', allReceipts(), [EV('S07')], [ACC('S07')], []),
    sim('s07-closed-alert-flip', allReceipts(), [EV('S07')], [ACC('S07')], [FLIP('proof4-missing-day-alert')]),
    sim('no-card-steps-closed', allReceipts(), ['S11', 'S13', 'S14'].map(EV), ['S11', 'S13', 'S14'].map(ACC), []),
    sim('all-closed-no-flips', allReceipts(), CONSTRUCTION_STEPS.map(EV), CONSTRUCTION_STEPS.map(ACC), []),
    sim('all-closed-all-flips', allReceipts(), CONSTRUCTION_STEPS.map(EV), CONSTRUCTION_STEPS.map(ACC),
      [...PROOF_IDS.map(FLIP), FLIP('all')]),
    sim('flips-without-close', allReceipts(), [], [], [...PROOF_IDS.map(FLIP), FLIP('all')]),
  ];
  const d = { organ: 'backup', operator: 'liudi-s5', acceptor: 'commander', accepted: false, ruling: null,
    rows, reconcileErrs: rec.errs, criteriaTotal: rec.critTotal, deskRefs: rec.deskRefs, cardTotal: rec.cardTotal,
    retainedSteps: rec.retainedSteps, noCardSteps: rec.noCardSteps, layers,
    layersPresent: layers.filter(l => l.present === 5).length,
    receiptsOnFile: 0, evidenceOnFile: 0, acceptancesOnFile: 0, flipsOnFile: 0,
    closedSteps: 0, satisfiedCount: 0, fourEvidence: '0/4', overallFlipped: false, readback: '0/32',
    scenarios, executable: false,
    executed: false, registered: false, remoteWritten: false, decrypted: false, mounted: false,
    workflowModified: false, credentialTouched: false, deployed: false, closed: false, sent: false };
  d.fingerprint = sha(JSON.stringify([rows, rec, layers.map(l => l.present)])).slice(0, 12);
  return d;
}
export function validateTotal(d) {
  const errs = [];
  if (d.rows.length !== 8) errs.push('施工步未齐8');
  if (d.reconcileErrs.length) errs.push('跨层对版红:' + d.reconcileErrs.join(','));
  if (d.criteriaTotal !== 34) errs.push('判据合计非34');
  if (d.cardTotal !== 5) errs.push('卡合计非5');
  if (d.retainedSteps.join(',') !== 'S09,S12') errs.push('保留域步非S09S12');
  if (d.noCardSteps.join(',') !== 'S11,S13,S14') errs.push('无卡步非S11S13S14');
  if (d.layersPresent !== 4) errs.push('四层五件套未齐');
  if (d.receiptsOnFile || d.evidenceOnFile || d.acceptancesOnFile || d.flipsOnFile) errs.push('真回执/证据/翻牌冒充');
  if (d.fourEvidence !== '0/4' || d.closedSteps || d.satisfiedCount || d.overallFlipped) errs.push('四证冒充');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['empty']?.closed !== 0 || sc['receipts-only']?.closed !== 0) errs.push('空/只回执冒充关闭');
  if (sc['s07-closed-no-flip']?.closed !== 1 || sc['s07-closed-no-flip']?.satisfied !== 0) errs.push('步关无翻牌冒充整证');
  if (sc['s07-closed-alert-flip']?.satisfied !== 1) errs.push('报警先翻非1');
  if (sc['no-card-steps-closed']?.closed !== 3 || sc['no-card-steps-closed']?.satisfied !== 0) errs.push('无卡步关闭口径错');
  if (sc['all-closed-no-flips']?.closed !== 8 || sc['all-closed-no-flips']?.satisfied !== 0) errs.push('全关无翻牌冒充四证');
  if (!sc['all-closed-all-flips']?.overall || sc['all-closed-all-flips']?.fourEvidence !== '4/4') errs.push('全齐总翻非4/4');
  if (sc['flips-without-close']?.satisfied !== 0 || sc['flips-without-close']?.overall) errs.push('无关闭翻牌未挡');
  if (d.executed || d.accepted || d.ruling !== null || d.executable) errs.push('冒充已执行/验收/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份施工回读总对账前置包(未发送)\n\n8施工步逐歩跨四层对版:判据合计${d.criteriaTotal}项、证据台引用${d.deskRefs}、卡合计${d.cardTotal}、保留域${d.retainedSteps.join('/')}、无卡步${d.noCardSteps.join('/')}、四层五件套${d.layersPresent}/4。\n真回执/证据/验收/翻牌全0,关闭0/8,四证${d.fourEvidence},回读${d.readback}。总对账齐≠已施工≠已回读≠四证齐。待指挥官验收,不自销账。\n`;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute') || process.argv.includes('--readback')) { console.error('拒绝:只读前置包不真写不真回读'); process.exit(2); }
  const d = await buildTotal();
  const errs = validateTotal(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-construction-readback-total-reconciliation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-construction-readback-total-reconciliation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ criteriaTotal: d.criteriaTotal, deskRefs: d.deskRefs, cardTotal: d.cardTotal,
    retained: d.retainedSteps, noCard: d.noCardSteps, layersPresent: d.layersPresent,
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : (d.fourEvidence === '0/4' ? 1 : 0));
}
