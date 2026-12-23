// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 全链总序totalOrderSteps真导入34步+总序/台账status回读；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费
// ③输出: 采集派单登记前置包——34步逐单登记规格（防重代号/唯一操作人/裁席/逐单letterRef/证据/验证数/报告点/依赖），登记齐≠已派发
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真派发0、完整三锁0/17、登记0/83如实标
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { totalOrderSteps, orderGate } from './sansuo-full-chain-total-order-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
const status = n => JSON.parse(readFileSync(join(HERE, n), 'utf8'));
const FORBIDDEN = ['token', 'secret', 'password', 'apiKey', 'credential', 'price', 'charging', 'dispatchedClaim', 'commercialClaim'];

export function slips() {
  return totalOrderSteps().map((s, i) => {
    const slip = { slipNo: `S3-ORD-${String(i + 1).padStart(3, '0')}`, stepId: s.id, phase: s.phase, rulerSeat: s.seat,
      registrar: 'liudi-s3', operator: 'liudi-s3', antiDup: `S3-DUP-${s.id}`, letterRefRule: '逐单独立letterRef，跨单复用整组作废（提案）',
      evidencePath: 'workspace/nexus-prime/comms-methods/（逐单证据路径必填）', verifyRule: 'verify N/0 必填，0失败才计',
      reportPoint: '交付即报路径+验证数+指纹，不攒批', deps: s.deps, receiptsExpected: s.receipts ?? 0, card: !!s.card };
    slip.fingerprint = sha(JSON.stringify(slip));
    return slip;
  });
}
// 登记闸：entries=[{stepId,letterRef,registrar,evidence,verify,conditional?,...}]，completed=已完成步（SIM）
export function registerGate(entries = [], completed = []) {
  const all = slips(), byStep = Object.fromEntries(all.map(s => [s.stepId, s])), errs = [], seenStep = new Set(), seenRef = new Set(), valid = [];
  if (!Array.isArray(entries)) return { valid: false, errs: ['not-array'], registered: 0, ready: [], dispatched: 0, closed: 0, executable: false };
  for (const e of entries) {
    const bad = [];
    if (!e || typeof e !== 'object') { errs.push('not-object'); continue; }
    for (const k of FORBIDDEN) if (k in e) bad.push(`forbidden:${k}`);
    const slip = byStep[e.stepId];
    if (!slip) bad.push(`unknown-step:${e.stepId}`);
    if (seenStep.has(e.stepId)) bad.push(`duplicate-step:${e.stepId}`); seenStep.add(e.stepId);
    if (!e.letterRef) bad.push('missing-letterRef');
    else if (seenRef.has(e.letterRef)) bad.push(`letterRef-reused:${e.letterRef}`); else seenRef.add(e.letterRef);
    if (slip && e.registrar === slip.rulerSeat) bad.push('registrar-equals-ruler');
    if (!e.registrar) bad.push('missing-registrar');
    if (!e.operator) bad.push('missing-operator');
    if (!e.evidence) bad.push('missing-evidence');
    if (!/^\d+\/0$/.test(e.verify || '')) bad.push('verify-not-n-over-0');
    if (e.conditional) bad.push('conditional');
    if (bad.length) errs.push(...bad.map(b => `${e.stepId}:${b}`)); else valid.push(e.stepId);
  }
  const done = new Set(completed);
  const ready = valid.filter(id => byStep[id].deps.every(d => done.has(d)));
  return { valid: errs.length === 0, errs, registered: valid.length, ready, dispatched: 0, closed: 0, executable: false };
}
const entry = (s, i) => ({ stepId: s.stepId, letterRef: `SIM-REF-${i + 1}`, registrar: 'liudi-s3', operator: 'liudi-s3', evidence: 'comms-methods/sim-evidence.md', verify: '1/0' });
export function scenes() {
  const all = slips(), frontier = all.filter(s => s.deps.length === 0);
  const pick = x => ({ valid: x.valid, errs: x.errs.length, registered: x.registered, ready: x.ready.length, dispatched: x.dispatched, closed: x.closed });
  const full = all.map(entry);
  return [
    { id: 'none', ...pick(registerGate([])) },
    { id: 'frontier-registered', ...pick(registerGate(frontier.map((s, i) => entry(s, i)))) },
    { id: 'all-registered-still-not-dispatched', ...pick(registerGate(full)) },
    { id: 'all-registered-deps-done', ...pick(registerGate(full, all.map(s => s.stepId))) },
    { id: 'duplicate-step', ...pick(registerGate([entry(all[0], 0), entry(all[0], 1)])) },
    { id: 'letterRef-reused', ...pick(registerGate([entry(all[0], 0), { ...entry(all[1], 1), letterRef: 'SIM-REF-1' }])) },
    { id: 'unknown-step', ...pick(registerGate([{ ...entry(all[0], 0), stepId: 'dispatch-reg-batch99' }])) },
    { id: 'registrar-equals-ruler', ...pick(registerGate([{ ...entry(all[0], 0), registrar: all[0].rulerSeat }])) },
    { id: 'missing-operator', ...pick(registerGate([{ ...entry(all[0], 0), operator: '' }])) },
    { id: 'missing-evidence', ...pick(registerGate([{ ...entry(all[0], 0), evidence: '' }])) },
    { id: 'verify-not-clean', ...pick(registerGate([{ ...entry(all[0], 0), verify: '3/1' }])) },
    { id: 'conditional', ...pick(registerGate([{ ...entry(all[0], 0), conditional: true }])) },
    { id: 'credential-key', ...pick(registerGate([{ ...entry(all[0], 0), token: 'x' }])) },
    { id: 'price-field', ...pick(registerGate([{ ...entry(all[0], 0), price: 100 }])) },
    { id: 'dispatched-claim', ...pick(registerGate([{ ...entry(all[0], 0), dispatchedClaim: true }])) },
    { id: 'commercial-claim', ...pick(registerGate([{ ...entry(all[0], 0), commercialClaim: true }])) },
  ];
}
export function buildPackage() {
  const order = status('sansuo-full-chain-total-order-precondition-status-2026-12-23.json');
  const ledger = status('sansuo-receipt-ledger-total-reconciliation-status-2026-12-23.json');
  const all = slips();
  const p = { title: '采集派单登记前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    slips: all, slipsTotal: all.length, fieldsPerSlip: 12,
    antiDupUnique: new Set(all.map(s => s.antiDup)).size, slipNoUnique: new Set(all.map(s => s.slipNo)).size,
    fingerprintUnique: new Set(all.map(s => s.fingerprint)).size,
    frontier: all.filter(s => s.deps.length === 0).map(s => s.stepId),
    jamesSeatSlips: all.filter(s => s.rulerSeat === 'james').map(s => s.stepId),
    cardSlips: all.filter(s => s.card).length,
    upstream: { totalOrder: { steps: order.stepsTotal, edges: order.dependencyEdges, criticalPath: order.criticalPath, fingerprint: order.fingerprint, proposedOrderValid: orderGate(order.proposedOrder).valid },
      receiptLedger: { required: ledger.requiredReceipts, seats: ledger.rulerSeats, fingerprint: ledger.fingerprint } },
    scenes: scenes(), trueRegistered: 0, trueDispatched: 0, trueReceiptsOnFile: 0, closed: 0, executable: false,
    verdict: 'dispatch-slip-registry-awaiting-ruling', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：34单登记规格逐单定版（12字段/防重代号/报告点口径）、登记回执格式与落点、逐单放行序；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(all.map(s => [s.slipNo, s.stepId, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.slipsTotal !== 34 || p.antiDupUnique !== 34 || p.slipNoUnique !== 34 || p.fingerprintUnique !== 34) errs.push('slips');
  if (JSON.stringify(p.frontier) !== JSON.stringify(fresh.frontier) || p.frontier.length !== 2) errs.push('frontier');
  if (p.upstream?.totalOrder?.steps !== 34 || !p.upstream?.totalOrder?.proposedOrderValid || p.upstream?.receiptLedger?.required !== 65) errs.push('upstream');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc.none?.registered !== 0 || sc['frontier-registered']?.ready !== 2) errs.push('scene-frontier');
  if (sc['all-registered-still-not-dispatched']?.registered !== 34 || sc['all-registered-still-not-dispatched']?.dispatched !== 0 || sc['all-registered-still-not-dispatched']?.ready !== 2) errs.push('scene-all');
  if (sc['all-registered-deps-done']?.ready !== 34 || sc['all-registered-deps-done']?.closed !== 0) errs.push('scene-deps');
  for (const id of ['duplicate-step', 'letterRef-reused', 'unknown-step', 'registrar-equals-ruler', 'missing-operator', 'missing-evidence', 'verify-not-clean', 'conditional', 'credential-key', 'price-field', 'dispatched-claim', 'commercial-claim'])
    if (sc[id]?.valid || !sc[id]?.errs) errs.push(`scene-${id}`);
  if (p.trueRegistered !== 0 || p.trueDispatched !== 0 || p.trueReceiptsOnFile !== 0 || p.closed !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：派单登记规格 ${p.slipsTotal} 张（全链总序34步逐单），逐单12字段，防重代号/单号/指纹各34唯一，真前沿 ${p.frontier.join('、')}。登记齐≠已派发≠已销账。\n\n真登记0、真派发0、真回执0、三锁0/17、登记0/83、price=null。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture'].some(f => process.argv.includes(f))) { console.error('拒绝：只读登记册不派发不弹卡不销账'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-dispatch-slip-registry-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-dispatch-slip-registry-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, slips: p.slipsTotal, frontier: p.frontier, jamesSeatSlips: p.jamesSeatSlips, cardSlips: p.cardSlips, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
