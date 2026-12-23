// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 供数闸前置包evaluateSupply/CATS真调用（供数回读全过只到ready-for-acceptance-gate）+验收闸单提案面（A波6单V10/V5/V8/V15/V12/V16提案未立单，B/C波11类无单）+验收回执/回读模拟；只读本地，不验收不销账不供数不入湖不首抓不登记不注册不付费不询价不部署不调API不发信
// ③输出: 采集验收闸前置包——17类十三段链逐类实算+A波6类提案验收单/B-C波11类unknown-acceptance-sheet分账+模拟景（供数全过≠已验收/批验收不跳供数判定/验收回读全过只到销账候选≠已销账）
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；涉钱/商用/售卖面升James，charging恒false price=null，登记席≠裁席
// ⑤验收: verify全过+证据回读；真回执0、验收就绪0/17、完整三锁0/17、登记0/83、captureAllowed/inLake/supplied/charging/accepted=false如实标，验收闸齐≠已验收≠已销账≠已售卖
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as SUPPLYPRE from './sansuo-supply-gate-precondition-core.mjs';
import * as SUPPLY from './sansuo-supply-gate-dispatch-core.mjs';
import { SHEETS as LAKE } from './sansuo-lake-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
const CRED_KEY = /token|secret|password|credential|api[_-]?key|private[_-]?key/i;
const hasCred = o => o && typeof o === 'object' && Object.keys(o).some(k => CRED_KEY.test(k));

// 验收闸单提案面（未立单、未派发，待指挥官裁立单时点与序）：仅A波6类拟单，B/C波11类无单
export const PROPOSED_SHEETS = SUPPLY.SHEETS.map(s => ({
  sheetId: `V${s.cat}`, cat: s.cat, status: 'proposed-not-filed',
  readback: [1, 2, 3, 4, 5].map(n => ({ id: `AV${s.cat}-${n}`, fatal: n === 1 })),
}));
export const CATS = SUPPLYPRE.CATS.map(c => ({ ...c, acceptanceSheet: PROPOSED_SHEETS.find(s => s.cat === c.cat)?.sheetId ?? null }));

const lakeAllPass = cat => Object.fromEntries((LAKE.find(x => x.cat === cat)?.readback ?? []).map(x => [x.id, 'pass']));
const supplyAllPass = cat => Object.fromEntries((SUPPLY.SHEETS.find(x => x.cat === cat)?.readback ?? []).map(x => [x.id, 'pass']));
const acceptAllPass = cat => Object.fromEntries((PROPOSED_SHEETS.find(x => x.cat === cat)?.readback ?? []).map(x => [x.id, 'pass']));
const withFail = (obj, fatal) => { const k = Object.keys(obj).find(id => id.endsWith(fatal ? '-1' : '-4')); return { ...obj, [k]: 'fail' }; };
const aCats = CATS.filter(c => c.acceptanceSheet).map(c => c.cat);
const supplyReceipt = sheetId => {
  const sheet = SUPPLY.SHEETS.find(s => s.sheetId === sheetId);
  return { sheetId, ruler: 'commander', decision: 'approve', conditions: [], ruledAt: '2026-12-23T15:00:00+08:00', letterRef: `SIM-${sheetId}`,
    itemDecisions: Object.fromEntries((sheet?.items ?? []).map(i => [i.id, { choice: 'approve-proposal' }])) };
};
const fullSupplyInput = () => ({
  lakeByCat: Object.fromEntries(aCats.map(cat => [cat, lakeAllPass(cat)])),
  supplyReceipts: SUPPLY.SHEETS.map(s => supplyReceipt(s.sheetId)),
  supplyReadbackByCat: Object.fromEntries(aCats.map(cat => [cat, supplyAllPass(cat)])),
});
const acceptanceReceipt = (sheetId, over = {}) => ({ sheetId, ruler: 'commander', decision: 'approve', conditions: [],
  ruledAt: '2026-12-23T15:00:00+08:00', letterRef: `SIM-${sheetId}`, ...over });
