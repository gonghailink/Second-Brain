// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 首抓闸前置总包CATS/evaluateGate + 入湖闸派单A波6单gateOf/unlockOf/judgeLake + 入湖回执台createDesk/registerReceipt/judgeDesk 真调用；只读本地，不首抓不入湖不登记不注册不付费不询价不部署不调API不发信
// ③输出: 采集样本入湖闸前置包——17类七段链(登记回执→登记回读→首抓回执→样本回读→入湖闸单→入湖回执→入湖回读)逐类实算+A波6单有L单/B-C波11类无L单unknown-lake-sheet分账+模拟景(样本全过≠已入湖/批入湖不跳样本判定/入湖回读全过只到供数闸)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；涉钱/商用面升James，登记席≠裁席
// ⑤验收: verify全过+证据回读；真回执0、入湖就绪0/17、完整三锁0/17、登记0/83、captureAllowed=false、inLake=false如实标，入湖闸齐≠已入湖≠已供数
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as FCG from './sansuo-first-capture-gate-precondition-total-core.mjs';
import * as LAKE from './sansuo-lake-gate-dispatch-core.mjs';
import * as DESK from './sansuo-lake-gate-receipt-desk-core.mjs';
import { SHEETS as CAP } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
const CRED_KEY = /token|secret|password|credential|api[_-]?key|private[_-]?key/i;
const hasCred = o => o && typeof o === 'object' && Object.keys(o).some(k => CRED_KEY.test(k));

export const CATS = FCG.CATS.map(c => ({ ...c, lakeSheet: LAKE.SHEETS.find(s => s.cat === c.cat)?.sheetId ?? null }));
const lakeReceipt = (sheetId, over = {}) => {
  const sheet = LAKE.SHEETS.find(s => s.sheetId === sheetId);
  return { sheetId, ruler: 'commander', decision: 'approve', conditions: [], ruledAt: '2026-12-23T15:00:00+08:00', letterRef: `SIM-${sheetId}`,
    itemDecisions: Object.fromEntries((sheet?.items ?? []).map(i => [i.id, { choice: 'approve-proposal' }])), ...over };
};
const sampleAllPass = cat => {
  const c = CAP.find(s => s.cat === cat); if (!c) return {};
  return Object.fromEntries(c.readback.map(x => [x.id, 'pass']));
};
const lakeAllPass = cat => {
  const s = LAKE.SHEETS.find(x => x.cat === cat); if (!s) return {};
  return Object.fromEntries(s.readback.map(x => [x.id, 'pass']));
};
const withFail = (obj, fatal) => { const k = Object.keys(obj).find(id => id.endsWith(fatal ? '-1' : '-4')); return { ...obj, [k]: 'fail' }; };

// 七段链后三段闸（纯函数，提案语义待裁）：不真入湖，只判每类卡在哪一段
export function evaluateLake({ sampleByCat = {}, lakeReceipts = [], lakeReadbackByCat = {}, registrar = 'liudi-s3' } = {}) {
  const errs = [];
  if (registrar === 'commander' || registrar === 'james') errs.push(`registrar-is-ruler:${registrar}`);
  const seenSheet = new Set(), seenRef = new Set();
  for (const r of lakeReceipts) {
    if (hasCred(r)) errs.push(`credential-key:${r.sheetId}`);
    if (!LAKE.SHEETS.some(s => s.sheetId === r.sheetId)) errs.push(`unknown-lake-sheet:${r.sheetId}`);
    if (seenSheet.has(r.sheetId)) errs.push(`duplicate-lake-receipt:${r.sheetId}`); seenSheet.add(r.sheetId);
    if (r.letterRef && seenRef.has(r.letterRef)) errs.push(`shared-letterRef:${r.letterRef}`); if (r.letterRef) seenRef.add(r.letterRef);
  }
  const perCat = CATS.map(({ cat, wave, captureSheet, lakeSheet }) => {
    if (!lakeSheet) return { cat, wave, captureSheet, lakeSheet: null, state: 'unknown-lake-sheet', executable: false, inLake: false };
    const gate = LAKE.gateOf(lakeSheet, sampleByCat[cat] ?? {});
    if (gate.state !== 'ready-for-lake-ruling')
      return { cat, wave, captureSheet, lakeSheet, state: gate.state, sampleState: gate.sampleState, executable: false, inLake: false };
    const rec = lakeReceipts.find(r => r.sheetId === lakeSheet);
    if (!rec) return { cat, wave, captureSheet, lakeSheet, state: 'ready-for-lake-ruling', executable: false, inLake: false };
    const unlock = LAKE.unlockOf(rec, sampleByCat[cat] ?? {});
    if (unlock.state !== 'ready-for-approval-channel')
      return { cat, wave, captureSheet, lakeSheet, state: unlock.state, sampleState: unlock.sampleState ?? null, executable: false, inLake: false };
    const judge = LAKE.judgeLake(lakeSheet, lakeReadbackByCat[cat] ?? {});
    return { cat, wave, captureSheet, lakeSheet, state: unlock.state, lakeJudgeState: judge.state, executable: false, inLake: false };
  });
  const count = st => perCat.filter(c => c.state === st).length;
  const judgeCount = st => perCat.filter(c => c.lakeJudgeState === st).length;
  return { valid: errs.length === 0, errs, perCat,
    blockedSampleJudgment: count('blocked-sample-judgment'),
    unknownLakeSheet: count('unknown-lake-sheet'),
    readyForLakeRuling: count('ready-for-lake-ruling'),
    readyForApprovalChannel: errs.length ? 0 : count('ready-for-approval-channel'),
    lakeJudgeIncomplete: judgeCount('incomplete'),
    lakeRollbackRequired: judgeCount('rollback-required'),
    lakeFixAndReread: judgeCount('fix-and-reread'),
    readyForSupplyGate: errs.length ? 0 : judgeCount('ready-for-supply-gate'),
    captureAllowed: false, inLake: false, supplied: false, executable: false };
}

