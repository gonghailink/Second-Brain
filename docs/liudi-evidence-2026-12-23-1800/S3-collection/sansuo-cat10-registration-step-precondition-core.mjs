// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat10首抓前置实查(G1/G5/G6先裁)/首登登记草案12字段/R10登记步派单(unlockOf+judgeReadback)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat10登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/回读缺项/致命回滚/全过只到首抓闸)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；Henley涉钱面升James且不挡登记步
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat10-wpp-precapture-audit-core.mjs';
import { buildDraft } from './sansuo-cat10-first-registration-draft-core.mjs';
import { SHEETS, unlockOf, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const draft = buildDraft();
  const r10 = SHEETS.find(s => s.sheetId === 'R10');
  const gap = id => audit.gaps.find(g => g.id === id);
  // 闸实算：无真回执/无回读结果时上游判定器必拒；模拟全过只到首抓闸，captureAllowed仍false
  const noReceipt = unlockOf(null);
  const noReadback = judgeReadback('R10', {});
  const fatalResults = Object.fromEntries(r10.readback.map(x => [x.id, x.fatal && x.id === 'RB10-3' ? 'fail' : 'pass']));
  const fatalJudge = judgeReadback('R10', fatalResults);
  const passResults = Object.fromEntries(r10.readback.map(x => [x.id, 'pass']));
  const passJudge = judgeReadback('R10', passResults);
  const steps = [
    { seq: 1, step: 'G1选类打分口径/10类先行裁定', precondition: '无（登记面第一裁）', ruler: 'commander', state: 'pending-ruling', blocks: gap('G1').blocks, evidence: 'sansuo-cat10-wpp-precapture-audit-evidence-2026-12-23.md' },
    { seq: 2, step: 'G5源编号cat10-un-wpp与12字段口径定版', precondition: '步1裁定', ruler: 'commander', state: 'pending-ruling', blocks: gap('G5').blocks, evidence: 'sansuo-cat10-first-registration-draft-evidence-2026-12-23.md' },
    { seq: 3, step: 'P10试点回执approve且conditions清零', precondition: '步1+步2裁定', ruler: 'commander', state: 'no-receipt-on-file', blocks: 'R10登记步开步', evidence: 'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md' },
    { seq: 4, step: `R10四项裁定(${r10.items.map(i => i.id).join('/')})`, precondition: '步3回执；无letterRef不算裁', ruler: 'commander', state: 'ruled-0-of-4', blocks: '登记施工', evidence: 'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md' },
    { seq: 5, step: r10.steps[0], precondition: '步4全approve-proposal且conditions清零；施工走批准通道', ruler: 'commander', state: 'not-executed', blocks: '字段写入（无快照不写入）', evidence: 'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md' },
    { seq: 6, step: r10.steps[1], precondition: '步5快照留证；12字段照定版逐字', ruler: 'commander', state: 'not-executed', blocks: '双署名落位', evidence: 'sansuo-cat10-first-registration-draft-evidence-2026-12-23.md' },
    { seq: 7, step: r10.steps[2], precondition: '步6写入完成；双署名缺一不入账', ruler: 'commander', state: 'not-executed', blocks: '计数回读', evidence: 'sansuo-cat10-first-registration-draft-evidence-2026-12-23.md' },
    { seq: 8, step: r10.steps[3], precondition: '步7完成；回读实数非自报', ruler: 'commander', state: 'not-executed', blocks: '回读判定', evidence: 'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md' },
    { seq: 9, step: `回读判定${r10.readback.length}项(致命${r10.readback.filter(x => x.fatal).length})+草案回读清单${draft.readbackChecklist.length}项`, precondition: '步8计数实增1/83；致命fail必回滚不删审计', ruler: 'commander', state: noReadback.state, blocks: gap('G7').blocks, evidence: 'sansuo-cat10-wpp-precapture-audit-evidence-2026-12-23.md' },
    { seq: 10, step: '呈C10首抓闸另单放行（登记≠首抓）', precondition: '步9全pass只到首抓闸；首抓放行令另下', ruler: 'commander', state: audit.capGateState, blocks: gap('G8').blocks, evidence: 'sansuo-cat10-wpp-precapture-audit-evidence-2026-12-23.md' },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 10, name: '人口 UN WPP', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, draftFields: draft.fields.length, draftStatus: draft.status,
    r10Seq: r10.seq, r10Items: r10.items.length, r10Readback: r10.readback.length,
    r10Fatal: r10.readback.filter(x => x.fatal).length,
    henleyGap: { id: gap('G9').id, ruler: gap('G9').ruler, blocksRegistration: false },
    gates: {
      noReceipt: noReceipt.state,
      noReadback: noReadback.state, noReadbackMissing: (noReadback.missing || []).length,
      fatalFail: fatalJudge.state, fatalFailIds: fatalJudge.fatalFail || [],
      simulatedAllPass: passJudge.state, simulatedCaptureAllowed: passJudge.captureAllowed,
      capGateState: audit.capGateState, capGateExecutable: audit.capGateExecutable,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1 G1、步2 G5，再P10/R10回执；步5起施工走批准通道；G9 Henley升James不挡登记',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 10) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.draftFields !== 12 || p.draftStatus !== 'draft-unregistered') errs.push('draft drift');
  if (p.r10Seq !== 1 || p.r10Items !== 4 || p.r10Readback !== 5 || p.r10Fatal !== 4) errs.push('R10 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/G1/.test(p.steps[0].step) || !/G5/.test(p.steps[1].step)) errs.push('G1/G5 must lead the sequence');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (p.henleyGap?.ruler !== 'James' || p.henleyGap?.blocksRegistration !== false) errs.push('Henley must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.noReadback !== 'incomplete' || g.noReadbackMissing !== 5) errs.push('no-readback gate drift');
  if (g.fatalFail !== 'rollback-required' || JSON.stringify(g.fatalFailIds) !== JSON.stringify(['RB10-3'])) errs.push('fatal gate drift');
  if (g.simulatedAllPass !== 'ready-for-capture-gate' || g.simulatedCaptureAllowed !== false) errs.push('simulated all-pass must stop at capture gate');
  if (g.capGateState !== 'blocked-registration-readback' || g.capGateExecutable !== false) errs.push('cap gate drift');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat10 UN WPP 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1 G1/步2 G5未裁、P10无真回执、R10已裁0/4，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；无回读=${p.gates.noReadback}(缺${p.gates.noReadbackMissing})；致命fail=${p.gates.fatalFail}(${p.gates.fatalFailIds.join(',')})；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false；首抓闸=${p.gates.capGateState}。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat10-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat10-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
