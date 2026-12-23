// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 七层前置包真调用聚合（17类登记步总对账/回执登记台/回执派发序/首抓闸总包/样本入湖闸/供数闸/验收闸/销账关闭闸）；只读本地，不销账不验收不供数不入湖不首抓不登记不注册不付费不询价不部署不调API不发信
// ③输出: 采集全链总对账前置包——十五段链逐段单据台账（在册/提案分账）+17类逐类前沿段+七层判定对版+端到端模拟（全回执模拟也只A波6类到销账记录候选≠已销账，B/C波11类无单恒挡）
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真回执0、全链就绪0/17、完整三锁0/17、登记0/83、captureAllowed/inLake/supplied/charging/accepted/closed=false如实标，总对账齐≠已销账≠已验收≠已售卖
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as REGSTEP from './sansuo-seventeen-registration-step-reconcile-core.mjs';
import * as REGISTRY from './sansuo-seventeen-receipt-registry-precondition-core.mjs';
import * as DISPATCH from './sansuo-receipt-dispatch-order-precondition-core.mjs';
import * as FCG from './sansuo-first-capture-gate-precondition-total-core.mjs';
import * as LAKEPRE from './sansuo-sample-lake-gate-precondition-core.mjs';
import * as SUPPLYPRE from './sansuo-supply-gate-precondition-core.mjs';
import * as ACCPRE from './sansuo-acceptance-gate-precondition-core.mjs';
import * as CLOSEPRE from './sansuo-close-gate-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);

