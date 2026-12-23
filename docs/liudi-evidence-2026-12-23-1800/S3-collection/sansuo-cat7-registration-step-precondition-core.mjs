// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat7人均GDP IMF WEO首抓前置实查(G1-G10)/B波口径派单B7四项(unlockOf)/登记步派单judgeReadback(R7)/首抓闸派单gateOf(C7)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat7登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R7未知单/C7未知单，不模拟全过)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；商用复用许可申请与许可费(G4)升James且不挡非商用内部面登记前置，bulk显式许可打包口径另裁
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat7-weo-precapture-audit-core.mjs';
import { SHEETS as B_SHEETS, unlockOf as bUnlockOf } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const b7 = B_SHEETS.find(s => s.sheetId === 'B7');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = bUnlockOf(null);
  const r7Judge = judgeReadback('R7', {});
  const c7Gate = gateOf('C7', {});
  const evAudit = 'sansuo-cat7-weo-precapture-audit-evidence-2026-12-23.md';
  const evB = 'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md';
  const evReview = 'sansuo-cat7-weo-review-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'B7-1自动采集口径裁定(API频次自律 vs 申请bulk显式许可;bulk automated download未经显式许可禁止,系统性自动抓取正撞此条)', precondition: '无（登记前置第一步，G1）', ruler: 'commander', state: 'draft-unruled', blocks: gap('G1').blocks, evidence: evB },
    { seq: 2, step: 'B7-2版本钉与截面定版(4月/10月期钉一期,NGDPDPC/PPPPC两指标一截面,实际/预测逐年分列预测不混实绩)', precondition: '步1自动采集口径', ruler: 'commander', state: 'draft-unruled', blocks: gap('G2').blocks, evidence: evB },
    { seq: 3, step: 'B7-3署名格式与下游传条款随行定版(署名+完整性+传条款三随行,单独售卖告知面关闸)', precondition: '步1-2', ruler: 'commander', state: 'draft-unruled', blocks: gap('G3').blocks, evidence: evB },
    { seq: 4, step: 'B7-4锁二源点名与对齐(世行wb全球段点名登记,分母/参考年对齐,容差定版时机;残段不充全球段,分歧不平均)', precondition: '步2截面；候选≠已点名≠已独立', ruler: 'commander', state: 'candidates-not-named', blocks: gap('G5').blocks, evidence: evReview },
    { seq: 5, step: '锁三全球痕迹面点名与勾稽口径(用电/税收痕迹全球段点名,滞后窗定版,人均分母与cat10 WPP咬合)', precondition: '步2截面；与步4并行备料,不挡非商用面登记写入', ruler: 'commander', state: 'pending-evidence', blocks: gap('G6').blocks, evidence: evAudit },
    { seq: 6, step: 'SDMX订阅key口径核清与实际/预测分界落格口径(只查口径不申请不调用,分歧落格真数跑法写死)', precondition: '步1-2；key申请涉账号另裁', ruler: 'commander', state: 'pending-evidence', blocks: gap('G10').blocks, evidence: evAudit },
    { seq: 7, step: `B7四项回执approve且conditions清零(${b7.items.map(i => i.id).join('/')},已裁0/4)`, precondition: '步1-6备料齐；无letterRef不算裁', ruler: 'commander', state: 'no-receipt-on-file', blocks: gap('G7').blocks, evidence: evB },
    { seq: 8, step: '立R7登记单(登记项/回读项/致命项逐名,现无单)', precondition: '步7回执；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: gap('G8').blocks, evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r7Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈C7首抓闸另单放行（登记≠首抓,现无C7单,首抓放行令另下,仅非商用内部面一期一截面）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: c7Gate.state, blocks: gap('G9').blocks, evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 7, name: '人均GDP IMF WEO', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length, auditChain: audit.chain.length,
    hasR7: r7Judge.state === 'unknown-sheet' ? false : true,
    hasC7: c7Gate.state === 'unknown-sheet' ? false : true,
    b7Items: b7.items.length, b7Ruled: '0/4', b7Unlocks: b7.unlocks,
    moneyGaps: [{ id: 'G4', ruler: 'James', blocksRegistration: false }],
    gates: {
      noReceipt: noReceipt.state,
      r7Readback: r7Judge.state, r7Executable: r7Judge.executable,
      c7Gate: c7Gate.state, c7Executable: c7Gate.executable,
      simulatedAllPass: 'unavailable-no-r7-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1自动采集口径、步2版本钉截面、步3署名传条款、步4锁二点名，步5/6并行备料后B7回执；步8立R7单才谈登记施工；G4商用许可申请与许可费升James不挡非商用内部面登记前置，bulk打包口径另裁',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 7) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10 || p.auditChain !== 8) errs.push('audit shape drift');
  if (p.hasR7 !== false || p.hasC7 !== false) errs.push('cat7 must have no R7/C7 sheet yet');
  if (p.b7Items !== 4 || p.b7Ruled !== '0/4') errs.push('B7 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/自动采集口径/.test(p.steps[0].step) || !/bulk/.test(p.steps[0].step)) errs.push('bulk calibre must lead the sequence');
    if (!/预测不混实绩/.test(p.steps[1].step)) errs.push('forecast must not mix with actuals');
    if (!/立R7登记单/.test(p.steps[7].step)) errs.push('step8 must open R7 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (!Array.isArray(p.moneyGaps) || p.moneyGaps.length !== 1 || p.moneyGaps[0].id !== 'G4' || p.moneyGaps[0].ruler !== 'James' || p.moneyGaps[0].blocksRegistration !== false) errs.push('money gap must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r7Readback !== 'unknown-sheet' || g.r7Executable !== false) errs.push('R7 gate drift');
  if (g.c7Gate !== 'unknown-sheet' || g.c7Executable !== false) errs.push('C7 gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r7-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R7 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat7 人均GDP IMF WEO 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1自动采集口径未裁、B7四项已裁0/4、无R7登记单、无C7首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R7回读=${p.gates.r7Readback}(executable=false)；C7首抓闸=${p.gates.c7Gate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；许可半过≠全过，非商用面与商用面不互冒充，预测不混实绩，残段不充全球段；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat7-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat7-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