const aCats = CATS.filter(c => c.lakeSheet).map(c => c.cat);
const allSample = () => Object.fromEntries(aCats.map(cat => [cat, sampleAllPass(cat)]));
const allLake = () => LAKE.SHEETS.map(s => lakeReceipt(s.sheetId));
const allLakeReadback = () => Object.fromEntries(aCats.map(cat => [cat, lakeAllPass(cat)]));

function deskScene() {
  const desk = DESK.createDesk();
  for (const r of allLake()) DESK.registerReceipt(desk, r);
  const bySheet = Object.fromEntries(LAKE.SHEETS.map(s => [s.sheetId, sampleAllPass(s.cat)]));
  const j = DESK.judgeDesk(desk, bySheet);
  return { ruled: j.ruled, readyForApprovalChannel: j.readyForApprovalChannel, blockedSample: j.blockedSample,
    auditValid: DESK.verifyAudit(desk).valid, deskValid: DESK.validateDesk(desk).valid, inLake: false };
}

export function buildPackage() {
  const scenes = {
    empty: evaluateLake(),
    sampleOnly: evaluateLake({ sampleByCat: allSample() }),
    lakeReceiptsOnly: evaluateLake({ lakeReceipts: allLake() }),
    samplePlusLake: evaluateLake({ sampleByCat: allSample(), lakeReceipts: allLake() }),
    lakeReadbackOnly: evaluateLake({ lakeReadbackByCat: allLakeReadback() }),
    fullPlusLakeReadback: evaluateLake({ sampleByCat: allSample(), lakeReceipts: allLake(), lakeReadbackByCat: allLakeReadback() }),
    fatalLakeFail: evaluateLake({ sampleByCat: allSample(), lakeReceipts: allLake(), lakeReadbackByCat: { ...allLakeReadback(), 10: withFail(lakeAllPass(10), true) } }),
    minorLakeFail: evaluateLake({ sampleByCat: allSample(), lakeReceipts: allLake(), lakeReadbackByCat: { ...allLakeReadback(), 10: withFail(lakeAllPass(10), false) } }),
    duplicateLake: evaluateLake({ sampleByCat: allSample(), lakeReceipts: [...allLake(), lakeReceipt('L10', { letterRef: 'SIM-L10-B' })] }),
    sharedLetter: evaluateLake({ sampleByCat: allSample(), lakeReceipts: allLake().map(r => ({ ...r, letterRef: 'SIM-SAME' })) }),
    registrarIsCommander: evaluateLake({ sampleByCat: allSample(), lakeReceipts: allLake(), registrar: 'commander' }),
    unknownLakeSheet: evaluateLake({ lakeReceipts: [lakeReceipt('L1')] }),
    conditionsPending: evaluateLake({ sampleByCat: allSample(), lakeReceipts: [lakeReceipt('L10', { conditions: ['待补'] })] }),
    jamesRulerOnLake: evaluateLake({ sampleByCat: allSample(), lakeReceipts: [lakeReceipt('L10', { ruler: 'james' })] }),
    credentialKey: evaluateLake({ lakeReceipts: [{ ...lakeReceipt('L10'), token: 'x' }] }),
  };
  const slim = s => ({ valid: s.valid, errs: s.errs, blockedSampleJudgment: s.blockedSampleJudgment,
    unknownLakeSheet: s.unknownLakeSheet, readyForLakeRuling: s.readyForLakeRuling,
    readyForApprovalChannel: s.readyForApprovalChannel, lakeJudgeIncomplete: s.lakeJudgeIncomplete,
    lakeRollbackRequired: s.lakeRollbackRequired, lakeFixAndReread: s.lakeFixAndReread,
    readyForSupplyGate: s.readyForSupplyGate, captureAllowed: s.captureAllowed, inLake: s.inLake, supplied: s.supplied });
  const upstreamFirstCapture = FCG.buildPackage();
  const p = {
    title: '采集样本入湖闸前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    catsTotal: CATS.length, lakeSheetsOnFile: LAKE.SHEETS.length,
    aWaveCats: aCats, noLakeSheetCats: CATS.filter(c => !c.lakeSheet).map(c => c.cat),
    chainStages: ['登记回执', '登记施工回读', '首抓闸回执', '样本回读', '入湖闸单', '入湖闸回执', '入湖回读'],
    trueReceiptsOnFile: 0, trueLakeReadyCats: 0,
    perCat: scenes.empty.perCat,
    sceneSummary: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, slim(v)])),
    deskScene: deskScene(),
    upstreamFirstCaptureTotal: { valid: FCG.validate(upstreamFirstCapture).length === 0, verdict: upstreamFirstCapture.verdict, captureSheets: upstreamFirstCapture.captureSheetsOnFile },
    upstreamLakeDispatch: { valid: LAKE.validate().length === 0, sheets: LAKE.SHEETS.length, itemCount: LAKE.buildDispatch().itemCount, readbackCount: LAKE.buildDispatch().readbackCount },
    verdict: 'none-ready-for-lake',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false,
    ruling: null,
    nextStep: '待指挥官裁：B/C波11类入湖闸单立单时点与序、A波6单回执派发序、样本隔离区与湖面施工批准通道；涉钱/商用面升James，裁前不首抓不入湖不供数',
  };
  p.fingerprint = hash(JSON.stringify({ ...p, fingerprint: undefined }));
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.catsTotal !== 17 || p.lakeSheetsOnFile !== 6) errs.push('totals-drift');
  if (p.noLakeSheetCats?.length !== 11) errs.push('no-sheet-drift');
  if (p.trueReceiptsOnFile !== 0 || p.trueLakeReadyCats !== 0) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.inLake !== false || p.supplied !== false) errs.push('true-numbers-drift');
  if (p.registered || p.captured || p.paid || p.executed || p.dispatched || p.deployed || p.accepted) errs.push('boundary-drift');
  if (p.ruling !== null || p.verdict !== 'none-ready-for-lake') errs.push('verdict-drift');
  if (!p.upstreamFirstCaptureTotal?.valid || !p.upstreamLakeDispatch?.valid) errs.push('upstream-drift');
  if (JSON.stringify(p.deskScene) !== JSON.stringify(fresh.deskScene)) errs.push('desk-scene-drift');
  for (const [k, v] of Object.entries(fresh.sceneSummary))
    if (JSON.stringify(p.sceneSummary?.[k]) !== JSON.stringify(v)) errs.push(`scene-drift:${k}`);
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集样本入湖闸前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：入湖就绪 **0/17**，完整三锁 0/17，登记 0/83，captureAllowed=false，inLake=false。\n\n- 七段链：${p.chainStages.join(' → ')}\n- 入湖闸单在册 ${p.lakeSheetsOnFile} 单（A波 cat${p.aWaveCats.join('/')}），无L单 ${p.noLakeSheetCats.length} 类（cat${p.noLakeSheetCats.join('/')}）全 \`unknown-lake-sheet\`\n- 真状态：回执 0，A波6类全 \`blocked-sample-judgment\`\n- 模拟：样本全过→呈裁6、批准通道0；只批入湖不跳样本判定→挡6；样本+入湖回执→批准通道6（≠已入湖）；再加入湖回读全过→供数闸6（≠已供数，inLake仍false）\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--lake', '--capture', '--register', '--supply'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不首抓不入湖不登记不供数'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-sample-lake-gate-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-sample-lake-gate-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, lakeSheets: p.lakeSheetsOnFile, noSheet: p.noLakeSheetCats.length, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
