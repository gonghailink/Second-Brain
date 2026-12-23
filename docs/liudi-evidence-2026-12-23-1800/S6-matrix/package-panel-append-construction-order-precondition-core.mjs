// 套餐追加施工序前置包（S6续真缺口，只读本地不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游执行回读闸 appendExecutionGate()（三重回执+补丁/式样
//        施工前置+执行回读，只读真调用不复制判定）；点亮闸
//        lightingGate()（逐波点亮回执+验收证据）；追加模拟
//        buildSimulation()（五波15稿 patched 逐波字节/节平衡）；
//        回执样本仅 SIM-ONLY 模拟（真回执/真执行证据在册0）；
//        口径 CMD20261223052/053 + LIUDI20261223081，price=null
//  输出：施工序图 STEPS（回执/前置/补丁执行回读/式样执行回读/
//        逐波快照追加回读截图点亮回执点亮验收，依赖边写死）+
//        序闸 constructionOrderGate()（完成宣称逐名验：跳步/无闸
//        资格先施工/未知步/重复步整组作废；ready 步=依赖齐且
//        对应上游闸资格齐）+ 关键路径/真前沿/批准卡数实算；
//        判定 append-construction-order-precondition-awaiting-
//        receipts（序齐≠已施工≠已追加≠已点亮≠可收费，
//        executable 恒 false，真施工另走批准通道合并卡）
//  字段：steps[]；edges；criticalPath；frontier[]；approvalCards；
//        gate{completedSteps,readySteps,breaches[]}；scenarios[]；
//        receiptsOnFile=0；evidenceOnFile=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/charging/
//        accepted=false
//  错误态：unknown_step:*/duplicate_step:*/step_without_deps:*/
//        step_without_gate:*/forbidden_key:*/price_not_null/
//        bad_verdict 逐名
//  验收数：verify-package-panel-append-construction-order-
//        precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不执行补丁不改式样不追加驾驶舱
//       本体不点亮不部署不公开不收费不登记不自销账；模拟回执与
//       模拟证据标 SIM-ONLY 非真信非真执行；施工序（补丁先于式样
//       指纹链、逐波串行、点亮回执后于截图）与批准卡口径为提案
//       待指挥官裁，价格/收款开通升 James，军师API不外卖。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendExecutionGate, simPatchEvidence, simStyleEvidence,
  buildPrecondition as buildExecutionReadback,
  validatePrecondition as validateExecutionReadback }
  from './package-panel-append-execution-readback-precondition-core.mjs';
import { lightingGate, buildLighting, validateLighting }
  from './package-panel-lighting-acceptance-precondition-core.mjs';
import { buildSimulation, validateSimulation }
  from './package-panel-append-simulation-dryrun-core.mjs';
import { buildDisposition }
  from './package-panel-append-gap-disposition-core.mjs';
import { scanStyle, SPEC_PROPOSAL }
  from './package-panel-style-finalization-precondition-core.mjs';
import { APPEND_WAVES_PROPOSAL }
  from './package-panel-append-gap-disposition-core.mjs';
import { RECEIPT_SCOPES, validateReceipt }
  from './package-panel-append-receipt-gate-dryrun-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];

