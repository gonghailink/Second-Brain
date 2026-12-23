// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 17类回执登记前置20单册evaluate/simReceipt + 首抓闸派单A波6单gateOf/unlockOf/judgeSample + A波登记步judgeReadback 真调用；只读本地，不首抓不登记不注册不付费不询价不部署不调API不发信
// ③输出: 采集首抓闸前置总包——17类五段链(登记回执→登记施工回读→首抓闸单→首抓闸回执→样本回读)逐类实算+A波6单有单/B-C波11类无C单unknown-sheet分账+模拟景(批登记≠可首抓/批首抓不跳登记回读/样本全过不冒充入湖)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；C波三路与询价升James，登记席≠裁席
// ⑤验收: verify全过+证据回读；真回执0、首抓就绪0/17、完整三锁0/17、登记0/83、captureAllowed=false如实标，首抓闸齐≠已首抓≠已入湖
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as REG from './sansuo-seventeen-receipt-registry-precondition-core.mjs';
import * as FC from './sansuo-first-capture-gate-dispatch-core.mjs';
import { SHEETS as AREG } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
const CRED_KEY = /token|secret|password|credential|api[_-]?key|private[_-]?key/i;
const hasCred = o => o && typeof o === 'object' && Object.keys(o).some(k => CRED_KEY.test(k));

// 17类册：波次取登记台单册，首抓闸单仅A波6类在册（C10/C5/C8/C15/C12/C16），B/C波11类无C单
export const CATS = [...new Map(REG.SHEETS.map(s => [s.cat, { cat: s.cat, wave: s.wave }])).values()]
  .sort((a, b) => a.cat - b.cat)
  .map(c => ({ ...c, captureSheet: FC.SHEETS.find(s => s.cat === c.cat)?.sheetId ?? null }));
const captureReceipt = (sheetId, over = {}) => {
  const sheet = FC.SHEETS.find(s => s.sheetId === sheetId);
  return { sheetId, ruler: 'commander', decision: 'approve', conditions: [], ruledAt: '2026-12-23T15:00:00+08:00', letterRef: `SIM-${sheetId}`,
    itemDecisions: Object.fromEntries((sheet?.items ?? []).map(i => [i.id, { choice: 'approve-proposal' }])), ...over };
};
const regReadbackAllPass = cat => {
  const c = FC.SHEETS.find(s => s.cat === cat); if (!c) return {};
  return Object.fromEntries(AREG.find(s => s.sheetId === c.upstreamSheet).readback.map(x => [x.id, 'pass']));
};
const sampleAllPass = cat => {
  const c = FC.SHEETS.find(s => s.cat === cat); if (!c) return {};
  return Object.fromEntries(c.readback.map(x => [x.id, 'pass']));
};

