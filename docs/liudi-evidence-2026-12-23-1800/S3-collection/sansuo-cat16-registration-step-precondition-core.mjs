// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat16首抓前置实查(G1-G10)/备料包粒度2案+双面署名+tic清单/R16登记步派单(unlockOf+judgeReadback)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat16登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/回读缺项/致命回滚/全过只到首抓闸)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；BIS额外收费禁相容面(G10)升James且不挡登记前置，charging恒false
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat16-bis-precapture-audit-core.mjs';
import { PREP } from './sansuo-cat16-prep-granularity-attribution-tic-core.mjs';
import { SHEETS, unlockOf, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const r16 = SHEETS.find(s => s.sheetId === 'R16');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = unlockOf(null);
  const noReadback = judgeReadback('R16', {});
  const fatalResults = Object.fromEntries(r16.readback.map(x => [x.id, x.fatal && x.id === 'RB16-1' ? 'fail' : 'pass']));
  const fatalJudge = judgeReadback('R16', fatalResults);
  const passResults = Object.fromEntries(r16.readback.map(x => [x.id, 'pass']));
  const passJudge = judgeReadback('R16', passResults);
  const evAudit = 'sansuo-cat16-bis-precapture-audit-evidence-2026-12-23.md';
  const evPrep = 'sansuo-cat16-prep-granularity-attribution-tic-evidence-2026-12-23.md';
  const evReg = 'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: `双面粒度裁定(${audit.granularityOptions}案A分面/B整类,现${audit.granularityStatus})`, precondition: '无（登记前置第一步，G1；草案名非已登记名）', ruler: 'commander', state: 'draft-unruled', blocks: gap('G1').blocks, evidence: evPrep },
    { seq: 2, step: '首登指标集逐项点名(BIS债权存量一截面/IDS DT.*一指标)', precondition: '步1粒度裁定', ruler: 'commander', state: 'draft-unruled', blocks: gap('G2').blocks, evidence: evPrep },
    { seq: 3, step: `双面署名${audit.attributions}串定版+版次哈希钉`, precondition: '步1分面口径；抓取日首抓才钉不预填', ruler: 'commander', state: 'pending-evidence', blocks: gap('G3').blocks, evidence: evPrep },
    { seq: 4, step: '登记准备13字段补齐(已备6/余7)', precondition: '步1-3', ruler: 'commander', state: 'pending-evidence', blocks: gap('G4').blocks, evidence: evAudit },
    { seq: 5, step: 'P16试点回执approve且conditions清零', precondition: '步1-4备料齐；缺一不开登记步', ruler: 'commander', state: 'no-receipt-on-file', blocks: 'R16登记步开步', evidence: evReg },
    { seq: 6, step: `R16四项裁定(${r16.items.map(i => i.id).join('/')})`, precondition: '步5回执；无letterRef不算裁', ruler: 'commander', state: 'ruled-0-of-4', blocks: '登记施工', evidence: evReg },
    { seq: 7, step: r16.steps[0], precondition: '步6全approve-proposal且conditions清零；施工走批准通道', ruler: 'commander', state: 'not-executed', blocks: '分面写入（无快照不写入）', evidence: evReg },
    { seq: 8, step: `${r16.steps[1]}+${r16.steps[2]}`, precondition: '步7快照留证；分面混装/署名合并触发回滚', ruler: 'commander', state: 'not-executed', blocks: '首批指标落位', evidence: evPrep },
    { seq: 9, step: `${r16.steps[3]}+${r16.steps[4]}+回读判定${r16.readback.length}项(致命${r16.readback.filter(x => x.fatal).length})`, precondition: '步8完成；回读实数非自报，致命fail必回滚不删审计', ruler: 'commander', state: noReadback.state, blocks: gap('G9').blocks, evidence: evAudit },
    { seq: 10, step: '呈C16逐面一指标首抓闸另单放行（登记≠首抓）', precondition: '步9全pass只到首抓闸；首抓放行令另下，charging恒false', ruler: 'commander', state: audit.capGateState, blocks: gap('G9').blocks, evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 16, name: '跨境金融 BIS/世行IDS', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false, charging: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, score: audit.score,
    granularityOptions: audit.granularityOptions, granularityStatus: audit.granularityStatus,
    attributions: audit.attributions, ticItems: audit.ticItems,
    prepRecommendation: PREP.granularity.recommendation,
    r16Seq: r16.seq, r16Items: r16.items.length, r16Readback: r16.readback.length,
    r16Fatal: r16.readback.filter(x => x.fatal).length,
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
    nextStep: '指挥官按步序先裁步1粒度A/B、步2首登指标集、步3双署名定版，补步4登记字段后P16/R16回执；步7起施工走批准通道；G10收费禁相容升James不挡登记前置，charging恒false',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 16) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','charging','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.granularityOptions !== 2 || !/draft-unruled/.test(p.granularityStatus || '')) errs.push('granularity drift');
  if (p.attributions !== 2 || p.ticItems !== 7) errs.push('prep shape drift');
  if (p.r16Seq !== 6 || p.r16Items !== 4 || p.r16Readback !== 5 || p.r16Fatal !== 4) errs.push('R16 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/粒度/.test(p.steps[0].step) || !/首登指标/.test(p.steps[1].step)) errs.push('granularity/indicators must lead the sequence');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (p.moneyGap?.ruler !== 'James' || p.moneyGap?.blocksRegistration !== false) errs.push('money gap must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.noReadback !== 'incomplete' || g.noReadbackMissing !== 5) errs.push('no-readback gate drift');
  if (g.fatalFail !== 'rollback-required' || JSON.stringify(g.fatalFailIds) !== JSON.stringify(['RB16-1'])) errs.push('fatal gate drift');
  if (g.simulatedAllPass !== 'ready-for-capture-gate' || g.simulatedCaptureAllowed !== false) errs.push('simulated all-pass must stop at capture gate');
  if (g.capGateState !== 'blocked-registration-readback' || g.capGateExecutable !== false) errs.push('cap gate drift');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat16 BIS/世行IDS 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1粒度${p.granularityStatus}、P16无真回执、R16已裁0/4，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false，charging=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；无回读=${p.gates.noReadback}(缺${p.gates.noReadbackMissing})；致命fail=${p.gates.fatalFail}(${p.gates.fatalFailIds.join(',')})；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false；首抓闸=${p.gates.capGateState}。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；双面不混装、双署名不合并；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat16-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat16-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
