// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat8医疗WHO/GBD首抓前置实查(G1-G10)/A波第二批派单P8六项(unlockOf)/登记步派单R8四项+judgeReadback(R8)/首抓闸派单gateOf(C8)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat8登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/无回读/致命fail回滚/模拟全pass只到首抓闸/C8闸挡下)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；GBD商用询价(G3)升James且不挡WHO免费面登记前置
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat8-health-precapture-audit-core.mjs';
import { SHEETS as P_SHEETS, unlockOf as pUnlockOf } from './sansuo-a-wave-second-dispatch-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const p8 = P_SHEETS.find(s => s.sheetId === 'P8');
  const r8 = REG_SHEETS.find(s => s.sheetId === 'R8');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = pUnlockOf(null);
  const noReadback = judgeReadback('R8', {});
  const fatalId = r8.readback.find(x => x.fatal).id;
  const passResults = {}; for (const x of r8.readback) passResults[x.id] = 'pass';
  const fatalResults = { ...passResults, [fatalId]: 'fail' };
  const fatalJudge = judgeReadback('R8', fatalResults);
  const passJudge = judgeReadback('R8', passResults);
  const c8Gate = gateOf('C8', {});
  const c8GatePass = gateOf('C8', passResults);
  const evAudit = 'sansuo-cat8-health-precapture-audit-evidence-2026-12-23.md';
  const evP = 'sansuo-a-wave-second-dispatch-evidence-2026-12-23.md';
  const evR = 'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md';
  const evC = 'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'P8-1锁一WHO本体一先行登记定版(sourceId+逐名指标截面清单,按截面取不整库下载,GBD面不进本单)', precondition: '无（登记前置第一步，G1）', ruler: 'commander', state: 'draft-unruled', blocks: gap('G1').blocks, evidence: evP },
    { seq: 2, step: 'P8-2逐集许可例外与第三方署名集核查口径(逐集核例外,第三方集剔出或单独标,不混入CC BY段)', precondition: '步1指标截面清单；R8硬前置=逐集核查清单齐', ruler: 'commander', state: 'pending-evidence', blocks: gap('G2').blocks, evidence: evP },
    { seq: 3, step: 'P8-3 versionPin与署名串定版(估计修订版次钉+元数据署名格式逐字随行,不暗示背书,名称徽标不用)', precondition: '步1-2', ruler: 'commander', state: 'draft-unruled', blocks: gap('G1').blocks, evidence: evP },
    { seq: 4, step: 'P8-4恒等复算口径定版(DALY=YLL+YLD,标化vs粗率声明,恒等成立不证明数真)', precondition: '步1；与步2-3并行备料', ruler: 'commander', state: 'draft-unruled', blocks: gap('G10').blocks, evidence: evP },
    { seq: 5, step: 'P8-5锁二wb全球健康段落点+残段四缺补齐(vintage/referenceYear/coverage/unit)+真独立腿点名(只查不抓,同源折扣登记)', precondition: '步1；不挡锁一登记写入,挡锁二独立腿认定', ruler: 'commander', state: 'candidates-not-named', blocks: gap('G4').blocks, evidence: evAudit },
    { seq: 6, step: 'P8-6锁三年龄结构勾稽接入序(待cat10登记后接入65+占比方向勾稽)+滞后窗定版', precondition: '步1+cat10登记；与步5并行备料,不挡锁一登记写入', ruler: 'commander', state: 'pending-evidence', blocks: gap('G6').blocks, evidence: evAudit },
    { seq: 7, step: `P8六项回执approve且conditions清零(${p8.items.map(i => i.id).join('/')},已裁0/6)`, precondition: '步1-6备料齐；无letterRef不算裁', ruler: 'commander', state: 'no-receipt-on-file', blocks: gap('G7').blocks, evidence: evP },
    { seq: 8, step: `R8四项回执approve(${r8.items.map(i => i.id).join('/')},已裁0/4;登记序/施工步序/回读致命标/回滚定版)`, precondition: '步7 P8回执；R8前置=P8回执approve且conditions清零+逐集核查清单齐', ruler: 'commander', state: 'no-receipt-on-file', blocks: '登记施工', evidence: evR },
    { seq: 9, step: `登记施工(${r8.steps.join('→')};回读${r8.readback.length}项致命${r8.readback.filter(x => x.fatal).length},致命fail回滚)`, precondition: '步7-8回执全approve；施工走批准通道,跳步整拒', ruler: 'commander', state: noReadback.state, blocks: gap('G8').blocks, evidence: evR },
    { seq: 10, step: '呈C8首抓闸另单放行（登记≠首抓,仅WHO数据集指标截面一版跑DALY恒等复算,GBD面不抓,首抓放行令G9另下）', precondition: '步9回读全pass只到首抓闸呈裁', ruler: 'commander', state: c8Gate.state, blocks: gap('G9').blocks, evidence: evC },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 8, name: '医疗 WHO/GBD', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length,
    p8Items: p8.items.length, p8Ruled: '0/6', p8Unlocks: p8.unlocks,
    r8Items: r8.items.length, r8Ruled: '0/4', r8Seq: r8.seq, r8Steps: r8.steps.length,
    readbackItems: r8.readback.length, readbackFatal: r8.readback.filter(x => x.fatal).length,
    moneyGaps: [{ id: 'G3', ruler: 'James', blocksRegistration: false }],
    gates: {
      noReceipt: noReceipt.state,
      noReadback: noReadback.state, noReadbackMissing: noReadback.missing.length,
      fatalFail: fatalJudge.state, fatalFailIds: fatalJudge.fatalFail,
      simulatedAllPass: passJudge.state, simulatedCaptureAllowed: passJudge.captureAllowed,
      c8Gate: c8Gate.state, c8Executable: c8Gate.executable,
      c8GateSimulatedPass: c8GatePass.state, c8GateSimulatedCaptureAllowed: c8GatePass.captureAllowed,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1 sourceId/指标截面、步2逐集例外核查、步3版次钉/署名串、步4恒等口径，步5/6锁二锁三并行备料后P8回执，再R8四项回执才谈登记施工；G3 GBD商用询价升James不挡WHO免费面登记前置',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 8) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10) errs.push('audit gaps drift');
  if (p.p8Items !== 6 || p.p8Ruled !== '0/6') errs.push('P8 shape drift');
  if (p.r8Items !== 4 || p.r8Ruled !== '0/4' || p.r8Steps !== 5) errs.push('R8 shape drift');
  if (p.readbackItems !== 5 || p.readbackFatal !== 4) errs.push('readback shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/sourceId/.test(p.steps[0].step) || !/指标截面/.test(p.steps[0].step)) errs.push('sourceId/section must lead the sequence');
    if (!/恒等成立不证明数真/.test(p.steps[3].step)) errs.push('identity calibre must keep identity!=truth');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (!Array.isArray(p.moneyGaps) || p.moneyGaps.length !== 1 || p.moneyGaps[0].id !== 'G3' || p.moneyGaps[0].ruler !== 'James' || p.moneyGaps[0].blocksRegistration !== false) errs.push('money gap must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.noReadback !== 'incomplete' || g.noReadbackMissing !== 5) errs.push('no-readback gate drift');
  if (g.fatalFail !== 'rollback-required') errs.push('fatal-fail gate drift');
  if (g.simulatedAllPass !== 'ready-for-capture-gate' || g.simulatedCaptureAllowed !== false) errs.push('simulated all-pass must stop at capture gate');
  if (g.c8Gate !== 'blocked-registration-readback' || g.c8Executable !== false) errs.push('C8 gate drift');
  if (g.c8GateSimulatedPass !== 'ready-for-capture-ruling' || g.c8GateSimulatedCaptureAllowed !== false) errs.push('C8 simulated pass must stop at ruling');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat8 医疗 WHO/GBD 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1 sourceId/指标截面未裁、P8六项已裁0/6、R8四项已裁0/4、登记回读incomplete缺5，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；无回读=${p.gates.noReadback}(缺${p.gates.noReadbackMissing})；致命fail=${p.gates.fatalFail}(${p.gates.fatalFailIds.join(',')})；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false；C8首抓闸=${p.gates.c8Gate}(executable=false)，模拟回读全pass也只到${p.gates.c8GateSimulatedPass}。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；WHO数据集面CC BY不覆盖GBD商用面与第三方集；WHO出版物NC面与数据集面分开；恒等成立不证明数真；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat8-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat8-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
