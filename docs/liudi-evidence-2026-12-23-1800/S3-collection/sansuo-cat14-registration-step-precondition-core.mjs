// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线，C波五类登记步序第五类cat14）
// ②输入: 本地既有件真调用——cat14军费SIPRI首抓前置实查(G1-G10)/C波三路派单C14单四项(unlockOf)/登记步派单judgeReadback(R14)/首抓闸派单gateOf(cat14无单)；只读本地，不登记不首抓不注册不付费不询价不部署不调API
// ③输出: cat14登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R14未知单/首抓闸未知单，不模拟全过)；三路分支(申请商用许可/非商用<10%引用半锁/放弃锁一)分开不互冒充，免费下载≠商用权，C14单号已占三路单、首抓闸另单不复用；fair use双条件同满，占比分母异源、现价不变价分开判，TIV不是钱，军费单榜不入湖
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍(G1)及SIPRI商用许可版税询价(G10)升James，G1挡登记开单、G10只挡买授权路与售卖面，裁前不开登记不询价不付款
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat14-sipri-precapture-audit-core.mjs';
import { SHEETS as C_SHEETS, unlockOf } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const c14 = C_SHEETS.find(s => s.sheetId === 'C14');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = unlockOf(null);
  const r14Judge = judgeReadback('R14', {});
  const capGate = gateOf('C14', {});
  const evAudit = 'sansuo-cat14-sipri-precapture-audit-evidence-2026-12-23.md';
  const evC = 'sansuo-c-wave-james-commercial-dispatch-evidence-2026-12-23.md';
  const evReview = 'sansuo-cat14-sipri-review-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'C14-1锁一三路取舍(申请SIPRI商用许可/非商用<10%引用半锁明示/放弃锁一,建议<10%引用半锁先行明示、商用许可版税询价回James再裁;免费下载≠商用权)', precondition: '无（C波登记前置第一步，G1，三路未裁不开登记单）', ruler: 'James', state: 'awaiting-james-three-route', blocks: gap('G1').blocks, evidence: evC },
    { seq: 2, step: `分支回执按所选路裁(${c14.items.slice(1).map(i => i.id).join('/')}:买授权→商用许可版税只询价不付款不签约/引用半锁→严格<10%且非商用署名随行不进商用售卖面/放弃→锁一放弃记账重议触发;四项已裁0/4)`, precondition: '步1选路；无letterRef不算裁', ruler: 'James', state: 'no-receipt-on-file', blocks: '所选路解锁(询价闸/半锁备齐闸/放弃记账),均不解锁首抓付款', evidence: evC },
    { seq: 3, step: '许可面落格(fair use双条件同满:非商用且复现<10%数据集,商用须授权通常付合理版税,整表入湖再分发超界,许可停门外明示随行;补证只查不抓)', precondition: '可与步1并行备料；补证≠授权', ruler: 'commander', state: 'licence-public-pass-commercial-stop-outside-sipri', blocks: gap('G2').blocks, evidence: evAudit },
    { seq: 4, step: '登记字段落格(sourceId/versionPin修订版日期与常量美元基年2024双标/署名串DOI随行/非商用<10%引用比例计量法,年更可修订任意年须标版次;军费单榜不入湖纪律落格)', precondition: '步1选路+步3许可面', ruler: 'commander', state: 'draft-unruled', blocks: `${gap('G3').blocks}/${gap('G4').blocks}`, evidence: evAudit },
    { seq: 5, step: '口径分离定版(现价/不变价双口径截面分开判不混比,占GDP比原分母源声明落格,基年未声明不可判,混口径比水平整单点名)', precondition: '步4字段面；SIPRI原表本体未首抓未登记', ruler: 'commander', state: 'draft-unruled', blocks: gap('G5').blocks, evidence: evReview },
    { seq: 6, step: '锁二WEO分母容器对照备齐(WEO GDP分母本体登记面落格,占比原分母源与复算分母源异名核查,同源复算只标不可判不称咬合,汇率换算口径fxBasis声明核格,容差与版本差口径定版;分歧不平均不凑平)', precondition: '步5口径分离；cat7锁一未登记，对照涉WEO商用面升James', ruler: 'commander', state: 'weo-denominator-body-missing', blocks: `${gap('G6').blocks}/${gap('G7').blocks}`, evidence: evAudit },
    { seq: 7, step: '锁三物理痕迹点名(军贸/装备交付事件面落点登记,TIV不是钱、交付量不冒充军费金额;滞后窗长度定版,referenceYear与交付口径TIV/件数落格,痕迹面许可核格)', precondition: '步4覆盖面；痕迹源涉付费/商用许可升James', ruler: 'commander', state: 'trace-delivery-body-missing', blocks: `${gap('G8').blocks}/${gap('G9').blocks}`, evidence: evAudit },
    { seq: 8, step: '立R14登记单(登记项/回读项/致命项逐名,按所选路一面先行,现无单)', precondition: '步1-2回执+步3-7备料；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: '登记施工开单', evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r14Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈首抓闸另单放行（登记≠首抓,现无cat14首抓单,C14单号已占三路单不复用新单号待指挥官定,首抓放行令另下;买授权路另等James询价裁定）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: capGate.state, blocks: '首抓放行', evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 14, name: '军费 SIPRI', wave: 'C', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length, auditChain: audit.chain.length,
    hasR14: r14Judge.state === 'unknown-sheet' ? false : true,
    hasCaptureGate: capGate.state === 'unknown-sheet' ? false : true,
    c14Items: c14.items.length, c14Ruled: '0/4', c14Ruler: c14.ruler, c14Unlocks: c14.unlocks,
    jamesGaps: [
      { id: 'G1', ruler: 'James', blocksRegistration: true },
      { id: 'G10', ruler: 'James', blocksRegistration: false, note: '只挡买授权路与售卖面' },
    ],
    gates: {
      noReceipt: noReceipt.state,
      r14Readback: r14Judge.state, r14Executable: r14Judge.executable,
      captureGate: capGate.state, captureGateExecutable: capGate.executable,
      simulatedAllPass: 'unavailable-no-r14-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: 'James先裁步1三路取舍、步2分支回执，指挥官并行派工步3许可面落格只查不抓、步5现价不变价口径分离与原分母源声明、步6分母异名核查与汇率口径面、步7交付事件落点点名；三路裁后按所选路补步4，步8立R14单才谈登记施工；G10询价升James只挡买授权路，裁前不询价不付款不首抓，免费下载不冒充商用权',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 14 || p.wave !== 'C') errs.push('cat/wave drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10 || p.auditChain !== 7) errs.push('audit shape drift');
  if (p.hasR14 !== false || p.hasCaptureGate !== false) errs.push('cat14 must have no R14/capture-gate sheet yet');
  if (p.c14Items !== 4 || p.c14Ruled !== '0/4' || p.c14Ruler !== 'james') errs.push('C14 shape drift');
  if (!/商用许可申请闸/.test(p.c14Unlocks || '') || /解锁首抓|解锁付款/.test(p.c14Unlocks || '')) errs.push('C14 unlocks must not unlock capture/pay');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/三路取舍/.test(p.steps[0].step) || p.steps[0].ruler !== 'James') errs.push('three-route ruling must lead and stay with James');
    if (!/免费下载≠商用权/.test(p.steps[0].step)) errs.push('free download must not equal commercial right');
    if (p.steps[1].ruler !== 'James' || !/均不解锁首抓付款/.test(p.steps[1].blocks)) errs.push('branch receipt must stay with James and not unlock capture/pay');
    if (!/只查不抓/.test(p.steps[2].step) || !/fair use双条件同满/.test(p.steps[2].step)) errs.push('licence completion must stay check-only, fair use both conditions');
    if (!/单榜不入湖/.test(p.steps[3].step) || !/基年2024双标/.test(p.steps[3].step)) errs.push('single-ranking must not enter lake, edition/base-year dual label');
    if (!/分开判不混比/.test(p.steps[4].step)) errs.push('current/constant prices must not be mixed');
    if (!/不称咬合/.test(p.steps[5].step) || !/不平均/.test(p.steps[5].step)) errs.push('same-source recompute must not claim bite, no averaging');
    if (!/TIV不是钱/.test(p.steps[6].step)) errs.push('TIV must not stand for money');
    if (!/立R14登记单/.test(p.steps[7].step)) errs.push('step8 must open R14 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step) || !/不复用/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture and C14 id not reused');
  }
  if (!Array.isArray(p.jamesGaps) || p.jamesGaps.length !== 2 || p.jamesGaps.map(g => g.id).join('/') !== 'G1/G10' || p.jamesGaps.some(g => g.ruler !== 'James')) errs.push('james gaps drift');
  else if (p.jamesGaps[0].blocksRegistration !== true || p.jamesGaps[1].blocksRegistration !== false) errs.push('G1 must block registration, G10 only buy route');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r14Readback !== 'unknown-sheet' || g.r14Executable !== false) errs.push('R14 gate drift');
  if (g.captureGate !== 'unknown-sheet' || g.captureGateExecutable !== false) errs.push('capture gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r14-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R14 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat14 军费 SIPRI 登记步序前置包（C波第五类，2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1三路取舍待James、C14四项已裁0/4、无R14登记单、无cat14首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。公开面过、商用停门外，免费下载≠商用权。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R14回读=${p.gates.r14Readback}(executable=false)；首抓闸=${p.gates.captureGate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；公开可下载≠商用可采集再分发，fair use须双条件同满（非商用+复现<10%数据集），整表入湖超界；占比同源复算不称咬合、分母须异源，现价/不变价分开判不混比，TIV不是钱、交付量不冒充军费金额，分歧不平均不凑平，军费单榜不入湖，半锁明示不冒充完整三锁；不登记不首抓不询价不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch','--inquiry'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat14-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat14-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