// 施工序写死（提案口径，指挥官裁定前不施工不追加不点亮）
// 补丁先于式样：补丁写 status+html 按钮，式样重写 html；式样先行
// 会使补丁指纹漂移，故 style-execution 依赖 patch-execution-readback。
// 逐波串行：下波快照依赖上波点亮验收关闭，防本体字节对版漂移。
// 点亮回执后于截图：指挥官凭追加回读+截图证据裁点亮，不预批。
function buildSteps() {
  const steps = [
    { id: 'patch-receipt', phase: 'receipt', ruler: 'commander',
      deps: [], cards: 0 },
    { id: 'style-receipt', phase: 'receipt', ruler: 'commander',
      deps: [], cards: 0 },
    ...[1, 2, 3, 4, 5].map((w) => ({ id: `append-wave${w}-receipt`,
      phase: 'receipt', ruler: 'commander', wave: w, deps: [], cards: 0 })),
    { id: 'patch-construction-precondition', phase: 'precondition',
      ruler: 'commander', deps: ['patch-receipt'], cards: 0 },
    { id: 'style-construction-precondition', phase: 'precondition',
      ruler: 'commander', deps: ['style-receipt'], cards: 0 },
    { id: 'patch-execution', phase: 'execution', ruler: 'commander',
      deps: ['patch-construction-precondition'], cards: 1 },
    { id: 'patch-execution-readback', phase: 'readback',
      ruler: 'commander', deps: ['patch-execution'], cards: 0 },
    { id: 'style-execution', phase: 'execution', ruler: 'commander',
      deps: ['style-construction-precondition',
        'patch-execution-readback'], cards: 1 },
    { id: 'style-execution-readback', phase: 'readback',
      ruler: 'commander', deps: ['style-execution'], cards: 0 },
  ];
  for (let w = 1; w <= 5; w++) {
    steps.push(
      { id: `append-wave${w}-snapshot`, phase: 'append', wave: w,
        ruler: 'commander', cards: 0,
        deps: w === 1
          ? ['style-execution-readback', 'append-wave1-receipt']
          : [`lighting-wave${w - 1}-acceptance-close`,
            `append-wave${w}-receipt`] },
      { id: `append-wave${w}-append`, phase: 'append', wave: w,
        ruler: 'commander', cards: 1,
        deps: [`append-wave${w}-snapshot`] },
      { id: `append-wave${w}-readback`, phase: 'readback', wave: w,
        ruler: 'commander', cards: 0,
        deps: [`append-wave${w}-append`] },
      { id: `append-wave${w}-screenshot`, phase: 'readback', wave: w,
        ruler: 'commander', cards: 0,
        deps: [`append-wave${w}-readback`] },
      { id: `lighting-wave${w}-receipt`, phase: 'receipt', wave: w,
        ruler: 'commander', cards: 0,
        deps: [`append-wave${w}-screenshot`] },
      { id: `lighting-wave${w}-construction`, phase: 'lighting',
        wave: w, ruler: 'commander', cards: 1,
        deps: [`lighting-wave${w}-receipt`] },
      { id: `lighting-wave${w}-acceptance-close`, phase: 'lighting',
        wave: w, ruler: 'commander', cards: 0,
        deps: [`lighting-wave${w}-construction`] },
    );
  }
  return steps;
}
export const STEPS = buildSteps();
const STEP_BY_ID = new Map(STEPS.map((s) => [s.id, s]));

export function orderMetrics() {
  const depth = new Map();
  const depthOf = (id) => {
    if (depth.has(id)) return depth.get(id);
    const s = STEP_BY_ID.get(id);
    const d = s.deps.length === 0 ? 1
      : 1 + Math.max(...s.deps.map(depthOf));
    depth.set(id, d);
    return d;
  };
  for (const s of STEPS) depthOf(s.id);
  const criticalPath = Math.max(...depth.values());
  return {
    stepCount: STEPS.length,
    edges: STEPS.reduce((n, s) => n + s.deps.length, 0),
    criticalPath,
    frontier: STEPS.filter((s) => s.deps.length === 0).map((s) => s.id),
    approvalCards: STEPS.reduce((n, s) => n + s.cards, 0),
    cardSteps: STEPS.filter((s) => s.cards > 0).map((s) => s.id),
    depthByStep: Object.fromEntries(depth),
  };
}

function scanForbidden(value, path, errors) {
  if (!value || typeof value !== 'object') return;
  for (const [k, v] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.includes(k)) {
      errors.push(`forbidden_key:${path}${k}`);
    }
    if (k === 'price' && v !== null) errors.push('price_not_null');
    scanForbidden(v, `${path}${k}.`, errors);
  }
}

