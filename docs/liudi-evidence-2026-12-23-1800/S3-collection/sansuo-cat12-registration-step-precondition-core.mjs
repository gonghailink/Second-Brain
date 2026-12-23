// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat12首抓前置实查(G1-G10)/备料包PSD清单+映射+一作物截面/R12登记步派单(unlockOf+judgeReadback)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat12登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/回读缺项/致命回滚/全过只到首抓闸)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；售卖/API付费面(G10)升James且不挡免费截面登记前置
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat12-faostat-precapture-audit-core.mjs';
import { PREP } from './sansuo-cat12-prep-psd-licence-mapping-section-core.mjs';
import { SHEETS, unlockOf, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const r12 = SHEETS.find(s => s.sheetId === 'R12');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = unlockOf(null);
  const noReadback = judgeReadback('R12', {});
  const fatalResults = Object.fromEntries(r12.readback.map(x => [x.id, x.fatal && x.id === 'RB12-1' ? 'fail' : 'pass']));
  const fatalJudge = judgeReadback('R12', fatalResults);
  const passResults = Object.fromEntries(r12.readback.map(x => [x.id, 'pass']));
  const passJudge = judgeReadback('R12', passResults);
  const evAudit = 'sansuo-cat12-faostat-precapture-audit-evidence-2026-12-23.md';
  const evPrep = 'sansuo-cat12-prep-psd-licence-mapping-section-evidence-2026-12-23.md';
  const evReg = 'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: `PSD缺${audit.psdMissing}项补齐(${audit.psdMissingItems.join('/')})`, precondition: '无（登记前置第一步，G1/G2/G3）', ruler: 'commander', state: 'pending-evidence', blocks: gap('G1').blocks, evidence: evPrep },
    { seq: 2, step: `市场年映射${audit.mappingRows}行核版(现${audit.mappingStatus})`, precondition: '步1 PSD清单直读', ruler: 'commander', state: 'draft-unverified', blocks: gap('G4').blocks, evidence: evPrep },
    { seq: 3, step: `一作物截面备齐(${PREP.oneCropSection.crop})+第三方例外逐数据集查`, precondition: '步1+步2；单位三陷阱先验', ruler: 'commander', state: 'pending-evidence', blocks: gap('G5').blocks, evidence: evPrep },
    { seq: 4, step: 'P12试点回执approve且conditions清零', precondition: '步1-3备料齐；三者缺一不开登记步', ruler: 'commander', state: 'no-receipt-on-file', blocks: 'R12登记步开步', evidence: evReg },
    { seq: 5, step: `R12四项裁定(${r12.items.map(i => i.id).join('/')})`, precondition: '步4回执；无letterRef不算裁', ruler: 'commander', state: 'ruled-0-of-4', blocks: '登记施工', evidence: evReg },
    { seq: 6, step: r12.steps[0], precondition: '步5全approve-proposal且conditions清零；施工走批准通道', ruler: 'commander', state: 'not-executed', blocks: '字段写入（无快照不写入）', evidence: evReg },
    { seq: 7, step: r12.steps[1], precondition: '步6快照留证', ruler: 'commander', state: 'not-executed', blocks: '署名/映射版本随行', evidence: evReg },
    { seq: 8, step: `${r12.steps[2]}+${r12.steps[3]}`, precondition: '步7写入完成；双署名缺一不入账', ruler: 'commander', state: 'not-executed', blocks: '计数回读', evidence: evPrep },
    { seq: 9, step: `${r12.steps[4]}+回读判定${r12.readback.length}项(致命${r12.readback.filter(x => x.fatal).length})`, precondition: '步8完成；回读实数非自报，致命fail必回滚不删审计', ruler: 'commander', state: noReadback.state, blocks: gap('G8').blocks, evidence: evAudit },
    { seq: 10, step: '呈C12一作物首抓闸另单放行（登记≠首抓）', precondition: '步9全pass只到首抓闸；首抓放行令另下', ruler: 'commander', state: audit.capGateState, blocks: gap('G9').blocks, evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 12, name: '粮食 FAOSTAT', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, score: audit.score,
    psdHave: audit.psdHave, psdMissing: audit.psdMissing, psdMissingItems: audit.psdMissingItems,
    mappingRows: audit.mappingRows, mappingStatus: audit.mappingStatus,
    r12Seq: r12.seq, r12Items: r12.items.length, r12Readback: r12.readback.length,
    r12Fatal: r12.readback.filter(x => x.fatal).length,
    moneyGap: { id: gap('G10').id, ruler: gap('G10').ruler, blocksRegistration: false },
    gates: {
      noReceipt: noReceipt.state,
      noReadback: noReadback.state, noReadbackMissing: (noReadback.missing || []).length,
      fatalFail: fatalJudge.state, fatalFailIds: fatalJudge.fatalFail || [],
      simulatedAllPass: passJudge.state, simulatedCaptureAllowed: passJudge.captureAllowed,
      capGateState: audit.capGateState, capGateExecutable: audit.capGateExecutable,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先派步1 PSD缺3直读/署名定版、步2映射核版、步3一作物截面备齐，再P12/R12回执；步6起施工走批准通道；G10售卖/API付费升James不挡免费截面登记前置',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 12) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.psdHave !== 4 || p.psdMissing !== 3) errs.push('psd checklist drift');
  if (p.mappingRows !== 5 || p.mappingStatus !== 'draft-unverified') errs.push('mapping drift');
  if (p.r12Seq !== 5 || p.r12Items !== 4 || p.r12Readback !== 5 || p.r12Fatal !== 4) errs.push('R12 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/PSD缺3/.test(p.steps[0].step) || !/映射/.test(p.steps[1].step)) errs.push('PSD/mapping must lead the sequence');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (p.moneyGap?.ruler !== 'James' || p.moneyGap?.blocksRegistration !== false) errs.push('money gap must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.noReadback !== 'incomplete' || g.noReadbackMissing !== 5) errs.push('no-readback gate drift');
  if (g.fatalFail !== 'rollback-required' || JSON.stringify(g.fatalFailIds) !== JSON.stringify(['RB12-1'])) errs.push('fatal gate drift');
  if (g.simulatedAllPass !== 'ready-for-capture-gate' || g.simulatedCaptureAllowed !== false) errs.push('simulated all-pass must stop at capture gate');
  if (g.capGateState !== 'blocked-registration-readback' || g.capGateExecutable !== false) errs.push('cap gate drift');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat12 FAOSTAT 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1 PSD缺${p.psdMissing}未补、步2映射${p.mappingStatus}、P12无真回执、R12已裁0/4，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；无回读=${p.gates.noReadback}(缺${p.gates.noReadbackMissing})；致命fail=${p.gates.fatalFail}(${p.gates.fatalFailIds.join(',')})；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false；首抓闸=${p.gates.capGateState}。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat12-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat12-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
