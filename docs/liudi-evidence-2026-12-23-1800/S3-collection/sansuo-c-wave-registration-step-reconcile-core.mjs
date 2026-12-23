// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: C波五类cat2/3/4/6/14登记步序前置包 buildPackage/validate 真调用；只读本地，不登记不首抓不注册不付费不询价不部署不调API
// ③输出: C波五类登记步序总对账——逐类十步态/前沿步/James三路回执结构/R单与首抓闸/James缺口分账(G1挡登记 vs G10只挡买授权路)+跨包对版
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍与询价升James，步3-8备料派工归指挥官
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，五类全not-ready不冒充可登记
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as P2 from './sansuo-cat2-registration-step-precondition-core.mjs';
import * as P3 from './sansuo-cat3-registration-step-precondition-core.mjs';
import * as P4 from './sansuo-cat4-registration-step-precondition-core.mjs';
import * as P6 from './sansuo-cat6-registration-step-precondition-core.mjs';
import * as P14 from './sansuo-cat14-registration-step-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const MODS = [P2, P3, P4, P6, P14]; // C波序：James商用三路波

export function buildReconcile() {
  const pkgs = MODS.map(m => m.buildPackage());
  const rows = pkgs.map((p, i) => {
    const ck = `c${p.cat}`;
    return {
      cat: p.cat, name: p.name, wave: p.wave,
      verdict: p.verdict, auditVerdict: p.auditVerdict, auditGaps: p.auditGaps,
      steps: p.steps.length,
      stepSeqOk: JSON.stringify(p.steps.map(s => s.seq)) === JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
      stepRulers: p.steps.map(s => s.ruler),
      frontier: { seq: p.steps[0].seq, step: p.steps[0].step, state: p.steps[0].state, ruler: p.steps[0].ruler },
      states: p.steps.map(s => s.state),
      threeRouteItems: p[`${ck}Items`], threeRouteRuled: p[`${ck}Ruled`], threeRouteRuler: p[`${ck}Ruler`],
      receiptSteps: p.steps.filter(s => s.state === 'no-receipt-on-file').map(s => s.seq),
      noReceipt: p.gates.noReceipt,
      hasRegistrationSheet: p[`hasR${p.cat}`], hasCaptureGate: p.hasCaptureGate,
      registrationSheetStep: p.steps[7].state,
      readbackGate: p.gates[`r${p.cat}Readback`], readbackExecutable: p.gates[`r${p.cat}Executable`],
      capGateState: p.gates.captureGate, capExecutable: p.gates.captureGateExecutable,
      simulatedAllPass: p.gates.simulatedAllPass, simulatedCaptureAllowed: p.gates.simulatedCaptureAllowed,
      jamesGaps: p.jamesGaps.map(g => ({ id: g.id, ruler: g.ruler, blocksRegistration: g.blocksRegistration })),
      packageValid: MODS[i].validate(p).length === 0,
      evidencePresent: p.evidencePresent, evidenceTotal: p.evidenceFiles.length,
      completeThreeLocks: p.completeThreeLocks, registration: p.registration,
      captureAllowed: p.captureAllowed, registered: p.registered, captured: p.captured,
      paid: p.paid, executed: p.executed, accepted: p.accepted, ruling: p.ruling,
      nextStep: p.nextStep,
    };
  });
  const stateCounts = {};
  for (const r of rows) for (const s of r.states) stateCounts[s] = (stateCounts[s] || 0) + 1;
  const evidenceFiles = rows.map(r => `sansuo-cat${r.cat}-registration-step-precondition-evidence-2026-12-23.md`);
  return {
    operator: 'liudi-s3', organ: 'collection+总线', wave: 'C',
    rows,
    readyCount: rows.filter(r => r.verdict !== 'not-ready-for-registration-step').length,
    totalSteps: rows.reduce((s, r) => s + r.steps, 0),
    stateCounts,
    frontierState: 'awaiting-james-three-route',
    threeRouteRuledTotal: rows.reduce((s, r) => s + Number(r.threeRouteRuled.split('/')[0]), 0),
    threeRouteItemsTotal: rows.reduce((s, r) => s + r.threeRouteItems, 0),
    noReceiptCount: rows.filter(r => r.noReceipt === 'invalid-receipt').length,
    noSheetCount: rows.filter(r => !r.hasRegistrationSheet && r.registrationSheetStep === 'no-registration-sheet').length,
    capGateUnknownCount: rows.filter(r => r.capGateState === 'unknown-sheet').length,
    jamesGapTotal: rows.reduce((s, r) => s + r.jamesGaps.length, 0),
    jamesBlockingRegistration: rows.reduce((s, r) => s + r.jamesGaps.filter(g => g.blocksRegistration).length, 0),
    jamesBuyRouteOnly: rows.reduce((s, r) => s + r.jamesGaps.filter(g => !g.blocksRegistration).length, 0),
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'none-ready-for-registration-step',
    nextStep: 'James裁C波五类步1三路取舍+步2分支回执（四项/类、已裁0/20，G1挡登记开单，cat4另定主源不双买）；指挥官并行派工步3-7备料只查不抓、步8立R单时点；G10询价5项只挡买授权路与售卖面，裁前不询价不付款不首抓，爬虫路线永不启用',
  };
}