// 五段链闸（纯函数，提案语义待裁）：不真首抓，只判每类卡在哪一段
export function evaluateGate({ regReceipts = [], captureReceipts = [], regReadbackByCat = {}, sampleByCat = {}, registrar = 'liudi-s3' } = {}) {
  const errs = [];
  if (registrar === 'commander' || registrar === 'james') errs.push(`registrar-is-ruler:${registrar}`);
  const seenSheet = new Set(), seenRef = new Set();
  for (const r of captureReceipts) {
    if (hasCred(r)) errs.push(`credential-key:${r.sheetId}`);
    if (!FC.SHEETS.some(s => s.sheetId === r.sheetId)) errs.push(`unknown-capture-sheet:${r.sheetId}`);
    if (seenSheet.has(r.sheetId)) errs.push(`duplicate-capture-receipt:${r.sheetId}`); seenSheet.add(r.sheetId);
    if (r.letterRef && seenRef.has(r.letterRef)) errs.push(`shared-letterRef:${r.letterRef}`); if (r.letterRef) seenRef.add(r.letterRef);
  }
  const reg = REG.evaluate(regReceipts);
  const perCat = CATS.map(({ cat, wave, captureSheet }) => {
    const regReady = reg.perCat?.[cat]?.state === 'registration-step-ready' || reg.perCat?.[String(cat)]?.state === 'registration-step-ready';
    if (!captureSheet) return { cat, wave, captureSheet: null, state: 'unknown-capture-sheet', regReady, executable: false };
    const gate = FC.gateOf(captureSheet, regReadbackByCat[cat] ?? {});
    if (gate.state !== 'ready-for-capture-ruling')
      return { cat, wave, captureSheet, state: gate.state, regState: gate.regState, regReady, executable: false };
    const rec = captureReceipts.find(r => r.sheetId === captureSheet);
    if (!rec) return { cat, wave, captureSheet, state: 'ready-for-capture-ruling', regReady, executable: false };
    const unlock = FC.unlockOf(rec, regReadbackByCat[cat] ?? {});
    const sample = FC.judgeSample(captureSheet, sampleByCat[cat] ?? {});
    return { cat, wave, captureSheet, state: unlock.state, sampleState: sample.state, regReady, executable: false };
  });
  const count = st => perCat.filter(c => c.state === st).length;
  return { valid: errs.length === 0, errs, perCat,
    registrationReadyCats: reg.registrationReadyCats ?? perCat.filter(c => c.regReady).length,
    blockedRegistrationReadback: count('blocked-registration-readback'),
    unknownCaptureSheet: count('unknown-capture-sheet'),
    readyForCaptureRuling: count('ready-for-capture-ruling'),
    readyForApprovalChannel: errs.length ? 0 : count('ready-for-approval-channel'),
    sampleReadyForLakeGate: errs.length ? 0 : perCat.filter(c => c.state === 'ready-for-approval-channel' && c.sampleState === 'ready-for-lake-gate').length,
    captureAllowed: false, executable: false };
}

const allReg = () => REG.SHEETS.map(s => REG.simReceipt(s.sheetId));
const aCats = CATS.filter(c => c.captureSheet).map(c => c.cat);
const allReadback = () => Object.fromEntries(aCats.map(cat => [cat, regReadbackAllPass(cat)]));
const allCapture = () => FC.SHEETS.map(s => captureReceipt(s.sheetId));
const allSample = () => Object.fromEntries(aCats.map(cat => [cat, sampleAllPass(cat)]));

