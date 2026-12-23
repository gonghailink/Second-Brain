// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 派发施工序(23步/批准卡步5)真调用orderGate聚合；只读本地，不派发不立单不销账不弹卡不首抓不入湖不供数不收费不部署不发信
// ③输出: 采集批准卡合并计划前置包——5卡逐卡落执行面+逐对合并判定+分场分轮+开卡闸(回执步ready/合并脚本/本地验/夜里/离线)
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真回执0、ready卡0、完整三锁0/17、登记0/83如实标，计划齐≠已弹卡≠已派发≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ORDER from './sansuo-dispatch-construction-order-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);

// 5卡执行面（提案待裁）：A波四卡逐段异面串行(回读不过不进下段)，B/C下游卡等口径/三路裁后
export const CARDS = [
  { step: 'reg-construction-readback-a', surface: 'registration-write', round: 1, why: 'A波登记施工+回读合并一次execute' },
  { step: 'dispatch-capture-a', surface: 'capture-sample-isolation', round: 2, why: 'A波首抓+样本隔离施工，登记回读过才开' },
  { step: 'dispatch-lake-a', surface: 'lake-write', round: 3, why: 'A波入湖+湖面施工，样本判定过才开' },
  { step: 'dispatch-supply-a', surface: 'supply-switch-ticket', round: 4, why: 'A波供数+开关票据施工，涉钱面另升James不混卡' },
  { step: 'dispatch-bc-downstream', surface: 'bc-downstream-segments', round: 5, why: 'B/C下游逐段施工，等B口径/C三路裁后，涉钱面升James' },
];
const stepById = Object.fromEntries(ORDER.STEPS.map(s => [s.id, s]));
// 依赖祖先集：判两卡是否有依赖先后
function ancestors(id, seen = new Set()) { for (const d of stepById[id]?.deps ?? []) if (!seen.has(d)) { seen.add(d); ancestors(d, seen); } return seen; }

// 合并判定（提案口径）：同一execute须同面+无依赖先后+同裁席
export function mergePairs() {
  const pairs = [];
  for (let i = 0; i < CARDS.length; i++) for (let j = i + 1; j < CARDS.length; j++) {
    const a = CARDS[i], b = CARDS[j], blockers = [];
    if (a.surface !== b.surface) blockers.push('different-surface');
    if (ancestors(b.step).has(a.step) || ancestors(a.step).has(b.step)) blockers.push('dependency-order');
    if (stepById[a.step].seat !== stepById[b.step].seat) blockers.push('different-ruler');
    pairs.push({ a: a.step, b: b.step, mergeable: blockers.length === 0, blockers });
  }
  return pairs;
}

// 开卡闸（纯函数，提案语义待裁）：步ready(真调用orderGate)+合并脚本登记+本地验过+非夜里；离线挂pending不连环重试
export function cardGate({ completed = [], scripts = [], localVerified = false, night = false, jamesOffline = false } = {}) {
  const og = ORDER.orderGate(completed);
  if (!og.valid) return { valid: false, errs: og.errs, readyCards: [], pendingJames: [], executable: false };
  const unknown = scripts.filter(s => !CARDS.some(c => c.step === s));
  if (unknown.length) return { valid: false, errs: unknown.map(s => `unknown-card-script:${s}`), readyCards: [], pendingJames: [], executable: false };
  const readySteps = new Set(og.readyNext);
  const readyCards = [], pendingJames = [], blocked = [];
  for (const c of CARDS) {
    if (!readySteps.has(c.step)) { blocked.push({ step: c.step, why: 'step-not-ready' }); continue; }
    if (!scripts.includes(c.step)) { blocked.push({ step: c.step, why: 'no-merged-script' }); continue; }
    if (!localVerified) { blocked.push({ step: c.step, why: 'local-not-verified' }); continue; }
    if (night) { blocked.push({ step: c.step, why: 'night-no-new-card' }); continue; }
    if (jamesOffline) { pendingJames.push(c.step); continue; }
    readyCards.push(c.step);
  }
  return { valid: true, errs: [], readyCards, pendingJames, blocked, executable: false };
}

