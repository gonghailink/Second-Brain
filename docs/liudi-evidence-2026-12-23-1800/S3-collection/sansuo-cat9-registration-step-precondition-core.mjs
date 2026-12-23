// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat9教育UIS/PISA首抓前置实查(G1-G10)/B波口径派单B9四项(unlockOf)/登记步派单judgeReadback(R9)/首抓闸派单gateOf(C9)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat9登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R9未知单/C9未知单，不模拟全过)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；ShareAlike×代理转售相容性(G3)升James且不挡内部面登记前置，裁前不进对外售卖面
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat9-education-precapture-audit-core.mjs';
import { SHEETS as B_SHEETS, unlockOf as bUnlockOf } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const b9 = B_SHEETS.find(s => s.sheetId === 'B9');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = bUnlockOf(null);
  const r9Judge = judgeReadback('R9', {});
  const c9Gate = gateOf('C9', {});
  const evAudit = 'sansuo-cat9-education-precapture-audit-evidence-2026-12-23.md';
  const evB = 'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md';
  const evReview = 'sansuo-cat9-education-review-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'B9-1锁一指标清单逐名+直链+sourceId落格(UIS原始表指标逐名钉,常修订以提取日期钉版本面)', precondition: '无（登记前置第一步，G1）', ruler: 'commander', state: 'draft-unruled', blocks: gap('G1').blocks, evidence: evB },
    { seq: 2, step: 'B9-2署名串与versionPin定版(完整URL+提取日期/不暗示背书/CC BY-SA随行,改编同许可标记随行,logo另行许可不入串)', precondition: '步1指标清单', ruler: 'commander', state: 'draft-unruled', blocks: gap('G2').blocks, evidence: evB },
    { seq: 3, step: 'B9-3毛/净率分子分母复算口径定版(同版同截面才复算,毛率超100只点名不判错,净率超100判分母口径破,容差定版)', precondition: '步1-2', ruler: 'commander', state: 'draft-unruled', blocks: gap('G4').blocks, evidence: evB },
    { seq: 4, step: 'B9-4锁二PISA主源取舍+OECD条款官方直读派工+对齐窗(UIS年频×PISA三年轮声明对齐窗,低响应率处置,非全球范围声明;许可半过未补齐不冒充已过)', precondition: '步1截面；候选≠已点名≠已独立', ruler: 'commander', state: 'licence-half-passed-terms-unread', blocks: gap('G5').blocks, evidence: evReview },
    { seq: 5, step: '同源冒充禁令落格(EdStats与UIS同源不重复收不充独立腿,PISA三科分表不平均,等级占比只判和=100%恒等)', precondition: '步4主源取舍；与步4并行备料', ruler: 'commander', state: 'pending-evidence', blocks: gap('G6').blocks, evidence: evAudit },
    { seq: 6, step: '锁三专利痕迹滞后窗定版与cat15接入(声明滞后窗内只判方向不冒充即时因果,教育参考年与专利年对齐)', precondition: '步1截面；待cat15建成,不挡锁一登记写入', ruler: 'commander', state: 'pending-evidence', blocks: gap('G7').blocks, evidence: evAudit },
    { seq: 7, step: `B9四项回执approve且conditions清零(${b9.items.map(i => i.id).join('/')},已裁0/4)`, precondition: '步1-6备料齐；无letterRef不算裁', ruler: 'commander', state: 'no-receipt-on-file', blocks: gap('G8').blocks, evidence: evB },
    { seq: 8, step: '立R9登记单(登记项/回读项/致命项逐名,现无单)', precondition: '步7回执；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: gap('G9').blocks, evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r9Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈C9首抓闸另单放行（登记≠首抓,现无C9单,首抓放行令另下,仅内部面,转售面仍关闸）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: c9Gate.state, blocks: gap('G10').blocks, evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 9, name: '教育 UIS/PISA', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length, auditChain: audit.chain.length,
    hasR9: r9Judge.state === 'unknown-sheet' ? false : true,
    hasC9: c9Gate.state === 'unknown-sheet' ? false : true,
    b9Items: b9.items.length, b9Ruled: '0/4', b9Unlocks: b9.unlocks,
    moneyGaps: [{ id: 'G3', ruler: 'James', blocksRegistration: false }],
    gates: {
      noReceipt: noReceipt.state,
      r9Readback: r9Judge.state, r9Executable: r9Judge.executable,
      c9Gate: c9Gate.state, c9Executable: c9Gate.executable,
      simulatedAllPass: 'unavailable-no-r9-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1指标清单、步2署名串、步3复算口径、步4 PISA主源与OECD条款直读，步5/6并行备料后B9回执；步8立R9单才谈登记施工；G3 ShareAlike转售相容性升James不挡内部面登记前置，裁前不进售卖面',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 9) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10 || p.auditChain !== 8) errs.push('audit shape drift');
  if (p.hasR9 !== false || p.hasC9 !== false) errs.push('cat9 must have no R9/C9 sheet yet');
  if (p.b9Items !== 4 || p.b9Ruled !== '0/4') errs.push('B9 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/指标清单/.test(p.steps[0].step) || !/sourceId/.test(p.steps[0].step)) errs.push('indicator list must lead the sequence');
    if (!/CC BY-SA/.test(p.steps[1].step)) errs.push('ShareAlike must travel with attribution');
    if (!/同源/.test(p.steps[4].step)) errs.push('same-source ban must be a step');
    if (!/立R9登记单/.test(p.steps[7].step)) errs.push('step8 must open R9 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (!Array.isArray(p.moneyGaps) || p.moneyGaps.length !== 1 || p.moneyGaps[0].id !== 'G3' || p.moneyGaps[0].ruler !== 'James' || p.moneyGaps[0].blocksRegistration !== false) errs.push('money gap must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r9Readback !== 'unknown-sheet' || g.r9Executable !== false) errs.push('R9 gate drift');
  if (g.c9Gate !== 'unknown-sheet' || g.c9Executable !== false) errs.push('C9 gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r9-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R9 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat9 教育 UIS/PISA 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1指标清单未落格、B9四项已裁0/4、无R9登记单、无C9首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R9回读=${p.gates.r9Readback}(executable=false)；C9首抓闸=${p.gates.c9Gate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；UIS许可过带ShareAlike≠可自由转售，PISA许可半过≠已过，EdStats同源不充独立腿，三科不平均，非全球不冒充全球；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat9-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat9-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
