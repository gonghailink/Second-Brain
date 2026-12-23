// 接口卡五栏（S4续真缺口，停轮刷；只读本地不追加不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP追加回执闸appendGate+点亮验收闸lightingGate真调用（七波4/4/4/5/7/3/2覆29台、
//        149件补丁、已点亮1/待点亮29）；完成步宣称仅SIM-ONLY模拟（真完成0）
// ④输出: 施工序图62步（补丁/式样前置6步+逐波8步×7：追加回执/快照/追加施工/追加回读/
//        截图/点亮回执/点亮施工/点亮回读）+依赖边67+关键路径54+真前沿9步（九封回执步）
//        +批准卡提案16张（补丁1+式样1+追加7+点亮7）+序闸constructionOrderGate
//        （依赖未齐先宣称/跳波/式样抢跑补丁回读/点亮抢跑截图/无闸资格宣称施工/未知步/
//        重复步全整组作废逐名；executable恒false，ready只给施工资格）
// ⑤边界: synthetic=true、applied/appendedToBody/panelLit/deployed/executed/accepted=false、
//        ruling=null、appendReady=false、已点亮1/待点亮29不变；序齐≠回执已到≠已施工≠
//        已追加≠已点亮≠已接真账；施工序定版待指挥官裁，真账P5/P11升James。
// 真缺口: 追加回执闸、点亮验收闸各判逐波资格，未建施工序——149件补丁与式样谁先
//         （指纹链）、逐波追加与点亮怎样串、回执齐了离点亮关闭还差几步、批准卡几张、
//         跳波/无闸资格先施工怎样挡，此前无一处实算；同名件施工前文件0、开关账
//         「ERP追加施工序」命中0。本包真调用上游两闸判施工资格，不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { appendGate } from './erp-append-receipt-gate-dryrun-core.mjs';
import { buildLighting, validateLighting, lightingGate }
  from './erp-lighting-acceptance-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];

export const STEPS = (() => {
  const steps = [
    { id: 'receipt-patch-execution', kind: 'receipt', deps: [] },
    { id: 'receipt-style-finalization', kind: 'receipt', deps: [] },
    { id: 'patch-construction', kind: 'construction', card: true, deps: ['receipt-patch-execution'] },
    { id: 'patch-readback', kind: 'readback', deps: ['patch-construction'] },
    { id: 'style-construction', kind: 'construction', card: true,
      deps: ['receipt-style-finalization', 'patch-readback'] },
    { id: 'style-readback', kind: 'readback', deps: ['style-construction'] },
  ];
  for (let w = 1; w <= 7; w++) {
    steps.push(
      { id: `receipt-append-wave${w}`, kind: 'receipt', wave: w, deps: [] },
      { id: `snapshot-wave${w}`, kind: 'snapshot', wave: w,
        deps: w === 1 ? ['style-readback'] : ['style-readback', `lighting-readback-wave${w - 1}`] },
      { id: `append-construction-wave${w}`, kind: 'construction', card: true, wave: w,
        deps: [`receipt-append-wave${w}`, `snapshot-wave${w}`] },
      { id: `append-readback-wave${w}`, kind: 'readback', wave: w,
        deps: [`append-construction-wave${w}`] },
      { id: `screenshot-wave${w}`, kind: 'screenshot', wave: w,
        deps: [`append-readback-wave${w}`] },
      { id: `receipt-lighting-wave${w}`, kind: 'receipt', wave: w,
        deps: [`screenshot-wave${w}`] },
      { id: `lighting-construction-wave${w}`, kind: 'construction', card: true, wave: w,
        deps: [`receipt-lighting-wave${w}`] },
      { id: `lighting-readback-wave${w}`, kind: 'readback', wave: w,
        deps: [`lighting-construction-wave${w}`] },
    );
  }
  return steps;
})();
const BY_ID = new Map(STEPS.map(s => [s.id, s]));

function depth(id, memo = {}) {
  if (memo[id]) return memo[id];
  const s = BY_ID.get(id);
  memo[id] = s.deps.length ? 1 + Math.max(...s.deps.map(d => depth(d, memo))) : 1;
  return memo[id];
}

