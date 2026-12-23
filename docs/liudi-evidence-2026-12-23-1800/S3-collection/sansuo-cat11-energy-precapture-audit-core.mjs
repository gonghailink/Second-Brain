// 接口卡五栏（开工前写死，停轮刷换真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 本地既有证据真调用——cat11逐锁复核REVIEW/B波口径派单B11/A波登记步与首抓闸派单单表；只读本地，不首抓不注册不付费不部署不调API不注册key
// ③输出: cat11能源EI/IEA/EIA/Ember首抓前置实查——三锁证据链逐环实查(有/缺/谁裁)+前置闸实算+缺口清单；EI半过面/IEA商用停门外面/EIA·Ember开放面四面分开不互冒充
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；EI书面许可涉费与IEA商用许可询价升James
// ⑤验收: verify全过+证据回读；完整三锁仍0/17、登记0/83、captureAllowed=false如实标，不冒充可首抓
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW, validate as validateReview } from './sansuo-cat11-energy-review-core.mjs';
import { SHEETS as B_SHEETS, unlockOf, validate as validateDispatch } from './sansuo-b-wave-calibre-dispatch-core.mjs';
import { SHEETS as REG_SHEETS, judgeReadback } from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import { SHEETS as CAP_SHEETS, gateOf } from './sansuo-first-capture-gate-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildAudit() {
  const reviewErrs = validateReview(REVIEW);
  const dispatchErrs = validateDispatch();
  const b11 = B_SHEETS.find(s => s.sheetId === 'B11');
  const b11Unlock = unlockOf({}); // 无真回执在册: 实算 invalid-receipt
  const regJudge = judgeReadback('R11', {}); // A波登记单表无R11: unknown-sheet
  const capGate = gateOf('C11', {}); // 首抓闸单表无C11: unknown-sheet
  const evidenceFiles = [
    'sansuo-cat11-energy-review-evidence-2026-12-23.md',
    'sansuo-cat11-energy-three-lock-deep-evidence-2026-12-21.md',
    'sansuo-b-wave-calibre-dispatch-evidence-2026-12-23.md',
    'sansuo-b-wave-precapture-precheck-evidence-2026-12-23.md',
  ];
  const chain = [
    { link: '逐锁复核', have: `cat11复核在册，validate实跑errs=${reviewErrs.length}，真盘present=${REVIEW.realRun.present}/verdict=${REVIEW.realRun.verdict}/lockLevel=${REVIEW.realRun.lockLevel}，真盘缺口${REVIEW.realRun.gaps.length}项逐名`,
      missing: '复核为提案面，指挥官未验收未裁；B波总账指cat11仅复核无前置层', ruler: 'commander', state: 'evidence-present-ruling-pending' },
    { link: '锁一-EI年鉴面', have: REVIEW.locks[0].have,
      missing: 'EI原始表本体未首抓未登记；年鉴专属书面许可未索取，商用再分发口径未裁（免费访问不等于再分发许可，OWID/UKERC转引不覆盖本体）；sourceId/直链/versionPin/署名串未落格', ruler: 'commander；书面许可涉费升James', state: 'licence-half-passed-capture-not-released' },
    { link: '锁一-IEA商用面', have: 'IEA条款直读在册：文本报告默认CC BY 4.0，独立数据集/数据库/WEO数据附录明示例外，Non-CC仅内部用途，AI工具开发训练评估未经书面同意禁止',
      missing: 'IEA整集/商用/衍生建库许可未询价未申请，裁前不抓不入商用湖不喂AI；公开微量口径不撑整集', ruler: 'James', state: 'commercial-stopped-outside' },
    { link: '开放面-EIA/Ember', have: 'EIA公共领域许可过（批量下载免钥匙/API须注册key，署名带出版日期，第三方材料与logo例外）；Ember数据CC-BY-4.0许可过（含商用，注明来源，报告CC BY-SA逐件核不外推）',
      missing: '开放面先行范围未裁（B11-1）；分源登记/sourceId/截面/versionPin未落格；API key未注册且凭证口径未裁（EIA批量免钥匙路可避凭证前置）；第三方例外剔除清单未建', ruler: 'commander', state: 'open-face-licence-passed-scope-unruled' },
    { link: '锁二-容器对照', have: REVIEW.locks[1].have,
      missing: REVIEW.locks[1].missing, ruler: 'commander；IEA商用询价升James', state: 'counterpart-not-named' },
    { link: '锁三-物理痕迹', have: REVIEW.locks[2].have,
      missing: REVIEW.locks[2].missing, ruler: 'commander；痕迹面涉付费升James', state: 'residual-segment-only' },
    { link: 'B11口径派单', have: `B11单在册，裁定项${b11.items.length}项(${b11.items.map(i => i.id).join('/')})，解锁面=${b11.unlocks}；排除面=${b11.excluded.join('；')}；派单validate errs=${dispatchErrs.length}`,
      missing: `B11真回执本地无在册，unlockOf({})=${b11Unlock.state}；裁定项已裁0/${b11.items.length}`, ruler: 'commander', state: b11Unlock.state },
    { link: 'R11/C11登记首抓单', have: `A波登记单表=${REG_SHEETS.map(s => s.sheetId).join('/')}，首抓闸单表=${CAP_SHEETS.map(s => s.sheetId).join('/')}，均无cat11单`,
      missing: `judgeReadback(R11,{})=${regJudge.state}，gateOf(C11,{})=${capGate.state}，executable=false；R11/C11单未建，首抓放行令未下`, ruler: 'commander', state: 'no-R11-no-C11-sheet' },
  ];
  const gaps = [
    { id: 'G1', gap: '开放面先行范围未裁（EIA公共领域+Ember CC-BY-4.0一截面分源登记，B11-1）', ruler: 'commander', blocks: '开放面登记步' },
    { id: 'G2', gap: 'EI年鉴专属许可文本未补查（B11-2，只查不抓）', ruler: 'commander', blocks: 'EI面登记/首抓' },
    { id: 'G3', gap: 'EI书面许可未索取、若涉费未放行', ruler: 'James', blocks: 'EI面商用再分发' },
    { id: 'G4', gap: 'IEA整集商用许可未询价（Non-CC停门外，AI训练禁令面不碰）', ruler: 'James', blocks: 'IEA面一切商用抓取入湖' },
    { id: 'G5', gap: '多面分开纪律未定版（四面许可标签随行/转引不充本体授权，B11-3）', ruler: 'commander', blocks: '登记写入/再分发承诺' },
    { id: 'G6', gap: '截面口径未落格（指标/单位/参考年逐面映射、fuelScope/stockScope字典未扩，B11-4）', ruler: 'commander', blocks: '首抓截面/供需恒等复算' },
    { id: 'G7', gap: '锁二对照腿未点名（EIA非全球覆盖处置/Ember仅电力面/库存口径对齐未定版）', ruler: 'commander', blocks: '锁二独立腿认定' },
    { id: 'G8', gap: '锁三痕迹referenceYear未补、许可口径unclear、滞后窗未定版', ruler: 'commander', blocks: '锁三真数勾稽' },
    { id: 'G9', gap: 'B11回执未裁（无letterRef不算裁，unlock=invalid-receipt）', ruler: 'commander', blocks: 'cat11开放面试点步' },
    { id: 'G10', gap: 'R11登记单/C11首抓闸单未建（judge/gate均unknown-sheet，登记仍0/83），原始表未首抓', ruler: 'commander', blocks: '登记回读/首抓/三锁齐认定' },
  ];
  return {
    cat: 11, name: '能源 EI/IEA/EIA', operator: 'liudi-s3', organ: 'collection+总线',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    reviewErrs: reviewErrs.length, dispatchErrs: dispatchErrs.length,
    realPresent: REVIEW.realRun.present, realVerdict: REVIEW.realRun.verdict, lockLevel: REVIEW.realRun.lockLevel,
    b11Items: b11.items.length, b11UnlockState: b11Unlock.state,
    regJudgeState: regJudge.state, capGateState: capGate.state,
    capGateExecutable: capGate.executable === true,
    jamesGaps: gaps.filter(g => g.ruler === 'James').length,
    evidenceFiles, evidencePresent: evidenceFiles.filter(f => existsSync(join(HERE, f))).length,
    chain, gaps,
    verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁B11四项(开放面先行范围/EI许可文本补查/多面分开纪律/截面口径)，再建R11登记单与C11首抓闸（开放面先行一截面）；G3 EI书面许可涉费与G4 IEA商用询价升James，裁前EI/IEA面关闸不抓',
  };
}

