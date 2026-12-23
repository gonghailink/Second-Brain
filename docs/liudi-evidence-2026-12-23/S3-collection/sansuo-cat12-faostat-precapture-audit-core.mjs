// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat12破局包BREAKTHROUGH/备料包PREP+calendarWeights/登记步R12/首抓闸C12；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat12 FAOSTAT首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+首抓前置闸实算+缺口清单
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；售卖/API付费面升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BREAKTHROUGH } from './sansuo-cat12-faostat-three-lock-breakthrough-core.mjs';
import { PREP, calendarWeights } from './sansuo-cat12-prep-psd-licence-mapping-section-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const r12 = REG_SHEETS.find(s => s.sheetId === 'R12');
  const c12 = CAP_SHEETS.find(s => s.sheetId === 'C12');
  const regJudge = judgeReadback('R12', {});
  const capGate = gateOf('C12', {});
  const psdHave = PREP.psdLicenceChecklist.filter(x => x.status === 'have');
  const psdMissing = PREP.psdLicenceChecklist.filter(x => x.status === 'missing');
  const weightsOk = PREP.marketYearMapping.rows.every(r => {
    const w = calendarWeights(r.psdMarketYearStartMonth);
    const vals = Array.isArray(w) ? w : Object.values(w);
    return Math.abs(vals.reduce((a, b) => a + b, 0) - 1) < 1e-9;
  });
  const evidenceFiles = [
    'sansuo-cat12-faostat-three-lock-breakthrough-evidence-2026-12-23.md',
    'sansuo-cat12-prep-psd-licence-mapping-section-evidence-2026-12-23.md',
    'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md',
    'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: 'L0-破局定位', have: `cat12 ${BREAKTHROUGH.name} 打分${BREAKTHROUGH.score}，${BREAKTHROUGH.scoreNote}`,
      missing: '次于cat10先行，序5备料齐后登记/首抓（不首登不首抓试点）未裁', ruler: 'commander', state: 'evidence-present-ruling-pending' },
    { link: '锁一-法理原始', have: BREAKTHROUGH.locks[0].have,
      missing: BREAKTHROUGH.locks[0].missing + '；首抓放行令未下', ruler: 'commander；售卖涉钱升James', state: 'licence-pass-capture-not-released' },
    { link: '锁二-容器对照', have: BREAKTHROUGH.locks[1].have + `；PSD许可清单${psdHave.length}have/${psdMissing.length}missing`,
      missing: `PSD缺项逐名：${psdMissing.map(x => x.item).join('/')}；市场年映射${PREP.marketYearMapping.rows.length}行状态=${PREP.marketYearMapping.status}月份未直读核；容差示例2%未定版，恒等式未在真数跑`,
      ruler: 'commander；API涉付费升James', state: 'candidate-unregistered-mapping-draft' },
    { link: '锁三-物理痕迹', have: BREAKTHROUGH.locks[2].have,
      missing: BREAKTHROUGH.locks[2].missing, ruler: 'commander；付费源升James', state: 'same-family-half-leg' },
    { link: '备料包', have: `PSD清单${PREP.psdLicenceChecklist.length}项、映射规则${PREP.marketYearMapping.rules.length}条、权重和恒1实算=${weightsOk}、一作物截面=${PREP.oneCropSection.crop || '小麦'}`,
      missing: '备料齐≠已登记≠可首抓；映射草案核前禁用于真数对账', ruler: 'commander', state: 'prep-draft-unverified' },
    { link: 'R12登记步', have: `序${r12.seq}，${r12.role}；前置=${r12.precondition}；回读${r12.readback.length}项(致命${r12.readback.filter(x => x.fatal).length})，裁定项${r12.items.length}项`,
      missing: `P12回执本地无真回执；R12裁定项已裁0/${r12.items.length}；judgeReadback(R12,{})=${regJudge.state}缺${(regJudge.missing || []).join('/')}`,
      ruler: 'commander', state: regJudge.state },
    { link: 'C12首抓闸', have: `序${c12.seq}，${c12.role}；范围=${c12.scope}；停条件${c12.stopConditions.length}条，样本回读${c12.readback.length}项(致命${c12.readback.filter(x => x.fatal).length})`,
      missing: `gateOf(C12,{})=${capGate.state}(regState=${capGate.regState})；C12裁定项已裁0/${c12.items.length}；首抓放行令未下`,
      ruler: 'commander', state: capGate.state },
  ];
  const gaps = [
    { id: 'G1', gap: 'PSD专属条款页未直读（通用版权面已直读≠PSD全核）', ruler: 'commander', blocks: 'R12前置PSD缺项补齐' },
    { id: 'G2', gap: 'FAS Open Data API key条款未官方回读', ruler: 'commander', blocks: 'API路线（整库CSV不依赖）' },
    { id: 'G3', gap: 'FAO+USDA双源署名串未定版', ruler: 'commander', blocks: 'R12署名落位' },
    { id: 'G4', gap: '市场年映射5行月份未PSD清单直读核（draft-unverified）', ruler: 'commander', blocks: '锁二真数对账/R12映射核版' },
    { id: 'G5', gap: 'FAO第三方例外逐数据集未查+条款版次未钉', ruler: 'commander', blocks: '锁一截面剔出/RB12-4' },
    { id: 'G6', gap: '供需恒等式容差示例2%未定版、未在真数跑', ruler: 'commander', blocks: '锁二分歧判定' },
    { id: 'G7', gap: '独立价格痕迹源未配+GRAIN_GAP未定版（同家族指数只判方向）', ruler: 'commander', blocks: '锁三独立腿认定' },
    { id: 'G8', gap: 'P12/R12回执未裁，judgeReadback=incomplete缺5项', ruler: 'commander', blocks: 'R12登记步' },
    { id: 'G9', gap: 'C12回执/首抓放行令未下（gate=blocked-registration-readback）', ruler: 'commander', blocks: '一作物首抓截面' },
    { id: 'G10', gap: '推广禁令下售卖面落位+API/付费源涉钱未裁', ruler: 'James', blocks: '售卖/付费面（不挡免费截面内咬合）' },
  ];
  return {
    cat: 12, name: '粮食 FAOSTAT', operator: 'liudi-s3', organ: 'collection+总线',
    score: BREAKTHROUGH.score,
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    psdHave: psdHave.length, psdMissing: psdMissing.length,
    psdMissingItems: psdMissing.map(x => x.item),
    mappingRows: PREP.marketYearMapping.rows.length, mappingStatus: PREP.marketYearMapping.status, weightsOk,
    regJudgeState: regJudge.state, capGateState: capGate.state,
    capGateExecutable: capGate.executable === true,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先派G1 PSD专属条款直读+G4市场年清单核月份+G3署名串，补齐后裁P12/R12登记面，登记回读全过才呈C12一作物截面放行；G10升James',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 12) errs.push('cat drift');
  if (a.score !== '5/6') errs.push('score drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'blocked-registration-readback') errs.push('cap gate state drift');
  if (a.regJudgeState !== 'incomplete') errs.push('reg judge state drift');
  if (a.psdHave !== 4 || a.psdMissing !== 3) errs.push('psd checklist drift');
  if (a.mappingRows !== 5 || a.mappingStatus !== 'draft-unverified' || a.weightsOk !== true) errs.push('mapping drift');
  if (!Array.isArray(a.chain) || a.chain.length !== 7) errs.push('chain must be 7 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (!a.gaps.some(g => g.ruler === 'James')) errs.push('money gap must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat12 FAOSTAT 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——打分${a.score}，证据链面在册、裁定面未过，首抓闸实算 ${a.capGateState}，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；许可过≠登记；候选≠登记；同家族指数≠独立腿；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat12-faostat-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat12-faostat-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
