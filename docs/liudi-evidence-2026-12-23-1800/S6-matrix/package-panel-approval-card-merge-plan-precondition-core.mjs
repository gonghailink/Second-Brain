// 套餐批准卡合并计划前置包（S6续真缺口，只读本地不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游施工序 STEPS/orderMetrics()/constructionOrderGate()
//        （48步/批准卡提案12张，只读真调用不复制判定）；回执与
//        执行证据样本仅 SIM-ONLY 模拟（真回执/真证据在册0）；
//        口径 CMD20261223052/053 + LIUDI20261223081，price=null
//  输出：12卡逐卡执行面/裁席/串行轮次 + 66对跨步合并判定 +
//        分场计划（一场一卡12场）+ 开卡闸 cardGate()（步ready真
//        调用上游序闸，另须合并脚本登记+本地验过+非夜里；掌舵人
//        不在线 ready 卡挂 pending-james 不连环重试）+ 情景实算；
//        判定 approval-card-merge-plan-precondition-awaiting-
//        receipts（计划齐≠已弹卡≠已追加≠已点亮≠可收费，
//        executable 恒 false，真开卡另走批准通道预检）
//  字段：cards[]；pairs[]；sessions[]；scenarios[]；totals；
//        receiptsOnFile=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；applied/
//        appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：unknown_card:*/duplicate_card:*/credential_field/
//        price_not_null/bad_verdict 逐名
//  验收数：verify-package-panel-approval-card-merge-plan-
//        precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不弹卡不执行补丁不改式样不追加
//       驾驶舱本体不点亮不部署不公开不收费不登记不自销账；合并
//       三条件/一场一卡/12轮串行口径为提案待指挥官裁，价格/收款
//       开通升 James，军师API不外卖。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, orderMetrics, constructionOrderGate,
  buildOrder, validateOrder }
  from './package-panel-append-construction-order-precondition-core.mjs';
import { simPatchEvidence, simStyleEvidence }
  from './package-panel-append-execution-readback-precondition-core.mjs';
import { buildDisposition, APPEND_WAVES_PROPOSAL }
  from './package-panel-append-gap-disposition-core.mjs';
import { scanStyle, SPEC_PROPOSAL }
  from './package-panel-style-finalization-precondition-core.mjs';
import { RECEIPT_SCOPES }
  from './package-panel-append-receipt-gate-dryrun-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const STEP_BY_ID = new Map(STEPS.map((s) => [s.id, s]));