// 逐名回执批准判定：真调用上游 validateReceipt，同范围重复整组作废
// （与追加闸同口径），不复制席位/决定判定。
function approvedReceipt(receipts, scope, wave) {
  const list = (Array.isArray(receipts) ? receipts : [])
    .filter((r) => r && r.scope === scope &&
      (scope !== 'append-wave' || r.wave === wave));
  if (list.length !== 1) return false;
  return validateReceipt(list[0]).pass && list[0].decision === 'approve';
}

// 序闸：completedSteps 为完成宣称，逐名验依赖与上游闸资格。
// ready 步只给施工资格，executable 恒 false。
export function constructionOrderGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const errors = [];
  scanForbidden(input, '', errors);
  const exec = appendExecutionGate(input);
  const light = lightingGate({
    appendReceipts: input.receipts || [],
    lightingReceipts: input.lightingReceipts || [],
    evidenceByWave: input.evidenceByWave || {},
  });
  const receipts = input.receipts || [];
  // 每步上游闸资格（无此步对应闸资格则宣称完成/ready 均挡）
  const gateOk = (s) => {
    switch (s.id) {
      case 'patch-receipt':
        return approvedReceipt(receipts, 'patch-execution');
      case 'style-receipt':
        return approvedReceipt(receipts, 'style-finalization');
      case 'patch-construction-precondition':
        return exec.patchConstructionReady === true;
      case 'style-construction-precondition':
        return exec.styleConstructionReady === true;
      case 'patch-execution':
        return exec.patchConstructionReady === true;
      case 'patch-execution-readback':
        return exec.patchEvidence.pass === true;
      case 'style-execution':
        return exec.styleConstructionReady === true &&
          exec.patchEvidence.pass === true;
      case 'style-execution-readback':
        return exec.styleEvidence.pass === true;
      default:
        break;
    }
    if (/^append-wave\d-receipt$/.test(s.id)) {
      return approvedReceipt(receipts, 'append-wave', s.wave);
    }
    if (/^append-wave\d-(snapshot|append|readback|screenshot)$/
      .test(s.id)) {
      return exec.waves[s.wave - 1].constructionReady === true;
    }
    if (/^lighting-wave\d-receipt$/.test(s.id)) {
      return light.waves[s.wave - 1].receiptPresent === true &&
        light.waves[s.wave - 1].receiptPass === true &&
        light.waves[s.wave - 1].decision === 'approve';
    }
    if (/^lighting-wave\d-(construction|acceptance-close)$/
      .test(s.id)) {
      // 点亮闸本身不验补丁/式样执行回读，序图依赖补上此缺口
      return light.waves[s.wave - 1].ready === true &&
        exec.waves[s.wave - 1].constructionReady === true;
    }
    return false;
  };
  const claimed = Array.isArray(input.completedSteps)
    ? input.completedSteps : [];
  const breaches = [...errors];
  const counts = {};
  for (const id of claimed) counts[id] = (counts[id] || 0) + 1;
  for (const id of claimed) {
    if (!STEP_BY_ID.has(id)) breaches.push(`unknown_step:${id}`);
    else if (counts[id] > 1) breaches.push(`duplicate_step:${id}`);
  }
  const done = new Set(claimed.filter((id) => STEP_BY_ID.has(id) &&
    counts[id] === 1));
  for (const id of done) {
    const s = STEP_BY_ID.get(id);
    for (const dep of s.deps) {
      if (!done.has(dep)) breaches.push(`step_without_deps:${id}:${dep}`);
    }
    if (!gateOk(s)) breaches.push(`step_without_gate:${id}`);
  }
  const valid = breaches.length === 0;
  const readySteps = valid
    ? STEPS.filter((s) => !done.has(s.id) &&
        s.deps.every((d) => done.has(d)) && gateOk(s)).map((s) => s.id)
    : [];
  return {
    completedSteps: valid ? done.size : 0,
    claimedSteps: claimed.length,
    readySteps, breaches, valid,
    constructionReadyWaves: exec.constructionReadyWaves,
    receiptReadyWaves: exec.receiptReadyWaves,
    lightingReadyWaves: light.readyWaves,
    approvedCommanderReceipts: exec.approvedCommanderReceipts,
    executable: false, price: null, charging: false,
  };
}

