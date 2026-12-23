// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat14逐锁复核REVIEW+validate / 三锁做深evaluateCat14(REAL_SNAPSHOT) / C波三路派单C14单+unlockOf / C波前置总账buildPrecheck；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat14军费SIPRI首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+三路单/登记首抓闸实算+缺口清单（补C波总账cat14仅复核无前置层之缺；公开面过商用停门外、fair use双条件同满、占比分母异源、TIV不是钱）
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍与SIPRI商用许可版税询价升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat14-sipri-review-core.mjs';
import { evaluateCat14, REAL_SNAPSHOT } from './sansuo-cat14-sipri-three-lock-deep-core.mjs';
import { SHEETS as C_SHEETS, unlockOf } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
import { buildPrecheck } from './sansuo-c-wave-precapture-precheck-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const c14 = C_SHEETS.find(s => s.sheetId === 'C14');
  const unlock = unlockOf(null);
  const reviewErrs = validateReview(REVIEW);
  const real = evaluateCat14(REAL_SNAPSHOT);
  const row = buildPrecheck().rows.find(r => r.cat === 14);
  const evidenceFiles = [
    'sansuo-cat14-sipri-review-evidence-2026-12-23.md',
    'sansuo-cat14-sipri-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-c-wave-james-commercial-dispatch-evidence-2026-12-23.md',
    'sansuo-c-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: 'L0-定位', have: `cat14 ${REVIEW.name}；${REVIEW.position}；C波总账source=${row.source} licenceClass=${row.licenceClass}`,
      missing: 'C波总账仍标cat14仅复核无前置层（本件补层后总账待更新，不改上游）；三路取舍未裁',
      ruler: 'James(三路取舍)；commander(其余)', state: 'evidence-present-ruling-pending' },
    { link: '锁一-法理原始', have: REVIEW.locks[0].have,
      missing: REVIEW.locks[0].missing + '；首抓放行令未下', ruler: 'commander；商用许可申请与版税升James', state: 'licence-public-pass-commercial-stop-outside-sipri' },
    { link: '锁二-容器对照', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander；对照涉WEO商用面升James', state: 'weo-denominator-body-missing' },
    { link: '锁三-物理痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander；痕迹源涉付费/商用许可升James', state: 'trace-delivery-body-missing' },
    { link: '真盘实算', have: `evaluateCat14(REAL_SNAPSHOT) present=${real.present} verdict=${real.verdict} lockLevel=${real.lockLevel} bite=${real.bite.state}；复核validate errs=${reviewErrs.length}`,
      missing: `真盘缺口逐名：${(real.gaps || []).join('/')}；三层咬合判定建测齐≠真数已跑`,
      ruler: 'commander', state: real.verdict },
    { link: 'C14三路裁定单', have: `${c14.name} ruler=${c14.ruler} 裁定项${c14.items.length}项(${c14.items.map(i => i.id).join('/')})；unlocks=${c14.unlocks}`,
      missing: `三路回执本地无真回执，已裁0/${c14.items.length}；unlockOf(无回执)=${unlock.state}，不解锁首抓付款，免费下载不冒充商用权`,
      ruler: 'James', state: unlock.state },
    { link: '登记/首抓闸', have: `C波总账capGateState=${row.capGateState}；登记步派单无R14单、首抓闸派单无cat14单（商用停门外未建闸）`,
      missing: 'R14登记单未开、C14首抓闸未建；三路未裁前不开登记不建首抓闸，captureAllowed=false',
      ruler: 'commander；三路先行升James', state: row.capGateState },
  ];
  const gaps = [
    { id: 'G1', gap: '锁一三路取舍未裁（申请SIPRI商用许可/非商用<10%引用半锁明示/放弃锁一，C14-1；C14建议<10%引用半锁先行明示、商用许可版税询价回James再裁）', ruler: 'James', blocks: '登记单开单/一切后续' },
    { id: 'G2', gap: 'SIPRI原始表本体未首抓未登记（分国军费+占GDP比全序，现价/不变价双口径），免费下载不冒充商用权，整表入湖再分发超fair use双条件', ruler: 'commander', blocks: '锁一落格' },
    { id: 'G3', gap: 'sourceId/versionPin未落格，修订版日期与常量美元基年2024双标格式未定版，年更可修订任意年须标版次', ruler: 'commander', blocks: 'R14登记单' },
    { id: 'G4', gap: '署名串随行格式未定版（DOI 10.55163/CQGC9685在册）；非商用<10%引用面先行口径与复现比例计量法未裁', ruler: 'commander', blocks: '锁一引用面落格' },
    { id: 'G5', gap: '现价/不变价双口径截面与占GDP比原分母源声明未落格，基年未声明不可判，混口径比水平整单点名', ruler: 'commander', blocks: '锁一口径分离判定' },
    { id: 'G6', gap: 'WEO GDP分母本体未登记未对照（cat7锁一本身未登记），占比原分母源与复算分母源异名核查未落格，同源复算只标不可判不称咬合', ruler: 'commander', blocks: '锁二异源腿认定' },
    { id: 'G7', gap: '汇率换算口径(fxBasis)声明面未核，容差0.05个百分点与版本差<=1周期示例口径未定版', ruler: 'commander', blocks: '锁二占比复算' },
    { id: 'G8', gap: '军贸/装备交付事件面落点未点名未登记，TIV不是钱、交付量不冒充军费金额', ruler: 'commander', blocks: '锁三方向勾稽' },
    { id: 'G9', gap: '滞后窗长度未定版，referenceYear与交付口径(TIV/件数)未落格，痕迹面许可未核', ruler: 'commander', blocks: '锁三真数对账' },
    { id: 'G10', gap: 'SIPRI商用许可未申请未询价（商用须授权通常付合理版税、个案评估无公开价，走标准许可框架联系Publications部门；收费高级功能/整表再分发属商用面）', ruler: 'James', blocks: '买授权路/售卖面' },
  ];
  return {
    cat: 14, name: '军费 SIPRI', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, realPresent: real.present, realVerdict: real.verdict,
    realLockLevel: real.lockLevel, biteState: real.bite.state,
    c14Items: c14.items.length, c14Ruler: c14.ruler, unlockState: unlock.state,
    capGateState: row.capGateState, capGateExecutable: false,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: 'James先裁G1三路取舍（C14建议<10%引用半锁先行明示、版税询价回James再裁），指挥官并行派工核占比原分母源声明与汇率口径面、裁G3版次基年双标与G4引用计量法、G8交付事件落点点名（只查不抓）；三路裁后才开R14登记单，登记回读全过才建首抓闸；G10询价升James；C波前置总账cat14行待随本件更新',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 14) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'no-capture-gate-built-licence-stop-outside') errs.push('cap gate state drift');
  if (a.c14Ruler !== 'james') errs.push('C14 ruler must be james');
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
  if (/商用可采集|可自由采集|可自由转售|取平均|已首抓|已登记|三锁齐|许可全过|单榜入湖/.test(text.replace(/未首抓|未登记|≠可首抓|≠已登记|≠三锁齐|不入湖|不取平均|不冒充商用权/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat14 军费 SIPRI 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——证据链面在册（${a.evidencePresent}/${a.evidenceFiles.length}）、三路裁定面未过，真盘 present=${a.realPresent} verdict=${a.realVerdict} lockLevel=${a.realLockLevel}，首抓闸 ${a.capGateState}，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。公开面过、商用停门外，fair use须双条件同满（非商用+复现<10%数据集），免费下载≠商用权。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；占比同源复算不称咬合、分母须异源，现价/不变价分开判不混比，TIV不是钱、交付量不冒充军费金额，分歧不平均不凑平，军费单榜不入湖；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat14-sipri-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat14-sipri-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, unlockState: a.unlockState, realPresent: a.realPresent,
    completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
