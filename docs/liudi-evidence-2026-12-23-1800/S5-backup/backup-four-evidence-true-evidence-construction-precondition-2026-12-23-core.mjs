// 接口卡五栏：归件=器官backup｜功能=备份四证真证据施工序前置包(14步逐歩前置闸:登记台映射/回执闸/批准卡数/保留域席位/前沿,只读本地)｜输入=真调用施工序STEPS+登记更新总对账buildTotal｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不解密、不碰凭证、不部署不发送。
// 真缺口:施工序14步成文在先、13个登记更新台建成在后,两层无逐歩前置面——哪步回执落哪台登记、哪步须批准卡几张、
// 前沿是哪几步、跳步/错席回执怎么判,无一处实算;指挥官裁了第一波也不知回执往哪登记。本包补前置闸层,不复制判定。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, topoWaves, validateOrder } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { buildTotal, validateTotal } from './backup-four-evidence-registry-update-total-reconciliation-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
// 步→登记台映射(提案,待指挥官裁):真证据回执落对应登记更新台事件层
export const STEP_DESKS = {
  S01: ['alert-mount'], S02: ['schedule-evidence'], S03: ['netdisk-sync'], S04: ['decrypt-reverify'],
  S05: ['netdisk-sync'], S06: ['decrypt-reverify'], S07: ['alert-mount', 'missing-day'],
  S08: ['schedule-evidence', 'pack-integrity'], S09: ['schedule-evidence'],
  S10: ['netdisk-sync', 'offsite-replica', 'heartbeat'], S11: ['decrypt-reverify'],
  S12: ['netdisk-sync', 'heartbeat'], S13: ['restore-drill'],
  S14: ['four-evidence-subpieces', 'audit-export'],
};
// 批准卡提案:施工步涉系统写/挂载/workflow才计卡,裁定/保留域放行不计施工卡
export const STEP_CARDS = { S07: 1, S08: 1, S09: 1, S10: 1, S11: 0, S12: 1, S13: 0, S14: 0 };
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export function validateReceipt(r, step) {
  const errs = [];
  if (!r || typeof r !== 'object') return ['receipt-not-object'];
  for (const k of Object.keys(r)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (r.stepId !== step.id) errs.push('step-mismatch');
  if (!['approved', 'rejected'].includes(r.decision)) errs.push('bad-decision');
  if (!r.letterRef) errs.push('letter-ref-missing');
  if (r.conditional) errs.push('conditional-not-allowed');
  if (r.executable === true) errs.push('executable-claim-forbidden');
  const wantJames = step.retained || step.ruler.includes('james');
  if (wantJames && r.ruler !== 'james' && step.phase === 'retained-gate') errs.push('retained-seat-mismatch:james');
  else if (!wantJames && r.ruler !== 'commander') errs.push('ruling-seat-mismatch:commander');
  else if (wantJames && step.phase !== 'retained-gate' && !['commander', 'james'].includes(r.ruler)) errs.push('ruling-seat-mismatch');
  return errs;
}
// 回执闸:步ready=本步回执approved且全部deps ready;executable恒false,ready只给施工资格
export function gate(receipts = []) {
  const byStep = new Map();
  const invalid = [];
  for (const r of receipts) {
    const step = STEPS.find(s => s.id === r?.stepId);
    if (!step) { invalid.push({ stepId: r?.stepId ?? null, errs: ['unknown-step'] }); continue; }
    const errs = validateReceipt(r, step);
    if (errs.length) { invalid.push({ stepId: r.stepId, errs }); continue; }
    if (byStep.has(r.stepId)) byStep.get(r.stepId).push(r); else byStep.set(r.stepId, [r]);
  }
  const dup = [...byStep.entries()].filter(([, v]) => v.length > 1).map(([k]) => k);
  for (const k of dup) { invalid.push({ stepId: k, errs: ['duplicate-receipt-group-void'] }); byStep.delete(k); }
  const ready = new Map();
  const isReady = id => {
    if (ready.has(id)) return ready.get(id);
    const s = STEPS.find(x => x.id === id);
    const r = byStep.get(id)?.[0];
    const ok = r?.decision === 'approved' && s.deps.every(isReady);
    ready.set(id, ok); return ok;
  };
  const rows = STEPS.map(s => ({ id: s.id, ready: isReady(s.id),
    blockedBy: isReady(s.id) ? [] : [...s.deps.filter(d => !isReady(d)), ...(byStep.get(s.id)?.[0]?.decision === 'approved' ? [] : ['receipt:' + s.id])] }));
  return { readyCount: rows.filter(r => r.ready).length, rows, invalid, executable: false };
}
export async function buildPrecondition() {
  const total = await buildTotal();
  const orderStatus = JSON.parse(readFileSync(join(HERE, 'backup-four-evidence-construction-order-status-2026-12-23.json'), 'utf8'));
  const { waves, criticalPath } = topoWaves(STEPS);
  const waveOf = Object.fromEntries(waves.flatMap((w, i) => w.map(id => [id, i + 1])));
  const deskIds = new Set(total.rows.map(r => r.id));
  const steps = STEPS.map(s => ({ id: s.id, proofId: s.proofId, phase: s.phase, ruler: s.ruler,
    retained: s.retained, deps: s.deps, wave: waveOf[s.id], desks: STEP_DESKS[s.id],
    desksPresent: STEP_DESKS[s.id].every(d => deskIds.has(d)),
    cards: STEP_CARDS[s.id] ?? 0, receiptOnFile: false, status: 'pending' }));
  const g0 = gate([]);
  const frontier = steps.filter(s => s.deps.length === 0).map(s => s.id);
  const sim = (name, receipts) => ({ name, ready: gate(receipts).readyCount, invalid: gate(receipts).invalid.length });
  const R = (stepId, ruler = 'commander', decision = 'approved') => ({ stepId, ruler, decision, letterRef: 'SIM-ONLY', simOnly: true });
  const scenarios = [
    sim('no-receipt', []),
    sim('wave1-all-approved', frontier.map(id => R(id))),
    sim('skip-to-S10', [R('S10')]),
    sim('james-step-commander-seat', [R('S03'), R('S05', 'commander')]),
    sim('james-step-james-seat', [R('S03'), R('S05', 'james')]),
    sim('rejected-S01', [R('S01', 'commander', 'rejected')]),
    sim('duplicate-S01', [R('S01'), R('S01')]),
    sim('all-14-approved', STEPS.map(s => R(s.id, s.phase === 'retained-gate' ? 'james' : 'commander'))),
  ];
  const fingerprint = createHash('sha256').update(steps.map(s => `${s.id}:${s.wave}:${s.desks.join(',')}:${s.cards}`).join('|')).digest('hex').slice(0, 12);
  return {
    kind: 'backup-four-evidence-true-evidence-construction-precondition', date: '2026-12-23', operator: 'liudi-s5',
    steps: steps.length, waves: waves.map(w => w.length), criticalPath, frontier,
    retainedSteps: steps.filter(s => s.retained).map(s => s.id),
    totalCards: steps.reduce((a, s) => a + s.cards, 0),
    desksMapped: steps.filter(s => s.desksPresent).length,
    registryDesks: total.desks, registryValidateOk: total.validateOk, trueEventsSum: total.trueEventsSum,
    upstreamValidateErrs: [...validateTotal(total), ...validateOrder(orderStatus).errors ?? validateOrder(orderStatus)],
    receiptsOnFile: 0, readySteps: g0.readyCount, scenarios, fingerprint,
    fourEvidence: '0/4', satisfiedCount: 0, readbackPassed: 0, readbackTotal: 32,
    judgement: 'construction-precondition-mapped-awaiting-wave1-receipts',
    boundary: '前置映射齐≠已裁≠已施工≠四证齐(仍0/4);回执在册0,ready只给施工资格,施工另走批准通道',
    executed: false, remoteWritten: false, deleted: false, deployed: false, accepted: false,
    sent: false, decrypted: false, credentialTouched: false, mounted: false, workflowModified: false, ruling: null,
  };
}
export function validatePrecondition(d) {
  const errs = [];
  if (d.steps !== 14 || d.desksMapped !== 14) errs.push('步/登记台映射未齐14');
  if (d.frontier.join(',') !== 'S01,S02,S03,S04') errs.push('前沿非第一波四裁定');
  if (d.receiptsOnFile !== 0 || d.readySteps !== 0) errs.push('回执/ready冒充');
  if (d.trueEventsSum !== 0 || d.fourEvidence !== '0/4' || d.satisfiedCount !== 0) errs.push('真证据冒充');
  if (d.upstreamValidateErrs.length) errs.push('上游validate红');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['wave1-all-approved']?.ready !== 4) errs.push('模拟第一波ready非4');
  if (sc['skip-to-S10']?.ready !== 0) errs.push('跳步未挡');
  if (sc['james-step-commander-seat']?.ready !== 1) errs.push('保留域错席未挡');
  if (sc['all-14-approved']?.ready !== 14) errs.push('模拟全批ready非14');
  if (d.executed || d.remoteWritten || d.decrypted || d.accepted || d.ruling !== null) errs.push('冒充已执行/验收/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份四证真证据施工序前置一页 2026-12-23（未发送,待指挥官验收）\n\n14步五波${d.waves.join('/')}、前沿${d.frontier.join(',')}、登记台映射${d.desksMapped}/14、批准卡提案合计${d.totalCards}张、保留域步${d.retainedSteps.join(',')}、回执在册${d.receiptsOnFile}、ready${d.readySteps}、四证${d.fourEvidence}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--send', '--delete', '--decrypt', '--mount', '--write-remote', '--dispatch'].includes(x))) { console.error('拒绝:前置包只读本地'); process.exit(2); }
  const d = await buildPrecondition();
  const errs = validatePrecondition(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-four-evidence-true-evidence-construction-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-four-evidence-true-evidence-construction-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ steps: d.steps, waves: d.waves, frontier: d.frontier, desksMapped: d.desksMapped, totalCards: d.totalCards, retained: d.retainedSteps, scenarios: d.scenarios, judgement: d.judgement, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  if (errs.length) process.exit(1);
  process.exitCode = 1; // 四证0/4报警态
}