const sim = (scope, extra = {}) => ({ ruler: RECEIPT_SCOPES[scope],
  scope, decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const simWave = (wave) => sim('append-wave', { wave });
const ALL7 = () => [sim('patch-execution'), sim('style-finalization'),
  simWave(1), simWave(2), simWave(3), simWave(4), simWave(5)];

function fullInputs() {
  const disp = buildDisposition();
  const scan = scanStyle();
  return {
    patchInput: { observedFingerprints: { ...disp.fingerprints },
      snapshotRef: 'SIM-ONLY-snapshot', mergedCardPlan: 'SIM-ONLY-one-card',
      readbackPlan: 'SIM-ONLY-rescan', rollbackPlan: 'SIM-ONLY-rollback' },
    styleInput: { ruledDimensions: SPEC_PROPOSAL.map((d) => d.id),
      observedFingerprints: { ...scan.fingerprints },
      snapshotRef: 'SIM-ONLY-snapshot', mergedCardPlan: 'SIM-ONLY-one-card',
      readbackPlan: 'SIM-ONLY-rescan-screenshot',
      rollbackPlan: 'SIM-ONLY-rollback' },
  };
}
const simLighting = () => ({
  lightingReceipts: [1, 2, 3, 4, 5].map((wave) => ({
    ruler: 'commander', scope: 'lighting-wave', wave,
    decision: 'approve', letterRef: 'SIM-ONLY' })),
  evidenceByWave: Object.fromEntries([1, 2, 3, 4, 5].map((w) => [w, {
    sectionIdCounts: Object.fromEntries(
      APPEND_WAVES_PROPOSAL[w - 1].map((id) => [id, 1])),
    sectionOpen: 4221 + w * 3, sectionClose: 4221 + w * 3,
    screenshotRef: 'SIM-ONLY', enabledButtons: 0,
    copyForbiddenHits: 0, rollbackRef: 'SIM-ONLY' }])),
});
const FULL = () => ({ receipts: ALL7(), ...fullInputs(),
  patchEvidence: simPatchEvidence(), styleEvidence: simStyleEvidence(),
  ...simLighting() });
const PRE_WAVE = ['patch-receipt', 'style-receipt',
  'append-wave1-receipt', 'append-wave2-receipt', 'append-wave3-receipt',
  'append-wave4-receipt', 'append-wave5-receipt',
  'patch-construction-precondition', 'style-construction-precondition',
  'patch-execution', 'patch-execution-readback', 'style-execution',
  'style-execution-readback'];
const waveSteps = (w) => [`append-wave${w}-snapshot`,
  `append-wave${w}-append`, `append-wave${w}-readback`,
  `append-wave${w}-screenshot`, `lighting-wave${w}-receipt`,
  `lighting-wave${w}-construction`,
  `lighting-wave${w}-acceptance-close`];

function buildFresh() {
  const execUp = buildExecutionReadback();
  const lightUp = buildLighting();
  const simulation = buildSimulation();
  const metrics = orderMetrics();
  const scenarios = [
    { id: 'no-receipt-no-claim', input: {} },
    { id: 'all-receipts-no-claim', input: { receipts: ALL7() } },
    { id: 'receipts-claimed-only',
      input: { receipts: ALL7(), completedSteps: PRE_WAVE.slice(0, 7) } },
    { id: 'pre-wave-complete-full-gates',
      input: { ...FULL(), completedSteps: PRE_WAVE } },
    { id: 'wave1-complete',
      input: { ...FULL(), completedSteps: [...PRE_WAVE, ...waveSteps(1)] } },
    { id: 'all-steps-complete-sim',
      input: { ...FULL(), completedSteps: STEPS.map((s) => s.id) } },
    { id: 'claim-without-receipts',
      input: { completedSteps: PRE_WAVE } },
    { id: 'skip-wave2-before-wave1-close',
      input: { ...FULL(), completedSteps: [...PRE_WAVE,
        'append-wave2-snapshot'] } },
    { id: 'style-execution-before-patch-readback',
      input: { ...FULL(), completedSteps: PRE_WAVE.filter(
        (id) => id !== 'patch-execution-readback' &&
          id !== 'style-execution-readback') } },
    { id: 'lighting-before-screenshot',
      input: { ...FULL(), completedSteps: [...PRE_WAVE,
        'append-wave1-snapshot', 'append-wave1-append',
        'append-wave1-readback', 'lighting-wave1-receipt'] } },
    { id: 'unknown-step',
      input: { ...FULL(), completedSteps: ['append-wave9-append'] } },
    { id: 'duplicate-step',
      input: { receipts: ALL7(),
        completedSteps: ['patch-receipt', 'patch-receipt'] } },
    { id: 'claim-append-without-execution-evidence',
      input: { receipts: ALL7(), ...fullInputs(), ...simLighting(),
        completedSteps: [...PRE_WAVE, ...waveSteps(1)] } },
    { id: 'price-field-in-claim',
      input: { ...FULL(), price: 100, completedSteps: PRE_WAVE } },
  ].map(({ id, input }) => {
    const g = constructionOrderGate(input);
    return { id, simulatedOnly: true, valid: g.valid,
      completedSteps: g.completedSteps, readySteps: g.readySteps,
      breaches: g.breaches,
      constructionReadyWaves: g.constructionReadyWaves,
      lightingReadyWaves: g.lightingReadyWaves,
      executable: false, price: null };
  });
  const real = constructionOrderGate({});
  return {
    item: 'package-panel-append-construction-order-precondition',
    verdict: 'append-construction-order-precondition-awaiting-receipts',
    appendReady: false, patchReady: false, styleReady: false,
    lightingReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: {
      executionReadbackVerdict: execUp.verdict,
      executionReadbackValidationOk:
        validateExecutionReadback(execUp).ok,
      lightingVerdict: lightUp.verdict,
      lightingValidationOk: validateLighting(lightUp).ok,
      simulationVerdict: simulation.verdict,
      simulationValidationOk: validateSimulation(simulation).ok,
      bodyBytes: simulation.body.bytes,
      patchedFinalBytes: simulation.scenarios.patched.finalBytes,
      patchedWaveCumulativeBytes: simulation.scenarios.patched.waves
        .map((w) => w.cumulativeBytes),
      totalDrafts: 15,
    },
    steps: STEPS, metrics, gate: real, scenarios,
    receiptsOnFile: 0, evidenceOnFile: 0,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'triple-receipts-commander', ruler: 'commander',
        detail: '补丁1+式样1+逐波5共7封回执未到，真回执在册0' },
      { name: 'construction-order-finalization', ruler: 'commander',
        detail: '补丁先于式样指纹链/逐波串行/点亮回执后于截图序待裁' },
      { name: 'approval-card-plan', ruler: 'commander',
        detail: '批准卡12张（补丁1+式样1+追加5+点亮5）合并口径待裁' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James，不挡追加' },
    ],
    pending_unique_total: null,
  };
}

let cached = null;
export function buildOrder() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}

