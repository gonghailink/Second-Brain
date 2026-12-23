// 接口卡五栏（开工前写死，停轮刷换真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat7逐锁复核REVIEW/B波口径派单B7/A波登记步与首抓闸派单单表；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat7人均GDP IMF WEO首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+前置闸实算+缺口清单；非商用半过面与商用面、自动批量禁令分开
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；商用复用许可申请与许可费涉钱升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat7-weo-review-core.mjs';
import { SHEETS as B_SHEETS, unlockOf, validate as validateDispatch } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const reviewErrs = validateReview(REVIEW);
  const dispatchErrs = validateDispatch();
  const b7 = B_SHEETS.find(s => s.sheetId === 'B7');
  const b7Unlock = unlockOf({}); // 无真回执在册: 实算 invalid-receipt
  const regJudge = judgeReadback('R7', {}); // A波登记单表无R7: unknown-sheet
  const capGate = gateOf('C7', {}); // 首抓闸单表无C7: unknown-sheet
  const evidenceFiles = [
    'sansuo-cat7-weo-review-evidence-2026-12-23.md',
    'sansuo-cat7-weo-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md',
    'sansuo-b-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: '逐锁复核', have: `cat7复核在册，validate实跑errs=${reviewErrs.length}，许可口径=${REVIEW.licenceNote.slice(0, 24)}…`,
      missing: '复核为提案面，指挥官未验收未裁；B波总账指cat7仅复核无前置层', ruler: 'commander', state: 'evidence-present-ruling-pending' },
    { link: '锁一-非商用面', have: REVIEW.locks[0].have,
      missing: 'WEO原始表本体未首抓未登记；版本钉(4月/10月期)与实际/预测逐年标注口径未定版；署名格式未定版；SDMX订阅key口径待核', ruler: 'commander', state: 'licence-half-passed-capture-not-released' },
    { link: '锁一-商用面', have: 'IMF条款直读在册：商用复用须email copyright@imf.org申请许可，单独售卖须告知买家可免费获得',
      missing: '商用复用许可未申请、许可费unknown，裁前不售卖不进代理/API商用面', ruler: 'James', state: 'commercial-stopped-outside' },
    { link: '自动批量禁令', have: '条款直读在册：bulk automated download未经显式许可禁止，系统性复制须书面许可，LLM训练未经显式许可禁止',
      missing: '自动采集口径未裁(API频次自律 vs 申请bulk显式许可，B7-1)；采集源系统性自动抓取正撞此条', ruler: 'commander；bulk/商用许可打包升James', state: 'bulk-ban-calibre-unruled' },
    { link: '锁二-容器对照', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander', state: 'residual-segment-only' },
    { link: '锁三-物理痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander；痕迹面涉付费升James', state: 'sample-only-global-trace-pending' },
    { link: 'B7口径派单', have: `B7单在册，裁定项${b7.items.length}项(${b7.items.map(i => i.id).join('/')})，解锁面=${b7.unlocks}；派单validate errs=${dispatchErrs.length}`,
      missing: `B7真回执本地无在册，unlockOf({})=${b7Unlock.state}；裁定项已裁0/${b7.items.length}`, ruler: 'commander', state: b7Unlock.state },
    { link: 'R7/C7登记首抓单', have: `A波登记单表=${REG_SHEETS.map(s => s.sheetId).join('/')}，首抓闸单表=${CAP_SHEETS.map(s => s.sheetId).join('/')}，均无cat7单`,
      missing: `judgeReadback(R7,{})=${regJudge.state}，gateOf(C7,{})=${capGate.state}，executable=false；R7/C7单未建，首抓放行令未下`, ruler: 'commander', state: 'no-R7-no-C7-sheet' },
  ];
  const gaps = [
    { id: 'G1', gap: '自动采集口径未裁（API频次自律 vs 申请bulk显式许可，B7-1）', ruler: 'commander', blocks: '一切系统性自动抓取' },
    { id: 'G2', gap: '版本钉与截面未定版（NGDPDPC/PPPPC一截面、实际/预测逐年分列，B7-2）', ruler: 'commander', blocks: '首抓截面范围' },
    { id: 'G3', gap: '署名格式与下游传条款随行未定版（B7-3）', ruler: 'commander', blocks: '登记写入/再分发' },
    { id: 'G4', gap: '商用复用许可未申请、许可费unknown', ruler: 'James', blocks: '代理/API售卖等一切商用面' },
    { id: 'G5', gap: '锁二wb全球段未点名登记、分母/参考年未对齐、容差未定版（B7-4）', ruler: 'commander', blocks: '锁二独立腿认定/分歧判定' },
    { id: 'G6', gap: '锁三全球痕迹面未点名、滞后窗与人口分母(cat10 WPP)咬合未建', ruler: 'commander', blocks: '锁三真数勾稽' },
    { id: 'G7', gap: 'B7回执未裁（无letterRef不算裁，unlock=invalid-receipt）', ruler: 'commander', blocks: 'cat7内部面试点步' },
    { id: 'G8', gap: 'R7登记单未建（judge=unknown-sheet，登记仍0/83）', ruler: 'commander', blocks: '登记回读' },
    { id: 'G9', gap: 'C7首抓闸单未建、首抓放行令未下（gate=unknown-sheet）', ruler: 'commander', blocks: 'WEO面首抓' },
    { id: 'G10', gap: '原始表本体未首抓，预测/实际分界与分歧落格未在真数跑', ruler: 'commander', blocks: '三锁齐认定' },
  ];
  return {
    cat: 7, name: '人均GDP IMF WEO', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, dispatchErrs: dispatchErrs.length,
    b7Items: b7.items.length, b7UnlockState: b7Unlock.state,
    regJudgeState: regJudge.state, capGateState: capGate.state,
    capGateExecutable: capGate.executable === true,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁B7四项(自动采集口径/版本钉截面/署名传条款/锁二点名)，再建R7登记单与C7首抓闸；G4商用许可申请与许可费升James，裁前只内部面不售卖',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 7) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'unknown-sheet') errs.push('cap gate state drift');
  if (a.regJudgeState !== 'unknown-sheet') errs.push('reg judge state drift');
  if (a.b7UnlockState !== 'invalid-receipt') errs.push('b7 unlock state drift');
  if (a.b7Items !== 4) errs.push('b7 items drift');
  if (a.reviewErrs !== 0) errs.push('upstream review validate must be clean');
  if (a.dispatchErrs !== 0) errs.push('upstream dispatch validate must be clean');
  if (!Array.isArray(a.chain) || a.chain.length !== 8) errs.push('chain must be 8 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (!a.gaps.some(g => g.ruler === 'James')) errs.push('commercial gap must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  const text = JSON.stringify(a);
  if (/商用已许可|已首抓|已登记|三锁齐|许可全过/.test(text.replace(/未首抓|未登记|三锁齐认定/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat7 人均GDP IMF WEO 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——许可半过(非商用面通)但自动采集口径未裁、R7/C7单未建，首抓闸实算 ${a.capGateState}，不可首抓；商用面停门外升James。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（8环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；许可半过≠全过，非商用面与商用面不互冒充，预测不冒充实际；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat7-weo-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat7-weo-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, b7UnlockState: a.b7UnlockState,
    completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
