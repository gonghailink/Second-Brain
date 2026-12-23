// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat11能源首抓前置实查(G1-G10)/B波口径派单B11四项(unlockOf)/登记步派单judgeReadback(R11)/首抓闸派单gateOf(C11)；只读本地，不登记不首抓不注册不付费不部署不调API不注册key
// ③输出: cat11登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R11未知单/C11未知单，不模拟全过)；开放面EIA/Ember先行与EI半过面/IEA商用面分开不互冒充
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；EI书面许可涉费(G3)与IEA商用许可询价(G4)升James且不挡开放面登记前置，裁前EI/IEA面关闸不抓
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat11-energy-precapture-audit-core.mjs';
import { SHEETS as B_SHEETS, unlockOf as bUnlockOf } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const b11 = B_SHEETS.find(s => s.sheetId === 'B11');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = bUnlockOf(null);
  const r11Judge = judgeReadback('R11', {});
  const c11Gate = gateOf('C11', {});
  const evAudit = 'sansuo-cat11-energy-precapture-audit-evidence-2026-12-23.md';
  const evB = 'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md';
  const evReview = 'sansuo-cat11-energy-review-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'B11-1开放面先行范围定版(EIA公共领域+Ember CC-BY-4.0一截面分源登记,署名带出版日期/来源随行,第三方例外剔出,API key口径未裁前走批量免钥匙路)', precondition: '无（登记前置第一步，G1）', ruler: 'commander', state: 'draft-unruled', blocks: gap('G1').blocks, evidence: evB },
    { seq: 2, step: 'B11-2 EI年鉴专属许可文本补查派工(只查不抓,未查得前EI面不登记不首抓,免费访问不等于再分发许可)', precondition: '步1开放面范围；EI面与开放面分开', ruler: 'commander', state: 'licence-half-passed-text-unchecked', blocks: gap('G2').blocks, evidence: evReview },
    { seq: 3, step: 'B11-3多面分开纪律定版(EI/IEA/EIA/Ember逐面许可标签随行,OWID/UKERC转引不覆盖本体授权,IEA文本CC BY不冒充数据集许可)', precondition: '步1-2', ruler: 'commander', state: 'draft-unruled', blocks: gap('G5').blocks, evidence: evB },
    { seq: 4, step: 'B11-4截面口径落格(指标/单位/参考年逐面映射,fuelScope/stockScope字典扩容,映射表落格后才对账,分歧不平均)', precondition: '步1截面', ruler: 'commander', state: 'draft-unruled', blocks: gap('G6').blocks, evidence: evB },
    { seq: 5, step: '锁二对照腿点名(EIA非全球覆盖处置/Ember仅电力面/库存口径对齐定版,残段不充全球段)', precondition: '步4截面；候选≠已点名≠已独立', ruler: 'commander', state: 'pending-evidence', blocks: gap('G7').blocks, evidence: evAudit },
    { seq: 6, step: '锁三物理痕迹补齐(referenceYear补、许可口径unclear清、滞后窗定版,痕迹面涉付费另升)', precondition: '步4截面；不挡开放面登记写入', ruler: 'commander', state: 'pending-evidence', blocks: gap('G8').blocks, evidence: evAudit },
    { seq: 7, step: `B11四项回执approve且conditions清零(${b11.items.map(i => i.id).join('/')},已裁0/4)`, precondition: '步1-6备料齐；无letterRef不算裁', ruler: 'commander', state: 'no-receipt-on-file', blocks: gap('G9').blocks, evidence: evB },
    { seq: 8, step: '立R11登记单(登记项/回读项/致命项逐名,开放面先行一截面,现无单)', precondition: '步7回执；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: gap('G10').blocks, evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r11Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈C11首抓闸另单放行（登记≠首抓,现无C11单,首抓放行令另下,仅开放面,EI/IEA面仍关闸等James）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: c11Gate.state, blocks: gap('G10').blocks, evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 11, name: '能源 EI/IEA/EIA', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length, auditChain: audit.chain.length,
    hasR11: r11Judge.state === 'unknown-sheet' ? false : true,
    hasC11: c11Gate.state === 'unknown-sheet' ? false : true,
    b11Items: b11.items.length, b11Ruled: '0/4', b11Unlocks: b11.unlocks,
    moneyGaps: [
      { id: 'G3', ruler: 'James', blocksRegistration: false },
      { id: 'G4', ruler: 'James', blocksRegistration: false },
    ],
    gates: {
      noReceipt: noReceipt.state,
      r11Readback: r11Judge.state, r11Executable: r11Judge.executable,
      c11Gate: c11Gate.state, c11Executable: c11Gate.executable,
      simulatedAllPass: 'unavailable-no-r11-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1开放面先行范围、步2 EI许可文本补查、步3多面分开纪律、步4截面口径，步5/6并行备料后B11回执；步8立R11单才谈登记施工；G3 EI书面许可涉费与G4 IEA商用询价升James不挡开放面登记前置，裁前EI/IEA面关闸不抓',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 11) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10 || p.auditChain !== 8) errs.push('audit shape drift');
  if (p.hasR11 !== false || p.hasC11 !== false) errs.push('cat11 must have no R11/C11 sheet yet');
  if (p.b11Items !== 4 || p.b11Ruled !== '0/4') errs.push('B11 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/开放面先行/.test(p.steps[0].step) || !/EIA/.test(p.steps[0].step) || !/Ember/.test(p.steps[0].step)) errs.push('open face must lead the sequence');
    if (!/只查不抓/.test(p.steps[1].step)) errs.push('EI face must stay check-only');
    if (!/多面分开/.test(p.steps[2].step)) errs.push('multi-face separation must be a step');
    if (!/立R11登记单/.test(p.steps[7].step)) errs.push('step8 must open R11 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (!Array.isArray(p.moneyGaps) || p.moneyGaps.length !== 2 || p.moneyGaps.map(g => g.id).join('/') !== 'G3/G4' || p.moneyGaps.some(g => g.ruler !== 'James' || g.blocksRegistration !== false)) errs.push('money gaps must escalate to James and not block open-face registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r11Readback !== 'unknown-sheet' || g.r11Executable !== false) errs.push('R11 gate drift');
  if (g.c11Gate !== 'unknown-sheet' || g.c11Executable !== false) errs.push('C11 gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r11-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R11 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat11 能源 EI/IEA/EIA 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1开放面先行范围未裁、B11四项已裁0/4、无R11登记单、无C11首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R11回读=${p.gates.r11Readback}(executable=false)；C11首抓闸=${p.gates.c11Gate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；EI免费访问≠再分发许可，IEA文本CC BY≠数据集许可，EIA公共领域≠第三方材料可商用，Ember报告口径≠数据本体口径，四面不互冒充；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat11-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat11-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
