// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat13贸易WTO/Comtrade首抓前置实查(G1-G10)/B波口径派单B13四项(unlockOf)/登记步派单judgeReadback(R13)/首抓闸派单gateOf(C13)；只读本地，不登记不首抓不注册不付费不部署不调API不注册key
// ③输出: cat13登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R13未知单/C13未知单，不模拟全过)；Comtrade内部使用免费面先行与对外再分发付费门/WTO对照面/痕迹面分开不互冒充
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；对外再分发收费安排(G5)与母舰档位归类付费(G6)升James且不挡内部面登记前置，裁前对外面关闸不抓不转售
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat13-trade-precapture-audit-core.mjs';
import { SHEETS as B_SHEETS, unlockOf as bUnlockOf } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const b13 = B_SHEETS.find(s => s.sheetId === 'B13');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = bUnlockOf(null);
  const r13Judge = judgeReadback('R13', {});
  const c13Gate = gateOf('C13', {});
  const evAudit = 'sansuo-cat13-trade-precapture-audit-evidence-2026-12-23.md';
  const evB = 'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md';
  const evReview = 'sansuo-cat13-trade-review-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: 'B13-1截面纪律定版(中美欧日韩+东盟主要国×HS大类一年度,免费档配额内API一截面,钉抓取日+覆盖份额+署名标签,量级护栏,sourceId/直链/versionPin/署名串落格)', precondition: '无（登记前置第一步，G1）', ruler: 'commander', state: 'draft-unruled', blocks: gap('G1').blocks, evidence: evB },
    { seq: 2, step: 'B13-2冲突口径定版(镜像差逐名不凑平/转口单列/覆盖门容差分歧清单后定版,官方两项冲突口径裁定:再分发前置订阅以哪页为准/100,000边界保守按<100,000)', precondition: '步1截面', ruler: 'commander', state: 'draft-unruled', blocks: gap('G2').blocks, evidence: evB },
    { seq: 3, step: 'B13-3内部使用边界定版(研究/分析/建模/AI内部面先行,原始记录不进对外数据面隔离纪律落格,署名Source: UN Comtrade不替代分发安排,禁UI爬取/多账号绕限)', precondition: '步1-2', ruler: 'commander', state: 'draft-unruled', blocks: gap('G3').blocks, evidence: evB },
    { seq: 4, step: 'B13-4锁二WTO面报批+许可配额直读派工(只查不抓,WTO面条款配额直读后另单裁对照,未直读前WTO面不登记不首抓)', precondition: '步1截面；WTO面与Comtrade内部面分开', ruler: 'commander', state: 'licence-unchecked', blocks: gap('G4').blocks, evidence: evReview },
    { seq: 5, step: '锁二镜像对照点名(镜像对照在真数上跑的口径/覆盖门0.9容差2%镜像带1.00-1.15示例定版,同源独立性折扣登记,WTO总量与Comtrade明细同源申报不充全独立)', precondition: '步2冲突口径+步4直读；候选≠已点名≠已独立', ruler: 'commander', state: 'pending-evidence', blocks: gap('G7').blocks, evidence: evAudit },
    { seq: 6, step: '锁三港口运价痕迹补齐(referenceYear定版,贸易额勾稽口径,运价吞吐与商品结构映射,customs已关闭不复活,痕迹面涉付费另升)', precondition: '步1截面；不挡内部面登记写入', ruler: 'commander', state: 'pending-evidence', blocks: gap('G8').blocks, evidence: evAudit },
    { seq: 7, step: `B13四项回执approve且conditions清零(${b13.items.map(i => i.id).join('/')},已裁0/4)`, precondition: '步1-6备料齐；无letterRef不算裁', ruler: 'commander', state: 'no-receipt-on-file', blocks: gap('G9').blocks, evidence: evB },
    { seq: 8, step: '立R13登记单(登记项/回读项/致命项逐名,免费档内部面一截面先行,现无单)', precondition: '步7回执；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: gap('G10').blocks, evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r13Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈C13首抓闸另单放行（登记≠首抓,现无C13单,首抓放行令另下,仅内部免费面,对外再分发面仍关闸等James）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: c13Gate.state, blocks: gap('G10').blocks, evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 13, name: '贸易 WTO/Comtrade', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, auditGaps: audit.gaps.length, auditChain: audit.chain.length,
    hasR13: r13Judge.state === 'unknown-sheet' ? false : true,
    hasC13: c13Gate.state === 'unknown-sheet' ? false : true,
    b13Items: b13.items.length, b13Ruled: '0/4', b13Unlocks: b13.unlocks,
    moneyGaps: [
      { id: 'G5', ruler: 'James', blocksRegistration: false },
      { id: 'G6', ruler: 'James', blocksRegistration: false },
    ],
    gates: {
      noReceipt: noReceipt.state,
      r13Readback: r13Judge.state, r13Executable: r13Judge.executable,
      c13Gate: c13Gate.state, c13Executable: c13Gate.executable,
      simulatedAllPass: 'unavailable-no-r13-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1截面纪律、步2冲突口径、步3内部使用边界、步4 WTO面报批直读，步5/6并行备料后B13回执；步8立R13单才谈登记施工；G5对外再分发收费安排与G6档位付费升James不挡内部面登记前置，裁前对外面关闸不抓不转售',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 13) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.auditGaps !== 10 || p.auditChain !== 8) errs.push('audit shape drift');
  if (p.hasR13 !== false || p.hasC13 !== false) errs.push('cat13 must have no R13/C13 sheet yet');
  if (p.b13Items !== 4 || p.b13Ruled !== '0/4') errs.push('B13 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/截面纪律/.test(p.steps[0].step) || !/HS大类/.test(p.steps[0].step)) errs.push('section discipline must lead the sequence');
    if (!/内部使用边界/.test(p.steps[2].step) || !/不进对外数据面/.test(p.steps[2].step)) errs.push('internal-face boundary must be a step');
    if (!/只查不抓/.test(p.steps[3].step)) errs.push('WTO face must stay check-only');
    if (!/立R13登记单/.test(p.steps[7].step)) errs.push('step8 must open R13 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (!Array.isArray(p.moneyGaps) || p.moneyGaps.length !== 2 || p.moneyGaps.map(g => g.id).join('/') !== 'G5/G6' || p.moneyGaps.some(g => g.ruler !== 'James' || g.blocksRegistration !== false)) errs.push('money gaps must escalate to James and not block internal-face registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r13Readback !== 'unknown-sheet' || g.r13Executable !== false) errs.push('R13 gate drift');
  if (g.c13Gate !== 'unknown-sheet' || g.c13Executable !== false) errs.push('C13 gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r13-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R13 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat13 贸易 WTO/Comtrade 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1截面纪律未裁、B13四项已裁0/4、无R13登记单、无C13首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R13回读=${p.gates.r13Readback}(executable=false)；C13首抓闸=${p.gates.c13Gate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；内部免费≠可售卖，署名≠分发许可，WTO总量与Comtrade明细同源申报不充全独立，镜像不求逐值相等，港口运价痕迹不冒充贸易额，customs已关闭不复活；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat13-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat13-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
