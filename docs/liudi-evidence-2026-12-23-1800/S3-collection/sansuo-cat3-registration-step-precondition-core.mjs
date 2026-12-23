// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线，C波五类登记步序第二类cat3）
// ②输入: 本地既有件真调用——cat3财富迁移首抓前置实查(G1-G10)/C波三路派单C3单四项(unlockOf)/登记步派单judgeReadback(R3)/首抓闸派单gateOf(cat3无单)；只读本地，不登记不首抓不注册不付费不询价不部署不调API
// ③输出: cat3登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R3未知单/首抓闸未知单，不模拟全过)；三路分支(买授权/公开页人工信号半锁/放弃锁一)分开不互冒充，爬虫路线永不解锁，C3单号已占三路单、首抓闸另单不复用；登记口径财富迁移非护照指数
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍(G1)与商用授权询价(G10)升James，G1挡登记开单、G10只挡买授权路与售卖面，裁前不开登记不询价不付款
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat3-wealth-precapture-audit-core.mjs';
import { SHEETS as C_SHEETS, unlockOf } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const c3 = C_SHEETS.find(s => s.sheetId === 'C3');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = unlockOf(null);
  const r3Judge = judgeReadback('R3', {});
  const capGate = gateOf('C3', {});
  const evAudit = 'sansuo-cat3-wealth-precapture-audit-evidence-2026-12-23.md';
  const evC = 'sansuo-c-wave-james-commercial-dispatch-evidence-2026-12-23.md';
  const evReview = 'sansuo-cat3-henley-review-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'C3-1锁一三路取舍(买商用授权/公开页人工信号半锁/放弃锁一,建议人工信号半锁先行+授权询价摸价后再裁;爬虫路线永不启用)', precondition: '无（C波登记前置第一步，G1，三路未裁不开登记单）', ruler: 'James', state: 'awaiting-james-three-route', blocks: gap('G1').blocks, evidence: evC },
    { seq: 2, step: `分支回执按所选路裁(${c3.items.slice(1).map(i => i.id).join('/')}:买授权→询价边界只询价不付款不签约/人工信号→半锁明示不进售卖面禁自动化抓取/放弃→锁一放弃记账重议触发;四项已裁0/4)`, precondition: '步1选路；无letterRef不算裁', ruler: 'James', state: 'no-receipt-on-file', blocks: '所选路解锁(询价闸/半锁备齐闸/放弃记账),均不解锁首抓付款', evidence: evC },
    { seq: 3, step: '许可全貌落格(Terms第7节商用须事先许可、第12节禁自动化访问明示随行,公开页可看≠可采集再分发;补证只查不抓)', precondition: '可与步1并行备料；补证≠授权', ruler: 'commander', state: 'licence-stop-outside-terms7-12', blocks: gap('G2').blocks, evidence: evAudit },
    { seq: 4, step: '登记字段落格(sourceId/文件直链/versionPin版次+发布日期/署名串,预估/实测逐行标记纪律,按所选路分面登记不混装;登记口径财富迁移非护照指数)', precondition: '步1选路+步3许可面', ruler: 'commander', state: 'draft-unruled', blocks: gap('G3').blocks, evidence: evAudit },
    { seq: 5, step: '净口径定版(wealthThresholdUsd财富门槛/netDefinition净口径/referenceYear/coverage/unit在真表落格,净流量不冒充总流量,预估不冒充实测)', precondition: '步4字段面；年报原始表本体未首抓未登记', ruler: 'commander', state: 'draft-unruled', blocks: `${gap('G2').blocks}/${gap('G4').blocks}`, evidence: evReview },
    { seq: 6, step: '锁二容器对照备齐(tic全持有人扩面,vintage/referenceYear/coverage/unit/nationalFlowDefinition落格,剔估值口径valuationAdjusted定版+avgWealth/bandLow/bandHigh声明,同源折扣登记;未剔估值不可判方向,带内不证明真)', precondition: '步5口径；涉付费面升James', ruler: 'commander', state: 'tic-safe-residual-only', blocks: `${gap('G5').blocks}/${gap('G6').blocks}/${gap('G7').blocks}`, evidence: evAudit },
    { seq: 7, step: '锁三生活痕迹点名(宜居/幸福去向拼图+房产/居留项目事件面点名登记,痕迹source/referenceYear/formula/coverageLevel落格,滞后窗lagYears定版,城市面不冒充国家声明)', precondition: '步4覆盖面；痕迹面涉付费升James', ruler: 'commander', state: 'trace-body-missing', blocks: `${gap('G8').blocks}/${gap('G9').blocks}`, evidence: evAudit },
    { seq: 8, step: '立R3登记单(登记项/回读项/致命项逐名,按所选路一面先行,现无单)', precondition: '步1-2回执+步3-7备料；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: '登记施工开单', evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r3Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈首抓闸另单放行（登记≠首抓,现无cat3首抓单,C3单号已占三路单不复用新单号待指挥官定,首抓放行令另下;买授权路另等James询价裁定,爬虫路线永不解锁）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: capGate.state, blocks: '首抓放行', evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 3, name: '财富迁移 Henley', wave: 'C', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length, auditChain: audit.chain.length,
    hasR3: r3Judge.state === 'unknown-sheet' ? false : true,
    hasCaptureGate: capGate.state === 'unknown-sheet' ? false : true,
    c3Items: c3.items.length, c3Ruled: '0/4', c3Ruler: c3.ruler, c3Unlocks: c3.unlocks,
    jamesGaps: [
      { id: 'G1', ruler: 'James', blocksRegistration: true },
      { id: 'G10', ruler: 'James', blocksRegistration: false, note: '只挡买授权路与售卖面' },
    ],
    gates: {
      noReceipt: noReceipt.state,
      r3Readback: r3Judge.state, r3Executable: r3Judge.executable,
      captureGate: capGate.state, captureGateExecutable: capGate.executable,
      simulatedAllPass: 'unavailable-no-r3-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: 'James先裁步1三路取舍与步2分支回执，指挥官并行派工步3许可面落格只查不抓、步6 tic扩持有人与剔估值口径、步7痕迹事件面点名；三路裁后按所选路补步4/5，步8立R3单才谈登记施工；G10询价升James只挡买授权路，裁前不询价不付款不首抓，爬虫路线永不启用',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 3 || p.wave !== 'C') errs.push('cat/wave drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10 || p.auditChain !== 7) errs.push('audit shape drift');
  if (p.hasR3 !== false || p.hasCaptureGate !== false) errs.push('cat3 must have no R3/capture-gate sheet yet');
  if (p.c3Items !== 4 || p.c3Ruled !== '0/4' || p.c3Ruler !== 'james') errs.push('C3 shape drift');
  if (!/爬虫路线永不解锁/.test(p.c3Unlocks || '')) errs.push('crawler route must stay never-unlocked');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/三路取舍/.test(p.steps[0].step) || p.steps[0].ruler !== 'James') errs.push('three-route ruling must lead and stay with James');
    if (!/爬虫路线永不启用/.test(p.steps[0].step)) errs.push('crawler route must stay excluded');
    if (p.steps[1].ruler !== 'James' || !/不解锁首抓付款/.test(p.steps[1].blocks)) errs.push('branch receipt must stay with James and not unlock capture/pay');
    if (!/只查不抓/.test(p.steps[2].step)) errs.push('licence completion must stay check-only');
    if (!/非护照指数/.test(p.steps[3].step)) errs.push('registration calibre must stay wealth-migration not passport index');
    if (!/预估不冒充实测/.test(p.steps[4].step)) errs.push('estimate must not pose as measured');
    if (!/立R3登记单/.test(p.steps[7].step)) errs.push('step8 must open R3 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step) || !/不复用/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture and C3 id not reused');
  }
  if (!Array.isArray(p.jamesGaps) || p.jamesGaps.length !== 2 || p.jamesGaps.map(g => g.id).join('/') !== 'G1/G10' || p.jamesGaps.some(g => g.ruler !== 'James')) errs.push('james gaps drift');
  else if (p.jamesGaps[0].blocksRegistration !== true || p.jamesGaps[1].blocksRegistration !== false) errs.push('G1 must block registration, G10 only buy route');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r3Readback !== 'unknown-sheet' || g.r3Executable !== false) errs.push('R3 gate drift');
  if (g.captureGate !== 'unknown-sheet' || g.captureGateExecutable !== false) errs.push('capture gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r3-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R3 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat3 财富迁移 Henley 登记步序前置包（C波第二类，2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1三路取舍待James、C3四项已裁0/4、无R3登记单、无cat3首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。登记口径为财富迁移（百万富翁净迁移），非护照指数。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R3回读=${p.gates.r3Readback}(executable=false)；首抓闸=${p.gates.captureGate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；公开页可看≠可采集再分发，爬虫兜底永不启用；预估不冒充实测、净流量不冒充总流量、未剔估值不可判方向、带内不证明真、城市面不冒充国家、分歧不平均，半锁明示不冒充完整三锁；不登记不首抓不询价不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch','--inquiry'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat3-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat3-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
