// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: A波六类+B波六类登记步序总对账 buildReconcile/validate 真调用；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: 12类登记步序总对账——A/B波闸层差(有R单blocked vs 无R/C单unknown)/回执全缺/步态总分布/James涉钱总分账+跨波对版
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；涉钱缺口升James且逐项核不挡登记前置
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，12类全not-ready不冒充可登记
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as A from './sansuo-a-wave-registration-step-reconcile-core.mjs';
import * as B from './sansuo-b-wave-registration-step-reconcile-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildReconcile() {
  const a = A.buildReconcile(), b = B.buildReconcile();
  const rows = [
    ...a.rows.map(r => ({ wave: 'A', ...r })),
    ...b.rows.map(r => ({ wave: 'B', ...r })),
  ];
  const stateCounts = {};
  for (const r of rows) for (const s of r.states) stateCounts[s] = (stateCounts[s] || 0) + 1;
  const evidenceFiles = rows.map(r => `sansuo-cat${r.cat}-registration-step-precondition-evidence-2026-12-23.md`);
  return {
    operator: 'liudi-s3', organ: 'collection+总线', waves: ['A', 'B'],
    aWave: { cats: a.rows.map(r => r.cat), totalSteps: a.totalSteps, readyCount: a.readyCount, noReceiptCount: a.noReceiptCount, capGateBlockedCount: a.capGateBlockedCount, singleReceiptCats: a.singleReceiptCats, dualReceiptCats: a.dualReceiptCats, jamesGapTotal: a.jamesGapTotal, valid: A.validate(a).length === 0 },
    bWave: { cats: b.rows.map(r => r.cat), totalSteps: b.totalSteps, readyCount: b.readyCount, noReceiptCount: b.noReceiptCount, noSheetCount: b.noSheetCount, jamesGapTotal: b.jamesGapTotal, valid: B.validate(b).length === 0 },
    rows,
    cats: rows.map(r => r.cat),
    readyCount: rows.filter(r => r.verdict !== 'not-ready-for-registration-step').length,
    totalSteps: rows.reduce((s, r) => s + r.steps, 0), stateCounts,
    noReceiptCount: rows.filter(r => r.noReceipt === 'invalid-receipt').length,
    capGateBlockedCount: rows.filter(r => r.capGateState === 'blocked-registration-readback').length,
    capGateUnknownCount: rows.filter(r => r.capGateState === 'unknown-sheet').length,
    jamesGapTotal: rows.reduce((s, r) => s + r.jamesGaps.length, 0),
    jamesBlockingRegistration: rows.reduce((s, r) => s + r.jamesGaps.filter(g => g.blocksRegistration).length, 0),
    frontierStates: rows.map(r => r.frontier.state),
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'none-ready-for-registration-step',
    nextStep: '指挥官裁12类登记开步序定版：A波先行(cat10 G1/G5先裁、cat12 PSD备料、cat16粒度、cat5/8/15步1-4)与B波口径(cat1排队序、cat17版次钉法、cat7自动采集口径、cat9指标清单、cat11开放面、cat13截面纪律)分波裁；12类回执全缺，A波有R单待回读、B波R/C单未立须先立单；James涉钱15项不挡登记前置、挡商用面',
  };
}