export function constructionOrderGate({ completed = [], appendReceipts = [],
    lightingReceipts = [], evidence = {} } = {}) {
  const errors = [];
  const done = new Set();
  const list = Array.isArray(completed) ? completed : [];
  for (const id of list) {
    if (typeof id !== 'string' || !BY_ID.has(id)) errors.push(`unknown_step:${id}`);
    else if (done.has(id)) errors.push(`duplicate_step:${id}`);
    else done.add(id);
  }
  for (const id of done)
    for (const d of BY_ID.get(id).deps)
      if (!done.has(d)) errors.push(`dependency_not_completed:${id}:needs:${d}`);
  const append = appendGate(appendReceipts);
  const lighting = lightingGate({ appendReceipts, lightingReceipts, evidence });
  for (const id of done) {
    const s = BY_ID.get(id);
    if (s.id.startsWith('append-construction-wave') &&
        !append.waves[s.wave - 1].ready)
      errors.push(`append_construction_without_gate:${id}`);
    if (s.id.startsWith('lighting-construction-wave') &&
        !lighting.waves[s.wave - 1].ready)
      errors.push(`lighting_construction_without_gate:${id}`);
  }
  const valid = errors.length === 0;
  const readySteps = !valid ? [] : STEPS.filter(s => !done.has(s.id) &&
    s.deps.every(d => done.has(d)) &&
    (!s.id.startsWith('append-construction-wave') || append.waves[s.wave - 1].ready) &&
    (!s.id.startsWith('lighting-construction-wave') || lighting.waves[s.wave - 1].ready))
    .map(s => s.id);
  return { valid, errors, completedCount: valid ? done.size : 0,
    readySteps, executable: false };
}

