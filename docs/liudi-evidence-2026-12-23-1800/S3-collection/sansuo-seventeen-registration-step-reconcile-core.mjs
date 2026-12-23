// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 12类(A/B波)+C波五类登记步序总对账 buildReconcile/validate 真调用；只读本地，不登记不首抓不注册不付费不询价不部署不调API
// ③输出: 17类登记步序总对账——三波闸层差(A有R单blocked/B无R-C单unknown/C无R单unknown+James三路挡登记)/回执全缺/步态总分布/James缺口总分账(挡登记 vs 只挡商用面)+跨波对版
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；C波三路与询价升James，A/B涉钱不挡登记前置
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，17类全not-ready不冒充可登记
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from './sansuo-twelve-registration-step-reconcile-core.mjs';
import * as C from './sansuo-c-wave-registration-step-reconcile-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildReconcile() {
  const t = T.buildReconcile(), c = C.buildReconcile();
  const rows = [...t.rows, ...c.rows.map(r => ({ ...r, stepsAllCommander: false }))];
  const stateCounts = {};
  for (const r of rows) for (const s of r.states) stateCounts[s] = (stateCounts[s] || 0) + 1;
  const frontierCounts = {};
  for (const r of rows) frontierCounts[r.frontier.state] = (frontierCounts[r.frontier.state] || 0) + 1;
  const evidenceFiles = rows.map(r => `sansuo-cat${r.cat}-registration-step-precondition-evidence-2026-12-23.md`);
  return {
    operator: 'liudi-s3', organ: 'collection+总线', waves: ['A', 'B', 'C'],
    twelve: { cats: t.cats, totalSteps: t.totalSteps, readyCount: t.readyCount, noReceiptCount: t.noReceiptCount, capGateBlockedCount: t.capGateBlockedCount, capGateUnknownCount: t.capGateUnknownCount, jamesGapTotal: t.jamesGapTotal, jamesBlockingRegistration: t.jamesBlockingRegistration, valid: T.validate(t).length === 0 },
    cWave: { cats: c.rows.map(r => r.cat), totalSteps: c.totalSteps, readyCount: c.readyCount, noReceiptCount: c.noReceiptCount, noSheetCount: c.noSheetCount, capGateUnknownCount: c.capGateUnknownCount, jamesGapTotal: c.jamesGapTotal, jamesBlockingRegistration: c.jamesBlockingRegistration, jamesBuyRouteOnly: c.jamesBuyRouteOnly, threeRouteRuledTotal: c.threeRouteRuledTotal, threeRouteItemsTotal: c.threeRouteItemsTotal, valid: C.validate(c).length === 0 },
    rows, cats: rows.map(r => r.cat),
    readyCount: rows.filter(r => r.verdict !== 'not-ready-for-registration-step').length,
    totalSteps: rows.reduce((s, r) => s + r.steps, 0), stateCounts, frontierCounts,
    noReceiptCount: rows.filter(r => r.noReceipt === 'invalid-receipt').length,
    capGateBlockedCount: rows.filter(r => r.capGateState === 'blocked-registration-readback').length,
    capGateUnknownCount: rows.filter(r => r.capGateState === 'unknown-sheet').length,
    jamesGapTotal: rows.reduce((s, r) => s + r.jamesGaps.length, 0),
    jamesBlockingRegistration: rows.reduce((s, r) => s + r.jamesGaps.filter(g => g.blocksRegistration).length, 0),
    jamesNonBlocking: rows.reduce((s, r) => s + r.jamesGaps.filter(g => !g.blocksRegistration).length, 0),
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'none-ready-for-registration-step',
    nextStep: '指挥官裁17类登记开步序分波定版：A波先行、B波口径分波裁并先立R/C单、C波步3-7备料派工与步8立R单时点；17类回执全缺；James裁C波五类三路取舍(已裁0/20，G1挡登记开单5项、cat4另定主源不双买)，A/B涉钱15项与C波G10询价5项不挡登记前置、只挡商用/买授权面，裁前不询价不付款不首抓',
  };
}

