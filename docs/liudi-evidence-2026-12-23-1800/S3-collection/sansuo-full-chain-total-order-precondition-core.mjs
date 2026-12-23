// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 派发施工序STEPS真导入+全链总对账/回执台账/开卡总对账/回执派发序status回读聚合；只读本地，不弹卡不预告不派发不立单不销账不首抓不入湖不供数不收费不发信
// ③输出: 采集全链总序前置包——派发23步/开卡双登记10步/台账关闭核拼一条总序，关键路径/真前沿/回执65封落点/B-C回执未计缺口
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真派发0、真回执0、完整三锁0/17、登记0/83如实标，总序齐≠已派发≠已弹卡≠已销账
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS as DISPATCH_STEPS } from './sansuo-dispatch-construction-order-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
const status = n => JSON.parse(readFileSync(join(HERE, n), 'utf8'));

// 5张批准卡步（上游cardSteps）各须脚本登记+句式登记双登记齐才喂开卡闸（开卡总对账口径）
export const CARD_STEP_IDS = DISPATCH_STEPS.filter(s => s.card).map(s => s.id);
// 总序提案（待指挥官裁）：照派发施工序23步，开卡双登记10步插在对应卡步之前（与卡步前置并行备齐），末加台账关闭核1步
export function totalOrderSteps() {
  const steps = [];
  for (const s of DISPATCH_STEPS) {
    if (s.card) for (const kind of ['script', 'phrasing'])
      steps.push({ id: `card-${kind}-reg:${s.id}`, phase: '开卡双登记', seat: 'commander', deps: [...s.deps], cardStep: s.id, receipts: 1, why: `${s.id}开卡前${kind === 'script' ? '合并脚本' : '预告句式'}登记回执，单登记不喂闸` });
    steps.push({ id: s.id, phase: s.phase, seat: s.seat, deps: s.card ? [...s.deps, `card-script-reg:${s.id}`, `card-phrasing-reg:${s.id}`] : [...s.deps],
      card: !!s.card, sheets: s.sheets, receipts: s.id.startsWith('dispatch-reg-batch') ? s.sheets : 0, why: s.why });
  }
  steps.push({ id: 'ledger-close-check', phase: '台账关闭核', seat: 'commander', deps: ['close-readback-record-a', 'dispatch-bc-downstream'], receipts: 0,
    why: '65封台账逐封独立letterRef核满+证据包/开关账引用核，核齐≠已销账，真销账另走回执+开关账' });
  return steps;
}
// 回执落点（提案）：登记20随七批、A波下游30随逐段派发步各6、开卡15=双登记10+合并计划裁定5（计划裁定随双登记前置核，不另设步如实标）
export const RECEIPT_MAP = { registration: 20, aDownstream: 30, cardScript: 5, cardPhrasing: 5, cardPlanRuling: 5, total: 65, bcUncounted: 'B/C下游55单+补登记17单回执未入65封台账，立单后另计（诚实缺口）' };

