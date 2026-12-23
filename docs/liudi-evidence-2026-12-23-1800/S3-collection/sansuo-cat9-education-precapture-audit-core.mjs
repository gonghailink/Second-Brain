// 接口卡五栏（开工前写死，停轮刷换真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat9逐锁复核REVIEW/B波口径派单B9/A波登记步与首抓闸派单单表；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat9教育UIS/PISA首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+前置闸实算+缺口清单；UIS许可过带ShareAlike面与转售面、PISA许可半过面分开
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；ShareAlike×代理转售相容性涉商业模式升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat9-education-review-core.mjs';
import { SHEETS as B_SHEETS, unlockOf, validate as validateDispatch } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const reviewErrs = validateReview(REVIEW);
  const dispatchErrs = validateDispatch();
  const b9 = B_SHEETS.find(s => s.sheetId === 'B9');
  const b9Unlock = unlockOf({}); // 无真回执在册: 实算 invalid-receipt
  const regJudge = judgeReadback('R9', {}); // A波登记单表无R9: unknown-sheet
  const capGate = gateOf('C9', {}); // 首抓闸单表无C9: unknown-sheet
  const evidenceFiles = [
    'sansuo-cat9-education-review-evidence-2026-12-23.md',
    'sansuo-cat9-education-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md',
    'sansuo-b-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: '逐锁复核', have: `cat9复核在册，validate实跑errs=${reviewErrs.length}，真盘present=${REVIEW.realRun.present}/verdict=${REVIEW.realRun.verdict}/lockLevel=${REVIEW.realRun.lockLevel}`,
      missing: '复核为提案面，指挥官未验收未裁；B波总账指cat9仅复核无前置层', ruler: 'commander', state: 'evidence-present-ruling-pending' },
    { link: '锁一-UIS数量面', have: REVIEW.locks[0].have,
      missing: 'UIS原始表本体未首抓未登记；sourceId/文件直链/指标清单未逐名钉；versionPin未定版(常修订以提取日期钉)；署名串未拼齐定版；首抓放行令未下', ruler: 'commander', state: 'licence-passed-sharealike-capture-not-released' },
    { link: 'ShareAlike转售面', have: 'UIS条款官方直读在册：CC BY-SA 4.0，分享复制无收费无须另行许可，改编再分发须同许可，logo另行许可',
      missing: 'ShareAlike同许可义务×数据代理转售(平台分成)模型相容性未裁，裁前不进对外售卖面，不冒充可自由转售', ruler: 'James', state: 'commercial-stopped-outside' },
    { link: '锁二-PISA质量面', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander；OECD条款涉再分发限制升James', state: 'licence-half-passed-terms-unread' },
    { link: '同源冒充禁令', have: REVIEW.sameSourceNote,
      missing: 'EdStats不重复收待裁未落格；毛/净率分子分母复算容差0.5pp示例未定版；三科分表/对齐窗声明口径未定版', ruler: 'commander', state: 'same-source-note-pending-calibre' },
    { link: '锁三-专利痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander；专利面涉付费升James', state: 'formula-tested-cat15-pending' },
    { link: 'B9口径派单', have: `B9单在册，裁定项${b9.items.length}项(${b9.items.map(i => i.id).join('/')})，解锁面=${b9.unlocks}；派单validate errs=${dispatchErrs.length}`,
      missing: `B9真回执本地无在册，unlockOf({})=${b9Unlock.state}；裁定项已裁0/${b9.items.length}`, ruler: 'commander', state: b9Unlock.state },
    { link: 'R9/C9登记首抓单', have: `A波登记单表=${REG_SHEETS.map(s => s.sheetId).join('/')}，首抓闸单表=${CAP_SHEETS.map(s => s.sheetId).join('/')}，均无cat9单`,
      missing: `judgeReadback(R9,{})=${regJudge.state}，gateOf(C9,{})=${capGate.state}，executable=false；R9/C9单未建，首抓放行令未下`, ruler: 'commander', state: 'no-R9-no-C9-sheet' },
  ];
  const gaps = [
    { id: 'G1', gap: '锁一指标清单逐名+直链+sourceId未落格（B9-1）', ruler: 'commander', blocks: 'R9登记写入' },
    { id: 'G2', gap: '署名串与versionPin未定版（完整URL+提取日期/不暗示背书/CC BY-SA随行，B9-2）', ruler: 'commander', blocks: '登记写入/再分发' },
    { id: 'G3', gap: 'ShareAlike×代理转售相容性未裁（涉商业模式）', ruler: 'James', blocks: '对外售卖/代理转售一切商用面' },
    { id: 'G4', gap: '毛/净率分子分母复算口径与容差未定版（B9-3）', ruler: 'commander', blocks: '首抓一版复算判定' },
    { id: 'G5', gap: 'OECD数据条款未官方直读，PISA许可半过未补齐（B9-4）', ruler: 'commander', blocks: '锁二许可认定/再分发承诺' },
    { id: 'G6', gap: 'PISA主源取舍/对齐窗/低响应率处置/非全球范围声明未定版（B9-4）', ruler: 'commander', blocks: '锁二独立腿认定/分歧判定' },
    { id: 'G7', gap: '锁三滞后窗未定版、专利痕迹待cat15建成接入', ruler: 'commander', blocks: '锁三真数勾稽' },
    { id: 'G8', gap: 'B9回执未裁（无letterRef不算裁，unlock=invalid-receipt）', ruler: 'commander', blocks: 'cat9锁一登记备齐步' },
    { id: 'G9', gap: 'R9登记单未建（judge=unknown-sheet，登记仍0/83）', ruler: 'commander', blocks: '登记回读' },
    { id: 'G10', gap: 'C9首抓闸单未建、首抓放行令未下（gate=unknown-sheet）；原始表本体未首抓', ruler: 'commander', blocks: 'UIS面首抓/三锁齐认定' },
  ];
  return {
    cat: 9, name: '教育 UIS/PISA', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, dispatchErrs: dispatchErrs.length,
    realPresent: REVIEW.realRun.present, realVerdict: REVIEW.realRun.verdict,
    b9Items: b9.items.length, b9UnlockState: b9Unlock.state,
    regJudgeState: regJudge.state, capGateState: capGate.state,
    capGateExecutable: capGate.executable === true,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁B9四项(指标清单/署名串/复算口径/PISA主源与OECD条款直读)，再建R9登记单与C9首抓闸；G3 ShareAlike转售相容性升James，裁前只内部面不进售卖面',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 9) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'unknown-sheet') errs.push('cap gate state drift');
  if (a.regJudgeState !== 'unknown-sheet') errs.push('reg judge state drift');
  if (a.b9UnlockState !== 'invalid-receipt') errs.push('b9 unlock state drift');
  if (a.reviewErrs !== 0 || a.dispatchErrs !== 0) errs.push('upstream validate must be clean');
  if (a.realPresent !== 0 || a.realVerdict !== 'pending') errs.push('real run drift');
  if (!Array.isArray(a.chain) || a.chain.length !== 8) errs.push('chain must be 8 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (!a.gaps.some(g => g.ruler === 'James' && /ShareAlike/.test(g.gap))) errs.push('ShareAlike gap must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  const text = JSON.stringify(a);
  if (/可自由转售|已首抓|已登记|三锁齐|许可全过/.test(text.replace(/未首抓|未登记|不冒充可自由转售|三锁齐认定/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat9 教育 UIS/PISA 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——UIS许可过带ShareAlike但登记/放行面未过，R9/C9单未建，首抓闸实算 ${a.capGateState}，不可首抓；ShareAlike转售面停门外升James，PISA许可半过待OECD条款直读。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（8环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；UIS与PISA两面不互冒充，EdStats同源不充独立腿，教育单榜不入湖；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat9-education-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat9-education-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, b9UnlockState: a.b9UnlockState,
    completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
