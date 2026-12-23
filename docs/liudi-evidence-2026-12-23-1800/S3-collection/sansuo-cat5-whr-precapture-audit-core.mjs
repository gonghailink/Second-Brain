// 接口卡五栏（开工前写死，停轮刷换真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat5幸福逐锁复核REVIEW/A波第二批派单P5/登记步R5/首抓闸C5；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat5幸福WHR首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+首抓前置闸实算+缺口清单；免费层与Gallup微数据付费层分开
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；微数据涉钱面升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat5-happiness-review-core.mjs';
import { SHEETS as P_SHEETS } from './sansuo-a-wave-second-dispatch-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const p5 = P_SHEETS.find(s => s.sheetId === 'P5');
  const r5 = REG_SHEETS.find(s => s.sheetId === 'R5');
  const c5 = CAP_SHEETS.find(s => s.sheetId === 'C5');
  const regJudge = judgeReadback('R5', {});
  const capGate = gateOf('C5', {});
  const evidenceFiles = [
    'sansuo-cat5-happiness-review-evidence-2026-12-23.md',
    'sansuo-a-wave-second-dispatch-evidence-2026-12-23.md',
    'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md',
    'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md',
    'sansuo-a-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: '锁一-法理原始', have: REVIEW.locks[0].have, missing: REVIEW.locks[0].missing + '；首抓放行令未下',
      ruler: REVIEW.locks[0].ruler, state: 'licence-pass-capture-not-released' },
    { link: '锁二-容器对照', have: REVIEW.locks[1].have, missing: REVIEW.locks[1].missing,
      ruler: REVIEW.locks[1].ruler, state: 'candidate-only-not-run' },
    { link: '锁三-物理痕迹', have: REVIEW.locks[2].have, missing: REVIEW.locks[2].missing,
      ruler: REVIEW.locks[2].ruler, state: 'candidate-only-not-run' },
    { link: 'P5派单', have: `A波第二批序${p5.seq}，裁定项${p5.items.length}项，付费面排除在册`,
      missing: `P5回执本地无真回执在册，裁定项已裁0/${p5.items.length}`, ruler: 'commander', state: 'dispatched-unruled' },
    { link: 'R5登记步', have: `序${r5.seq}，前置=${r5.precondition}；回读${r5.readback.length}项(致命${r5.readback.filter(x=>x.fatal).length})`,
      missing: `judgeReadback(R5,{})=${regJudge.state}缺${regJudge.missing.length}项；文件直链未逐名；未登记`, ruler: 'commander', state: regJudge.state },
    { link: 'C5首抓闸', have: `序${c5.seq}，范围=${c5.scope}；停条件${c5.stopConditions.length}条，样本回读${c5.readback.length}项(致命${c5.readback.filter(x=>x.fatal).length})`,
      missing: `gateOf(C5,{})=${capGate.state}(regState=${capGate.regState})；首抓放行令未下`, ruler: 'commander', state: capGate.state },
    { link: '微数据付费层', have: REVIEW.paidGate, missing: 'Gallup微数据付费订阅无公开价，未询价未订阅，免费层CC BY不覆盖微数据面',
      ruler: 'James', state: 'paid-gate-closed' },
  ];
  const gaps = [
    { id: 'G1', gap: 'Figure 2.1文件直链未逐名（endpoint只到data-sharing页面源）', ruler: 'commander', blocks: 'R5登记写入' },
    { id: 'G2', gap: 'sourceId候选whr-figure-2-1未落骨架定版', ruler: 'commander', blocks: 'R5登记写入' },
    { id: 'G3', gap: 'versionPin（年版+三年期窗口）钉法与署名串未定版', ruler: 'commander', blocks: '登记回读RB5-2/RB5-4' },
    { id: 'G4', gap: '残差口径未定版（六因子和≠总分）', ruler: 'commander', blocks: '首抓样本总分复算' },
    { id: 'G5', gap: 'P5回执未裁（无letterRef不算裁）', ruler: 'commander', blocks: 'R5登记步开步' },
    { id: 'G6', gap: '登记回读未跑（judge=incomplete，计数仍0/83）', ruler: 'commander', blocks: 'C5首抓闸' },
    { id: 'G7', gap: 'C5回执/首抓放行令未下（gate=blocked-registration-readback）', ruler: 'commander', blocks: '首抓' },
    { id: 'G8', gap: '锁二医疗/治理对照源未点名，参考年对齐与源独立判据未定版', ruler: 'commander', blocks: '锁二方向勾稽' },
    { id: 'G9', gap: '锁三存量/流量口径与滞后窗未定版，痕迹未登记', ruler: 'commander', blocks: '锁三方向勾稽' },
    { id: 'G10', gap: 'Gallup微数据付费层停门外（无公开价须询价）', ruler: 'James', blocks: '微数据面（不挡免费层首抓内咬合）' },
  ];
  return {
    cat: 5, name: '幸福 WHR', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewValid: validateReview(REVIEW).length === 0,
    realRun: REVIEW.realRun, p5Items: p5.items.length,
    regJudgeState: regJudge.state, regMissing: regJudge.missing.length,
    capGateState: capGate.state, capGateExecutable: capGate.executable === true,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps, verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁G1-G5登记面（直链逐名/sourceId/versionPin/署名串/残差口径/P5回执），登记回读全过后才呈C5首抓放行；锁二G8锁三G9并行点名定版，G10微数据升James',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 5) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict drift');
  if (a.reviewValid !== true) errs.push('upstream REVIEW invalid');
  if (a.realRun?.present !== 0 || a.realRun?.verdict !== 'pending') errs.push('realRun drift');
  if (a.capGateExecutable !== false || a.capGateState !== 'blocked-registration-readback') errs.push('cap gate drift');
  if (a.regJudgeState !== 'incomplete' || a.regMissing !== 5) errs.push('reg judge drift');
  if (!Array.isArray(a.chain) || a.chain.length !== 7) errs.push('chain must be 7 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (!a.gaps.some(g => g.ruler === 'James')) errs.push('microdata gap must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  const text = JSON.stringify(a);
  if (!/CC BY 4\.0/.test(text) || !/不覆盖微数据面/.test(text) || !/六因子和≠总分/.test(text)) errs.push('licence/residual boundary missing');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat5 幸福 WHR 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——Figure 2.1免费层CC BY 4.0许可过，但登记回读实算 ${a.regJudgeState}、首抓闸 ${a.capGateState}，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。Gallup微数据付费层停门外升James，免费层不覆盖微数据面。\n\n## 证据链逐环实查（7环）\n| 环 | 状态 | 缺哪份 | 谁裁 |\n|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；六因子和≠总分，幸福单榜不入湖；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat5-whr-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat5-whr-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
