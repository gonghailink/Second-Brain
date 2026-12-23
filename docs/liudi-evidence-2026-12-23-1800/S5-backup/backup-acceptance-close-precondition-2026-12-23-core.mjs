// 接口卡五栏：归件=器官backup｜功能=备份验收关闭前置包(四证总翻后验收关闭判据/关闭回执闸,只读本地)｜输入=真调用四证翻牌flipGate/buildFlip/validateFlipPackage+施工序STEPS｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不真关闭、不解密、不碰凭证、不弹卡。
// 真缺口:翻牌前置只判逐证/总翻,总翻后整件验收关闭拿什么判据、关闭回执归哪席/带条件/重复/三证先关/总翻未到先关/
// 无证据包引用/有未清卡点先关怎么挡,无一处实算;关闭口径不定,真证据齐了也关不了或误关销账。
// 诚实口径:关闭闸齐≠已验收≠已关闭≠四证齐(仍0/4);真回执/真证据/真翻牌/真关闭全0;保留域步验收席James不变,证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { STEP_DESKS } from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
import { READBACK_CRITERIA, CONSTRUCTION_STEPS } from './backup-construction-readback-acceptance-precondition-2026-12-23-core.mjs';
import { PROOF_IDS, flipGate, buildFlip, validateFlipPackage } from './backup-four-evidence-flip-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
// 关闭判据(提案待指挥官裁):总翻4/4+指挥官关闭回执approved非附条件+证据包引用+开关账引用+未清卡点0,才ready-for-close
export const CLOSE_CRITERIA = ['overall-flipped-4of4', 'close-receipt-approved', 'evidence-pack-ref',
  'ledger-ref', 'open-blockers-zero', 'registrar-not-ruler'];
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
const hasForbidden = o => Object.keys(o ?? {}).filter(k => FORBIDDEN.some(f => k.toLowerCase().includes(f)));
export function validateClose(c) {
  const errs = [];
  if (!c || typeof c !== 'object') return ['close-not-object'];
  for (const k of hasForbidden(c)) errs.push('forbidden-key:' + k);
  if (!['approved', 'rejected', 'deferred'].includes(c.decision)) errs.push('bad-decision');
  if (!c.letterRef) errs.push('letter-ref-missing');
  if (c.ruler !== 'commander') errs.push('close-seat-mismatch:commander');
  if (c.registrarSeat && c.registrarSeat === c.ruler) errs.push('registrar-equals-ruler-forbidden');
  if (c.conditional) errs.push('conditional-not-allowed');
  if (!c.evidencePackRef) errs.push('evidence-pack-ref-missing');
  if (!c.ledgerRef) errs.push('ledger-ref-missing');
  if (c.openBlockers !== 0) errs.push('open-blockers-not-zero');
  if (c.executable === true) errs.push('executable-claim-forbidden');
  if (c.closedClaim) errs.push('closed-claim-forbidden');
  return errs;
}
// 关闭闸:上游flipGate总翻+关闭回执判据全过,才readyForClose;executable恒false,ready只给关闭资格不真关闭
export function closeGate(receipts = [], evidences = [], acceptances = [], flips = [], closes = []) {
  const fg = flipGate(receipts, evidences, acceptances, flips);
  const invalid = [...fg.invalid.map(i => ({ ...i, kind: 'upstream-' + i.kind }))];
  const valid = [];
  for (const c of closes) {
    const errs = validateClose(c);
    if (errs.length) invalid.push({ kind: 'close', errs }); else valid.push(c);
  }
  let close = valid[0] ?? null;
  if (valid.length > 1) { invalid.push({ kind: 'close', errs: ['duplicate-close-group-void'] }); close = null; }
  const readyForClose = fg.overallFlipped && close?.decision === 'approved';
  if (close?.decision === 'approved' && !fg.overallFlipped)
    invalid.push({ kind: 'close', errs: ['close-without-overall-flip'] });
  return { satisfiedCount: fg.satisfiedCount, fourEvidence: fg.fourEvidence,
    overallFlipped: fg.overallFlipped, closeDecision: close?.decision ?? null,
    readyForClose, blockedBy: readyForClose ? [] : [!fg.overallFlipped && 'overall-flip',
      close?.decision !== 'approved' && 'close-receipt'].filter(Boolean),
    invalid, executable: false };
}
const R = s => ({ stepId: s.id, ruler: s.phase === 'retained-gate' ? 'james' : 'commander', decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
const allReceipts = () => STEPS.map(R);
const EV = id => ({ stepId: id, letterRef: 'SIM-ONLY', executorSeat: 'liudi-s5', snapshotRef: 'SIM-SNAPSHOT',
  rollbackRef: 'SIM-ROLLBACK', criteria: Object.fromEntries(READBACK_CRITERIA[id].map(c => [c, true])),
  deskEventRefs: [...STEP_DESKS[id]], simOnly: true });
const ACC = id => ({ stepId: id, decision: 'accept', letterRef: 'SIM-ONLY',
  acceptorSeat: STEPS.find(s => s.id === id).retained ? 'james' : 'commander', simOnly: true });
const FLIP = pid => ({ proofId: pid, decision: 'approved', letterRef: 'SIM-ONLY', ruler: 'commander', registrarSeat: 'liudi-s5', simOnly: true });
const CLOSE = () => ({ decision: 'approved', letterRef: 'SIM-ONLY', ruler: 'commander', registrarSeat: 'liudi-s5',
  evidencePackRef: 'SIM-EVIDENCE-PACK', ledgerRef: 'SIM-LEDGER', openBlockers: 0, simOnly: true });
const allFlips = () => [...PROOF_IDS.map(FLIP), FLIP('all')];
const full = () => [allReceipts(), CONSTRUCTION_STEPS.map(EV), CONSTRUCTION_STEPS.map(ACC), allFlips()];
export async function buildClose() {
  const upstream = await buildFlip();
  const sim = (name, r, e, a, f, c) => { const g = closeGate(r, e, a, f, c);
    return { name, satisfied: g.satisfiedCount, fourEvidence: g.fourEvidence,
      overall: g.overallFlipped, readyForClose: g.readyForClose, invalid: g.invalid.length }; };
  const threeProofs = [allReceipts(), ['S07', 'S08', 'S09', 'S10', 'S12'].map(EV),
    ['S07', 'S08', 'S09', 'S10', 'S12'].map(ACC), PROOF_IDS.slice(0, 2).concat(PROOF_IDS[3]).map(FLIP)];
  const scenarios = [
    sim('no-evidence-no-close', [], [], [], [], []),
    sim('close-without-flip', [], [], [], [], [CLOSE()]),
    sim('three-proofs-close', ...threeProofs, [CLOSE()]),
    sim('overall-flip-no-close', ...full(), []),
    sim('overall-flip-close', ...full(), [CLOSE()]),
    sim('duplicate-close', ...full(), [CLOSE(), CLOSE()]),
    sim('close-james-seat', ...full(), [{ ...CLOSE(), ruler: 'james' }]),
    sim('close-conditional', ...full(), [{ ...CLOSE(), conditional: true }]),
    sim('close-no-evidence-pack', ...full(), [{ ...CLOSE(), evidencePackRef: '' }]),
    sim('close-open-blockers', ...full(), [{ ...CLOSE(), openBlockers: 2 }]),
    sim('close-rejected', ...full(), [{ ...CLOSE(), decision: 'rejected' }]),
    sim('close-registrar-equals-ruler', ...full(), [{ ...CLOSE(), registrarSeat: 'commander' }]),
  ];
  const fingerprint = sha(CLOSE_CRITERIA.join('|') + ':commander').slice(0, 12);
  return { kind: 'backup-acceptance-close-precondition', date: '2026-12-23', operator: 'liudi-s5',
    criteria: CLOSE_CRITERIA, criteriaCount: CLOSE_CRITERIA.length, closeSeat: 'commander',
    upstreamValidateErrs: validateFlipPackage(upstream),
    receiptsOnFile: 0, evidenceOnFile: 0, flipsOnFile: 0, closesOnFile: 0,
    satisfiedCount: 0, fourEvidence: '0/4', overallFlipped: false, readyForClose: false,
    scenarios, fingerprint,
    judgement: 'backup-acceptance-close-precondition-awaiting-true-evidence',
    boundary: '关闭闸齐≠已验收≠已关闭≠四证齐(仍0/4);总翻4/4+指挥官关闭回执+证据包/开关账引用+卡点0才给关闭资格,真关闭另走销账',
    executed: false, registered: false, remoteWritten: false, decrypted: false, mounted: false,
    workflowModified: false, credentialTouched: false, deployed: false, accepted: false, closed: false, sent: false, ruling: null };
}
export function validateClosePackage(d) {
  const errs = [];
  if (d.criteriaCount !== 6 || d.criteria.length !== 6) errs.push('关闭判据未齐6');
  if (d.closeSeat !== 'commander') errs.push('关闭席非指挥官');
  if (d.receiptsOnFile || d.evidenceOnFile || d.flipsOnFile || d.closesOnFile) errs.push('真回执/翻牌/关闭冒充');
  if (d.fourEvidence !== '0/4' || d.satisfiedCount || d.overallFlipped || d.readyForClose) errs.push('四证/关闭冒充');
  if (d.upstreamValidateErrs.length) errs.push('上游validate红');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['close-without-flip']?.readyForClose) errs.push('无总翻关闭未挡');
  if (sc['three-proofs-close']?.readyForClose || sc['three-proofs-close']?.satisfied !== 3) errs.push('三证关闭未挡');
  if (sc['overall-flip-no-close']?.readyForClose || !sc['overall-flip-no-close']?.overall) errs.push('总翻无关闭回执误判');
  if (!sc['overall-flip-close']?.readyForClose || sc['overall-flip-close']?.fourEvidence !== '4/4') errs.push('全齐关闭非ready');
  for (const n of ['duplicate-close', 'close-james-seat', 'close-conditional', 'close-no-evidence-pack',
    'close-open-blockers', 'close-rejected', 'close-registrar-equals-ruler'])
    if (sc[n]?.readyForClose) errs.push(n + '未挡');
  if (d.executed || d.accepted || d.closed || d.ruling !== null) errs.push('冒充已执行/验收/关闭/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份验收关闭前置一页 2026-12-23（未发送,待指挥官验收）\n\n关闭判据${d.criteriaCount}项、真关闭${d.closesOnFile}、四证${d.fourEvidence}、readyForClose=${d.readyForClose}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--close') || process.argv.includes('--execute')) { console.error('拒绝:只读前置包不真关闭不真写'); process.exit(2); }
  const d = await buildClose();
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-acceptance-close-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-acceptance-close-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, fourEvidence: d.fourEvidence, closesOnFile: d.closesOnFile, fingerprint: d.fingerprint }));
  process.exit(1); // 四证0/4报警态
}
