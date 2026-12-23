// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: B波六类cat1/17/7/9/11/13登记步序前置包 buildPackage/validate 真调用；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: B波六类登记步序总对账——逐类十步态/前沿步/B派单回执步/R单C单缺位闸层/James涉钱缺口分账+跨包对版
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；涉钱缺口升James且逐项核不挡登记前置
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，六类全not-ready不冒充可登记
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as P1 from './sansuo-cat1-registration-step-precondition-core.mjs';
import * as P17 from './sansuo-cat17-registration-step-precondition-core.mjs';
import * as P7 from './sansuo-cat7-registration-step-precondition-core.mjs';
import * as P9 from './sansuo-cat9-registration-step-precondition-core.mjs';
import * as P11 from './sansuo-cat11-registration-step-precondition-core.mjs';
import * as P13 from './sansuo-cat13-registration-step-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const MODS = [P1, P17, P7, P9, P11, P13]; // B波序：口径先裁波

export function buildReconcile() {
  const pkgs = MODS.map(m => m.buildPackage());
  const rows = pkgs.map((p, i) => {
    const jamesGaps = (Array.isArray(p.moneyGaps) ? p.moneyGaps : [p.moneyGaps || p.moneyGap || p.henleyGap]).filter(Boolean)
      .map(g => ({ id: g.id, ruler: g.ruler, blocksRegistration: g.blocksRegistration }));
    return {
      cat: p.cat, name: p.name, verdict: p.verdict, auditVerdict: p.auditVerdict,
      steps: p.steps.length,
      stepSeqOk: JSON.stringify(p.steps.map(s => s.seq)) === JSON.stringify([1,2,3,4,5,6,7,8,9,10]),
      stepsAllCommander: p.steps.every(s => s.ruler === 'commander'),
      frontier: { seq: p.steps[0].seq, step: p.steps[0].step, state: p.steps[0].state },
      states: p.steps.map(s => s.state),
      receiptSteps: p.steps.filter(s => s.state === 'no-receipt-on-file').map(s => s.seq),
      registrationSheetStep: p.steps[7].state,
      readbackGate: p.gates[`r${p.cat}Readback`], readbackExecutable: p.gates[`r${p.cat}Executable`],
      capGateState: p.gates[`c${p.cat}Gate`], capExecutable: p.gates[`c${p.cat}Executable`],
      noReceipt: p.gates.noReceipt,
      simulatedAllPass: p.gates.simulatedAllPass, simulatedCaptureAllowed: p.gates.simulatedCaptureAllowed,
      jamesGaps, packageValid: MODS[i].validate(p).length === 0,
      evidencePresent: p.evidencePresent, evidenceTotal: p.evidenceFiles.length,
      completeThreeLocks: p.completeThreeLocks, registration: p.registration,
      captureAllowed: p.captureAllowed, registered: p.registered, captured: p.captured,
      paid: p.paid, executed: p.executed, accepted: p.accepted, ruling: p.ruling, nextStep: p.nextStep,
    };
  });
  const stateCounts = {};
  for (const r of rows) for (const s of r.states) stateCounts[s] = (stateCounts[s] || 0) + 1;
  const evidenceFiles = rows.map(r => `sansuo-cat${r.cat}-registration-step-precondition-evidence-2026-12-23.md`);
  return {
    operator: 'liudi-s3', organ: 'collection+总线', wave: 'B', rows,
    readyCount: rows.filter(r => r.verdict !== 'not-ready-for-registration-step').length,
    totalSteps: rows.reduce((s, r) => s + r.steps, 0), stateCounts,
    noReceiptCount: rows.filter(r => r.noReceipt === 'invalid-receipt').length,
    noSheetCount: rows.filter(r => r.registrationSheetStep === 'no-registration-sheet' && r.readbackGate === 'unknown-sheet' && r.capGateState === 'unknown-sheet').length,
    jamesGapTotal: rows.reduce((s, r) => s + r.jamesGaps.length, 0),
    jamesBlockingRegistration: rows.reduce((s, r) => s + r.jamesGaps.filter(g => g.blocksRegistration).length, 0),
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'none-ready-for-registration-step',
    nextStep: '指挥官裁B波登记开步序：cat1排队序、cat17版次钉法、cat7自动采集口径、cat9指标清单、cat11开放面范围、cat13截面纪律先裁登记面；六类B派单回执全缺且R/C单未立（步8无登记单、步9/10 unknown-sheet），无回执不立单不开登记步；James涉钱9项不挡登记前置、挡商用面',
  };
}