let _cache = null;
export function buildPackage() {
  if (_cache) return structuredClone(_cache);
  const order = ORDER.buildPackage();
  const pairs = mergePairs();
  const aChainPre = ['establish-a-acceptance-close', 'dispatch-reg-batch1', 'dispatch-reg-batch2', 'dispatch-reg-batch3', 'dispatch-reg-batch4'];
  const allScripts = CARDS.map(c => c.step);
  const scenes = {
    noReceipt: cardGate({ scripts: allScripts, localVerified: true }),
    regReady: cardGate({ completed: aChainPre, scripts: allScripts, localVerified: true }),
    noScript: cardGate({ completed: aChainPre, scripts: [], localVerified: true }),
    localUnverified: cardGate({ completed: aChainPre, scripts: allScripts, localVerified: false }),
    night: cardGate({ completed: aChainPre, scripts: allScripts, localVerified: true, night: true }),
    offline: cardGate({ completed: aChainPre, scripts: allScripts, localVerified: true, jamesOffline: true }),
    captureReady: cardGate({ completed: [...aChainPre, 'reg-construction-readback-a'], scripts: allScripts, localVerified: true }),
    unknownScript: cardGate({ completed: aChainPre, scripts: ['dispatch-reg-batch99'], localVerified: true }),
  };
  const p = {
    title: '采集批准卡合并计划前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    cards: CARDS.map(c => ({ ...c, seat: stepById[c.step].seat, sheets: stepById[c.step].sheets, session: c.round, cardsInSession: 1, executable: false })),
    cardsTotal: CARDS.length, surfaces: [...new Set(CARDS.map(c => c.surface))].length,
    pairsTotal: pairs.length, mergeablePairs: pairs.filter(x => x.mergeable).length, pairs,
    sessions: CARDS.length, rounds: Math.max(...CARDS.map(c => c.round)), maxCardsPerSession: 1, multiCardSessions: 0,
    upstream: { orderVerdict: order.verdict, orderValid: ORDER.validate(order).length === 0, cardSteps: order.cardSteps, stepsTotal: order.stepsTotal },
    sceneSummary: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, { valid: v.valid, errs: v.errs, readyCards: v.readyCards, pendingJames: v.pendingJames }])),
    trueReceiptsOnFile: 0, readyCards: 0, blockedCards: CARDS.length,
    verdict: 'approval-card-merge-plan-awaiting-ruling',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, closed: false, cardShown: false,
    ruling: null,
    nextStep: '待指挥官裁：合并三条件(同面+无依赖+同裁席)、一场一卡5场5轮口径、5场合并脚本逐场写死序与开卡预告句式；C波三路与涉钱/商用/售卖面升James，裁前不弹卡不派发不销账不收费',
  };
  p.fingerprint = hash(JSON.stringify({ cards: CARDS, pairs: pairs.map(x => [x.a, x.b, x.blockers]) }));
  _cache = structuredClone(p);
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.cardsTotal !== 5 || p.pairsTotal !== 10 || p.mergeablePairs !== 0) errs.push('merge-count-drift');
  if (!p.upstream?.orderValid || JSON.stringify(p.upstream?.cardSteps) !== JSON.stringify(CARDS.map(c => c.step))) errs.push('upstream-drift');
  if (p.cards?.some(c => c.executable)) errs.push('card-state-drift');
  const sc = p.sceneSummary ?? {};
  if (sc.noReceipt?.readyCards?.length !== 0) errs.push('scene-noReceipt');
  if (JSON.stringify(sc.regReady?.readyCards) !== JSON.stringify(['reg-construction-readback-a'])) errs.push('scene-regReady');
  for (const k of ['noScript', 'localUnverified', 'night']) if (sc[k]?.readyCards?.length !== 0) errs.push(`scene-${k}`);
  if (sc.offline?.readyCards?.length !== 0 || sc.offline?.pendingJames?.length !== 1) errs.push('scene-offline');
  if (JSON.stringify(sc.captureReady?.readyCards) !== JSON.stringify(['dispatch-capture-a'])) errs.push('scene-captureReady');
  if (sc.unknownScript?.valid) errs.push('scene-unknownScript');
  if (p.trueReceiptsOnFile !== 0 || p.readyCards !== 0 || p.blockedCards !== 5) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.charging !== false || p.price !== null) errs.push('true-numbers-drift');
  if (p.registered || p.executed || p.dispatched || p.accepted || p.closed || p.cardShown) errs.push('boundary-drift');
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集批准卡合并计划前置包（2026-12-23，未发送）\n\n- 5卡5面，一场一卡共5场5轮，跨步可合并 ${p.mergeablePairs}/${p.pairsTotal} 对\n- 真回执0、ready卡0、blocked卡${p.blockedCards}；完整三锁0/17、登记0/83、price=null\n- 判定 ${p.verdict}；计划齐≠已弹卡≠已派发≠已销账\n- ${p.nextStep}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--show-card') || process.argv.includes('--dispatch')) { console.error('拒绝：只读前置包不弹卡不派发'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-approval-card-merge-plan-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-approval-card-merge-plan-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, cards: p.cardsTotal, mergeable: `${p.mergeablePairs}/${p.pairsTotal}`, sessions: p.sessions, rounds: p.rounds, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