export function validate(r = buildReconcile()) {
  const errs = [];
  if (r.rows.length !== 17) errs.push('rows!=17');
  if (JSON.stringify(r.cats) !== JSON.stringify([10,12,16,5,8,15,1,17,7,9,11,13,2,3,4,6,14])) errs.push('seventeen-cats');
  if (new Set(r.cats).size !== 17 || JSON.stringify([...r.cats].sort((a,b)=>a-b)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17])) errs.push('cats-not-1to17');
  if (!r.twelve.valid || !r.cWave.valid) errs.push('wave-invalid');
  if (r.twelve.totalSteps !== 120 || r.cWave.totalSteps !== 50) errs.push('wave-steps');
  for (const row of r.rows) {
    if (row.verdict !== 'not-ready-for-registration-step') errs.push(`cat${row.cat}-verdict`);
    if (row.auditVerdict !== 'not-ready-for-first-capture') errs.push(`cat${row.cat}-audit-verdict`);
    if (!row.packageValid) errs.push(`cat${row.cat}-package-invalid`);
    if (row.steps !== 10 || !row.stepSeqOk) errs.push(`cat${row.cat}-steps`);
    if (row.wave !== 'C' && !row.stepsAllCommander) errs.push(`cat${row.cat}-ab-rulers`);
    if (row.wave === 'C' && JSON.stringify(row.stepRulers) !== JSON.stringify(['James','James','commander','commander','commander','commander','commander','commander','commander','commander'])) errs.push(`cat${row.cat}-c-rulers`);
    if (row.states.length !== 10 || row.states.some(s => s === 'executed' || s === 'done')) errs.push(`cat${row.cat}-states`);
    if (row.noReceipt !== 'invalid-receipt') errs.push(`cat${row.cat}-receipt`);
    if (row.wave === 'A' && row.capGateState !== 'blocked-registration-readback') errs.push(`cat${row.cat}-a-cap-gate`);
    if (row.wave !== 'A' && row.capGateState !== 'unknown-sheet') errs.push(`cat${row.cat}-bc-cap-gate`);
    if (row.simulatedCaptureAllowed !== false) errs.push(`cat${row.cat}-simulated-capture`);
    for (const g of row.jamesGaps) {
      if (g.ruler !== 'James') errs.push(`cat${row.cat}-james-ruler-${g.id}`);
      if (row.wave !== 'C' && g.blocksRegistration !== false) errs.push(`cat${row.cat}-ab-james-blocks-${g.id}`);
    }
    if (row.wave === 'C' && JSON.stringify(row.jamesGaps.map(g => [g.id, g.blocksRegistration])) !== JSON.stringify([['G1', true], ['G10', false]])) errs.push(`cat${row.cat}-c-james-gaps`);
    if (row.completeThreeLocks !== '0/17' || row.registration !== '0/83') errs.push(`cat${row.cat}-true-numbers`);
    if (row.captureAllowed || row.registered || row.captured || row.paid || row.executed || row.accepted) errs.push(`cat${row.cat}-false-flag`);
    if (row.ruling !== null) errs.push(`cat${row.cat}-ruling`);
  }
  if (r.readyCount !== 0) errs.push('readyCount!=0');
  if (r.totalSteps !== 170 || r.totalSteps !== r.twelve.totalSteps + r.cWave.totalSteps) errs.push('totalSteps');
  const recount = {};
  for (const row of r.rows) for (const s of row.states) recount[s] = (recount[s] || 0) + 1;
  if (JSON.stringify(recount) !== JSON.stringify(r.stateCounts)) errs.push('stateCounts');
  if (Object.values(r.stateCounts).reduce((s, n) => s + n, 0) !== 170) errs.push('stateCounts-sum');
  if (JSON.stringify(r.frontierCounts) !== JSON.stringify({ 'pending-ruling': 1, 'pending-evidence': 1, 'draft-unruled': 9, 'order-pending': 1, 'awaiting-james-three-route': 5 })) errs.push('frontierCounts');
  if (r.noReceiptCount !== 17) errs.push('noReceiptCount!=17');
  if (r.capGateBlockedCount !== 6 || r.capGateUnknownCount !== 11) errs.push('cap-gate-split');
  if (r.jamesGapTotal !== 25 || r.jamesGapTotal !== r.twelve.jamesGapTotal + r.cWave.jamesGapTotal) errs.push('jamesGapTotal');
  if (r.jamesBlockingRegistration !== 5 || r.jamesNonBlocking !== 20) errs.push('james-split');
  if (r.cWave.threeRouteRuledTotal !== 0 || r.cWave.threeRouteItemsTotal !== 20) errs.push('three-route-total');
  if (r.evidencePresent !== 17 || r.evidencePresent !== r.evidenceFiles.length) errs.push('evidence-missing');
  if (r.completeThreeLocks !== '0/17' || r.registration !== '0/83') errs.push('true-numbers');
  if (r.captureAllowed || r.registered || r.captured || r.paid || r.executed || r.dispatched || r.deployed || r.accepted) errs.push('false-flag');
  if (r.ruling !== null) errs.push('ruling');
  if (r.verdict !== 'none-ready-for-registration-step') errs.push('verdict');
  return errs;
}