export function validate(r = buildReconcile()) {
  const errs = [];
  if (r.rows.length !== 6) errs.push('rows!=6');
  if (JSON.stringify(r.rows.map(x => x.cat)) !== JSON.stringify([1,17,7,9,11,13])) errs.push('b-wave-cats');
  for (const row of r.rows) {
    if (row.verdict !== 'not-ready-for-registration-step') errs.push(`cat${row.cat}-verdict`);
    if (row.auditVerdict !== 'not-ready-for-first-capture') errs.push(`cat${row.cat}-audit-verdict`);
    if (!row.packageValid) errs.push(`cat${row.cat}-package-invalid`);
    if (row.steps !== 10 || !row.stepSeqOk) errs.push(`cat${row.cat}-steps!=10`);
    if (!row.stepsAllCommander) errs.push(`cat${row.cat}-step-ruler`);
    if (row.frontier.seq !== 1 || !row.frontier.step || !row.frontier.state) errs.push(`cat${row.cat}-frontier`);
    if (row.states.length !== 10) errs.push(`cat${row.cat}-states!=10`);
    if (row.states.some(s => s === 'executed' || s === 'done')) errs.push(`cat${row.cat}-step-executed-claim`);
    if (JSON.stringify(row.receiptSteps) !== '[7]') errs.push(`cat${row.cat}-receipt-step`);
    if (row.registrationSheetStep !== 'no-registration-sheet') errs.push(`cat${row.cat}-sheet-step`);
    if (row.states[8] !== 'unknown-sheet' || row.states[9] !== 'unknown-sheet') errs.push(`cat${row.cat}-unknown-steps`);
    if (row.noReceipt !== 'invalid-receipt') errs.push(`cat${row.cat}-receipt`);
    if (row.readbackGate !== 'unknown-sheet' || row.readbackExecutable !== false) errs.push(`cat${row.cat}-readback-gate`);
    if (row.capGateState !== 'unknown-sheet' || row.capExecutable !== false) errs.push(`cat${row.cat}-cap-gate`);
    if (row.simulatedAllPass !== `unavailable-no-r${row.cat}-sheet` || row.simulatedCaptureAllowed !== false) errs.push(`cat${row.cat}-simulated`);
    for (const g of row.jamesGaps) {
      if (g.ruler !== 'James') errs.push(`cat${row.cat}-james-ruler-${g.id}`);
      if (g.blocksRegistration !== false) errs.push(`cat${row.cat}-james-blocks-${g.id}`);
    }
    if (row.evidencePresent !== row.evidenceTotal) errs.push(`cat${row.cat}-evidence`);
    if (row.completeThreeLocks !== '0/17' || row.registration !== '0/83') errs.push(`cat${row.cat}-true-numbers`);
    if (row.captureAllowed || row.registered || row.captured || row.paid || row.executed || row.accepted) errs.push(`cat${row.cat}-false-flag`);
    if (row.ruling !== null) errs.push(`cat${row.cat}-ruling`);
  }
  if (r.readyCount !== 0) errs.push('readyCount!=0');
  if (r.totalSteps !== 60 || r.totalSteps !== r.rows.reduce((s, x) => s + x.steps, 0)) errs.push('totalSteps');
  const recount = {};
  for (const row of r.rows) for (const s of row.states) recount[s] = (recount[s] || 0) + 1;
  if (JSON.stringify(recount) !== JSON.stringify(r.stateCounts)) errs.push('stateCounts');
  if (Object.values(r.stateCounts).reduce((s, n) => s + n, 0) !== 60) errs.push('stateCounts-sum');
  if (r.noReceiptCount !== 6) errs.push('noReceiptCount!=6');
  if (r.noSheetCount !== 6) errs.push('noSheetCount!=6');
  if (r.jamesGapTotal !== 9 || r.jamesGapTotal !== r.rows.reduce((s, x) => s + x.jamesGaps.length, 0)) errs.push('jamesGapTotal');
  if (r.jamesBlockingRegistration !== 0) errs.push('jamesBlockingRegistration!=0');
  if (r.evidencePresent !== r.evidenceFiles.length) errs.push('evidence-missing');
  if (r.completeThreeLocks !== '0/17' || r.registration !== '0/83') errs.push('true-numbers');
  if (r.captureAllowed || r.registered || r.captured || r.paid || r.executed || r.dispatched || r.deployed || r.accepted) errs.push('false-flag');
  if (r.ruling !== null) errs.push('ruling');
  if (r.verdict !== 'none-ready-for-registration-step') errs.push('verdict');
  return errs;
}

