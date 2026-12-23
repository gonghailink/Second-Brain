// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 样本入湖闸前置包CATS + 供数闸派单A波6单gateOf/unlockOf/judgeSupply + 供数回执台createDesk/registerReceipt/judgeDesk 真调用；只读本地，不供数不入湖不首抓不登记不注册不付费不询价不部署不调API不发信
// ③输出: 采集供数闸前置包——17类十段链(登记回执→登记回读→首抓回执→样本回读→入湖闸单→入湖回执→入湖回读→供数闸单→供数回执→供数回读)逐类实算+A波6单有U单/B-C波11类无U单unknown-supply-sheet分账+模拟景(入湖全过≠已供数/批供数不跳入湖判定/供数回读全过只到验收闸)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；涉钱/商用/售卖面升James，charging恒false price=null，登记席≠裁席
// ⑤验收: verify全过+证据回读；真回执0、供数就绪0/17、完整三锁0/17、登记0/83、captureAllowed/inLake/supplied/charging=false如实标，供数闸齐≠已供数≠已售卖
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as LAKEPRE from './sansuo-sample-lake-gate-precondition-core.mjs';
import * as SUPPLY from './sansuo-supply-gate-dispatch-core.mjs';
import * as DESK from './sansuo-supply-gate-receipt-desk-core.mjs';
import { SHEETS as LAKE } from './sansuo-lake-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
const CRED_KEY = /token|secret|password|credential|api[_-]?key|private[_-]?key/i;
const hasCred = o => o && typeof o === 'object' && Object.keys(o).some(k => CRED_KEY.test(k));

export const CATS = LAKEPRE.CATS.map(c => ({ ...c, supplySheet: SUPPLY.SHEETS.find(s => s.cat === c.cat)?.sheetId ?? null }));
const supplyReceipt = (sheetId, over = {}) => {
  const sheet = SUPPLY.SHEETS.find(s => s.sheetId === sheetId);
  return { sheetId, ruler: 'commander', decision: 'approve', conditions: [], ruledAt: '2026-12-23T15:00:00+08:00', letterRef: `SIM-${sheetId}`,
    itemDecisions: Object.fromEntries((sheet?.items ?? []).map(i => [i.id, { choice: 'approve-proposal' }])), ...over };
};
const lakeAllPass = cat => {
  const s = LAKE.find(x => x.cat === cat); if (!s) return {};
  return Object.fromEntries(s.readback.map(x => [x.id, 'pass']));
};
const supplyAllPass = cat => {
  const s = SUPPLY.SHEETS.find(x => x.cat === cat); if (!s) return {};
  return Object.fromEntries(s.readback.map(x => [x.id, 'pass']));
};
const withFail = (obj, fatal) => { const k = Object.keys(obj).find(id => id.endsWith(fatal ? '-1' : '-4')); return { ...obj, [k]: 'fail' }; };

// 十段链后三段闸（纯函数，提案语义待裁）：不真供数，只判每类卡在哪一段
export function evaluateSupply({ lakeByCat = {}, supplyReceipts = [], supplyReadbackByCat = {}, registrar = 'liudi-s3' } = {}) {
  const errs = [];
  if (registrar === 'commander' || registrar === 'james') errs.push(`registrar-is-ruler:${registrar}`);
  const seenSheet = new Set(), seenRef = new Set();
  for (const r of supplyReceipts) {
    if (hasCred(r)) errs.push(`credential-key:${r.sheetId}`);
    if (!SUPPLY.SHEETS.some(s => s.sheetId === r.sheetId)) errs.push(`unknown-supply-sheet:${r.sheetId}`);
    if (seenSheet.has(r.sheetId)) errs.push(`duplicate-supply-receipt:${r.sheetId}`); seenSheet.add(r.sheetId);
    if (r.letterRef && seenRef.has(r.letterRef)) errs.push(`shared-letterRef:${r.letterRef}`); if (r.letterRef) seenRef.add(r.letterRef);
  }
  const perCat = CATS.map(({ cat, wave, lakeSheet, supplySheet }) => {
    if (!supplySheet) return { cat, wave, lakeSheet, supplySheet: null, state: 'unknown-supply-sheet', executable: false, supplied: false, charging: false };
    const gate = SUPPLY.gateOf(supplySheet, lakeByCat[cat] ?? {});
    if (gate.state !== 'ready-for-supply-ruling')
      return { cat, wave, lakeSheet, supplySheet, state: gate.state, lakeState: gate.lakeState, executable: false, supplied: false, charging: false };
    const rec = supplyReceipts.find(r => r.sheetId === supplySheet);
    if (!rec) return { cat, wave, lakeSheet, supplySheet, state: 'ready-for-supply-ruling', executable: false, supplied: false, charging: false };
    const unlock = SUPPLY.unlockOf(rec, lakeByCat[cat] ?? {});
    if (unlock.state !== 'ready-for-approval-channel')
      return { cat, wave, lakeSheet, supplySheet, state: unlock.state, lakeState: unlock.lakeState ?? null, executable: false, supplied: false, charging: false };
    const judge = SUPPLY.judgeSupply(supplySheet, supplyReadbackByCat[cat] ?? {});
    return { cat, wave, lakeSheet, supplySheet, state: unlock.state, supplyJudgeState: judge.state, executable: false, supplied: false, charging: false };
  });
  const count = st => perCat.filter(c => c.state === st).length;
  const judgeCount = st => perCat.filter(c => c.supplyJudgeState === st).length;
  return { valid: errs.length === 0, errs, perCat,
    blockedLakeJudgment: count('blocked-lake-judgment'),
    unknownSupplySheet: count('unknown-supply-sheet'),
    readyForSupplyRuling: count('ready-for-supply-ruling'),
    readyForApprovalChannel: errs.length ? 0 : count('ready-for-approval-channel'),
    supplyJudgeIncomplete: judgeCount('incomplete'),
    supplyStopRequired: judgeCount('stop-supply-required'),
    supplyFixAndReread: judgeCount('fix-and-reread'),
    readyForAcceptanceGate: errs.length ? 0 : judgeCount('ready-for-acceptance-gate'),
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null, executable: false };
}

