// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 全链总对账(单据台账38在册+12提案=50/A波6/B-C11无下游单)+回执派发序(登记20单七批)真调用聚合；只读本地，不派发不立单不销账不验收不供数不入湖不首抓不登记不注册不付费不询价不部署不调API不发信
// ③输出: 采集派发施工序前置包——全链派发/立单施工序图(立单补齐→登记七批派发→A波下游派发链→B/C补单派发链)+依赖边/关键路径/真前沿+施工序闸(跳步/无依赖宣称/重复/未知/错席整组作废)+批准卡提案计数
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真派发0、真回执0、已完成步0、完整三锁0/17、登记0/83、captureAllowed/inLake/supplied/charging/accepted/closed=false如实标，施工序齐≠已派发≠已立单≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as FULL from './sansuo-full-chain-total-reconciliation-core.mjs';
import * as DISPATCH from './sansuo-receipt-dispatch-order-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);

// 施工序提案（待指挥官裁）：登记派发七批照上游序(A链串行/B批后置/C James批与B并行)；
// A波验收/关闭提案12单立单与登记试点并行起步(不挡登记)；B/C下游55单立单等口径/三路裁后(裁前立单徒增返工)；
// A波下游逐段派发串行(回读不过不进下段)；B/C补登记单(R/C)等口径/三路裁后立单派发
export const STEPS = [
  { id: 'establish-a-acceptance-close', phase: '立单补齐', seat: 'commander', sheets: 12, deps: [], card: false, why: 'A波验收6+关闭6提案单立单，与登记派发并行不挡登记' },
  ...DISPATCH.PROPOSED_BATCHES.map(b => ({
    id: `dispatch-reg-batch${b.batch}`, phase: '登记派发', seat: b.seat, sheets: b.sheets.length,
    deps: b.batch === 1 ? [] : b.batch === 7 ? ['dispatch-reg-batch4'] : [`dispatch-reg-batch${b.batch - 1}`],
    card: false, why: b.why, batchSheets: b.sheets,
  })),
  { id: 'reg-construction-readback-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['dispatch-reg-batch4'], card: true, why: 'A波登记施工+回读(批准通道合并卡)，回读不过不进首抓' },
  { id: 'dispatch-capture-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['reg-construction-readback-a'], card: true, why: 'A波首抓6单派发+样本隔离施工' },
  { id: 'sample-judgment-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['dispatch-capture-a'], card: false, why: '样本判定呈入湖闸，致命fail回滚' },
  { id: 'dispatch-lake-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['sample-judgment-a'], card: true, why: 'A波入湖6单派发+湖面施工' },
  { id: 'lake-readback-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['dispatch-lake-a'], card: false, why: '入湖回读呈供数闸' },
  { id: 'dispatch-supply-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['lake-readback-a'], card: true, why: 'A波供数6单派发+开关票据施工(涉钱面另升James)' },
  { id: 'supply-readback-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['dispatch-supply-a'], card: false, why: '供数回读呈验收闸' },
  { id: 'dispatch-acceptance-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['supply-readback-a', 'establish-a-acceptance-close'], card: false, why: 'A波验收6单派发(须先立单)' },
  { id: 'acceptance-readback-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['dispatch-acceptance-a'], card: false, why: '验收回读呈销账候选' },
  { id: 'dispatch-close-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['acceptance-readback-a', 'establish-a-acceptance-close'], card: false, why: 'A波关闭6单派发(须先立单)' },
  { id: 'close-readback-record-a', phase: 'A波下游', seat: 'commander', sheets: 6, deps: ['dispatch-close-a'], card: false, why: '关闭回读+销账记录(执行席≠裁席)' },
  { id: 'establish-bc-downstream', phase: '立单补齐', seat: 'commander', sheets: 55, deps: ['dispatch-reg-batch6', 'dispatch-reg-batch7'], card: false, why: 'B/C11类下游55单(首抓/入湖/供数/验收/关闭×11)立单，等B口径/C三路裁后' },
  { id: 'build-bc-reg-sheets', phase: 'B/C补单', seat: 'commander', sheets: 17, deps: ['dispatch-reg-batch6', 'dispatch-reg-batch7'], card: false, why: 'B波R/C单12+C波R单5立单，等口径/三路裁后' },
  { id: 'dispatch-bc-reg', phase: 'B/C补单', seat: 'commander', sheets: 17, deps: ['build-bc-reg-sheets'], card: false, why: 'B/C登记补单派发回执' },
  { id: 'dispatch-bc-downstream', phase: 'B/C补单', seat: 'commander', sheets: 55, deps: ['dispatch-bc-reg', 'establish-bc-downstream'], card: true, why: 'B/C下游逐段派发(照A波链逐段回读，涉钱面升James)' },
];
const byId = Object.fromEntries(STEPS.map(s => [s.id, s]));

// 施工序闸（纯函数，提案语义待裁）：宣称完成步须依赖全完成，整组校验作废逐名
export function orderGate(completed = [], actor = 'liudi-s3') {
  const errs = [];
  if (!Array.isArray(completed)) return { valid: false, errs: ['not-array'], readyNext: [], executable: false };
  const seen = new Set();
  for (const id of completed) {
    if (typeof id === 'object') { errs.push('object-claim'); continue; }
    if (!byId[id]) errs.push(`unknown-step:${id}`);
    if (seen.has(id)) errs.push(`duplicate-step:${id}`);
    seen.add(id);
  }
  for (const id of seen) if (byId[id]) for (const d of byId[id].deps) if (!seen.has(d)) errs.push(`dep-not-completed:${id}<-${d}`);
  if (actor === 'commander' && seen.has('dispatch-reg-batch7')) errs.push('commander-claims-james-batch');
  const valid = errs.length === 0;
  const readyNext = valid ? STEPS.filter(s => !seen.has(s.id) && s.deps.every(d => seen.has(d))).map(s => s.id) : [];
  return { valid, errs, completedCount: valid ? seen.size : 0, readyNext, executable: false };
}

export function buildPackage() {
  const full = FULL.buildPackage();
  const dispatch = DISPATCH.buildPackage();
  const edges = STEPS.reduce((n, s) => n + s.deps.length, 0);
  // 关键路径 DP（最长依赖链）
  const depth = {};
  const depOf = id => depth[id] ?? (depth[id] = 1 + Math.max(0, ...byId[id].deps.map(depOf)));
  STEPS.forEach(s => depOf(s.id));
  const criticalPath = Math.max(...Object.values(depth));
  const frontier = STEPS.filter(s => s.deps.length === 0).map(s => s.id);
  const phases = [...new Set(STEPS.map(s => s.phase))].map(ph => ({ phase: ph, steps: STEPS.filter(s => s.phase === ph).length }));
  const aChain = ['dispatch-reg-batch1', 'dispatch-reg-batch2', 'dispatch-reg-batch3', 'dispatch-reg-batch4', 'reg-construction-readback-a', 'dispatch-capture-a', 'sample-judgment-a', 'dispatch-lake-a', 'lake-readback-a', 'dispatch-supply-a', 'supply-readback-a', 'dispatch-acceptance-a', 'acceptance-readback-a', 'dispatch-close-a', 'close-readback-record-a'];
  const scenes = {
    empty: orderGate([]),
    frontierOnly: orderGate(frontier),
    aRegBatches: orderGate(['establish-a-acceptance-close', ...aChain.slice(0, 4)]),
    aFullChain: orderGate(['establish-a-acceptance-close', ...aChain]),
    allSteps: orderGate(STEPS.map(s => s.id)),
    skipCapture: orderGate(['establish-a-acceptance-close', ...aChain.slice(0, 4), 'dispatch-capture-a']),
    closeFirst: orderGate(['close-readback-record-a']),
    bcDownstreamEarly: orderGate(['dispatch-bc-downstream']),
    duplicate: orderGate(['dispatch-reg-batch1', 'dispatch-reg-batch1']),
    unknown: orderGate(['dispatch-reg-batch99']),
    commanderClaimsJames: orderGate(['dispatch-reg-batch1', 'dispatch-reg-batch2', 'dispatch-reg-batch3', 'dispatch-reg-batch4', 'dispatch-reg-batch7'], 'commander'),
    objectClaim: orderGate([{ id: 'dispatch-reg-batch1', price: 100 }]),
  };
  const p = {
    title: '采集派发施工序前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    catsTotal: 17, steps: STEPS.map(s => ({ ...s, depth: depth[s.id], completed: false, executable: false })),
    stepsTotal: STEPS.length, dependencyEdges: edges, criticalPath, frontier, phases,
    cardSteps: STEPS.filter(s => s.card).map(s => s.id), cardStepsTotal: STEPS.filter(s => s.card).length,
    jamesSeatSteps: STEPS.filter(s => s.seat === 'james').map(s => s.id),
    sheetLedger: full.sheetLedger, aWaveCats: full.aWaveCats, noDownstreamSheetCats: full.noDownstreamSheetCats,
    upstream: { fullChainVerdict: full.verdict, fullChainValid: FULL.validate(full).length === 0, dispatchVerdict: dispatch.verdict, dispatchValid: DISPATCH.validate(dispatch).length === 0, dispatchPlanValid: dispatch.planValid },
    sceneSummary: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, { valid: v.valid, errs: v.errs, completedCount: v.completedCount, readyNext: v.readyNext }])),
    trueDispatched: 0, trueReceiptsOnFile: 0, trueCompletedSteps: 0,
    verdict: 'dispatch-construction-order-awaiting-ruling',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, closed: false,
    ruling: null,
    nextStep: '待指挥官裁：派发施工序定版(立单并行/B-C立单等裁后/A波下游逐段串行/C批与B并行)、批准卡步合并口径、逐批回执未到催办口径；C波三路与G10询价、涉钱/商用/售卖面升James，裁前不派发不立单不销账不收费',
  };
  p.fingerprint = hash(JSON.stringify({ steps: STEPS.map(s => [s.id, s.deps]), ledger: p.sheetLedger }));
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.stepsTotal !== STEPS.length || p.dependencyEdges !== fresh.dependencyEdges || p.criticalPath !== fresh.criticalPath) errs.push('graph-drift');
  if (JSON.stringify(p.frontier) !== JSON.stringify(fresh.frontier)) errs.push('frontier-drift');
  if (!p.upstream?.fullChainValid || !p.upstream?.dispatchValid || !p.upstream?.dispatchPlanValid) errs.push('upstream-drift');
  if (p.sheetLedger?.onFileTotal !== 38 || p.sheetLedger?.proposedTotal !== 12 || p.sheetLedger?.grandTotal !== 50) errs.push('ledger-drift');
  if (p.steps?.some(s => s.completed || s.executable)) errs.push('step-state-drift');
  const sc = p.sceneSummary ?? {};
  for (const k of ['empty', 'frontierOnly', 'aRegBatches', 'aFullChain', 'allSteps']) if (!sc[k]?.valid) errs.push(`scene-${k}-should-pass`);
  for (const k of ['skipCapture', 'closeFirst', 'bcDownstreamEarly', 'duplicate', 'unknown', 'commanderClaimsJames', 'objectClaim']) if (sc[k]?.valid || !sc[k]?.errs?.length) errs.push(`scene-${k}-should-reject`);
  if (p.trueDispatched !== 0 || p.trueReceiptsOnFile !== 0 || p.trueCompletedSteps !== 0) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.inLake !== false || p.supplied !== false || p.charging !== false || p.price !== null) errs.push('true-numbers-drift');
  if (p.registered || p.captured || p.paid || p.executed || p.dispatched || p.deployed || p.accepted || p.closed) errs.push('boundary-drift');
  if (p.ruling !== null || p.verdict !== 'dispatch-construction-order-awaiting-ruling') errs.push('verdict-drift');
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集派发施工序前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：真派发0、真回执0、已完成步 0/${p.stepsTotal}，完整三锁 0/17，登记 0/83，captureAllowed=false，supplied=false，charging=false，accepted=false，closed=false，price=null。\n\n- 序图 ${p.stepsTotal} 步、依赖边 ${p.dependencyEdges}、关键路径 ${p.criticalPath} 步；真前沿 ${p.frontier.length} 步（${p.frontier.join('、')}）\n- 阶段：${p.phases.map(x => `${x.phase}${x.steps}步`).join('；')}\n- 单据台账：在册 ${p.sheetLedger.onFileTotal} 单+提案 ${p.sheetLedger.proposedTotal} 单=合计 ${p.sheetLedger.grandTotal} 单；B/C下游立单 55 单与补登记单 17 单等口径/三路裁后\n- 批准卡步提案 ${p.cardStepsTotal} 步（${p.cardSteps.join('、')}），逐场合并脚本+本地验；James席步 ${p.jamesSeatSteps.join('、')}\n- 序闸模拟（SIM-ONLY）：A波全链宣称完成有效但≠已销账；跳首抓/关闭先行/B-C下游抢跑/重复/未知/指挥官代裁James批/带价格对象宣称全整组作废\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--close', '--accept', '--supply', '--lake', '--capture', '--register', '--send'].some(f => process.argv.includes(f))) { console.error('拒绝：只读施工序不派发不立单不销账不验收不供数不入湖不首抓不登记'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-dispatch-construction-order-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-dispatch-construction-order-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, steps: p.stepsTotal, edges: p.dependencyEdges, criticalPath: p.criticalPath, frontier: p.frontier, phases: p.phases, cardSteps: p.cardStepsTotal, scenes: p.sceneSummary, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
