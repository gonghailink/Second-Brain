// 接口卡五栏：归件=器官backup｜功能=备份四证翻牌前置包(逐证翻牌判据/翻牌回执闸/S14总翻闸,只读本地)｜输入=真调用施工回读验收readbackGate/buildReadback/validateReadback+施工序STEPS｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:施工回读验收只判8施工步逐歩可否关闭、S14全过才翻4/4一句带过——逐证哪几步齐才可翻、单证先翻算不算数、
// 翻牌回执归哪席/带条件/重复/无步齐先翻/三证齐冒充四证/S14未关总翻怎么挡,无一处实算;翻牌口径不定,真证据到了也翻不了牌或误翻。
// 诚实口径:翻牌闸齐≠已翻牌≠四证齐(仍0/4);真回执/真证据/真验收/真翻牌全0;保留域步验收席James不变,证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { STEP_DESKS } from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
import { READBACK_CRITERIA, CONSTRUCTION_STEPS, readbackGate, buildReadback, validateReadback } from './backup-construction-readback-acceptance-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
// 逐证翻牌映射(提案待指挥官裁):证的施工步回读关闭全齐+指挥官翻牌回执,才satisfied;S14总翻须四证全翻+S14关闭
export const PROOF_FLIP = {
  'proof1-github-pack-and-schedule': { label: '排期实跑', steps: ['S08', 'S09'] },
  'proof2-netdisk-timed-sync': { label: '网盘真写(异地)', steps: ['S10', 'S12'] },
  'proof3-decrypt-reverify-registry': { label: '解密复验', steps: ['S11', 'S13'] },
  'proof4-missing-day-alert': { label: '报警挂载', steps: ['S07'] },
};
export const PROOF_IDS = Object.keys(PROOF_FLIP);
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
const hasForbidden = o => Object.keys(o ?? {}).filter(k => FORBIDDEN.some(f => k.toLowerCase().includes(f)));
export function validateFlip(f) {
  const errs = [];
  if (!f || typeof f !== 'object') return ['flip-not-object'];
  for (const k of hasForbidden(f)) errs.push('forbidden-key:' + k);
  if (f.proofId !== 'all' && !PROOF_FLIP[f.proofId]) errs.push('unknown-proof');
  if (!['approved', 'rejected', 'deferred'].includes(f.decision)) errs.push('bad-decision');
  if (!f.letterRef) errs.push('letter-ref-missing');
  if (f.ruler !== 'commander') errs.push('flip-seat-mismatch:commander');
  if (f.registrarSeat && f.registrarSeat === f.ruler) errs.push('registrar-equals-ruler-forbidden');
  if (f.conditional) errs.push('conditional-not-allowed');
  if (f.executable === true) errs.push('executable-claim-forbidden');
  if (f.fourEvidenceClaim) errs.push('four-evidence-claim-forbidden');
  return errs;
}
// 翻牌闸:逐证步齐(上游readbackGate关闭)+翻牌回执approved,才satisfied;总翻须4/4+S14关闭;executable恒false
export function flipGate(receipts = [], evidences = [], acceptances = [], flips = []) {
  const rg = readbackGate(receipts, evidences, acceptances);
  const closed = new Set(rg.rows.filter(r => r.readyForAcceptanceClose).map(r => r.step));
  const invalid = [...rg.invalid.map(i => ({ ...i, kind: 'upstream-' + i.kind }))];
  const flipBy = new Map();
  for (const f of flips) {
    const errs = validateFlip(f);
    if (errs.length) { invalid.push({ proofId: f?.proofId ?? null, kind: 'flip', errs }); continue; }
    if (flipBy.has(f.proofId)) flipBy.get(f.proofId).push(f); else flipBy.set(f.proofId, [f]);
  }
  for (const [id, v] of [...flipBy]) if (v.length > 1) {
    invalid.push({ proofId: id, kind: 'flip', errs: ['duplicate-flip-group-void'] }); flipBy.delete(id);
  }
  const rows = PROOF_IDS.map(pid => {
    const steps = PROOF_FLIP[pid].steps;
    const stepsClosed = steps.filter(s => closed.has(s));
    const flip = flipBy.get(pid)?.[0];
    const satisfied = stepsClosed.length === steps.length && flip?.decision === 'approved';
    if (flip?.decision === 'approved' && stepsClosed.length < steps.length)
      invalid.push({ proofId: pid, kind: 'flip', errs: ['flip-without-steps-closed'] });
    return { proofId: pid, label: PROOF_FLIP[pid].label, steps, stepsClosed,
      flipDecision: flip?.decision ?? null, satisfied,
      blockedBy: satisfied ? [] : [stepsClosed.length < steps.length && 'steps-not-closed',
        flip?.decision !== 'approved' && 'flip-receipt'].filter(Boolean) };
  });
  const satisfiedCount = rows.filter(r => r.satisfied).length;
  const allFlip = flipBy.get('all')?.[0];
  const s14Closed = closed.has('S14');
  const overallFlipped = satisfiedCount === 4 && s14Closed && allFlip?.decision === 'approved';
  if (allFlip?.decision === 'approved' && !overallFlipped)
    invalid.push({ proofId: 'all', kind: 'flip', errs: ['overall-flip-without-4of4-and-s14'] });
  return { rows, satisfiedCount, fourEvidence: `${satisfiedCount}/4`, s14Closed,
    overallFlipDecision: allFlip?.decision ?? null, overallFlipped,
    closedSteps: [...closed], invalid, executable: false };
}
const R = s => ({ stepId: s.id, ruler: s.phase === 'retained-gate' ? 'james' : 'commander', decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
const allReceipts = () => STEPS.map(R);
const EV = id => ({ stepId: id, letterRef: 'SIM-ONLY', executorSeat: 'liudi-s5', snapshotRef: 'SIM-SNAPSHOT',
  rollbackRef: 'SIM-ROLLBACK', criteria: Object.fromEntries(READBACK_CRITERIA[id].map(c => [c, true])),
  deskEventRefs: [...STEP_DESKS[id]], simOnly: true });
const ACC = id => ({ stepId: id, decision: 'accept', letterRef: 'SIM-ONLY',
  acceptorSeat: STEPS.find(s => s.id === id).retained ? 'james' : 'commander', simOnly: true });
const FLIP = pid => ({ proofId: pid, decision: 'approved', letterRef: 'SIM-ONLY', ruler: 'commander', registrarSeat: 'liudi-s5', simOnly: true });
const close = ids => [allReceipts(), ids.map(EV), ids.map(ACC)];
export async function buildFlip() {
  const upstream = await buildReadback();
  const rows = PROOF_IDS.map(pid => ({ proofId: pid, label: PROOF_FLIP[pid].label, steps: PROOF_FLIP[pid].steps,
    retainedSteps: PROOF_FLIP[pid].steps.filter(s => STEPS.find(x => x.id === s).retained),
    flipSeat: 'commander', flipOnFile: false, satisfied: false }));
  const sim = (name, r, e, a, f) => { const g = flipGate(r, e, a, f);
    return { name, satisfied: g.satisfiedCount, fourEvidence: g.fourEvidence, overall: g.overallFlipped, invalid: g.invalid.length }; };
  const allSteps = CONSTRUCTION_STEPS;
  const scenarios = [
    sim('no-evidence-no-flip', [], [], [], []),
    sim('flip-without-steps', [], [], [], [FLIP(PROOF_IDS[3])]),
    sim('alert-steps-no-flip', ...close(['S07']), []),
    sim('alert-flip-first', ...close(['S07']), [FLIP(PROOF_IDS[3])]),
    sim('schedule-one-step-only-flip', ...close(['S08']), [FLIP(PROOF_IDS[0])]),
    sim('three-proofs-flip', ...close(['S07', 'S08', 'S09', 'S10', 'S12']), PROOF_IDS.slice(0, 2).concat(PROOF_IDS[3]).map(FLIP)),
    sim('four-proofs-no-s14-overall-flip', ...close(allSteps.filter(s => s !== 'S14')), [...PROOF_IDS.map(FLIP), FLIP('all')]),
    sim('all-closed-no-overall-flip', ...close(allSteps), PROOF_IDS.map(FLIP)),
    sim('all-closed-overall-flip', ...close(allSteps), [...PROOF_IDS.map(FLIP), FLIP('all')]),
    sim('duplicate-flip', ...close(['S07']), [FLIP(PROOF_IDS[3]), FLIP(PROOF_IDS[3])]),
    sim('flip-james-seat', ...close(['S07']), [{ ...FLIP(PROOF_IDS[3]), ruler: 'james' }]),
    sim('flip-conditional', ...close(['S07']), [{ ...FLIP(PROOF_IDS[3]), conditional: true }]),
    sim('flip-rejected', ...close(['S07']), [{ ...FLIP(PROOF_IDS[3]), decision: 'rejected' }]),
  ];
  const fingerprint = sha(rows.map(r => `${r.proofId}:${r.steps.join(',')}:${r.flipSeat}`).join('|')).slice(0, 12);
  return { kind: 'backup-four-evidence-flip-precondition', date: '2026-12-23', operator: 'liudi-s5',
    proofs: rows.length, rows, constructionSteps: CONSTRUCTION_STEPS.length,
    upstreamValidateErrs: validateReadback(upstream),
    receiptsOnFile: 0, evidenceOnFile: 0, acceptancesOnFile: 0, flipsOnFile: 0,
    satisfiedCount: 0, fourEvidence: '0/4', overallFlipped: false, scenarios, fingerprint,
    judgement: 'four-evidence-flip-precondition-awaiting-true-evidence',
    boundary: '翻牌闸齐≠已翻牌≠四证齐(仍0/4);逐证步齐+指挥官翻牌回执才翻单证,S14关闭+四证全翻+总翻回执才翻4/4',
    executed: false, registered: false, remoteWritten: false, decrypted: false, mounted: false,
    workflowModified: false, credentialTouched: false, deployed: false, accepted: false, sent: false, ruling: null };
}
export function validateFlipPackage(d) {
  const errs = [];
  if (d.proofs !== 4 || d.rows.length !== 4) errs.push('四证行未齐4');
  const mapped = d.rows.flatMap(r => r.steps);
  if (mapped.slice().sort().join(',') !== CONSTRUCTION_STEPS.filter(s => s !== 'S14').slice().sort().join(','))
    errs.push('逐证施工步映射未覆7步');
  if (d.receiptsOnFile || d.evidenceOnFile || d.acceptancesOnFile || d.flipsOnFile) errs.push('真回执/证据/翻牌冒充');
  if (d.fourEvidence !== '0/4' || d.satisfiedCount || d.overallFlipped) errs.push('四证冒充');
  if (d.upstreamValidateErrs.length) errs.push('上游validate红');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['flip-without-steps']?.satisfied !== 0) errs.push('无步齐翻牌未挡');
  if (sc['alert-steps-no-flip']?.satisfied !== 0) errs.push('步齐无翻牌未挡');
  if (sc['alert-flip-first']?.satisfied !== 1) errs.push('单证先翻非1');
  if (sc['schedule-one-step-only-flip']?.satisfied !== 0) errs.push('单步齐冒充整证未挡');
  if (sc['three-proofs-flip']?.satisfied !== 3 || sc['three-proofs-flip']?.overall) errs.push('三证冒充总翻');
  if (sc['four-proofs-no-s14-overall-flip']?.satisfied !== 4 || sc['four-proofs-no-s14-overall-flip']?.overall) errs.push('无S14总翻未挡');
  if (sc['all-closed-no-overall-flip']?.overall) errs.push('无总翻回执冒充');
  if (!sc['all-closed-overall-flip']?.overall || sc['all-closed-overall-flip']?.fourEvidence !== '4/4') errs.push('全齐总翻非4/4');
  if (sc['duplicate-flip']?.satisfied !== 0 || sc['flip-james-seat']?.satisfied !== 0 || sc['flip-conditional']?.satisfied !== 0) errs.push('重复/错席/附条件未挡');
  if (d.executed || d.accepted || d.ruling !== null) errs.push('冒充已执行/验收/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份四证翻牌前置一页 2026-12-23（未发送,待指挥官验收）\n\n四证${d.rows.map(r => `${r.label}=${r.steps.join('+')}`).join('、')}、真翻牌${d.flipsOnFile}、四证${d.fourEvidence}、总翻${d.overallFlipped}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--flip') || process.argv.includes('--execute')) { console.error('拒绝:只读前置包不真翻牌不真写'); process.exit(2); }
  const d = await buildFlip();
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-four-evidence-flip-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-four-evidence-flip-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, fourEvidence: d.fourEvidence, flipsOnFile: d.flipsOnFile, fingerprint: d.fingerprint }));
  process.exit(1); // 四证0/4报警态
}