export function renderPage(r = buildReconcile()) {
  const lines = [
    '# S3 采集B波六类登记步序总对账（2026-12-23，未发送，待指挥官验收）', '',
    `判定：**${r.verdict}**——B波六类全 not-ready，无一可开登记步。完整三锁 ${r.completeThreeLocks}、登记 ${r.registration}、captureAllowed=false。`, '',
    '| 类 | 步数 | 前沿步（步1） | 前沿态 | 回执步 | R/C单闸 | James涉钱（不挡登记） |',
    '|---|---|---|---|---|---|---|',
    ...r.rows.map(x => `| cat${x.cat} ${x.name} | ${x.steps} | ${x.frontier.step} | ${x.frontier.state} | 步${x.receiptSteps.join(',')} no-receipt | ${x.readbackGate}/${x.capGateState} | ${x.jamesGaps.map(g => g.id).join('/')} |`),
    '',
    `总账：步序共 ${r.totalSteps} 步（6类×10）；B派单回执全缺 ${r.noReceiptCount}/6（无回执 invalid-receipt，步7）；R/C单未立 ${r.noSheetCount}/6（步8 no-registration-sheet、步9/10 unknown-sheet，无单不模拟全过，登记≠首抓）；James涉钱缺口 ${r.jamesGapTotal} 项、挡登记者 ${r.jamesBlockingRegistration} 项；证据在册 ${r.evidencePresent}/${r.evidenceFiles.length}。`,
    `步态分布：${Object.entries(r.stateCounts).map(([k, v]) => `${k}=${v}`).join('，')}。`,
    '', `下一步：${r.nextStep}`, '',
    '诚实边界：总对账齐≠可登记≠可首抓≠三锁齐；B波序为提案待指挥官定版，涉钱缺口升James，ruling=null。',
  ];
  return lines.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--capture') || process.argv.includes('--register') || process.argv.includes('--send')) { console.error('refused: read-only reconcile, no registration no capture'); process.exit(2); }
  const r = buildReconcile(); const errs = validate(r);
  console.log(JSON.stringify({ verdict: r.verdict, totalSteps: r.totalSteps, ready: r.readyCount, noReceipt: r.noReceiptCount, noSheet: r.noSheetCount, jamesGaps: r.jamesGapTotal, errs }, null, 1));
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-b-wave-registration-step-reconcile-status-2026-12-23.json'), JSON.stringify(r, null, 1));
    writeFileSync(join(HERE, 'sansuo-b-wave-registration-step-reconcile-page-2026-12-23.md'), renderPage(r));
    console.log('written status+page');
  }
  if (errs.length) process.exit(1);
}
