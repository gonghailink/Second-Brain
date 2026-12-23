// 接口卡五栏：归件=器官backup｜功能=备份施工回读验收前置包(14步中8施工步逐歩回读判据/证据闸/验收回执闸,只读本地)｜输入=真调用施工序前置gate/STEP_DESKS+开卡前置总对账buildTotal/validateTotal｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:回执登记层与开卡前置三层只判哪步可进施工、哪场可开卡,施工后回读什么才算验收无一处实算——逐歩判据几项、证据落哪台登记、
// 无施工资格先交证据/部分判据/执行席自验/保留域步验收席位/回读过了四证翻不翻,全无实物;回读口径不定,施工完也销不了账。
// 诚实口径:回读闸齐≠已施工≠已回读≠已验收≠四证齐(仍0/4);真回执/真证据/真验收全0;S09/S12保留域James席,证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { STEP_DESKS, gate as constructionGate, buildPrecondition, validatePrecondition } from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
import { buildTotal as buildCardTotal, validateTotal as validateCardTotal } from './backup-card-precondition-total-reconciliation-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
// 8施工步逐歩回读判据(提案待指挥官裁):全过+证据落登记台+验收回执,才ready-for-acceptance-close
export const READBACK_CRITERIA = {
  S07: ['cron-mounted-readback', 'drill-four-scenes-pass', 'dedupe-six-scenes-pass', 'first-trigger-evidence', 'alert-mount-desk-event'],
  S08: ['ledger-in-repo-readback', 'per-pack-row-complete', 'missing-three-days-traced', 'pack-integrity-desk-event'],
  S09: ['schedule-deviation-fixed', 'streak-two-days-proven', 'workflow-diff-readback', 'schedule-desk-event'],
  S10: ['pilot-two-packs-synced', 'add-only-no-delete-no-overwrite', 'readback-three-identical', 'netdisk-offsite-heartbeat-desk-events'],
  S11: ['isolated-decrypt-first-row', 'entries-at-least-30', 'plaintext-hash-recorded', 'residue-destroyed-zero', 'decrypt-desk-event'],
  S12: ['workflow-sync-step-readback', 'failure-alert-armed', 'two-packs-timed-readback', 'netdisk-heartbeat-desk-events'],
  S13: ['restore-drill-isolation-five', 'spot-check-pass', 'rollback-registered', 'two-packs-consecutive', 'restore-desk-event'],
  S14: ['readback-32-items-all-pass', 'total-desk-rerun-4-of-4', 'subpieces-audit-desk-events'],
};
export const CONSTRUCTION_STEPS = Object.keys(READBACK_CRITERIA);
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
const hasForbidden = o => Object.keys(o ?? {}).filter(k => FORBIDDEN.some(f => k.toLowerCase().includes(f)));
export function validateEvidence(ev) {
  const errs = [];
  if (!ev || typeof ev !== 'object') return ['evidence-not-object'];
  for (const k of hasForbidden(ev)) errs.push('forbidden-key:' + k);
  const crit = READBACK_CRITERIA[ev.stepId];
  if (!crit) { errs.push('unknown-construction-step'); return errs; }
  if (!ev.letterRef) errs.push('letter-ref-missing');
  if (!ev.executorSeat) errs.push('executor-seat-missing');
  if (!ev.snapshotRef) errs.push('snapshot-ref-missing');
  if (!ev.rollbackRef) errs.push('rollback-ref-missing');
  const got = ev.criteria ?? {};
  for (const c of crit) if (got[c] !== true) errs.push('criterion-not-passed:' + c);
  for (const c of Object.keys(got)) if (!crit.includes(c)) errs.push('unknown-criterion:' + c);
  const desks = STEP_DESKS[ev.stepId];
  for (const d of desks) if (!(ev.deskEventRefs ?? []).includes(d)) errs.push('desk-event-missing:' + d);
  if (ev.executable === true) errs.push('executable-claim-forbidden');
  if (ev.fourEvidenceClaim) errs.push('four-evidence-claim-forbidden');
  return errs;
}
export function validateAcceptance(a, ev) {
  const errs = [];
  if (!a || typeof a !== 'object') return ['acceptance-not-object'];
  for (const k of hasForbidden(a)) errs.push('forbidden-key:' + k);
  if (a.stepId !== ev?.stepId) errs.push('step-mismatch');
  if (!['accept', 'reject'].includes(a.decision)) errs.push('bad-decision');
  if (!a.letterRef) errs.push('letter-ref-missing');
  if (a.conditional) errs.push('conditional-not-allowed');
  const step = STEPS.find(s => s.id === a.stepId);
  if (step?.retained && a.acceptorSeat !== 'james') errs.push('retained-acceptance-seat-mismatch:james');
  if (step && !step.retained && a.acceptorSeat !== 'commander') errs.push('acceptance-seat-mismatch:commander');
  if (ev && a.acceptorSeat === ev.executorSeat) errs.push('executor-self-acceptance-forbidden');
  return errs;
}
// 回读闸:施工资格(上游gate ready)+证据判据全过+验收accept且席位分离,才ready关闭;executable恒false
export function readbackGate(receipts = [], evidences = [], acceptances = []) {
  const cg = constructionGate(receipts);
  const constructionReady = new Set(cg.rows.filter(r => r.ready).map(r => r.id));
  const invalid = [];
  const evBy = new Map(), accBy = new Map();
  for (const ev of evidences) {
    const errs = validateEvidence(ev);
    if (errs.length) { invalid.push({ stepId: ev?.stepId ?? null, kind: 'evidence', errs }); continue; }
    if (!constructionReady.has(ev.stepId)) { invalid.push({ stepId: ev.stepId, kind: 'evidence', errs: ['evidence-without-construction-gate'] }); continue; }
    if (evBy.has(ev.stepId)) evBy.get(ev.stepId).push(ev); else evBy.set(ev.stepId, [ev]);
  }
  for (const [id, v] of [...evBy]) if (v.length > 1) { invalid.push({ stepId: id, kind: 'evidence', errs: ['duplicate-evidence-group-void'] }); evBy.delete(id); }
  for (const a of acceptances) {
    const ev = evBy.get(a?.stepId)?.[0];
    const errs = validateAcceptance(a, ev);
    if (!ev && !errs.includes('step-mismatch')) errs.push('acceptance-without-valid-evidence');
    if (errs.length) { invalid.push({ stepId: a?.stepId ?? null, kind: 'acceptance', errs }); continue; }
    if (accBy.has(a.stepId)) accBy.get(a.stepId).push(a); else accBy.set(a.stepId, [a]);
  }
  for (const [id, v] of [...accBy]) if (v.length > 1) { invalid.push({ stepId: id, kind: 'acceptance', errs: ['duplicate-acceptance-group-void'] }); accBy.delete(id); }
  const rows = CONSTRUCTION_STEPS.map(id => {
    const step = STEPS.find(s => s.id === id);
    const ev = evBy.get(id)?.[0], acc = accBy.get(id)?.[0];
    const ready = Boolean(ev && acc?.decision === 'accept');
    return { step: id, retained: step.retained, constructionReady: constructionReady.has(id),
      evidenceValid: Boolean(ev), acceptance: acc?.decision ?? null, readyForAcceptanceClose: ready,
      blockedBy: ready ? [] : [!constructionReady.has(id) && 'construction-gate', !ev && 'readback-evidence',
        acc?.decision !== 'accept' && 'acceptance-receipt'].filter(Boolean) };
  });
  return { readyCount: rows.filter(r => r.readyForAcceptanceClose).length, rows, invalid,
    constructionReadyCount: cg.readyCount, executable: false };
}
const R = (stepId, ruler = 'commander') => ({ stepId, ruler, decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
const allReceipts = () => STEPS.map(s => R(s.id, s.phase === 'retained-gate' ? 'james' : 'commander'));
const EV = id => ({ stepId: id, letterRef: 'SIM-ONLY', executorSeat: 'liudi-s5', snapshotRef: 'SIM-SNAPSHOT',
  rollbackRef: 'SIM-ROLLBACK', criteria: Object.fromEntries(READBACK_CRITERIA[id].map(c => [c, true])),
  deskEventRefs: [...STEP_DESKS[id]], simOnly: true });
const ACC = id => ({ stepId: id, decision: 'accept', letterRef: 'SIM-ONLY',
  acceptorSeat: STEPS.find(s => s.id === id).retained ? 'james' : 'commander', simOnly: true });
export async function buildReadback() {
  const pre = await buildPrecondition(), card = await buildCardTotal();
  const rows = CONSTRUCTION_STEPS.map(id => { const s = STEPS.find(x => x.id === id);
    return { step: id, proofId: s.proofId, retained: s.retained, deps: s.deps, desks: STEP_DESKS[id],
      criteria: READBACK_CRITERIA[id], criteriaCount: READBACK_CRITERIA[id].length,
      acceptanceSeat: s.retained ? 'james' : 'commander', evidenceOnFile: false, acceptanceOnFile: false }; });
  const sim = (name, r, e, a) => { const g = readbackGate(r, e, a);
    return { name, ready: g.readyCount, invalid: g.invalid.length, constructionReady: g.constructionReadyCount }; };
  const partial = EV('S07'); partial.criteria = { ...partial.criteria, 'first-trigger-evidence': false };
  const selfAcc = { ...ACC('S07'), acceptorSeat: 'liudi-s5' };
  const scenarios = [
    sim('no-receipt-no-evidence', [], [], []),
    sim('receipts-all-no-evidence', allReceipts(), [], []),
    sim('evidence-without-construction-gate', [], [EV('S07')], [ACC('S07')]),
    sim('s07-evidence-no-acceptance', allReceipts(), [EV('S07')], []),
    sim('s07-full-close', allReceipts(), [EV('S07')], [ACC('S07')]),
    sim('all-eight-full-close', allReceipts(), CONSTRUCTION_STEPS.map(EV), CONSTRUCTION_STEPS.map(ACC)),
    sim('partial-criteria', allReceipts(), [partial], [ACC('S07')]),
    sim('executor-self-accept', allReceipts(), [EV('S07')], [selfAcc]),
    sim('retained-s09-commander-accept', allReceipts(), [EV('S09')], [{ ...ACC('S09'), acceptorSeat: 'commander' }]),
    sim('duplicate-evidence', allReceipts(), [EV('S07'), EV('S07')], [ACC('S07')]),
    sim('acceptance-reject', allReceipts(), [EV('S07')], [{ ...ACC('S07'), decision: 'reject' }]),
  ];
  const fingerprint = sha(rows.map(r => `${r.step}:${r.criteria.join(',')}:${r.desks.join(',')}:${r.acceptanceSeat}`).join('|')).slice(0, 12);
  return { kind: 'backup-construction-readback-acceptance-precondition', date: '2026-12-23', operator: 'liudi-s5',
    constructionSteps: rows.length, criteriaTotal: rows.reduce((a, r) => a + r.criteriaCount, 0), rows,
    retainedSteps: rows.filter(r => r.retained).map(r => r.step),
    upstreamValidateErrs: [...validatePrecondition(pre), ...validateCardTotal(card)],
    receiptsOnFile: 0, evidenceOnFile: 0, acceptancesOnFile: 0, readyClose: 0, scenarios, fingerprint,
    fourEvidence: '0/4', satisfiedCount: 0, readbackPassed: 0, readbackTotal: 32,
    judgement: 'construction-readback-acceptance-precondition-awaiting-construction',
    boundary: '回读闸齐≠已施工≠已回读≠已验收≠四证齐(仍0/4);ready只给验收关闭资格,S14全过才翻4/4',
    executed: false, registered: false, remoteWritten: false, decrypted: false, mounted: false,
    workflowModified: false, credentialTouched: false, deployed: false, accepted: false, sent: false, ruling: null };
}
export function validateReadback(d) {
  const errs = [];
  if (d.constructionSteps !== 8 || d.criteriaTotal !== 34) errs.push('施工步/判据数未齐8/34');
  if (d.retainedSteps.join(',') !== 'S09,S12') errs.push('保留域步非S09,S12');
  if (d.receiptsOnFile || d.evidenceOnFile || d.acceptancesOnFile || d.readyClose) errs.push('真回执/证据/验收冒充');
  if (d.fourEvidence !== '0/4' || d.satisfiedCount || d.readbackPassed) errs.push('四证冒充');
  if (d.upstreamValidateErrs.length) errs.push('上游validate红');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['receipts-all-no-evidence']?.ready !== 0) errs.push('回执齐无证据未挡');
  if (sc['evidence-without-construction-gate']?.ready !== 0) errs.push('无资格证据未挡');
  if (sc['s07-full-close']?.ready !== 1) errs.push('单步全齐ready非1');
  if (sc['all-eight-full-close']?.ready !== 8) errs.push('八步全齐ready非8');
  if (sc['partial-criteria']?.ready !== 0 || sc['executor-self-accept']?.ready !== 0) errs.push('部分/自验未挡');
  if (sc['retained-s09-commander-accept']?.ready !== 0) errs.push('保留域错席未挡');
  if (d.executed || d.accepted || d.ruling !== null) errs.push('冒充已执行/验收/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份施工回读验收前置一页 2026-12-23（未发送,待指挥官验收）\n\n8施工步判据${d.criteriaTotal}项、保留域${d.retainedSteps.join(',')}、真回执/证据/验收${d.receiptsOnFile}/${d.evidenceOnFile}/${d.acceptancesOnFile}、ready关闭${d.readyClose}、四证${d.fourEvidence}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--execute')) { console.error('拒绝:只读前置包不真写'); process.exit(2); }
  const d = await buildReadback();
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-construction-readback-acceptance-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-construction-readback-acceptance-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, readyClose: d.readyClose, fourEvidence: d.fourEvidence, fingerprint: d.fingerprint }));
  process.exit(1); // 四证0/4报警态
}
