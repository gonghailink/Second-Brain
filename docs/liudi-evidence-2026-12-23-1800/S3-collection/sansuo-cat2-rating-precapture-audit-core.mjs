// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat2逐锁复核REVIEW+validate / 三锁做深evaluateCat2(REAL_SNAPSHOT) / C波三路派单C2单+unlockOf / C波前置总账buildPrecheck；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat2主权评级首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+三路单/登记首抓闸实算+缺口清单（补C波总账cat2仅复核无前置层之缺）
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；三路取舍与商用授权/订阅费用升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat2-rating-review-core.mjs';
import { evaluateCat2, REAL_SNAPSHOT } from './sansuo-cat2-sovereign-rating-three-lock-deep-core.mjs';
import { SHEETS as C_SHEETS, unlockOf } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
import { buildPrecheck } from './sansuo-c-wave-precapture-precheck-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const c2 = C_SHEETS.find(s => s.sheetId === 'C2');
  const unlock = unlockOf(null);
  const reviewErrs = validateReview(REVIEW);
  const real = evaluateCat2(REAL_SNAPSHOT);
  const row = buildPrecheck().rows.find(r => r.cat === 2);
  const evidenceFiles = [
    'sansuo-cat2-rating-review-evidence-2026-12-23.md',
    'sansuo-cat2-sovereign-rating-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-c-wave-james-commercial-dispatch-evidence-2026-12-23.md',
    'sansuo-c-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: 'L0-定位', have: `cat2 ${REVIEW.name}；${REVIEW.position}；C波总账source=${row.source} licenceClass=${row.licenceClass}`,
      missing: 'C波总账仍标cat2仅复核无前置层（本件补层后总账待更新，不改上游）；三路取舍未裁',
      ruler: 'James(三路取舍)；commander(其余)', state: 'evidence-present-ruling-pending' },
    { link: '锁一-法理原始', have: REVIEW.locks[0].have,
      missing: REVIEW.locks[0].missing + '；首抓放行令未下', ruler: 'commander；商用授权/订阅升James', state: 'licence-stop-outside-two-direct-one-undirect' },
    { link: '锁二-容器对照', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander；映射涉许可面升James', state: 'mapping-table-not-built' },
    { link: '锁三-物理痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander；痕迹源涉付费升James', state: 'spread-source-unnamed' },
    { link: '真盘实算', have: `evaluateCat2(REAL_SNAPSHOT) present=${real.present} verdict=${real.verdict} lockLevel=${real.lockLevel} bite=${real.bite.state}；复核validate errs=${reviewErrs.length}`,
      missing: `真盘缺口逐名：${(real.gaps || []).join('/')}；三锁判定建测齐≠真数已跑`,
      ruler: 'commander', state: real.verdict },
    { link: 'C2三路裁定单', have: `${c2.name} ruler=${c2.ruler} 裁定项${c2.items.length}项(${c2.items.map(i => i.id).join('/')})；unlocks=${c2.unlocks}`,
      missing: `三路回执本地无真回执，已裁0/${c2.items.length}；unlockOf(无回执)=${unlock.state}，不解锁首抓付款`,
      ruler: 'James', state: unlock.state },
    { link: '登记/首抓闸', have: `C波总账capGateState=${row.capGateState}；登记步派单无R2单、首抓闸派单无cat2单（许可停门外未建闸）`,
      missing: 'R2登记单未开、C2首抓闸未建；三路未裁前不开登记不建首抓闸，captureAllowed=false',
      ruler: 'commander；三路先行升James', state: row.capGateState },
  ];
  const gaps = [
    { id: 'G1', gap: '锁一三路取舍未裁（买三家商用授权/公开评级人工信号半锁/放弃锁一，C2-1）', ruler: 'James', blocks: '登记单开单/一切后续' },
    { id: 'G2', gap: '标普官方条款未补证直读（仅报告页脚版权条交叉，如实分记）', ruler: 'commander', blocks: '锁一许可全貌' },
    { id: 'G3', gap: '惠誉有限摘录口径未裁（非常规化/非竞品边界）', ruler: 'commander', blocks: '人工信号半锁面' },
    { id: 'G4', gap: 'sourceId/versionPin(行动日期与展望单列)/署名串/覆盖国家与币种面未定版未落格', ruler: 'commander', blocks: 'R2登记单' },
    { id: 'G5', gap: '三家对照映射表本体未建未登记、映射版本未钉死（档位定义页待逐家直读）', ruler: 'commander', blocks: '锁二落格' },
    { id: 'G6', gap: '档位差线3档/IG界10-11/版本差<=1示例口径未定版', ruler: 'commander', blocks: '档位差判定真跑' },
    { id: 'G7', gap: '三家半独立重叠折扣未登记、参考日对齐口径未落格、与cat17勾稽同批序未裁', ruler: 'commander', blocks: '锁二独立腿认定' },
    { id: 'G8', gap: '主权债利差痕迹源未点名未登记、痕迹面许可未核', ruler: 'commander', blocks: '锁三方向勾稽' },
    { id: 'G9', gap: '反应窗长度/referenceYear/币种期限口径未定版，勾稽未在真数上跑', ruler: 'commander', blocks: '锁三真数对账' },
    { id: 'G10', gap: '三家商用授权/订阅未申请未询价（穆迪明禁AI/ML/NLP训练与数据库开发）', ruler: 'James', blocks: '买授权路/售卖面' },
  ];
  return {
    cat: 2, name: '主权评级 三家', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, realPresent: real.present, realVerdict: real.verdict,
    realLockLevel: real.lockLevel, biteState: real.bite.state,
    c2Items: c2.items.length, c2Ruler: c2.ruler, unlockState: unlock.state,
    capGateState: row.capGateState, capGateExecutable: false,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: 'James先裁G1三路取舍（建议人工信号半锁明示+授权询价并行摸价），指挥官并行派工G2标普条款补证+G5映射表草案只查不抓；三路裁后才开R2登记单，登记回读全过才建首抓闸；G10询价升James；C波前置总账cat2行待随本件更新',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 2) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'no-capture-gate-built-licence-stop-outside') errs.push('cap gate state drift');
  if (a.c2Ruler !== 'james') errs.push('C2 ruler must be james');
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
  if (/可自由采集|可自由转售|档位取平均|已首抓|已登记|三锁齐|许可全过/.test(text.replace(/未首抓|未登记|≠可首抓|≠已登记|≠三锁齐|永不平均/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat2 主权评级三家 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——证据链面在册（${a.evidencePresent}/${a.evidenceFiles.length}）、三路裁定面未过，真盘 present=${a.realPresent} verdict=${a.realVerdict} lockLevel=${a.realLockLevel}，首抓闸 ${a.capGateState}，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；公开可看≠可采集再分发；三家档位永不平均、展望不折进档位、利差不冒充档位；标普未直读不冒充已直读；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat2-rating-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat2-rating-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, unlockState: a.unlockState, realPresent: a.realPresent,
    completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