export function validate(r = buildReconcile()) {
  const errs = [];
  if (r.rows.length !== 12) errs.push('rows!=12');
  if (JSON.stringify(r.cats) !== JSON.stringify([10,12,16,5,8,15,1,17,7,9,11,13])) errs.push('twelve-cats');
  if (new Set(r.cats).size !== 12) errs.push('cats-duplicate');
  if (!r.aWave.valid || !r.bWave.valid) errs.push('wave-invalid');
  if (r.aWave.totalSteps !== 60 || r.bWave.totalSteps !== 60) errs.push('wave-steps');
  for (const row of r.rows) {
    if (row.verdict !== 'not-ready-for-registration-step') errs.push(`cat${row.cat}-verdict`);
    if (row.auditVerdict !== 'not-ready-for-first-capture') errs.push(`cat${row.cat}-audit-verdict`);
    if (!row.packageValid) errs.push(`cat${row.cat}-package-invalid`);
    if (row.steps !== 10 || !row.stepSeqOk || !row.stepsAllCommander) errs.push(`cat${row.cat}-steps`);
    if (row.states.length !== 10 || row.states.some(s => s === 'executed' || s === 'done')) errs.push(`cat${row.cat}-states`);
    if (row.noReceipt !== 'invalid-receipt') errs.push(`cat${row.cat}-receipt`);
    if (row.wave === 'A' && row.capGateState !== 'blocked-registration-readback') errs.push(`cat${row.cat}-a-cap-gate`);
    if (row.wave === 'B' && row.capGateState !== 'unknown-sheet') errs.push(`cat${row.cat}-b-cap-gate`);
    if (row.simulatedCaptureAllowed !== false) errs.push(`cat${row.cat}-simulated-capture`);
    for (const g of row.jamesGaps) {
      if (g.ruler !== 'James') errs.push(`cat${row.cat}-james-ruler-${g.id}`);
      if (g.blocksRegistration !== false) errs.push(`cat${row.cat}-james-blocks-${g.id}`);
    }
    if (row.completeThreeLocks !== '0/17' || row.registration !== '0/83') errs.push(`cat${row.cat}-true-numbers`);
    if (row.captureAllowed || row.registered || row.captured || row.paid || row.executed || row.accepted) errs.push(`cat${row.cat}-false-flag`);
    if (row.ruling !== null) errs.push(`cat${row.cat}-ruling`);
  }
  if (r.readyCount !== 0) errs.push('readyCount!=0');
  if (r.totalSteps !== 120 || r.totalSteps !== r.aWave.totalSteps + r.bWave.totalSteps) errs.push('totalSteps');
  const recount = {};
  for (const row of r.rows) for (const s of row.states) recount[s] = (recount[s] || 0) + 1;
  if (JSON.stringify(recount) !== JSON.stringify(r.stateCounts)) errs.push('stateCounts');
  if (Object.values(r.stateCounts).reduce((s, n) => s + n, 0) !== 120) errs.push('stateCounts-sum');
  if (r.noReceiptCount !== 12) errs.push('noReceiptCount!=12');
  if (r.capGateBlockedCount !== 6 || r.capGateUnknownCount !== 6) errs.push('cap-gate-split');
  if (r.jamesGapTotal !== 15 || r.jamesGapTotal !== r.aWave.jamesGapTotal + r.bWave.jamesGapTotal) errs.push('jamesGapTotal');
  if (r.jamesBlockingRegistration !== 0) errs.push('jamesBlockingRegistration!=0');
  if (r.evidencePresent !== 12 || r.evidencePresent !== r.evidenceFiles.length) errs.push('evidence-missing');
  if (r.completeThreeLocks !== '0/17' || r.registration !== '0/83') errs.push('true-numbers');
  if (r.captureAllowed || r.registered || r.captured || r.paid || r.executed || r.dispatched || r.deployed || r.accepted) errs.push('false-flag');
  if (r.ruling !== null) errs.push('ruling');
  if (r.verdict !== 'none-ready-for-registration-step') errs.push('verdict');
  return errs;
}

export function renderPage(r = buildReconcile()) {
  const lines = [
    '# S3 采集12类登记步序总对账（2026-12-23，未发送，待指挥官验收）', '',
    `判定：**${r.verdict}**——12类全 not-ready，无一可开登记步。完整三锁 ${r.completeThreeLocks}、登记 ${r.registration}、captureAllowed=false。`, '',
    '| 波 | 类 | 步数 | 前沿态 | 首抓闸 | James涉钱（不挡登记） |',
    '|---|---|---|---|---|---|',
    ...r.rows.map(x => `| ${x.wave} | cat${x.cat} ${x.name} | ${x.steps} | ${x.frontier.state} | ${x.capGateState} | ${x.jamesGaps.map(g => g.id).join('/')} |`),
    '',
    `总账：步序共 ${r.totalSteps} 步（12类×10，A波${r.aWave.totalSteps}+B波${r.bWave.totalSteps}）；回执全缺 ${r.noReceiptCount}/12（无回执 invalid-receipt）；闸层分账：A波有R单首抓闸 blocked-registration-readback ${r.capGateBlockedCount}/6、B波R/C单未立 unknown-sheet ${r.capGateUnknownCount}/6（登记≠首抓）；James涉钱缺口 ${r.jamesGapTotal} 项（A${r.aWave.jamesGapTotal}+B${r.bWave.jamesGapTotal}）、挡登记者 ${r.jamesBlockingRegistration} 项；证据在册 ${r.evidencePresent}/12。`,
    `步态分布：${Object.entries(r.stateCounts).map(([k, v]) => `${k}=${v}`).join('，')}。`,
    '', `下一步：${r.nextStep}`, '',
    '诚实边界：总对账齐≠可登记≠可首抓≠三锁齐；A/B波序为提案待指挥官定版，涉钱缺口升James，ruling=null。C波五类不在本包。',
  ];
  return lines.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--capture') || process.argv.includes('--register') || process.argv.includes('--send')) { console.error('refused: read-only reconcile, no registration no capture'); process.exit(2); }
  const r = buildReconcile(); const errs = validate(r);
  console.log(JSON.stringify({ verdict: r.verdict, totalSteps: r.totalSteps, ready: r.readyCount, noReceipt: r.noReceiptCount, capBlocked: r.capGateBlockedCount, capUnknown: r.capGateUnknownCount, jamesGaps: r.jamesGapTotal, stateCounts: r.stateCounts, frontierStates: r.frontierStates, errs }, null, 1));
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-twelve-registration-step-reconcile-status-2026-12-23.json'), JSON.stringify(r, null, 1));
    writeFileSync(join(HERE, 'sansuo-twelve-registration-step-reconcile-page-2026-12-23.md'), renderPage(r));
    console.log('written status+page');
  }
  if (errs.length) process.exit(1);
}
