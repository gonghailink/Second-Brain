// 接口卡五栏（开工前写死，停轮刷换真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat8逐锁复核/登记步派单R8/首抓闸派单C8；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat8医疗WHO/GBD首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+首抓前置闸实算+缺口清单；WHO免费面与GBD商用面分开
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；GBD商用询价涉钱升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat8-health-review-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const reviewErrs = validateReview(REVIEW);
  const r8 = REG_SHEETS.find(s => s.sheetId === 'R8');
  const c8 = CAP_SHEETS.find(s => s.sheetId === 'C8');
  const regJudge = judgeReadback('R8', {});
  const capGate = gateOf('C8', {});
  const evidenceFiles = [
    'sansuo-cat8-health-review-evidence-2026-12-23.md',
    'sansuo-cat8-health-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md',
    'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: '逐锁复核', have: `cat8复核在册，validate实跑errs=${reviewErrs.length}，真盘present=${REVIEW.realRun.present}/verdict=${REVIEW.realRun.verdict}/lockLevel=${REVIEW.realRun.lockLevel}`,
      missing: '复核为提案面，指挥官未验收未裁', ruler: 'commander', state: 'evidence-present-ruling-pending' },
    { link: '锁一-WHO面', have: REVIEW.locks[0].have,
      missing: 'WHO原始表未首抓未登记；逐集例外/第三方集未核；sourceId/指标截面/versionPin/署名串未定版；首抓放行令未下', ruler: 'commander', state: 'licence-face-passed-capture-not-released' },
    { link: '锁一-GBD面', have: 'IHME条款直读在册：非商用免费面过，商用询价制',
      missing: 'GBD商用许可未询价未申请，裁前不抓不入商用湖；轮次版次钉/ICD版次未定版', ruler: 'James', state: 'commercial-stopped-outside' },
    { link: '锁二-容器对照', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander；对照面涉付费升James', state: 'residual-segment-only' },
    { link: '锁三-物理痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander；痕迹面涉付费升James', state: 'formula-tested-external-trace-pending' },
    { link: 'R8登记步', have: `序${r8.seq}，前置=${r8.precondition}；回读${r8.readback.length}项(致命${r8.readback.filter(x=>x.fatal).length})，裁定项${r8.items.length}项`,
      missing: `R8回执本地无真回执在册；裁定项已裁0/${r8.items.length}；judgeReadback(R8,{})=${regJudge.state}缺${(regJudge.missing||[]).length}项`,
      ruler: 'commander', state: regJudge.state },
    { link: 'C8首抓闸', have: `序${c8.seq}，范围=${c8.scope}；停条件${c8.stopConditions.length}条，样本回读${c8.readback.length}项(致命${c8.readback.filter(x=>x.fatal).length})`,
      missing: `gateOf(C8,{})=${capGate.state}(regState=${capGate.regState})；C8裁定项已裁0/${c8.items.length}；首抓放行令未下`,
      ruler: 'commander', state: capGate.state },
  ];
  const gaps = [
    { id: 'G1', gap: 'WHO本体一登记未裁（sourceId/指标截面/署名串/versionPin未定版）', ruler: 'commander', blocks: 'R8登记写入' },
    { id: 'G2', gap: 'WHO逐集许可例外与第三方署名集未逐集核', ruler: 'commander', blocks: '再分发承诺/首抓截面范围' },
    { id: 'G3', gap: 'GBD商用许可未询价（询价制无公开标价）', ruler: 'James', blocks: 'GBD面一切商用抓取入湖' },
    { id: 'G4', gap: 'wb残段四缺未补、真独立对照腿未点名、同源折扣未登记', ruler: 'commander', blocks: '锁二独立腿认定' },
    { id: 'G5', gap: '支出/负担参考年对齐口径与容差未定版', ruler: 'commander', blocks: '锁二分歧判定' },
    { id: 'G6', gap: '锁三滞后窗未定版、年龄层截面待cat10登记接入', ruler: 'commander', blocks: '锁三真数勾稽' },
    { id: 'G7', gap: 'R8回执未裁（无letterRef不算裁）', ruler: 'commander', blocks: 'R8登记步' },
    { id: 'G8', gap: '登记回读未跑（judge=incomplete，计数仍0/83）', ruler: 'commander', blocks: 'C8首抓闸' },
    { id: 'G9', gap: 'C8回执/首抓放行令未下（gate=blocked-registration-readback）', ruler: 'commander', blocks: 'WHO面首抓' },
    { id: 'G10', gap: '原始表本体未首抓，DALY恒等/标化口径未在真数复算', ruler: 'commander', blocks: '三锁齐认定' },
  ];
  return {
    cat: 8, name: '医疗 WHO/GBD', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, realPresent: REVIEW.realRun.present,
    realVerdict: REVIEW.realRun.verdict, lockLevel: REVIEW.realRun.lockLevel,
    regSeq: r8.seq, capSeq: c8.seq,
    regJudgeState: regJudge.state, capGateState: capGate.state,
    capGateExecutable: capGate.executable === true,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁G1/G2/G7登记面，登记回读全过后才呈C8首抓放行（仅WHO面）；G3 GBD商用询价升James，G4/G5/G6并行核',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 8) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'blocked-registration-readback') errs.push('cap gate state drift');
  if (a.regJudgeState !== 'incomplete') errs.push('reg judge state drift');
  if (a.reviewErrs !== 0) errs.push('upstream review validate must be clean');
  if (a.realPresent !== 0 || a.realVerdict !== 'pending') errs.push('real run drift');
  if (!Array.isArray(a.chain) || a.chain.length !== 7) errs.push('chain must be 7 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (!a.gaps.some(g => g.ruler === 'James')) errs.push('GBD gap must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  const text = JSON.stringify(a);
  if (/GBD商用已过|已首抓|已登记|三锁齐/.test(text.replace(/未首抓|未登记|三锁齐认定/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat8 医疗 WHO/GBD 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——WHO许可面过但登记/放行面未过，首抓闸实算 ${a.capGateState}，不可首抓；GBD商用面停门外升James。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；WHO与GBD不互冒充；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat8-health-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat8-health-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