export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 11) errs.push('cat drift');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks must stay 0/17');
  if (a.registration !== '0/83') errs.push('registration must stay 0/83');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted'])
    if (a[k] !== false) errs.push(`${k} must be false`);
  if (a.ruling !== null) errs.push('ruling must be null');
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict must be not-ready-for-first-capture');
  if (a.capGateExecutable !== false) errs.push('cap gate must not be executable');
  if (a.capGateState !== 'unknown-sheet') errs.push('cap gate state drift');
  if (a.regJudgeState !== 'unknown-sheet') errs.push('reg judge state drift');
  if (a.b11UnlockState !== 'invalid-receipt') errs.push('b11 unlock state drift');
  if (a.b11Items !== 4) errs.push('b11 items drift');
  if (a.reviewErrs !== 0) errs.push('upstream review validate must be clean');
  if (a.dispatchErrs !== 0) errs.push('upstream dispatch validate must be clean');
  if (a.realPresent !== 0 || a.realVerdict !== 'pending' || a.lockLevel !== 'no-lock') errs.push('real run drift');
  if (a.jamesGaps !== 2) errs.push('james gaps must stay 2 (EI书面许可/IEA商用)');
  if (!Array.isArray(a.chain) || a.chain.length !== 8) errs.push('chain must be 8 links');
  else for (const l of a.chain) if (!l.have || !l.missing || !l.ruler || !l.state) errs.push(`chain link incomplete: ${l.link}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 10) errs.push('gaps must be 10');
  else {
    if (new Set(a.gaps.map(g => g.id)).size !== 10) errs.push('gap ids not unique');
    if (a.gaps.filter(g => g.ruler === 'James').length !== 2) errs.push('EI/IEA gaps must escalate to James');
    for (const g of a.gaps) if (!g.gap || !g.blocks) errs.push(`gap incomplete: ${g.id}`);
  }
  if (a.evidencePresent !== a.evidenceFiles?.length) errs.push('evidence files missing on disk');
  const text = JSON.stringify(a);
  if (/商用已过|已首抓|已登记|三锁齐|许可全过/.test(text.replace(/未首抓|未登记|三锁齐认定/g, ''))) errs.push('exaggerate');
  return errs;
}

export function renderPage(a = buildAudit()) {
  const rows = a.chain.map(l => `| ${l.link} | ${l.state} | ${l.have} | ${l.missing} | ${l.ruler} |`).join('\n');
  const gaps = a.gaps.map(g => `| ${g.id} | ${g.gap} | ${g.ruler} | ${g.blocks} |`).join('\n');
  return `# cat11 能源 EI/IEA/EIA 首抓前置实查（2026-12-23，只读本地，未发送）\n\n判定：**${a.verdict}**——EIA/Ember开放面许可过但先行范围未裁、R11/C11单未建，首抓闸实算 ${a.capGateState}，不可首抓；EI半过面与IEA商用面停门外，涉费/询价升James。完整三锁仍 **0/17**，登记 **0/83**，captureAllowed=false。\n\n## 三锁证据链逐环实查（8环）\n| 环 | 状态 | 已有 | 缺哪份 | 谁裁 |\n|---|---|---|---|---|\n${rows}\n\n## 缺口清单（10项）\n| 编号 | 缺口 | 谁裁 | 挡住 |\n|---|---|---|---|\n${gaps}\n\n下一步：${a.nextStep}。\n诚实边界：实查齐≠可首抓≠已登记≠三锁齐；EI免费访问≠再分发许可，IEA文本CC BY≠数据集许可，EIA公共领域≠第三方材料可商用，Ember报告口径≠数据本体口径，四面不互冒充；不首抓不注册不付费不部署，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(x => ['--capture','--register','--deploy','--send','--pay'].includes(x))) {
    console.error('refused: read-only precapture audit, no capture/register/deploy/send/pay'); process.exit(2);
  }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-cat11-energy-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-cat11-energy-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, errs, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length,
    capGateState: a.capGateState, regJudgeState: a.regJudgeState, b11UnlockState: a.b11UnlockState,
    completeThreeLocks: a.completeThreeLocks, registration: a.registration }));
  if (errs.length) process.exit(1);
}
