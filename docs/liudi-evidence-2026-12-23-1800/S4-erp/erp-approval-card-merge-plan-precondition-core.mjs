// 接口卡五栏（S4续真缺口，只读本地不追加不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不弹卡、不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP追加施工序STEPS/constructionOrderGate/buildOrder真调用（62步、批准卡提案16张、
//        七波4/4/4/5/7/3/2覆29台、149件补丁、已点亮1/待点亮29）；回执/证据仅SIM-ONLY模拟
// ④输出: 16卡逐卡执行面/裁席/串行轮次+120对跨步合并判定+分场计划（一场一卡16场16轮）
//        +开卡闸cardGate（步ready真调用上游序闸，另须合并脚本登记+本地验过+非夜里；
//        掌舵人不在线ready卡挂pending-james不连环重试；executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown=false、ruling=null；计划齐≠已弹卡≠已施工≠已追加≠已点亮≠
//        已接真账；合并三条件/一场一卡口径待指挥官裁，真账P5/P11升James不入卡批。
// 真缺口: 施工序只给批准卡提案总数16张，未建合并计划面——16卡各落什么执行面、哪几张
//         能合并进同一execute、依赖序逼出至少几场几轮、回执齐了哪张先开、夜里/不在线
//         挂哪张、合并脚本与本地验前置差什么，无一处实算；同名件施工前文件0、开关账
//         「ERP批准卡合并计划」命中0。本包逐卡落面、逐对判合并、按依赖分场分轮，开卡闸
//         真调用上游constructionOrderGate判步ready，不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { STEPS, constructionOrderGate, buildOrder, validateOrder }
  from './erp-append-construction-order-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const BY_ID = new Map(STEPS.map(s => [s.id, s]));

// 执行面提案口径：补丁写29稿html+29status、式样重写29稿html、
// 追加与点亮同落驾驶舱本体面（同面但逐波须回读+截图+点亮回执，
// 且全链串行依赖，任两卡不得合并进同一execute）。
function surfaceOf(step) {
  if (step.id === 'patch-construction') return 'erp-draft-patch-files';
  if (step.id === 'style-construction') return 'erp-draft-style-files';
  return 'cockpit-body';
}
export function buildCards() {
  return STEPS.filter(s => s.card).map((s, i) => ({
    stepId: s.id, wave: s.wave ?? null, surface: surfaceOf(s),
    ruler: 'commander', retained: false, deps: [...s.deps],
    round: i + 1, session: i + 1,
    status: 'blocked-awaiting-receipt', executable: false,
  }));
}
function ancestors(id) {
  const seen = new Set(); const stack = [...BY_ID.get(id).deps];
  while (stack.length) {
    const d = stack.pop();
    if (seen.has(d)) continue;
    seen.add(d); stack.push(...BY_ID.get(d).deps);
  }
  return seen;
}
// 跨步合并判定：同一execute须同执行面+无依赖先后+同裁席（提案口径）。
export function mergePairs(cards = buildCards()) {
  const anc = new Map(cards.map(c => [c.stepId, ancestors(c.stepId)]));
  const pairs = [];
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
    const a = cards[i], b = cards[j], blockers = [];
    if (a.surface !== b.surface) blockers.push('different-surface');
    if (anc.get(a.stepId).has(b.stepId) || anc.get(b.stepId).has(a.stepId))
      blockers.push('dependency-order');
    if (a.ruler !== b.ruler) blockers.push('different-ruler');
    pairs.push({ a: a.stepId, b: b.stepId, mergeable: blockers.length === 0, blockers });
  }
  return pairs;
}
// 分场计划提案：一场一卡共16场、16轮全串行，单场最多1卡、>1卡场0，
// 免开工前>1卡预告等点头；每场须合并脚本登记+本地验过。
export function buildSessions(cards = buildCards()) {
  return cards.map(c => ({ session: c.session, stepId: c.stepId, surface: c.surface,
    ruler: c.ruler, round: c.round, cards: 1, mergedScriptRequired: true,
    localVerifyRequired: true, status: 'planned-only' }));
}
// 开卡闸：步ready真调用上游constructionOrderGate；另须合并脚本登记+
// 本地验过+非夜里；批准卡须掌舵人点，不在线时ready卡挂pending-james
// （不连环重试）。executable恒false，ready只给开卡资格。
export function cardGate(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const ids = new Set(buildCards().map(c => c.stepId));
  const breaches = [];
  for (const [name, list] of [['mergedScripts', input.mergedScripts || []],
      ['localVerified', input.localVerified || []]]) {
    if (!Array.isArray(list)) { breaches.push(`bad_list:${name}`); continue; }
    for (const x of list) {
      if (x && typeof x === 'object') {
        if (['token','secret','password','apiKey','api_key','credential',
            'privateKey','accessKey'].some(k => k in x)) breaches.push('credential_field');
        else breaches.push(`bad_entry:${name}`);
      } else if (!ids.has(x)) breaches.push(`unknown_card:${x}`);
    }
    if (new Set(list).size !== list.length) breaches.push(`duplicate_card:${name}`);
  }
  if (input.executable === true) breaches.push('executable_claim');
  const order = constructionOrderGate(input.order || {});
  if (!order.valid) breaches.push(...order.errors.map(e => `order:${e}`));
  const valid = breaches.length === 0;
  const scripts = new Set(input.mergedScripts || []);
  const local = new Set(input.localVerified || []);
  let readyCards = !valid ? [] : order.readySteps.filter(id => ids.has(id) &&
    scripts.has(id) && local.has(id));
  let pendingJames = [];
  if (input.night === true) readyCards = [];
  else if (input.jamesOnline === false) { pendingJames = readyCards; readyCards = []; }
  return { valid, breaches, readyCards, pendingJames,
    blockedCards: buildCards().length - readyCards.length, executable: false };
}