const aCats = CATS.filter(c => c.supplySheet).map(c => c.cat);
const allLake = () => Object.fromEntries(aCats.map(cat => [cat, lakeAllPass(cat)]));
const allSupply = () => SUPPLY.SHEETS.map(s => supplyReceipt(s.sheetId));
const allSupplyReadback = () => Object.fromEntries(aCats.map(cat => [cat, supplyAllPass(cat)]));

function deskScene() {
  const desk = DESK.createDesk();
  for (const r of allSupply()) DESK.registerReceipt(desk, r);
  const bySheet = Object.fromEntries(SUPPLY.SHEETS.map(s => [s.sheetId, lakeAllPass(s.cat)]));
  const j = DESK.judgeDesk(desk, bySheet);
  return { ruled: j.ruled, readyForApprovalChannel: j.readyForApprovalChannel, blockedLake: j.blockedLake,
    auditValid: DESK.verifyAudit(desk).valid, deskValid: DESK.validateDesk(desk).valid, supplied: false, charging: false };
}

export function buildPackage() {
  const scenes = {
    empty: evaluateSupply(),
    lakeOnly: evaluateSupply({ lakeByCat: allLake() }),
    supplyReceiptsOnly: evaluateSupply({ supplyReceipts: allSupply() }),
    lakePlusSupply: evaluateSupply({ lakeByCat: allLake(), supplyReceipts: allSupply() }),
    supplyReadbackOnly: evaluateSupply({ supplyReadbackByCat: allSupplyReadback() }),
    fullPlusSupplyReadback: evaluateSupply({ lakeByCat: allLake(), supplyReceipts: allSupply(), supplyReadbackByCat: allSupplyReadback() }),
    fatalSupplyFail: evaluateSupply({ lakeByCat: allLake(), supplyReceipts: allSupply(), supplyReadbackByCat: { ...allSupplyReadback(), 10: withFail(supplyAllPass(10), true) } }),
    minorSupplyFail: evaluateSupply({ lakeByCat: allLake(), supplyReceipts: allSupply(), supplyReadbackByCat: { ...allSupplyReadback(), 10: withFail(supplyAllPass(10), false) } }),
    duplicateSupply: evaluateSupply({ lakeByCat: allLake(), supplyReceipts: [...allSupply(), supplyReceipt('U10', { letterRef: 'SIM-U10-B' })] }),
    sharedLetter: evaluateSupply({ lakeByCat: allLake(), supplyReceipts: allSupply().map(r => ({ ...r, letterRef: 'SIM-SAME' })) }),
    registrarIsCommander: evaluateSupply({ lakeByCat: allLake(), supplyReceipts: allSupply(), registrar: 'commander' }),
    unknownSupplySheet: evaluateSupply({ supplyReceipts: [supplyReceipt('U1')] }),
    conditionsPending: evaluateSupply({ lakeByCat: allLake(), supplyReceipts: [supplyReceipt('U10', { conditions: ['待补'] })] }),
    jamesRulerOnSupply: evaluateSupply({ lakeByCat: allLake(), supplyReceipts: [supplyReceipt('U10', { ruler: 'james' })] }),
    credentialKey: evaluateSupply({ supplyReceipts: [{ ...supplyReceipt('U10'), token: 'x' }] }),
  };
  const slim = s => ({ valid: s.valid, errs: s.errs, blockedLakeJudgment: s.blockedLakeJudgment,
    unknownSupplySheet: s.unknownSupplySheet, readyForSupplyRuling: s.readyForSupplyRuling,
    readyForApprovalChannel: s.readyForApprovalChannel, supplyJudgeIncomplete: s.supplyJudgeIncomplete,
    supplyStopRequired: s.supplyStopRequired, supplyFixAndReread: s.supplyFixAndReread,
    readyForAcceptanceGate: s.readyForAcceptanceGate, captureAllowed: s.captureAllowed, inLake: s.inLake, supplied: s.supplied, charging: s.charging, price: s.price });
  const upstreamLakePre = LAKEPRE.buildPackage();
  const p = {
    title: '采集供数闸前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    catsTotal: CATS.length, supplySheetsOnFile: SUPPLY.SHEETS.length,
    aWaveCats: aCats, noSupplySheetCats: CATS.filter(c => !c.supplySheet).map(c => c.cat),
    chainStages: ['登记回执', '登记施工回读', '首抓闸回执', '样本回读', '入湖闸单', '入湖闸回执', '入湖回读', '供数闸单', '供数闸回执', '供数回读'],
    trueReceiptsOnFile: 0, trueSupplyReadyCats: 0,
    perCat: scenes.empty.perCat,
    sceneSummary: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, slim(v)])),
    deskScene: deskScene(),
    upstreamLakePrecondition: { valid: LAKEPRE.validate(upstreamLakePre).length === 0, verdict: upstreamLakePre.verdict, lakeSheets: upstreamLakePre.lakeSheetsOnFile },
    upstreamSupplyDispatch: { valid: SUPPLY.validate().length === 0, sheets: SUPPLY.SHEETS.length, itemCount: SUPPLY.buildDispatch().itemCount, readbackCount: SUPPLY.buildDispatch().readbackCount },
    verdict: 'none-ready-for-supply',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false,
    ruling: null,
    nextStep: '待指挥官裁：B/C波11类供数闸单立单时点与序、A波6单回执派发序、开关票据署名施工批准通道；涉钱/商用/售卖面升James，裁前不入湖不供数不收费',
  };
  p.fingerprint = hash(JSON.stringify({ ...p, fingerprint: undefined }));
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.catsTotal !== 17 || p.supplySheetsOnFile !== 6) errs.push('totals-drift');
  if (p.noSupplySheetCats?.length !== 11) errs.push('no-sheet-drift');
  if (p.trueReceiptsOnFile !== 0 || p.trueSupplyReadyCats !== 0) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.inLake !== false || p.supplied !== false || p.charging !== false || p.price !== null) errs.push('true-numbers-drift');
  if (p.registered || p.captured || p.paid || p.executed || p.dispatched || p.deployed || p.accepted) errs.push('boundary-drift');
  if (p.ruling !== null || p.verdict !== 'none-ready-for-supply') errs.push('verdict-drift');
  if (!p.upstreamLakePrecondition?.valid || !p.upstreamSupplyDispatch?.valid) errs.push('upstream-drift');
  if (JSON.stringify(p.deskScene) !== JSON.stringify(fresh.deskScene)) errs.push('desk-scene-drift');
  for (const [k, v] of Object.entries(fresh.sceneSummary))
    if (JSON.stringify(p.sceneSummary?.[k]) !== JSON.stringify(v)) errs.push(`scene-drift:${k}`);
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集供数闸前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：供数就绪 **0/17**，完整三锁 0/17，登记 0/83，captureAllowed=false，supplied=false，charging=false，price=null。\n\n- 十段链：${p.chainStages.join(' → ')}\n- 供数闸单在册 ${p.supplySheetsOnFile} 单（A波 cat${p.aWaveCats.join('/')}），无U单 ${p.noSupplySheetCats.length} 类（cat${p.noSupplySheetCats.join('/')}）全 \`unknown-supply-sheet\`\n- 真状态：回执 0，A波6类全 \`blocked-lake-judgment\`\n- 模拟：入湖全过→呈裁6、批准通道0；只批供数不跳入湖判定→挡6；入湖+供数回执→批准通道6（≠已供数）；再加供数回读全过→验收闸6（≠已售卖，supplied/charging仍false）\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--supply', '--lake', '--capture', '--register'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不供数不入湖不首抓不登记'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-supply-gate-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-supply-gate-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, supplySheets: p.supplySheetsOnFile, noSheet: p.noSupplySheetCats.length, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
