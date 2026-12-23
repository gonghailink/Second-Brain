// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 验收闸前置包evaluateAcceptance/CATS真调用（验收回读全过只到ready-to-close-candidate）+销账关闭单提案面（A波6单K10/K5/K8/K15/K12/K16提案未立单，B/C波11类无单）+关闭回执/回读模拟；只读本地，不销账不验收不供数不入湖不首抓不登记不注册不付费不询价不部署不调API不发信
// ③输出: 采集销账关闭前置包——17类十五段链逐类实算+A波6类提案关闭单/B-C波11类unknown-close-sheet分账+模拟景（销账候选≠已销账/批关闭不跳验收判定/关闭回读全过只到销账记录候选≠已关闭）
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；涉钱/商用/售卖面升James，charging恒false price=null，登记席≠裁席，关闭执行席≠裁席
// ⑤验收: verify全过+证据回读；真回执0、销账就绪0/17、完整三锁0/17、登记0/83、captureAllowed/inLake/supplied/charging/accepted/closed=false如实标，关闭闸齐≠已销账≠已验收≠已售卖
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ACCPRE from './sansuo-acceptance-gate-precondition-core.mjs';
import * as SUPPLY from './sansuo-supply-gate-dispatch-core.mjs';
import { SHEETS as LAKE } from './sansuo-lake-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
const CRED_KEY = /token|secret|password|credential|api[_-]?key|private[_-]?key/i;
const hasCred = o => o && typeof o === 'object' && Object.keys(o).some(k => CRED_KEY.test(k));

// 销账关闭单提案面（未立单、未派发，待指挥官裁立单时点与序）：仅A波6类拟单，B/C波11类无单
export const PROPOSED_SHEETS = ACCPRE.PROPOSED_SHEETS.map(s => ({
  sheetId: `K${s.cat}`, cat: s.cat, status: 'proposed-not-filed',
  readback: [1, 2, 3, 4, 5].map(n => ({ id: `AK${s.cat}-${n}`, fatal: n === 1 })),
}));
export const CATS = ACCPRE.CATS.map(c => ({ ...c, closeSheet: PROPOSED_SHEETS.find(s => s.cat === c.cat)?.sheetId ?? null }));

const lakeAllPass = cat => Object.fromEntries((LAKE.find(x => x.cat === cat)?.readback ?? []).map(x => [x.id, 'pass']));
const supplyAllPass = cat => Object.fromEntries((SUPPLY.SHEETS.find(x => x.cat === cat)?.readback ?? []).map(x => [x.id, 'pass']));
const acceptAllPass = cat => Object.fromEntries((ACCPRE.PROPOSED_SHEETS.find(x => x.cat === cat)?.readback ?? []).map(x => [x.id, 'pass']));
const closeAllPass = cat => Object.fromEntries((PROPOSED_SHEETS.find(x => x.cat === cat)?.readback ?? []).map(x => [x.id, 'pass']));
const withFail = (obj, fatal) => { const k = Object.keys(obj).find(id => id.endsWith(fatal ? '-1' : '-4')); return { ...obj, [k]: 'fail' }; };
const aCats = CATS.filter(c => c.closeSheet).map(c => c.cat);
const supplyReceipt = sheetId => {
  const sheet = SUPPLY.SHEETS.find(s => s.sheetId === sheetId);
  return { sheetId, ruler: 'commander', decision: 'approve', conditions: [], ruledAt: '2026-12-23T15:00:00+08:00', letterRef: `SIM-${sheetId}`,
    itemDecisions: Object.fromEntries((sheet?.items ?? []).map(i => [i.id, { choice: 'approve-proposal' }])) };
};
const acceptanceReceipt = sheetId => ({ sheetId, ruler: 'commander', decision: 'approve', conditions: [],
  ruledAt: '2026-12-23T15:00:00+08:00', letterRef: `SIM-${sheetId}` });
