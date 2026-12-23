// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 开卡前置三层(批准卡合并计划/合并脚本登记/开卡预告句式登记)真调用buildPackage/validate/combinedGate聚合；只读本地，不弹卡不预告不派发不立单不销账不首抓不入湖不供数不收费不部署不发信
// ③输出: 采集开卡前置总对账包——三层五件套齐否+逐卡跨层对版(面/场/卡数/裁席/指纹链)+必需回执台账(逐场三封)+总闸景(单层登记不误判ready)
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James不混卡，charging恒false price=null
// ⑤验收: verify全过+证据回读；真回执0、真登记0、ready卡0、完整三锁0/17、登记0/83如实标，总对账齐≠已弹卡≠已派发≠已销账
import { createHash } from 'node:crypto';
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as PLAN from './sansuo-approval-card-merge-plan-precondition-core.mjs';
import * as SCRIPT from './sansuo-merged-script-registry-precondition-core.mjs';
import * as ANN from './sansuo-card-announce-phrasing-registry-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');

const LAYERS = [
  { id: 'merge-plan', core: 'sansuo-approval-card-merge-plan-precondition-core.mjs', verify: 'verify-sansuo-approval-card-merge-plan-precondition.mjs', status: 'sansuo-approval-card-merge-plan-precondition-status-2026-12-23.json', page: 'sansuo-approval-card-merge-plan-precondition-page-2026-12-23.md', evidence: 'sansuo-approval-card-merge-plan-precondition-evidence-2026-12-23.md' },
  { id: 'script-registry', core: 'sansuo-merged-script-registry-precondition-core.mjs', verify: 'verify-sansuo-merged-script-registry-precondition.mjs', status: 'sansuo-merged-script-registry-precondition-status-2026-12-23.json', page: 'sansuo-merged-script-registry-precondition-page-2026-12-23.md', evidence: 'sansuo-merged-script-registry-precondition-evidence-2026-12-23.md' },
  { id: 'announce-registry', core: 'sansuo-card-announce-phrasing-registry-precondition-core.mjs', verify: 'verify-sansuo-card-announce-phrasing-registry-precondition.mjs', status: 'sansuo-card-announce-phrasing-registry-precondition-status-2026-12-23.json', page: 'sansuo-card-announce-phrasing-registry-precondition-page-2026-12-23.md', evidence: 'sansuo-card-announce-phrasing-registry-precondition-evidence-2026-12-23.md' },
];
export function layerRows() {
  return LAYERS.map(l => {
    const files = ['core', 'verify', 'status', 'page', 'evidence'].map(k => {
      const path = join(HERE, l[k]);
      return { kind: k, file: l[k], exists: existsSync(path), bytes: existsSync(path) ? statSync(path).size : 0 };
    });
    return { id: l.id, files, present: files.filter(f => f.exists).length, bytes: files.reduce((a, f) => a + f.bytes, 0) };
  });
}

// 逐卡跨层对版：同一张卡在三层里的面/场次/卡数/裁席/指纹链是否一致
export function cardRows() {
  return PLAN.CARDS.map(c => {
    const spec = SCRIPT.SPECS[c.step], ann = ANN.ANNOUNCES[c.step];
    const checks = {
      surfaceMatch: spec.surface === c.surface && ann.surface === c.surface,
      sessionMatch: spec.session === c.round && ann.session === c.round,
      cardsOneEach: spec.cards === 1 && ann.cards === 1,
      rulerCommander: spec.rulerSeat === 'commander' && ann.rulerSeat === 'commander',
      retainedFalse: spec.retained === false && ann.retained === false,
      specErrsZero: SCRIPT.validateSpec(spec).length === 0,
      announceErrsZero: ANN.validateAnnounce(ann).length === 0,
      announcePinsSpec: ann.specHash === spec.specHash,
    };
    return { step: c.step, surface: c.surface, session: c.round, cards: 1, rulerSeat: 'commander', retained: false,
      specHash: spec.specHash, announceHash: ann.announceHash, checks,
      checksPassed: Object.values(checks).filter(Boolean).length, checksTotal: Object.keys(checks).length,
      match: Object.values(checks).every(Boolean) };
  });
}

// 必需回执台账（提案待裁）：逐场三封=合并计划裁定+脚本登记+句式登记，裁席全指挥官；涉钱面升James单独不计入
export function receiptLedger() {
  const rows = [];
  for (const c of PLAN.CARDS) for (const kind of ['merge-plan-ruling', 'script-registration', 'announce-registration'])
    rows.push({ step: c.step, session: c.round, kind, rulerSeat: 'commander', onFile: false });
  return rows;
}