export function buildPackage() {
  const scenes = {
    empty: evaluateGate(),
    allRegApprove: evaluateGate({ regReceipts: allReg() }),
    aReadbackPass: evaluateGate({ regReceipts: allReg(), regReadbackByCat: allReadback() }),
    aFullChain: evaluateGate({ regReceipts: allReg(), regReadbackByCat: allReadback(), captureReceipts: allCapture() }),
    captureReceiptsOnly: evaluateGate({ captureReceipts: allCapture() }),
    sampleOnly: evaluateGate({ sampleByCat: allSample() }),
    aFullPlusSample: evaluateGate({ regReceipts: allReg(), regReadbackByCat: allReadback(), captureReceipts: allCapture(), sampleByCat: allSample() }),
    duplicateCapture: evaluateGate({ regReadbackByCat: allReadback(), captureReceipts: [...allCapture(), captureReceipt('C10', { letterRef: 'SIM-C10-B' })] }),
    sharedLetter: evaluateGate({ regReadbackByCat: allReadback(), captureReceipts: allCapture().map(r => ({ ...r, letterRef: 'SIM-SAME' })) }),
    registrarIsCommander: evaluateGate({ regReadbackByCat: allReadback(), captureReceipts: allCapture(), registrar: 'commander' }),
    unknownCaptureSheet: evaluateGate({ captureReceipts: [captureReceipt('C1')] }),
    conditionsPending: evaluateGate({ regReadbackByCat: allReadback(), captureReceipts: [captureReceipt('C10', { conditions: ['待补'] })] }),
    jamesRulerOnCapture: evaluateGate({ regReadbackByCat: allReadback(), captureReceipts: [captureReceipt('C10', { ruler: 'james' })] }),
    credentialKey: evaluateGate({ captureReceipts: [{ ...captureReceipt('C10'), token: 'x' }] }),
  };
  const slim = s => ({ valid: s.valid, errs: s.errs, registrationReadyCats: s.registrationReadyCats,
    blockedRegistrationReadback: s.blockedRegistrationReadback, unknownCaptureSheet: s.unknownCaptureSheet,
    readyForCaptureRuling: s.readyForCaptureRuling, readyForApprovalChannel: s.readyForApprovalChannel,
    sampleReadyForLakeGate: s.sampleReadyForLakeGate, captureAllowed: s.captureAllowed });
  const p = {
    title: '采集首抓闸前置总包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    catsTotal: CATS.length, captureSheetsOnFile: FC.SHEETS.length,
    aWaveCats: aCats, noCaptureSheetCats: CATS.filter(c => !c.captureSheet).map(c => c.cat),
    chainStages: ['登记回执', '登记施工回读', '首抓闸单', '首抓闸回执', '样本回读'],
    trueReceiptsOnFile: 0, trueCaptureReadyCats: 0,
    perCat: scenes.empty.perCat,
    sceneSummary: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, slim(v)])),
    upstreamRegistry: { valid: REG.validate().length === 0 },
    upstreamCaptureDispatch: { valid: FC.validate().length === 0, sheets: FC.SHEETS.length, itemCount: FC.buildDispatch().itemCount, readbackCount: FC.buildDispatch().readbackCount },
    verdict: 'none-ready-for-first-capture',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false,
    ruling: null,
    nextStep: '待指挥官裁：B/C波11类首抓闸单立单时点与序、A波6单回执派发序、样本隔离区施工批准通道；C波三路与G10询价升James，裁前不首抓不询价不付款',
  };
  p.fingerprint = hash(JSON.stringify({ ...p, fingerprint: undefined }));
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.catsTotal !== 17 || p.captureSheetsOnFile !== 6) errs.push('totals-drift');
  if (p.noCaptureSheetCats?.length !== 11) errs.push('no-sheet-drift');
  if (p.trueReceiptsOnFile !== 0 || p.trueCaptureReadyCats !== 0) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false) errs.push('true-numbers-drift');
  if (p.registered || p.captured || p.paid || p.executed || p.dispatched || p.deployed || p.accepted) errs.push('boundary-drift');
  if (p.ruling !== null || p.verdict !== 'none-ready-for-first-capture') errs.push('verdict-drift');
  if (!p.upstreamRegistry?.valid || !p.upstreamCaptureDispatch?.valid) errs.push('upstream-drift');
  for (const [k, v] of Object.entries(fresh.sceneSummary))
    if (JSON.stringify(p.sceneSummary?.[k]) !== JSON.stringify(v)) errs.push(`scene-drift:${k}`);
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集首抓闸前置总包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：首抓就绪 **0/17**，完整三锁 0/17，登记 0/83，captureAllowed=false。\n\n- 五段链：${p.chainStages.join(' → ')}\n- 首抓闸单在册 ${p.captureSheetsOnFile} 单（A波 cat${p.aWaveCats.join('/')}），无C单 ${p.noCaptureSheetCats.length} 类（cat${p.noCaptureSheetCats.join('/')}）全 \`unknown-capture-sheet\`\n- 真状态：回执 0，A波6类全 \`blocked-registration-readback\`\n- 模拟：20单登记回执全批→登记就绪6类、首抓就绪仍0；A波登记回读全过→呈裁6；再加首抓回执→批准通道6（≠已首抓）；只批首抓不跳登记回读→挡6\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--capture') || process.argv.includes('--register')) { console.error('拒绝：只读前置包不首抓不登记'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-first-capture-gate-precondition-total-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-first-capture-gate-precondition-total-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, captureSheets: p.captureSheetsOnFile, noSheet: p.noCaptureSheetCats.length, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