const allAcceptance = () => PROPOSED_SHEETS.map(s => acceptanceReceipt(s.sheetId));
const allAcceptReadback = () => Object.fromEntries(aCats.map(cat => [cat, acceptAllPass(cat)]));

export function judgeAcceptance(sheetId, results = {}) {
  const sheet = PROPOSED_SHEETS.find(s => s.sheetId === sheetId);
  if (!sheet) return { state: 'unknown-acceptance-sheet', executable: false };
  const vals = sheet.readback.map(r => ({ ...r, v: results[r.id] }));
  if (vals.some(x => x.v === 'fail' && x.fatal)) return { state: 'rollback-required', executable: false };
  if (vals.some(x => x.v === 'fail')) return { state: 'fix-and-reread', executable: false };
  if (vals.some(x => x.v !== 'pass')) return { state: 'incomplete', executable: false };
  return { state: 'ready-to-close-candidate', executable: false };
}

// 十三段链后三段闸（纯函数，提案语义待裁）：不真验收，只判每类卡在哪一段；销账候选≠已销账
export function evaluateAcceptance({ lakeByCat = {}, supplyReceipts = [], supplyReadbackByCat = {},
  acceptanceReceipts = [], acceptanceReadbackByCat = {}, registrar = 'liudi-s3' } = {}) {
  const errs = [];
  if (registrar === 'commander' || registrar === 'james') errs.push(`registrar-is-ruler:${registrar}`);
  const seenSheet = new Set(), seenRef = new Set();
  for (const r of acceptanceReceipts) {
    if (hasCred(r)) errs.push(`credential-key:${r.sheetId}`);
    if (!PROPOSED_SHEETS.some(s => s.sheetId === r.sheetId)) errs.push(`unknown-acceptance-sheet:${r.sheetId}`);
    if (seenSheet.has(r.sheetId)) errs.push(`duplicate-acceptance-receipt:${r.sheetId}`); seenSheet.add(r.sheetId);
    if (r.letterRef && seenRef.has(r.letterRef)) errs.push(`shared-letterRef:${r.letterRef}`); if (r.letterRef) seenRef.add(r.letterRef);
    if (r.claimedClosed || r.claimedAccepted) errs.push(`claim-close-not-allowed:${r.sheetId}`);
  }
  const supply = SUPPLYPRE.evaluateSupply({ lakeByCat, supplyReceipts, supplyReadbackByCat, registrar });
  if (!supply.valid) errs.push(...supply.errs.map(e => `supply:${e}`));
  const supplyByCat = Object.fromEntries(supply.perCat.map(c => [c.cat, c]));
  const perCat = CATS.map(({ cat, wave, supplySheet, acceptanceSheet }) => {
    const base = { cat, wave, supplySheet, acceptanceSheet, executable: false, accepted: false, supplied: false, charging: false };
    if (!acceptanceSheet) return { ...base, state: 'unknown-acceptance-sheet' };
    if (supplyByCat[cat]?.supplyJudgeState !== 'ready-for-acceptance-gate')
      return { ...base, state: 'blocked-supply-judgment', supplyState: supplyByCat[cat]?.state ?? null, supplyJudgeState: supplyByCat[cat]?.supplyJudgeState ?? null };
    const rec = acceptanceReceipts.find(r => r.sheetId === acceptanceSheet);
    if (!rec) return { ...base, state: 'ready-for-acceptance-ruling' };
    if (rec.ruler !== 'commander') return { ...base, state: 'blocked-wrong-ruler-seat' };
    if (rec.decision !== 'approve' || (rec.conditions ?? []).length) return { ...base, state: 'blocked-conditional-or-not-approved' };
    const judge = judgeAcceptance(acceptanceSheet, acceptanceReadbackByCat[cat] ?? {});
    return { ...base, state: 'ready-for-approval-channel', acceptanceJudgeState: judge.state };
  });
  const count = st => perCat.filter(c => c.state === st).length;
  const judgeCount = st => perCat.filter(c => c.acceptanceJudgeState === st).length;
  const ok = errs.length === 0;
  return { valid: ok, errs, perCat,
    blockedSupplyJudgment: count('blocked-supply-judgment'),
    unknownAcceptanceSheet: count('unknown-acceptance-sheet'),
    readyForAcceptanceRuling: count('ready-for-acceptance-ruling'),
    blockedWrongRulerSeat: count('blocked-wrong-ruler-seat'),
    blockedConditional: count('blocked-conditional-or-not-approved'),
    readyForApprovalChannel: ok ? count('ready-for-approval-channel') : 0,
    acceptanceJudgeIncomplete: judgeCount('incomplete'),
    acceptanceRollbackRequired: judgeCount('rollback-required'),
    acceptanceFixAndReread: judgeCount('fix-and-reread'),
    readyToCloseCandidate: ok ? judgeCount('ready-to-close-candidate') : 0,
    captureAllowed: false, inLake: false, supplied: false, charging: false, accepted: false, price: null, executable: false };
}

