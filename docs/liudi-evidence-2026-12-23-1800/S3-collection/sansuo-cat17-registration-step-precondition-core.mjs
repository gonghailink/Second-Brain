// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有件真调用——cat17首抓前置实查(G1-G8)/备料包PREP(版次字段8规则6/构成源草案5行/真独立候选4面)/B波口径派单B17五项(unlockOf)/登记步派单judgeReadback(R17)/首抓闸派单gateOf(C17)；只读本地，不登记不首抓不注册不付费不部署不调API
// ③输出: cat17登记步序前置包——登记十步逐序(前置/谁裁/当前态/挡住什么)+闸实算(无回执/R17未知单/C17未知单，不模拟全过)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；商业构成源/FIW商用/cat2许可(G7/G8)升James且不挡世行聚合层登记前置
// ⑤验收: verify全过+证据回读；完整三锁0/17、登记0/83、captureAllowed=false如实标，步序齐≠已登记≠可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAudit } from './sansuo-cat17-wgi-precapture-audit-core.mjs';
import { PREP } from './sansuo-cat17-prep-version-constituent-independent-core.mjs';
import { SHEETS as B_SHEETS, unlockOf as bUnlockOf } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildPackage() {
  const audit = buildAudit();
  const b17 = B_SHEETS.find(s => s.sheetId === 'B17');
  const gap = id => audit.gaps.find(g => g.id === id);
  const noReceipt = bUnlockOf(null);
  const r17Judge = judgeReadback('R17', {});
  const c17Gate = gateOf('C17', {});
  const evAudit = 'sansuo-cat17-wgi-precapture-audit-evidence-2026-12-23.md';
  const evPrep = 'sansuo-cat17-prep-version-constituent-independent-evidence-2026-12-23.md';
  const evB = 'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md';
  const steps = [
    { seq: 1, step: `B17-1版次钉法裁定(备料字段${PREP.versionPin.fields.length}规则${PREP.versionPin.rules.length}:一版一钉/禁混版拼接/修订留痕)`, precondition: '无（登记前置第一步，G2）', ruler: 'commander', state: 'draft-unruled', blocks: gap('G2').blocks, evidence: evPrep },
    { seq: 2, step: 'B17-2六维判定口径(不平均/变化超标准误判真变/噪声线定版时机)', precondition: '步1版次钉法', ruler: 'commander', state: 'draft-unruled', blocks: gap('G2').blocks, evidence: evPrep },
    { seq: 3, step: `B17-3真独立腿点名(候选${PREP.independentCandidates.length}面逐项核35构成源名单+许可,FIW构成源禁充锁二)`, precondition: '步1-2；候选≠已点名≠已独立', ruler: 'commander', state: 'candidates-not-named', blocks: gap('G4').blocks, evidence: evPrep },
    { seq: 4, step: `B17-4构成源例外分开登记口径(草案${PREP.constituentDraft.length}行:聚合层唯一可进草案面,35构成源逐源核)`, precondition: '步1；CC BY只覆盖世行聚合表', ruler: 'commander', state: 'draft-outside-gate', blocks: gap('G3').blocks, evidence: evPrep },
    { seq: 5, step: 'B17-5痕迹腿口径(cat2评级停门外/S&P构成源打折/滞后窗定版)', precondition: '步3真独立点名；与步6并行备料', ruler: 'commander', state: 'pending-evidence', blocks: gap('G5').blocks, evidence: evAudit },
    { seq: 6, step: '感知测度客观记录面配位(客观面补位不替代六维)', precondition: '步3点名；与步5并行备料', ruler: 'commander', state: 'pending-evidence', blocks: gap('G6').blocks, evidence: evAudit },
    { seq: 7, step: `B17五项回执approve且conditions清零(${b17.items.map(i => i.id).join('/')})`, precondition: '步1-6备料齐；无letterRef不算裁', ruler: 'commander', state: 'no-receipt-on-file', blocks: 'R17登记单开单', evidence: evB },
    { seq: 8, step: '立R17登记单(登记项/回读项/致命项逐名,现无单)', precondition: '步7回执；缺一不开登记步', ruler: 'commander', state: 'no-registration-sheet', blocks: '登记施工', evidence: evAudit },
    { seq: 9, step: '登记施工(快照→写字段→计数0/83→回读判定,致命fail回滚)', precondition: '步8立单且裁定全approve；施工走批准通道', ruler: 'commander', state: r17Judge.state, blocks: '登记入册', evidence: evAudit },
    { seq: 10, step: '呈C17首抓闸另单放行（登记≠首抓,现无C17单,首抓放行令G1另下）', precondition: '步9回读全pass只到首抓闸', ruler: 'commander', state: c17Gate.state, blocks: gap('G1').blocks, evidence: evAudit },
  ];
  const evidenceFiles = [...new Set(steps.map(s => s.evidence))];
  return {
    cat: 17, name: '治理 WGI', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'not-ready-for-registration-step',
    auditVerdict: audit.verdict, score: audit.score,
    versionFields: PREP.versionPin.fields.length, versionRules: PREP.versionPin.rules.length,
    constituentRows: PREP.constituentDraft.length, candidates: PREP.independentCandidates.length,
    hasR17: r17Judge.state === 'unknown-sheet' ? false : true,
    hasC17: c17Gate.state === 'unknown-sheet' ? false : true,
    b17Items: b17.items.length, b17Ruled: '0/5', b17Unlocks: b17.unlocks,
    moneyGaps: ['G7', 'G8'].map(id => ({ id, ruler: 'James', blocksRegistration: false })),
    gates: {
      noReceipt: noReceipt.state,
      r17Readback: r17Judge.state, r17Executable: r17Judge.executable,
      c17Gate: c17Gate.state, c17Executable: c17Gate.executable,
      simulatedAllPass: 'unavailable-no-r17-sheet', simulatedCaptureAllowed: false,
    },
    steps, evidenceFiles,
    evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    nextStep: '指挥官按步序先裁步1版次钉法、步2六维口径、步3真独立点名、步4构成源例外口径，步5/6并行备料后B17回执；步8立R17单才谈登记施工；G7/G8商业面升James不挡聚合层登记前置',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.cat !== 17) errs.push('cat drift');
  if (p.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (p.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (p[k] !== false) errs.push(`${k} must be false`);
  if (p.ruling !== null) errs.push('ruling must be null');
  if (p.verdict !== 'not-ready-for-registration-step') errs.push('verdict drift');
  if (p.auditVerdict !== 'not-ready-for-first-capture') errs.push('audit verdict drift');
  if (p.score !== '3/6') errs.push('score drift');
  if (p.versionFields !== 8 || p.versionRules !== 6 || p.constituentRows !== 5 || p.candidates !== 4) errs.push('prep shape drift');
  if (p.hasR17 !== false || p.hasC17 !== false) errs.push('cat17 must have no R17/C17 sheet yet');
  if (p.b17Items !== 5 || p.b17Ruled !== '0/5') errs.push('B17 shape drift');
  if (!Array.isArray(p.steps) || p.steps.length !== 10) errs.push('steps must be 10');
  else {
    if (JSON.stringify(p.steps.map(s => s.seq)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10])) errs.push('step seq must be 1..10 in order');
    for (const s of p.steps) if (!s.step || !s.precondition || !s.ruler || !s.state || !s.blocks || !s.evidence) errs.push(`step incomplete: ${s.seq}`);
    if (p.steps.some(s => s.state === 'executed' || s.state === 'done')) errs.push('no step may claim executed/done');
    if (!/版次钉法/.test(p.steps[0].step) || !/六维/.test(p.steps[1].step)) errs.push('version/six-dim must lead the sequence');
    if (!/立R17登记单/.test(p.steps[7].step)) errs.push('step8 must open R17 sheet');
    if (!/登记≠首抓/.test(p.steps[9].step)) errs.push('last step must keep registration!=capture');
  }
  if (!Array.isArray(p.moneyGaps) || p.moneyGaps.length !== 2 || p.moneyGaps.some(g => g.ruler !== 'James' || g.blocksRegistration !== false)) errs.push('money gaps must escalate to James and not block registration');
  const g = p.gates || {};
  if (g.noReceipt !== 'invalid-receipt') errs.push('no-receipt gate drift');
  if (g.r17Readback !== 'unknown-sheet' || g.r17Executable !== false) errs.push('R17 gate drift');
  if (g.c17Gate !== 'unknown-sheet' || g.c17Executable !== false) errs.push('C17 gate drift');
  if (g.simulatedAllPass !== 'unavailable-no-r17-sheet' || g.simulatedCaptureAllowed !== false) errs.push('no simulated pass without R17 sheet');
  if (p.evidencePresent !== p.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(p = buildPackage()) {
  const rows = p.steps.map(s => `| ${s.seq} | ${s.step} | ${s.precondition} | ${s.ruler} | ${s.state} | ${s.blocks} |`).join('\n');
  return `# cat17 WGI 登记步序前置包（2026-12-23，只读本地，未发送）\n\n判定：**${p.verdict}**——步序十步逐序在册，步1版次钉法未裁、B17五项已裁0/5、无R17登记单、无C17首抓单，登记步不可开。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n| 步 | 事项 | 前置 | 谁裁 | 当前态 | 挡住 |\n|---|---|---|---|---|---|\n${rows}\n\n闸实算：无回执=${p.gates.noReceipt}；R17回读=${p.gates.r17Readback}(executable=false)；C17首抓闸=${p.gates.c17Gate}(executable=false)；模拟全pass=${p.gates.simulatedAllPass}且captureAllowed=false。\n下一步：${p.nextStep}。\n诚实边界：步序齐≠已登记≠可首抓；备料齐≠登记；CC BY只覆盖世行聚合表≠构成源原始可转售；FIW/S&P构成源≠真独立腿；六维不平均、跨版变化≠治理真变；不登记不首抓不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--dispatch'].includes(x))) {
    console.error('refused: read-only registration-step precondition package'); process.exit(2);
  }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat17-registration-step-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat17-registration-step-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: p.verdict, steps: p.steps.length, gates: p.gates, completeThreeLocks: p.completeThreeLocks, registration: p.registration }));
  if (errs.length) process.exit(1);
}
