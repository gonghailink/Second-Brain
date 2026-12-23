// 接口卡五栏（开工前写死，主席令停双账/验收轮刷换真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat10破局包/锁二许可卡/首登登记草案/登记步派单R10/首抓闸派单C10；只读本地，不首抓不注册不付费不部署不调API
// ③输出: cat10 UN WPP首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+首抓前置闸实算+缺口清单
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；Henley涉钱面升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BREAKTHROUGH, pickClosest } from './sansuo-cat10-wpp-closest-three-lock-breakthrough-core.mjs';
import { CARDS, CELL_SCHEMA } from './sansuo-cat10-wpp-lock2-licence-cards-core.mjs';
import { buildDraft } from './sansuo-cat10-first-registration-draft-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const pick = pickClosest();
  const draft = buildDraft();
  const r10 = REG_SHEETS.find(s => s.sheetId === 'R10');
  const c10 = CAP_SHEETS.find(s => s.sheetId === 'C10');
  // 前置闸实算：无登记回读结果（本地无真回执）→ judge/gate 必为 blocked/incomplete，不得自报全过
  const regJudge = judgeReadback('R10', {});
  const capGate = gateOf('C10', {});
  const evidenceFiles = [
    'sansuo-cat10-wpp-closest-three-lock-breakthrough-evidence-2026-12-23.md',
    'sansuo-cat10-wpp-lock2-licence-cards-evidence-2026-12-23.md',
    'sansuo-cat10-first-registration-draft-evidence-2026-12-23.md',
    'sansuo-a-wave-registration-step-dispatch-evidence-2026-12-23.md',
    'sansuo-first-capture-gate-dispatch-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: 'L0-选类破局', have: `pickClosest实算winner=cat${pick.winner.cat} ${pick.winner.score}/6，次名cat${pick.runnerUp.cat} ${pick.runnerUp.score}/6`,
      missing: '打分口径与选10类先行未裁（提案）', ruler: 'commander', state: 'evidence-present-ruling-pending' },
    { link: '锁一-法理原始', have: BREAKTHROUGH.locks[0].have,
      missing: BREAKTHROUGH.locks[0].missing + '；首抓放行令未下', ruler: 'commander', state: 'evidence-present-capture-not-released' },
    { link: '锁二-容器对照', have: `wb残段在册；三指标许可卡草案${CARDS.length}张(${CARDS.map(c=>c.indicator).join('/')})，对照落格${CELL_SCHEMA.length}字段`,
      missing: `三卡状态全=${[...new Set(CARDS.map(c=>c.status))].join('/')}，逐指标例外未核；wb全球段未扩；同源独立性未复核；容差0.5%未定版`,
      ruler: 'commander', state: 'draft-unverified' },
    { link: '锁三-物理痕迹', have: BREAKTHROUGH.locks[2].have,
      missing: BREAKTHROUGH.locks[2].missing, ruler: 'commander容差定版；Henley涉钱升James', state: 'formula-tested-external-trace-pending' },
    { link: '登记草案', have: `字段${draft.fields.length}项+双署名+截面纪律${draft.sectionDiscipline.length}条+回读清单${draft.readbackChecklist.length}项，status=${draft.status}`,
      missing: '源编号cat10-un-wpp为提案未定版；草案字段口径未裁；未登记', ruler: 'commander', state: 'draft-unregistered' },
    { link: 'R10登记步', have: `序${r10.seq}唯一首登，前置=${r10.precondition}；回读${r10.readback.length}项(致命${r10.readback.filter(x=>x.fatal).length})，裁定项${r10.items.length}项`,
      missing: `P10回执approve本地无真回执在册；R10裁定项已裁0/${r10.items.length}；judgeReadback(R10,{})=${regJudge.state}缺${(regJudge.missing||[]).length}项`,
      ruler: 'commander', state: regJudge.state },
    { link: 'C10首抓闸', have: `序${c10.seq}唯一首抓试点，范围=${c10.scope}；停条件${c10.stopConditions.length}条，样本回读${c10.readback.length}项(致命${c10.readback.filter(x=>x.fatal).length})`,
      missing: `gateOf(C10,{})=${capGate.state}(regState=${capGate.regState})；C10裁定项已裁0/${c10.items.length}；首抓放行令未下`,
      ruler: 'commander', state: capGate.state },
  ];
  const gaps = [
    { id: 'G1', gap: '选类打分口径/10类先行未裁', ruler: 'commander', blocks: '登记步开步' },
    { id: 'G2', gap: '锁二三指标许可卡例外未核（草案≠已核）', ruler: 'commander', blocks: '锁二全球段扩段' },
    { id: 'G3', gap: 'wb/WPP同源独立性未复核', ruler: 'commander', blocks: '锁二独立腿认定' },
    { id: 'G4', gap: '容差0.5%/版本差未定版', ruler: 'commander', blocks: '锁二/锁三分歧判定' },
    { id: 'G5', gap: '源编号与登记草案字段口径未定版', ruler: 'commander', blocks: 'R10登记写入' },
    { id: 'G6', gap: 'P10/R10回执未裁（无letterRef不算裁）', ruler: 'commander', blocks: 'R10登记步' },
    { id: 'G7', gap: '登记回读未跑（judge=incomplete，计数仍0/83）', ruler: 'commander', blocks: 'C10首抓闸' },
    { id: 'G8', gap: 'C10回执/首抓放行令未下（gate=blocked-registration-readback）', ruler: 'commander', blocks: '首抓' },
    { id: 'G9', gap: '锁三外部迁移痕迹面Henley商用停报', ruler: 'James', blocks: '锁三外部面（不挡锁一首抓内咬合）' },
    { id: 'G10', gap: '原始表本体未首抓，估计/预测分列与变体纪律未实测', ruler: 'commander', blocks: '三锁齐认定' },
  ];
  return {
    cat: 10, name: '人口 UN WPP', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    winnerScore: pick.winner.score, runnerUpScore: pick.runnerUp.score,
    lock2Cards: CARDS.length, lock2CardStatus: [...new Set(CARDS.map(c => c.status))],
    draftFields: draft.fields.length, draftStatus: draft.status,
    regJudgeState: regJudge.state, capGateState: capGate.state,
    capGateExecutable: capGate.executable === true,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁G1/G5/G6登记面，登记回读全过后才呈C10首抓放行；锁二G2/G3/G4并行核，G9升James',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 10) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'blocked-registration-readback') errs.push('cap gate state drift');
  if (a.regJudgeState !== 'incomplete') errs.push('reg judge state drift');
  if (a.winnerScore !== 6) errs.push('winner score drift');
  if (a.lock2Cards !== 3 || JSON.stringify(a.lock2CardStatus) !== JSON.stringify(['draft-unverified'])) errs.push('lock2 cards drift');
  if (a.draftFields !== 12 || a.draftStatus !== 'draft-unregistered') errs.push('draft drift');
  if (!Array.isArray(a.chain) || a.chain.length !== 7) errs.push('chain must be 7 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (!a.gaps.some(g => g.ruler === 'James')) errs.push('Henley gap must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat10 UN WPP 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——证据链面齐、裁定面未过，首抓闸实算 ${a.capGateState}，不可首抓。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（7环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat10-wpp-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat10-wpp-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
