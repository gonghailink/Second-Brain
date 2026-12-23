// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat15专利WIPO首抓前置实查(G1-G10)/A波第二批派单P15六项(unlockOf)/登记步派单R15四项+judgeReadback(R15)/首抓闸派单gateOf(C15)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat15登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/无回读/致命fail回滚/模拟全pass只到首抓闸/C15闸挡下)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；IP统计数据集转售禁+Patstat付费面(G10)升James且不挡出版物面登记前置
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat15-patent-precapture-audit-core.mjs';
import { SHEETS as P_SHEETS, unlockOf as pUnlockOf } from './sansuo-a-wave-second-dispatch-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const p15 = P_SHEETS.find(s => s.sheetId === 'P15');
  const r15 = REG_SHEETS.find(s => s.sheetId === 'R15');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = pUnlockOf(null);
  const noReadback = judgeReadback('R15', {});
  const fatalId = r15.readback.find(x => x.fatal).id;
  const passResults = {}; for (const x of r15.readback) passResults[x.id] = 'pass';
  const fatalResults = { ...passResults, [fatalId]: 'fail' };
  const fatalJudge = judgeReadback('R15', fatalResults);
  const passJudge = judgeReadback('R15', passResults);
  const c15Gate = gateOf('C15', {});
  const c15GatePass = gateOf('C15', passResults);
  const evAudit = 'sansuo-cat15-patent-precapture-audit-evidence-2026-12-23.md';
  const evP = 'sansuo-a-wave-second-dispatch-evidence-2026-12-23.md';
  const evR = 'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md';
  const evC = 'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'P15-1分面登记粒度定版(出版物面CC BY通/数据集面转售禁分开两行登记,许可逐面随行不混装)', precondition: '无（登记前置第一步，G1）', ruler: 'commander', state: 'draft-unruled', blocks: gap('G1').blocks, evidence: evP },
    { seq: 2, step: 'P15-2总分层先行/支柱层第二批分批口径(总分层先行一版,支柱分项第二批,排名序数不进恒等)', precondition: '步1分面粒度', ruler: 'commander', state: 'draft-unruled', blocks: gap('G3').blocks, evidence: evP },
    { seq: 3, step: 'P15-3权重声明面核查+第三方内容权利逐项清(权重未声明复算不可判写死,第三方逐项自清后才入;R15硬前置)', precondition: '步1-2；R15硬前置=第三方权利逐项清齐', ruler: 'commander', state: 'pending-evidence', blocks: gap('G2').blocks, evidence: evP },
    { seq: 4, step: 'P15-4双钉与署名串定版(GII年版+IP统计更新期双钉随行,WIPO署名标改动逐字,衍生免责随行)', precondition: '步1-3', ruler: 'commander', state: 'draft-unruled', blocks: gap('G4').blocks, evidence: evP },
    { seq: 5, step: 'P15-5锁二真独立腿点名(各国IP局原始面/Patstat面实查序,只查不抓;计数与得分分开两表,equivalent/actual分列,专利族版本钉)', precondition: '步1；不挡出版物面登记写入,挡锁二独立腿认定', ruler: 'commander', state: 'candidates-not-named', blocks: gap('G5').blocks, evidence: evAudit },
    { seq: 6, step: 'P15-6锁三SEC痕迹勾稽口径(滞后窗+美国段范围声明,只出方向勾稽清单不冒充全球专利水平;与cat9人力资本滞后勾稽待建)', precondition: '步1；与步5并行备料,不挡出版物面登记写入', ruler: 'commander', state: 'pending-evidence', blocks: gap('G7').blocks, evidence: evAudit },
    { seq: 7, step: `P15六项回执approve且conditions清零(${p15.items.map(i => i.id).join('/')},已裁0/6)`, precondition: '步1-6备料齐；无letterRef不算裁', ruler: 'commander', state: 'no-receipt-on-file', blocks: gap('G8').blocks, evidence: evP },
    { seq: 8, step: `R15四项回执approve(${r15.items.map(i => i.id).join('/')},已裁0/4;登记序/施工步序/回读致命标/回滚定版)`, precondition: '步7 P15回执；R15前置=P15回执approve且conditions清零+第三方权利逐项清齐', ruler: 'commander', state: 'no-receipt-on-file', blocks: '登记施工', evidence: evR },
    { seq: 9, step: `登记施工(${r15.steps.join('→')};回读${r15.readback.length}项致命${r15.readback.filter(x => x.fatal).length},致命fail回滚)`, precondition: '步7-8回执全approve；施工走批准通道,跳步整拒', ruler: 'commander', state: noReadback.state, blocks: gap('G8').blocks, evidence: evR },
    { seq: 10, step: '呈C15首抓闸另单放行（登记≠首抓,仅总分层一版,数据集面不抓不售,首抓放行令G9另下）', precondition: '步9回读全pass只到首抓闸呈裁', ruler: 'commander', state: c15Gate.state, blocks: gap('G9').blocks, evidence: evC },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 15, name: '创新专利 WIPO', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length,
    p15Items: p15.items.length, p15Ruled: '0/6', p15Unlocks: p15.unlocks,
    r15Items: r15.items.length, r15Ruled: '0/4', r15Seq: r15.seq, r15Steps: r15.steps.length,
    readbackItems: r15.readback.length, readbackFatal: r15.readback.filter(x => x.fatal).length,
    moneyGaps: [{ id: 'G10', ruler: 'James', blocksRegistration: false }],
    gates: {
      noReceipt: noReceipt.state,
      noReadback: noReadback.state, noReadbackMissing: noReadback.missing.length,
      fatalFail: fatalJudge.state, fatalFailIds: fatalJudge.fatalFail,
      simulatedAllPass: passJudge.state, simulatedCaptureAllowed: passJudge.captureAllowed,
      c15Gate: c15Gate.state, c15Executable: c15Gate.executable,
      c15GateSimulatedPass: c15GatePass.state, c15GateSimulatedCaptureAllowed: c15GatePass.captureAllowed,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1分面粒度、步2总分层分批、步3权重声明/第三方权利逐项清、步4双钉署名串，步5/6锁二锁三并行备料后P15回执，再R15四项回执才谈登记施工；G10数据集转售禁/Patstat付费升James不挡出版物面登记前置',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 15) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10) errs.push('audit gaps drift');
  if (p.p15Items !== 6 || p.p15Ruled !== '0/6') errs.push('P15 shape drift');
  if (p.r15Items !== 4 || p.r15Ruled !== '0/4' || p.r15Steps !== 5) errs.push('R15 shape drift');
  if (p.readbackItems !== 5 || p.readbackFatal !== 4) errs.push('readback shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/分面登记/.test(p.steps[0].step) || !/不混装/.test(p.steps[0].step)) errs.push('dual-face split must lead the sequence');
    if (!/权重未声明复算不可判/.test(p.steps[2].step)) errs.push('weight calibre must keep undeclared!=judgeable');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (!Array.isArray(p.moneyGaps) || p.moneyGaps.length !== 1 || p.moneyGaps[0].id !== 'G10' || p.moneyGaps[0].ruler !== 'James' || p.moneyGaps[0].blocksRegistration !== false) errs.push('money gap must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.noReadback !== 'incomplete' || g.noReadbackMissing !== 5) errs.push('no-readback gate drift');
  if (g.fatalFail !== 'rollback-required') errs.push('fatal-fail gate drift');
  if (g.simulatedAllPass !== 'ready-for-capture-gate' || g.simulatedCaptureAllowed !== false) errs.push('simulated all-pass must stop at capture gate');
  if (g.c15Gate !== 'blocked-registration-readback' || g.c15Executable !== false) errs.push('C15 gate drift');
  if (g.c15GateSimulatedPass !== 'ready-for-capture-ruling' || g.c15GateSimulatedCaptureAllowed !== false) errs.push('C15 simulated pass must stop at ruling');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat15 创新专利 WIPO 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1分面粒度未裁、P15六项已裁0/6、R15四项已裁0/4、登记回读incomplete缺5，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；无回读=${p.gates.noReadback}(缺${p.gates.noReadbackMissing})；致命fail=${p.gates.fatalFail}(${p.gates.fatalFailIds.join(',')})；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false；C15首抓闸=${p.gates.c15Gate}(executable=false)，模拟回读全pass也只到${p.gates.c15GateSimulatedPass}。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；出版物面CC BY不覆盖数据集面转售禁；权重未声明复算不可判；排名序数不进恒等；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat15-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat15-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
