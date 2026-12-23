// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat15逐锁复核REVIEW+validate / 三锁做深evaluateCat15(REAL_SNAPSHOT) / 登记步R15 judgeReadback / 首抓闸C15 gateOf；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat15专利首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+首抓前置闸实算+缺口清单（补A波总账cat15仅复核无前置层之缺）
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；数据集转售禁/Patstat付费面升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat15-patent-review-core.mjs';
import { evaluateCat15, REAL_SNAPSHOT } from './sansuo-cat15-wipo-three-lock-deep-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const r15 = REG_SHEETS.find(s => s.sheetId === 'R15');
  const c15 = CAP_SHEETS.find(s => s.sheetId === 'C15');
  const regJudge = judgeReadback('R15', {});
  const capGate = gateOf('C15', {});
  const reviewErrs = validateReview(REVIEW);
  const real = evaluateCat15(REAL_SNAPSHOT);
  const evidenceFiles = [
    'sansuo-cat15-patent-review-evidence-2026-12-23.md',
    'sansuo-cat15-wipo-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md',
    'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md',
    'sansuo-a-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: 'L0-定位', have: `cat15 ${REVIEW.name}；${REVIEW.position}`,
      missing: 'A波序4分面登记/总分层首抓未裁；A波前置总账仍标cat15仅复核无前置层（本件补层后总账待更新，不改上游）',
      ruler: 'commander', state: 'evidence-present-ruling-pending' },
    { link: '锁一-法理原始', have: REVIEW.locks[0].have,
      missing: REVIEW.locks[0].missing + '；首抓放行令未下', ruler: 'commander；数据集转售禁升James', state: 'dual-face-licence-split-capture-not-released' },
    { link: '锁二-容器对照', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander；Patstat付费升James', state: 'same-source-half-independent' },
    { link: '锁三-物理痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander', state: 'trace-incomplete-no-reference-year' },
    { link: '真盘实算', have: `evaluateCat15(REAL_SNAPSHOT) present=${real.present} verdict=${real.verdict} lockLevel=${real.lockLevel} bite=${real.bite.state}；复核validate errs=${reviewErrs.length}`,
      missing: `真盘缺口逐名：${(real.gaps || []).join('/') || '见复核包'}；三锁判定建测齐≠真数已跑`,
      ruler: 'commander', state: real.verdict },
    { link: 'R15登记步', have: `序${r15.seq}，${r15.role}；前置=${r15.precondition}；回读${r15.readback.length}项(致命${r15.readback.filter(x => x.fatal).length})，裁定项${r15.items.length}项`,
      missing: `P15回执本地无真回执；第三方权利逐项未清；R15裁定项已裁0/${r15.items.length}；judgeReadback(R15,{})=${regJudge.state}缺${(regJudge.missing || []).join('/')}`,
      ruler: 'commander', state: regJudge.state },
    { link: 'C15首抓闸', have: `序${c15.seq}，${c15.role}；范围=${c15.scope}；停条件${c15.stopConditions.length}条，样本回读${c15.readback.length}项(致命${c15.readback.filter(x => x.fatal).length})`,
      missing: `gateOf(C15,{})=${capGate.state}(regState=${capGate.regState})；C15裁定项已裁0/${c15.items.length}；首抓放行令未下`,
      ruler: 'commander；转售禁/Patstat升James', state: capGate.state },
  ];
  const gaps = [
    { id: 'G1', gap: '分面登记粒度未裁（出版物面CC BY通/数据集面转售禁须分开两行）', ruler: 'commander', blocks: 'R15登记步' },
    { id: 'G2', gap: '第三方内容权利逐项未清（R15硬前置）', ruler: 'commander', blocks: 'R15前置/RB15-3' },
    { id: 'G3', gap: '总分层/支柱层分批口径+权重声明面未核未裁', ruler: 'commander', blocks: 'C15总分层范围/CB15-4' },
    { id: 'G4', gap: '双钉（GII年版/IP统计更新期）+WIPO署名标改动串未定版', ruler: 'commander', blocks: 'R15落位/RB15-4' },
    { id: 'G5', gap: '锁二真独立腿未点名（与锁一同属WIPO半独立；各国IP局/Patstat许可未实查）', ruler: 'commander', blocks: '锁二独立腿认定' },
    { id: 'G6', gap: 'equivalent/actual口径分列+专利族版本钉+WDI分母参考年未落格未跑真数', ruler: 'commander', blocks: '锁二恒等真数对账' },
    { id: 'G7', gap: '锁三referenceYear/滞后窗/美国段范围声明未定版，与cat9人力资本勾稽未建', ruler: 'commander', blocks: '锁三方向勾稽' },
    { id: 'G8', gap: 'P15/R15回执未裁，judgeReadback=incomplete缺5项', ruler: 'commander', blocks: 'R15登记步' },
    { id: 'G9', gap: 'C15回执/首抓放行令未下（gate=blocked-registration-readback）', ruler: 'commander', blocks: '总分层一版首抓' },
    { id: 'G10', gap: 'IP统计数据集转售禁与母舰代理/API售卖面冲突+Patstat上游付费面未裁', ruler: 'James', blocks: '售卖/付费面（不挡出版物面内咬合）' },
  ];
  return {
    cat: 15, name: '创新专利 WIPO', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, realPresent: real.present, realVerdict: real.verdict,
    realLockLevel: real.lockLevel, biteState: real.bite.state,
    regJudgeState: regJudge.state, capGateState: capGate.state,
    capGateExecutable: capGate.executable === true,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁G1分面登记粒度+G2第三方权利清查序+G3总分/支柱分批，补齐后裁P15/R15登记面，登记回读全过才呈C15总分层一版放行；G10升James；A波前置总账cat15行待随本件更新',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 15) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'blocked-registration-readback') errs.push('cap gate state drift');
  if (a.regJudgeState !== 'incomplete') errs.push('reg judge state drift');
  if (a.reviewErrs !== 0) errs.push('review validate drift');
  if (a.realVerdict !== 'pending') errs.push('real verdict drift');
  if (!Array.isArray(a.chain) || a.chain.length !== 7) errs.push('chain must be 7 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (!a.gaps.some(g => g.ruler === 'James')) errs.push('money gap must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  const text = JSON.stringify(a);
  if (/数据集可转售|可首抓(?![^，。]*≠)|已首抓|已登记|三锁齐/.test(text.replace(/未首抓|未登记|不可首抓|≠可首抓|≠已登记|≠三锁齐/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat15 专利 WIPO 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——证据链面在册（${a.evidencePresent}/${a.evidenceFiles.length}）、裁定面未过，真盘 present=${a.realPresent} verdict=${a.realVerdict}，首抓闸实算 ${a.capGateState}，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；GII出版物CC BY≠数据集可转售；申请≠授权≠质量；SEC美国段≠全球；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat15-patent-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat15-patent-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, realPresent: a.realPresent,
    completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