export function buildPackage() {
  const full = fullSupplyInput();
  const scenes = {
    empty: evaluateAcceptance(),
    supplyFullOnly: evaluateAcceptance(full),
    acceptanceReceiptsOnly: evaluateAcceptance({ acceptanceReceipts: allAcceptance() }),
    fullPlusAcceptance: evaluateAcceptance({ ...full, acceptanceReceipts: allAcceptance() }),
    acceptReadbackOnly: evaluateAcceptance({ acceptanceReadbackByCat: allAcceptReadback() }),
    fullPlusAcceptReadback: evaluateAcceptance({ ...full, acceptanceReceipts: allAcceptance(), acceptanceReadbackByCat: allAcceptReadback() }),
    fatalAcceptFail: evaluateAcceptance({ ...full, acceptanceReceipts: allAcceptance(), acceptanceReadbackByCat: { ...allAcceptReadback(), 10: withFail(acceptAllPass(10), true) } }),
    minorAcceptFail: evaluateAcceptance({ ...full, acceptanceReceipts: allAcceptance(), acceptanceReadbackByCat: { ...allAcceptReadback(), 10: withFail(acceptAllPass(10), false) } }),
    duplicateAcceptance: evaluateAcceptance({ ...full, acceptanceReceipts: [...allAcceptance(), acceptanceReceipt('V10', { letterRef: 'SIM-V10-B' })] }),
    sharedLetter: evaluateAcceptance({ ...full, acceptanceReceipts: allAcceptance().map(r => ({ ...r, letterRef: 'SIM-SAME' })) }),
    registrarIsCommander: evaluateAcceptance({ ...full, acceptanceReceipts: allAcceptance(), registrar: 'commander' }),
    unknownAcceptanceSheet: evaluateAcceptance({ acceptanceReceipts: [acceptanceReceipt('V1')] }),
    conditionsPending: evaluateAcceptance({ ...full, acceptanceReceipts: [acceptanceReceipt('V10', { conditions: ['待补'] })] }),
    jamesRulerOnAcceptance: evaluateAcceptance({ ...full, acceptanceReceipts: [acceptanceReceipt('V10', { ruler: 'james' })] }),
    selfAcceptance: evaluateAcceptance({ ...full, acceptanceReceipts: [acceptanceReceipt('V10', { ruler: 'liudi-s3' })] }),
    credentialKey: evaluateAcceptance({ acceptanceReceipts: [{ ...acceptanceReceipt('V10'), token: 'x' }] }),
    claimClosed: evaluateAcceptance({ ...full, acceptanceReceipts: [{ ...acceptanceReceipt('V10'), claimedClosed: true }] }),
  };
  const slim = s => ({ valid: s.valid, errs: s.errs, blockedSupplyJudgment: s.blockedSupplyJudgment,
    unknownAcceptanceSheet: s.unknownAcceptanceSheet, readyForAcceptanceRuling: s.readyForAcceptanceRuling,
    blockedWrongRulerSeat: s.blockedWrongRulerSeat, blockedConditional: s.blockedConditional,
    readyForApprovalChannel: s.readyForApprovalChannel, acceptanceJudgeIncomplete: s.acceptanceJudgeIncomplete,
    acceptanceRollbackRequired: s.acceptanceRollbackRequired, acceptanceFixAndReread: s.acceptanceFixAndReread,
    readyToCloseCandidate: s.readyToCloseCandidate, captureAllowed: s.captureAllowed, inLake: s.inLake,
    supplied: s.supplied, charging: s.charging, accepted: s.accepted, price: s.price });
  const upstreamSupplyPre = SUPPLYPRE.buildPackage();
  const p = {
    title: '采集验收闸前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    catsTotal: CATS.length, proposedAcceptanceSheets: PROPOSED_SHEETS.length, acceptanceSheetsOnFile: 0,
    aWaveCats: aCats, noAcceptanceSheetCats: CATS.filter(c => !c.acceptanceSheet).map(c => c.cat),
    chainStages: [...upstreamSupplyPre.chainStages, '验收闸单(提案)', '验收闸回执', '验收回读'],
    trueReceiptsOnFile: 0, trueAcceptanceReadyCats: 0,
    perCat: scenes.empty.perCat,
    sceneSummary: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, slim(v)])),
    upstreamSupplyPrecondition: { valid: SUPPLYPRE.validate(upstreamSupplyPre).length === 0, verdict: upstreamSupplyPre.verdict, supplySheets: upstreamSupplyPre.supplySheetsOnFile },
    verdict: 'none-ready-for-acceptance',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, closed: false,
    ruling: null,
    nextStep: '待指挥官裁：A波6类验收闸单立单时点与序、B/C波11类验收单立单序、验收回读判据与销账候选关闭口径；涉钱/商用/售卖面升James，裁前不验收不销账不供数不收费',
  };
  p.fingerprint = hash(JSON.stringify({ ...p, fingerprint: undefined }));
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.catsTotal !== 17 || p.proposedAcceptanceSheets !== 6 || p.acceptanceSheetsOnFile !== 0) errs.push('totals-drift');
  if (p.noAcceptanceSheetCats?.length !== 11) errs.push('no-sheet-drift');
  if (p.trueReceiptsOnFile !== 0 || p.trueAcceptanceReadyCats !== 0) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.inLake !== false || p.supplied !== false || p.charging !== false || p.price !== null) errs.push('true-numbers-drift');
  if (p.registered || p.captured || p.paid || p.executed || p.dispatched || p.deployed || p.accepted || p.closed) errs.push('boundary-drift');
  if (p.ruling !== null || p.verdict !== 'none-ready-for-acceptance') errs.push('verdict-drift');
  if (!p.upstreamSupplyPrecondition?.valid) errs.push('upstream-drift');
  for (const [k, v] of Object.entries(fresh.sceneSummary))
    if (JSON.stringify(p.sceneSummary?.[k]) !== JSON.stringify(v)) errs.push(`scene-drift:${k}`);
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集验收闸前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：验收就绪 **0/17**，完整三锁 0/17，登记 0/83，captureAllowed=false，supplied=false，charging=false，accepted=false，price=null。\n\n- 十三段链：${p.chainStages.join(' → ')}\n- 验收闸单在册 ${p.acceptanceSheetsOnFile} 单，提案 ${p.proposedAcceptanceSheets} 单（A波 cat${p.aWaveCats.join('/')}，未立单），无单 ${p.noAcceptanceSheetCats.length} 类（cat${p.noAcceptanceSheetCats.join('/')}）全 \`unknown-acceptance-sheet\`\n- 真状态：回执 0，A波6类全 \`blocked-supply-judgment\`\n- 模拟：供数全链全过→呈验收裁6、批准通道0；只批验收不跳供数判定→挡6；全链+验收回执→批准通道6（≠已验收）；再加验收回读全过→销账候选6（≠已销账，accepted/supplied/charging仍false）\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--accept', '--close', '--supply', '--lake', '--capture', '--register'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不验收不销账不供数不入湖不首抓不登记'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-acceptance-gate-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-acceptance-gate-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, proposedSheets: p.proposedAcceptanceSheets, sheetsOnFile: p.acceptanceSheetsOnFile, noSheet: p.noAcceptanceSheetCats.length, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
