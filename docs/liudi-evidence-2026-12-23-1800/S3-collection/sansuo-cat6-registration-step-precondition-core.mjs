// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线，C波五类登记步序第四类cat6）
// ②输入: 本地既有件真调用——cat6自由Freedom House FIW首抓前置实查(G1-G10)/C波三路派单C6单四项(unlockOf)/登记步派单judgeReadback(R6)/首抓闸派单gateOf(cat6无单)；只读本地，不登记不首抓不注册不付费不询价不部署不调API
// ③输出: cat6登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R6未知单/首抓闸未知单，不模拟全过)；三路分支(申请商用正式许可/非商用公开信号半锁/放弃锁一)分开不互冒充，非商用免费≠商用可采集，C6单号已占三路单、首抓闸另单不复用；美方视角标签随行去标签分永不收，WGI不等量换算不取平均，自由度单榜不入湖
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍(G1)及FIW商用正式许可询价(G10)升James，G1挡登记开单、G10只挡买授权路与售卖面，裁前不开登记不询价不付款
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat6-freedom-precapture-audit-core.mjs';
import { SHEETS as C_SHEETS, unlockOf } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const c6 = C_SHEETS.find(s => s.sheetId === 'C6');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = unlockOf(null);
  const r6Judge = judgeReadback('R6', {});
  const capGate = gateOf('C6', {});
  const evAudit = 'sansuo-cat6-freedom-precapture-audit-evidence-2026-12-23.md';
  const evC = 'sansuo-c-wave-james-commercial-dispatch-evidence-2026-12-23.md';
  const evReview = 'sansuo-cat6-freedom-review-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'C6-1锁一三路取舍(申请FIW商用正式许可/只作非商用公开信号明示半锁/放弃锁一,建议非商用信号半锁先行、许可费询价回James再裁;非商用免费≠商用可采集)', precondition: '无（C波登记前置第一步，G1，三路未裁不开登记单）', ruler: 'James', state: 'awaiting-james-three-route', blocks: gap('G1').blocks, evidence: evC },
    { seq: 2, step: `分支回执按所选路裁(${c6.items.slice(1).map(i => i.id).join('/')}:买授权→正式许可与书面协议只询价不付款不签约/人工信号→半锁明示标签随行不进商用售卖面/放弃→锁一放弃记账重议触发;四项已裁0/4)`, precondition: '步1选路；无letterRef不算裁', ruler: 'James', state: 'no-receipt-on-file', blocks: '所选路解锁(询价闸/半锁备齐闸/放弃记账),均不解锁首抓付款', evidence: evC },
    { seq: 3, step: '许可全貌落格(FIW商用须事先正式许可加书面协议、无协议禁转售再分发、申请制申报用途,许可停门外明示随行,公开报告可看≠数据可再分发;补证只查不抓)', precondition: '可与步1并行备料；补证≠授权', ruler: 'commander', state: 'licence-stop-outside-fiw', blocks: gap('G2').blocks, evidence: evAudit },
    { seq: 4, step: '登记字段落格(sourceId/申请材料/再发布形式申报/versionPin版次年与覆盖年双标/署名串与美方视角标签随行格式,去标签转载分永不收;自由度单榜不入湖纪律落格)', precondition: '步1选路+步3许可面', ruler: 'commander', state: 'draft-unruled', blocks: `${gap('G3').blocks}/${gap('G4').blocks}`, evidence: evAudit },
    { seq: 5, step: '版次与覆盖口径定版(版次年≠覆盖年双标,2025/2026版多国报告缩略覆盖声明落格,缩略面不冒充全序分项)', precondition: '步4字段面；FIW原版表本体未首抓未登记', ruler: 'commander', state: 'draft-unruled', blocks: gap('G4').blocks, evidence: evReview },
    { seq: 6, step: '锁二WGI容器对照备齐(六维本体落格,世行官方数据文件面许可措辞直读只查不抓、可复现包CC BY 4.0面不冒充数据文件面,多源聚合与FIW专家评分重叠实查半独立折扣,映射带与参考年覆盖对齐定版,不等量换算不取平均;与cat17治理WGI同批施工序落格)', precondition: '步5版次口径；对照涉再分发限制升James', ruler: 'commander', state: 'wgi-licence-half-pass-body-missing', blocks: `${gap('G5').blocks}/${gap('G6').blocks}/${gap('G7').blocks}`, evidence: evAudit },
    { seq: 7, step: '锁三物理痕迹点名(全球段制度事件痕迹面落点登记,中国段gov_policy/ndrc样本残段不冒充全球;滞后窗长度定版,referenceYear与覆盖范围声明落格,痕迹面许可核格)', precondition: '步4覆盖面；痕迹源涉付费升James', ruler: 'commander', state: 'trace-global-body-missing-china-segment-only', blocks: `${gap('G8').blocks}/${gap('G9').blocks}`, evidence: evAudit },
    { seq: 8, step: '立R6登记单(登记项/回读项/致命项逐名,按所选路一面先行,现无单)', precondition: '步1-2回执+步3-7备料；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: '登记施工开单', evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r6Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈首抓闸另单放行（登记≠首抓,现无cat6首抓单,C6单号已占三路单不复用新单号待指挥官定,首抓放行令另下;买授权路另等James询价裁定）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: capGate.state, blocks: '首抓放行', evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 6, name: '自由 Freedom House FIW', wave: 'C', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length, auditChain: audit.chain.length,
    hasR6: r6Judge.state === 'unknown-sheet' ? false : true,
    hasCaptureGate: capGate.state === 'unknown-sheet' ? false : true,
    c6Items: c6.items.length, c6Ruled: '0/4', c6Ruler: c6.ruler, c6Unlocks: c6.unlocks,
    jamesGaps: [
      { id: 'G1', ruler: 'James', blocksRegistration: true },
      { id: 'G10', ruler: 'James', blocksRegistration: false, note: '只挡买授权路与售卖面' },
    ],
    gates: {
      noReceipt: noReceipt.state,
      r6Readback: r6Judge.state, r6Executable: r6Judge.executable,
      captureGate: capGate.state, captureGateExecutable: capGate.executable,
      simulatedAllPass: 'unavailable-no-r6-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: 'James先裁步1三路取舍、步2分支回执，指挥官并行派工步3许可面落格只查不抓、步5版次覆盖双标口径、步6世行WGI数据文件面许可直读与重叠实查及cat17同批序、步7全球痕迹落点点名；三路裁后按所选路补步4，步8立R6单才谈登记施工；G10询价升James只挡买授权路，裁前不询价不付款不首抓，非商用免费不冒充商用可采集',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 6 || p.wave !== 'C') errs.push('cat/wave drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10 || p.auditChain !== 7) errs.push('audit shape drift');
  if (p.hasR6 !== false || p.hasCaptureGate !== false) errs.push('cat6 must have no R6/capture-gate sheet yet');
  if (p.c6Items !== 4 || p.c6Ruled !== '0/4' || p.c6Ruler !== 'james') errs.push('C6 shape drift');
  if (!/正式许可申请闸/.test(p.c6Unlocks || '') || /解锁首抓|解锁付款/.test(p.c6Unlocks || '')) errs.push('C6 unlocks must not unlock capture/pay');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/三路取舍/.test(p.steps[0].step) || p.steps[0].ruler !== 'James') errs.push('three-route ruling must lead and stay with James');
    if (!/非商用免费≠商用可采集/.test(p.steps[0].step)) errs.push('noncommercial-free must not equal commercial capture');
    if (p.steps[1].ruler !== 'James' || !/均不解锁首抓付款/.test(p.steps[1].blocks)) errs.push('branch receipt must stay with James and not unlock capture/pay');
    if (!/只查不抓/.test(p.steps[2].step) || !/禁转售再分发/.test(p.steps[2].step)) errs.push('licence completion must stay check-only, no resale/redistribution');
    if (!/单榜不入湖/.test(p.steps[3].step) || !/去标签转载分永不收/.test(p.steps[3].step)) errs.push('single-ranking must not enter lake, unlabelled scores never accepted');
    if (!/版次年≠覆盖年/.test(p.steps[4].step)) errs.push('edition year must not equal coverage year');
    if (!/不取平均/.test(p.steps[5].step) || !/不冒充数据文件面/.test(p.steps[5].step)) errs.push('WGI must not be averaged, reproducibility licence must not stand for data-file licence');
    if (!/不冒充全球/.test(p.steps[6].step)) errs.push('china segment must not stand for global');
    if (!/立R6登记单/.test(p.steps[7].step)) errs.push('step8 must open R6 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step) || !/不复用/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture and C6 id not reused');
  }
  if (!Array.isArray(p.jamesGaps) || p.jamesGaps.length !== 2 || p.jamesGaps.map(g => g.id).join('/') !== 'G1/G10' || p.jamesGaps.some(g => g.ruler !== 'James')) errs.push('james gaps drift');
  else if (p.jamesGaps[0].blocksRegistration !== true || p.jamesGaps[1].blocksRegistration !== false) errs.push('G1 must block registration, G10 only buy route');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r6Readback !== 'unknown-sheet' || g.r6Executable !== false) errs.push('R6 gate drift');
  if (g.captureGate !== 'unknown-sheet' || g.captureGateExecutable !== false) errs.push('capture gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r6-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R6 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat6 自由 Freedom House FIW 登记步序前置包（C波第四类，2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1三路取舍待James、C6四项已裁0/4、无R6登记单、无cat6首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。FIW商用许可停门外，非商用免费≠商用可采集。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R6回读=${p.gates.r6Readback}(executable=false)；首抓闸=${p.gates.captureGate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；公开报告可看≠数据可再分发，非商用免费不冒充商用可采集；全程带美方视角标签、去标签分永不收，版次年≠覆盖年双标，WGI与FIW不等量换算不取平均、半独立不冒充真独立腿，中国段样本不冒充全球，自由度单榜不入湖，半锁明示不冒充完整三锁；不登记不首抓不询价不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch','--inquiry'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat6-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat6-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