// 执行面提案口径：补丁写15稿 status+html、式样重写15稿 html、
// 追加与点亮同落驾驶舱本体面（同面但波间须回读+截图+点亮回执，
// 且全链串行依赖，任两卡不得合并进同一 execute）。
function surfaceOf(step) {
  if (step.id === 'patch-execution') return 'package-draft-patch-files';
  if (step.id === 'style-execution') return 'package-draft-style-files';
  return 'cockpit-body';
}
export function buildCards() {
  return STEPS.filter((s) => s.cards > 0).map((s, i) => ({
    stepId: s.id, phase: s.phase, wave: s.wave ?? null,
    surface: surfaceOf(s), ruler: s.ruler, retained: false,
    deps: [...s.deps], round: i + 1, session: i + 1,
    status: 'blocked-awaiting-receipt', executable: false,
  }));
}
function ancestors(id) {
  const seen = new Set();
  const stack = [...STEP_BY_ID.get(id).deps];
  while (stack.length) {
    const d = stack.pop();
    if (seen.has(d)) continue;
    seen.add(d);
    stack.push(...STEP_BY_ID.get(d).deps);
  }
  return seen;
}
// 跨步合并判定：同一 execute 须同执行面+无依赖先后+同裁席，
// 三者缺一不可合并（提案口径待指挥官裁）。
export function mergePairs(cards = buildCards()) {
  const anc = new Map(cards.map((c) => [c.stepId, ancestors(c.stepId)]));
  const pairs = [];
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i], b = cards[j], blockers = [];
      if (a.surface !== b.surface) blockers.push('different-surface');
      if (anc.get(a.stepId).has(b.stepId) ||
          anc.get(b.stepId).has(a.stepId)) {
        blockers.push('dependency-order');
      }
      if (a.ruler !== b.ruler) blockers.push('different-ruler');
      pairs.push({ a: a.stepId, b: b.stepId,
        mergeable: blockers.length === 0, blockers });
    }
  }
  return pairs;
}
// 分场计划提案：一场一卡共12场、12轮全串行（补丁→式样→逐波
// 追加→点亮链），单场最多1卡，无 >1 卡场，免开工前预告等点头。
export function buildSessions(cards = buildCards()) {
  return cards.map((c) => ({ session: c.session, stepId: c.stepId,
    surface: c.surface, ruler: c.ruler, round: c.round, cards: 1,
    mergedScriptRequired: true, localVerifyRequired: true,
    status: 'planned-only' }));
}
// 开卡闸：步 ready 真调用上游 constructionOrderGate；另须合并脚本
// 登记+本地验过+非夜里；批准卡须掌舵人点，掌舵人不在线时 ready
// 卡挂 pending-james（不连环重试、其余步照常）。executable 恒
// false，ready 只给开卡资格。
export function cardGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const cards = buildCards();
  const ids = new Set(cards.map((c) => c.stepId));
  const breaches = [];
  for (const [name, list] of [['mergedScripts', input.mergedScripts || []],
      ['localVerified', input.localVerified || []]]) {
    if (!Array.isArray(list)) { breaches.push(`bad_list:${name}`); continue; }
    for (const x of list) {
      if (x && typeof x === 'object') {
        if (['token', 'secret', 'password', 'apiKey', 'credential']
            .some((k) => k in x)) breaches.push('credential_field');
        else breaches.push(`bad_entry:${name}`);
      } else if (!ids.has(x)) breaches.push(`unknown_card:${x}`);
    }
    if (new Set(list).size !== list.length) {
      breaches.push(`duplicate_card:${name}`);
    }
  }
  const og = constructionOrderGate(input);
  if (!og.valid) breaches.push(...og.breaches.map((b) => `order:${b}`));
  const stepReady = new Set(og.readySteps);
  const scripts = new Set(input.mergedScripts || []);
  const verified = new Set(input.localVerified || []);
  const rows = cards.map((c) => {
    const blockers = [];
    if (!stepReady.has(c.stepId)) blockers.push('step-not-ready');
    if (!scripts.has(c.stepId)) blockers.push('merged-script-missing');
    if (!verified.has(c.stepId)) blockers.push('local-verify-missing');
    if (input.night) blockers.push('night-no-new-card');
    const pendingJames = Boolean(input.jamesOffline) &&
      blockers.length === 0;
    if (pendingJames) blockers.push('pending-james-offline');
    return { stepId: c.stepId,
      ready: breaches.length === 0 && blockers.length === 0,
      pendingJames: breaches.length === 0 && pendingJames, blockers };
  });
  return { valid: breaches.length === 0, breaches,
    readyCards: rows.filter((r) => r.ready).map((r) => r.stepId),
    pendingJames: rows.filter((r) => r.pendingJames)
      .map((r) => r.stepId),
    blockedCards: rows.filter((r) => !r.ready).map((r) => r.stepId),
    rows, executable: false, price: null, charging: false };
}