// 总闸：真调用句式层combinedGate（内含cardGate+双登记），不复制判定
export function totalGate(opts = {}) { return ANN.combinedGate(opts); }

let _cache = null;
export function buildPackage() {
  if (_cache) return structuredClone(_cache);
  const plan = PLAN.buildPackage(), script = SCRIPT.buildPackage(), ann = ANN.buildPackage();
  const layers = layerRows(), cards = cardRows(), ledger = receiptLedger();
  const allSteps = PLAN.CARDS.map(c => c.step);
  const aChainPre = ['establish-a-acceptance-close', 'dispatch-reg-batch1', 'dispatch-reg-batch2', 'dispatch-reg-batch3', 'dispatch-reg-batch4'];
  const annEv = ids => ids.map((id, i) => ({ step: id, announceHash: ANN.ANNOUNCES[id].announceHash, letterRef: `SIM-ONLY-A${i}-${id}`, registrar: 'liudi-s3' }));
  const scrEv = ids => ids.map((id, i) => ({ step: id, specHash: SCRIPT.SPECS[id].specHash, letterRef: `SIM-ONLY-S${i}-${id}`, registrar: 'liudi-s3' }));
  const scene = (completed, aIds, sIds, opts = {}) => {
    const g = totalGate({ completed, announceEvents: annEv(aIds), scriptEvents: scrEv(sIds), ...opts });
    return { valid: g.valid, readyCards: g.readyCards, pendingJames: g.pendingJames, invalid: g.invalid, executable: g.executable };
  };
  const scenes = {
    noRegistration: scene(aChainPre, [], []),
    scriptOnly: scene(aChainPre, [], allSteps),
    announceOnly: scene(aChainPre, allSteps, []),
    bothAtRegStage: scene(aChainPre, allSteps, allSteps),
    bothAtCaptureStage: scene([...aChainPre, allSteps[0]], allSteps, allSteps),
    bothNoReceipt: scene([], allSteps, allSteps),
    bothLocalUnverified: scene(aChainPre, allSteps, allSteps, { localVerified: false }),
    bothNight: scene(aChainPre, allSteps, allSteps, { night: true }),
    bothOffline: scene(aChainPre, allSteps, allSteps, { jamesOffline: true }),
    regBothOnly: scene(aChainPre, [allSteps[0]], [allSteps[0]]),
    unknownStep: (() => { const g = totalGate({ completed: aChainPre, announceEvents: [{ step: 'nope', announceHash: 'x', letterRef: 'SIM-ONLY', registrar: 'liudi-s3' }], scriptEvents: scrEv(allSteps) }); return { valid: g.valid, readyCards: g.readyCards, invalid: g.invalid }; })(),
  };
  const p = {
    title: '采集开卡前置总对账包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    layers, layersComplete: layers.filter(l => l.present === 5).length, layersTotal: layers.length,
    layerBytesTotal: layers.reduce((a, l) => a + l.bytes, 0),
    upstream: {
      planVerdict: plan.verdict, planValid: PLAN.validate(plan).length === 0,
      scriptVerdict: script.verdict, scriptValid: SCRIPT.validate(script).length === 0,
      announceVerdict: ann.verdict, announceValid: ANN.validate(ann).length === 0,
      mergeablePairs: plan.mergeablePairs, pairsTotal: plan.pairsTotal,
    },
    cards, cardsTotal: cards.length, cardsMatched: cards.filter(c => c.match).length,
    checksPassed: cards.reduce((a, c) => a + c.checksPassed, 0), checksTotal: cards.reduce((a, c) => a + c.checksTotal, 0),
    surfaces: new Set(cards.map(c => c.surface)).size, retainedCards: cards.filter(c => c.retained).length,
    specHashesUnique: new Set(cards.map(c => c.specHash)).size,
    announceHashesUnique: new Set(cards.map(c => c.announceHash)).size,
    sessions: cards.length, rounds: Math.max(...cards.map(c => c.session)), maxCardsPerSession: 1, multiCardSessions: 0,
    ledger, requiredReceipts: ledger.length,
    requiredByRuler: { commander: ledger.filter(r => r.rulerSeat === 'commander').length, james: ledger.filter(r => r.rulerSeat === 'james').length },
    receiptsOnFile: ledger.filter(r => r.onFile).length,
    scenes,
    trueReceiptsOnFile: 0, registeredOnFile: 0, readyCards: 0, blockedCards: cards.length,
    verdict: 'card-precondition-total-reconciliation-awaiting-receipts',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false,
    accepted: false, closed: false, cardShown: false, announced: false, scriptWritten: false,
    ruling: null,
    nextStep: '待指挥官裁：三层总对账口径与登记落点、逐场三封回执台账(合计15封全指挥官席)定版、开卡施工序；C波三路与涉钱/商用/售卖面升James不混卡，裁前不弹卡不派发不销账不收费',
  };
  p.fingerprint = sha(JSON.stringify({ cards: cards.map(c => [c.step, c.specHash, c.announceHash]), ledger: ledger.map(r => [r.step, r.kind]) })).slice(0, 12);
  _cache = structuredClone(p);
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.layersComplete !== 3 || p.layersTotal !== 3 || p.layers?.some(l => l.present !== 5)) errs.push('layer-drift');
  if (!p.upstream?.planValid || !p.upstream?.scriptValid || !p.upstream?.announceValid) errs.push('upstream-drift');
  if (p.upstream?.mergeablePairs !== 0 || p.upstream?.pairsTotal !== 10) errs.push('merge-drift');
  if (p.cardsTotal !== 5 || p.cardsMatched !== 5 || p.checksPassed !== p.checksTotal || p.checksTotal !== 40) errs.push('card-match-drift');
  if (p.surfaces !== 5 || p.retainedCards !== 0 || p.specHashesUnique !== 5 || p.announceHashesUnique !== 5) errs.push('card-attr-drift');
  if (p.sessions !== 5 || p.rounds !== 5 || p.maxCardsPerSession !== 1 || p.multiCardSessions !== 0) errs.push('session-drift');
  if (p.requiredReceipts !== 15 || p.requiredByRuler?.commander !== 15 || p.requiredByRuler?.james !== 0 || p.receiptsOnFile !== 0) errs.push('ledger-drift');
  const sc = p.scenes ?? {};
  for (const k of ['noRegistration', 'scriptOnly', 'announceOnly', 'bothNoReceipt', 'bothLocalUnverified', 'bothNight'])
    if (sc[k]?.readyCards?.length !== 0) errs.push(`scene-${k}`);
  if (JSON.stringify(sc.bothAtRegStage?.readyCards) !== JSON.stringify(['reg-construction-readback-a'])) errs.push('scene-bothAtRegStage');
  if (JSON.stringify(sc.bothAtCaptureStage?.readyCards) !== JSON.stringify(['dispatch-capture-a'])) errs.push('scene-bothAtCaptureStage');
  if (JSON.stringify(sc.regBothOnly?.readyCards) !== JSON.stringify(['reg-construction-readback-a'])) errs.push('scene-regBothOnly');
  if (sc.bothOffline?.readyCards?.length !== 0 || sc.bothOffline?.pendingJames?.length !== 1) errs.push('scene-bothOffline');
  if (sc.unknownStep?.invalid !== 1) errs.push('scene-unknownStep');
  if (Object.values(sc).some(s => s.executable)) errs.push('scene-executable');
  if (p.trueReceiptsOnFile !== 0 || p.registeredOnFile !== 0 || p.readyCards !== 0 || p.blockedCards !== 5) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.charging !== false || p.price !== null) errs.push('true-numbers-drift');
  if (p.registered || p.executed || p.dispatched || p.accepted || p.closed || p.cardShown || p.announced) errs.push('boundary-drift');
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集开卡前置总对账包（2026-12-23，未发送）\n\n- 三层五件套 ${p.layersComplete}/${p.layersTotal} 齐、逐卡跨层对版 ${p.cardsMatched}/${p.cardsTotal}（检 ${p.checksPassed}/${p.checksTotal}）、5卡5面一场一卡5场5轮、跨步可合并 0/10 对\n- 必需回执 ${p.requiredReceipts} 封（逐场三封、全指挥官席）在册 ${p.receiptsOnFile}；真回执0、真登记0、ready卡0、blocked卡${p.blockedCards}；完整三锁0/17、登记0/83、price=null\n- 判定 ${p.verdict}；总对账齐≠已弹卡≠已派发≠已销账，单层登记不算ready\n- ${p.nextStep}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--show-card', '--dispatch', '--register', '--announce', '--execute', '--close'].includes(x))) { console.error('拒绝：只读前置包不弹卡不预告不登记不销账'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-card-precondition-total-reconciliation-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-card-precondition-total-reconciliation-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, layers: `${p.layersComplete}/${p.layersTotal}`, cardsMatched: `${p.cardsMatched}/${p.cardsTotal}`, checks: `${p.checksPassed}/${p.checksTotal}`, requiredReceipts: p.requiredReceipts, receiptsOnFile: p.receiptsOnFile, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