const fullAcceptanceInput = () => ({
  lakeByCat: Object.fromEntries(aCats.map(cat => [cat, lakeAllPass(cat)])),
  supplyReceipts: SUPPLY.SHEETS.map(s => supplyReceipt(s.sheetId)),
  supplyReadbackByCat: Object.fromEntries(aCats.map(cat => [cat, supplyAllPass(cat)])),
  acceptanceReceipts: ACCPRE.PROPOSED_SHEETS.map(s => acceptanceReceipt(s.sheetId)),
  acceptanceReadbackByCat: Object.fromEntries(aCats.map(cat => [cat, acceptAllPass(cat)])),
});
const closeReceipt = (sheetId, over = {}) => ({ sheetId, ruler: 'commander', decision: 'approve', conditions: [],
  ruledAt: '2026-12-23T15:00:00+08:00', letterRef: `SIM-${sheetId}`, ...over });
const allClose = () => PROPOSED_SHEETS.map(s => closeReceipt(s.sheetId));
const allCloseReadback = () => Object.fromEntries(aCats.map(cat => [cat, closeAllPass(cat)]));

export function judgeClose(sheetId, results = {}) {
  const sheet = PROPOSED_SHEETS.find(s => s.sheetId === sheetId);
  if (!sheet) return { state: 'unknown-close-sheet', executable: false };
  const vals = sheet.readback.map(r => ({ ...r, v: results[r.id] }));
  if (vals.some(x => x.v === 'fail' && x.fatal)) return { state: 'rollback-required', executable: false };
  if (vals.some(x => x.v === 'fail')) return { state: 'fix-and-reread', executable: false };
  if (vals.some(x => x.v !== 'pass')) return { state: 'incomplete', executable: false };
  return { state: 'ready-for-close-record-candidate', executable: false };
}

// 十五段链后两段闸（纯函数，提案语义待裁）：不真销账，只判每类卡在哪一段；销账记录候选≠已关闭
export function evaluateClose({ lakeByCat = {}, supplyReceipts = [], supplyReadbackByCat = {},
  acceptanceReceipts = [], acceptanceReadbackByCat = {}, closeReceipts = [], closeReadbackByCat = {},
  registrar = 'liudi-s3' } = {}) {
  const errs = [];
  if (registrar === 'commander' || registrar === 'james') errs.push(`registrar-is-ruler:${registrar}`);
  const seenSheet = new Set(), seenRef = new Set();
  for (const r of closeReceipts) {
    if (hasCred(r)) errs.push(`credential-key:${r.sheetId}`);
    if (!PROPOSED_SHEETS.some(s => s.sheetId === r.sheetId)) errs.push(`unknown-close-sheet:${r.sheetId}`);
    if (seenSheet.has(r.sheetId)) errs.push(`duplicate-close-receipt:${r.sheetId}`); seenSheet.add(r.sheetId);
    if (r.letterRef && seenRef.has(r.letterRef)) errs.push(`shared-letterRef:${r.letterRef}`); if (r.letterRef) seenRef.add(r.letterRef);
    if (r.claimedClosed || r.claimedAccepted) errs.push(`claim-close-not-allowed:${r.sheetId}`);
    if (r.executor && r.executor === r.ruler) errs.push(`executor-is-ruler:${r.sheetId}`);
  }
  const acc = ACCPRE.evaluateAcceptance({ lakeByCat, supplyReceipts, supplyReadbackByCat, acceptanceReceipts, acceptanceReadbackByCat, registrar });
  if (!acc.valid) errs.push(...acc.errs.map(e => `acceptance:${e}`));
  const accByCat = Object.fromEntries(acc.perCat.map(c => [c.cat, c]));
  const perCat = CATS.map(({ cat, wave, acceptanceSheet, closeSheet }) => {
    const base = { cat, wave, acceptanceSheet, closeSheet, executable: false, accepted: false, closed: false, supplied: false, charging: false };
    if (!closeSheet) return { ...base, state: 'unknown-close-sheet' };
    if (accByCat[cat]?.acceptanceJudgeState !== 'ready-to-close-candidate')
      return { ...base, state: 'blocked-acceptance-judgment', acceptanceState: accByCat[cat]?.state ?? null, acceptanceJudgeState: accByCat[cat]?.acceptanceJudgeState ?? null };
    const rec = closeReceipts.find(r => r.sheetId === closeSheet);
    if (!rec) return { ...base, state: 'ready-for-close-ruling' };
    if (rec.ruler !== 'commander') return { ...base, state: 'blocked-wrong-ruler-seat' };
    if (rec.decision !== 'approve' || (rec.conditions ?? []).length) return { ...base, state: 'blocked-conditional-or-not-approved' };
    const judge = judgeClose(closeSheet, closeReadbackByCat[cat] ?? {});
    return { ...base, state: 'ready-for-approval-channel', closeJudgeState: judge.state };
  });
  const count = st => perCat.filter(c => c.state === st).length;
  const judgeCount = st => perCat.filter(c => c.closeJudgeState === st).length;
  const ok = errs.length === 0;
  return { valid: ok, errs, perCat,
    blockedAcceptanceJudgment: count('blocked-acceptance-judgment'),
    unknownCloseSheet: count('unknown-close-sheet'),
    readyForCloseRuling: count('ready-for-close-ruling'),
    blockedWrongRulerSeat: count('blocked-wrong-ruler-seat'),
    blockedConditional: count('blocked-conditional-or-not-approved'),
    readyForApprovalChannel: ok ? count('ready-for-approval-channel') : 0,
    closeJudgeIncomplete: judgeCount('incomplete'),
    closeRollbackRequired: judgeCount('rollback-required'),
    closeFixAndReread: judgeCount('fix-and-reread'),
    readyForCloseRecordCandidate: ok ? judgeCount('ready-for-close-record-candidate') : 0,
    captureAllowed: false, inLake: false, supplied: false, charging: false, accepted: false, closed: false, price: null, executable: false };
}

