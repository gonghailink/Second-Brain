// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线，C波五类登记步序首类cat2）
// ②输入: 本地既有件真调用——cat2主权评级首抓前置实查(G1-G10)/C波三路派单C2单四项(unlockOf)/登记步派单judgeReadback(R2)/首抓闸派单gateOf(cat2无单)；只读本地，不登记不首抓不注册不付费不询价不部署不调API
// ③输出: cat2登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R2未知单/首抓闸未知单，不模拟全过)；三路分支(买授权/人工信号半锁/放弃锁一)分开不互冒充，C2单号已占三路单、首抓闸另单不复用
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍(G1)与商用授权询价(G10)升James，G1挡登记开单、G10只挡买授权路与售卖面，裁前不开登记不询价不付款
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat2-rating-precapture-audit-core.mjs';
import { SHEETS as C_SHEETS, unlockOf } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const c2 = C_SHEETS.find(s => s.sheetId === 'C2');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = unlockOf(null);
  const r2Judge = judgeReadback('R2', {});
  const capGate = gateOf('C2', {});
  const evAudit = 'sansuo-cat2-rating-precapture-audit-evidence-2026-12-23.md';
  const evC = 'sansuo-c-wave-james-commercial-dispatch-evidence-2026-12-23.md';
  const evReview = 'sansuo-cat2-rating-review-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'C2-1锁一三路取舍(买三家商用授权/公开评级人工信号半锁/放弃锁一,建议人工信号半锁明示+授权询价并行摸价)', precondition: '无（C波登记前置第一步，G1，三路未裁不开登记单）', ruler: 'James', state: 'awaiting-james-three-route', blocks: gap('G1').blocks, evidence: evC },
    { seq: 2, step: `分支回执按所选路裁(${c2.items.slice(1).map(i => i.id).join('/')}:买授权→询价边界只询价不付款不签约/人工信号→半锁明示不进售卖面/放弃→锁一放弃记账重议触发;四项已裁0/4)`, precondition: '步1选路；无letterRef不算裁', ruler: 'James', state: 'no-receipt-on-file', blocks: '所选路解锁(询价闸/半锁备齐闸/放弃记账),均不解锁首抓付款', evidence: evC },
    { seq: 3, step: '许可全貌补齐(标普官方条款补证直读只查不抓,惠誉有限摘录非常规化/非竞品口径定版,穆迪禁AI/ML/NLP训练与数据库开发明示随行)', precondition: '可与步1并行备料；补证≠授权', ruler: 'commander', state: 'licence-unchecked', blocks: `${gap('G2').blocks}/${gap('G3').blocks}`, evidence: evAudit },
    { seq: 4, step: '登记字段落格(sourceId/versionPin评级行动日期与展望单列/署名串/覆盖国家清单与本币外币面,按所选路分面登记不混装)', precondition: '步1选路+步3许可面', ruler: 'commander', state: 'draft-unruled', blocks: gap('G4').blocks, evidence: evAudit },
    { seq: 5, step: '三家对照映射表草案(并列落格/映射复算不一致点名/缺一家不可判,档位定义页逐家直读后钉映射版本,只查不抓)', precondition: '步3许可面；草案≠已登记', ruler: 'commander', state: 'mapping-table-not-built', blocks: gap('G5').blocks, evidence: evReview },
    { seq: 6, step: '档位口径定版(档位差线3档/IG界10-11/版本差<=1示例定版,三家半独立重叠折扣登记,参考日对齐,与cat17治理勾稽同批序;档位永不平均展望不折档)', precondition: '步5映射草案', ruler: 'commander', state: 'draft-unruled', blocks: `${gap('G6').blocks}/${gap('G7').blocks}`, evidence: evAudit },
    { seq: 7, step: '锁三利差痕迹点名(主权债收益率/利差源点名+许可核,反应窗/referenceYear/币种期限口径定版,利差不冒充档位)', precondition: '步4覆盖面；涉付费另升James', ruler: 'commander', state: 'spread-source-unnamed', blocks: `${gap('G8').blocks}/${gap('G9').blocks}`, evidence: evAudit },
    { seq: 8, step: '立R2登记单(登记项/回读项/致命项逐名,按所选路一面先行,现无单)', precondition: '步1-2回执+步3-7备料；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: '登记施工开单', evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r2Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈首抓闸另单放行（登记≠首抓,现无cat2首抓单,C2单号已占三路单不复用新单号待指挥官定,首抓放行令另下;买授权路另等James询价裁定）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: capGate.state, blocks: '首抓放行', evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 2, name: '主权评级 三家', wave: 'C', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length, auditChain: audit.chain.length,
    hasR2: r2Judge.state === 'unknown-sheet' ? false : true,
    hasCaptureGate: capGate.state === 'unknown-sheet' ? false : true,
    c2Items: c2.items.length, c2Ruled: '0/4', c2Ruler: c2.ruler, c2Unlocks: c2.unlocks,
    jamesGaps: [
      { id: 'G1', ruler: 'James', blocksRegistration: true },
      { id: 'G10', ruler: 'James', blocksRegistration: false, note: '只挡买授权路与售卖面' },
    ],
    gates: {
      noReceipt: noReceipt.state,
      r2Readback: r2Judge.state, r2Executable: r2Judge.executable,
      captureGate: capGate.state, captureGateExecutable: capGate.executable,
      simulatedAllPass: 'unavailable-no-r2-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: 'James先裁步1三路取舍与步2分支回执，指挥官并行派工步3标普条款补证+惠誉摘录口径、步5映射表草案只查不抓；三路裁后按所选路补步4/6/7，步8立R2单才谈登记施工；G10询价升James只挡买授权路，裁前不询价不付款不首抓',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 2 || p.wave !== 'C') errs.push('cat/wave drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10 || p.auditChain !== 7) errs.push('audit shape drift');
  if (p.hasR2 !== false || p.hasCaptureGate !== false) errs.push('cat2 must have no R2/capture-gate sheet yet');
  if (p.c2Items !== 4 || p.c2Ruled !== '0/4' || p.c2Ruler !== 'james') errs.push('C2 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/三路取舍/.test(p.steps[0].step) || p.steps[0].ruler !== 'James') errs.push('three-route ruling must lead and stay with James');
    if (p.steps[1].ruler !== 'James' || !/不解锁首抓付款/.test(p.steps[1].blocks)) errs.push('branch receipt must stay with James and not unlock capture/pay');
    if (!/只查不抓/.test(p.steps[2].step)) errs.push('licence completion must stay check-only');
    if (!/永不平均/.test(p.steps[5].step)) errs.push('ratings must never be averaged');
    if (!/立R2登记单/.test(p.steps[7].step)) errs.push('step8 must open R2 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step) || !/不复用/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture and C2 id not reused');
  }
  if (!Array.isArray(p.jamesGaps) || p.jamesGaps.length !== 2 || p.jamesGaps.map(g => g.id).join('/') !== 'G1/G10' || p.jamesGaps.some(g => g.ruler !== 'James')) errs.push('james gaps drift');
  else if (p.jamesGaps[0].blocksRegistration !== true || p.jamesGaps[1].blocksRegistration !== false) errs.push('G1 must block registration, G10 only buy route');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r2Readback !== 'unknown-sheet' || g.r2Executable !== false) errs.push('R2 gate drift');
  if (g.captureGate !== 'unknown-sheet' || g.captureGateExecutable !== false) errs.push('capture gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r2-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R2 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat2 主权评级三家 登记步序前置包（C波首类，2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1三路取舍待James、C2四项已裁0/4、无R2登记单、无cat2首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R2回读=${p.gates.r2Readback}(executable=false)；首抓闸=${p.gates.captureGate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；公开可看≠可采集再分发，三家档位永不平均、展望不折进档位、利差不冒充档位，标普未直读不冒充已直读，半锁明示不冒充完整三锁；不登记不首抓不询价不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch','--inquiry'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat2-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat2-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