export function validateOrder(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'patchReady', 'styleReady', 'lightingReady']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !==
      'append-construction-order-precondition-awaiting-receipts') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0) errors.push('receipts_on_file_not_zero');
  if (s.evidenceOnFile !== 0) errors.push('evidence_on_file_not_zero');
  if (s.appendedDrafts !== 0) errors.push('appended_drafts_not_zero');
  if (s.litDrafts !== 0) errors.push('lit_drafts_not_zero');
  const fresh = buildOrder();
  for (const k of ['steps', 'metrics', 'gate', 'scenarios', 'upstream']) {
    if (JSON.stringify(s[k]) !== JSON.stringify(fresh[k])) {
      errors.push(`${k}_drift_from_disk`);
    }
  }
  if (s.metrics?.stepCount !== 48 || s.metrics?.criticalPath !== 41 ||
      s.metrics?.approvalCards !== 12 ||
      s.metrics?.frontier?.length !== 7 ||
      s.gate?.completedSteps !== 0 || s.gate?.readySteps?.length !== 0 ||
      s.gate?.executable !== false) {
    errors.push('metrics_impersonation');
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expect = {
    'no-receipt-no-claim': [true, 0, 0],
    'all-receipts-no-claim': [true, 0, 7],
    'receipts-claimed-only': [true, 7, 0],
    'pre-wave-complete-full-gates': [true, 13, 1],
    'wave1-complete': [true, 20, 1],
    'all-steps-complete-sim': [true, 48, 0],
    'claim-without-receipts': [false, 0, 0],
    'skip-wave2-before-wave1-close': [false, 0, 0],
    'style-execution-before-patch-readback': [false, 0, 0],
    'lighting-before-screenshot': [false, 0, 0],
    'unknown-step': [false, 0, 0],
    'duplicate-step': [false, 0, 0],
    'claim-append-without-execution-evidence': [false, 0, 0],
    'price-field-in-claim': [false, 0, 0],
  };
  for (const [id, [valid, completed, ready]] of Object.entries(expect)) {
    const x = scen(id);
    if (!x || x.valid !== valid || x.completedSteps !== completed ||
        x.readySteps.length !== ready) {
      errors.push(`scenario:${id}`);
    }
    if (x?.executable !== false || x?.price !== null) {
      errors.push(`scenario_flags:${id}`);
    }
  }
  if (!scen('skip-wave2-before-wave1-close')?.breaches
        .includes('step_without_deps:append-wave2-snapshot:' +
          'lighting-wave1-acceptance-close') ||
      !scen('claim-append-without-execution-evidence')?.breaches
        .includes('step_without_gate:append-wave1-append') ||
      !scen('price-field-in-claim')?.breaches.includes('price_not_null')) {
    errors.push('scenario_breaches');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--restyle'].includes(a))) {
    console.error('refused: append construction order precondition only');
    process.exit(2);
  }
  const s = buildOrder();
  const v = validateOrder(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, steps: s.metrics.stepCount,
    edges: s.metrics.edges, criticalPath: s.metrics.criticalPath,
    frontier: s.metrics.frontier, approvalCards: s.metrics.approvalCards,
    completedSteps: s.gate.completedSteps,
    readySteps: s.gate.readySteps, price: null }, null, 1));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-append-construction-order-precondition-status-' +
      '2026-12-23.json'), JSON.stringify(s, null, 1) + '\n');
    writeFileSync(join(HERE,
      'package-panel-append-construction-order-precondition-page-' +
      '2026-12-23.md'),
      '# 套餐追加施工序前置包（一页，未发送）\n\n' +
      `- 序图 ${s.metrics.stepCount} 步、依赖边 ${s.metrics.edges}、` +
      `关键路径 ${s.metrics.criticalPath} 步、真前沿 ` +
      `${s.metrics.frontier.length} 步（七封回执）\n` +
      `- 批准卡提案 ${s.metrics.approvalCards} 张（补丁1+式样1+` +
      '追加5+点亮5）\n' +
      '- 真状态：真回执0、已完成步0、ready步0、已追加0/15、' +
      '已点亮0/15，price=null\n' +
      '- 判定 append-construction-order-precondition-awaiting-' +
      'receipts，待指挥官裁施工序与批准卡口径；价格升 James。\n');
  }
  process.exit(v.ok ? 0 : 1);
}