export function orderGate(order = [], actor = 'liudi-s3') {
  const steps = totalOrderSteps(), byId = Object.fromEntries(steps.map(s => [s.id, s])), errs = [];
  if (!Array.isArray(order)) return { valid: false, errs: ['not-array'], executable: false, dispatched: 0, closed: 0 };
  const pos = new Map();
  order.forEach((id, i) => {
    if (typeof id === 'object') { errs.push('object-claim'); return; }
    if (!byId[id]) errs.push(`unknown-step:${id}`);
    if (pos.has(id)) errs.push(`duplicate-step:${id}`); else pos.set(id, i);
  });
  for (const s of steps) if (!pos.has(s.id)) errs.push(`missing-step:${s.id}`);
  for (const s of steps) if (pos.has(s.id)) for (const d of s.deps) if (pos.has(d) && pos.get(d) > pos.get(s.id)) errs.push(`dep-after:${s.id}<-${d}`);
  if (actor === 'commander' && pos.has('dispatch-reg-batch7')) errs.push('commander-claims-james-batch');
  return { valid: errs.length === 0, errs, executable: false, dispatched: 0, closed: 0 };
}
const topo = () => { // Kahn，保上游序稳定
  const steps = totalOrderSteps(), done = new Set(), out = [];
  while (out.length < steps.length) for (const s of steps) if (!done.has(s.id) && s.deps.every(d => done.has(d))) { done.add(s.id); out.push(s.id); }
  return out;
};
export function scenes() {
  const base = topo(), swap = (a, b) => { const o = [...base];[o[o.indexOf(a)], o[o.indexOf(b)]] = [o[o.indexOf(b)], o[o.indexOf(a)]]; return o; };
  const moveFront = id => [id, ...base.filter(x => x !== id)];
  const g = orderGate, pick = x => ({ valid: x.valid, errs: x.errs.length, dispatched: x.dispatched, closed: x.closed });
  return [
    { id: 'proposed-valid', ...pick(g(base)) },
    { id: 'parallel-swap-valid', ...pick(g(swap('establish-a-acceptance-close', 'dispatch-reg-batch1'))) },
    { id: 'close-check-first', ...pick(g(moveFront('ledger-close-check'))) },
    { id: 'card-before-script-reg', ...pick(g(swap('reg-construction-readback-a', 'card-script-reg:reg-construction-readback-a'))) },
    { id: 'card-before-phrasing-reg', ...pick(g(swap('dispatch-capture-a', 'card-phrasing-reg:dispatch-capture-a'))) },
    { id: 'bc-downstream-early', ...pick(g(moveFront('dispatch-bc-downstream'))) },
    { id: 'james-batch-early', ...pick(g(moveFront('dispatch-reg-batch7'))) },
    { id: 'missing-step', ...pick(g(base.slice(1))) },
    { id: 'duplicate-step', ...pick(g([...base, base[0]])) },
    { id: 'unknown-step', ...pick(g([...base, 'dispatch-reg-batch99'])) },
    { id: 'commander-claims-james', ...pick(g(base, 'commander')) },
    { id: 'object-claim', ...pick(g([{ id: base[0], price: 100 }, ...base.slice(1)])) },
  ];
}
export function buildPackage() {
  const full = status('sansuo-full-chain-total-reconciliation-status-2026-12-23.json');
  const disp = status('sansuo-dispatch-construction-order-precondition-status-2026-12-23.json');
  const ledger = status('sansuo-receipt-ledger-total-reconciliation-status-2026-12-23.json');
  const card = status('sansuo-card-precondition-total-reconciliation-status-2026-12-23.json');
  const steps = totalOrderSteps(), byId = Object.fromEntries(steps.map(s => [s.id, s]));
  const depth = {}, depOf = id => depth[id] ?? (depth[id] = 1 + Math.max(0, ...byId[id].deps.map(depOf)));
  steps.forEach(s => depOf(s.id));
  const p = { title: '采集全链总序前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    steps: steps.map(s => ({ ...s, depth: depth[s.id], completed: false, executable: false })),
    stepsTotal: steps.length, dispatchSteps: DISPATCH_STEPS.length, cardRegistrationSteps: steps.filter(s => s.phase === '开卡双登记').length,
    dependencyEdges: steps.reduce((n, s) => n + s.deps.length, 0), criticalPath: Math.max(...Object.values(depth)),
    frontier: steps.filter(s => s.deps.length === 0).map(s => s.id),
    cardSteps: CARD_STEP_IDS, jamesSeatSteps: steps.filter(s => s.seat === 'james').map(s => s.id),
    proposedOrder: topo(), receiptMap: RECEIPT_MAP,
    upstream: { fullChain: { layers: `${full.layersValid}/${full.layersTotal}`, sheetLedger: full.sheetLedger, fingerprint: full.fingerprint },
      dispatchOrder: { steps: disp.stepsTotal, edges: disp.dependencyEdges, criticalPath: disp.criticalPath, cardSteps: disp.cardStepsTotal, fingerprint: disp.fingerprint },
      receiptLedger: { required: ledger.requiredReceipts, byLayer: ledger.byLayer, seats: ledger.rulerSeats, fingerprint: ledger.fingerprint },
      cardPrecondition: { cards: card.cardsTotal, sessions: card.sessions, rounds: card.rounds, requiredReceipts: card.requiredReceipts, fingerprint: card.fingerprint } },
    scenes: scenes(), trueDispatched: 0, trueReceiptsOnFile: 0, trueCompletedSteps: 0, closed: 0, executable: false,
    verdict: 'full-chain-total-order-awaiting-ruling', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：总序定版（双登记插卡步前/台账关闭核末步/B-C回执另计口径）、逐单独立letterRef、批间隔与催办口径；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify({ steps: steps.map(s => [s.id, s.deps]), receiptMap: RECEIPT_MAP }));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.stepsTotal !== 34 || p.dispatchSteps !== 23 || p.cardRegistrationSteps !== 10) errs.push('steps');
  if (p.dependencyEdges !== fresh.dependencyEdges || p.criticalPath !== fresh.criticalPath) errs.push('graph');
  if (JSON.stringify(p.frontier) !== JSON.stringify(fresh.frontier)) errs.push('frontier');
  if (p.receiptMap?.total !== 65 || p.upstream?.receiptLedger?.required !== 65 || p.upstream?.cardPrecondition?.requiredReceipts !== 15) errs.push('receipts');
  if (p.upstream?.dispatchOrder?.steps !== 23 || p.upstream?.fullChain?.sheetLedger?.grandTotal !== 50) errs.push('upstream');
  if (!orderGate(p.proposedOrder).valid) errs.push('proposed-order-invalid');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  for (const id of ['proposed-valid', 'parallel-swap-valid']) if (!sc[id]?.valid) errs.push(`scene-${id}`);
  for (const id of ['close-check-first', 'card-before-script-reg', 'card-before-phrasing-reg', 'bc-downstream-early', 'james-batch-early', 'missing-step', 'duplicate-step', 'unknown-step', 'commander-claims-james', 'object-claim'])
    if (sc[id]?.valid || !sc[id]?.errs) errs.push(`scene-${id}`);
  if (p.trueDispatched !== 0 || p.trueReceiptsOnFile !== 0 || p.trueCompletedSteps !== 0 || p.closed !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  if (p.steps?.some(s => s.completed || s.executable)) errs.push('step-state');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集全链总序前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：总序 ${p.stepsTotal} 步=派发施工序${p.dispatchSteps}+开卡双登记${p.cardRegistrationSteps}+台账关闭核1，依赖边 ${p.dependencyEdges}，关键路径 ${p.criticalPath} 步，真前沿 ${p.frontier.join('、')}。\n\n回执65封落点：登记20+A波下游30+开卡15（脚本5+句式5+计划裁定5）；B/C下游55单+补登记17单回执未入65封，立单后另计。真派发0、真回执0、三锁0/17、登记0/83、price=null。总序齐≠已派发≠已弹卡≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--close', '--show-card', '--accept', '--supply', '--capture'].some(f => process.argv.includes(f))) { console.error('拒绝：只读总序不派发不弹卡不销账'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-full-chain-total-order-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-full-chain-total-order-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, steps: p.stepsTotal, edges: p.dependencyEdges, criticalPath: p.criticalPath, frontier: p.frontier, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