export function buildPackage() {
  const regstep = REGSTEP.buildReconcile();
  const registry = REGISTRY.buildPackage();
  const dispatch = DISPATCH.buildPackage();
  const fcg = FCG.buildPackage();
  const lake = LAKEPRE.buildPackage();
  const supply = SUPPLYPRE.buildPackage();
  const acc = ACCPRE.buildPackage();
  const close = CLOSEPRE.buildPackage();
  const layers = [
    { layer: '登记步总对账', verdict: regstep.verdict, valid: REGSTEP.validate(regstep).length === 0, cats: regstep.cats.length, ready: regstep.readyCount, totalSteps: regstep.totalSteps },
    { layer: '回执登记台', verdict: registry.verdict, valid: REGISTRY.validate(registry).length === 0, cats: registry.catsTotal, sheets: registry.sheetsTotal, items: registry.itemsTotal, ready: registry.registrationReadyCats },
    { layer: '回执派发序', verdict: dispatch.verdict, valid: DISPATCH.validate(dispatch).length === 0, cats: dispatch.catsTotal, batches: dispatch.batchesTotal, planValid: dispatch.planValid, ready: dispatch.registrationReadyCats },
    { layer: '首抓闸', verdict: fcg.verdict, valid: FCG.validate(fcg).length === 0, cats: fcg.catsTotal, sheetsOnFile: fcg.captureSheetsOnFile, ready: fcg.trueCaptureReadyCats },
    { layer: '样本入湖闸', verdict: lake.verdict, valid: LAKEPRE.validate(lake).length === 0, cats: lake.catsTotal, sheetsOnFile: lake.lakeSheetsOnFile, ready: lake.trueLakeReadyCats },
    { layer: '供数闸', verdict: supply.verdict, valid: SUPPLYPRE.validate(supply).length === 0, cats: supply.catsTotal, sheetsOnFile: supply.supplySheetsOnFile, ready: supply.trueSupplyReadyCats },
    { layer: '验收闸', verdict: acc.verdict, valid: ACCPRE.validate(acc).length === 0, cats: acc.catsTotal, sheetsOnFile: acc.acceptanceSheetsOnFile, proposedSheets: acc.proposedAcceptanceSheets, ready: acc.trueAcceptanceReadyCats },
    { layer: '销账关闭闸', verdict: close.verdict, valid: CLOSEPRE.validate(close).length === 0, cats: close.catsTotal, sheetsOnFile: close.closeSheetsOnFile, proposedSheets: close.proposedCloseSheets, ready: close.trueCloseReadyCats },
  ];
  // 单据台账：在册单（登记20+首抓6+入湖6+供数6）与提案单（验收6+关闭6）分账，提案不冒充在册
  const sheetLedger = {
    registrationSheets: registry.sheetsTotal, registrationItems: registry.itemsTotal,
    captureSheetsOnFile: fcg.captureSheetsOnFile, lakeSheetsOnFile: lake.lakeSheetsOnFile,
    supplySheetsOnFile: supply.supplySheetsOnFile,
    acceptanceSheetsOnFile: acc.acceptanceSheetsOnFile, proposedAcceptanceSheets: acc.proposedAcceptanceSheets,
    closeSheetsOnFile: close.closeSheetsOnFile, proposedCloseSheets: close.proposedCloseSheets,
  };
  sheetLedger.onFileTotal = sheetLedger.registrationSheets + sheetLedger.captureSheetsOnFile + sheetLedger.lakeSheetsOnFile + sheetLedger.supplySheetsOnFile + sheetLedger.acceptanceSheetsOnFile + sheetLedger.closeSheetsOnFile;
  sheetLedger.proposedTotal = sheetLedger.proposedAcceptanceSheets + sheetLedger.proposedCloseSheets;
  sheetLedger.grandTotal = sheetLedger.onFileTotal + sheetLedger.proposedTotal;
  // 逐类前沿：真回执0，全17类前沿同在第一段登记回执；下游单据覆盖分账（A波6类有下游单、B/C波11类无单）
  const perCat = CLOSEPRE.CATS.map(c => ({
    cat: c.cat, wave: c.wave, frontierStage: '登记回执', frontierIndex: 1,
    downstreamSheets: c.closeSheet ? 'A波全链有单(首抓/入湖/供数在册+验收/关闭提案)' : 'B/C波下游无单',
    closeSheet: c.closeSheet, state: c.closeSheet ? 'blocked-registration-receipt' : 'blocked-registration-receipt+unknown-downstream-sheet',
    executable: false, accepted: false, closed: false,
  }));
  // 端到端模拟（SIM-ONLY）：登记20单全批→登记就绪仅A波6；关闭层全链模拟→销账记录候选6≠已销账
  const simRegistryAll = REGISTRY.evaluate(REGISTRY.SHEETS.map(s => REGISTRY.simReceipt(s.sheetId)));
  const scenes = {
    registryAllApproved: { ruledSheets: simRegistryAll.ruledSheets, readySheets: simRegistryAll.readySheets,
      registrationReadyCats: simRegistryAll.registrationReadyCats, calibreReadyCats: simRegistryAll.calibreReadyCats,
      captureAllowed: simRegistryAll.captureAllowed, executable: simRegistryAll.executable },
    closeEmpty: close.sceneSummary.empty,
    closeAcceptanceFullOnly: close.sceneSummary.acceptanceFullOnly,
    closeFullPlusCloseReadback: close.sceneSummary.fullPlusCloseReadback,
  };
  const p = {
    title: '采集全链总对账前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    catsTotal: 17, chainStages: close.chainStages, chainStageCount: close.chainStages.length,
    layers, layersValid: layers.filter(l => l.valid).length, layersTotal: layers.length,
    sheetLedger, perCat,
    aWaveCats: close.aWaveCats, noDownstreamSheetCats: close.noCloseSheetCats,
    frontierStageCounts: { '登记回执': perCat.length },
    trueReceiptsOnFile: 0, trueFullChainReadyCats: 0, scenes,
    verdict: 'none-ready-full-chain',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, closed: false,
    ruling: null,
    nextStep: '待指挥官裁：全链派发/立单总序（登记20单七批派发、验收/关闭提案单立单、B/C波11类下游单立单序）；C波三路与G10询价、涉钱/商用/售卖面升James，裁前不销账不验收不供数不收费',
  };
  p.fingerprint = hash(JSON.stringify({ ...p, fingerprint: undefined }));
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.catsTotal !== 17 || p.chainStageCount !== 15) errs.push('chain-drift');
  if (p.layersValid !== p.layersTotal || p.layersTotal !== 8) errs.push('layers-drift');
  if (p.layers?.some(l => l.cats !== 17 || l.ready !== 0)) errs.push('layer-ready-drift');
  const s = p.sheetLedger ?? {};
  if (s.onFileTotal !== 38 || s.proposedTotal !== 12 || s.grandTotal !== 50) errs.push('sheet-ledger-drift');
  if (p.perCat?.length !== 17 || p.perCat.some(c => c.frontierIndex !== 1 || c.accepted || c.closed)) errs.push('percat-drift');
  if (p.aWaveCats?.length !== 6 || p.noDownstreamSheetCats?.length !== 11) errs.push('wave-drift');
  if (p.trueReceiptsOnFile !== 0 || p.trueFullChainReadyCats !== 0) errs.push('true-state-drift');
  if (p.scenes?.registryAllApproved?.registrationReadyCats !== 6 || p.scenes?.closeFullPlusCloseReadback?.readyForCloseRecordCandidate !== 6) errs.push('scene-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.inLake !== false || p.supplied !== false || p.charging !== false || p.price !== null) errs.push('true-numbers-drift');
  if (p.registered || p.captured || p.paid || p.executed || p.dispatched || p.deployed || p.accepted || p.closed) errs.push('boundary-drift');
  if (p.ruling !== null || p.verdict !== 'none-ready-full-chain') errs.push('verdict-drift');
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集全链总对账前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：全链就绪 **0/17**，完整三锁 0/17，登记 0/83，captureAllowed=false，supplied=false，charging=false，accepted=false，closed=false，price=null。\n\n- 十五段链：${p.chainStages.join(' → ')}\n- 八层前置包对版 ${p.layersValid}/${p.layersTotal}，逐层就绪全0：${p.layers.map(l => `${l.layer}=${l.verdict}`).join('；')}\n- 单据台账：在册 ${p.sheetLedger.onFileTotal} 单（登记${p.sheetLedger.registrationSheets}单${p.sheetLedger.registrationItems}项+首抓${p.sheetLedger.captureSheetsOnFile}+入湖${p.sheetLedger.lakeSheetsOnFile}+供数${p.sheetLedger.supplySheetsOnFile}），提案 ${p.sheetLedger.proposedTotal} 单（验收${p.sheetLedger.proposedAcceptanceSheets}+关闭${p.sheetLedger.proposedCloseSheets}，未立单不冒充在册），合计 ${p.sheetLedger.grandTotal} 单\n- 逐类前沿：真回执0，全17类同卡第一段登记回执；A波6类（cat${p.aWaveCats.join('/')}）下游有单，B/C波11类（cat${p.noDownstreamSheetCats.join('/')}）下游无单\n- 端到端模拟（SIM-ONLY）：登记20单全批→登记就绪仅A波6类；关闭层全链全过→销账记录候选6（≠已销账，accepted/closed/supplied/charging仍false）\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--close', '--accept', '--supply', '--lake', '--capture', '--register', '--dispatch'].some(f => process.argv.includes(f))) { console.error('拒绝：只读总对账不销账不验收不供数不入湖不首抓不登记不派发'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-full-chain-total-reconciliation-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-full-chain-total-reconciliation-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, layers: `${p.layersValid}/${p.layersTotal}`, sheets: p.sheetLedger, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