const simAppend = (scope, extra = {}) => ({ ruler: scope === 'true-ledger-p5p11' ? 'james' : 'commander',
  scope, decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const APPEND_ALL = () => [simAppend('patch-execution'), simAppend('style-finalization'),
  ...[1,2,3,4,5,6,7].map(w => simAppend('append-wave', { wave: w }))];
const light = w => ({ ruler: 'commander', scope: 'lighting-wave', wave: w,
  decision: 'approve', letterRef: 'SIM-ONLY' });
const fullEv = w => ({ appendReadback: { sectionIdsExactlyOnce: true, sectionBalance: true,
  undisabledButtons: 0 }, screenshotRef: `SIM-ONLY-shot-wave${w}`,
  rollbackSnapshotRef: `SIM-ONLY-snapshot-wave${w}` });
const evAll = () => Object.fromEntries([1,2,3,4,5,6,7].map(w => [w, fullEv(w)]));
const PRE = ['receipt-patch-execution', 'receipt-style-finalization', 'patch-construction',
  'patch-readback', 'style-construction', 'style-readback'];
const waveSteps = w => STEPS.filter(s => s.wave === w).map(s => s.id);
const ALL = STEPS.map(s => s.id);
const RECEIPTS9 = ['receipt-patch-execution', 'receipt-style-finalization',
  ...[1,2,3,4,5,6,7].map(w => `receipt-append-wave${w}`)];

let cached = null;
export async function buildOrder() {
  if (cached) return structuredClone(cached);
  const built = await buildFresh(); cached = built; return structuredClone(built);
}
async function buildFresh() {
  const lighting = await buildLighting();
  const lightingValidation = await validateLighting(lighting);
  const full = { appendReceipts: APPEND_ALL(),
    lightingReceipts: [1,2,3,4,5,6,7].map(light), evidence: evAll() };
  const scenarios = [
    { id: 'no-completed', input: {} },
    { id: 'nine-receipts-only', input: { completed: RECEIPTS9 } },
    { id: 'preconditions-complete', input: { completed: [...RECEIPTS9, ...PRE.slice(2)],
      appendReceipts: APPEND_ALL() } },
    { id: 'wave1-full-course', input: { completed: [...PRE,
      ...[2,3,4,5,6,7].map(w => `receipt-append-wave${w}`), ...waveSteps(1)], ...full } },
    { id: 'all-62-complete', input: { completed: ALL, ...full } },
    { id: 'claim-append-no-receipt', input: { completed: ['append-construction-wave1'] } },
    { id: 'skip-wave2-snapshot', input: { completed: [...PRE, 'snapshot-wave2'] } },
    { id: 'style-before-patch-readback', input: { completed:
      ['receipt-patch-execution', 'receipt-style-finalization', 'patch-construction',
       'style-construction'] } },
    { id: 'lighting-receipt-before-screenshot', input: { completed:
      [...PRE, 'receipt-append-wave1', 'snapshot-wave1', 'append-construction-wave1',
       'append-readback-wave1', 'receipt-lighting-wave1'], appendReceipts: APPEND_ALL() } },
    { id: 'append-construction-no-gate', input: { completed:
      [...PRE, 'receipt-append-wave1', 'snapshot-wave1', 'append-construction-wave1'] } },
    { id: 'lighting-construction-no-gate', input: { completed:
      [...PRE, ...waveSteps(1).slice(0, 7)], appendReceipts: APPEND_ALL() } },
    { id: 'unknown-step', input: { completed: ['receipt-wave9'] } },
    { id: 'duplicate-step', input: { completed: ['receipt-patch-execution',
      'receipt-patch-execution'] } },
    { id: 'james-ledger-not-in-order', input: { completed: RECEIPTS9,
      appendReceipts: [...APPEND_ALL(), simAppend('true-ledger-p5p11')] } },
  ].map(({ id, input }) => {
    const g = constructionOrderGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      completedCount: g.completedCount, readySteps: g.readySteps, executable: false };
  });
  return {
    item: 'erp-append-construction-order-precondition', organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'append-construction-order-precondition-awaiting-receipts',
    upstream: { judgement: lighting.judgement, valid: lightingValidation.valid,
      bodyBytes: lighting.upstream.bodyBytes, patchCount: lighting.upstream.patchCount,
      waveSizes: lighting.upstream.waveSizes, readyWaves: lighting.readyWaves,
      appendedDesks: lighting.appendedDesks },
    steps: STEPS.map(s => ({ ...s, depth: depth(s.id) })),
    stepCount: STEPS.length,
    edgeCount: STEPS.reduce((a, s) => a + s.deps.length, 0),
    criticalPath: Math.max(...STEPS.map(s => depth(s.id))),
    frontier: STEPS.filter(s => s.deps.length === 0).map(s => s.id),
    cardCount: STEPS.filter(s => s.card).length,
    receiptsOnFile: 0, completedSteps: 0, readySteps: constructionOrderGate({}).readySteps,
    appendedDesks: 0, totalDesks: 29, lit: lighting.lit, pendingLit: lighting.pendingLit,
    scenarios,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false,
    ruling: null, pending_unique_total: null,
  };
}

export async function validateOrder(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'append-construction-order-precondition-awaiting-receipts', 'bad-judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  bad(s.stepCount === 62 && s.edgeCount === 67 && s.criticalPath === 54 &&
      s.cardCount === 16, 'order-shape');
  bad(s.frontier?.length === 9 && s.frontier.every(id => id.startsWith('receipt-')), 'frontier');
  bad(s.receiptsOnFile === 0 && s.completedSteps === 0 && s.appendedDesks === 0 &&
      s.totalDesks === 29 && s.lit === 1 && s.pendingLit === 29, 'true-state');
  bad(s.upstream?.valid === true && s.upstream?.bodyBytes === 7522363 &&
      s.upstream?.patchCount === 149 && s.upstream?.readyWaves === 0, 'upstream');
  bad(JSON.stringify(s.upstream?.waveSizes) === JSON.stringify([4,4,4,5,7,3,2]), 'wave-sizes');
  bad(JSON.stringify(s.readySteps) === JSON.stringify(s.frontier), 'ready-is-frontier');
  const scen = id => (s.scenarios || []).find(x => x.id === id);
  bad(scen('no-completed')?.valid && scen('no-completed')?.readySteps.length === 9, 'scen-none');
  bad(scen('nine-receipts-only')?.valid &&
      JSON.stringify(scen('nine-receipts-only')?.readySteps) ===
      JSON.stringify(['patch-construction']), 'scen-receipts');
  bad(scen('preconditions-complete')?.valid &&
      JSON.stringify(scen('preconditions-complete')?.readySteps) ===
      JSON.stringify(['snapshot-wave1']), 'scen-pre');
  bad(scen('wave1-full-course')?.valid &&
      JSON.stringify(scen('wave1-full-course')?.readySteps) ===
      JSON.stringify(['snapshot-wave2']), 'scen-wave1');
  bad(scen('all-62-complete')?.valid && scen('all-62-complete')?.completedCount === 62 &&
      scen('all-62-complete')?.readySteps.length === 0, 'scen-all');
  for (const id of ['claim-append-no-receipt', 'skip-wave2-snapshot',
      'style-before-patch-readback', 'lighting-receipt-before-screenshot',
      'append-construction-no-gate', 'lighting-construction-no-gate',
      'unknown-step', 'duplicate-step']) {
    bad(scen(id)?.valid === false && scen(id)?.readySteps.length === 0, `scen-invalid:${id}`);
  }
  bad(scen('append-construction-no-gate')?.errors
      ?.some(e => e.startsWith('append_construction_without_gate')), 'append-gate-claim');
  bad(scen('lighting-construction-no-gate')?.errors
      ?.some(e => e.startsWith('lighting_construction_without_gate')), 'lighting-gate-claim');
  bad(scen('james-ledger-not-in-order')?.valid &&
      JSON.stringify(scen('james-ledger-not-in-order')?.readySteps) ===
      JSON.stringify(['patch-construction']), 'ledger-not-in-order');
  bad((s.scenarios || []).every(x => x.executable === false), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.deployed === false && s.executed === false &&
      s.accepted === false && s.ruling === null && s.pending_unique_total === null, 'boundary');
  const fresh = await buildOrder();
  bad(JSON.stringify(s.steps) === JSON.stringify(fresh.steps), 'steps-drift');
  bad(JSON.stringify(s.scenarios) === JSON.stringify(fresh.scenarios), 'scenarios-drift');
  bad(JSON.stringify(s.upstream) === JSON.stringify(fresh.upstream), 'upstream-drift');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--append','--apply','--deploy','--light','--release',
      '--connect-ledger'].includes(a))) {
    console.error('refused: construction order precondition only, nothing appended');
    process.exit(2);
  }
  const s = await buildOrder(); const v = await validateOrder(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-append-construction-order-precondition-status-2026-12-23.json', dir),
      JSON.stringify({ ...s, valid: v.valid, errs: v.errs }, null, 2) + '\n');
    writeFileSync(new URL('erp-append-construction-order-precondition-page-2026-12-23.md', dir),
`# ERP追加施工序前置（未发送，待指挥官验收）\n\n判定 ${s.judgement}：真回执在册0、已完成步0/${s.stepCount}、已追加0/29台，已点亮1/待点亮29不变，本体${s.upstream.bodyBytes}B未动。\n\n序图${s.stepCount}步、依赖边${s.edgeCount}、关键路径${s.criticalPath}步、真前沿${s.frontier.length}步（九封回执步）；批准卡提案${s.cardCount}张（补丁1+式样1+追加7+点亮7）。序口径（提案待裁）：补丁执行回读先于式样施工（式样先行使补丁指纹漂移）；逐波串行，下波快照依赖上波点亮回读；点亮回执后于截图，指挥官凭追加回读+截图裁点亮不预批。\n\n模拟${s.scenarios.length}景（SIM-ONLY非真信）：九回执齐ready恰补丁施工，前置全齐ready恰波1快照，波1全程ready恰波2快照，全62步模拟完成valid；无回执宣称/跳波/式样抢跑/点亮抢跑截图/无闸资格宣称施工/未知步/重复步全整组作废。\n\n边界：序齐≠回执已到≠已施工≠已追加≠已点亮≠已接真账；appendReady=false、accepted=false、ruling=null。真账P5/P11升James。\n`);
  }
  console.log(JSON.stringify({ judgement: s.judgement, stepCount: s.stepCount,
    edgeCount: s.edgeCount, criticalPath: s.criticalPath, frontier: s.frontier,
    cardCount: s.cardCount, completedSteps: s.completedSteps,
    scenarios: s.scenarios.map(x => [x.id, x.valid, x.readySteps]),
    valid: v.valid, errs: v.errs }, null, 2));
  process.exit(v.valid ? 0 : 1);
}
