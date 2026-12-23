// 接口卡五栏（开工前写死，停轮刷换真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat13逐锁复核REVIEW/B波口径派单B13/A波登记步与首抓闸派单单表；只读本地，不首抓不注册不付费不部署不调API不注册key
// ③输出: cat13贸易WTO/Comtrade首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+前置闸实算+缺口清单；内部使用免费面/对外再分发付费门/WTO对照面/痕迹面分开不互冒充
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；再分发付费安排与档位付费升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat13-trade-review-core.mjs';
import { SHEETS as B_SHEETS, unlockOf, validate as validateDispatch } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const reviewErrs = validateReview(REVIEW);
  const dispatchErrs = validateDispatch();
  const b13 = B_SHEETS.find(s => s.sheetId === 'B13');
  const b13Unlock = unlockOf({}); // 无真回执在册: 实算 invalid-receipt
  const regJudge = judgeReadback('R13', {}); // A波登记单表无R13: unknown-sheet
  const capGate = gateOf('C13', {}); // 首抓闸单表无C13: unknown-sheet
  const evidenceFiles = [
    'sansuo-cat13-trade-review-evidence-2026-12-23.md',
    'sansuo-cat13-trade-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md',
    'sansuo-b-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: '逐锁复核', have: `cat13复核在册，validate实跑errs=${reviewErrs.length}，真盘present=${REVIEW.realRun.present}/verdict=${REVIEW.realRun.verdict}/lockLevel=${REVIEW.realRun.lockLevel}/bite=${REVIEW.realRun.biteState}，真盘缺口${REVIEW.realRun.gaps.length}项逐名`,
      missing: '复核为提案面，指挥官未验收未裁；B波总账指cat13仅复核无前置层', ruler: 'commander', state: 'evidence-present-ruling-pending' },
    { link: '锁一-Comtrade内部面', have: REVIEW.locks[0].have,
      missing: '原始表本体未首抓未登记；截面纪律未裁（首截面范围/HS大类粒度/年度全序+月度增量/量级护栏，B13-1）；sourceId/直链/versionPin/署名串未落格；官方口径冲突两项未裁（再分发前置订阅以哪页为准、100,000边界保守按<100,000）', ruler: 'commander', state: 'licence-half-passed-capture-not-released' },
    { link: '对外再分发付费门', have: REVIEW.paidGate,
      missing: '对外再分发许可未获、收费分发安排未谈、母舰档位归类未定（营利机构档Pro 2 $12,000/年待裁不自定）；署名Source: UN Comtrade不替代分发安排，内部免费不等于可售卖', ruler: 'James', state: 'commercial-stopped-outside' },
    { link: '内部使用边界', have: REVIEW.licenceGate,
      missing: '内部面（研究/分析/建模/AI）与对外面边界未定版（B13-3）；原始记录不进对外数据面的隔离纪律未落格；禁UI爬取/多账号绕限，合规通道配额内API未实测', ruler: 'commander', state: 'internal-face-scope-unruled' },
    { link: '锁二-WTO总量+镜像', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander；WTO面涉付费升James', state: 'counterpart-not-named' },
    { link: '锁三-港口运价痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander；新增痕迹源涉付费升James', state: 'residual-segment-only' },
    { link: 'B13口径派单', have: `B13单在册，裁定项${b13.items.length}项(${b13.items.map(i => i.id).join('/')})，解锁面=${b13.unlocks}；排除面=${b13.excluded.join('；')}；派单validate errs=${dispatchErrs.length}`,
      missing: `B13真回执本地无在册，unlockOf({})=${b13Unlock.state}；裁定项已裁0/${b13.items.length}`, ruler: 'commander', state: b13Unlock.state },
    { link: 'R13/C13登记首抓单', have: `A波登记单表=${REG_SHEETS.map(s => s.sheetId).join('/')}，首抓闸单表=${CAP_SHEETS.map(s => s.sheetId).join('/')}，均无cat13单`,
      missing: `judgeReadback(R13,{})=${regJudge.state}，gateOf(C13,{})=${capGate.state}，executable=false；R13/C13单未建，首抓放行令未下`, ruler: 'commander', state: 'no-R13-no-C13-sheet' },
  ];
  const gaps = [
    { id: 'G1', gap: '截面纪律未裁（中美欧日韩+东盟主要国×HS大类一年度、量级护栏，B13-1）', ruler: 'commander', blocks: '内部面登记步/首抓截面' },
    { id: 'G2', gap: '冲突口径未裁（镜像不对称/转口处置/覆盖门容差定版时机，B13-2；官方两项冲突口径）', ruler: 'commander', blocks: '三层咬合判定定版' },
    { id: 'G3', gap: '内部使用边界未定版（内部面先行、原始记录不进对外数据面隔离，B13-3）', ruler: 'commander', blocks: '登记写入/对外承诺' },
    { id: 'G4', gap: '锁二WTO面未报批、许可配额未直读（B13-4，只查不抓）', ruler: 'commander', blocks: '锁二独立腿认定' },
    { id: 'G5', gap: '对外再分发收费分发安排未谈（商用API/流式不适用小数据豁免，母舰代理/API售卖面正落此门）', ruler: 'James', blocks: '对外售卖面一切抓取转售' },
    { id: 'G6', gap: '母舰档位归类与付费未定（营利机构档Pro 2 $12,000/年待裁，不自定）', ruler: 'James', blocks: '付费档开通/批量面' },
    { id: 'G7', gap: '锁二镜像对照未在真数上跑、覆盖门0.9/容差2%/镜像带1.00-1.15示例未定版、同源独立性折扣未登记', ruler: 'commander', blocks: '锁二真数咬合' },
    { id: 'G8', gap: '锁三痕迹referenceYear未定、与贸易额勾稽未在真数上跑、运价吞吐与商品结构映射未建（customs已关闭不复活）', ruler: 'commander', blocks: '锁三真数勾稽' },
    { id: 'G9', gap: 'B13回执未裁（无letterRef不算裁，unlock=invalid-receipt）', ruler: 'commander', blocks: 'cat13内部面试点步' },
    { id: 'G10', gap: 'R13登记单/C13首抓闸单未建（judge/gate均unknown-sheet，登记仍0/83），原始表未首抓', ruler: 'commander', blocks: '登记回读/首抓/三锁齐认定' },
  ];
  return {
    cat: 13, name: '贸易 WTO/Comtrade', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, dispatchErrs: dispatchErrs.length,
    realPresent: REVIEW.realRun.present, realVerdict: REVIEW.realRun.verdict, lockLevel: REVIEW.realRun.lockLevel,
    b13Items: b13.items.length, b13UnlockState: b13Unlock.state,
    regJudgeState: regJudge.state, capGateState: capGate.state,
    capGateExecutable: capGate.executable === true,
    jamesGaps: gaps.filter(g => g.ruler === 'James').length,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁B13四项(截面纪律/冲突口径/内部使用边界/WTO面报批直读)，再建R13登记单与C13首抓闸（免费档内部面一截面先行）；G5再分发收费安排与G6档位付费升James，裁前对外面关闸不抓不转售',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 13) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'unknown-sheet') errs.push('cap gate state drift');
  if (a.regJudgeState !== 'unknown-sheet') errs.push('reg judge state drift');
  if (a.b13UnlockState !== 'invalid-receipt') errs.push('b13 unlock state drift');
  if (a.b13Items !== 4) errs.push('b13 items drift');
  if (a.reviewErrs !== 0) errs.push('upstream review validate must be clean');
  if (a.dispatchErrs !== 0) errs.push('upstream dispatch validate must be clean');
  if (a.realPresent !== 0 || a.realVerdict !== 'pending' || a.lockLevel !== 'no-lock') errs.push('real run drift');
  if (a.jamesGaps !== 2) errs.push('james gaps must stay 2 (再分发收费/档位付费)');
  if (!Array.isArray(a.chain) || a.chain.length !== 8) errs.push('chain must be 8 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (a.gaps.filter(g => g.ruler === 'James').length !== 2) errs.push('paid gaps must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  const text = JSON.stringify(a);
  if (/商用已过|已首抓|已登记|三锁齐|许可全过|可直接售卖/.test(text.replace(/未首抓|未登记|三锁齐认定|不等于可售卖/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat13 贸易 WTO/Comtrade 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——Comtrade内部使用免费面许可半过但截面纪律未裁、R13/C13单未建，首抓闸实算 ${a.capGateState}，不可首抓；对外再分发付费门停门外，收费安排与档位付费升James。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（8环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；内部免费≠可售卖，署名≠分发许可，WTO总量与Comtrade明细同源申报不充全独立，镜像不求逐值相等，港口运价痕迹不冒充贸易额，customs已关闭不复活；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat13-trade-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat13-trade-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, b13UnlockState: a.b13UnlockState,
    completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
