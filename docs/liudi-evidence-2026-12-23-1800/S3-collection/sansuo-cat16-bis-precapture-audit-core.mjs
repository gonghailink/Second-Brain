// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat16破局包BREAKTHROUGH/备料包PREP/登记步R16/首抓闸C16；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat16 BIS/IDS首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+首抓前置闸实算+缺口清单
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；BIS额外收费禁相容/转售涉钱升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BREAKTHROUGH } from './sansuo-cat16-bis-three-lock-breakthrough-core.mjs';
import { PREP } from './sansuo-cat16-prep-granularity-attribution-tic-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const r16 = REG_SHEETS.find(s => s.sheetId === 'R16');
  const c16 = CAP_SHEETS.find(s => s.sheetId === 'C16');
  const regJudge = judgeReadback('R16', {});
  const capGate = gateOf('C16', {});
  const evidenceFiles = [
    'sansuo-cat16-bis-three-lock-breakthrough-evidence-2026-12-23.md',
    'sansuo-cat16-prep-granularity-attribution-tic-evidence-2026-12-23.md',
    'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md',
    'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: 'L0-破局定位', have: `cat16 ${BREAKTHROUGH.name} 打分${BREAKTHROUGH.score}，${BREAKTHROUGH.scoreNote}`,
      missing: '登记步序6备料齐后登记（不首登不首抓试点）未裁；cat10/cat12已有首抓前置实查、cat16此前无（本包补）', ruler: 'commander', state: 'evidence-present-ruling-pending' },
    { link: '锁一-法理原始', have: BREAKTHROUGH.locks[0].have,
      missing: BREAKTHROUGH.locks[0].missing + '；首抓放行令未下', ruler: 'commander；额外收费禁/转售涉钱升James', state: 'dual-licence-pass-granularity-unruled' },
    { link: '锁二-容器对照', have: BREAKTHROUGH.locks[1].have + `；tic扩面清单${PREP.ticExpansion.length}项备料在册`,
      missing: BREAKTHROUGH.locks[1].missing, ruler: 'commander', state: 'half-leg-unexpanded-unregistered' },
    { link: '锁三-物理痕迹', have: BREAKTHROUGH.locks[2].have,
      missing: BREAKTHROUGH.locks[2].missing, ruler: 'commander；付费源升James', state: 'judge-built-awaiting-cat13' },
    { link: '备料包', have: `粒度${PREP.granularity.options.length}案（${PREP.granularity.status}）、双面署名${PREP.attributions.length}串分串、tic清单${PREP.ticExpansion.length}项、首登指标集草案在册`,
      missing: '备料齐≠已裁≠已登记≠可首抓；草案名cat16-bis-lbs/cat16-wb-ids非已登记名；署名抓取日待首抓钉', ruler: 'commander；收费禁相容升James', state: 'prep-draft-unruled' },
    { link: 'R16登记步', have: `序${r16.seq}，${r16.role}；前置=${r16.precondition}；回读${r16.readback.length}项(致命${r16.readback.filter(x => x.fatal).length})，裁定项${r16.items.length}项`,
      missing: `P16回执本地无真回执；R16裁定项已裁0/${r16.items.length}；judgeReadback(R16,{})=${regJudge.state}缺${(regJudge.missing || []).join('/')}`,
      ruler: 'commander', state: regJudge.state },
    { link: 'C16首抓闸', have: `序${c16.seq}，${c16.role}；范围=${c16.scope}；停条件${c16.stopConditions.length}条，样本回读${c16.readback.length}项(致命${c16.readback.filter(x => x.fatal).length})`,
      missing: `gateOf(C16,{})=${capGate.state}(regState=${capGate.regState})；C16裁定项已裁0/${c16.items.length}；首抓放行令未下`,
      ruler: 'commander', state: capGate.state },
  ];
  const gaps = [
    { id: 'G1', gap: '双面粒度A分面/B整类未裁，sourceId草案名未定名入骨架', ruler: 'commander', blocks: 'R16前置粒度裁定' },
    { id: 'G2', gap: '首登指标集逐项未点名（BIS债权存量一截面/IDS DT.*一指标仅草案）', ruler: 'commander', blocks: 'R16首批指标落位/C16截面清单' },
    { id: 'G3', gap: '双面署名串未定版、抓取日与版次哈希钉0', ruler: 'commander', blocks: 'R16署名随行/RB16-2' },
    { id: 'G4', gap: '登记准备13字段仅已备6，余7字段未补齐', ruler: 'commander', blocks: 'R16登记表写入' },
    { id: 'G5', gap: 'tic全持有人未扩面、字段映射表未建（半段不充数）', ruler: 'commander', blocks: '锁二独立腿认定' },
    { id: 'G6', gap: '镜像不对称带宽未定版（无全局默认带，逐案声明未落）', ruler: 'commander', blocks: '锁二分歧判定' },
    { id: 'G7', gap: 'tic/safe/fred与BIS报送同源段独立性未逐段复核', ruler: 'commander', blocks: '锁二登记' },
    { id: 'G8', gap: '锁三贸易-资金勾稽待第13类接入、误差遗漏带未定版、真数未跑', ruler: 'commander', blocks: '锁三独立痕迹' },
    { id: 'G9', gap: 'P16/R16回执未裁 judgeReadback=incomplete缺5项，C16放行令未下 gate=blocked-registration-readback', ruler: 'commander', blocks: 'R16登记步/C16逐面截面' },
    { id: 'G10', gap: 'BIS额外收费禁与会员收费/转售相容未裁，charging恒false关闸', ruler: 'James', blocks: '收费/转售面（不挡登记与免费截面内咬合）' },
  ];
  return {
    cat: 16, name: '跨境金融 BIS/世行IDS', operator: 'liudi-s3', organ: 'collection+总线',
    score: BREAKTHROUGH.score,
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false, charging: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    granularityOptions: PREP.granularity.options.length, granularityStatus: PREP.granularity.status,
    attributions: PREP.attributions.length, ticItems: PREP.ticExpansion.length,
    regJudgeState: regJudge.state, regMissing: regJudge.missing || [],
    capGateState: capGate.state, capGateExecutable: capGate.executable === true,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁G1粒度A/B+G2首登指标集+G3署名串，补G4登记字段后裁P16/R16登记面，登记回读全过才呈C16逐面一指标截面放行；G10收费禁相容升James',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 16) errs.push('cat drift');
  if (a.score !== '5/6') errs.push('score drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','charging','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'blocked-registration-readback') errs.push('cap gate state drift');
  if (a.regJudgeState !== 'incomplete') errs.push('reg judge state drift');
  if (!Array.isArray(a.regMissing) || a.regMissing.length !== 5) errs.push('reg missing must be 5');
  if (a.granularityOptions !== 2 || !/未裁/.test(a.granularityStatus || '')) errs.push('granularity drift');
  if (a.attributions !== 2 || a.ticItems !== 7) errs.push('prep drift');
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
  return `# cat16 BIS/IDS 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——打分${a.score}，双面许可过但粒度未裁，首抓闸实算 ${a.capGateState}，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false，charging=false。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；双面许可过≠粒度已裁；草案名≠已登记名；tic半段≠全持有人；收费禁未裁前charging恒false；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay','--charge'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay/charge'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat16-bis-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat16-bis-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
