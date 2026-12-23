// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线，C波五类登记步序第三类cat4）
// ②输入: 本地既有件真调用——cat4宜居EIU/Mercer首抓前置实查(G1-G10)/C波三路派单C4单四项(unlockOf)/登记步派单judgeReadback(R4)/首抓闸派单gateOf(cat4无单)；只读本地，不登记不首抓不注册不付费不询价不部署不调API
// ③输出: cat4登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R4未知单/首抓闸未知单，不模拟全过)；三路分支(买授权先定主源/公开摘要人工信号半锁/放弃锁一)分开不互冒充，未定主源不双买，爬虫路线与两家条款冲突永不解锁，C4单号已占三路单、首抓闸另单不复用；双分永不平均，宜居单榜不入湖
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍与主源(G1)及订阅商用授权询价(G10)升James，G1挡登记开单、G10只挡买授权路与售卖面，裁前不开登记不询价不付款
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat4-livability-precapture-audit-core.mjs';
import { SHEETS as C_SHEETS, unlockOf } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const c4 = C_SHEETS.find(s => s.sheetId === 'C4');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = unlockOf(null);
  const r4Judge = judgeReadback('R4', {});
  const capGate = gateOf('C4', {});
  const evAudit = 'sansuo-cat4-livability-precapture-audit-evidence-2026-12-23.md';
  const evC = 'sansuo-c-wave-james-commercial-dispatch-evidence-2026-12-23.md';
  const evReview = 'sansuo-cat4-livability-review-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'C4-1锁一三路取舍与主源(买EIU或Mercer授权/公开摘要人工信号半锁/放弃锁一,建议先定主源再询价、半锁可先行;未定主源不双买,爬虫路线与两家条款冲突永不启用)', precondition: '无（C波登记前置第一步，G1，三路与主源未裁不开登记单）', ruler: 'James', state: 'awaiting-james-three-route', blocks: gap('G1').blocks, evidence: evC },
    { seq: 2, step: `分支回执按所选路裁(${c4.items.slice(1).map(i => i.id).join('/')}:买授权→主源一家询价边界只询价不付款不签约含AI使用面/人工信号→半锁明示不进售卖面城市面与国家面不混/放弃→锁一放弃记账重议触发;四项已裁0/4)`, precondition: '步1选路定主源；无letterRef不算裁', ruler: 'James', state: 'no-receipt-on-file', blocks: '所选路解锁(询价闸/半锁备齐闸/放弃记账),均不解锁首抓付款', evidence: evC },
    { seq: 3, step: '许可全貌落格(EIU禁绕付费墙禁自动化抓取、AI/TDM另须单独许可经API,Mercer禁建数据库存入数据库,两家许可停门外明示随行,公开摘要可看≠可采集再分发;补证只查不抓)', precondition: '可与步1并行备料；补证≠授权', ruler: 'commander', state: 'licence-stop-outside-eiu-mercer', blocks: gap('G2').blocks, evidence: evAudit },
    { seq: 4, step: '登记字段落格(sourceId/versionPin版次+采集窗双标/署名串,五类权重声明面核格,按所选路与主源分面登记不混装;宜居单榜不入湖纪律与城市面/国家面分开声明落格)', precondition: '步1选路定主源+步3许可面', ruler: 'commander', state: 'draft-unruled', blocks: `${gap('G3').blocks}/${gap('G9').blocks}`, evidence: evAudit },
    { seq: 5, step: '版次错位对照口径定版(EIU2025版173城 vs Mercer2024版450+城,同城对照须标版次差,排名序数不进恒等)', precondition: '步4字段面；两家原版分项表本体未首抓未登记', ruler: 'commander', state: 'draft-unruled', blocks: gap('G4').blocks, evidence: evReview },
    { seq: 6, step: '锁二双分对照备齐(两家同城双分对照表本体,量表归一口径与双分差带定版,双分永不平均;同城样本清单与城市名对齐口径落格,因子面重叠半独立折扣登记)', precondition: '步5版次口径；对照涉两家许可面升James', ruler: 'commander', state: 'dual-score-body-missing', blocks: `${gap('G5').blocks}/${gap('G6').blocks}`, evidence: evAudit },
    { seq: 7, step: '锁三物理痕迹点名(Henley城市迁移痕迹面落点登记,其锁一本身停门外商用须许可禁自动化访问;滞后窗长度定版,referenceYear与城市口径落格,痕迹面许可核格,国家面不冒充城市面)', precondition: '步4覆盖面；痕迹源涉付费升James', ruler: 'commander', state: 'trace-body-missing', blocks: `${gap('G7').blocks}/${gap('G8').blocks}`, evidence: evAudit },
    { seq: 8, step: '立R4登记单(登记项/回读项/致命项逐名,按所选路与主源一面先行,现无单)', precondition: '步1-2回执+步3-7备料；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: '登记施工开单', evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r4Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈首抓闸另单放行（登记≠首抓,现无cat4首抓单,C4单号已占三路单不复用新单号待指挥官定,首抓放行令另下;买授权路另等James询价裁定,爬虫路线永不解锁）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: capGate.state, blocks: '首抓放行', evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 4, name: '宜居 EIU/Mercer', wave: 'C', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length, auditChain: audit.chain.length,
    hasR4: r4Judge.state === 'unknown-sheet' ? false : true,
    hasCaptureGate: capGate.state === 'unknown-sheet' ? false : true,
    c4Items: c4.items.length, c4Ruled: '0/4', c4Ruler: c4.ruler, c4Unlocks: c4.unlocks,
    jamesGaps: [
      { id: 'G1', ruler: 'James', blocksRegistration: true },
      { id: 'G10', ruler: 'James', blocksRegistration: false, note: '只挡买授权路与售卖面' },
    ],
    gates: {
      noReceipt: noReceipt.state,
      r4Readback: r4Judge.state, r4Executable: r4Judge.executable,
      captureGate: capGate.state, captureGateExecutable: capGate.executable,
      simulatedAllPass: 'unavailable-no-r4-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: 'James先裁步1三路取舍与主源、步2分支回执，指挥官并行派工步3许可面落格只查不抓、步5版次错位口径、步6归一差带与半独立折扣、步7痕迹城市面点名；三路裁后按所选路与主源补步4，步8立R4单才谈登记施工；G10询价升James只挡买授权路，裁前不询价不付款不首抓，未定主源不双买，爬虫路线永不启用',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 4 || p.wave !== 'C') errs.push('cat/wave drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10 || p.auditChain !== 7) errs.push('audit shape drift');
  if (p.hasR4 !== false || p.hasCaptureGate !== false) errs.push('cat4 must have no R4/capture-gate sheet yet');
  if (p.c4Items !== 4 || p.c4Ruled !== '0/4' || p.c4Ruler !== 'james') errs.push('C4 shape drift');
  if (!/均不解锁首抓付款/.test(p.c4Unlocks || '')) errs.push('C4 unlocks must not unlock capture/pay');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/三路取舍与主源/.test(p.steps[0].step) || p.steps[0].ruler !== 'James') errs.push('three-route+main-source ruling must lead and stay with James');
    if (!/未定主源不双买/.test(p.steps[0].step) || !/爬虫路线与两家条款冲突永不启用/.test(p.steps[0].step)) errs.push('no double-buy, crawler route must stay excluded');
    if (p.steps[1].ruler !== 'James' || !/均不解锁首抓付款/.test(p.steps[1].blocks)) errs.push('branch receipt must stay with James and not unlock capture/pay');
    if (!/只查不抓/.test(p.steps[2].step) || !/禁建数据库/.test(p.steps[2].step)) errs.push('licence completion must stay check-only, Mercer no-database');
    if (!/单榜不入湖/.test(p.steps[3].step)) errs.push('single-ranking must not enter lake');
    if (!/标版次差/.test(p.steps[4].step)) errs.push('edition mismatch must be labelled');
    if (!/双分永不平均/.test(p.steps[5].step)) errs.push('dual scores must never be averaged');
    if (!/立R4登记单/.test(p.steps[7].step)) errs.push('step8 must open R4 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step) || !/不复用/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture and C4 id not reused');
  }
  if (!Array.isArray(p.jamesGaps) || p.jamesGaps.length !== 2 || p.jamesGaps.map(g => g.id).join('/') !== 'G1/G10' || p.jamesGaps.some(g => g.ruler !== 'James')) errs.push('james gaps drift');
  else if (p.jamesGaps[0].blocksRegistration !== true || p.jamesGaps[1].blocksRegistration !== false) errs.push('G1 must block registration, G10 only buy route');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r4Readback !== 'unknown-sheet' || g.r4Executable !== false) errs.push('R4 gate drift');
  if (g.captureGate !== 'unknown-sheet' || g.captureGateExecutable !== false) errs.push('capture gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r4-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R4 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat4 宜居 EIU/Mercer 登记步序前置包（C波第三类，2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1三路取舍与主源待James、C4四项已裁0/4、无R4登记单、无cat4首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。两家许可停门外，未定主源不双买。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R4回读=${p.gates.r4Readback}(executable=false)；首抓闸=${p.gates.captureGate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；公开摘要可看≠可采集再分发，爬虫兜底与两家条款冲突永不启用；双分永不平均、排名序数不进恒等、迁移不冒充宜居、国家面不冒充城市面、版次错位标版次差、宜居单榜不入湖，半锁明示不冒充完整三锁；不登记不首抓不询价不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch','--inquiry'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat4-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat4-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
