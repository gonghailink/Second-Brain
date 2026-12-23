// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat5幸福WHR首抓前置实查(G1-G10)/A波第二批派单P5六项(unlockOf)/登记步派单R5四项+judgeReadback(R5)/首抓闸派单gateOf(C5)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat5登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/无回读/致命fail回滚/模拟全pass只到首抓闸/C5闸挡下)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；Gallup微数据付费层(G10)升James且不挡免费层登记前置
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat5-whr-precapture-audit-core.mjs';
import { SHEETS as P_SHEETS, unlockOf as pUnlockOf } from './sansuo-a-wave-second-dispatch-core.mjs';
import { SHEETS as REG_SHEETS, unlockOf as rUnlockOf, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const p5 = P_SHEETS.find(s => s.sheetId === 'P5');
  const r5 = REG_SHEETS.find(s => s.sheetId === 'R5');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = pUnlockOf(null);
  const noReadback = judgeReadback('R5', {});
  const fatalId = r5.readback.find(x => x.fatal).id;
  const passResults = {}; for (const x of r5.readback) passResults[x.id] = 'pass';
  const fatalResults = { ...passResults, [fatalId]: 'fail' };
  const fatalJudge = judgeReadback('R5', fatalResults);
  const passJudge = judgeReadback('R5', passResults);
  const c5Gate = gateOf('C5', {});
  const c5GatePass = gateOf('C5', passResults);
  const evAudit = 'sansuo-cat5-whr-precapture-audit-evidence-2026-12-23.md';
  const evP = 'sansuo-a-wave-second-dispatch-evidence-2026-12-23.md';
  const evR = 'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md';
  const evC = 'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'P5-1锁一免费层先行登记定版(sourceId候选whr-figure-2-1落骨架+Figure 2.1文件直链逐名,endpoint只到data-sharing页)', precondition: '无（登记前置第一步，G1/G2）', ruler: 'commander', state: 'draft-unruled', blocks: gap('G1').blocks, evidence: evP },
    { seq: 2, step: 'P5-2 versionPin钉法(年版+三年期窗口双标,三年期均值不冒充单年值)', precondition: '步1 sourceId落骨架', ruler: 'commander', state: 'draft-unruled', blocks: gap('G3').blocks, evidence: evP },
    { seq: 3, step: 'P5-3署名串定版(WHR引用格式+Gallup来源标注拼齐,缺一不入账)', precondition: '步1-2', ruler: 'commander', state: 'draft-unruled', blocks: gap('G3').blocks, evidence: evP },
    { seq: 4, step: 'P5-4残差口径定版(总分=六因子+dystopia基准与残差,六因子和≠总分,残差未声明不可判)', precondition: '步1；与步2-3并行备料', ruler: 'commander', state: 'draft-unruled', blocks: gap('G4').blocks, evidence: evP },
    { seq: 5, step: 'P5-5锁二一因子试点(人均GDP方向勾稽)+医疗/治理对照源点名序(只查许可不抓,参考年对齐另裁)', precondition: '步1；不挡锁一登记写入,挡锁二勾稽', ruler: 'commander', state: 'candidates-not-named', blocks: gap('G8').blocks, evidence: evAudit },
    { seq: 6, step: 'P5-6锁三存量口径与滞后窗(UN DESA迁移存量2024,存量≠流量不冒充净流入证明)', precondition: '步1；与步5并行备料,不挡锁一登记写入', ruler: 'commander', state: 'pending-evidence', blocks: gap('G9').blocks, evidence: evAudit },
    { seq: 7, step: `P5六项回执approve且conditions清零(${p5.items.map(i => i.id).join('/')},已裁0/6)`, precondition: '步1-6备料齐；无letterRef不算裁', ruler: 'commander', state: 'no-receipt-on-file', blocks: gap('G5').blocks, evidence: evP },
    { seq: 8, step: `R5四项回执approve(${r5.items.map(i => i.id).join('/')},已裁0/4;登记序/施工步序/回读致命标/回滚定版)`, precondition: '步7 P5回执；R5前置=P5回执approve且conditions清零+直链逐名补齐', ruler: 'commander', state: 'no-receipt-on-file', blocks: '登记施工', evidence: evR },
    { seq: 9, step: `登记施工(${r5.steps.join('→')};回读${r5.readback.length}项致命${r5.readback.filter(x => x.fatal).length},致命fail回滚)`, precondition: '步7-8回执全approve；施工走批准通道,跳步整拒', ruler: 'commander', state: noReadback.state, blocks: gap('G6').blocks, evidence: evR },
    { seq: 10, step: '呈C5首抓闸另单放行（登记≠首抓,免费层一版总分截面微数据不抓,首抓放行令G7另下）', precondition: '步9回读全pass只到首抓闸呈裁', ruler: 'commander', state: c5Gate.state, blocks: gap('G7').blocks, evidence: evC },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 5, name: '幸福 WHR', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length,
    p5Items: p5.items.length, p5Ruled: '0/6', p5Unlocks: p5.unlocks,
    r5Items: r5.items.length, r5Ruled: '0/4', r5Seq: r5.seq, r5Steps: r5.steps.length,
    readbackItems: r5.readback.length, readbackFatal: r5.readback.filter(x => x.fatal).length,
    moneyGaps: [{ id: 'G10', ruler: 'James', blocksRegistration: false }],
    gates: {
      noReceipt: noReceipt.state,
      noReadback: noReadback.state, noReadbackMissing: noReadback.missing.length,
      fatalFail: fatalJudge.state, fatalFailIds: fatalJudge.fatalFail,
      simulatedAllPass: passJudge.state, simulatedCaptureAllowed: passJudge.captureAllowed,
      c5Gate: c5Gate.state, c5Executable: c5Gate.executable,
      c5GateSimulatedPass: c5GatePass.state, c5GateSimulatedCaptureAllowed: c5GatePass.captureAllowed,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1 sourceId/直链、步2双标、步3署名串、步4残差口径，步5/6锁二锁三并行备料后P5回执，再R5四项回执才谈登记施工；G10微数据付费升James不挡免费层登记前置',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 5) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10) errs.push('audit gaps drift');
  if (p.p5Items !== 6 || p.p5Ruled !== '0/6') errs.push('P5 shape drift');
  if (p.r5Items !== 4 || p.r5Ruled !== '0/4' || p.r5Steps !== 5) errs.push('R5 shape drift');
  if (p.readbackItems !== 5 || p.readbackFatal !== 4) errs.push('readback shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/sourceId/.test(p.steps[0].step) || !/直链/.test(p.steps[0].step)) errs.push('sourceId/direct-link must lead the sequence');
    if (!/六因子和≠总分/.test(p.steps[3].step)) errs.push('residual calibre must keep factor-sum!=total');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (!Array.isArray(p.moneyGaps) || p.moneyGaps.length !== 1 || p.moneyGaps[0].id !== 'G10' || p.moneyGaps[0].ruler !== 'James' || p.moneyGaps[0].blocksRegistration !== false) errs.push('money gap must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.noReadback !== 'incomplete' || g.noReadbackMissing !== 5) errs.push('no-readback gate drift');
  if (g.fatalFail !== 'rollback-required') errs.push('fatal-fail gate drift');
  if (g.simulatedAllPass !== 'ready-for-capture-gate' || g.simulatedCaptureAllowed !== false) errs.push('simulated all-pass must stop at capture gate');
  if (g.c5Gate !== 'blocked-registration-readback' || g.c5Executable !== false) errs.push('C5 gate drift');
  if (g.c5GateSimulatedPass !== 'ready-for-capture-ruling' || g.c5GateSimulatedCaptureAllowed !== false) errs.push('C5 simulated pass must stop at ruling');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat5 WHR 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1 sourceId/直链未裁、P5六项已裁0/6、R5四项已裁0/4、登记回读incomplete缺5，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；无回读=${p.gates.noReadback}(缺${p.gates.noReadbackMissing})；致命fail=${p.gates.fatalFail}(${p.gates.fatalFailIds.join(',')})；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false；C5首抓闸=${p.gates.c5Gate}(executable=false)，模拟回读全pass也只到${p.gates.c5GateSimulatedPass}。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；免费层CC BY不覆盖Gallup微数据面；六因子和≠总分；三年期均值≠单年值；存量≠流量；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat5-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat5-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