export function buildPackage() {
  const full = fullAcceptanceInput();
  const scenes = {
    empty: evaluateClose(),
    acceptanceFullOnly: evaluateClose(full),
    closeReceiptsOnly: evaluateClose({ closeReceipts: allClose() }),
    fullPlusClose: evaluateClose({ ...full, closeReceipts: allClose() }),
    closeReadbackOnly: evaluateClose({ closeReadbackByCat: allCloseReadback() }),
    fullPlusCloseReadback: evaluateClose({ ...full, closeReceipts: allClose(), closeReadbackByCat: allCloseReadback() }),
    fatalCloseFail: evaluateClose({ ...full, closeReceipts: allClose(), closeReadbackByCat: { ...allCloseReadback(), 10: withFail(closeAllPass(10), true) } }),
    minorCloseFail: evaluateClose({ ...full, closeReceipts: allClose(), closeReadbackByCat: { ...allCloseReadback(), 10: withFail(closeAllPass(10), false) } }),
    duplicateClose: evaluateClose({ ...full, closeReceipts: [...allClose(), closeReceipt('K10', { letterRef: 'SIM-K10-B' })] }),
    sharedLetter: evaluateClose({ ...full, closeReceipts: allClose().map(r => ({ ...r, letterRef: 'SIM-SAME' })) }),
    registrarIsCommander: evaluateClose({ ...full, closeReceipts: allClose(), registrar: 'commander' }),
    unknownCloseSheet: evaluateClose({ closeReceipts: [closeReceipt('K1')] }),
    conditionsPending: evaluateClose({ ...full, closeReceipts: [closeReceipt('K10', { conditions: ['待补'] })] }),
    jamesRulerOnClose: evaluateClose({ ...full, closeReceipts: [closeReceipt('K10', { ruler: 'james' })] }),
    selfClose: evaluateClose({ ...full, closeReceipts: [closeReceipt('K10', { ruler: 'liudi-s3' })] }),
    executorIsRuler: evaluateClose({ ...full, closeReceipts: [closeReceipt('K10', { executor: 'commander' })] }),
    credentialKey: evaluateClose({ closeReceipts: [{ ...closeReceipt('K10'), token: 'x' }] }),
    claimClosed: evaluateClose({ ...full, closeReceipts: [{ ...closeReceipt('K10'), claimedClosed: true }] }),
  };
  const slim = s => ({ valid: s.valid, errs: s.errs, blockedAcceptanceJudgment: s.blockedAcceptanceJudgment,
    unknownCloseSheet: s.unknownCloseSheet, readyForCloseRuling: s.readyForCloseRuling,
    blockedWrongRulerSeat: s.blockedWrongRulerSeat, blockedConditional: s.blockedConditional,
    readyForApprovalChannel: s.readyForApprovalChannel, closeJudgeIncomplete: s.closeJudgeIncomplete,
    closeRollbackRequired: s.closeRollbackRequired, closeFixAndReread: s.closeFixAndReread,
    readyForCloseRecordCandidate: s.readyForCloseRecordCandidate, captureAllowed: s.captureAllowed, inLake: s.inLake,
    supplied: s.supplied, charging: s.charging, accepted: s.accepted, closed: s.closed, price: s.price });
  const upstreamAccPre = ACCPRE.buildPackage();
  const p = {
    title: '采集销账关闭前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    catsTotal: CATS.length, proposedCloseSheets: PROPOSED_SHEETS.length, closeSheetsOnFile: 0,
    aWaveCats: aCats, noCloseSheetCats: CATS.filter(c => !c.closeSheet).map(c => c.cat),
    chainStages: [...upstreamAccPre.chainStages, '销账关闭单(提案)', '销账关闭回执/回读'],
    trueReceiptsOnFile: 0, trueCloseReadyCats: 0,
    perCat: scenes.empty.perCat,
    sceneSummary: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, slim(v)])),
    upstreamAcceptancePrecondition: { valid: ACCPRE.validate(upstreamAccPre).length === 0, verdict: upstreamAccPre.verdict, proposedAcceptanceSheets: upstreamAccPre.proposedAcceptanceSheets },
    verdict: 'none-ready-for-close',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, closed: false,
    ruling: null,
    nextStep: '待指挥官裁：A波6类销账关闭单立单时点与序、B/C波11类关闭单立单序、关闭回读判据与销账记录关闭口径（执行席≠裁席）；涉钱/商用/售卖面升James，裁前不销账不验收不供数不收费',
  };
  p.fingerprint = hash(JSON.stringify({ ...p, fingerprint: undefined }));
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.catsTotal !== 17 || p.proposedCloseSheets !== 6 || p.closeSheetsOnFile !== 0) errs.push('totals-drift');
  if (p.noCloseSheetCats?.length !== 11) errs.push('no-sheet-drift');
  if (p.trueReceiptsOnFile !== 0 || p.trueCloseReadyCats !== 0) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.inLake !== false || p.supplied !== false || p.charging !== false || p.price !== null) errs.push('true-numbers-drift');
  if (p.registered || p.captured || p.paid || p.executed || p.dispatched || p.deployed || p.accepted || p.closed) errs.push('boundary-drift');
  if (p.ruling !== null || p.verdict !== 'none-ready-for-close') errs.push('verdict-drift');
  if (!p.upstreamAcceptancePrecondition?.valid) errs.push('upstream-drift');
  for (const [k, v] of Object.entries(fresh.sceneSummary))
    if (JSON.stringify(p.sceneSummary?.[k]) !== JSON.stringify(v)) errs.push(`scene-drift:${k}`);
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集销账关闭前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：销账就绪 **0/17**，完整三锁 0/17，登记 0/83，captureAllowed=false，supplied=false，charging=false，accepted=false，closed=false，price=null。\n\n- 十五段链：${p.chainStages.join(' → ')}\n- 销账关闭单在册 ${p.closeSheetsOnFile} 单，提案 ${p.proposedCloseSheets} 单（A波 cat${p.aWaveCats.join('/')}，未立单），无单 ${p.noCloseSheetCats.length} 类（cat${p.noCloseSheetCats.join('/')}）全 \`unknown-close-sheet\`\n- 真状态：回执 0，A波6类全 \`blocked-acceptance-judgment\`\n- 模拟：验收全链全过→呈关闭裁6、批准通道0（销账候选≠已销账）；只批关闭不跳验收判定→挡6；全链+关闭回执→批准通道6（≠已关闭）；再加关闭回读全过→销账记录候选6（≠已销账，accepted/closed/supplied/charging仍false）\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--close', '--accept', '--supply', '--lake', '--capture', '--register'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不销账不验收不供数不入湖不首抓不登记'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-close-gate-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-close-gate-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, proposedSheets: p.proposedCloseSheets, sheetsOnFile: p.closeSheetsOnFile, noSheet: p.noCloseSheetCats.length, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
