// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat1破局包/备料包/登记步派单六单/首抓闸派单六单；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat1 Epoch AI首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+登记/首抓单在册实算+缺口清单
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；trusted researcher申请/付费面升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BREAKTHROUGH, validate as validateBreakthrough } from './sansuo-cat1-epoch-three-lock-breakthrough-core.mjs';
import { PREP, validate as validatePrep } from './sansuo-cat1-prep-granularity-sample-attribution-capex-core.mjs';
import { SHEETS as REG_SHEETS } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const regCats = REG_SHEETS.map(s => s.cat);
  const capCats = CAP_SHEETS.map(s => s.cat);
  const hasR1 = regCats.includes(1);
  const hasC1 = capCats.includes(1);
  const evidenceFiles = [
    'sansuo-cat1-epoch-three-lock-breakthrough-evidence-2026-12-23.md',
    'sansuo-cat1-prep-granularity-sample-attribution-capex-evidence-2026-12-23.md',
    'sansuo-cat1-epoch-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md',
    'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: 'L0-选类破局', have: `破局打分${BREAKTHROUGH.score}，L1许可全过5类之一(1/10/12/16/17)，次于cat10 6/6、cat12/cat16 5/6`,
      missing: '先行序未裁（cat10唯一首登、cat1不在A波六单内），排队位置未定版', ruler: 'commander', state: 'evidence-present-order-pending' },
    { link: '锁一-法理原始', have: BREAKTHROUGH.locks[0].have,
      missing: BREAKTHROUGH.locks[0].missing + '；首抓放行令未下', ruler: 'commander粒度/首抓/标法；trusted申请升James', state: 'licence-pass-capture-not-released' },
    { link: '锁二-容器对照', have: BREAKTHROUGH.locks[1].have + `；备料Capex清单${PREP.capexChecklist.length}项在册`,
      missing: BREAKTHROUGH.locks[1].missing, ruler: 'commander', state: 'formula-tested-capex-anchor-missing' },
    { link: '锁三-物理痕迹', have: BREAKTHROUGH.locks[2].have,
      missing: BREAKTHROUGH.locks[2].missing, ruler: 'commander选源/PUE；付费源升James', state: 'envelope-tested-global-leg-missing' },
    { link: '备料草案', have: `粒度${PREP.granularity.options.length}案(${PREP.granularity.options.map(o=>o.id).join('/')})建议A整表，样本标注${PREP.sampleLabels.length}条，署名串草案在册，status=${PREP.granularity.status}`,
      missing: '粒度/sourceId草案名cat1-epoch-gpu-clusters未裁未登记；署名串版本号分记未定版', ruler: 'commander', state: 'draft-unruled' },
    { link: '登记步单', have: `登记步六单在册类=${regCats.join('/')}（R10/R5/R8/R15/R12/R16）`,
      missing: `cat1无R1登记单（hasR1=${hasR1}），登记回读无从跑，登记计数仍0/83`, ruler: 'commander', state: 'no-registration-sheet' },
    { link: '首抓闸单', have: `首抓闸六单在册类=${capCats.join('/')}（C10唯一试点）`,
      missing: `cat1无C1首抓单（hasC1=${hasC1}），gate无从实算，首抓放行令未下`, ruler: 'commander', state: 'no-capture-sheet' },
  ];
  const gaps = [
    { id: 'G1', gap: 'cat1先行序/排队位置未裁（不在A波六单）', ruler: 'commander', blocks: 'R1登记单开单' },
    { id: 'G2', gap: '登记粒度整表/逐指标未裁，sourceId草案名未定版', ruler: 'commander', blocks: '登记写入' },
    { id: 'G3', gap: '署名串CC BY版本号分记未定版', ruler: 'commander', blocks: '登记署名字段' },
    { id: 'G4', gap: '样本10–20%/匿名段/Status分列标法未裁', ruler: 'commander', blocks: '首抓截面口径' },
    { id: 'G5', gap: '锁二Capex财报落点未点名实查、带宽未声明', ruler: 'commander', blocks: '锁二独立腿' },
    { id: 'G6', gap: '锁三电力全球段选源未点名、PUE上限1.6示例未定版', ruler: 'commander', blocks: '锁三独立腿' },
    { id: 'G7', gap: '无R1登记单，登记回读未跑（登记仍0/83）', ruler: 'commander', blocks: 'C1首抓闸' },
    { id: 'G8', gap: '无C1首抓单，首抓放行令未下', ruler: 'commander', blocks: '首抓' },
    { id: 'G9', gap: '完整数据trusted researcher申请/付费面', ruler: 'James', blocks: '完整面（不挡公开样本首抓内咬合）' },
    { id: 'G10', gap: '原始表本体未首抓，CSV无版次三钉纪律未实测', ruler: 'commander', blocks: '三锁齐认定' },
  ];
  return {
    cat: 1, name: '算力 Epoch AI', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    score: BREAKTHROUGH.score,
    upstreamValid: validateBreakthrough(BREAKTHROUGH).length === 0 && validatePrep(PREP).length === 0,
    regSheetCats: regCats, capSheetCats: capCats, hasR1, hasC1,
    granularityOptions: PREP.granularity.options.length,
    sampleLabels: PREP.sampleLabels.length, capexChecklist: PREP.capexChecklist.length,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁G1排队序+G2粒度/sourceId，立R1登记单后才谈C1首抓；锁二G5/锁三G6并行点名，G9升James',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 1) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.score !== '4/6') errs.push('score drift');
  if (a.upstreamValid !== true) errs.push('upstream breakthrough/prep invalid');
  if (a.hasR1 !== false || a.hasC1 !== false) errs.push('cat1 must have no R1/C1 sheet yet');
  if (JSON.stringify(a.regSheetCats) !== JSON.stringify([10,5,8,15,12,16])) errs.push('reg sheet cats drift');
  if (JSON.stringify(a.capSheetCats) !== JSON.stringify([10,5,8,15,12,16])) errs.push('cap sheet cats drift');
  if (a.granularityOptions !== 2 || a.sampleLabels < 6 || a.capexChecklist < 6) errs.push('prep counts drift');
  if (!Array.isArray(a.chain) || a.chain.length !== 7) errs.push('chain must be 7 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (!a.gaps.some(g => g.ruler === 'James')) errs.push('trusted gap must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat1 Epoch AI 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——许可面过、备料草案在册，但无R1登记单、无C1首抓单，裁定面未过，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；样本10–20%≠全集，匿名段≠完整；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat1-epoch-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat1-epoch-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    hasR1: a.hasR1, hasC1: a.hasC1, completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
