// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat1首抓前置实查(G1-G10,无R1/C1单)/B波口径派单B1五项(unlockOf)/登记步派单judgeReadback(R1)/首抓闸派单gateOf(C1)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat1登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R1未知单/C1未知单，不模拟全过)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；trusted researcher申请/付费面(G9)升James且不挡公开样本登记前置
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat1-epoch-precapture-audit-core.mjs';
import { SHEETS as B_SHEETS, unlockOf as bUnlockOf } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const b1 = B_SHEETS.find(s => s.sheetId === 'B1');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = bUnlockOf(null);
  const r1Judge = judgeReadback('R1', {});
  const c1Gate = gateOf('C1', {});
  const evAudit = 'sansuo-cat1-epoch-precapture-audit-evidence-2026-12-23.md';
  const evPrep = 'sansuo-cat1-prep-granularity-sample-attribution-capex-evidence-2026-12-23.md';
  const evB = 'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'cat1先行序/排队位置裁定(B波口径先裁,非A波六单)', precondition: '无（登记前置第一步，G1）', ruler: 'commander', state: 'order-pending', blocks: gap('G1').blocks, evidence: evAudit },
    { seq: 2, step: `B1-1登记粒度${audit.granularityOptions}案裁定+sourceId定名(草案cat1-epoch-gpu-clusters未登记)`, precondition: '步1排队序', ruler: 'commander', state: 'draft-unruled', blocks: gap('G2').blocks, evidence: evPrep },
    { seq: 3, step: `B1-2样本口径分列(样本标注${audit.sampleLabels}条:Planned分列/Certainty随行/匿名段标记)`, precondition: '步2粒度；样本10-20%不外推全集', ruler: 'commander', state: 'draft-unruled', blocks: gap('G4').blocks, evidence: evPrep },
    { seq: 4, step: 'B1-3署名串CC BY版本号分记+endpoint直链+CSV版次三钉纪律定版', precondition: '步2-3；抓取日/哈希首抓才钉不预填', ruler: 'commander', state: 'pending-evidence', blocks: gap('G3').blocks, evidence: evPrep },
    { seq: 5, step: `B1-4锁二Capex财报落点实查派工(清单${audit.capexChecklist}项,同源Hardware Cost禁充独立腿)`, precondition: '步2粒度；与步6并行备料', ruler: 'commander', state: 'pending-evidence', blocks: gap('G5').blocks, evidence: evPrep },
    { seq: 6, step: 'B1-5锁三电力痕迹全球段选源+PUE包络定版(中国段不充全球)', precondition: '步2粒度；与步5并行备料', ruler: 'commander', state: 'pending-evidence', blocks: gap('G6').blocks, evidence: evAudit },
    { seq: 7, step: `B1五项回执approve且conditions清零(${b1.items.map(i => i.id).join('/')})`, precondition: '步1-6备料齐；无letterRef不算裁', ruler: 'commander', state: 'no-receipt-on-file', blocks: 'R1登记单开单', evidence: evB },
    { seq: 8, step: '立R1登记单(登记项/回读项/致命项逐名,现无单)', precondition: '步7回执；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: gap('G7').blocks, evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r1Judge.state, blocks: gap('G7').blocks, evidence: evAudit },
    { seq: 10, step: '呈C1首抓闸另单放行（登记≠首抓,现无C1单）', precondition: '步9回读全pass只到首抓闸；首抓放行令另下', ruler: 'commander', state: c1Gate.state, blocks: gap('G8').blocks, evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 1, name: '算力 Epoch AI', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, score: audit.score,
    granularityOptions: audit.granularityOptions, sampleLabels: audit.sampleLabels, capexChecklist: audit.capexChecklist,
    hasR1: audit.hasR1, hasC1: audit.hasC1,
    b1Items: b1.items.length, b1Ruled: '0/5', b1Unlocks: b1.unlocks,
    moneyGap: { id: gap('G9').id, ruler: gap('G9').ruler, blocksRegistration: false },
    gates: {
      noReceipt: noReceipt.state,
      r1Readback: r1Judge.state, r1Executable: r1Judge.executable,
      c1Gate: c1Gate.state, c1Executable: c1Gate.executable,
      simulatedAllPass: 'unavailable-no-r1-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1排队序、步2粒度/sourceId、步3样本口径、步4署名版次钉，步5/6并行点名后B1回执；步8立R1单才谈登记施工；G9 trusted/付费升James不挡公开样本登记前置',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 1) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.score !== '4/6') errs.push('score drift');
  if (p.granularityOptions !== 2 || p.sampleLabels !== 7 || p.capexChecklist !== 8) errs.push('prep shape drift');
  if (p.hasR1 !== false || p.hasC1 !== false) errs.push('cat1 must have no R1/C1 sheet yet');
  if (p.b1Items !== 5 || p.b1Ruled !== '0/5') errs.push('B1 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/先行序/.test(p.steps[0].step) || !/粒度/.test(p.steps[1].step)) errs.push('order/granularity must lead the sequence');
    if (!/立R1登记单/.test(p.steps[7].step)) errs.push('step8 must open R1 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (p.moneyGap?.ruler !== 'James' || p.moneyGap?.blocksRegistration !== false) errs.push('money gap must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r1Readback !== 'unknown-sheet' || g.r1Executable !== false) errs.push('R1 gate drift');
  if (g.c1Gate !== 'unknown-sheet' || g.c1Executable !== false) errs.push('C1 gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r1-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R1 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat1 Epoch AI 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1排队序未裁、B1五项已裁0/5、无R1登记单、无C1首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R1回读=${p.gates.r1Readback}(executable=false)；C1首抓闸=${p.gates.c1Gate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；样本10–20%≠全集，匿名段≠完整；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat1-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat1-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