export function validate(r = buildReconcile()) {
  const errs = [];
  if (r.rows.length !== 5) errs.push('rows!=5');
  if (JSON.stringify(r.rows.map(x => x.cat)) !== JSON.stringify([2, 3, 4, 6, 14])) errs.push('c-wave-cats');
  for (const row of r.rows) {
    if (row.wave !== 'C') errs.push(`cat${row.cat}-wave`);
    if (row.verdict !== 'not-ready-for-registration-step') errs.push(`cat${row.cat}-verdict`);
    if (row.auditVerdict !== 'not-ready-for-first-capture') errs.push(`cat${row.cat}-audit-verdict`);
    if (!row.packageValid) errs.push(`cat${row.cat}-package-invalid`);
    if (row.steps !== 10 || !row.stepSeqOk) errs.push(`cat${row.cat}-steps!=10`);
    if (JSON.stringify(row.stepRulers) !== JSON.stringify(['James', 'James', 'commander', 'commander', 'commander', 'commander', 'commander', 'commander', 'commander', 'commander'])) errs.push(`cat${row.cat}-step-rulers`);
    if (row.frontier.seq !== 1 || row.frontier.state !== 'awaiting-james-three-route' || row.frontier.ruler !== 'James') errs.push(`cat${row.cat}-frontier`);
    if (row.states.length !== 10) errs.push(`cat${row.cat}-states!=10`);
    if (row.states.some(s => s === 'executed' || s === 'done')) errs.push(`cat${row.cat}-step-executed-claim`);
    if (row.threeRouteItems !== 4 || row.threeRouteRuled !== '0/4' || row.threeRouteRuler !== 'james') errs.push(`cat${row.cat}-three-route`);
    if (JSON.stringify(row.receiptSteps) !== '[2]') errs.push(`cat${row.cat}-receipt-steps`);
    if (row.noReceipt !== 'invalid-receipt') errs.push(`cat${row.cat}-receipt`);
    if (row.hasRegistrationSheet !== false || row.hasCaptureGate !== false) errs.push(`cat${row.cat}-sheet-claim`);
    if (row.registrationSheetStep !== 'no-registration-sheet') errs.push(`cat${row.cat}-registration-sheet-step`);
    if (row.readbackGate !== 'unknown-sheet' || row.readbackExecutable !== false) errs.push(`cat${row.cat}-readback`);
    if (row.capGateState !== 'unknown-sheet' || row.capExecutable !== false) errs.push(`cat${row.cat}-cap-gate`);
    if (row.simulatedAllPass !== `unavailable-no-r${row.cat}-sheet` || row.simulatedCaptureAllowed !== false) errs.push(`cat${row.cat}-simulated`);
    if (JSON.stringify(row.jamesGaps.map(g => [g.id, g.ruler, g.blocksRegistration])) !== JSON.stringify([['G1', 'James', true], ['G10', 'James', false]])) errs.push(`cat${row.cat}-james-gaps`);
    if (row.evidencePresent !== row.evidenceTotal) errs.push(`cat${row.cat}-evidence`);
    if (row.completeThreeLocks !== '0/17' || row.registration !== '0/83') errs.push(`cat${row.cat}-true-numbers`);
    if (row.captureAllowed || row.registered || row.captured || row.paid || row.executed || row.accepted) errs.push(`cat${row.cat}-false-flag`);
    if (row.ruling !== null) errs.push(`cat${row.cat}-ruling`);
  }
  if (r.readyCount !== 0) errs.push('readyCount!=0');
  if (r.totalSteps !== 50 || r.totalSteps !== r.rows.reduce((s, x) => s + x.steps, 0)) errs.push('totalSteps');
  const recount = {};
  for (const row of r.rows) for (const s of row.states) recount[s] = (recount[s] || 0) + 1;
  if (JSON.stringify(recount) !== JSON.stringify(r.stateCounts)) errs.push('stateCounts');
  if (Object.values(r.stateCounts).reduce((s, n) => s + n, 0) !== 50) errs.push('stateCounts-sum');
  if (r.threeRouteRuledTotal !== 0 || r.threeRouteItemsTotal !== 20) errs.push('three-route-total');
  if (r.noReceiptCount !== 5) errs.push('noReceiptCount!=5');
  if (r.noSheetCount !== 5) errs.push('noSheetCount!=5');
  if (r.capGateUnknownCount !== 5) errs.push('capGateUnknownCount!=5');
  if (r.jamesGapTotal !== 10 || r.jamesGapTotal !== r.rows.reduce((s, x) => s + x.jamesGaps.length, 0)) errs.push('jamesGapTotal');
  if (r.jamesBlockingRegistration !== 5) errs.push('jamesBlockingRegistration!=5');
  if (r.jamesBuyRouteOnly !== 5) errs.push('jamesBuyRouteOnly!=5');
  if (r.evidencePresent !== r.evidenceFiles.length) errs.push('evidence-missing');
  if (r.completeThreeLocks !== '0/17' || r.registration !== '0/83') errs.push('true-numbers');
  if (r.captureAllowed || r.registered || r.captured || r.paid || r.executed || r.dispatched || r.deployed || r.accepted) errs.push('false-flag');
  if (r.ruling !== null) errs.push('ruling');
  if (r.verdict !== 'none-ready-for-registration-step') errs.push('verdict');
  return errs;
}