export function renderPage(r = buildReconcile()) {
  const lines = [
    '# S3 采集17类登记步序总对账（2026-12-23，未发送，待指挥官验收）', '',
    `判定：**${r.verdict}**——17类全 not-ready，无一可开登记步。完整三锁 ${r.completeThreeLocks}、登记 ${r.registration}、captureAllowed=false。`, '',
    '| 波 | 类 | 步数 | 前沿态 | 首抓闸 | James缺口 |',
    '|---|---|---|---|---|---|',
    ...r.rows.map(x => `| ${x.wave} | cat${x.cat} ${x.name} | ${x.steps} | ${x.frontier.state} | ${x.capGateState} | ${x.jamesGaps.map(g => g.id + (g.blocksRegistration ? '(挡登记)' : '')).join('/')} |`),
    '',
    `总账：步序共 ${r.totalSteps} 步（17类×10，12类${r.twelve.totalSteps}+C波${r.cWave.totalSteps}）；回执全缺 ${r.noReceiptCount}/17；闸层分账：A波有R单 blocked-registration-readback ${r.capGateBlockedCount}/6、B/C波无R单 unknown-sheet ${r.capGateUnknownCount}/11（登记≠首抓，无单不模拟全过）；前沿分布 ${Object.entries(r.frontierCounts).map(([k,v])=>`${k}=${v}`).join('，')}；C波三路已裁 ${r.cWave.threeRouteRuledTotal}/${r.cWave.threeRouteItemsTotal}；James缺口 ${r.jamesGapTotal} 项=挡登记开单 ${r.jamesBlockingRegistration} 项(C波G1)+不挡登记 ${r.jamesNonBlocking} 项(A/B涉钱15+C波G10询价5，只挡商用/买授权面)；证据在册 ${r.evidencePresent}/17。`,
    `步态分布：${Object.entries(r.stateCounts).map(([k, v]) => `${k}=${v}`).join('，')}。`,
    '', `下一步：${r.nextStep}`, '',
    '诚实边界：总对账齐≠可登记≠可首抓≠三锁齐；备料齐≠登记，公开可看≠可采集再分发，爬虫路线永不启用，半锁明示不冒充完整三锁，ruling=null。',
  ];
  return lines.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--capture') || process.argv.includes('--register') || process.argv.includes('--send')) { console.error('refused: read-only reconcile, no registration no capture'); process.exit(2); }
  const r = buildReconcile(); const errs = validate(r);
  console.log(JSON.stringify({ verdict: r.verdict, totalSteps: r.totalSteps, ready: r.readyCount, noReceipt: r.noReceiptCount, capBlocked: r.capGateBlockedCount, capUnknown: r.capGateUnknownCount, jamesGaps: r.jamesGapTotal, jamesBlocking: r.jamesBlockingRegistration, frontierCounts: r.frontierCounts, errs }, null, 1));
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-seventeen-registration-step-reconcile-status-2026-12-23.json'), JSON.stringify(r, null, 1));
    writeFileSync(join(HERE, 'sansuo-seventeen-registration-step-reconcile-page-2026-12-23.md'), renderPage(r));
    console.log('written status+page');
  }
  if (errs.length) process.exit(1);
}