const sim = (scope, extra = {}) => ({ ruler: RECEIPT_SCOPES[scope],
  scope, decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const ALL7 = () => [sim('patch-execution'), sim('style-finalization'),
  ...[1, 2, 3, 4, 5].map((wave) => sim('append-wave', { wave }))];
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
const ALL_CARDS = () => buildCards().map((c) => c.stepId);
const READY1 = () => ({ ...FULL(),
  completedSteps: [...PRE_WAVE, 'append-wave1-snapshot'],
  mergedScripts: ALL_CARDS(), localVerified: ALL_CARDS() });

function buildFresh() {
  const cards = buildCards();
  const pairs = mergePairs(cards);
  const sessions = buildSessions(cards);
  const order = buildOrder();
  const metrics = orderMetrics();
  const scenarios = [
    { id: 'no-receipt', input: {} },
    { id: 'all-receipts-no-claim',
      input: { receipts: ALL7(), mergedScripts: ALL_CARDS(),
        localVerified: ALL_CARDS() } },
    { id: 'patch-card-ready', input: { ...FULL(),
      completedSteps: [...PRE_WAVE.slice(0, 7),
        'patch-construction-precondition'],
      mergedScripts: ALL_CARDS(), localVerified: ALL_CARDS() } },
    { id: 'pre-wave-complete-snapshot-first',
      input: { ...FULL(), completedSteps: PRE_WAVE,
        mergedScripts: ALL_CARDS(), localVerified: ALL_CARDS() } },
    { id: 'append-wave1-card-ready', input: READY1() },
    { id: 'no-merged-script',
      input: { ...READY1(), mergedScripts: [] } },
    { id: 'local-unverified',
      input: { ...READY1(), localVerified: [] } },
    { id: 'night-no-new-card', input: { ...READY1(), night: true } },
    { id: 'james-offline-pending',
      input: { ...READY1(), jamesOffline: true } },
    { id: 'append-wave2-card-ready', input: { ...FULL(),
      completedSteps: [...PRE_WAVE, ...waveSteps(1),
        'append-wave2-snapshot'],
      mergedScripts: ALL_CARDS(), localVerified: ALL_CARDS() } },
    { id: 'unknown-script-card',
      input: { ...READY1(), mergedScripts: ['append-wave9-append'] } },
    { id: 'duplicate-script-card', input: { ...READY1(),
      mergedScripts: ['append-wave1-append', 'append-wave1-append'] } },
    { id: 'price-field-in-claim', input: { ...READY1(), price: 100 } },
  ].map(({ id, input }) => {
    const g = cardGate(input);
    return { id, simulatedOnly: true, valid: g.valid,
      readyCards: g.readyCards, pendingJames: g.pendingJames,
      breaches: g.breaches, executable: false, price: null };
  });
  const real = cardGate({});
  return {
    item: 'package-panel-approval-card-merge-plan-precondition',
    verdict: 'approval-card-merge-plan-precondition-awaiting-receipts',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, operator: 'liudi-s6', organ: 'membership+panel',
    ruling: null,
    upstream: { orderVerdict: order.verdict,
      orderValidationOk: validateOrder(order).ok,
      steps: metrics.stepCount, approvalCards: metrics.approvalCards,
      bodyBytes: order.upstream.bodyBytes },
    cards, pairs, sessions, scenarios,
    totals: { cards: cards.length, pairs: pairs.length,
      mergeablePairs: pairs.filter((p) => p.mergeable).length,
      surfaces: [...new Set(cards.map((c) => c.surface))].length,
      sessions: sessions.length,
      maxCardsPerSession: Math.max(...sessions.map((s) => s.cards)),
      multiCardSessions: sessions.filter((s) => s.cards > 1).length,
      rounds: Math.max(...cards.map((c) => c.round)),
      retainedCards: cards.filter((c) => c.retained).length,
      readyCards: real.readyCards.length,
      blockedCards: real.blockedCards.length },
    receiptsOnFile: 0, appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'triple-receipts-commander', ruler: 'commander',
        detail: '补丁1+式样1+逐波5共7封回执未到，真回执在册0' },
      { name: 'merge-plan-finalization', ruler: 'commander',
        detail: '合并三条件/一场一卡12场/12轮串行口径待裁' },
      { name: 'merged-scripts', ruler: 'commander',
        detail: '12场合并脚本逐场写死与登记未做，真登记0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James，不挡追加' },
    ],
    pending_unique_total: null,
  };
}
let cached = null;
export function buildPlan() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}
export function validatePlan(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !==
      'approval-card-merge-plan-precondition-awaiting-receipts') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0) errors.push('receipts_on_file_not_zero');
  if (s.appendedDrafts !== 0 || s.litDrafts !== 0) {
    errors.push('drafts_not_zero');
  }
  const fresh = buildPlan();
  for (const k of ['cards', 'pairs', 'sessions', 'scenarios', 'totals',
    'upstream']) {
    if (JSON.stringify(s[k]) !== JSON.stringify(fresh[k])) {
      errors.push(`${k}_drift_from_disk`);
    }
  }
  if (s.totals?.cards !== 12 || s.totals?.pairs !== 66 ||
      s.totals?.mergeablePairs !== 0 || s.totals?.sessions !== 12 ||
      s.totals?.maxCardsPerSession !== 1 ||
      s.totals?.multiCardSessions !== 0 || s.totals?.rounds !== 12 ||
      s.totals?.readyCards !== 0 || s.totals?.blockedCards !== 12) {
    errors.push('totals_impersonation');
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expect = {
    'no-receipt': [true, 0, 0], 'all-receipts-no-claim': [true, 0, 0],
    'patch-card-ready': [true, 1, 0],
    'pre-wave-complete-snapshot-first': [true, 0, 0],
    'append-wave1-card-ready': [true, 1, 0],
    'no-merged-script': [true, 0, 0],
    'local-unverified': [true, 0, 0],
    'night-no-new-card': [true, 0, 0],
    'james-offline-pending': [true, 0, 1],
    'append-wave2-card-ready': [true, 1, 0],
    'unknown-script-card': [false, 0, 0],
    'duplicate-script-card': [false, 0, 0],
    'price-field-in-claim': [false, 0, 0],
  };
  for (const [id, [valid, ready, pending]] of Object.entries(expect)) {
    const x = scen(id);
    if (!x || x.valid !== valid || x.readyCards.length !== ready ||
        x.pendingJames.length !== pending ||
        x.executable !== false || x.price !== null) {
      errors.push(`scenario:${id}`);
    }
  }
  if (!scen('patch-card-ready')?.readyCards.includes('patch-execution') ||
      !scen('append-wave1-card-ready')?.readyCards
        .includes('append-wave1-append') ||
      !scen('james-offline-pending')?.pendingJames
        .includes('append-wave1-append') ||
      !scen('unknown-script-card')?.breaches
        .includes('unknown_card:append-wave9-append')) {
    errors.push('scenario_detail');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--show-card'].includes(a))) {
    console.error('refused: approval card merge plan precondition only');
    process.exit(2);
  }
  const s = buildPlan();
  const v = validatePlan(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, cards: s.totals.cards, pairs: s.totals.pairs,
    mergeablePairs: s.totals.mergeablePairs,
    sessions: s.totals.sessions, rounds: s.totals.rounds,
    readyCards: s.totals.readyCards, price: null }, null, 1));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-approval-card-merge-plan-precondition-status-' +
      '2026-12-23.json'), JSON.stringify(s, null, 1) + '\n');
    writeFileSync(join(HERE,
      'package-panel-approval-card-merge-plan-precondition-page-' +
      '2026-12-23.md'),
      '# 套餐批准卡合并计划前置包（一页，未发送）\n\n' +
      `- 12卡三执行面，66对可合并 ${s.totals.mergeablePairs} 对` +
      '（全链串行依赖），一场一卡12场12轮\n' +
      '- 真状态：真回执0、ready卡0、已追加0/15、已点亮0/15，' +
      'price=null\n' +
      '- 判定 approval-card-merge-plan-precondition-awaiting-' +
      'receipts，待指挥官裁合并口径；价格升 James。\n');
  }
  process.exit(v.ok ? 0 : 1);
}
