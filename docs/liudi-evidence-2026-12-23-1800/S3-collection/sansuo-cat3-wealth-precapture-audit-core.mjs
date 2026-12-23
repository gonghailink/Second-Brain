// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat3逐锁复核REVIEW+validate / 三锁做深evaluateCat3(REAL_SNAPSHOT) / C波三路派单C3单+unlockOf / C波前置总账buildPrecheck；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat3财富迁移Henley首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+三路单/登记首抓闸实算+缺口清单（补C波总账cat3仅复核无前置层之缺；登记口径财富迁移非护照指数）
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍与商用授权询价升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat3-henley-review-core.mjs';
import { evaluateCat3, REAL_SNAPSHOT } from './sansuo-cat3-henley-three-lock-deep-core.mjs';
import { SHEETS as C_SHEETS, unlockOf } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
import { buildPrecheck } from './sansuo-c-wave-precapture-precheck-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const c3 = C_SHEETS.find(s => s.sheetId === 'C3');
  const unlock = unlockOf(null);
  const reviewErrs = validateReview(REVIEW);
  const real = evaluateCat3(REAL_SNAPSHOT);
  const row = buildPrecheck().rows.find(r => r.cat === 3);
  const evidenceFiles = [
    'sansuo-cat3-henley-review-evidence-2026-12-23.md',
    'sansuo-cat3-henley-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-c-wave-james-commercial-dispatch-evidence-2026-12-23.md',
    'sansuo-c-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: 'L0-定位', have: `cat3 ${REVIEW.name}（登记口径财富迁移百万富翁净迁移，非护照指数）；${REVIEW.position}；C波总账source=${row.source} licenceClass=${row.licenceClass}`,
      missing: 'C波总账仍标cat3仅复核无前置层（本件补层后总账待更新，不改上游）；三路取舍未裁；简称「护照」与登记不符待指挥官确认',
      ruler: 'James(三路取舍)；commander(其余)', state: 'evidence-present-ruling-pending' },
    { link: '锁一-法理原始', have: REVIEW.locks[0].have,
      missing: REVIEW.locks[0].missing + '；首抓放行令未下', ruler: 'commander；商用授权询价升James', state: 'licence-stop-outside-terms7-12' },
    { link: '锁二-容器对照', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander；涉付费面升James', state: 'tic-safe-residual-only' },
    { link: '锁三-物理痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander；痕迹面涉付费升James', state: 'trace-body-missing' },
    { link: '真盘实算', have: `evaluateCat3(REAL_SNAPSHOT) present=${real.present} verdict=${real.verdict} lockLevel=${real.lockLevel} bite=${real.bite.state}；复核validate errs=${reviewErrs.length}`,
      missing: `真盘缺口逐名：${(real.gaps || []).join('/')}；三层咬合判定建测齐≠真数已跑`,
      ruler: 'commander', state: real.verdict },
    { link: 'C3三路裁定单', have: `${c3.name} ruler=${c3.ruler} 裁定项${c3.items.length}项(${c3.items.map(i => i.id).join('/')})；unlocks=${c3.unlocks}`,
      missing: `三路回执本地无真回执，已裁0/${c3.items.length}；unlockOf(无回执)=${unlock.state}，不解锁首抓付款，爬虫路线永不解锁`,
      ruler: 'James', state: unlock.state },
    { link: '登记/首抓闸', have: `C波总账capGateState=${row.capGateState}；登记步派单无R3单、首抓闸派单无cat3单（许可停门外未建闸）`,
      missing: 'R3登记单未开、C3首抓闸未建；三路未裁前不开登记不建首抓闸，captureAllowed=false',
      ruler: 'commander；三路先行升James', state: row.capGateState },
  ];
  const gaps = [
    { id: 'G1', gap: '锁一三路取舍未裁（买商用授权/公开页人工信号半锁/放弃锁一，C3-1；爬虫路线永不启用）', ruler: 'James', blocks: '登记单开单/一切后续' },
    { id: 'G2', gap: 'Henley年报原始表本体未首抓未登记，分国百万富翁净流入/流出全序未钉', ruler: 'commander', blocks: '锁一落格' },
    { id: 'G3', gap: 'sourceId/文件直链/versionPin(版次+发布日期)/署名串未落格，预估/实测逐行标记纪律未实测', ruler: 'commander', blocks: 'R3登记单' },
    { id: 'G4', gap: 'wealthThresholdUsd财富门槛与netDefinition净口径、referenceYear/coverage/unit未在真表落格', ruler: 'commander', blocks: '净流量判定' },
    { id: 'G5', gap: 'tic全持有人未扩（仅tic+safe残段），vintage/referenceYear/coverage/unit/nationalFlowDefinition未落格', ruler: 'commander', blocks: '锁二完整腿' },
    { id: 'G6', gap: '剔估值口径valuationAdjusted未定版未实算，人均财富avgWealth与带宽bandLow/bandHigh未声明', ruler: 'commander', blocks: '双层方向票/规模带宽真跑' },
    { id: 'G7', gap: '锁二同源折扣未登记，咬合未在真数上跑', ruler: 'commander', blocks: '锁二独立腿认定' },
    { id: 'G8', gap: '生活面痕迹本体缺：宜居/幸福去向拼图与房产/居留项目事件面未点名未登记', ruler: 'commander', blocks: '锁三方向勾稽' },
    { id: 'G9', gap: '痕迹source/referenceYear/formula/coverageLevel未落格、滞后窗lagYears未定版，城市面不冒充国家声明未落格', ruler: 'commander', blocks: '锁三真数对账' },
    { id: 'G10', gap: 'Henley商用授权未询价未取得（Terms第7节商用须许可、第12节禁自动化访问）', ruler: 'James', blocks: '买授权路/售卖面' },
  ];
  return {
    cat: 3, name: '财富迁移 Henley', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, realPresent: real.present, realVerdict: real.verdict,
    realLockLevel: real.lockLevel, biteState: real.bite.state,
    c3Items: c3.items.length, c3Ruler: c3.ruler, unlockState: unlock.state,
    capGateState: row.capGateState, capGateExecutable: false,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: 'James先裁G1三路取舍（C3建议人工信号半锁先行、授权询价摸价后再裁），指挥官并行裁G5 tic扩持有人与G6剔估值口径、G8痕迹事件面点名；三路裁后才开R3登记单，登记回读全过才建首抓闸；G10询价升James；C波前置总账cat3行待随本件更新',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 3) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'no-capture-gate-built-licence-stop-outside') errs.push('cap gate state drift');
  if (a.c3Ruler !== 'james') errs.push('C3 ruler must be james');
  if (a.unlockState !== 'invalid-receipt') errs.push('unlock state drift');
  if (a.reviewErrs !== 0) errs.push('review validate drift');
  if (a.realVerdict !== 'pending' || a.realPresent !== 0) errs.push('real run drift');
  if (!Array.isArray(a.chain) || a.chain.length !== 7) errs.push('chain must be 7 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (a.gaps.filter(g => g.ruler === 'James').length < 2) errs.push('three-route+money gaps must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  const text = JSON.stringify(a);
  if (/可自由采集|可自由转售|预估即实测|已首抓|已登记|三锁齐|许可全过|护照指数已/.test(text.replace(/未首抓|未登记|≠可首抓|≠已登记|≠三锁齐|非护照指数/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat3 财富迁移 Henley 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——证据链面在册（${a.evidencePresent}/${a.evidenceFiles.length}）、三路裁定面未过，真盘 present=${a.realPresent} verdict=${a.realVerdict} lockLevel=${a.realLockLevel}，首抓闸 ${a.capGateState}，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。登记口径为财富迁移（百万富翁净迁移），非护照指数。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；公开页可看≠可采集再分发，爬虫兜底永不启用；预估不冒充实测、净流量不冒充总流量、未剔估值不可判方向、带内不证明真、城市面不冒充国家、分歧不平均；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat3-wealth-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat3-wealth-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, unlockState: a.unlockState, realPresent: a.realPresent,
    completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