export function renderPage(r = buildReconcile()) {
  const lines = [
    '# S3 采集C波五类登记步序总对账（2026-12-23，未发送，待指挥官验收）', '',
    `判定：**${r.verdict}**——C波五类全 not-ready，无一可开登记步。完整三锁 ${r.completeThreeLocks}、登记 ${r.registration}、captureAllowed=false。`, '',
    '| 类 | 步数 | 前沿步（步1） | 前沿态 | 三路已裁 | R单 | 首抓闸 | James缺口 |',
    '|---|---|---|---|---|---|---|---|',
    ...r.rows.map(x => `| cat${x.cat} ${x.name} | ${x.steps} | ${x.frontier.step.slice(0, 40)}… | ${x.frontier.state} | ${x.threeRouteRuled} | 无单 | ${x.capGateState} | G1挡登记/G10只挡买授权路 |`),
    '',
    `总账：步序共 ${r.totalSteps} 步（5类×10）；前沿全 awaiting-james-three-route 5/5（与A/B波涉钱不挡登记不同，C波G1挡登记开单）；三路四项/类已裁 ${r.threeRouteRuledTotal}/${r.threeRouteItemsTotal}；回执全缺 ${r.noReceiptCount}/5（步2 no-receipt-on-file）；R单未立 ${r.noSheetCount}/5、首抓闸 unknown-sheet ${r.capGateUnknownCount}/5（登记≠首抓，无单不模拟全过）；James缺口 ${r.jamesGapTotal} 项=G1挡登记 ${r.jamesBlockingRegistration} 项+G10只挡买授权路 ${r.jamesBuyRouteOnly} 项；证据在册 ${r.evidencePresent}/${r.evidenceFiles.length}。`,
    `步态分布：${Object.entries(r.stateCounts).map(([k, v]) => `${k}=${v}`).join('，')}。`,
    '', `下一步：${r.nextStep}`, '',
    '诚实边界：总对账齐≠可登记≠可首抓≠三锁齐；备料齐≠登记，公开可看≠可采集再分发，爬虫路线永不启用，半锁明示不冒充完整三锁，ruling=null。',
  ];
  return lines.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--capture') || process.argv.includes('--register') || process.argv.includes('--send')) { console.error('refused: read-only reconcile, no registration no capture'); process.exit(2); }
  const r = buildReconcile(); const errs = validate(r);
  console.log(JSON.stringify({ verdict: r.verdict, totalSteps: r.totalSteps, ready: r.readyCount, noReceipt: r.noReceiptCount, jamesGaps: r.jamesGapTotal, jamesBlocking: r.jamesBlockingRegistration, errs }, null, 1));
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-c-wave-registration-step-reconcile-status-2026-12-23.json'), JSON.stringify(r, null, 1));
    writeFileSync(join(HERE, 'sansuo-c-wave-registration-step-reconcile-page-2026-12-23.md'), renderPage(r));
    console.log('written status+page');
  }
  if (errs.length) process.exit(1);
}
