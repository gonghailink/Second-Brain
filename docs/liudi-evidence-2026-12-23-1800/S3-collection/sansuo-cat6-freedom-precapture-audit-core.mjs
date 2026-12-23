// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat6逐锁复核REVIEW+validate / 三锁做深evaluateCat6(REAL_SNAPSHOT) / C波三路派单C6单+unlockOf / C波前置总账buildPrecheck；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat6自由Freedom House FIW首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+三路单/登记首抓闸实算+缺口清单（补C波总账cat6仅复核无前置层之缺；FIW商用许可停门外、美方视角标签随行、WGI不等量换算不取平均）
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍与FIW商用正式许可询价升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat6-freedom-review-core.mjs';
import { evaluateCat6, REAL_SNAPSHOT } from './sansuo-cat6-freedomhouse-three-lock-deep-core.mjs';
import { SHEETS as C_SHEETS, unlockOf } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
import { buildPrecheck } from './sansuo-c-wave-precapture-precheck-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const c6 = C_SHEETS.find(s => s.sheetId === 'C6');
  const unlock = unlockOf(null);
  const reviewErrs = validateReview(REVIEW);
  const real = evaluateCat6(REAL_SNAPSHOT);
  const row = buildPrecheck().rows.find(r => r.cat === 6);
  const evidenceFiles = [
    'sansuo-cat6-freedom-review-evidence-2026-12-23.md',
    'sansuo-cat6-freedomhouse-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-c-wave-james-commercial-dispatch-evidence-2026-12-23.md',
    'sansuo-c-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: 'L0-定位', have: `cat6 ${REVIEW.name}；${REVIEW.position}；C波总账source=${row.source} licenceClass=${row.licenceClass}`,
      missing: 'C波总账仍标cat6仅复核无前置层（本件补层后总账待更新，不改上游）；三路取舍未裁',
      ruler: 'James(三路取舍)；commander(其余)', state: 'evidence-present-ruling-pending' },
    { link: '锁一-法理原始', have: REVIEW.locks[0].have,
      missing: REVIEW.locks[0].missing + '；首抓放行令未下', ruler: 'commander；商用正式许可申请与费用升James', state: 'licence-stop-outside-fiw' },
    { link: '锁二-容器对照', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander；条款涉再分发限制升James', state: 'wgi-licence-half-pass-body-missing' },
    { link: '锁三-物理痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander；痕迹源涉付费升James', state: 'trace-global-body-missing-china-segment-only' },
    { link: '真盘实算', have: `evaluateCat6(REAL_SNAPSHOT) present=${real.present} verdict=${real.verdict} lockLevel=${real.lockLevel} bite=${real.bite.state}；复核validate errs=${reviewErrs.length}`,
      missing: `真盘缺口逐名：${(real.gaps || []).join('/')}；三层咬合判定建测齐≠真数已跑`,
      ruler: 'commander', state: real.verdict },
    { link: 'C6三路裁定单', have: `${c6.name} ruler=${c6.ruler} 裁定项${c6.items.length}项(${c6.items.map(i => i.id).join('/')})；unlocks=${c6.unlocks}`,
      missing: `三路回执本地无真回执，已裁0/${c6.items.length}；unlockOf(无回执)=${unlock.state}，不解锁首抓付款，非商用免费不冒充商用可采集`,
      ruler: 'James', state: unlock.state },
    { link: '登记/首抓闸', have: `C波总账capGateState=${row.capGateState}；登记步派单无R6单、首抓闸派单无cat6单（许可停门外未建闸）`,
      missing: 'R6登记单未开、C6首抓闸未建；三路未裁前不开登记不建首抓闸，captureAllowed=false',
      ruler: 'commander；三路先行升James', state: row.capGateState },
  ];
  const gaps = [
    { id: 'G1', gap: '锁一三路取舍未裁（申请FIW商用正式许可/只作非商用公开信号明示半锁/放弃锁一，C6-1；C6建议非商用信号半锁先行、许可费询价回James再裁）', ruler: 'James', blocks: '登记单开单/一切后续' },
    { id: 'G2', gap: 'FIW原版表本体未首抓未登记（总分+政治权利/公民自由分项全序），公开报告可看不冒充数据可再分发', ruler: 'commander', blocks: '锁一落格' },
    { id: 'G3', gap: 'sourceId/申请材料/再发布形式申报未落格，versionPin版次年与覆盖年双标格式未定版', ruler: 'commander', blocks: 'R6登记单' },
    { id: 'G4', gap: '署名串与美方视角标签随行格式未定版，去标签转载分永不收；2025/2026版多国报告缩略覆盖声明未落格', ruler: 'commander', blocks: '锁一标签律落格' },
    { id: 'G5', gap: 'WGI六维本体未首抓未登记，世行官方数据文件面许可措辞未直读、许可半过未补齐（可复现包CC BY 4.0面不冒充数据文件面）', ruler: 'commander', blocks: '锁二完整腿' },
    { id: 'G6', gap: 'WGI多源聚合与FIW专家评分重叠未实查，半独立未升真独立；映射带数值与参考年/覆盖对齐口径未定版', ruler: 'commander', blocks: '锁二独立腿认定' },
    { id: 'G7', gap: '与cat17治理WGI同批施工序未裁，两类互为容器对照面的同批口径未落格', ruler: 'commander', blocks: '锁二同批施工' },
    { id: 'G8', gap: '全球段制度事件痕迹面未点名未登记，仅gov_policy/ndrc中国段样本残段，中国段不冒充全球', ruler: 'commander', blocks: '锁三方向勾稽' },
    { id: 'G9', gap: '滞后窗长度未定版，中国段样本referenceYear未补，痕迹面许可未核、覆盖范围声明未落格', ruler: 'commander', blocks: '锁三真数对账' },
    { id: 'G10', gap: 'FIW商用正式许可与书面协议未申请未询价（商用须事先正式许可、不得转售再分发、申请制申报用途；母舰代理/API售卖属商用面）', ruler: 'James', blocks: '买授权路/售卖面' },
  ];
  return {
    cat: 6, name: '自由 Freedom House FIW', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, realPresent: real.present, realVerdict: real.verdict,
    realLockLevel: real.lockLevel, biteState: real.bite.state,
    c6Items: c6.items.length, c6Ruler: c6.ruler, unlockState: unlock.state,
    capGateState: row.capGateState, capGateExecutable: false,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: 'James先裁G1三路取舍（C6建议非商用信号半锁先行、许可费询价回James再裁），指挥官并行派工直读世行WGI官方数据文件面许可与重叠源清单（只查不抓）、裁G4标签双标随行格式与G6映射带、G8全球痕迹落点点名；三路裁后才开R6登记单，登记回读全过才建首抓闸；G10询价升James；C波前置总账cat6行待随本件更新',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 6) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'no-capture-gate-built-licence-stop-outside') errs.push('cap gate state drift');
  if (a.c6Ruler !== 'james') errs.push('C6 ruler must be james');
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
  if (/商用可采集|可自由采集|可自由转售|取平均|已首抓|已登记|三锁齐|许可全过|单榜入湖/.test(text.replace(/未首抓|未登记|≠可首抓|≠已登记|≠三锁齐|不入湖|不取平均|不冒充商用可采集/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat6 自由 Freedom House FIW 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——证据链面在册（${a.evidencePresent}/${a.evidenceFiles.length}）、三路裁定面未过，真盘 present=${a.realPresent} verdict=${a.realVerdict} lockLevel=${a.realLockLevel}，首抓闸 ${a.capGateState}，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。FIW商用许可停门外，非商用免费≠商用可采集，公开报告可看≠数据可再分发。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；全程带美方视角标签、去标签分永不收，版次年≠覆盖年双标，WGI与FIW不等量换算不取平均、半独立不冒充真独立腿，中国段样本不冒充全球，自由度单榜不入湖；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat6-freedom-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat6-freedom-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, unlockState: a.unlockState, realPresent: a.realPresent,
    completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