const simAppend = (scope, extra = {}) => ({ ruler: 'commander', scope,
  decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const APPEND_ALL = () => [simAppend('patch-execution'), simAppend('style-finalization'),
  ...[1,2,3,4,5,6,7].map(w => simAppend('append-wave', { wave: w }))];
const light = w => ({ ruler: 'commander', scope: 'lighting-wave', wave: w,
  decision: 'approve', letterRef: 'SIM-ONLY' });
const fullEv = w => ({ appendReadback: { sectionIdsExactlyOnce: true,
  sectionBalance: true, undisabledButtons: 0 },
  screenshotRef: `SIM-ONLY-shot-wave${w}`, rollbackSnapshotRef: `SIM-ONLY-snapshot-wave${w}` });
const RECEIPTS9 = ['receipt-patch-execution', 'receipt-style-finalization',
  ...[1,2,3,4,5,6,7].map(w => `receipt-append-wave${w}`)];
const PRE = ['receipt-patch-execution', 'receipt-style-finalization', 'patch-construction',
  'patch-readback', 'style-construction', 'style-readback'];
const waveSteps = w => STEPS.filter(s => s.wave === w).map(s => s.id);
const ALL_CARDS = buildCards().map(c => c.stepId);
const fullOrder = completed => ({ completed, appendReceipts: APPEND_ALL(),
  lightingReceipts: [1,2,3,4,5,6,7].map(light),
  evidence: Object.fromEntries([1,2,3,4,5,6,7].map(w => [w, fullEv(w)])) });

let cached = null;
export async function buildPlan() {
  if (cached) return structuredClone(cached);
  const built = await buildFresh(); cached = built; return structuredClone(built);
}
async function buildFresh() {
  const order = await buildOrder();
  const orderValidation = await validateOrder(order);
  const cards = buildCards(), pairs = mergePairs(cards), sessions = buildSessions(cards);
  const preDone = [...RECEIPTS9, ...PRE.slice(2)];
  const scenarios = [
    { id: 'no-receipt', input: { order: {}, mergedScripts: ALL_CARDS, localVerified: ALL_CARDS } },
    { id: 'nine-receipts-no-script', input: { order: { completed: RECEIPTS9,
      appendReceipts: APPEND_ALL() } } },
    { id: 'nine-receipts-patch-ready', input: { order: { completed: RECEIPTS9,
      appendReceipts: APPEND_ALL() }, mergedScripts: ['patch-construction'],
      localVerified: ['patch-construction'] } },
    { id: 'preconditions-snapshot-not-card', input: { order: { completed: preDone,
      appendReceipts: APPEND_ALL() }, mergedScripts: ALL_CARDS, localVerified: ALL_CARDS } },
    { id: 'append-wave1-ready', input: { order: { completed: [...preDone, 'snapshot-wave1'],
      appendReceipts: APPEND_ALL() }, mergedScripts: ALL_CARDS, localVerified: ALL_CARDS } },
    { id: 'append-wave1-no-local-verify', input: { order: { completed: [...preDone, 'snapshot-wave1'],
      appendReceipts: APPEND_ALL() }, mergedScripts: ALL_CARDS, localVerified: [] } },
    { id: 'night-no-card', input: { order: { completed: RECEIPTS9,
      appendReceipts: APPEND_ALL() }, mergedScripts: ALL_CARDS,
      localVerified: ALL_CARDS, night: true } },
    { id: 'james-offline-pending', input: { order: { completed: RECEIPTS9,
      appendReceipts: APPEND_ALL() }, mergedScripts: ALL_CARDS,
      localVerified: ALL_CARDS, jamesOnline: false } },
    { id: 'wave1-full-append-wave2-ready', input: { order: fullOrder([...PRE,
      ...[2,3,4,5,6,7].map(w => `receipt-append-wave${w}`), ...waveSteps(1), 'snapshot-wave2']),
      mergedScripts: ALL_CARDS, localVerified: ALL_CARDS } },
    { id: 'unknown-card', input: { mergedScripts: ['append-wave9'] } },
    { id: 'duplicate-card', input: { mergedScripts: ['patch-construction', 'patch-construction'] } },
    { id: 'credential-field', input: { mergedScripts: [{ token: 'x' }] } },
    { id: 'executable-claim', input: { executable: true } },
  ].map(({ id, input }) => {
    const g = cardGate(input);
    return { id, simulatedOnly: true, valid: g.valid, breaches: g.breaches,
      readyCards: g.readyCards, pendingJames: g.pendingJames, executable: false };
  });
  return {
    item: 'erp-approval-card-merge-plan-precondition', organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'approval-card-merge-plan-precondition-awaiting-receipts',
    upstream: { judgement: order.judgement, valid: orderValidation.valid,
      bodyBytes: order.upstream.bodyBytes, patchCount: order.upstream.patchCount,
      waveSizes: order.upstream.waveSizes, stepCount: order.stepCount,
      cardCount: order.cardCount },
    cards, pairs, sessions, scenarios,
    totals: { cards: cards.length, surfaces: new Set(cards.map(c => c.surface)).size,
      pairs: pairs.length, mergeablePairs: pairs.filter(p => p.mergeable).length,
      sessions: sessions.length, rounds: Math.max(...cards.map(c => c.round)),
      maxCardsPerSession: Math.max(...sessions.map(s => s.cards)),
      retainedCards: cards.filter(c => c.retained).length },
    receiptsOnFile: 0, readyCards: 0, blockedCards: cards.length,
    appendedDesks: 0, totalDesks: 29, lit: order.lit, pendingLit: order.pendingLit,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false, cardShown: false,
    ruling: null, pending_unique_total: null,
  };
}

export async function validatePlan(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'approval-card-merge-plan-precondition-awaiting-receipts', 'bad-judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  bad(s.totals?.cards === 16 && s.totals?.surfaces === 3 && s.totals?.pairs === 120 &&
      s.totals?.mergeablePairs === 0 && s.totals?.sessions === 16 &&
      s.totals?.rounds === 16 && s.totals?.maxCardsPerSession === 1 &&
      s.totals?.retainedCards === 0, 'totals');
  bad(s.pairs?.every(p => p.blockers.includes('dependency-order')), 'pairs-dependency');
  bad(s.receiptsOnFile === 0 && s.readyCards === 0 && s.blockedCards === 16 &&
      s.appendedDesks === 0 && s.totalDesks === 29 && s.lit === 1 && s.pendingLit === 29, 'true-state');
  bad(s.upstream?.valid === true && s.upstream?.bodyBytes === 7522363 &&
      s.upstream?.patchCount === 149 && s.upstream?.stepCount === 62 &&
      s.upstream?.cardCount === 16, 'upstream');
  bad(JSON.stringify(s.upstream?.waveSizes) === JSON.stringify([4,4,4,5,7,3,2]), 'wave-sizes');
  const scen = id => (s.scenarios || []).find(x => x.id === id);
  const readyIs = (id, arr) => scen(id)?.valid &&
    JSON.stringify(scen(id)?.readyCards) === JSON.stringify(arr);
  bad(readyIs('no-receipt', []), 'scen-none');
  bad(readyIs('nine-receipts-no-script', []), 'scen-no-script');
  bad(readyIs('nine-receipts-patch-ready', ['patch-construction']), 'scen-patch');
  bad(readyIs('preconditions-snapshot-not-card', []), 'scen-snapshot');
  bad(readyIs('append-wave1-ready', ['append-construction-wave1']), 'scen-append1');
  bad(readyIs('append-wave1-no-local-verify', []), 'scen-no-local');
  bad(readyIs('night-no-card', []), 'scen-night');
  bad(readyIs('james-offline-pending', []) &&
      JSON.stringify(scen('james-offline-pending')?.pendingJames) ===
      JSON.stringify(['patch-construction']), 'scen-offline');
  bad(readyIs('wave1-full-append-wave2-ready', ['append-construction-wave2']), 'scen-wave2');
  for (const id of ['unknown-card', 'duplicate-card', 'credential-field', 'executable-claim'])
    bad(scen(id)?.valid === false && scen(id)?.readyCards.length === 0, `scen-invalid:${id}`);
  bad((s.scenarios || []).every(x => x.executable === false), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.deployed === false && s.executed === false &&
      s.accepted === false && s.cardShown === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = await buildPlan();
  bad(JSON.stringify(s.cards) === JSON.stringify(fresh.cards), 'cards-drift');
  bad(JSON.stringify(s.pairs) === JSON.stringify(fresh.pairs), 'pairs-drift');
  bad(JSON.stringify(s.scenarios) === JSON.stringify(fresh.scenarios), 'scenarios-drift');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--show-card','--append','--apply','--deploy','--light',
      '--connect-ledger'].includes(a))) {
    console.error('refused: approval card merge plan precondition only, no card shown');
    process.exit(2);
  }
  const s = await buildPlan(); const v = await validatePlan(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-approval-card-merge-plan-precondition-status-2026-12-23.json', dir),
      JSON.stringify({ ...s, valid: v.valid, errs: v.errs }, null, 2) + '\n');
    writeFileSync(new URL('erp-approval-card-merge-plan-precondition-page-2026-12-23.md', dir),
`# ERP批准卡合并计划前置（未发送，待指挥官验收）\n\n判定 ${s.judgement}：真回执0、ready卡0、blocked卡${s.blockedCards}、已追加0/29台，已点亮1/待点亮29不变，本体${s.upstream.bodyBytes}B未动。\n\n16卡三执行面（补丁稿文件面1+式样稿文件面1+驾驶舱本体面14），裁席全指挥官，保留域卡0（真账P5/P11单独升James不挡追加）；跨步合并判定0/${s.totals.pairs}对可合并（120对全挡dependency-order全链串行）；分场计划提案一场一卡${s.totals.sessions}场${s.totals.rounds}轮全串行，单场最多1卡。\n\n模拟${s.scenarios.length}景（SIM-ONLY非真信）：无回执/无合并脚本/未本地验/夜里ready0，九回执+双登记ready补丁卡1，前置全齐ready0（先波1快照非卡步），波1快照齐ready追加波1卡1，掌舵人不在线ready0+pending-james1，波1全程+波2快照ready追加波2卡1，未知卡/重复卡/凭证键/可执行宣称整组invalid。\n\n边界：计划齐≠已弹卡≠已施工≠已追加≠已点亮≠已接真账；appendReady=false、accepted=false、ruling=null。\n`);
  }
  console.log(JSON.stringify({ judgement: s.judgement, totals: s.totals,
    readyCards: s.readyCards, blockedCards: s.blockedCards,
    scenarios: s.scenarios.map(x => [x.id, x.valid, x.readyCards, x.pendingJames]),
    valid: v.valid, errs: v.errs }, null, 2));
  process.exit(v.valid ? 0 : 1);
}
